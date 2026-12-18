"""Build prefectures.json, attractions.json, and download curated offline photos from Wikimedia."""
import concurrent.futures
import io
import json
import os
import re
import time
from pathlib import Path
from typing import Any

import httpx
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
IMG_DIR = ROOT / "assets" / "images"
DATA_DIR.mkdir(parents=True, exist_ok=True)
IMG_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "JapanMapDesktopExplorer/1.0 (https://github.com/local-app; educational-travel-atlas)"
}

PREFECTURES = [
    {"code": "01", "nameZh": "北海道", "nameJa": "北海道", "romaji": "Hokkaido", "region": "北海道", "regionKey": "hokkaido", "capital": "札幌", "tagline": "遼闊雪原、花海與北國海港美食"},
    {"code": "02", "nameZh": "青森縣", "nameJa": "青森県", "romaji": "Aomori", "region": "東北", "regionKey": "tohoku", "capital": "青森", "tagline": "津輕海峽、睡魔祭與奧入瀨溪流"},
    {"code": "03", "nameZh": "岩手縣", "nameJa": "岩手県", "romaji": "Iwate", "region": "東北", "regionKey": "tohoku", "capital": "盛岡", "tagline": "平泉世界遺產與雄偉陸中海岸"},
    {"code": "04", "nameZh": "宮城縣", "nameJa": "宮城県", "romaji": "Miyagi", "region": "東北", "regionKey": "tohoku", "capital": "仙台", "tagline": "杜之都仙台與日本三景松島"},
    {"code": "05", "nameZh": "秋田縣", "nameJa": "秋田県", "romaji": "Akita", "region": "東北", "regionKey": "tohoku", "capital": "秋田", "tagline": "角館武家屋敷、田澤湖與秘湯文化"},
    {"code": "06", "nameZh": "山形縣", "nameJa": "山形県", "romaji": "Yamagata", "region": "東北", "regionKey": "tohoku", "capital": "山形", "tagline": "大正浪漫銀山溫泉與藏王樹冰"},
    {"code": "07", "nameZh": "福島縣", "nameJa": "福島県", "romaji": "Fukushima", "region": "東北", "regionKey": "tohoku", "capital": "福島", "tagline": "會津武士精神與五色沼自然秘境"},
    {"code": "08", "nameZh": "茨城縣", "nameJa": "茨城県", "romaji": "Ibaraki", "region": "關東", "regionKey": "kanto", "capital": "水戶", "tagline": "粉蝶花海與日本三大名園偕樂園"},
    {"code": "09", "nameZh": "栃木縣", "nameJa": "栃木県", "romaji": "Tochigi", "region": "關東", "regionKey": "kanto", "capital": "宇都宮", "tagline": "日光東照宮世界遺產與華嚴瀑布"},
    {"code": "10", "nameZh": "群馬縣", "nameJa": "群馬県", "romaji": "Gunma", "region": "關東", "regionKey": "kanto", "capital": "前橋", "tagline": "日本名湯草津溫泉與富岡製絲廠"},
    {"code": "11", "nameZh": "埼玉縣", "nameJa": "埼玉県", "romaji": "Saitama", "region": "關東", "regionKey": "kanto", "capital": "埼玉", "tagline": "小江戶川越藏造老街與秩父山谷"},
    {"code": "12", "nameZh": "千葉縣", "nameJa": "千葉県", "romaji": "Chiba", "region": "關東", "regionKey": "kanto", "capital": "千葉", "tagline": "夢幻主題樂園、成田山與房總海岸"},
    {"code": "13", "nameZh": "東京都", "nameJa": "東京都", "romaji": "Tokyo", "region": "關東", "regionKey": "kanto", "capital": "新宿", "tagline": "江戶傳統與未來都會交織的日本首都", "excludeCodesInFit": ["13361", "13362", "13363", "13364", "13381", "13382", "13401", "13402", "13421"]},
    {"code": "14", "nameZh": "神奈川縣", "nameJa": "神奈川県", "romaji": "Kanagawa", "region": "關東", "regionKey": "kanto", "capital": "橫濱", "tagline": "古都鎌倉、溫泉鄉箱根與海港橫濱"},
    {"code": "15", "nameZh": "新潟縣", "nameJa": "新潟県", "romaji": "Niigata", "region": "中部", "regionKey": "chubu", "capital": "新潟", "tagline": "雪國溫泉、越光米與佐渡島海岸"},
    {"code": "16", "nameZh": "富山縣", "nameJa": "富山県", "romaji": "Toyama", "region": "中部", "regionKey": "chubu", "capital": "富山", "tagline": "立山黑部雪之大谷與富山灣絕景"},
    {"code": "17", "nameZh": "石川縣", "nameJa": "石川県", "romaji": "Ishikawa", "region": "中部", "regionKey": "chubu", "capital": "金澤", "tagline": "兼六園、金澤金箔工藝與茶屋街"},
    {"code": "18", "nameZh": "福井縣", "nameJa": "福井県", "romaji": "Fukui", "region": "中部", "regionKey": "chubu", "capital": "福井", "tagline": "恐龍王國、東尋坊斷崖與禪宗古剎"},
    {"code": "19", "nameZh": "山梨縣", "nameJa": "山梨県", "romaji": "Yamanashi", "region": "中部", "regionKey": "chubu", "capital": "甲府", "tagline": "富士五湖倒影與忠靈塔絕美視角"},
    {"code": "20", "nameZh": "長野縣", "nameJa": "長野県", "romaji": "Nagano", "region": "中部", "regionKey": "chubu", "capital": "長野", "tagline": "日本阿爾卑斯、松本城與輕井澤度假"},
    {"code": "21", "nameZh": "岐阜縣", "nameJa": "岐阜県", "romaji": "Gifu", "region": "中部", "regionKey": "chubu", "capital": "岐阜", "tagline": "白川鄉合掌村與飛驒高山古街"},
    {"code": "22", "nameZh": "靜岡縣", "nameJa": "静岡県", "romaji": "Shizuoka", "region": "中部", "regionKey": "chubu", "capital": "靜岡", "tagline": "富士山茶園、熱海溫泉與伊豆海岸"},
    {"code": "23", "nameZh": "愛知縣", "nameJa": "愛知県", "romaji": "Aichi", "region": "中部", "regionKey": "chubu", "capital": "名古屋", "tagline": "金鯱名古屋城、犬山城與戰國歷史"},
    {"code": "24", "nameZh": "三重縣", "nameJa": "三重県", "romaji": "Mie", "region": "近畿", "regionKey": "kinki", "capital": "津", "tagline": "日本心靈故鄉伊勢神宮與伊勢志摩海灣"},
    {"code": "25", "nameZh": "滋賀縣", "nameJa": "滋賀県", "romaji": "Shiga", "region": "近畿", "regionKey": "kinki", "capital": "大津", "tagline": "日本第一大湖琵琶湖與國寶彥根城"},
    {"code": "26", "nameZh": "京都府", "nameJa": "京都府", "romaji": "Kyoto", "region": "近畿", "regionKey": "kinki", "capital": "京都", "tagline": "千年古都、朱紅鳥居與四季庭園美學"},
    {"code": "27", "nameZh": "大阪府", "nameJa": "大阪府", "romaji": "Osaka", "region": "近畿", "regionKey": "kinki", "capital": "大阪", "tagline": "天下廚房美食天堂、霓虹街景與環球影城"},
    {"code": "28", "nameZh": "兵庫縣", "nameJa": "兵庫県", "romaji": "Hyogo", "region": "近畿", "regionKey": "kinki", "capital": "神戶", "tagline": "白鷺姬路城、異國風情神戶港與城崎溫泉"},
    {"code": "29", "nameZh": "奈良縣", "nameJa": "奈良県", "romaji": "Nara", "region": "近畿", "regionKey": "kinki", "capital": "奈良", "tagline": "古都鹿群、東大寺大佛與吉野千本櫻"},
    {"code": "30", "nameZh": "和歌山縣", "nameJa": "和歌山県", "romaji": "Wakayama", "region": "近畿", "regionKey": "kinki", "capital": "和歌山", "tagline": "熊野古道聖地、那智瀑布與高野山靈場"},
    {"code": "31", "nameZh": "鳥取縣", "nameJa": "鳥取県", "romaji": "Tottori", "region": "中國", "regionKey": "chugoku", "capital": "鳥取", "tagline": "日本最大海岸沙丘與山陰自然奇景"},
    {"code": "32", "nameZh": "島根縣", "nameJa": "島根県", "romaji": "Shimane", "region": "中國", "regionKey": "chugoku", "capital": "松江", "tagline": "神話結緣出雲大社與國寶松江城"},
    {"code": "33", "nameZh": "岡山縣", "nameJa": "岡山県", "romaji": "Okayama", "region": "中國", "regionKey": "chugoku", "capital": "岡山", "tagline": "晴天之國、倉敷美觀地區與岡山後樂園"},
    {"code": "34", "nameZh": "廣島縣", "nameJa": "広島県", "romaji": "Hiroshima", "region": "中國", "regionKey": "chugoku", "capital": "廣島", "tagline": "海上嚴島神社鳥居與廣島和平紀念公園"},
    {"code": "35", "nameZh": "山口縣", "nameJa": "山口県", "romaji": "Yamaguchi", "region": "中國", "regionKey": "chugoku", "capital": "山口", "tagline": "錦帶橋木造名橋、角島大橋與下關海峽"},
    {"code": "36", "nameZh": "德島縣", "nameJa": "徳島県", "romaji": "Tokushima", "region": "四國", "regionKey": "shikoku", "capital": "德島", "tagline": "鳴門巨大海潮漩渦、祖谷秘境與阿波舞"},
    {"code": "37", "nameZh": "香川縣", "nameJa": "香川県", "romaji": "Kagawa", "region": "四國", "regionKey": "shikoku", "capital": "高松", "tagline": "讚岐烏龍麵、栗林公園與瀨戶內藝術海島"},
    {"code": "38", "nameZh": "愛媛縣", "nameJa": "愛媛県", "romaji": "Ehime", "region": "四國", "regionKey": "shikoku", "capital": "松山", "tagline": "三千年歷史道後溫泉與松山城"},
    {"code": "39", "nameZh": "高知縣", "nameJa": "高知県", "romaji": "Kochi", "region": "四國", "regionKey": "shikoku", "capital": "高知", "tagline": "日本最後清流四萬十川與坂本龍馬故鄉"},
    {"code": "40", "nameZh": "福岡縣", "nameJa": "福岡県", "romaji": "Fukuoka", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "福岡", "tagline": "博多屋台拉麵、太宰府天滿宮與門司港"},
    {"code": "41", "nameZh": "佐賀縣", "nameJa": "佐賀県", "romaji": "Saga", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "佐賀", "tagline": "武雄溫泉美肌之湯、有田燒與唐津城"},
    {"code": "42", "nameZh": "長崎縣", "nameJa": "長崎県", "romaji": "Nagasaki", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "長崎", "tagline": "世界新三大夜景稻佐山、哥拉巴園與豪斯登堡"},
    {"code": "43", "nameZh": "熊本縣", "nameJa": "熊本県", "romaji": "Kumamoto", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "熊本", "tagline": "黑色名城熊本城與阿蘇壯闊破火山口"},
    {"code": "44", "nameZh": "大分縣", "nameJa": "大分県", "romaji": "Oita", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "大分", "tagline": "湧泉量日本第一的別府地獄與夢幻由布院"},
    {"code": "45", "nameZh": "宮崎縣", "nameJa": "宮崎県", "romaji": "Miyazaki", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "宮崎", "tagline": "神話峽谷高千穗與南國青島鬼之洗衣板"},
    {"code": "46", "nameZh": "鹿兒島縣", "nameJa": "鹿児島県", "romaji": "Kagoshima", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "鹿兒島", "tagline": "櫻島活火山絕景與屋久島千年繩文杉", "excludeCodesInFit": ["46222", "46523", "46524", "46525", "46527", "46529", "46530", "46531", "46532", "46533", "46534", "46535"]},
    {"code": "47", "nameZh": "沖繩縣", "nameJa": "沖縄県", "romaji": "Okinawa", "region": "九州・沖繩", "regionKey": "kyushu", "capital": "那霸", "tagline": "琉球王國文化、翡翠珊瑚海與南國離島度假"},
]

ATTRACTIONS = [
    # === 01 北海道 ===
    {
        "id": "sapporo-odori-park", "prefCode": "01", "municipalityCode": "01101", "municipalityName": "札幌市中央區",
        "name": "大通公園與札幌電視塔", "nameJa": "大通公園・さっぽろテレビ塔", "category": "城市地標",
        "tagline": "貫穿札幌市中心的四季花園大道與城市瞭望地標",
        "description": "大通公園橫跨札幌市中心約 1.5 公里，將城市劃分為南北兩側。春天丁香花盛開、夏天啤酒花園熱鬧非凡、秋天楓紅遍布，冬天則化身世界聞名的「札幌雪祭」主會場。\n\n公園東端的札幌電視塔高 147.2 公尺，登上 90 公尺高的展望台可以將大通公園筆直延伸的城市軸線、石狩平原與遠方的手稻山盡收眼底，黃昏至入夜的點燈景色尤為迷人。",
        "highlights": ["冬季札幌雪祭與白色樹燈節主場地", "登上電視塔展望台俯瞰筆直棋盤街景", "品嚐公園攤位現烤玉米與札幌拉麵"],
        "access": "札幌市營地下鐵「大通站」出口即達", "bestSeason": "四季皆宜（2 月雪祭、7–8 月夏祭最熱鬧）", "hours": "公園全天開放；電視塔 09:00–22:00",
        "wikiTitle": "Odori Park", "commonsQuery": "Odori Park Sapporo TV Tower"
    },
    {
        "id": "sapporo-clock-tower", "prefCode": "01", "municipalityCode": "01101", "municipalityName": "札幌市中央區",
        "name": "札幌市時計台", "nameJa": "札幌市時計台", "category": "歷史文化",
        "tagline": "見證北海道開拓史的明治時期紅屋頂木造鐘樓",
        "description": "建於 1878 年的札幌市時計台原為札幌農學校（現北海道大學）的演武場，是現存日本最古老的鐘樓建築之一，已被指定為國家重要文化財。\n\n在現代高樓林立的市中心之中，白色木造外牆搭配紅色屋頂與美式機械大鐘顯得典雅懷舊。每逢整點，清脆悠揚的鐘聲仍會準時響徹札幌街頭，館內二樓還重現了當年演武場與克拉克博士的歷史展覽。",
        "highlights": ["國家重要文化財與日本最古老運作鐘樓", "夜間點燈與冬季雪景映襯的紅白木屋", "館內詳細展示札幌農學校開拓歷史"],
        "access": "JR 札幌站南口步行約 10 分鐘，或地下鐵大通站步行 5 分鐘", "bestSeason": "全年皆宜", "hours": "08:45–17:10",
        "wikiTitle": "Sapporo Clock Tower", "commonsQuery": "Sapporo Clock Tower Hokkaido"
    },
    {
        "id": "hakodate-mountain", "prefCode": "01", "municipalityCode": "01202", "municipalityName": "函館市",
        "name": "函館山夜景", "nameJa": "函館山夜景", "category": "自然風景",
        "tagline": "被津輕海峽與函館灣夾擁的百萬美元扇形海港夜景",
        "description": "海拔 334 公尺的函館山是欣賞世界級港灣夜景的絕佳制高點。左右兩側被函館灣與津輕海峽溫柔包圍，形成獨一無二的雙弧線腰身地形，入夜後萬家燈火如同灑落在絲絨上的璀璨寶石。\n\n搭乘大型空中纜車僅需 3 分鐘即可抵達山頂展望台。建議於日落前 30 分鐘抵達，完整收藏夕陽染紅港灣、藍調時刻到燈火全亮的魔幻轉場。",
        "highlights": ["米其林綠色指南三星級絕景", "雙海灣夾峙形成的獨特沙漏狀光帶", "順遊山腳元町異人館坂道與紅磚倉庫"],
        "access": "函館市電「十字街站」步行約 10 分鐘至纜車山麓站", "bestSeason": "秋冬季空氣澄澈視野最佳", "hours": "纜車 10:00–22:00（季節微調）",
        "wikiTitle": "Mount Hakodate", "commonsQuery": "Mount Hakodate night view"
    },
    {
        "id": "hakodate-goryokaku", "prefCode": "01", "municipalityCode": "01202", "municipalityName": "函館市",
        "name": "五稜郭公園與五稜郭塔", "nameJa": "五稜郭公園・五稜郭タワー", "category": "歷史文化",
        "tagline": "江戶末期星形西洋要塞，春季化身粉紅櫻花海",
        "description": "五稜郭是日本第一座西洋星形稜堡要塞，也是幕末箱館戰爭的歷史舞台。登上 107 公尺高的五稜郭塔展望台，可以清晰俯瞰完整的五角星形護城河與中央復原的箱館奉行所。\n\n護城河畔種植了約 1,600 株染井吉野櫻，每年 4 月下旬至 5 月初盛開時，整座星形堡壘彷彿漂浮在粉紅雲海之中；冬季點燈「五稜星之夢」同樣夢幻動人。",
        "highlights": ["登塔俯瞰完美幾何五角星形護城河", "春季 1,600 株櫻花構成北海道代表花景", "探索箱館奉行所與土方歲三歷史故事"],
        "access": "函館市電「五稜郭公園前」步行約 15 分鐘", "bestSeason": "4 月下旬–5 月初賞櫻、12–2 月冬季點燈", "hours": "塔 09:00–18:00；公園自由散策",
        "wikiTitle": "Goryōkaku", "commonsQuery": "Goryokaku Hakodate tower sakura"
    },
    {
        "id": "otaru-canal", "prefCode": "01", "municipalityCode": "01203", "municipalityName": "小樽市",
        "name": "小樽運河", "nameJa": "小樽運河", "category": "歷史文化",
        "tagline": "煤氣燈、石造倉庫與飄雪交織的浪漫港口水岸",
        "description": "全長約 1,140 公尺的小樽運河曾是北海道海運貿易的心臟地帶。運河沿岸完整保留了大正至昭和初期的石造倉庫群，如今改建為玻璃工藝館、餐廳與咖啡廳。\n\n沿著石板散步道漫步，傍晚 63 座復古煤氣燈逐一亮起，溫暖燈光倒映在水面上，充滿濃郁懷舊情調。運河周邊的堺町通更能品嚐 LeTAO 起司蛋糕、新鮮海膽丼並選購精緻音樂盒。",
        "highlights": ["傍晚煤氣燈倒映與冬季雪燈之路祭典", "搭乘小樽運河遊船近距離欣賞歷史石倉", "步行可達堺町通玻璃工藝館與音樂盒堂"],
        "access": "JR「小樽站」步行約 8 分鐘", "bestSeason": "冬季雪景與秋季微涼傍晚最浪漫", "hours": "全天開放（遊船約 09:30–20:00）",
        "wikiTitle": "Otaru Canal", "commonsQuery": "Otaru Canal Hokkaido Japan"
    },
    {
        "id": "biei-blue-pond", "prefCode": "01", "municipalityCode": "01459", "municipalityName": "美瑛町",
        "name": "白金青池", "nameJa": "白金青い池", "category": "自然風景",
        "tagline": "鈷藍色夢幻池水與枯木倒影構成的北海道奇景",
        "description": "位於美瑛町白金溫泉附近的青池，原是為防範十勝岳火山泥流而興建的防災堰堤，卻因含有氫氧化鋁微粒的地下水與美瑛川交匯，在陽光散射下呈現如寶石般的夢幻鈷藍色。\n\n筆直佇立水中的枯萎日本落葉松與白樺倒影，隨天氣與季節變換出乳藍、翠綠到深邃靛青等不同色調；冬季結冰覆雪後更會舉辦夜間燈光秀，宛如仙境。",
        "highlights": ["晴朗上午最容易拍出澄澈湛藍鏡面", "四季截然不同的自然色彩與冬季夜間點燈", "順遊鄰近的白鬚瀑布與四季彩之丘"],
        "access": "JR「美瑛站」搭道北巴士約 20 分鐘至「白金青池入口」", "bestSeason": "5–10 月賞碧藍池水、11–4 月冬季點燈", "hours": "07:00–19:00（冬季點燈至 21:00）",
        "wikiTitle": "Blue Pond (Biei)", "commonsQuery": "Blue Pond Biei Hokkaido"
    },
    {
        "id": "furano-lavender", "prefCode": "01", "municipalityCode": "01229", "municipalityName": "富良野市",
        "name": "富良野花海與十勝岳展望", "nameJa": "富良野の丘と花畑", "category": "自然風景",
        "tagline": "連綿起伏的彩色丘陵花田與薰衣草香氣之夏",
        "description": "富良野盆地四周環繞十勝岳連峰與蘆別岳，每逢盛夏，山丘被紫色的薰衣草、金黃向日葵、紅白罌粟與鼠尾草編織成色彩斑斕的大地拼布。\n\n除了沿著國道 237 號「花人街道」自駕賞景，也可以造訪富良野起司工房、精靈露台森林木屋市集，並在清新高原微風中品嚐濃郁的薰衣草霜淇淋與香甜哈密瓜。",
        "highlights": ["7 月盛夏夢幻紫色薰衣草丘陵", "森林精靈露台夜間點燈木屋手作市集", "冬季化身為粉雪天堂富良野滑雪場"],
        "access": "JR 富良野線「富良野站」轉乘觀光巴士或自駕", "bestSeason": "7 月薰衣草盛開期、1–2 月粉雪季", "hours": "多數農場 08:30–17:30",
        "wikiTitle": "Furano, Hokkaido", "commonsQuery": "Furano lavender fields Hokkaido"
    },

    # === 02 青森 ===
    {
        "id": "hirosaki-castle", "prefCode": "02", "municipalityCode": "02202", "municipalityName": "弘前市",
        "name": "弘前城與弘前公園", "nameJa": "弘前城・弘前公園", "category": "歷史文化",
        "tagline": "東北現存唯一江戶天守，日本三大賞櫻名所",
        "description": "弘前城由津輕氏興建於 1611 年，是日本現存十二座江戶時代原裝天守之一。整座弘前公園種植超過 2,600 株櫻花樹，每逢 4 月下旬櫻花滿開，西護城河更會出現極負盛名的「花筏」——數百萬片落櫻將整條河道鋪成粉紅絨毯。\n\n透過滿枝垂櫻眺望朱紅下乘橋與遠方的岩木山殘雪，被譽為一生必看的日本絕景。",
        "highlights": ["現存十二天守之一與百年護城河遺構", "春末極致浪漫的粉紅「花筏」櫻花河道", "秋冬分別舉辦楓葉祭與雪燈籠祭"],
        "access": "JR「弘前站」搭土手町循環巴士約 15 分鐘", "bestSeason": "4 月下旬–5 月初（櫻花祭）", "hours": "09:00–17:00（櫻花季延長）",
        "wikiTitle": "Hirosaki Castle", "commonsQuery": "Hirosaki Castle sakura moat"
    },
    {
        "id": "oirase-gorge", "prefCode": "02", "municipalityCode": "02206", "municipalityName": "十和田市",
        "name": "奧入瀨溪流", "nameJa": "奥入瀬渓流", "category": "自然風景",
        "tagline": "長達 14 公里的苔岩清流、瀑布群與山毛櫸原生林",
        "description": "從十和田湖「子之口」流向燒山的奧入瀨溪流，被列為國家特別名勝與天然紀念物。沿途佈滿超過十座姿態各異的瀑布，其中「銚子大瀑布」與「阿修羅之流」最具代表性。\n\n平緩好走的木棧道與林間步道緊貼溪畔，初夏一片新綠清涼避暑，深秋整片溪谷轉為金黃與豔紅交織的楓葉長廊，彷彿走進自然美術館。",
        "highlights": ["14 公里平緩親水步道，適合健行或騎單車", "必拍景點：阿修羅之流、雲井瀑布、銚子大瀑布", "可串聯神秘火山口湖「十和田湖」遊船"],
        "access": "JR 青森站或八戶站搭乘 JR 巴士「みずうみ號／おいらせ號」", "bestSeason": "5–6 月新綠、10 月中下旬楓紅", "hours": "全天開放（建議白天散策）",
        "wikiTitle": "Oirase Gorge", "commonsQuery": "Oirase Gorge Aomori autumn"
    },

    # === 03 岩手 ===
    {
        "id": "chusonji-temple", "prefCode": "03", "municipalityCode": "03402", "municipalityName": "平泉町",
        "name": "中尊寺金色堂", "nameJa": "中尊寺金色堂", "category": "歷史文化",
        "tagline": "奧州藤原氏打造的燦爛黃金佛堂與世界文化遺產",
        "description": "位於岩手縣平泉町的中尊寺創建於西元 850 年，於 12 世紀在奧州藤原氏的庇護下綻放極致榮華，並於 2011 年登錄為世界文化遺產。\n\n沿著數百年老杉木夾道的「月見坂」拾級而上，即可抵達最負盛名的「金色堂」。堂內外通體覆蓋金箔，並鑲嵌螺鈿與象牙細工，完整呈現平安時代佛教淨土美學的巔峰。",
        "highlights": ["世界文化遺產「平泉」核心代表建築", "通體金箔與螺鈿裝飾的國寶金色堂", "百年杉木林蔭參道「月見坂」氣氛幽靜"],
        "access": "JR 東北本線「平泉站」搭乘巡迴巴士「るんるん」約 10 分鐘", "bestSeason": "秋季楓紅與春季新綠", "hours": "08:30–17:00（冬季至 16:30）",
        "wikiTitle": "Chūson-ji", "commonsQuery": "Chuson-ji Hiraizumi Iwate"
    },

    # === 04 宮城 ===
    {
        "id": "matsushima-bay", "prefCode": "04", "municipalityCode": "04401", "municipalityName": "松島町",
        "name": "日本三景・松島灣", "nameJa": "松島湾・五大堂", "category": "自然風景",
        "tagline": "260 餘座青松奇岩小島星羅棋布的詩意海灣",
        "description": "松島與宮島、天橋立並列為「日本三景」。海灣內點綴著 260 多座經海浪長年雕琢的凝灰岩小島，島上覆滿翠綠赤松與黑松，俳聖松尾芭蕉造訪時亦為之讚嘆。\n\n除了搭乘松島灣觀光船穿梭群島之間，更能走過朱紅色透空木橋參訪海岬上的「五大堂」，以及國寶禪寺「瑞嚴寺」，品嚐現烤肥美的松島牡蠣。",
        "highlights": ["搭乘海灣遊船近距離欣賞仁王島等奇岩", "步行至海上紅橋與伊達政宗修建的五大堂", "必嚐冬季炭烤松島牡蠣與毛豆奶昔"],
        "access": "JR 仙石線「松島海岸站」步行約 7 分鐘", "bestSeason": "全年皆宜（冬季牡蠣最肥美）", "hours": "海灣全天；遊船 09:00–16:00",
        "wikiTitle": "Matsushima", "commonsQuery": "Matsushima Bay Godaido Miyagi"
    },
    {
        "id": "sendai-castle", "prefCode": "04", "municipalityCode": "04101", "municipalityName": "仙台市青葉區",
        "name": "仙台城跡（青葉城）", "nameJa": "仙台城跡（青葉城址）", "category": "歷史文化",
        "tagline": "獨眼龍伊達政宗騎馬像俯瞰杜之都仙台全景",
        "description": "由戰國名將伊達政宗築造於青葉山崖頂的仙台城，以天然懸崖與廣瀨川作為屏障，是東北最具代表性的名城遺址。\n\n站在本丸跡的伊達政宗騎馬銅像旁，可以一覽無遺地眺望整個仙台市區與太平洋方向。園區內的青葉城資料展示館也提供 VR 重現江戶時期華麗的本丸大廣間。",
        "highlights": ["經典地標伊達政宗騎馬銅像合影", "青葉山高台飽覽杜之都仙台城市全景", "順遊鄰近華麗的伊達家靈廟「瑞鳳殿」"],
        "access": "仙台站搭乘觀光巴士「盧葡兒仙台」約 25 分鐘", "bestSeason": "春櫻、秋楓與清爽晴日", "hours": "城跡全天開放；展示館 09:00–17:00",
        "wikiTitle": "Sendai Castle", "commonsQuery": "Sendai Castle Date Masamune statue"
    },

    # === 05 秋田 ===
    {
        "id": "kakunodate-samurai", "prefCode": "05", "municipalityCode": "05215", "municipalityName": "仙北市",
        "name": "角館武家屋敷與田澤湖", "nameJa": "角館武家屋敷通り", "category": "歷史文化",
        "tagline": "陸奧小京都黑板牆武士宅邸與深邃琉璃湖水",
        "description": "仙北市擁有「陸奧小京都」美譽的角館町，江戶時代的武士宅邸群沿著寬闊的武家屋敷通整齊排列。深黑色板牆映襯著春天如瀑布傾瀉的粉紅枝垂櫻，以及秋天燃燒般的楓紅，美得如詩如畫。\n\n同位於仙北市的「田澤湖」水深 423.4 公尺，為日本最深湖泊，湖畔閃耀的金色辰子像與鈷藍湖面同樣令人流連忘返。",
        "highlights": ["漫步 400 年歷史黑牆武家屋敷與青柳家", "春季枝垂櫻與檜木內川堤櫻花隧道", "順遊日本最深湖泊田澤湖與乳頭溫泉鄉"],
        "access": "秋田新幹線「角館站」步行約 15–20 分鐘", "bestSeason": "4 月下旬賞櫻、11 月上旬賞楓", "hours": "街區全天；各宅邸約 09:00–17:00",
        "wikiTitle": "Kakunodate", "commonsQuery": "Kakunodate samurai district Akita"
    },

    # === 06 山形 ===
    {
        "id": "ginzan-onsen", "prefCode": "06", "municipalityCode": "06212", "municipalityName": "尾花澤市",
        "name": "銀山溫泉", "nameJa": "銀山温泉", "category": "溫泉療癒",
        "tagline": "木造多層旅館與昏黃煤氣燈交織的大正浪漫雪國秘湯",
        "description": "沿著銀山川兩岸林立著三至四層樓高的木造傳統溫泉旅館，外牆飾以精美的鏝繪灰泥浮雕，散發濃郁的大正浪漫氣息，也是許多人心目中宛如動畫《神隱少女》場景的夢幻溫泉街。\n\n每當黃昏降臨，街邊煤氣燈逐一點亮，鵝毛大雪輕輕飄落於木橋與屋簷之上，暖黃光影映照雪白街道，構成日本最令人屏息的冬日絕景。",
        "highlights": ["大正時期木造溫泉旅館與煤氣燈夜景", "川畔免費足湯「和樂足湯」暖心歇腳", "步行探索街尾白銀瀑布與昔日銀礦坑道"],
        "access": "JR 山形新幹線「大石田站」轉乘路線巴士約 40 分鐘", "bestSeason": "12 月下旬–2 月雪季最夢幻", "hours": "溫泉街全天開放（冬季夜間入街需留意管制）",
        "wikiTitle": "Ginzan Onsen", "commonsQuery": "Ginzan Onsen Yamagata snow"
    },

    # === 07 福島 ===
    {
        "id": "tsuruga-castle", "prefCode": "07", "municipalityCode": "07202", "municipalityName": "會津若松市",
        "name": "會津若松城（鶴城）", "nameJa": "鶴ヶ城（会津若松城）", "category": "歷史文化",
        "tagline": "日本唯一赤瓦天守閣，承載白虎隊與幕末動盪傳奇",
        "description": "會津若松城又名「鶴城」，是日本唯一採用赤瓦鋪設屋頂的天守閣。白牆配赤瓦在藍天、春櫻與白雪映襯下格外醒目，展現出剛柔並濟的建築美感。\n\n城內展示會津藩的歷史文化與戊辰戰爭故事，登上五樓展望台可遠眺磐梯山與會津盆地；城郭內的茶室「麟閣」則是茶聖千利休之子所建，可在此細品抹茶與和菓子。",
        "highlights": ["全日本獨一無二的赤瓦天守閣建築", "約千株櫻花環繞的東北賞櫻名所", "在歷史茶室「麟閣」品嚐道地會津抹茶"],
        "access": "JR「會津若松站」搭市區周遊巴士「ハイカラさん」約 20 分鐘", "bestSeason": "4 月中旬賞櫻、10 月下旬賞楓、冬季雪城", "hours": "08:30–17:00",
        "wikiTitle": "Aizuwakamatsu Castle", "commonsQuery": "Aizuwakamatsu Castle Tsuruga Fukushima"
    },

    # === 08 茨城 ===
    {
        "id": "hitachi-seaside-park", "prefCode": "08", "municipalityCode": "08221", "municipalityName": "常陸那珂市",
        "name": "國營常陸海濱公園", "nameJa": "国営ひたち海浜公園", "category": "自然風景",
        "tagline": "春天的粉蝶花藍海與秋天的火紅掃帚草山丘",
        "description": "面向太平洋的國營常陸海濱公園佔地廣達 215 公頃，其中「見晴之丘」是全日本最著名的花卉奇觀之一。\n\n每年 4 月下旬至 5 月上旬，約 530 萬株粉蝶花（Nemophila）同時綻放，將整座山丘染成與天空和大海無縫相接的湛藍花海；到了 10 月中旬，3 萬多株圓滾滾的掃帚草則會轉為火紅絨球，一年四季都美得像童話繪本。",
        "highlights": ["春季 530 萬株粉蝶花與藍天大海相連的絕景", "秋季火紅毛茸茸掃帚草山丘", "園區提供單車道、遊樂園與海景咖啡廳"],
        "access": "JR 常磐線「勝田站」搭巴士約 15–20 分鐘", "bestSeason": "4 月下旬–5 月初粉蝶花、10 月中旬掃帚草", "hours": "09:30–17:00（季節微調）",
        "wikiTitle": "Hitachi Seaside Park", "commonsQuery": "Hitachi Seaside Park nemophila kochia"
    },

    # === 09 栃木 ===
    {
        "id": "nikko-toshogu", "prefCode": "09", "municipalityCode": "09206", "municipalityName": "日光市",
        "name": "日光東照宮與華嚴瀑布", "nameJa": "日光東照宮", "category": "歷史文化",
        "tagline": "極盡金碧輝煌工藝美學的德川家康靈廟世界遺產",
        "description": "座落於日光高聳杉木林間的日光東照宮，是祭祀江戶幕府初代將軍德川家康的世界文化遺產。建築群匯聚了江戶初期最頂尖的雕刻、漆藝與金箔工藝，超過 5,000 件精雕細琢的裝飾令人目不暇給。\n\n最具人氣的包含國寶「陽明門」、象徵處世智慧的「三猿（非禮勿視、勿言、勿聽）」以及左甚五郎雕刻的「眠貓」。往奧日光延伸更能一睹日本三大名瀑之一的華嚴瀑布與中禪寺湖。",
        "highlights": ["金碧輝煌的國寶「陽明門」與唐門", "尋找可愛的三猿雕刻、眠貓與鳴龍天井", "順遊中禪寺湖與 97 公尺高華嚴瀑布"],
        "access": "東武日光站或 JR 日光站搭巴士約 10 分鐘至「神橋／表參道」", "bestSeason": "10 月中旬–11 月上旬紅葉季最壯觀", "hours": "09:00–17:00（11–3 月至 16:00）",
        "wikiTitle": "Nikkō Tōshō-gū", "commonsQuery": "Nikko Toshogu Yomeimon Japan"
    },

    # === 10 群馬 ===
    {
        "id": "kusatsu-onsen", "prefCode": "10", "municipalityCode": "10426", "municipalityName": "草津町",
        "name": "草津溫泉・湯畑", "nameJa": "草津温泉・湯畑", "category": "溫泉療癒",
        "tagline": "連年蟬聯日本第一溫泉寶座的蒸騰湯煙與湯揉文化",
        "description": "與有馬、下呂並列「日本三大名泉」的草津溫泉，擁有全日本第一的自然湧泉量。溫泉街正中央的「湯畑」每分鐘湧出約 4,000 公升滾燙強酸性硫磺泉，經木製導流槽降溫後形成壯觀的翠綠湯瀑。\n\n白煙裊裊的湯畑周邊環繞石板步道、免費足湯與浴衣旅人，入夜點燈後更添迷離美感；別錯過欣賞傳統「湯揉與舞蹈」表演，體驗用長木板拍打攪拌泉水的百年智慧。",
        "highlights": ["每分鐘 4,000 公升湧出的壯觀中心「湯畑」", "必看「熱乃湯」傳統湯揉攪泉表演", "漫步西之河原公園享受山谷露天大浴池"],
        "access": "JR「長野原草津口站」轉乘 JR 巴士約 25 分鐘", "bestSeason": "秋冬冷冽時節泡湯與夜間點燈最具氣氛", "hours": "湯畑全天開放；熱乃湯依場次開放",
        "wikiTitle": "Kusatsu Onsen", "commonsQuery": "Kusatsu Onsen Yubatake Gunma"
    },

    # === 11 埼玉 ===
    {
        "id": "kawagoe-koedo", "prefCode": "11", "municipalityCode": "11201", "municipalityName": "川越市",
        "name": "小江戶川越藏造老街", "nameJa": "川越・蔵造りの町並み", "category": "歷史文化",
        "tagline": "距東京僅半小時的江戶黑瓦商屋、時之鐘與冰川神社",
        "description": "川越保留了大量江戶至明治時期的防火土藏造建築，厚重的黑瓦屋頂與雙開大門沿著一番街兩側延綿，因而博得「小江戶」美名。\n\n街區地標「時之鐘」至今仍每日四次敲響報時；周邊的菓子屋橫丁飄散著烤地瓜與傳統糖果香氣，而以結緣聞名的「川越冰川神社」夏季更會懸掛數千個彩繪風鈴，清脆悅耳。",
        "highlights": ["在報時地標「時之鐘」旁穿和服漫步老街", "品嚐川越名物蕃薯甜點與百年鰻魚飯", "參訪結緣聖地冰川神社，釣鯛魚籤詩"],
        "access": "東武東上線「川越站」或西武新宿線「本川越站」步行或搭巡迴巴士", "bestSeason": "夏季風鈴祭、10 月川越祭與春秋微涼季節", "hours": "老街全天；商店多為 10:00–17:30",
        "wikiTitle": "Kawagoe, Saitama", "commonsQuery": "Kawagoe Toki no Kane Kurazukuri"
    },

    # === 12 千葉 ===
    {
        "id": "tokyo-disney-resort", "prefCode": "12", "municipalityCode": "12227", "municipalityName": "浦安市",
        "name": "東京迪士尼度假區", "nameJa": "東京ディズニーリゾート", "category": "主題樂園",
        "tagline": "夢幻城堡與全球唯一海洋主題樂園的歡樂王國",
        "description": "座落於千葉縣浦安市東京灣畔的東京迪士尼度假區，包含經典童話「東京迪士尼樂園」與全球獨一無二的「東京迪士尼海洋」兩大主題園區。\n\n無論是佇立中心氣勢恢宏的灰姑娘城堡、地中海港灣的普羅米修斯火山，或是全新夢幻泉鄉園區，細緻入微的場景設計、盛大日間遊行與璀璨夜間煙火表演，讓大人與小孩都能沉浸在純粹的魔法世界。",
        "highlights": ["雙園區暢遊：經典童話樂園與獨創海洋冒險", "季節限定花車遊行與夜間光雕煙火秀", "迪士尼度假區單軌電車與主題飯店體驗"],
        "access": "JR 京葉線「舞濱站」出站即達", "bestSeason": "全年皆宜（萬聖節與聖誕季氣氛最夢幻）", "hours": "09:00–21:00（依官方公告）",
        "wikiTitle": "Tokyo DisneySea", "commonsQuery": "Tokyo Disneyland DisneySea Cinderella Castle"
    },
    {
        "id": "naritasan-shinshoji", "prefCode": "12", "municipalityCode": "12211", "municipalityName": "成田市",
        "name": "成田山新勝寺與表參道", "nameJa": "成田山新勝寺", "category": "歷史文化",
        "tagline": "千年不動明王古剎與香氣四溢的百年現烤鰻魚飯老街",
        "description": "擁有超過千年歷史的成田山新勝寺是關東首屈一指的靈場名寺，境內坐落仁王門、三重塔、釋迦堂等多座國家重要文化財，後方更藏有廣闊優美的池泉迴遊式「成田山公園」。\n\n通往寺院的 800 公尺表參道兩旁林立著古色古香的木造店舖，最令人難忘的就是多家百年老店在門前現場剖烤鰻魚的誘人炭火香氣。",
        "highlights": ["參拜莊嚴大本堂與色彩繽紛的江戶三重塔", "於表參道品嚐百年老店現烤炭火鰻魚飯", "距離成田機場僅一站，極適合作為行程首末站"],
        "access": "JR「成田站」或京成「京成成田站」步行約 10–15 分鐘", "bestSeason": "春季梅櫻與秋季成田山公園紅葉", "hours": "寺院境內全天（本堂約 06:00–16:00）",
        "wikiTitle": "Narita-san", "commonsQuery": "Naritasan Shinshoji temple Chiba"
    },

    # === 13 東京都 ===
    {
        "id": "tokyo-sensoji", "prefCode": "13", "municipalityCode": "13106", "municipalityName": "台東區",
        "name": "淺草寺與雷門", "nameJa": "浅草寺・雷門", "category": "歷史文化",
        "tagline": "東京最古老佛寺、巨型紅燈籠與熱鬧仲見世商店街",
        "description": "創建於西元 628 年的淺草寺是東京最具代表性的古老名剎。懸掛著重達 700 公斤巨大紅燈籠的「雷門」是每位旅人必訪的東京起點。\n\n穿過雷門踏上 250 公尺長的仲見世通，兩側匯聚人形燒、炸饅頭與江戶工藝品老舖；步入本堂前在常香爐薰香祈福，更能遠眺朱紅五重塔與現代東京晴空塔同框的古今交會絕景。",
        "highlights": ["標誌性巨型雷門大燈籠與仲見世百年小食", "求支靈驗御神籤並欣賞夜間點燈五重塔", "換上和服乘坐人力車穿梭下町巷弄"],
        "access": "東京 Metro 銀座線／都營淺草線「淺草站」步行約 5 分鐘", "bestSeason": "全年皆宜（隅田川櫻花與花火季尤佳）", "hours": "境內全天開放；本堂 06:00–17:00",
        "wikiTitle": "Sensō-ji", "commonsQuery": "Sensoji Kaminarimon Asakusa Tokyo"
    },
    {
        "id": "tokyo-ueno-park", "prefCode": "13", "municipalityCode": "13106", "municipalityName": "台東區",
        "name": "上野恩賜公園與阿美橫丁", "nameJa": "上野恩賜公園", "category": "歷史文化",
        "tagline": "博物館聚落、千本櫻大道與充滿活力的下町商店街",
        "description": "上野恩賜公園是日本最早指定的公園之一，園區內薈萃東京國立博物館、國立西洋美術館、上野動物園與不忍池，是文化與自然完美融合的都會綠洲。\n\n每年春天園內約 1,200 株櫻花夾道盛放，成為東京最熱鬧的賞花名所；走出公園南側即是洋溢昭和人情味的「阿美橫丁」商店街，海產、零食與居酒屋應有盡有。",
        "highlights": ["一站暢遊東京國立博物館與西洋美術館", "不忍池夏日滿池荷花與天鵝船悠閒時光", "阿美橫丁平價採買藥妝、零食與海鮮丼"],
        "access": "JR「上野站」公園口出站即達", "bestSeason": "3 月下旬–4 月初賞櫻、11 月銀杏", "hours": "公園 05:00–23:00",
        "wikiTitle": "Ueno Park", "commonsQuery": "Ueno Park Tokyo sakura Shinobazu"
    },
    {
        "id": "tokyo-shibuya-crossing", "prefCode": "13", "municipalityCode": "13113", "municipalityName": "澀谷區",
        "name": "澀谷十字路口與 SHIBUYA SKY", "nameJa": "渋谷スクランブル交差点・SHIBUYA SKY", "category": "城市地標",
        "tagline": "世界最繁忙人潮路口與 229 公尺高空 360 度露天展望",
        "description": "每當綠燈亮起，高達數千名行人同時從四面八方跨越交錯，澀谷全向十字路口已成為現代東京活力的全球象徵。站前的忠犬八公銅像更是最經典的相約地標。\n\n鄰近高樓 Shibuya Scramble Square 頂樓的「SHIBUYA SKY」擁有無遮蔽的 360 度高空戶外平台，站在玻璃轉角可將十字路口、東京鐵塔、晴空塔乃至晴朗日子的富士山一覽無遺。",
        "highlights": ["親身走過全球最具代表性的全向十字路口", "登上 SHIBUYA SKY 捕捉夢幻黃昏與百萬夜景", "深入潮流發源地中心街、宮下公園與表參道"],
        "access": "JR／東京 Metro／東急「澀谷站」直結", "bestSeason": "全年皆宜（秋冬季傍晚最容易看見富士山）", "hours": "SHIBUYA SKY 10:00–22:30（需提前預約）",
        "wikiTitle": "Shibuya Crossing", "commonsQuery": "Shibuya Crossing Tokyo night"
    },
    {
        "id": "tokyo-meiji-jingu", "prefCode": "13", "municipalityCode": "13113", "municipalityName": "澀谷區",
        "name": "明治神宮", "nameJa": "明治神宮", "category": "歷史文化",
        "tagline": "隱身原宿繁華街頭旁、由十萬株林木環抱的靜謐聖域",
        "description": "緊鄰潮流熱點原宿站，步過高達 12 公尺的台灣檜木大鳥居，城市喧囂瞬間被 70 萬平方公尺的蒼鬱森林隔絕。這片人工種植超過百年的常綠闊葉林，如今已形成生機盎然的自然生態。\n\n沿著碎石參道前行，途經壯觀的彩繪清酒樽牆與葡萄酒樽牆，莊嚴素雅的本殿前常能偶遇典雅的傳統神前婚禮隊伍。",
        "highlights": ["穿過巨型檜木大鳥居感受都會森浴奇蹟", "打卡壯觀的彩繪清酒樽與法國葡萄酒樽牆", "參拜完即刻順遊原宿竹下通與表參道"],
        "access": "JR 山手線「原宿站」或東京 Metro「明治神宮前站」步行 1 分鐘", "bestSeason": "全年皆宜（6 月菖蒲園花開、新年初詣）", "hours": "日出開門至日落閉門",
        "wikiTitle": "Meiji Shrine", "commonsQuery": "Meiji Shrine Tokyo torii sake barrels"
    },
    {
        "id": "tokyo-tower", "prefCode": "13", "municipalityCode": "13103", "municipalityName": "港區",
        "name": "東京鐵塔", "nameJa": "東京タワー", "category": "城市地標",
        "tagline": "陪伴東京一甲子的紅白經典高塔與溫暖橘紅夜色",
        "description": "高 332.9 公尺的東京鐵塔自 1958 年落成以來，一直是東京最溫柔浪漫的靈魂地標。鮮明的國際橘與白色塔身在日落後點亮經典暖橘「陸標燈光」，散發無可取代的復古魅力。\n\n除了登上 150 公尺主展望台與 250 公尺頂層展望台飽覽東京灣與港區天際線，從鄰近的增上寺、芝公園與麻布台之丘遠望鐵塔，更是攝影愛好者的夢幻取景地。",
        "highlights": ["增上寺朱紅寺院與東京鐵塔同框經典構圖", "登上 250 公尺 Top Deck 享受高空導覽", "鄰近芝公園草坪野餐與六本木夜景漫步"],
        "access": "都營大江戶線「赤羽橋站」步行約 5 分鐘", "bestSeason": "全年皆宜（秋冬夜晚點燈特別澄澈）", "hours": "09:00–22:30",
        "wikiTitle": "Tokyo Tower", "commonsQuery": "Tokyo Tower night Zojoji"
    },
    {
        "id": "tokyo-shinjuku-gyoen", "prefCode": "13", "municipalityCode": "13104", "municipalityName": "新宿區",
        "name": "新宿御苑", "nameJa": "新宿御苑", "category": "自然風景",
        "tagline": "融合日式、英式與法式三大庭園美學的皇室都會綠洲",
        "description": "原為江戶時代大名宅邸與皇室庭園的新宿御苑，在摩天大樓環伺的新宿中心開闢出一片 58.3 公頃的寧靜天堂。園內巧妙融合池泉迴遊式日本庭園、開闊英式風景庭園與對稱法式整形庭園。\n\n園內種植多達 65 個品種、約千株櫻花，賞櫻期從 2 月一路延續至 4 月下旬；秋天的懸鈴木林蔭大道與楓紅倒影，以及大溫室熱帶植物同樣令人流連忘返。",
        "highlights": ["三大風格庭園與《言葉之庭》取景涼亭", "長達兩個月的多品種櫻花接力綻放", "遠離喧囂、在寬闊草坪享受城市野餐"],
        "access": "東京 Metro 丸之內線「新宿御苑前站」步行 5 分鐘", "bestSeason": "3–4 月賞櫻、11 月紅葉與銀杏", "hours": "09:00–16:00（週一休園，季節延長）",
        "wikiTitle": "Shinjuku Gyo-en", "commonsQuery": "Shinjuku Gyoen National Garden Tokyo"
    },
    {
        "id": "tokyo-imperial-palace", "prefCode": "13", "municipalityCode": "13101", "municipalityName": "千代田區",
        "name": "皇居外苑與東京車站", "nameJa": "皇居・東京駅丸の内駅舎", "category": "歷史文化",
        "tagline": "江戶城石垣二重橋、黑松廣場與紅磚百年東京車站",
        "description": "位於東京心臟地帶的皇居前身為江戶城，廣闊的護城河、宏偉巨石城牆與優雅的「二重橋」見證了四百年的日本歷史。皇居東御苑免費對公眾開放，可近距離欣賞天守台遺跡與四季花木。\n\n沿著行幸通銀杏大道步行 10 分鐘，即可抵達復原大正時代華麗圓頂的紅磚「東京車站丸之內驛舍」，入夜暖黃燈光照亮紅磚外牆，典雅動人。",
        "highlights": ["打卡皇居正門石橋（二重橋）與護城河天鵝", "免費漫步皇居東御苑與千鳥之淵櫻花步道", "欣賞紅磚百年建築東京車站丸之內圓頂與夜景"],
        "access": "JR「東京站」丸之內中央口步行約 10 分鐘", "bestSeason": "3–4 月千鳥之淵櫻花、11 月丸之內銀杏與點燈", "hours": "外苑全天；東御苑 09:00–16:30（週一五休）",
        "wikiTitle": "Tokyo Imperial Palace", "commonsQuery": "Tokyo Imperial Palace Nijubashi Tokyo Station"
    },
    {
        "id": "tokyo-skytree", "prefCode": "13", "municipalityCode": "13107", "municipalityName": "墨田區",
        "name": "東京晴空塔", "nameJa": "東京スカイツリー", "category": "城市地標",
        "tagline": "高達 634 公尺的世界最高自立式電波塔與高空雲端視角",
        "description": "座落於墨田區隅田川東岸的東京晴空塔高達 634 公尺，設計靈感源自日本傳統五重塔的抗震心柱構造，塔身採用帶著淡青光澤的「晴空藍白」配色。\n\n搭乘高速電梯僅 50 秒即可抵達 350 公尺天望甲板，更可進一步攀升至 450 公尺天望迴廊，沿著玻璃空中坡道漫步雲端；塔下的晴空街道匯集超過 300 間名店與墨田水族館。",
        "highlights": ["450 公尺天望迴廊俯瞰關東平原與富士山", "夜間三種主題燈光（粹、雅、幟）輪番變換", "塔底晴空街道美食購物與墨田水族館"],
        "access": "東武晴空塔線「東京晴空塔站」或半藏門線「押上站」直結", "bestSeason": "全年皆宜（冬季晴朗視野可達 70 公里）", "hours": "10:00–21:00",
        "wikiTitle": "Tokyo Skytree", "commonsQuery": "Tokyo Skytree Sumida River"
    },

    # === 14 神奈川 ===
    {
        "id": "kamakura-daibutsu", "prefCode": "14", "municipalityCode": "14204", "municipalityName": "鎌倉市",
        "name": "鎌倉大佛與江之電海岸", "nameJa": "鎌倉大仏（高徳院）", "category": "歷史文化",
        "tagline": "靜坐海風中的千年青銅大佛與青春感十足的湘南海濱鐵道",
        "description": "鎌倉曾是日本第一個武家政權「鎌倉幕府」的古都。高德院內的國寶「鎌倉大佛」高約 11.3 公尺，因大佛殿曾於室町時代遭海嘯沖毀，從此數百年來便在藍天與青山懷抱中靜靜端坐。\n\n串聯鎌倉與藤澤的復古綠色電車「江之電」沿著湘南海岸奔馳，途經長谷寺、鎌倉高校前平交道與江之島，處處洋溢日劇般的清爽海風與懷舊氣息。",
        "highlights": ["瞻仰國寶青銅大佛並可入佛像內部參觀", "搭乘復古江之電飽覽湘南海岸與富士山", "6 月長谷寺與明月院夢幻繡球花季"],
        "access": "江之電「長谷站」步行約 7 分鐘", "bestSeason": "6 月繡球花、11 月紅葉與晴朗冬日看富士山", "hours": "08:00–17:30（10–3 月至 17:00）",
        "wikiTitle": "Kōtoku-in", "commonsQuery": "Kamakura Daibutsu Enoden Japan"
    },
    {
        "id": "hakone-ashinoko", "prefCode": "14", "municipalityCode": "14382", "municipalityName": "箱根町",
        "name": "箱根蘆之湖與大涌谷", "nameJa": "箱根・芦ノ湖と箱根神社", "category": "溫泉療癒",
        "tagline": "水中朱紅平和鳥居、海賊船航遊富士山倒影與火山溫泉鄉",
        "description": "距離東京僅約 90 分鐘車程的箱根，是結合火山地熱、湖光山色、美術館與頂級溫泉旅館的經典度假勝地。\n\n搭乘復古海賊觀光船橫渡湛藍的火山口湖「蘆之湖」，湖畔箱根神社聳立水中的「平和之鳥居」與遠處雪白富士山構成絕美畫面；轉乘空中纜車飛越白煙升騰的「大涌谷」，別忘了品嚐相傳吃一顆能延壽七年的黑玉子溫泉蛋。",
        "highlights": ["箱根神社水中鳥居與蘆之湖海賊船巡航", "搭乘空中纜車鳥瞰地熱蒸騰的大涌谷", "體驗箱根十七湯溫泉與雕刻之森美術館"],
        "access": "小田急浪漫特快至「箱根湯本站」轉乘登山電車與纜車", "bestSeason": "秋楓與冬季晴朗能見富士山倒影", "hours": "蘆之湖海賊船與纜車約 09:00–17:00",
        "wikiTitle": "Lake Ashi", "commonsQuery": "Lake Ashi Hakone Shrine torii Fuji"
    },
    {
        "id": "yokohama-minatomirai", "prefCode": "14", "municipalityCode": "14103", "municipalityName": "橫濱市西區",
        "name": "橫濱港未來 21 與紅磚倉庫", "nameJa": "横浜みなとみらい21", "category": "城市地標",
        "tagline": "摩天輪、紅磚百年倉庫與海風拂面的璀璨港灣天際線",
        "description": "橫濱是日本近代開港先驅，海灣畔的「港未來 21」將現代摩天建築與百年港灣歷史完美融合。大摩天輪 Cosmo Clock 21、地標塔與帆船造型洲際飯店勾勒出極具辨識度的海港輪廓。\n\n沿著臨海步道漫步至明治時期興建的「橫濱紅磚倉庫」，品嚐海景早午餐或逛市集，更可順遊日本最大中華街與山下公園。",
        "highlights": ["傍晚搭乘空中纜車 YOKOHAMA AIR CABIN 賞港灣夕陽", "橫濱紅磚倉庫文創市集與季節活動", "順遊杯麵博物館與山下公園冰川丸郵輪"],
        "access": "港未來線「港未來站」或 JR「櫻木町站」步行即達", "bestSeason": "全年皆宜（夜晚海港燈火最迷人）", "hours": "街區全天開放；商場多至 20:00–21:00",
        "wikiTitle": "Minato Mirai 21", "commonsQuery": "Yokohama Minato Mirai night red brick"
    },

    # === 15 新潟 ===
    {
        "id": "sado-island-tarai", "prefCode": "15", "municipalityCode": "15224", "municipalityName": "佐渡市",
        "name": "佐渡島・盆舟與佐渡金山", "nameJa": "佐渡島・たらい舟と佐渡金山", "category": "自然風景",
        "tagline": "世界遺產佐渡金山、清澈海灣木盆舟與壯闊日本海海岸",
        "description": "漂浮於日本海上的佐渡島是日本第二大離島，擁有豐富的自然奇景與江戶掏金歷史。已登錄為世界文化遺產的「佐渡金山」保留了四百年採礦坑道與道遊之割戶奇觀。\n\n在南端的小木海岸，還能親身搭乘當地獨有的圓形「盆舟（たらい舟）」，由身穿傳統服飾的船娘搖櫓穿梭清澈見底的岩礁海灣，宛如置身奇幻動畫場景。",
        "highlights": ["體驗小木港獨一無二的傳統木製盆舟", "探訪世界文化遺產佐渡金山與道遊之割戶", "欣賞大野龜海岸初夏滿山金黃萱草花"],
        "access": "新潟港搭乘高速水翼船約 67 分鐘至兩津港", "bestSeason": "5–10 月海況平穩氣候宜人", "hours": "佐渡金山 08:30–17:00",
        "wikiTitle": "Sado, Niigata", "commonsQuery": "Sado Island Niigata Japan taraibune"
    },

    # === 16 富山 ===
    {
        "id": "tateyama-kurobe", "prefCode": "16", "municipalityCode": "16323", "municipalityName": "立山町",
        "name": "立山黑部阿爾卑斯路線", "nameJa": "立山黒部アルペンルート", "category": "自然風景",
        "tagline": "高達 20 公尺的震撼雪之大谷與橫越雲海高山全景",
        "description": "貫穿海拔 3,000 公尺級北阿爾卑斯連峰的立山黑部阿爾卑斯路線，是世界罕見的山岳觀光路線。旅人可依序換乘登山纜車、高原巴士、無軌電車與架空索道，輕鬆登上海拔 2,450 公尺的室堂平。\n\n每年 4 月中旬開山至 6 月中旬，除雪車劈開近 20 公尺高的「雪之大谷」巨型雪牆震撼人心；夏季翠綠御庫裏池倒映山影，秋季則滿山染紅，加上氣勢磅礴的黑部水庫洩洪，處處令人驚嘆。",
        "highlights": ["春季漫步近 20 公尺高純白「雪之大谷」雪壁", "室堂平御庫裏池倒映立山三山絕景", "體驗六種高山交通工具橫越日本屋脊"],
        "access": "富山地方鐵道「立山站」為富山側起點", "bestSeason": "4 月中–6 月雪壁、9 月下旬–10 月中紅葉", "hours": "全線開通期約 4 月中旬至 11 月底",
        "wikiTitle": "Tateyama Kurobe Alpine Route", "commonsQuery": "Tateyama Kurobe snow wall Murodo"
    },

    # === 17 石川 ===
    {
        "id": "kanazawa-kenrokuen", "prefCode": "17", "municipalityCode": "17201", "municipalityName": "金澤市",
        "name": "兼六園與東茶屋街", "nameJa": "兼六園・ひがし茶屋街", "category": "歷史文化",
        "tagline": "日本三大名園之首、冬季雪吊奇景與金箔茶屋古街",
        "description": "歷經加賀藩歷代藩主近兩百年精雕細琢而成的「兼六園」，因兼具宏大、幽邃、人力、蒼古、水泉、眺望六勝而得名，與後樂園、偕樂園並列日本三大名園。\n\n園內徽軫燈籠倒映霞之池的經典畫面隨四季更迭，冬季為保護松樹不被豪雪壓斷而搭設的幾何「雪吊」更是北陸最具代表性的美學符號。步行可達的金澤城與「東茶屋街」更能品嚐奢華金箔霜淇淋與細緻加賀料理。",
        "highlights": ["必拍徽軫燈籠、霞之池與冬季絕美「雪吊」", "漫步木格窗連綿的江戶風情「東茶屋街」", "順遊人氣設計地標「金澤 21 世紀美術館」"],
        "access": "JR「金澤站」搭城下町周遊巴士約 15 分鐘", "bestSeason": "四季皆美（春櫻、秋楓、冬雪吊）", "hours": "07:00–18:00（10 月中–2 月 08:00–17:00）",
        "wikiTitle": "Kenroku-en", "commonsQuery": "Kenrokuen Kanazawa yukitsuri lantern"
    },

    # === 18 福井 ===
    {
        "id": "tojinbo-cliffs", "prefCode": "18", "municipalityCode": "18210", "municipalityName": "坂井市",
        "name": "東尋坊海蝕斷崖", "nameJa": "東尋坊", "category": "自然風景",
        "tagline": "綿延一公里的柱狀節理玄武岩絕壁與日本海怒濤夕陽",
        "description": "東尋坊擁有全球僅三處的珍貴大規模輝石安山岩柱狀節理地質奇觀，高約 25 公尺的險峻五角形與六角形岩柱直插日本海，白浪拍打崖底激起震撼水花。\n\n旅人可沿著岩盤小徑步行至崖邊近距離感受大自然鬼斧神工，或搭乘觀光遊覽船從海面仰望斷崖奇景。日落時分，整片日本海與奇岩染上橘紅晚霞，壯闊動人。",
        "highlights": ["世界罕見大規模輝石安山岩柱狀節理斷崖", "搭乘東尋坊遊覽船自海上仰望雄偉絕壁", "入口商店街品嚐現烤魷魚與越前海鮮丼"],
        "access": "越前鐵道「三國站」轉乘京福巴士約 15 分鐘", "bestSeason": "春秋晴朗日落時分", "hours": "全天開放（遊船約 09:00–16:00）",
        "wikiTitle": "Tōjinbō", "commonsQuery": "Tojinbo Fukui cliffs Japan"
    },

    # === 19 山梨 ===
    {
        "id": "kawaguchiko-mt-fuji", "prefCode": "19", "municipalityCode": "19430", "municipalityName": "富士河口湖町",
        "name": "河口湖與富士山逆富士", "nameJa": "河口湖・逆さ富士", "category": "自然風景",
        "tagline": "最貼近富士山的鏡面湖泊、四季花岸與溫泉旅館饗宴",
        "description": "身為富士五湖中交通最便利、視野最開闊的湖泊，河口湖以平靜清晨湖面映出完美對稱的「逆富士」倒影聞名全球。\n\n北岸的大石公園春天有櫻花與芝櫻、初夏綻放紫色薰衣草、秋天掃帚草與楓葉迴廊染紅湖畔，無論哪個季節，以雄偉富士山為背景的畫面都如明信片般動人；入夜入住北岸溫泉旅館，更能在房內邊泡湯邊仰望富士山晨光。",
        "highlights": ["清晨無風時於湖北岸捕捉經典「逆富士」", "大石公園四季花海與秋季夢幻楓葉迴廊", "搭乘河口湖天上山公園纜車高處眺望富士山"],
        "access": "JR 特急「富士回遊」直達「河口湖站」，或新宿搭高速巴士約 1 小時 45 分", "bestSeason": "11 月紅葉季、1–3 月空氣最澄澈見山率高、4 月櫻花", "hours": "湖岸全天開放",
        "wikiTitle": "Lake Kawaguchi", "commonsQuery": "Lake Kawaguchi Mount Fuji reflection"
    },
    {
        "id": "arakurayama-pagoda", "prefCode": "19", "municipalityCode": "19202", "municipalityName": "富士吉田市",
        "name": "新倉山淺間公園・忠靈塔", "nameJa": "新倉山浅間公園・忠霊塔", "category": "自然風景",
        "tagline": "朱紅五重塔、春櫻與雪冠富士山同框的世界級日本名信片",
        "description": "登上 398 階「咲亞姬階梯」，映入眼簾的正是享譽全球的經典日本構圖：鮮豔朱紅色的五重塔「忠靈塔」矗立前景，後方是整座對稱雄偉的富士山與富士吉田市景。\n\n春天約 650 株染井吉野櫻簇擁塔身，秋天楓紅點綴，冬天白雪覆頂，不論何時造訪都令人屏息讚嘆。山腳下的下吉田本町通商店街同樣能拍出延伸直指富士山的夢幻街景。",
        "highlights": ["全球旅人必拍五重塔＋富士山同框經典畫面", "春季櫻花與秋季楓葉期間色彩層次最豐富", "順遊山腳昭和懷舊風情「本町二丁目商店街」"],
        "access": "富士急行線「下吉田站」步行約 10 分鐘至入口，登階約 15 分鐘", "bestSeason": "4 月中旬櫻花、11 月紅葉、冬季晴晨", "hours": "公園全天開放",
        "wikiTitle": "Arakurayama Sengen Park", "commonsQuery": "Chureito Pagoda Mount Fuji Yamanashi"
    },

    # === 20 長野 ===
    {
        "id": "matsumoto-castle", "prefCode": "20", "municipalityCode": "20202", "municipalityName": "松本市",
        "name": "國寶松本城", "nameJa": "国宝 松本城", "category": "歷史文化",
        "tagline": "日本最古老現存五重六階黑漆天守與北阿爾卑斯雪峰背景",
        "description": "與姬路城、彥根城、犬山城、松江城並列日本五大國寶城，松本城因其優雅莊重的黑白漆外觀而被暱稱為「烏城」，是現存最古老的五重六階木造天守。\n\n護城河如明鏡般倒映著漆黑天守與朱紅埋橋，晴天時更能以白雪皚皚的北阿爾卑斯群峰作為壯麗背景。步入城內攀登陡峭原始木梯，還能感受戰國時期防禦建築的真實震撼。",
        "highlights": ["日本五大國寶城之一，現存最古五重六階天守", "倒映護城河與遠眺北阿爾卑斯雪山經典視角", "順遊青蛙主題「繩手通」與老倉庫「中町通」"],
        "access": "JR「松本站」步行約 15 分鐘", "bestSeason": "4 月賞櫻、冬日雪峰映襯與夜間點燈", "hours": "08:30–17:00",
        "wikiTitle": "Matsumoto Castle", "commonsQuery": "Matsumoto Castle Nagano Japan"
    },
    {
        "id": "karuizawa-resort", "prefCode": "20", "municipalityCode": "20321", "municipalityName": "輕井澤町",
        "name": "輕井澤・雲場池與舊輕井澤", "nameJa": "軽井沢・雲場池", "category": "自然風景",
        "tagline": "清新白樺林蔭、如鏡雲場池與歐風避暑度假小鎮",
        "description": "海拔約 1,000 公尺的輕井澤自明治時代起便是日本最負盛名的高原避暑勝地。漫步被譽為「天鵝湖」的雲場池，四季樹影如油畫般清晰倒映於靜謐水面。\n\n租輛單車穿梭於綠意盎然的林間小路，造訪石之教會、輕井澤高原教會、榆樹街小鎮與舊輕井澤銀座通品嚐手工果醬與咖啡，更可在車站南口的巨型森林 Outlet 享受購物樂趣。",
        "highlights": ["秋季火紅楓葉倒映於如鏡「雲場池」", "林間單車漫遊石之教會與榆樹街小鎮", "站前森林花園型輕井澤王子購物廣場"],
        "access": "北陸新幹線自東京僅約 65 分鐘直達「輕井澤站」", "bestSeason": "夏季涼爽避暑、10 月下旬紅葉季", "hours": "雲場池全天開放",
        "wikiTitle": "Karuizawa", "commonsQuery": "Kumoba Pond Karuizawa Nagano"
    },

    # === 21 岐阜 ===
    {
        "id": "shirakawago-village", "prefCode": "21", "municipalityCode": "21604", "municipalityName": "白川村",
        "name": "白川鄉合掌造聚落", "nameJa": "白川郷合掌造り集落", "category": "歷史文化",
        "tagline": "隱身飛驒深山的童話茅草人字屋頂世界文化遺產",
        "description": "位於豪雪地帶的白川鄉荻町聚落，完整保存了百餘棟以雙手合掌般 60 度急傾斜茅草屋頂聞名的「合掌造」傳統農舍，於 1995 年登錄為世界文化遺產。\n\n登上城山天守閣展望台俯瞰整座山谷聚落，春天田水映屋、夏天青翠稻浪、秋天柿子紅葉、冬天厚厚積雪覆蓋茅草屋頂，點燈夜色宛如落入凡間的薑餅屋童話世界。",
        "highlights": ["城山展望台俯瞰百棟合掌屋全景經典畫面", "參觀和田家、神田家了解百年「結」互助文化", "冬季限定童話雪夜點燈（需提前預約）"],
        "access": "高山濃飛巴士中心或金澤站搭乘高速巴士約 50–85 分鐘", "bestSeason": "1–2 月夢幻雪景、5 月水田插秧、10–11 月秋收", "hours": "聚落全天；參觀屋舍多為 09:00–17:00",
        "wikiTitle": "Shirakawa-gō and Gokayama", "commonsQuery": "Shirakawago Gifu winter village"
    },
    {
        "id": "takayama-old-town", "prefCode": "21", "municipalityCode": "21203", "municipalityName": "高山市",
        "name": "飛驒高山・三町古街", "nameJa": "飛騨高山・古い町並み", "category": "歷史文化",
        "tagline": "飛驒小京都黑木格子窗老街、宮川朝市與入口即化飛驒牛",
        "description": "保留濃厚江戶城下町風情的高山市「三町傳統建築群保存地區」，深褐色格子門窗的町家老舖、百年清酒釀造廠與味噌店比鄰而立，門前懸掛的杉玉酒林更添雅趣。\n\n清晨逛一逛熱鬧的宮川朝市，接著沿街品嚐現烤飛驒牛握壽司、五平餅與香醇地酒，步過朱紅中橋還能探訪江戶時代唯一現存的郡代官府「高山陣屋」。",
        "highlights": ["品嚐入口即化的 A5 飛驒牛握壽司與串燒", "參觀江戶百年釀酒廠試飲與宮川朝市", "春秋兩季盛大的世界遺產「高山祭」屋台遊行"],
        "access": "JR 高山本線「高山站」步行約 12 分鐘", "bestSeason": "4 月春祭、10 月秋祭與冬日雪中古街", "hours": "街區全天；店舖多為 09:30–17:00",
        "wikiTitle": "Takayama, Gifu", "commonsQuery": "Takayama Sanmachi old town Gifu"
    },

    # === 22 靜岡 ===
    {
        "id": "miho-no-matsubara", "prefCode": "22", "municipalityCode": "22103", "municipalityName": "靜岡市清水區",
        "name": "三保松原", "nameJa": "三保の松原", "category": "自然風景",
        "tagline": "綿延七公里的蒼翠松林海岸、駿河灣白浪與富士山世界遺產",
        "description": "作為富士山世界文化遺產重要構成資產之一，三保松原在長約 7 公里的砂嘴海岸上生長著超過 3 萬株百年老松。站在深色砂灘上，前方是駿河灣的湛藍白浪，隔海正對雄偉壯麗的富士山。\n\n這裡也是著名天女傳說「羽衣之松」的舞台，散步於充滿松香的「神之道」木棧道，能深切感受浮世繪大師歌川廣重筆下的古典東瀛美學。",
        "highlights": ["浮世繪經典構圖：青松、白浪與海上富士山", "漫步神聖松林「神之道」與羽衣之松傳說", "順遊鄰近清水港河岸之市品嚐超鮮鮪魚丼"],
        "access": "JR「清水站」轉乘靜鐵巴士約 25 分鐘至「三保松原入口」", "bestSeason": "11 月–3 月晴朗早晨富士山最清晰", "hours": "全天開放",
        "wikiTitle": "Miho no Matsubara", "commonsQuery": "Miho no Matsubara Mount Fuji Shizuoka"
    },
    {
        "id": "atami-onsen", "prefCode": "22", "municipalityCode": "22205", "municipalityName": "熱海市",
        "name": "熱海溫泉與熱海陽光海灘", "nameJa": "熱海温泉・サンビーチ", "category": "溫泉療癒",
        "tagline": "山海交織的關東後花園海濱溫泉城與全年海上煙火大會",
        "description": "依山面海的熱海是日本歷史最悠久的溫泉度假勝地之一，搭新幹線自東京僅需 45 分鐘即可投入碧海與溫泉懷抱。棕櫚樹搖曳的陽光海灘入夜後會打上夢幻藍色燈光。\n\n熱海更以全年舉辦十餘場「熱海海上花火大會」聞名，三面環山的地形形成天然音響共鳴效果，煙火於海面綻放時震撼無比；山腰上的「MOA 美術館」與百年「來宮神社大楠」同樣值得一訪。",
        "highlights": ["三面環山立體音場的熱海海上花火大會", "參拜樹齡超過 2,100 年的來宮神社大楠神木", "高台 MOA 美術館欣賞海景與萬花筒穹頂"],
        "access": "JR 東海道新幹線「熱海站」直達", "bestSeason": "1–2 月早開熱海櫻、夏季海灘與全年花火日", "hours": "全天開放",
        "wikiTitle": "Atami", "commonsQuery": "Atami beach castle Shizuoka Japan"
    },

    # === 23 愛知 ===
    {
        "id": "nagoya-castle", "prefCode": "23", "municipalityCode": "23106", "municipalityName": "名古屋市中區",
        "name": "名古屋城與本丸御殿", "nameJa": "名古屋城・本丸御殿", "category": "歷史文化",
        "tagline": "閃耀天際的黃金鯱鉾與極盡華麗金箔襖繪的本丸御殿",
        "description": "由德川家康親自下令修築的名古屋城，與大阪城、熊本城並列日本三大名城。屋脊兩端閃耀奪目的「金鯱」是名古屋最具代表性的榮耀象徵。\n\n耗時十年以傳統工法精緻復原的「本丸御殿」堪稱必看精華，使用高級檜木打造，室內佈滿狩野派風格的金碧輝煌障壁畫與細緻雕刻，重現江戶將軍行宮的極致奢華。",
        "highlights": ["觀賞燦爛奪目的屋頂金鯱與宏偉石垣", "步入精雕細琢、金碧輝煌的「本丸御殿」", "城外「金鯱橫丁」一次品嚐味噌豬排與鰻魚飯三吃"],
        "access": "名古屋市營地下鐵名城線「名古屋城站」步行 5 分鐘", "bestSeason": "3 月下旬–4 月初櫻花季最美", "hours": "09:00–16:30",
        "wikiTitle": "Nagoya Castle", "commonsQuery": "Nagoya Castle Honmaru Palace Japan"
    },
    {
        "id": "inuyama-castle", "prefCode": "23", "municipalityCode": "23215", "municipalityName": "犬山市",
        "name": "國寶犬山城與城下町", "nameJa": "国宝 犬山城", "category": "歷史文化",
        "tagline": "矗立木曾川斷崖上的日本最古現存木造天守閣",
        "description": "始建於 1537 年的犬山城是日本五大國寶城中歷史最悠久的木造天守，居高臨下鎮守著蜿蜒奔流的木曾川。登上頂樓的露天迴廊，無須隔著玻璃便能迎著清風 360 度俯瞰濃尾平原與木曾川絕景。\n\n山腳下保存完整的江戶城下町老街充滿文青活力，各式飛驒牛壽司、可愛愛心串糰子與三光稻荷神社粉紅愛心繪馬深受旅人喜愛。",
        "highlights": ["五大國寶城中最古老木造天守，可登頂吹風賞景", "三光稻荷神社打卡一整排粉紅心形繪馬與千鳥居", "犬山城下町邊走邊吃可愛和菓子與烤串"],
        "access": "名鐵「犬山遊園站」或「犬山站」步行約 15–20 分鐘", "bestSeason": "春季木曾川櫻花與秋季楓紅", "hours": "09:00–17:00",
        "wikiTitle": "Inuyama Castle", "commonsQuery": "Inuyama Castle Aichi Japan"
    },

    # === 24 三重 ===
    {
        "id": "ise-jingu", "prefCode": "24", "municipalityCode": "24203", "municipalityName": "伊勢市",
        "name": "伊勢神宮與托福橫丁", "nameJa": "伊勢神宮・おかげ横丁", "category": "歷史文化",
        "tagline": "兩千年傳承的日本心靈故鄉、百年巨杉與熱鬧門前老街",
        "description": "伊勢神宮正式名稱為「神宮」，由祭祀天照大御神的「內宮」與豐受大御神的「外宮」組成，擁有超過兩千年歷史，並維持每二十年重建神殿的「式年遷宮」神聖傳統。\n\n踏過宇治橋步入蒼鬱巨杉林蔭，在五十鈴川清冽水畔淨手參拜，心靈頓覺沉靜。參拜後在內宮門前的「厄除町」與「托福橫丁」品嚐必吃名物赤福麻糬、伊勢烏龍麵與松阪牛串燒，熱鬧非凡。",
        "highlights": ["跨過宇治橋步入兩千年神聖杉木林與五十鈴川", "托福橫丁重現江戶江町風情，必吃「赤福」紅豆麻糬", "順遊二見浦夫婦岩與伊勢志摩海女文化"],
        "access": "JR 或近鐵「伊勢市站」轉乘三重交通巴士約 15 分鐘至內宮", "bestSeason": "全年皆宜（春秋微涼參拜最舒適）", "hours": "05:00–18:00（依季節 17:00–19:00）",
        "wikiTitle": "Ise Grand Shrine", "commonsQuery": "Ise Grand Shrine Uji Bridge Mie"
    },

    # === 25 滋賀 ===
    {
        "id": "hikone-castle", "prefCode": "25", "municipalityCode": "25202", "municipalityName": "彦根市",
        "name": "國寶彥根城與琵琶湖", "nameJa": "国宝 彦根城", "category": "歷史文化",
        "tagline": "白牆三重天守俯瞰琵琶湖波光，與超人氣吉祥物彥根喵相會",
        "description": "建於琵琶湖畔金龜山上的彥根城，是江戶初期井伊氏的居城，也是日本僅存五座國寶天守之一。優美的屋頂破風線條與保存完好的護城河、馬屋與櫓門展現極高歷史價值。\n\n城畔的「玄宮園」是仿唐玄宗離宮打造的池泉迴遊式大名庭園，可將倒映水面的彥根城天守與四季景致盡收眼底；若抓準時間造訪，還能遇見頭戴武士頭盔的萌系吉祥物「彥根喵」現場互動。",
        "highlights": ["登國寶天守眺望日本第一大湖琵琶湖全景", "玄宮園拍攝天守閣倒影與秋季蟲鳴點燈", "城下町「夢京橋城堡大道」品嚐近江牛美食"],
        "access": "JR 琵琶湖線「彥根站」步行約 15 分鐘", "bestSeason": "4 月櫻花映護城河、11 月玄宮園紅葉", "hours": "08:30–17:00",
        "wikiTitle": "Hikone Castle", "commonsQuery": "Hikone Castle Genkyuen Shiga"
    },

    # === 26 京都府 ===
    {
        "id": "kyoto-kiyomizudera", "prefCode": "26", "municipalityCode": "26105", "municipalityName": "京都市東山區",
        "name": "清水寺與二年坂・三年坂", "nameJa": "清水寺・産寧坂", "category": "歷史文化",
        "tagline": "懸空 13 公尺無釘木造清水舞台與古韻石板町家坡道",
        "description": "創建於西元 778 年的清水寺是京都最具代表性的世界文化遺產。依山崖而建的「清水舞台」完全未使用一根釘子，以 139 根巨型櫸木榫接支撐，向外懸挑於山谷之上，俯瞰京都市景氣勢非凡。\n\n春天舞台被粉紅櫻雲托起，秋天整片錦雲溪染成火紅楓海。走出仁王門順著石板鋪砌的三年坂、二年坂漫步至八坂之塔，沿途抹茶甜點、清水燒陶藝與和服身影交織出最純粹的京都風華。",
        "highlights": ["世界遺產無釘懸空「清水舞台」與音羽瀑布祈福", "漫步二年坂、三年坂石板坡道與法觀寺八坂之塔", "春秋期間限定夢幻夜間特別參拜點燈"],
        "access": "京都市巴士「五條坂」或「清水道」步行約 10 分鐘", "bestSeason": "3 月底–4 月櫻花、11 月中下旬紅葉", "hours": "06:00–18:00（夜間特別開放至 21:30）",
        "wikiTitle": "Kiyomizu-dera", "commonsQuery": "Kiyomizu-dera Kyoto stage autumn"
    },
    {
        "id": "kyoto-gion-hanamikoji", "prefCode": "26", "municipalityCode": "26105", "municipalityName": "京都市東山區",
        "name": "祇園花見小路與八坂神社", "nameJa": "祇園・花見小路・八坂神社", "category": "歷史文化",
        "tagline": "紅殼格子茶屋、石板燈籠夜色與舞伎款步的千年花街",
        "description": "祇園是京都最負盛名的傳統花街。沿著花見小路漫步，兩旁整齊排列著黑木格窗、竹簾與垂掛紅白提燈的江戶風情茶屋與高級懷石料亭。\n\n入夜後，石板路映照著燈籠暖光，格外詩意幽靜；路尾連接的「八坂神社」擁有壯觀的舞殿提燈牆與朱紅西樓門，也是日本三大祭典「祇園祭」的靈魂舞台。",
        "highlights": ["黃昏點燈時分漫步花見小路與白川巽橋柳岸", "夜間參觀燈籠璀璨的八坂神社舞殿", "品嚐正宗宇治抹茶聖代與京懷石料理"],
        "access": "京阪電車「祇園四條站」步行約 5 分鐘", "bestSeason": "全年皆宜（春季白川夜櫻、7 月祇園祭）", "hours": "全天開放（請尊重私道攝影規範）",
        "wikiTitle": "Gion", "commonsQuery": "Gion Kyoto Hanamikoji Yasaka Shrine"
    },
    {
        "id": "kyoto-fushimi-inari", "prefCode": "26", "municipalityCode": "26109", "municipalityName": "京都市伏見區",
        "name": "伏見稻荷大社・千本鳥居", "nameJa": "伏見稲荷大社", "category": "歷史文化",
        "tagline": "綿延整座稻荷山、逾萬座朱紅鳥居構築的奇幻神域隧道",
        "description": "作為全日本約三萬座稻荷神社的總本宮，伏見稻荷大社以「千本鳥居」享譽世界。來自各地信眾與企業祈願還願所奉納的朱紅色鳥居密密麻麻排成壯觀長廊，一路盤旋延伸至海拔 233 公尺的稻荷山頂。\n\n清晨微光透過層層朱紅鳥居灑落山徑，神聖而迷幻。沿途隨處可見口銜稻穗或鑰匙的狐狸神使石像，以及繪有可愛狐狸表情的白狐繪馬。",
        "highlights": ["穿越無止盡延綿的朱紅「千本鳥居」光影長廊", "登上「四辻」觀景台俯瞰京都南部市景", "選購可愛白狐繪馬與參道現烤鰻魚、豆皮壽司"],
        "access": "JR 奈良線「稻荷站」出站即達，或京阪「伏見稻荷站」步行 5 分鐘", "bestSeason": "全年皆宜（建議清晨 7 點前造訪避開人潮）", "hours": "24 小時免費參拜",
        "wikiTitle": "Fushimi Inari-taisha", "commonsQuery": "Fushimi Inari Taisha Kyoto torii"
    },
    {
        "id": "kyoto-arashiyama", "prefCode": "26", "municipalityCode": "26108", "municipalityName": "京都市右京區",
        "name": "嵐山渡月橋與竹林之道", "nameJa": "嵐山・渡月橋と竹林の小径", "category": "自然風景",
        "tagline": "清風拂過萬竿翠竹與橫跨桂川的平安貴族賞景勝地",
        "description": "自平安時代起便深受天皇與貴族喜愛的嵐山，坐擁桂川潺潺流水與層巒疊翠的群山。橫跨河面的木欄「渡月橋」在春季櫻花與秋季滿山紅葉襯托下宛如古典山水長卷。\n\n穿過世界遺產「天龍寺」優美的曹源池庭園北門，即步入高聳入雲的「竹林之道」，微風吹過竹葉發出沙沙天籟；別忘了搭乘復古的「嵯峨野觀光小火車」穿梭保津川峽谷。",
        "highlights": ["走進翠綠參天的「竹林之道」聆聽風聲竹韻", "世界遺產天龍寺借景嵐山的曹源池庭園", "搭乘嵯峨野小火車或保津川遊船飽覽峽谷四季"],
        "access": "JR「嵯峨嵐山站」、嵐電「嵐山站」或阪急「嵐山站」", "bestSeason": "4 月初櫻花、11 月中下旬楓紅", "hours": "渡月橋與竹林全天開放",
        "wikiTitle": "Arashiyama", "commonsQuery": "Arashiyama Bamboo Grove Togetsukyo Kyoto"
    },
    {
        "id": "kyoto-kinkakuji", "prefCode": "26", "municipalityCode": "26101", "municipalityName": "京都市北區",
        "name": "金閣寺（鹿苑寺）", "nameJa": "金閣寺（鹿苑寺）", "category": "歷史文化",
        "tagline": "通體貼覆純金箔、倒映鏡湖池面的室町北山文化傑作",
        "description": "正式名稱為鹿苑寺的金閣寺，由室町幕府第三代將軍足利義滿於 1397 年興建。三層樓閣融合寢殿造、武家造與禪宗佛殿三種建築風格，二、三層外牆貼滿閃耀純金箔，屋頂佇立展翅金鳳凰。\n\n晴空下金碧輝煌的舍利殿倒映在清澈的「鏡湖池」中，與四周青松、楓紅或冬季白雪形成令人難以忘懷的視覺震撼。",
        "highlights": ["經典拍攝角度：鏡湖池畔捕捉金閣倒影", "細看三層融合公家、武家與禪宗的建築美學", "冬季雪化妝「雪金閣」被譽為夢幻絕景"],
        "access": "京都市巴士「金閣寺道」站步行約 3 分鐘", "bestSeason": "四季皆美（秋楓與冬雪尤為驚豔）", "hours": "09:00–17:00",
        "wikiTitle": "Kinkaku-ji", "commonsQuery": "Kinkaku-ji Kyoto Golden Pavilion"
    },
    {
        "id": "kyoto-uji-byodoin", "prefCode": "26", "municipalityCode": "26204", "municipalityName": "宇治市",
        "name": "宇治平等院鳳凰堂", "nameJa": "平等院鳳凰堂", "category": "歷史文化",
        "tagline": "印於日幣十圓硬幣上的千年阿字池淨土宮殿與抹茶之鄉",
        "description": "創建於 1052 年的世界文化遺產平等院，其核心建築「鳳凰堂」宛如展翅欲飛的鳳凰輕盈棲息於阿字池中島上，正是日本十圓硬幣背面的經典圖案。\n\n宇治亦是日本頂級抹茶的發源聖地。參拜完鳳凰堂與現代設計感十足的鳳翔館博物館後，漫步平等院表參道，空氣中瀰漫著現炒焙茶與石臼現磨抹茶的迷人茶香。",
        "highlights": ["手握十圓硬幣與千年國寶鳳凰堂水面倒影合影", "參觀鳳翔館國寶雲中供養菩薩與屋頂金銅鳳凰", "表參道品嚐中村藤吉、伊藤久右衛門正宗宇治抹茶"],
        "access": "JR 奈良線「宇治站」或京阪「宇治站」步行約 10 分鐘", "bestSeason": "4 月下旬紫藤花開、11 月紅葉", "hours": "庭園 08:30–17:30（鳳凰堂內部另計場次）",
        "wikiTitle": "Byōdō-in", "commonsQuery": "Byodoin Phoenix Hall Uji Kyoto"
    },
    {
        "id": "kyoto-amanohashidate", "prefCode": "26", "municipalityCode": "26205", "municipalityName": "宮津市",
        "name": "日本三景・天橋立", "nameJa": "天橋立", "category": "自然風景",
        "tagline": "綿延 3.6 公里宛如飛龍登天的海灣青松白沙奇觀",
        "description": "位於京都府北部宮津灣的天橋立，是經千年海流堆積而成的 3.6 公里狹長沙洲，洲上密布約 6,700 株青翠海松。\n\n搭乘吊椅或纜車登上「天橋立 View Land」或傘松公園，透過經典的「跨下觀（彎腰從雙腿間倒看）」動作，狹長沙洲瞬間化身為直衝藍天的飛龍，奇幻趣致，令人拍案叫絕。",
        "highlights": ["必玩傳統「跨下觀」欣賞飛龍在天奇景", "騎自行車吹著海風悠閒橫越 3.6 公里松林沙洲", "順遊鄰近水岸「伊根舟屋」海上木屋聚落"],
        "access": "京都丹後鐵道「天橋立站」步行約 5 分鐘", "bestSeason": "春至秋季晴朗日子海色最湛藍", "hours": "沙洲全天；展望纜車 08:30–17:00",
        "wikiTitle": "Amanohashidate", "commonsQuery": "Amanohashidate Kyoto Miyazu Japan"
    },

    # === 27 大阪府 ===
    {
        "id": "osaka-dotonbori", "prefCode": "27", "municipalityCode": "27128", "municipalityName": "大阪市中央區",
        "name": "道頓堀與心齋橋", "nameJa": "道頓堀・心斎橋", "category": "美食街區",
        "tagline": "巨型立體招牌、跑跑人霓虹運河與「吃到倒」天下廚房",
        "description": "道頓堀運河兩岸是大阪活力最熾熱的核心！從戎橋上經典的「固力果跑跑人」大型 LED 看板，到巨型會動的螃蟹、章魚與餃子立體招牌，華燈初上時整條運河被繽紛霓虹染成不夜城。\n\n這裡徹底詮釋了大阪「食倒れ（吃到破產）」的精神——現煎章魚燒、大阪燒、金龍拉麵、串炸與黑門市場鮮食應有盡有，緊鄰的心齋橋筋拱廊更讓購物行程一站滿足。",
        "highlights": ["戎橋與固力果跑跑人招牌合照、搭乘道頓堀水上觀光船", "品嚐道地章魚燒、大阪燒、蟹道樂與法善寺橫丁美食", "串聯心齋橋筋商店街與美國村潮流購物"],
        "access": "大阪 Metro 御堂筋線「難波站」或「心齋橋站」步行 5 分鐘", "bestSeason": "全年皆宜（夜晚霓虹最燦爛）", "hours": "街區全天開放（多數美食營業至深夜）",
        "wikiTitle": "Dōtonbori", "commonsQuery": "Dotonbori Osaka night Glico canal"
    },
    {
        "id": "osaka-castle", "prefCode": "27", "municipalityCode": "27128", "municipalityName": "大阪市中央區",
        "name": "大阪城天守閣與西之丸庭園", "nameJa": "大阪城天守閣", "category": "歷史文化",
        "tagline": "豐臣秀吉打造的宏偉巨石城郭、綠瓦金飾天守與櫻花林海",
        "description": "由戰國霸主豐臣秀吉奠基、德川幕府重建城垣的大阪城，是大阪最具歷史厚度的象徵。高聳巍峨的巨石城牆與雙重護城河氣勢磅礴，五層八階天守閣綴以翠綠銅瓦與閃耀金飾虎伏。\n\n館內詳細介紹戰國英雄豐臣秀吉的一生與大坂之陣戰役，八樓展望台可俯瞰大阪城公園與梅田天際線；春季西之丸庭園與護城河畔三千株櫻花齊放，盛況空前。",
        "highlights": ["登八樓展望台俯瞰壯闊大阪城公園與現代天際線", "搭乘金色「大阪城御座船」巡航內護城河仰望巨石牆", "春季 3,000 株櫻花與秋季銀杏大道絕美散步"],
        "access": "JR「大阪城公園站」或 Metro「谷町四丁目站／森之宮站」步行約 15 分鐘", "bestSeason": "3 月底–4 月初賞櫻、11 月銀杏紅葉", "hours": "天守閣 09:00–17:00（季節延長）",
        "wikiTitle": "Osaka Castle", "commonsQuery": "Osaka Castle sakura park Japan"
    },
    {
        "id": "osaka-usj", "prefCode": "27", "municipalityCode": "27104", "municipalityName": "大阪市此花區",
        "name": "日本環球影城（USJ）", "nameJa": "ユニバーサル・スタジオ・ジャパン", "category": "主題樂園",
        "tagline": "超級任天堂世界、哈利波特魔法活米村與刺激好萊塢冒險",
        "description": "亞洲人氣最旺的主題樂園之一，日本環球影城以極高還原度的沉浸式電影與遊戲世界聞名全球。\n\n無論是踏進水管來到五彩繽紛的「超級任天堂世界」與瑪利歐競速，或是手握魔杖在白雪皚皚的「哈利波特魔法世界」霍格華茲城堡施展魔法，再加上小小兵樂園、侏羅紀飛天翼龍與季節限定動漫聯名，讓所有年齡層都熱血沸騰。",
        "highlights": ["全球首座「超級任天堂世界」與咚奇剛國度", "沉浸式「哈利波特魔法世界」品嚐奶油啤酒", "萬聖節驚魂夜與冬季聖誕巨樹盛典"],
        "access": "JR 櫻島線「環球城站（Universal City）」步行 5 分鐘", "bestSeason": "全年皆宜（建議避開日本連假並提早入園）", "hours": "08:30–21:00（依每日官方公告）",
        "wikiTitle": "Universal Studios Japan", "commonsQuery": "Universal Studios Japan Osaka globe Hogwarts"
    },
    {
        "id": "osaka-shinsekai", "prefCode": "27", "municipalityCode": "27111", "municipalityName": "大阪市浪速區",
        "name": "通天閣與新世界商店街", "nameJa": "通天閣・新世界", "category": "美食街區",
        "tagline": "濃郁昭和懷舊霓虹巷弄、高空溜滑梯與道地炸串發源地",
        "description": "誕生於明治末期博覽會遺址的「新世界」與高 108 公尺的「通天閣」，完整保留了昭和時期大阪庶民的熱情活力。五光十色的巨型河豚與炸串招牌、喧鬧的人情味街頭極具電影感。\n\n登上通天閣可摸摸幸運之神「比利肯」腳底祈福，膽大的旅人更可挑戰從三樓一路盤旋滑下的巨型旋轉溜滑梯「TOWER SLIDER」，再大啖外酥內嫩的大阪元祖串炸！",
        "highlights": ["打卡復古華麗的新世界通天閣霓虹街道", "挑戰刺激的通天閣巨型旋轉溜滑梯", "品嚐大阪名物酥脆串炸與土手燒（醬汁禁止二次沾取！）"],
        "access": "大阪 Metro 堺筋線「惠美須町站」或御堂筋線「動物園前站」步行 5 分鐘", "bestSeason": "全年皆宜（傍晚亮燈後最具昭和風情）", "hours": "通天閣 10:00–20:00",
        "wikiTitle": "Tsūtenkaku", "commonsQuery": "Tsutenkaku Shinsekai Osaka night"
    },

    # === 28 兵庫 ===
    {
        "id": "himeji-castle", "prefCode": "28", "municipalityCode": "28201", "municipalityName": "姬路市",
        "name": "世界遺產・姬路城", "nameJa": "姫路城", "category": "歷史文化",
        "tagline": "日本第一名城「白鷺城」，純白漆喰宛如振翅白鷺",
        "description": "與法隆寺同為日本最早登錄聯合國世界文化遺產的國寶，姬路城以四百餘年來未曾遭遇戰火摧毀的奇蹟完整保存了大天守、三座小天守與錯綜複雜的螺旋防禦城郭。\n\n通體塗覆純白灰泥漆喰的連立式天守在藍天之下優雅挺拔，宛如展翅欲飛的白鷺而獲稱「白鷺城」。順遊緊鄰的池泉迴遊式日本庭園「好古園」，更顯古典風雅。",
        "highlights": ["日本國寶第一名城與世界文化遺產", "步入原始木造六層天守感受精密戰國防禦迷宮", "春季千株櫻花簇擁純白城郭的絕世畫面"],
        "access": "JR 山陽新幹線「姬路站」北口沿大手前通步行約 15–20 分鐘", "bestSeason": "3 月底–4 月初賞櫻、秋高氣爽晴日", "hours": "09:00–16:00（夏季至 17:00）",
        "wikiTitle": "Himeji Castle", "commonsQuery": "Himeji Castle Hyogo Japan sakura"
    },
    {
        "id": "kobe-harborland", "prefCode": "28", "municipalityCode": "28110", "municipalityName": "神戶市中央區",
        "name": "神戶港塔與北野異人館", "nameJa": "神戸ポートタワー・ハーバーランド", "category": "城市地標",
        "tagline": "紅鼓造型海港地標、歐風山坡洋館與頂級神戶牛排",
        "description": "背倚六甲山、面朝瀨戶內海的神戶，自開港以來便融合東西方文化而獨具優雅氣質。重新整修開放的紅色雙曲面「神戶港塔」與白色波浪屋頂海洋博物館，入夜後倒映在平靜港面，是關西最迷人的浪漫夜景之一。\n\n往山腰延伸的「北野異人館街」林立著明治時代外國商人的精緻洋館，搭配入口即化的神戶牛鐵板燒與香醇神戶甜點，令人沉醉。",
        "highlights": ["美利堅公園與神戶港塔紅白交織海港夜景", "漫步北野異人館洋樓與風見雞館", "搭六甲山纜車欣賞日本三大夜景「千萬美元神戶夜景」"],
        "access": "JR「神戶站」步行約 10 分鐘至港灣樂園；「三宮站」步行至北野", "bestSeason": "全年皆宜（夜晚海風與燈光最迷人）", "hours": "港塔 09:00–23:00",
        "wikiTitle": "Kobe Port Tower", "commonsQuery": "Kobe Port Tower Harborland night"
    },
    {
        "id": "kinosaki-onsen", "prefCode": "28", "municipalityCode": "28209", "municipalityName": "豐岡市",
        "name": "城崎溫泉・七大外湯巡禮", "nameJa": "城崎温泉", "category": "溫泉療癒",
        "tagline": "垂柳運河石橋畔，身著彩色浴衣木屐的千年外湯巡遊",
        "description": "擁有 1,300 年歷史的城崎溫泉，以獨具特色的「七大外湯巡禮」文化風靡海內外。大谿川兩岸垂柳依依，古樸石橋橫跨水面，旅人換上旅館精選的彩色浴衣、踩著喀噠作響的木屐，悠然穿梭於七座各具開運寓意的公眾湯屋之間。\n\n冬季更是品嚐日本海頂級松葉蟹與但馬牛的黃金季節，暖湯配美饌堪稱極致享受。",
        "highlights": ["換上繽紛浴衣體驗「七大外湯」泡湯巡禮", "大谿川垂柳石橋傍晚點燈與櫻花雪景", "冬季必嚐兵庫頂級松葉蟹與但馬牛料理"],
        "access": "JR 特急「城崎號／東方白鸛號」直達「城崎溫泉站」", "bestSeason": "11 月–3 月松葉蟹季與雪景、4 月川畔櫻花", "hours": "各外湯約 07:00–23:00（輪流公休）",
        "wikiTitle": "Kinosaki Onsen", "commonsQuery": "Kinosaki Onsen Hyogo willow canal"
    },

    # === 29 奈良 ===
    {
        "id": "nara-todaiji", "prefCode": "29", "municipalityCode": "29201", "municipalityName": "奈良市",
        "name": "奈良公園・東大寺大佛殿", "nameJa": "奈良公園・東大寺", "category": "歷史文化",
        "tagline": "世界最大木造古殿莊嚴大佛與悠遊千隻野生神鹿",
        "description": "作為日本最初的永久首都平城京所在地，奈良保留了最古樸寧靜的千年古韻。廣闊的奈良公園草地上棲息著逾千隻被視為神明使者的野生梅花鹿，旅人可購買鹿仙貝與牠們趣味互動。\n\n穿過宏偉的南大門步入世界遺產「東大寺」，世界現存最大級木造建築大佛殿內供奉著高達 15 公尺的盧舍那佛青銅大佛，令人由衷肅然起敬；鄰近的春日大社萬盞石燈籠參道同樣幽深神秘。",
        "highlights": ["仰望世界最大木造古殿與 15 公尺莊嚴奈良大佛", "與奈良公園千隻溫馴野生梅花鹿近距離互動", "漫步春日大社森林苔蘚石燈籠參道與若草山日落"],
        "access": "近鐵「奈良站」步行約 10–20 分鐘", "bestSeason": "春秋氣候宜人（3–4 月賞櫻、11 月紅葉銀杏）", "hours": "公園全天；東大寺 07:30–17:30（冬季 08:00–17:00）",
        "wikiTitle": "Tōdai-ji", "commonsQuery": "Todaiji Nara Park deer Japan"
    },
    {
        "id": "nara-yoshinoyama", "prefCode": "29", "municipalityCode": "29441", "municipalityName": "吉野町",
        "name": "吉野山千本櫻", "nameJa": "吉野山", "category": "自然風景",
        "tagline": "三萬株山櫻由山麓綻放至山頂的日本第一賞櫻聖地",
        "description": "自古便以「一目千本」聞名天下的世界遺產吉野山，整座山脈種植了約三萬株以白山櫻為主的櫻樹，依海拔分為下千本、中千本、上千本與奧千本四大區域。\n\n每年 4 月，粉白花浪從山腳一路向上席捲整個山谷，漫山遍野彷彿披上絕美花毯；古寺金峯山寺藏王堂的雄偉木造本堂更為這片修驗道聖山增添莊嚴氛圍。",
        "highlights": ["三萬株山櫻接力盛開的「一目千本」壯闊花海", "參拜世界遺產金峯山寺藏王堂秘佛本尊", "秋季滿山楓紅同樣壯麗迷人"],
        "access": "近鐵吉野線終點「吉野站」轉乘纜車或接駁巴士", "bestSeason": "4 月上旬–4 月下旬賞櫻、11 月賞楓", "hours": "全天開放",
        "wikiTitle": "Mount Yoshino", "commonsQuery": "Mount Yoshino Nara sakura Japan"
    },

    # === 30 和歌山 ===
    {
        "id": "wakayama-nachi-falls", "prefCode": "30", "municipalityCode": "30421", "municipalityName": "那智勝浦町",
        "name": "熊野那智大社與那智瀑布", "nameJa": "熊野那智大社・那智の滝", "category": "自然風景",
        "tagline": "朱紅三重塔與日本第一直落 133 公尺瀑布共譜世界遺產絕景",
        "description": "位於熊野古道朝聖路線終點之一的熊野那智大社與青岸渡寺，融合神道與佛教千年信仰，並列世界文化遺產。\n\n從青岸渡寺朱紅色三重塔望去，後方原始森林間一道高達 133 公尺、日本單段直落高度第一的「那智瀑布」傾瀉而下，水霧飛揚、雄偉壯麗，是日本最具神聖氣息的自然與建築絕景之一。",
        "highlights": ["朱紅青岸渡寺三重塔與 133 公尺那智瀑布同框", "步行世界遺產石階古道「大門坂」穿梭千年巨杉", "順遊那智勝浦漁港品嚐日本第一鮮美生鮪魚"],
        "access": "JR 紀勢本線「紀伊勝浦站」搭熊野御坊南海巴士約 30 分鐘", "bestSeason": "全年皆宜（雨後霧氣繚繞瀑布更具仙氣）", "hours": "07:00–16:30",
        "wikiTitle": "Nachi Falls", "commonsQuery": "Nachi Falls Seigantoji pagoda Wakayama"
    },
    {
        "id": "wakayama-koyasan", "prefCode": "30", "municipalityCode": "30344", "municipalityName": "高野町",
        "name": "高野山奧之院與壇上伽藍", "nameJa": "高野山・奥之院と壇上伽藍", "category": "歷史文化",
        "tagline": "弘法大師空海開創的千年雲端佛國與宿坊精進料理體驗",
        "description": "海拔 800 公尺的高野山由弘法大師空海於 1,200 年前開創，是日本真言宗總本山與世界文化遺產。步入「奧之院」兩公里參道，蒼天巨杉掩映著超過二十萬座歷代武將與名人的苔蘚石塔，幽玄肅穆。\n\n旅人更可入住傳承數百年的寺院「宿坊」，品嚐精緻蔬食精進料理、參與清晨莊嚴的早課誦經與護摩火祭，獲得徹底沉澱身心的深度文化體驗。",
        "highlights": ["漫步奧之院巨杉參道，探訪織田信長與豐臣家供養塔", "觀賞壇上伽藍鮮紅雄偉的「根本大塔」", "體驗百年寺院宿坊、精進料理與清晨阿字觀冥想"],
        "access": "南海電鐵高野線「極樂橋站」轉乘高野山纜車約 5 分鐘", "bestSeason": "10 月底–11 月上旬楓紅、冬季雪國佛都", "hours": "奧之院參道全天開放",
        "wikiTitle": "Mount Kōya", "commonsQuery": "Koyasan Okunoin Danjo Garan Wakayama"
    },

    # === 31 鳥取 ===
    {
        "id": "tottori-sand-dunes", "prefCode": "31", "municipalityCode": "31201", "municipalityName": "鳥取市",
        "name": "鳥取砂丘", "nameJa": "鳥取砂丘", "category": "自然風景",
        "tagline": "面朝湛藍日本海的壯闊黃金沙丘與千變萬化風紋奇觀",
        "description": "東西綿延 16 公里、南北寬達 2.4 公里的鳥取砂丘，是日本規模最大的海岸沙丘。經數萬年海風與潮汐雕塑而成的細膩風紋與高達 47 公尺的「馬之背」沙丘坡，帶給人彷彿置身異域沙漠與蔚藍海洋交會的奇幻錯覺。\n\n赤腳攀上馬之背俯瞰無垠日本海，還能體驗騎駱駝、滑沙或滑翔傘，鄰近更有全球首座以沙雕為主題的「砂之美術館」。",
        "highlights": ["攀登 47 公尺「馬之背」俯瞰沙海交會絕景", "清晨捕捉未受足跡打擾的夢幻波浪風紋", "順遊鬼斧神工的「砂之美術館」年度主題沙雕"],
        "access": "JR「鳥取站」搭乘巴士約 20 分鐘至「鳥取砂丘」", "bestSeason": "春秋涼爽晴天、傍晚日本海落日與漁火", "hours": "砂丘全天開放；砂之美術館 09:00–17:00",
        "wikiTitle": "Tottori Sand Dunes", "commonsQuery": "Tottori Sand Dunes Japan sea"
    },

    # === 32 島根 ===
    {
        "id": "izumo-taisha", "prefCode": "32", "municipalityCode": "32203", "municipalityName": "出雲市",
        "name": "出雲大社", "nameJa": "出雲大社", "category": "歷史文化",
        "tagline": "神話之鄉最高結緣聖地與重達五噸的震撼巨型注連繩",
        "description": "出雲大社是日本最古老、最具威望的神社之一，主祭掌管萬物良緣的大國主大神。相傳每年農曆十月日本全國八百萬神明都會齊聚出雲商議世間良緣，因此當地稱十月為「神在月」。\n\n神樂殿前長達 13.6 公尺、重達 5.2 噸的巨型稻草「大注連繩」魄力驚人；不同於一般神社，這裡採用獨特的「二禮四拍手一禮」參拜方式，祈求愛情、友情與事業的圓滿緣分。",
        "highlights": ["仰望神樂殿重達 5.2 噸的日本最大級注連繩", "體驗獨特「二禮四拍手一禮」結緣參拜禮儀", "於神門通品嚐傳統三層割子蕎麥麵與紅豆善哉"],
        "access": "一畑電車「出雲大社前站」步行約 5 分鐘", "bestSeason": "全年皆宜（農曆十月神在祭尤具神秘氛圍）", "hours": "06:00–19:00",
        "wikiTitle": "Izumo-taisha", "commonsQuery": "Izumo Taisha Shimane shimenawa"
    },

    # === 33 岡山 ===
    {
        "id": "kurashiki-bikan", "prefCode": "33", "municipalityCode": "33202", "municipalityName": "倉敷市",
        "name": "倉敷美觀地區", "nameJa": "倉敷美観地区", "category": "歷史文化",
        "tagline": "白壁黑瓦海鼠牆、垂柳運河與撐篙川舟的江戶商都畫卷",
        "description": "保留完整江戶時期水運商港風貌的倉敷美觀地區，倉敷川兩岸垂柳隨風輕曳，整齊林立著純白漆喰與菱格紋黑瓦交織的「海鼠壁」傳統町家倉庫。\n\n戴上傳統斗笠搭乘木造川舟在垂柳間緩緩前行，彷彿穿越回江戶時代。街區內更匯聚日本首座西洋美術館「大原美術館」、兒島丹寧牛仔街與如寶石般美味的岡山白桃、晴王麝香葡萄聖代。",
        "highlights": ["搭乘倉敷川遊船從水面仰望垂柳與白壁町家", "參觀收藏莫內與艾爾·葛雷柯真跡的「大原美術館」", "必嚐當季岡山白桃、麝香葡萄甜點與紙膠帶雜貨"],
        "access": "JR 山陽本線「倉敷站」南口步行約 10–15 分鐘", "bestSeason": "春柳初綠、夏季白桃季、秋季微涼夜遊點燈", "hours": "街區全天開放；商店多為 10:00–17:30",
        "wikiTitle": "Kurashiki Bikan Historical Quarter", "commonsQuery": "Kurashiki Bikan Historical Quarter Okayama canal"
    },
    {
        "id": "okayama-korakuen", "prefCode": "33", "municipalityCode": "33101", "municipalityName": "岡山市北區",
        "name": "岡山後樂園與岡山城", "nameJa": "岡山後楽園・岡山城", "category": "歷史文化",
        "tagline": "日本三大名園開闊草坪水景，與漆黑「烏城」跨河遙望",
        "description": "由岡山藩主耗時十四年打造的「後樂園」，以難得一見的開闊翠綠草坪、曲折小溪、茶田與澤之池唯心山聞名，與兼六園、偕樂園並列日本三大名園。\n\n園內巧妙借景旭川對岸漆黑外牆配金飾的「岡山城（烏城）」，構成一黑一綠的極致視覺對比；夏季與秋季限定的「幻想庭園」夜間點燈更將整座庭園化為夢幻光影仙境。",
        "highlights": ["日本三大名園之一，罕見開闊草坪迴遊庭園", "跨過月見橋即可同時造訪漆黑威嚴的「岡山城」", "欣賞園內優雅飼養的丹頂鶴與茶室抹茶體驗"],
        "access": "JR「岡山站」搭路面電車至「城下站」步行約 10 分鐘", "bestSeason": "春櫻、夏綠夜燈與秋楓皆極優美", "hours": "07:30–18:00（10–3 月 08:00–17:00）",
        "wikiTitle": "Kōraku-en", "commonsQuery": "Korakuen Garden Okayama Castle Japan"
    },

    # === 34 廣島 ===
    {
        "id": "hiroshima-itsukushima", "prefCode": "34", "municipalityCode": "34213", "municipalityName": "廿日市市",
        "name": "宮島・嚴島神社海上大鳥居", "nameJa": "厳島神社・宮島", "category": "歷史文化",
        "tagline": "隨瀨戶內海潮汐浮沉的朱紅海上神殿與日本三景世界遺產",
        "description": "被譽為「神之島」的宮島坐擁世界文化遺產嚴島神社，平安時代權臣平清盛將整座寢殿造朱紅迴廊建於淺海之上，漲潮時宛如浮游於海面的海上龍宮，退潮時則能直接漫步沙灘走到高達 16 公尺的巨型大鳥居腳下仰望。\n\n島上悠閒漫步的野生鹿群、商店街熱騰騰的炭烤宮島牡蠣與紅葉饅頭，以及搭纜車登「彌山」俯瞰瀨戶內海群島，讓宮島成為無數旅人心中的日本第一名所。",
        "highlights": ["一次體驗漲潮「海上漂浮鳥居」與退潮「走近鳥居底」", "搭乘纜車登靈峰彌山俯瞰瀨戶內海千島絕景", "品嚐宮島表參道現烤肥美牡蠣與炸紅葉饅頭"],
        "access": "JR「宮島口站」轉乘渡輪約 10 分鐘即達宮島棧橋", "bestSeason": "11 月紅葉谷公園楓紅、四季皆宜", "hours": "06:30–18:00（依季節微調，出發前建議查潮汐表）",
        "wikiTitle": "Itsukushima Shrine", "commonsQuery": "Itsukushima Shrine Miyajima torii Hiroshima"
    },
    {
        "id": "hiroshima-peace-park", "prefCode": "34", "municipalityCode": "34101", "municipalityName": "廣島市中區",
        "name": "廣島和平紀念公園・原爆圓頂館", "nameJa": "広島平和記念公園・原爆ドーム", "category": "歷史文化",
        "tagline": "見證歷史傷痛與人類永恆和平祈願的世界文化遺產",
        "description": "矗立於元安川畔的「原爆圓頂館」原為廣島縣產業獎勵館，於 1945 年原子彈爆炸後奇蹟保留骨架結構，並於 1996 年作為警示世人珍視和平的世界文化遺產永久保存。\n\n鄰近的和平紀念公園由建築大師丹下健三設計，貫穿慰靈碑、和平之火與原爆圓頂館的莊嚴軸線，搭配館藏深刻的和平紀念資料館，帶來無比動人而發人深省的歷史省思。",
        "highlights": ["瞻仰世界遺產原爆圓頂館與永不熄滅的和平之火", "參觀廣島和平紀念資料館深刻了解歷史", "品嚐廣島名物層層堆疊炒麵的道地「廣島燒」"],
        "access": "廣島電鐵「原爆圓頂館前」下車即達", "bestSeason": "全年皆宜（春季元安川河岸櫻花靜謐優美）", "hours": "公園全天；資料館 07:30–19:00（季節微調）",
        "wikiTitle": "Hiroshima Peace Memorial", "commonsQuery": "Hiroshima Peace Memorial Genbaku Dome"
    },

    # === 35 山口 ===
    {
        "id": "iwakuni-kintaikyo", "prefCode": "35", "municipalityCode": "35208", "municipalityName": "岩國市",
        "name": "錦帶橋與岩國城", "nameJa": "錦帯橋", "category": "歷史文化",
        "tagline": "日本三大奇橋之首，無釘五連木造拱橋橫跨清澈錦川",
        "description": "始建於 1673 年的錦帶橋全長約 193 公尺，由五座優美流暢的連續木造弧形橋拱串聯而成。最令人驚嘆的是其精妙絕倫的傳統木工榫接與箍鐵結構，幾乎未用一根鐵釘卻穩固承載百年人流。\n\n春天錦川畔三千株櫻花盛開，襯托著五連木拱橋與山頂岩國城，畫面美得驚心動魄；夏夜更能欣賞傳承數百年的傳統鸕鶿捕魚「錦帶橋鵜飼」。",
        "highlights": ["親走日本三大名橋之一，感受五連木拱獨特步感", "搭纜車登城山岩國城俯瞰錦帶橋與瀨戶內海", "品嚐橋畔號稱超過百種口味的趣味「錦帶橋霜淇淋」"],
        "access": "JR 山陽新幹線「新岩國站」或「岩國站」搭巴士約 15–20 分鐘", "bestSeason": "3 月底–4 月初賞櫻、11 月吉香公園楓紅", "hours": "過橋 24 小時開放（夜間點燈至 22:00）",
        "wikiTitle": "Kintai Bridge", "commonsQuery": "Kintaikyo Bridge Iwakuni Yamaguchi"
    },

    # === 36 德島 ===
    {
        "id": "naruto-whirlpools", "prefCode": "36", "municipalityCode": "36202", "municipalityName": "鳴門市",
        "name": "鳴門海峽漩渦・渦之道", "nameJa": "鳴門の渦潮・渦の道", "category": "自然風景",
        "tagline": "直徑可達 20 公尺的世界三大海潮漩渦震撼奇景",
        "description": "連接瀨戶內海與太平洋的鳴門海峽，每日因潮汐水位落差高達 1.5 公尺，形成流速堪稱世界最快的湍急海流，進而捲起直徑最大可達 20 至 30 公尺的巨型天然漩渦。\n\n旅人既可漫步在大鳴門橋橋下 45 公尺高的「渦之道」海上玻璃步道，直接從透明強化玻璃俯瞰腳下奔騰漩渦；也能搭乘觀潮船近距離駛近巨大渦流邊緣，震撼度破表。",
        "highlights": ["踏上大鳴門橋 45 公尺高空玻璃地板俯瞰漩渦", "搭乘鳴門觀潮船近距離體驗海潮咆哮震撼", "順遊大塚國際美術館欣賞全球千幅名畫陶板復刻"],
        "access": "JR「鳴門站」搭德島巴士約 25 分鐘至「鳴門公園」", "bestSeason": "春秋大潮期間漩渦規模最壯觀（每日查潮汐表）", "hours": "渦之道 09:00–18:00（冬季至 17:00）",
        "wikiTitle": "Naruto whirlpools", "commonsQuery": "Naruto whirlpools Onaruto Bridge Tokushima"
    },

    # === 37 香川 ===
    {
        "id": "takamatsu-ritsurin", "prefCode": "37", "municipalityCode": "37201", "municipalityName": "高松市",
        "name": "栗林公園", "nameJa": "栗林公園", "category": "歷史文化",
        "tagline": "米其林三星絕讚「一步一景」江戶迴遊式大名庭園",
        "description": "以翠綠紫雲山為天然屏障的栗林公園，歷經百餘年建造，擁有六座清澈池塘、十三座假山與上千株姿態萬千的百年手剪黑松，是日本面積最大的文化財指定庭園，榮獲米其林綠色指南三星最高評價。\n\n登上飛來峰俯瞰偃月橋與掬月亭倒映南湖的經典構圖，或搭乘日式和船緩緩划過湖心，再於百年茶室「掬月亭」一邊品茗一邊欣賞無死角庭園名畫。",
        "highlights": ["飛來峰俯瞰偃月橋與南湖「一步一景」絕佳視角", "搭乘優雅日式和船穿梭六池與百年松林之間", "離開後必吃高松道地彈牙讚岐烏龍麵"],
        "access": "JR「栗林公園北口站」步行 3 分鐘，或琴電「栗林公園站」步行 10 分鐘", "bestSeason": "4 月櫻花、5 月杜鵑、11 月紅葉點燈", "hours": "07:00–17:00（夏季延長至 19:00）",
        "wikiTitle": "Ritsurin Garden", "commonsQuery": "Ritsurin Garden Takamatsu Kagawa"
    },
    {
        "id": "shodoshima-angel-road", "prefCode": "37", "municipalityCode": "37324", "municipalityName": "小豆島町",
        "name": "小豆島・橄欖公園與寒霞溪", "nameJa": "小豆島オリーブ公園・寒霞渓", "category": "海島秘境",
        "tagline": "瀨戶內海地中海風情橄欖山丘、魔法掃帚風車與絕美溪谷",
        "description": "陽光和煦的瀨戶內海小豆島，是日本最早成功栽培橄欖的「橄欖之島」。在純白希臘風車矗立的橄欖公園，旅人可免費借用《魔女宅急便》魔法掃帚，以蔚藍大海為背景拍出飄浮空中的夢幻美照。\n\n島上還藏有日本三大溪谷美「寒霞溪」、隨退潮浮現的戀人「天使之路」砂道以及百年木桶釀造醬油藏，滿載海島慢活魅力。",
        "highlights": ["希臘風車前騎魔法掃帚跳拍打卡", "搭纜車俯瞰日本三大溪谷「寒霞溪」秋楓奇岩", "漫步退潮限定的浪漫海上「天使之路」"],
        "access": "高松港搭乘渡輪約 60 分鐘（高速船 35 分鐘）至小豆島", "bestSeason": "4–6 月晴朗海景、11 月寒霞溪紅葉", "hours": "橄欖公園 08:30–17:00",
        "wikiTitle": "Shōdoshima", "commonsQuery": "Shodoshima Olive Park Kankakei Kagawa"
    },

    # === 38 愛媛 ===
    {
        "id": "dogo-onsen", "prefCode": "38", "municipalityCode": "38201", "municipalityName": "松山市",
        "name": "道後溫泉本館與松山城", "nameJa": "道後温泉本館・松山城", "category": "溫泉療癒",
        "tagline": "三千年日本最古溫泉木造名建築與夏目漱石《少爺》物語",
        "description": "擁有三千年歷史的道後溫泉被譽為日本最古老的溫泉鄉。建於 1894 年的三層木造「道後溫泉本館」已列為國家重要文化財，也是日本文豪夏目漱石名作《少爺》與動畫靈感的重要地標。\n\n剛完成歷時五年半大整修的本館如今煥然一新，屋頂白鷺與振鷺閣鼓樓重現風華。泡完溫潤美肌之湯後，漫步溫泉商店街品嚐香甜愛媛蜜柑汁，並可搭乘復古少爺列車順遊山丘上的現存天守「松山城」。",
        "highlights": ["全館完成百年保存修繕的木造三層道後溫泉本館", "少爺機關鐘整點表演與免費足湯散策", "搭登山吊椅造訪俯瞰瀨戶內海的現存十二天守松山城"],
        "access": "伊予鐵道路面電車終點「道後溫泉站」步行 5 分鐘", "bestSeason": "全年皆宜（秋冬泡湯配蜜柑最愜意）", "hours": "道後溫泉本館 06:00–23:00",
        "wikiTitle": "Dōgo Onsen", "commonsQuery": "Dogo Onsen Honkan Matsuyama Ehime"
    },

    # === 39 高知 ===
    {
        "id": "shimanto-river", "prefCode": "39", "municipalityCode": "39210", "municipalityName": "四萬十市",
        "name": "四萬十川與佐田沉下橋", "nameJa": "四万十川・沈下橋", "category": "自然風景",
        "tagline": "日本最後的清流、無護欄沉下橋與碧綠山谷緩流時光",
        "description": "全長 196 公里、全程未興建大型水壩的四萬十川被譽為「日本最後的清流」。河面上保留了四十餘座無護欄設計的「沉下橋」，當洪水暴漲時橋身會順勢沒入水面以防沖毀，平日則成為與大自然融為一體的詩意風景。\n\n最著名且最長的「佐田沉下橋」橫跨碧綠澄澈的江面，無論是租單車悠然過橋，還是搭乘屋形船或划獨木舟順流而下，都能徹底沉浸在四國最純淨的慢旅節奏。",
        "highlights": ["漫步或騎單車穿越標誌性「佐田沉下橋」", "搭乘四萬十川屋形船品嚐天然烤香魚與河蝦", "夏季體驗清涼獨木舟與露營秘境"],
        "access": "土佐黑潮鐵道「中村站」租單車或轉乘巴士約 20 分鐘", "bestSeason": "5–10 月青翠山川、4 月油菜花田", "hours": "全天開放",
        "wikiTitle": "Shimanto River", "commonsQuery": "Shimanto River chinkabashi Kochi Japan"
    },

    # === 40 福岡 ===
    {
        "id": "fukuoka-nakasu-yatai", "prefCode": "40", "municipalityCode": "40132", "municipalityName": "福岡市博多區",
        "name": "博多運河城・中洲屋台與櫛田神社", "nameJa": "中洲屋台・櫛田神社", "category": "美食街區",
        "tagline": "那珂川倒影霓虹、熱騰騰豚骨拉麵屋台與博多千年總鎮守",
        "description": "每逢華燈初上，流經福岡市中心的那珂川畔便亮起一盞盞溫暖紅燈籠，「中洲屋台」露天路邊攤熱鬧開張！坐在吧台肩並肩大啖濃郁博多豚骨拉麵、明太子玉子燒與現烤雞皮串，感受九州最真摯的夜生活人情味。\n\n白天則可參訪博多總鎮守「櫛田神社」觀賞高達十餘公尺的華麗飾山笠花車，並逛逛建築獨具特色的「博多運河城」與鋼彈基地。",
        "highlights": ["夜晚沿那珂川體驗日本最具代表性的中洲屋台美食", "參拜千年「櫛田神社」欣賞華麗博多祇園山笠", "逛街看水舞秀一站暢遊博多運河城"],
        "access": "福岡市地下鐵「中洲川端站」或「櫛田神社前站」步行 5 分鐘", "bestSeason": "全年皆宜（7 月博多祇園山笠祭最熱血）", "hours": "屋台約 18:00–深夜 00:00",
        "wikiTitle": "Nakasu", "commonsQuery": "Nakasu yatai Fukuoka night river"
    },
    {
        "id": "fukuoka-dazaifu", "prefCode": "40", "municipalityCode": "40221", "municipalityName": "太宰府市",
        "name": "太宰府天滿宮", "nameJa": "太宰府天満宮", "category": "歷史文化",
        "tagline": "學問之神菅原道真總本宮、六千株梅花與隈研吾木構星巴克",
        "description": "供奉學問之神菅原道真的太宰府天滿宮，是全日本約一萬兩千座天滿宮的總本宮，每年吸引無數祈求金榜題名的海內外旅人前來參拜。本殿前傳說一夜從京都飛來的「飛梅」與園內六千株梅花，早春時節暗香浮動。\n\n表參道不僅有建築大師隈研吾以兩千根交錯木條打造的超人氣星巴克概念店，更必吃外脆內軟的現烤「梅枝餅」。",
        "highlights": ["參拜學問之神並撫摸「御神牛」祈求智慧好運", "表參道必吃熱騰騰現烤「梅枝餅」與打卡隈研吾星巴克", "順遊現代流線玻璃建築「九州國立博物館」"],
        "access": "西鐵「太宰府站」步行約 5 分鐘", "bestSeason": "2–3 月六千株梅花盛開、6 月菖蒲池", "hours": "06:30–18:30（依季節微調）",
        "wikiTitle": "Dazaifu Tenmangū", "commonsQuery": "Dazaifu Tenmangu Fukuoka Japan"
    },
    {
        "id": "kitakyushu-mojiko", "prefCode": "40", "municipalityCode": "40101", "municipalityName": "北九州市門司區",
        "name": "門司港懷舊區", "nameJa": "門司港レトロ", "category": "歷史文化",
        "tagline": "關門海峽明治大正歐風紅磚港城與飄香焗烤咖哩",
        "description": "位於九州最北端、與本州下關隔關門海峽相望的門司港，曾是明治至大正時期繁極一時的國際貿易港。如今完整修復保存了舊門司三井俱樂部、紅磚舊門司稅關與新文藝復興風格的百年「JR 門司港站」。\n\n漫步港邊看全台唯一的步行者專用開合吊橋「藍翼門司」定時升起，再品嚐發源自此的招牌美食「門司港焗烤咖哩」，洋溢滿滿異國懷舊情調。",
        "highlights": ["百年歷史紅磚歐風建築群與國指定重要文化財車站", "觀賞開合橋「藍翼門司」與關門海峽船影", "必嚐熱呼呼牽絲起司「門司港燒咖哩」"],
        "access": "JR 鹿兒島本線終點「門司港站」出站即達", "bestSeason": "全年皆宜（夕陽與夜間建築點燈格外迷人）", "hours": "街區全天開放；設施多為 09:00–17:00",
        "wikiTitle": "Mojikō Retro", "commonsQuery": "Mojiko Retro Kitakyushu Fukuoka"
    },

    # === 41 佐賀 ===
    {
        "id": "saga-takeo-onsen", "prefCode": "41", "municipalityCode": "41206", "municipalityName": "武雄市",
        "name": "武雄溫泉樓門與御船山樂園", "nameJa": "武雄温泉楼門・御船山楽園", "category": "溫泉療癒",
        "tagline": "東京車站建築師設計的朱紅龍宮樓門、三千年大楠與光影庭園",
        "description": "擁有 1,300 年歷史的武雄溫泉泉質滑潤如美容液，入口處鮮豔朱紅色的「武雄溫泉樓門」由東京車站名師辰野金吾於 1915 年設計，宛如童話龍宮大門，已列為國家重要文化財。\n\n鄰近的「御船山樂園」坐擁斷崖奇山背景與滿山杜鵑、楓紅，夏秋更有 teamLab 打造的前衛光影森林藝術展；市內的武雄市圖書館更以絕美木質書牆與蔦屋書店複合空間聞名全日本。",
        "highlights": ["打卡辰野金吾設計的百年朱紅「武雄溫泉樓門」", "造訪最美木質弧形書牆「武雄市圖書館」", "御船山樂園賞杜鵑、秋楓與 teamLab 沉浸光影展"],
        "access": "JR 西九州新幹線「武雄溫泉站」步行約 15 分鐘", "bestSeason": "4 月杜鵑花海、11 月紅葉與夏秋夜間點燈", "hours": "武雄溫泉元湯 06:30–24:00",
        "wikiTitle": "Takeo Onsen", "commonsQuery": "Takeo Onsen Romon Mifuneyama Rakuen Saga"
    },

    # === 42 長崎 ===
    {
        "id": "nagasaki-inasayama", "prefCode": "42", "municipalityCode": "42201", "municipalityName": "長崎市",
        "name": "長崎稻佐山夜景與哥拉巴園", "nameJa": "稲佐山夜景・グラバー園", "category": "城市地標",
        "tagline": "世界新三大夜景鶴港立體光海與百年西洋洋館山城",
        "description": "三面環山、擁抱深邃海灣的長崎市，因獨特的「鶴港」地形讓萬家燈火沿著陡峭山坡層層疊疊向上攀升。搭乘全透明纜車登上 333 公尺高的稻佐山山頂，360 度環繞的立體璀璨光海被評選為「世界新三大夜景」。\n\n白天則可乘復古路面電車暢遊哥拉巴園百年洋樓、大浦天主堂與眼鏡橋，感受江戶鎖國時代唯一對外窗戶的迷人異國文化。",
        "highlights": ["搭透明玻璃纜車登稻佐山飽覽世界新三大夜景", "漫步南山手「哥拉巴園」尋找地面隱藏愛心石", "品嚐道地長崎強棒麵、土耳其飯與蜂蜜蛋糕"],
        "access": "JR「長崎站」搭巴士約 7 分鐘至淵神社纜車站", "bestSeason": "秋冬季晴朗夜晚能見度最高", "hours": "纜車 09:00–22:00",
        "wikiTitle": "Mount Inasa", "commonsQuery": "Mount Inasa Nagasaki night view Glover Garden"
    },
    {
        "id": "sasebo-huistenbosch", "prefCode": "42", "municipalityCode": "42202", "municipalityName": "佐世保市",
        "name": "豪斯登堡", "nameJa": "ハウステンボス", "category": "主題樂園",
        "tagline": "荷蘭運河風車、鬱金香花海與 1,300 萬顆燈泡光之王國",
        "description": "佔地廣達 152 公頃的豪斯登堡，以 17 世紀荷蘭黃金時代為藍本，將真實紅磚建築、蜿蜒運河、巨型風車與典雅歐式宮殿原汁原味重現於長崎大村灣畔。\n\n春天百萬株鬱金香與初夏玫瑰盛大綻放，入夜後更以連續多年蟬聯日本第一的「光之王國」1,300 萬顆 LED 燈海與音樂噴泉光雕，打造宛如歐洲童話的夢幻假期。",
        "highlights": ["日本最大歐風主題園區，四季鬱金香與玫瑰花海", "夜賞世界頂級規模 1,300 萬球「光之王國」燈飾", "順遊鄰近佐世保九十九島遊船與招牌佐世保漢堡"],
        "access": "JR 特急「豪斯登堡號」直達「豪斯登堡站」步行 5 分鐘", "bestSeason": "3–4 月鬱金香、5 月玫瑰、秋冬光之王國", "hours": "09:00–21:00（依季節調整）",
        "wikiTitle": "Huis Ten Bosch (theme park)", "commonsQuery": "Huis Ten Bosch Nagasaki tulips windmill"
    },

    # === 43 熊本 ===
    {
        "id": "kumamoto-castle", "prefCode": "43", "municipalityCode": "43101", "municipalityName": "熊本市中央區",
        "name": "熊本城與櫻之馬場城彩苑", "nameJa": "熊本城", "category": "歷史文化",
        "tagline": "加藤清正築造的「武者返」漆黑名城與浴火重生復興榮光",
        "description": "與大阪城、名古屋城並列日本三大名城的熊本城，由築城名家加藤清正費時七年打造，以越往上越陡峭、令敵軍難以攀爬的「武者返」優美石垣聞名天下。\n\n歷經 2016 年熊本地震後，天守閣已華麗修復重新對外開放，旅人可沿著特別空中參觀步道近距離見證百年名城一步步邁向完全復興的堅韌力量，並於城下「城彩苑」品嚐馬肉刺身與海膽可樂餅。",
        "highlights": ["登修復重生的黑漆大天守眺望阿蘇連峰與市景", "欣賞獨步日本建築史的陡峭弧形「武者返」石垣", "城下「櫻之馬場城彩苑」品嚐熊本特色美食與購買熊本熊周邊"],
        "access": "熊本市電「熊本城・市役所前」步行約 10 分鐘", "bestSeason": "3 月下旬–4 月初八百株櫻花映黑城", "hours": "09:00–17:00",
        "wikiTitle": "Kumamoto Castle", "commonsQuery": "Kumamoto Castle Japan sakura"
    },
    {
        "id": "aso-volcano", "prefCode": "43", "municipalityCode": "43214", "municipalityName": "阿蘇市",
        "name": "阿蘇火山・草千里之濱與大觀峰", "nameJa": "阿蘇山・草千里ヶ浜", "category": "自然風景",
        "tagline": "世界最大級破火山口、遼闊綠意草原與冒煙活火山口",
        "description": "阿蘇擁有東西 18 公里、南北 25 公里的世界最大級破火山口地形。驅車馳騁於景觀公路「牛奶之路」，沿途無邊無際的翠綠草原與悠閒吃草的赤牛群令人心曠神怡。\n\n在「草千里之濱」可騎馬漫步火山湖泊草原、遠望持續升騰白煙的中岳活火山口；登上外輪山最高點「大觀峰」，更能一覽宛如巨大涅槃佛像般的阿蘇五岳全景與清晨夢幻雲海。",
        "highlights": ["草千里之濱廣闊火山草原漫步與騎馬體驗", "大觀峰 360 度飽覽阿蘇五岳與清晨雲海", "必嚐在地鮮嫩多汁的「阿蘇赤牛丼」"],
        "access": "JR 豐肥本線「阿蘇站」轉乘產交巴士或自駕最為推薦", "bestSeason": "5–10 月青翠草原、秋季大觀峰雲海", "hours": "草原全天（火山口開放視火山氣體即時管制）",
        "wikiTitle": "Mount Aso", "commonsQuery": "Mount Aso Kusasenri Kumamoto Japan"
    },

    # === 44 大分 ===
    {
        "id": "beppu-hells", "prefCode": "44", "municipalityCode": "44202", "municipalityName": "別府市",
        "name": "別府地獄巡禮", "nameJa": "別府地獄めぐり", "category": "溫泉療癒",
        "tagline": "泉源數日本第一的湯煙之都，鈷藍海地獄與鮮紅血池奇觀",
        "description": "別府是源泉數量與湧出量雙料日本第一的溫泉王國，整座城市隨處可見嫋嫋白煙升騰的「湯煙」壯景。最受歡迎的「別府七地獄巡禮」匯集了七處高溫達近百度、色彩奇幻的觀賞用地熱溫泉。\n\n如寶石般澄澈蔚藍的「海地獄」、染上鐵鏽猩紅的「血池地獄」、泥漿翻湧的「鬼石坊主地獄」以及定時噴發的「龍卷地獄」各具奇觀，別錯過品嚐高溫地熱現蒸的極樂布丁與地獄蒸料理。",
        "highlights": ["必訪七地獄奇觀：鈷藍海地獄與猩紅血池地獄", "品嚐溫泉蒸氣現蒸「地獄蒸」海鮮蔬菜與極樂布丁", "體驗別府名物「砂湯」海濱熱砂浴"],
        "access": "JR「別府站」搭龜之井巴士約 20 分鐘至「海地獄前」", "bestSeason": "秋冬季氣溫越低、滿城湯煙越壯觀", "hours": "08:00–17:00",
        "wikiTitle": "Beppu Onsen", "commonsQuery": "Beppu Jigoku Umi Jigoku Oita"
    },
    {
        "id": "yufuin-kinrin-lake", "prefCode": "44", "municipalityCode": "44213", "municipalityName": "由布市",
        "name": "由布院・金鱗湖與湯之坪街道", "nameJa": "由布院・金鱗湖", "category": "溫泉療癒",
        "tagline": "晨霧繚繞的湖上鳥居、童話花卉村與夢幻觀光列車由布院之森",
        "description": "被秀麗的雙峰「由布岳」溫柔環抱的由布院，是深受女性與文青旅人喜愛的氣質溫泉小鎮。搭乘復古墨綠色的 JR 特急「由布院之森」抵達後，沿著「湯之坪街道」一路品嚐金賞可樂餅、B-speak 蛋糕捲並漫步英倫童話「YUFUIN FLORAL VILLAGE」。\n\n街尾的「金鱗湖」因湖底同時湧出溫熱泉水與清冷地下水，秋冬清晨湖面總是籠罩著如夢似幻的白色朝霧，與水中天祖神社鳥居構成仙境畫卷。",
        "highlights": ["秋冬清晨造訪金鱗湖捕捉夢幻水上朝霧", "漫步湯之坪街道與童話風由布院花卉村", "搭乘人氣觀光列車「由布院之森」享受林間車窗風景"],
        "access": "JR 久大本線「由布院站」步行約 20 分鐘至金鱗湖", "bestSeason": "10–2 月清晨朝霧、11 月紅葉季", "hours": "湖岸全天開放；街道店舖多為 09:30–17:30",
        "wikiTitle": "Yufuin, Ōita", "commonsQuery": "Lake Kinrin Yufuin Oita mist"
    },

    # === 45 宮崎 ===
    {
        "id": "takachiho-gorge", "prefCode": "45", "municipalityCode": "45441", "municipalityName": "高千穗町",
        "name": "高千穗峽與真名井瀑布", "nameJa": "高千穂峡・真名井の滝", "category": "自然風景",
        "tagline": "阿蘇火山熔岩雕琢的百米玄武岩秘境峽谷與碧綠划船奇遇",
        "description": "高千穗是日本天孫降臨神話的聖地。由遠古阿蘇火山熔岩急速冷卻並經五瀨川長年侵蝕形成的「高千穗峽」，兩岸聳立高達 80 至 100 公尺的柱狀玄武岩絕壁，被列為國家名勝與天然紀念物。\n\n在翡翠綠的清澈峽谷河面上親自划著小舟，緩緩靠近從懸崖凌空直落 17 公尺的「真名井瀑布」，陽光穿過蒼翠樹冠灑落水霧，恍若踏入神明居住的世外桃源。",
        "highlights": ["親划小船仰望真名井瀑布與百米柱狀玄武岩峽谷", "漫步峽谷遊步道打卡「三橋同框」絕景", "順遊神話舞台「天岩戶神社」與天安河原堆石祈願"],
        "access": "熊本、延岡或福岡搭乘高速巴士至高千穗巴士中心（自駕最便利）", "bestSeason": "5–6 月新綠、11 月紅葉（划船強烈建議官網預約）", "hours": "步道全天；划船 08:30–17:00",
        "wikiTitle": "Takachiho Gorge", "commonsQuery": "Takachiho Gorge Manai Falls Miyazaki"
    },

    # === 46 鹿兒島 ===
    {
        "id": "kagoshima-sakurajima", "prefCode": "46", "municipalityCode": "46201", "municipalityName": "鹿兒島市",
        "name": "櫻島活火山與仙巖園", "nameJa": "桜島・仙巌園", "category": "自然風景",
        "tagline": "矗立錦江灣的雄偉活火山與島津家借景名園絕色",
        "description": "距離鹿兒島市區僅四公里的「櫻島」是全球極為罕見與大都市緊鄰共生的活火山，至今仍幾乎每日升起陣陣火山煙雲，是南九州最具魄力的精神地標。\n\n搭乘 24 小時營運的櫻島渡輪僅需 15 分鐘即可登島，在湯之平展望所近距離凝視壯麗熔岩山壁、泡著面向海灣的百米海景足湯；回到市區對岸則必訪世界遺產「仙巖園」，欣賞薩摩藩主島津家將整個櫻島與錦江灣納入庭園借景的磅礴格局。",
        "highlights": ["15 分鐘渡輪登陸活火山櫻島，體驗海景熔岩足湯", "於世界遺產「仙巖園」欣賞櫻島借景庭園與品嚐兩棒餅", "品嚐鹿兒島名物黑豚涮涮鍋與白熊刨冰"],
        "access": "鹿兒島港搭櫻島渡輪 15 分鐘；仙巖園自鹿兒島中央站搭巴士 20 分鐘", "bestSeason": "全年皆宜（晴朗秋冬火山輪廓最銳利）", "hours": "渡輪 24 小時營運；仙巖園 09:00–17:00",
        "wikiTitle": "Sakurajima", "commonsQuery": "Sakurajima Kagoshima Sengan-en Japan"
    },
    {
        "id": "yakushima-forest", "prefCode": "46", "municipalityCode": "46505", "municipalityName": "屋久島町",
        "name": "屋久島・白谷雲水峽與繩文杉", "nameJa": "屋久島・白谷雲水峡", "category": "自然風景",
        "tagline": "樹齡數千年的太古杉木苔蘚森林，日本首座世界自然遺產",
        "description": "漂浮於九州南端海面的屋久島，擁有從亞熱帶海岸一路攀升至近兩千公尺高山的奇蹟垂直生態，因雨量豐沛而滋養出濃密深綠的太古屋久杉與翡翠苔蘚世界，於 1993 年成為日本首批世界自然遺產。\n\n漫步於啟發動畫《魔法公主》場景靈感的「白谷雲水峽」苔蘚森林，或是挑戰全長 22 公里徒步朝聖估計樹齡超過 2,000 至 7,200 年的巨木「繩文杉」，是一場洗滌靈魂的自然壯遊。",
        "highlights": ["深入《魔法公主》靈感來源「白谷雲水峽」翠綠苔蘚森林", "健行朝聖樹齡數千年的巨大神木「繩文杉」與愛心威爾遜株", "欣賞落差 88 公尺的雄偉「大川瀑布」"],
        "access": "自鹿兒島搭高速船約 2 小時或國內航班約 35 分鐘至屋久島", "bestSeason": "4–6 月新綠杜鵑、9–11 月氣候最穩定", "hours": "白谷雲水峽建議清晨入山",
        "wikiTitle": "Yakushima", "commonsQuery": "Yakushima Shiratani Unsuikyo moss forest"
    },

    # === 47 沖繩縣 ===
    {
        "id": "okinawa-shuri-castle", "prefCode": "47", "municipalityCode": "47201", "municipalityName": "那霸市",
        "name": "首里城公園與國際通", "nameJa": "首里城公園・国際通り", "category": "歷史文化",
        "tagline": "見證四百五十年琉球王國榮光的朱紅王城與熱鬧南國大街",
        "description": "曾作為琉球王國政治與文化核心長達 450 年的首里城，融合了中國宮殿建築與日本傳統工法，鮮豔朱紅與琉球石灰岩城牆展現獨樹一幟的海國美學。穿過印在日幣兩千圓紙鈔上的「守禮門」，如今更可近距離見證正殿「見せる復興（展示型重建）」邁向完工的歷史時刻。\n\n回到市區的「國際通」長達 1.6 公里，匯聚沖繩苦瓜炒蛋、Blue Seal 冰淇淋、石垣牛燒肉與牧志公設市場鮮活海鮮，熱鬧歡愉。",
        "highlights": ["穿過守禮門、登西台俯瞰那霸市景與見證首里城重建", "走訪石疊道古街「金城町石疊道」感受琉球老聚落", "國際通採買紅芋塔、風獅爺與大啖沖繩料理"],
        "access": "沖繩單軌電車「首里站」步行約 15 分鐘；國際通於「縣廳前站／牧志站」即達", "bestSeason": "全年皆宜（10–5 月氣候最乾爽宜人）", "hours": "公園 08:00–19:30（季節微調）",
        "wikiTitle": "Shuri Castle", "commonsQuery": "Shuri Castle Shureimon Naha Okinawa"
    },
    {
        "id": "okinawa-churaumi", "prefCode": "47", "municipalityCode": "47308", "municipalityName": "本部町",
        "name": "沖繩美麗海水族館", "nameJa": "沖縄美ら海水族館", "category": "海島秘境",
        "tagline": "全球指標性「黑潮之海」巨型水槽，看巨大鯨鯊與鬼蝠魟悠游",
        "description": "座落於海洋博公園內的沖繩美麗海水族館，完整重現了從淺海陽光珊瑚礁到深層神秘黑潮的沖繩海洋奇蹟。\n\n最震撼人心的莫過於容納 7,500 立方公尺海水的「黑潮之海」巨型壓克力景觀窗，全長近 9 公尺的巨型鯨鯊與展翅飛翔般的鬼蝠魟在深藍水光中從眼前優雅游過，令人瞬間忘卻時間。園內免費欣賞的戶外海豚劇場同樣深受親子喜愛。",
        "highlights": ["站在巨型「黑潮之海」玻璃牆前仰望鯨鯊與鬼蝠魟", "觀賞背對蔚藍伊江島的戶外免費「海豚劇場」秀", "順遊鄰近百年綠蔭「備瀨福木林道」與古宇利大橋"],
        "access": "那霸機場搭乘高速巴士「山原急行」約 2 小時 15 分（自駕約 1.5–2 小時）", "bestSeason": "全年皆宜（室內避暑避雨絕佳選擇）", "hours": "08:30–18:30（夏季延長至 20:00）",
        "wikiTitle": "Okinawa Churaumi Aquarium", "commonsQuery": "Okinawa Churaumi Aquarium whale shark"
    },
    {
        "id": "okinawa-manzamo", "prefCode": "47", "municipalityCode": "47311", "municipalityName": "恩納村",
        "name": "萬座毛", "nameJa": "万座毛", "category": "自然風景",
        "tagline": "象鼻海蝕琉球石灰岩斷崖與萬人可坐的翠綠海岸草原",
        "description": "位於沖繩本島西海岸度假勝地恩納村的萬座毛，名稱源自琉球國王尚敬讚嘆此處「可供萬人齊坐的寬廣草原」。\n\n高達 20 公尺的隆起珊瑚礁斷崖經海浪長年拍打雕琢出酷似「大象鼻子」的奇特海蝕拱門，俯瞰腳下清澈見底的翡翠綠與漸層寶石藍東海，黃昏夕陽西沉海平線時更美得令人屏息。",
        "highlights": ["必拍酷似大象鼻子的經典琉球石灰岩海蝕斷崖", "360 度環繞碧綠草坪與漸層珊瑚礁海岸線", "沿線串聯恩納村海景度假飯店與青之洞窟潛水"],
        "access": "那霸巴士總站搭 20／120 號巴士至「恩納村役場前」步行 15 分鐘（自駕約 50 分鐘）", "bestSeason": "4–10 月陽光燦爛時海水最漸層蔚藍", "hours": "08:00–日落（入口設施至 19:00）",
        "wikiTitle": "Cape Manzamo", "commonsQuery": "Cape Manzamo Okinawa cliff sea"
    },
    {
        "id": "okinawa-kabira-bay", "prefCode": "47", "municipalityCode": "47207", "municipalityName": "石垣市",
        "name": "石垣島・川平灣", "nameJa": "川平湾", "category": "海島秘境",
        "tagline": "米其林三星七彩翡翠海灣、純白細沙與玻璃底船珊瑚巡遊",
        "description": "榮獲米其林綠色指南三星評價的川平灣，是日本最具代表性的絕美熱帶海灣之一。受光線角度與潮汐變化影響，灣內海水能同時展現翡翠綠、薄荷藍、土耳其藍到深邃鈷藍等七種夢幻色階。\n\n雖然灣內潮流較急禁止游泳，但搭乘「玻璃底觀光船」就能在清澈見底的海面上近距離欣賞繽紛熱帶魚、大片活珊瑚礁，幸運的話還能遇見悠游的海龜。",
        "highlights": ["高台展望台俯瞰七彩漸層「川平藍」與翠綠小島", "搭乘玻璃底船輕鬆觀賞繽紛活珊瑚與熱帶魚群", "品嚐石垣島頂級石垣牛燒肉與離島跳島行程"],
        "access": "石垣機場開車約 30 分鐘或搭路線巴士約 45 分鐘", "bestSeason": "4–10 月陽光高照海色最夢幻", "hours": "展望台全天；玻璃船 09:00–17:00",
        "wikiTitle": "Kabira Bay", "commonsQuery": "Kabira Bay Ishigaki Okinawa Japan"
    },
    {
        "id": "okinawa-miyakojima", "prefCode": "47", "municipalityCode": "47214", "municipalityName": "宮古島市",
        "name": "宮古島・與那霸前濱與伊良部大橋", "nameJa": "与那覇前浜ビーチ・伊良部大橋", "category": "海島秘境",
        "tagline": "東洋第一純白細砂海灘與馳騁於透明「宮古藍」上的跨海大橋",
        "description": "沒有高山與河川注入泥沙的宮古島，擁有全日本透明度最高、被譽為「宮古藍」的夢幻海水。綿延七公里的「與那霸前濱海灘」細沙潔白如粉末，長年獲選日本第一海灘。\n\n全長 3,540 公尺的「伊良部大橋」是日本最長免費跨海大橋，開車奔馳於碧海藍天之間的橋梁上，兩側海水清澈得宛如漂浮在巨大的翡翠泳池之上，療癒指數滿分。",
        "highlights": ["踏上七公里東洋第一白砂「與那霸前濱海灘」", "自駕飛馳於 3.5 公里免費跨海「伊良部大橋」", "砂山海灘天然岩拱與八重干瀨夢幻珊瑚礁浮潛"],
        "access": "宮古機場或下地島機場租車自駕約 15–20 分鐘", "bestSeason": "4–10 月戲水黃金季（冬季氣候溫和亦宜賞海）", "hours": "全天開放",
        "wikiTitle": "Miyako-jima", "commonsQuery": "Yonaha Maehama Irabu Bridge Miyakojima Okinawa"
    },
]

BAD_TITLE_WORDS = re.compile(
    r"(map|logo|icon|flag|coat_of_arms|diagram|plan|locator|emblem|seal|sign|plaque|ticket|stamp|chart|portrait|poster|banner|wikimedia|\.svg|\.pdf|\.ogv|\.webm|\.tif)",
    re.IGNORECASE,
)


def fetch_json(client: httpx.Client, url: str, params: dict[str, Any]) -> dict[str, Any]:
    for attempt in range(4):
        try:
            r = client.get(url, params=params, headers=HEADERS, timeout=20)
            if r.status_code == 429 or r.status_code >= 500:
                time.sleep(1.5 * (attempt + 1))
                continue
            r.raise_for_status()
            return r.json()
        except Exception:
            time.sleep(1.0 * (attempt + 1))
    return {}


def download_and_save_jpg(client: httpx.Client, url: str, dest: Path) -> bool:
    for attempt in range(3):
        try:
            r = client.get(url, headers=HEADERS, follow_redirects=True, timeout=25)
            if r.status_code == 429 or r.status_code >= 500:
                time.sleep(1.5 * (attempt + 1))
                continue
            if r.status_code != 200 or len(r.content) < 4000:
                return False
            img = Image.open(io.BytesIO(r.content))
            if img.width < 320 or img.height < 220:
                return False
            if img.mode != "RGB":
                img = img.convert("RGB")
            max_w = 960
            if img.width > max_w:
                ratio = max_w / img.width
                img = img.resize((max_w, int(img.height * ratio)), Image.Resampling.LANCZOS)
            img.save(dest, format="JPEG", quality=84, optimize=True)
            return True
        except Exception:
            time.sleep(1.0 * (attempt + 1))
    return False


def get_candidate_urls(client: httpx.Client, wiki_title: str, commons_query: str) -> list[str]:
    urls: list[str] = []
    seen_files: set[str] = set()

    # 1. Lead image from English Wikipedia
    if wiki_title:
        data = fetch_json(
            client,
            "https://en.wikipedia.org/w/api.php",
            {
                "action": "query",
                "format": "json",
                "prop": "pageimages",
                "titles": wiki_title,
                "piprop": "thumbnail|name",
                "pithumbsize": 960,
                "redirects": 1,
            },
        )
        for p in data.get("query", {}).get("pages", {}).values():
            src = p.get("thumbnail", {}).get("source")
            fname = p.get("pageimage", "")
            if src and not BAD_TITLE_WORDS.search(fname or src):
                urls.append(src)
                if fname:
                    seen_files.add(fname.lower().replace(" ", "_"))

    # 2. Search Wikimedia Commons for high-res landscape JPEGs
    data = fetch_json(
        client,
        "https://commons.wikimedia.org/w/api.php",
        {
            "action": "query",
            "format": "json",
            "generator": "search",
            "gsrnamespace": 6,
            "gsrsearch": f"{commons_query} filetype:bitmap",
            "gsrlimit": 12,
            "prop": "imageinfo",
            "iiprop": "url|size|mime",
            "iiurlwidth": 960,
        },
    )
    pages = list(data.get("query", {}).get("pages", {}).values())
    # Sort by landscape preference & index
    scored = []
    for p in pages:
        title = p.get("title", "")
        if BAD_TITLE_WORDS.search(title):
            continue
        short = title.replace("File:", "").lower().replace(" ", "_")
        if short in seen_files:
            continue
        ii = (p.get("imageinfo") or [{}])[0]
        if ii.get("mime") not in ("image/jpeg", "image/png"):
            continue
        w, h = ii.get("width", 0), ii.get("height", 0)
        if w < 600 or h < 400:
            continue
        aspect = w / max(h, 1)
        if aspect < 0.9 or aspect > 2.6:
            continue
        turl = ii.get("thumburl") or ii.get("url")
        if turl:
            is_landscape = 0 if (1.15 <= aspect <= 2.0) else 1
            scored.append((is_landscape, p.get("index", 99), short, turl))

    scored.sort(key=lambda x: (x[0], x[1]))
    for _, _, short, turl in scored:
        seen_files.add(short)
        urls.append(turl)

    return urls


def process_attraction(item: dict[str, Any]) -> dict[str, Any]:
    aid = item["id"]
    target_count = 4
    saved_paths: list[str] = []

    # Check if already downloaded locally
    existing = [IMG_DIR / f"{aid}_{i}.jpg" for i in range(target_count)]
    if all(p.exists() and p.stat().st_size > 5000 for p in existing):
        saved_paths = [f"/assets/images/{p.name}" for p in existing]
        out = {k: v for k, v in item.items() if k not in ("wikiTitle", "commonsQuery")}
        out["images"] = saved_paths
        return out

    with httpx.Client(http2=False) as client:
        candidates = get_candidate_urls(client, item.get("wikiTitle", ""), item.get("commonsQuery", ""))
        idx = 0
        for url in candidates:
            if idx >= target_count:
                break
            dest = IMG_DIR / f"{aid}_{idx}.jpg"
            if dest.exists() and dest.stat().st_size > 5000:
                saved_paths.append(f"/assets/images/{dest.name}")
                idx += 1
                continue
            if download_and_save_jpg(client, url, dest):
                saved_paths.append(f"/assets/images/{dest.name}")
                idx += 1

    print(f"[{aid}] -> {len(saved_paths)} images", flush=True)
    out = {k: v for k, v in item.items() if k not in ("wikiTitle", "commonsQuery")}
    out["images"] = saved_paths
    return out


def main() -> None:
    # Verify all 47 prefectures are covered
    pref_codes = {p["code"] for p in PREFECTURES}
    att_prefs = {a["prefCode"] for a in ATTRACTIONS}
    missing = pref_codes - att_prefs
    assert not missing, f"Missing prefectures in ATTRACTIONS: {missing}"

    # Verify all municipality codes exist in N03-21_210101.json
    with open(DATA_DIR / "N03-21_210101.json", "r", encoding="utf-8") as f:
        topo = json.load(f)
    valid_codes = {
        g["properties"].get("N03_007")
        for g in topo["objects"]["N03-21_210101"]["geometries"]
        if g.get("properties", {}).get("N03_007")
    }
    for a in ATTRACTIONS:
        assert a["municipalityCode"] in valid_codes, f"Invalid municipalityCode {a['municipalityCode']} for {a['id']}"

    with open(DATA_DIR / "prefectures.json", "w", encoding="utf-8") as f:
        json.dump(PREFECTURES, f, ensure_ascii=False, indent=2)
    print(f"Wrote prefectures.json ({len(PREFECTURES)} prefectures)")

    results: list[dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(process_attraction, a) for a in ATTRACTIONS]
        for fut in futs:
            results.append(fut.result())

    with open(DATA_DIR / "attractions.json", "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)

    low = [r["id"] for r in results if len(r["images"]) < 3]
    print(f"Done! {len(results)} attractions saved. Low image count (<3): {low}")


if __name__ == "__main__":
    main()
