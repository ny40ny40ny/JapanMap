"""Expand JapanMap attractions from 96 -> 222 across all 47 prefectures & fetch offline photos."""
from __future__ import annotations

import concurrent.futures
import io
import json
import re
import time
from pathlib import Path
from typing import Any

import httpx
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
IMG_DIR = ROOT / "assets" / "images"
IMG_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "JapanMapDesktopExplorer/1.2 (https://github.com/ny40ny40ny/JapanMap; travel-atlas)"
}

BAD_TITLE_WORDS = re.compile(
    r"(map|logo|icon|flag|coat_of_arms|diagram|plan|locator|emblem|seal|sign|plaque|ticket|stamp|chart|portrait|poster|banner|wikimedia|\.svg|\.pdf|\.ogv|\.webm|\.tif)",
    re.IGNORECASE,
)

NEW_ATTRACTIONS: list[dict[str, Any]] = [
    # === 01 北海道 (+6 -> 13) ===
    {
        "id": "asahiyama-zoo", "prefCode": "01", "municipalityCode": "01204", "municipalityName": "旭川市",
        "name": "旭山動物園", "nameJa": "旭川市旭山動物園", "category": "主題樂園",
        "tagline": "以「行動展示」聞名日本的最北端人氣動物園與冬季企鵝散步",
        "description": "位於北海道第二大城旭川市的旭山動物園，以獨創的「行動展示」設計徹底革新日本動物園生態——透過海豹館垂直圓柱水槽、北極熊水中跳水玻璃穹頂與紅毛猩猩高空繩索，近距離觀察動物最自然生動的姿態。\n\n每年積雪期間（約 12 月下旬至 3 月中旬）限定的「國王企鵝散步」更是冬季北海道最具人氣的治癒畫面。",
        "highlights": ["冬季限定零距離「企鵝散步」超萌必看", "海豹館 360 度垂直透明圓柱水槽", "北極熊館水中視角與大雪山連峰背景"],
        "access": "JR「旭川站」搭旭川電氣軌道巴士約 40 分鐘", "bestSeason": "12 月底–3 月中企鵝散步、夏季清涼好逛", "hours": "09:30–17:15（冬季 10:30–15:30）",
        "wikiTitle": "Asahiyama Zoo", "commonsQuery": "Asahiyama Zoo penguin"
    },
    {
        "id": "noboribetsu-jigokudani", "prefCode": "01", "municipalityCode": "01230", "municipalityName": "登別市",
        "name": "登別溫泉地獄谷", "nameJa": "登別温泉 地獄谷", "category": "溫泉療癒",
        "tagline": "火山爆裂口白煙翻騰、匯聚九種泉質的「溫泉百貨公司」",
        "description": "直徑約 450 公尺的登別地獄谷由約一萬年前日和山火山噴發形成，赤褐色岩肌上遍布無數噴氣孔與滾燙湧泉口，終年嫋嫋白煙瀰漫硫磺氣息，魄力驚人。\n\n這裡每日湧出高達一萬噸、多達九種不同泉質的豐富溫泉，滋養整條登別溫泉街；順著步道深入還可造訪巨大的熱泉沼澤「大湯沼」與天然暖呼呼河川足湯。",
        "highlights": ["沿木棧道近距離感受滾沸地熱與火山奇景", "體驗天然溫泉溪流「大湯沼川天然足湯」", "品嚐溫泉街人氣閻魔拉麵與鬼花火表演"],
        "access": "JR「登別站」轉乘道南巴士約 15 分鐘至登別溫泉", "bestSeason": "秋楓染紅赤岩、冬季雪中泡硫磺湯", "hours": "地獄谷全天開放（夜間點燈「鬼火之路」）",
        "wikiTitle": "Noboribetsu", "commonsQuery": "Noboribetsu Jigokudani"
    },
    {
        "id": "lake-toya", "prefCode": "01", "municipalityCode": "01584", "municipalityName": "洞爺湖町",
        "name": "洞爺湖與有珠山纜車", "nameJa": "洞爺湖・有珠山", "category": "自然風景",
        "tagline": "終年不凍的蔚藍火山口湖、中島倒影與長達半年夜間花火",
        "description": "屬於支笏洞爺國立公園的洞爺湖是日本第三大破火山口湖，也是最北端的不凍湖。湖心四座翠綠中島與遠方酷似富士山的「羊蹄山」構成絕美北國湖景。\n\n每年 4 月底至 10 月底，每晚皆會在湖面施放「洞爺湖長期花火大會」，旅人可於湖畔溫泉旅館露天浴池一邊泡湯一邊仰望綻放湖面的絢爛煙火；亦可搭有珠山纜車俯瞰昭和新山與太平洋。",
        "highlights": ["連續半年每晚施放的洞爺湖水上煙火", "搭城堡造型遊船登湖心大島森林散策", "搭有珠山纜車近距離俯瞰活火山口與昭和新山"],
        "access": "JR「洞爺站」搭道南巴士約 20 分鐘至洞爺湖溫泉", "bestSeason": "4 月底–10 月花火季、秋冬雪山倒影", "hours": "湖岸全天；有珠山纜車 08:15–17:30",
        "wikiTitle": "Lake Tōya", "commonsQuery": "Lake Toya Hokkaido"
    },
    {
        "id": "kushiro-marsh", "prefCode": "01", "municipalityCode": "01206", "municipalityName": "釧路市",
        "name": "釧路濕原國立公園與幣舞橋夕陽", "nameJa": "釧路湿原・幣舞橋", "category": "自然風景",
        "tagline": "日本最大原始濕原、優雅丹頂鶴棲地與世界三大夕陽海港",
        "description": "佔地超過 28,000 公頃的釧路濕原是日本規模最大的濕地生態系，蜿蜒曲折的釧路川緩緩流過無邊無際的蘆葦草原，也是珍稀「丹頂鶴」的珍貴故鄉。\n\n除了搭乘季節限定的「釧路濕原諾羅科號」慢速景觀列車與細岡展望台飽覽荒野壯景，傍晚別忘了回到釧路市區的「幣舞橋」欣賞名列世界三大夕陽的橘紅落日。",
        "highlights": ["細岡展望台俯瞰九曲迴腸的原始濕原絕景", "冬季造訪鶴見台近距離欣賞丹頂鶴雪中起舞", "釧路和商市場自選海鮮料打造專屬「勝手丼」"],
        "access": "JR「釧路站」轉乘釧網本線觀光列車或路線巴士", "bestSeason": "6–9 月翠綠濕原獨木舟、1–2 月賞丹頂鶴", "hours": "各展望台白天開放；幣舞橋全天",
        "wikiTitle": "Kushiro-shitsugen National Park", "commonsQuery": "Kushiro Shitsugen Wetland"
    },
    {
        "id": "shiretoko-five-lakes", "prefCode": "01", "municipalityCode": "01545", "municipalityName": "斜里町",
        "name": "知床五湖與世界自然遺產半島", "nameJa": "知床五湖", "category": "自然風景",
        "tagline": "鄂霍次克海盡頭的原始秘境、五座鏡面湖泊與棕熊棲息地",
        "description": "被稱為「日本最後秘境」的知床半島於 2005 年登錄為世界自然遺產。被原生林環抱的「知床五湖」如五顆翡翠明珠鑲嵌山海之間，高架木道讓旅人能安全無障礙地欣賞知床連山倒映湖面與無垠鄂霍次克海。\n\n夏季搭乘知床觀光船尋找海岸瀑布與棕熊身影，冬季則可體驗踩上極地浮冰漫步的「流冰漫步」奇幻冒險。",
        "highlights": ["漫步安全視野開闊的知床五湖高架木棧道", "夏季知床秘境觀光船賞神之水瀑布與野生動物", "冬季限定鄂霍次克海「流冰漫步」體驗"],
        "access": "JR「知床斜里站」轉乘斜里巴士約 75 分鐘至知床五湖", "bestSeason": "5–10 月五湖健行、2–3 月冬季流冰", "hours": "07:30–18:00（依季節 4 月底–11 月上旬開放）",
        "wikiTitle": "Shiretoko Peninsula", "commonsQuery": "Shiretoko Five Lakes Hokkaido"
    },
    {
        "id": "shiroi-koibito-park", "prefCode": "01", "municipalityCode": "01107", "municipalityName": "札幌市西區",
        "name": "白色戀人公園", "nameJa": "白い恋人パーク", "category": "主題樂園",
        "tagline": "歐風都鐸式紅磚城堡、玫瑰花園與北海道經典巧克力餅乾工坊",
        "description": "由北海道代表伴手禮「白色戀人」打造的歐風夢幻甜點主題公園，紅磚拱門、彩繪玻璃與整點敲響的音樂鐘塔彷彿置身童話歐洲小鎮。\n\n館內可近距離參觀白色戀人餅乾與年輪蛋糕的生產線、親手體驗彩繪巨型愛心白色戀人餅乾，夏季中庭兩百株玫瑰綻放，冬季則化身浪漫璀璨的雪國燈飾城堡。",
        "highlights": ["打卡夢幻歐式城堡鐘樓與整點人偶嘉年華", "親手 DIY 製作獨一無二的白色戀人餅乾", "品嚐園區限定濃郁白巧克力霜淇淋與下午茶"],
        "access": "札幌市營地下鐵東西線「宮之澤站」步行約 7 分鐘", "bestSeason": "6–8 月玫瑰季、11–3 月冬季點燈", "hours": "10:00–18:00",
        "wikiTitle": "Shiroi Koibito Park", "commonsQuery": "Shiroi Koibito Park Sapporo"
    },

    # === 02 青森 (+2 -> 4) ===
    {
        "id": "aomori-nebuta-warasse", "prefCode": "02", "municipalityCode": "02201", "municipalityName": "青森市",
        "name": "睡魔之家 WA・RASSE 與青森海灣", "nameJa": "ねぶたの家 ワ・ラッセ", "category": "歷史文化",
        "tagline": "全年近距離震撼觀賞巨型彩繪睡魔燈籠與津輕海峽地標",
        "description": "座落於青森車站海濱畔、外觀由鮮紅扭轉鋼帶構成的「睡魔之家 WA・RASSE」，完整呈現東北三大祭之首「青森睡魔祭」的澎湃生命力。\n\n館內長年展示多座高達數公尺、實際於祭典遊行並獲獎的巨型立體武將睡魔花燈，細膩的彩繪筆觸與震耳欲聾的睡魔太鼓現場體驗，即便非 8 月祭典期間造訪也能熱血沸騰。",
        "highlights": ["近距離欣賞氣勢磅礴的歷屆獲獎巨型睡魔花燈", "體驗睡魔祭典伴奏太鼓與跳人舞蹈互動", "步行 3 分鐘逛「A-FACTORY」品嚐青森蘋果氣泡酒"],
        "access": "JR「青森站」步行約 1 分鐘即達", "bestSeason": "全年皆宜（8 月 2–7 日為正式青森睡魔祭）", "hours": "09:00–18:00（5–8 月至 19:00）",
        "wikiTitle": "Aomori Nebuta Matsuri", "commonsQuery": "Aomori Nebuta Wa Rasse"
    },
    {
        "id": "osorezan-bodaiji", "prefCode": "02", "municipalityCode": "02208", "municipalityName": "陸奧市",
        "name": "恐山靈場與宇曾利山湖", "nameJa": "恐山菩提寺", "category": "自然風景",
        "tagline": "日本三大靈場之一，硫磺白岩地獄景觀與翡翠極樂濱湖岸",
        "description": "位於下北半島火山口內的恐山與高野山、比叡山並列「日本三大靈場」。走過鮮紅拱橋「太鼓橋」，眼前是荒涼蒼白、噴湧硫磺煙霧的火山岩地，五彩風車隨風輕轉，氣氛神祕空靈。\n\n轉過山丘卻豁然開朗，呈現白沙與夢幻翡翠湖水交織的「極樂濱」宇曾利山湖，彷彿將地獄與淨土濃縮於一地，境內甚至備有免費供參拜者沐浴的古樸硫磺湯屋。",
        "highlights": ["踏過朱紅太鼓橋感受日本三大靈場空靈意境", "極樂濱白砂與強酸性翡翠綠火山湖奇觀", "境內四座免費秘湯溫泉小屋體驗"],
        "access": "JR「下北站」轉乘下北交通巴士約 45 分鐘", "bestSeason": "5 月–10 月底（冬季封山休場）", "hours": "06:00–18:00（5/1–10/31 開放）",
        "wikiTitle": "Mount Osore", "commonsQuery": "Mount Osore Aomori"
    },

    # === 03 岩手 (+3 -> 4) ===
    {
        "id": "morioka-castle-park", "prefCode": "03", "municipalityCode": "03201", "municipalityName": "盛岡市",
        "name": "盛岡城跡公園與紅磚銀行老街", "nameJa": "盛岡城跡公園（岩手公園）", "category": "歷史文化",
        "tagline": "獲選《紐約時報》全球必訪小城、花崗岩巨石城垣與三大麵食",
        "description": "榮獲《紐約時報》評選全球最值得造訪城市的盛岡，擁有步調優雅的歷史街區與清澈的中津川。市中心的盛岡城跡公園以東北罕見的精工花崗岩巨石城垣聞名，四季櫻花與紅葉美不勝收。\n\n步行即可造訪辰野金吾設計的紅磚「岩手銀行赤煉瓦館」、充滿職人手工藝的紺屋町老街，並大啖盛岡三大名麵：碗子蕎麥麵、盛岡冷麵與炸醬麵！",
        "highlights": ["漫步花崗岩古城牆與百餘年紅磚「岩手銀行赤煉瓦館」", "挑戰趣味滿分的盛岡名物「一口碗子蕎麥麵」", "沿中津川咖啡館與材木町文青書店慢旅"],
        "access": "JR 東北新幹線「盛岡站」步行約 15 分鐘或搭循環巴士", "bestSeason": "4 月賞櫻、10 月下旬紅葉", "hours": "公園全天開放；赤煉瓦館 10:00–17:00",
        "wikiTitle": "Morioka Castle", "commonsQuery": "Morioka Iwate Bank Red Brick"
    },
    {
        "id": "jodogahama-beach", "prefCode": "03", "municipalityCode": "03202", "municipalityName": "宮古市",
        "name": "淨土之濱", "nameJa": "浄土ヶ浜", "category": "自然風景",
        "tagline": "三陸海岸最純淨秘境，銳利純白流紋岩峰與藍洞青之洞窟",
        "description": "位於三陸復興國立公園核心的「淨土之濱」，三百多年前曾被高僧靈鏡龍湖讚嘆「宛如極樂淨土」因而得名。潔白尖峭的流紋岩奇峰林立於如鏡般平靜澄澈的碧綠海灣，與翠綠赤松構成無比聖潔的海景。\n\n極推薦搭乘當地漁夫駕駛的小型「莎帕船（さっぱ船）」鑽入神秘的「青之洞窟（八戶穴）」，近距離欣賞海面折射出的夢幻寶石藍光。",
        "highlights": ["搭乘莎帕小船深入秘境「青之洞窟」賞夢幻藍光", "純白流紋岩、青松與玻璃海組成的國家名勝海灣", "鄰近宮古魚菜市場品嚐超澎湃瓶丼海鮮"],
        "access": "JR「宮古站」轉乘岩手縣北巴士約 20 分鐘", "bestSeason": "5–10 月陽光燦爛海色最湛藍", "hours": "海岸全天；莎帕船 08:30–17:00（3–11 月）",
        "wikiTitle": "Jōdogahama", "commonsQuery": "Jodogahama Miyako Iwate"
    },
    {
        "id": "hanamaki-onsen", "prefCode": "03", "municipalityCode": "03205", "municipalityName": "花卷市",
        "name": "花卷溫泉鄉與宮澤賢治童話村", "nameJa": "花巻温泉郷・宮沢賢治童話村", "category": "溫泉療癒",
        "tagline": "東北名湯玫瑰花園與《銀河鐵道之夜》作者夢幻童話世界",
        "description": "花卷市是大文豪宮澤賢治的故鄉，也是大谷翔平度過高中歲月的棒球名城。坐落於山林溪谷間的「花卷溫泉鄉」擁有十二處各具風情的古老湯宿與廣闊玫瑰園。\n\n同市的「宮澤賢治童話村」以奇幻的「賢治學校」與森林光影小屋重現《銀河鐵道之夜》與《要求特別多的餐廳》等經典童話意境，夏季與秋季夜間點燈更是如夢似幻。",
        "highlights": ["走進《銀河鐵道之夜》奇幻光影「賢治學校」", "花卷溫泉玫瑰園賞花與溪谷秘湯泡湯療癒", "造訪人氣餐廳「山貓軒」品嚐花卷特色料理"],
        "access": "JR「新花卷站」搭巴士約 5 分鐘至童話村、約 30 分鐘至花卷溫泉", "bestSeason": "6 月與 10 月玫瑰季、秋楓泡湯季", "hours": "童話村 08:30–16:30",
        "wikiTitle": "Hanamaki, Iwate", "commonsQuery": "Miyazawa Kenji Hanamaki Iwate"
    },

    # === 04 宮城 (+2 -> 4) ===
    {
        "id": "zao-fox-village-okama", "prefCode": "04", "municipalityCode": "04301", "municipalityName": "藏王町",
        "name": "藏王御釜火山湖", "nameJa": "蔵王のお釜", "category": "自然風景",
        "tagline": "會隨陽光變幻五彩翡翠色的神秘火山口湖「五色沼」",
        "description": "橫跨宮城與山形交界的藏王連峰最高潮絕景莫過於「御釜」火山口湖。直徑約 330 公尺的圓形火口湖因形似傳統煮飯釜鍋而得名，翠綠湖水隨太陽角度與雲影變幻出碧綠、深藍與翡翠等迷人色澤，因此又被稱為「五色沼」。\n\n驅車沿壯麗的山岳景觀道路「藏王 Echo Line」盤旋而上，春夏開通時更能穿越高聳雪壁並一覽無垠雲海。",
        "highlights": ["近距離俯瞰深邃翡翠色「御釜」火山口湖", "4 月下旬開山限定「藏王雪壁迴廊」自駕絕景", "順遊藏王遠刈田溫泉暖湯放鬆"],
        "access": "JR「白石藏王站」搭宮城交通巴士（季節運行）或自駕約 60 分鐘", "bestSeason": "5–10 月（冬季道路封閉，1–2 月可改賞藏王樹冰）", "hours": "4 月下旬–11 月初開放",
        "wikiTitle": "Mount Zaō", "commonsQuery": "Zao Okama crater lake"
    },
    {
        "id": "shiroishi-fox-village", "prefCode": "04", "municipalityCode": "04206", "municipalityName": "白石市",
        "name": "宮城藏王狐狸村與白石城", "nameJa": "宮城蔵王キツネ村・白石城", "category": "自然風景",
        "tagline": "超過百隻毛茸茸赤狐與銀狐悠遊山林的超療癒秘境",
        "description": "隱藏於白石市山林間的「宮城藏王狐狸村」是全球極為罕見的狐狸主題自然園區，放養了超過一百隻北海道赤狐、銀狐、十字狐與北極狐。旅人可以漫步在群狐自由穿梭的森林步道，冬天看著毛量蓬鬆圓滾滾的小狐狸在雪地裡蜷縮打盹，萌度破表！\n\n回到市區還能順遊伊達政宗重臣片倉小十郎的居城「白石城」並品嚐白石溫麵。",
        "highlights": ["與百餘隻蓬鬆可愛的赤狐、北極狐近距離相遇", "冬季換上蓬鬆冬毛的雪地狐狸最具人氣", "順遊歷史名城「白石城」與品嚐道地白石溫麵"],
        "access": "JR 東北新幹線「白石藏王站」搭計程車約 20 分鐘或指定日巴士", "bestSeason": "12–3 月冬季毛色最蓬鬆可愛", "hours": "09:00–16:30（週三公休，冬季至 16:00）",
        "wikiTitle": "Shiroishi, Miyagi", "commonsQuery": "Zao Fox Village Miyagi"
    },

    # === 05 秋田 (+3 -> 4) ===
    {
        "id": "akita-senshu-park", "prefCode": "05", "municipalityCode": "05201", "municipalityName": "秋田市",
        "name": "千秋公園與秋田竿燈祭民俗館", "nameJa": "千秋公園・秋田市民族芸能伝承館", "category": "歷史文化",
        "tagline": "久保田城跡四季花海與震撼東北三大祭「秋田竿燈」體驗",
        "description": "位於秋田市中心的「千秋公園」為江戶時代佐竹氏居城久保田城遺址，保留了雅緻的御隅櫓木造城樓、表門與表護城河，春天約 700 株櫻花盛放、夏天護城河滿佈粉紅蓮花。\n\n鄰近的「秋田市民俗藝能傳承館（ねぶり流し館）」更全年展出高達 12 公尺、掛滿 46 盞燈籠的真實竿燈，旅人還能親身挑戰用手掌或額頭頂起竿燈的絕技！",
        "highlights": ["登久保田城御隅櫓俯瞰秋田市景與日本海", "親手挑戰平衡巨型「秋田竿燈」傳統技藝", "必嚐道地秋田烤米棒鍋與稻庭烏龍麵"],
        "access": "JR「秋田站」西口步行約 10 分鐘", "bestSeason": "4 月中下旬賞櫻、8 月 3–6 日秋田竿燈祭", "hours": "公園全天；民俗館 09:30–16:30",
        "wikiTitle": "Senshū Park", "commonsQuery": "Senshu Park Akita Kanto"
    },
    {
        "id": "oga-peninsula-namahage", "prefCode": "05", "municipalityCode": "05206", "municipalityName": "男鹿市",
        "name": "男鹿半島・入道崎與生剝鬼館", "nameJa": "男鹿半島・入道崎・なまはげ館", "category": "自然風景",
        "tagline": "聯合國無形文化遺產「生剝鬼」發源地與哥吉拉岩海岸落日",
        "description": "伸入日本海的男鹿半島擁有壯麗的火山海岸地形與深厚的民間信仰。登錄聯合國無形文化遺產的「生剝鬼館」陳列超過 150 張各聚落手雕鬼面具，緊鄰的「男鹿真山傳承館」更能現場體驗驚心動魄卻又幽默溫馨的除夕生剝鬼入屋祈福儀式。\n\n半島北端「入道崎」黑白條紋燈塔佇立於北緯 40 度懸崖草坪，夕陽時分還能去潮瀨崎拍到彷彿向落日噴火的奇岩「哥吉拉岩」！",
        "highlights": ["現場沉浸體驗聯合國無形文化遺產「生剝鬼」儀式", "北緯 40 度黑白燈塔入道崎與名物滾石海鮮湯", "黃昏朝聖酷似噴火怪獸剪影的奇岩「哥吉拉岩」"],
        "access": "JR 男鹿線「男鹿站」轉乘觀光計程車「生剝鬼接駁車」或自駕", "bestSeason": "5–10 月海景晴朗、2 月生剝鬼柴燈祭", "hours": "生剝鬼館 08:30–17:00",
        "wikiTitle": "Oga Peninsula", "commonsQuery": "Oga Peninsula Nyudozaki Namahage"
    },
    {
        "id": "yokote-kamakura", "prefCode": "05", "municipalityCode": "05203", "municipalityName": "橫手市",
        "name": "橫手雪屋館與增田內藏老街", "nameJa": "横手かまくら館・増田の町並み", "category": "歷史文化",
        "tagline": "四百五十年歷史夢幻雪屋「かまくら」與豪商隱密奢華內藏",
        "description": "秋田內陸豪雪之城橫手以擁有 450 年歷史的「橫手雪祭（かまくら）」聞名，每年 2 月中旬全城築起上百座純白雪屋，邀請旅人入內圍爐烤麻糬、喝暖心甜酒。市內的「橫手雪屋館」更打造零下 10 度雪室，一年四季都能走進真實雪屋體驗！\n\n鄰近的增田町保存了明治商人在住家內部興建精緻黑漆鞘倉的「內藏」建築群，低調而極盡奢華。",
        "highlights": ["全年零下 10 度雪屋室體驗傳統秋田雪屋文化", "探訪增田町百年豪商「內藏」黑漆工藝建築群", "品嚐 B-1 美食冠軍名物半熟荷包蛋「橫手炒麵」"],
        "access": "JR「橫手站」步行約 10 分鐘至雪屋館", "bestSeason": "2 月 15–16 日橫手雪祭最夢幻，全年皆宜", "hours": "雪屋館 09:00–17:00",
        "wikiTitle": "Yokote, Akita", "commonsQuery": "Yokote Kamakura snow Akita"
    },

    # === 06 山形 (+3 -> 4) ===
    {
        "id": "yamadera-temple", "prefCode": "06", "municipalityCode": "06201", "municipalityName": "山形市",
        "name": "山寺（寶珠山立石寺）與藏王樹冰", "nameJa": "山寺（立石寺）・蔵王樹氷", "category": "歷史文化",
        "tagline": "攀登 1,015 階絕壁古剎俯瞰山谷，俳聖松尾芭蕉名句誕生地",
        "description": "創建於西元 860 年的山寺（立石寺）依陡峭奇岩山壁而建，沿著蒼鬱老杉環抱的 1,015 階石梯拾級而上，每一步彷彿洗去世俗煩惱。登上懸立於斷崖之上的「五大堂」，整片山寺聚落與壯闊山巒盡收眼底。\n\n冬季造訪山形市，絕不能錯過搭乘藏王纜車欣賞滿山白雪怪獸「藏王樹冰」奇景與泡藏王硫磺湯！",
        "highlights": ["登上懸崖名景「五大堂」飽覽四季山谷畫卷", "冬季限定搭乘纜車朝聖震撼「藏王樹冰」雪怪", "山腳品嚐山形名物彈牙「玉蒟蒻」與板蕎麥麵"],
        "access": "JR 仙山線「山寺站」步行 5 分鐘至登山口", "bestSeason": "10 月底–11 月初紅葉、1–2 月水墨雪景與樹冰", "hours": "08:00–16:00（季節微調）",
        "wikiTitle": "Yama-dera", "commonsQuery": "Yamadera Risshakuji Yamagata"
    },
    {
        "id": "dewa-sanzan-haguro", "prefCode": "06", "municipalityCode": "06203", "municipalityName": "鶴岡市",
        "name": "羽黑山五重塔與加茂水族館", "nameJa": "羽黒山五重塔・加茂水族館", "category": "歷史文化",
        "tagline": "米其林三星千年巨杉參道國寶五重塔，與世界第一水母夢幻圓窗",
        "description": "出羽三山之一的羽黑山擁有 2,446 階古老石階與逾四百株樹齡數百年的參天老杉。隱身森林深處的國寶「羽黑山五重塔」為素木建造、不施彩漆，歷經數百年風霜更顯沉靜莊嚴，榮獲米其林綠色指南三星肯定。\n\n同位於鶴岡市海岸的「加茂水族館」則是水母展示種類世界第一的夢幻殿堂，直徑 5 公尺的巨型「水母夢想劇場」藍光圓窗美得令人屏息。",
        "highlights": ["穿行千年老杉參道仰望米其林三星國寶素木五重塔", "加茂水族館巨型 5 公尺夢幻水母光影圓窗", "體驗莊嚴的出羽三山羽黑山精進料理"],
        "access": "JR「鶴岡站」搭庄內交通巴士約 35 分鐘至隨神門", "bestSeason": "夏季避暑新綠、冬季雪中素木五重塔", "hours": "參道全天；加茂水族館 09:00–17:00",
        "wikiTitle": "Mount Haguro", "commonsQuery": "Mount Haguro Five Story Pagoda Yamagata"
    },
    {
        "id": "yonezawa-uesugi-shrine", "prefCode": "06", "municipalityCode": "06202", "municipalityName": "米澤市",
        "name": "上杉神社與米澤牛饗宴", "nameJa": "上杉神社（米沢城址）", "category": "歷史文化",
        "tagline": "戰國軍神上杉謙信鎮守的護城河名社與日本三大和牛米澤牛",
        "description": "座落於米澤城本丸跡的上杉神社，祭祀被尊為戰國越後之龍的軍神上杉謙信。參道護城河畔兩百餘株古櫻於春季綻放，高懸「毘」「龍」兩面戰旗的朱紅舞鶴橋氣勢非凡。\n\n米澤更以名列日本三大和牛的頂級「米澤牛」享譽全國，入口即化的霜降油花無論做成壽喜燒、牛排或炭火燒肉都令人回味無窮。",
        "highlights": ["跨過高掛「毘」「龍」戰旗的舞鶴橋參拜軍神", "品嚐日本三大和牛之一、油花細緻的頂級米澤牛", "2 月限定上千座雪燈籠照亮護城河的雪燈籠祭"],
        "access": "JR 山形新幹線「米澤站」搭循環巴士約 10 分鐘", "bestSeason": "4 月下旬賞櫻、2 月上杉雪燈籠祭", "hours": "境內全天開放；稽照殿 09:00–16:00",
        "wikiTitle": "Uesugi Shrine", "commonsQuery": "Uesugi Shrine Yonezawa Yamagata"
    },

    # === 07 福島 (+3 -> 4) ===
    {
        "id": "goshikinuma-ponds", "prefCode": "07", "municipalityCode": "07402", "municipalityName": "北鹽原村",
        "name": "裏磐梯五色沼自然探勝路", "nameJa": "五色沼湖沼群", "category": "自然風景",
        "tagline": "因火山礦物質折射出翡翠、鈷藍與乳白的神秘湖沼群",
        "description": "1888 年磐梯山大噴發造就了裏磐梯數十座大大小小的火山堰塞湖，其中沿著 3.6 公里平緩林間步道串聯的「五色沼」湖沼群（毘沙門沼、赤沼、弁天沼、瑠璃沼、青沼等）最為夢幻。\n\n受水質酸鹼度與矽酸鋁微粒濃度差異影響，每一座湖泊都散發出截然不同的翡翠綠、土耳其藍與神秘乳白色澤，還能於最大湖泊毘沙門沼划船尋找背上有愛心圖案的幸運錦鯉！",
        "highlights": ["3.6 公里平緩好走步道一次蒐集多座漸層寶石湖", "在毘沙門沼划船尋找傳說帶來好運的愛心錦鯉", "秋季滿山楓紅倒映於鈷藍湖面堪稱東北絕景"],
        "access": "JR「豬苗代站」搭磐梯東都巴士約 30 分鐘至「五色沼入口」", "bestSeason": "5–6 月新綠、10 月下旬紅葉季最美", "hours": "步道全天開放（冬季建議穿雪鞋）",
        "wikiTitle": "Goshiki-numa (Fukushima)", "commonsQuery": "Goshikinuma Fukushima Urabandai"
    },
    {
        "id": "ouchijuku-village", "prefCode": "07", "municipalityCode": "07362", "municipalityName": "下鄉町",
        "name": "大內宿江戶茅草驛站", "nameJa": "大内宿", "category": "歷史文化",
        "tagline": "日本三大茅草聚落之一，必嚐用整根大蔥當筷子吃蕎麥麵",
        "description": "大內宿曾是江戶時代連接會津若松與日光今市的重要宿場驛站。街道兩側至今整齊保存三十餘棟古樸的茅草屋頂傳統民家，被指定為國家重要傳統建造物群保存地區。\n\n登上村尾見晴台俯瞰筆直街道與連綿茅草屋，彷彿瞬間穿越四百年；而來到大內宿最經典的美食體驗，莫過於用一整根新鮮大蔥代替筷子撈起冰涼蕎麥麵、邊撈邊咬蔥的「高遠大蔥蕎麥麵」！",
        "highlights": ["登村尾高台俯瞰整齊劃一的江戶茅草宿場全景", "挑戰趣味滿分的名物「一整根大蔥蕎麥麵」", "2 月雪祭點亮百座雪燈籠宛如冬日童話"],
        "access": "會津鐵道「湯野上溫泉站」搭猿游號巴士約 20 分鐘", "bestSeason": "四季皆美（冬雪與秋楓最具江戶詩意）", "hours": "聚落全天；店家多為 09:00–16:30",
        "wikiTitle": "Ōuchi-juku", "commonsQuery": "Ouchijuku Fukushima thatched village"
    },
    {
        "id": "iwaki-aquamarine-hawaiians", "prefCode": "07", "municipalityCode": "07204", "municipalityName": "磐城市",
        "name": "環境水族館水藍福島與夏威夷溫泉", "nameJa": "アクアマリンふくしま", "category": "主題樂園",
        "tagline": "壯觀三角形黑潮親潮交會隧道與《扶桑花女孩》舞台溫泉樂園",
        "description": "坐落於磐城市小名濱港的「環境水族館水藍福島」，以通透玻璃帷幕與世界罕見的三角形雙海流隧道「潮目之海」聞名——右側展示溫暖黑潮魚群，左側呈現冰冷親潮生態，讓旅人彷彿行走於太平洋兩大洋流之間。\n\n市內另有以電影《扶桑花女孩》聞名的「夏威夷溫泉度假村」，全年恆溫 28 度且每日上演熱情草裙舞與火舞秀！",
        "highlights": ["獨創三角形「潮目之海」隧道一次看盡黑潮與親潮", "小名濱港「Iwaki La La Meu」大啖新鮮海鮮燒烤", "順遊電影《扶桑花女孩》真實舞台夏威夷溫泉樂園"],
        "access": "JR 常磐線「泉站」搭巴士約 15 分鐘至小名濱港", "bestSeason": "全年皆宜（全天候室內超適合親子）", "hours": "09:00–17:30（冬季至 17:00）",
        "wikiTitle": "Aquamarine Fukushima", "commonsQuery": "Aquamarine Fukushima Iwaki"
    },

    # === 08 茨城 (+3 -> 4) ===
    {
        "id": "mito-kairakuen", "prefCode": "08", "municipalityCode": "08201", "municipalityName": "水戶市",
        "name": "日本三大名園・偕樂園", "nameJa": "偕楽園", "category": "歷史文化",
        "tagline": "三千株百種梅花早春齊放，打破藩主專享的「與民同樂」名園",
        "description": "由水戶藩主德川齊昭於 1842 年創建的偕樂園，與金澤兼六園、岡山後樂園並列日本三大名園，其最大特色在於建園之初便秉持「與領民共享樂趣」的開放精神。\n\n園內種植了約 100 個品種、3,000 株梅樹，每年 2 月下旬至 3 月「水戶梅花祭」期間暗香浮動；登上三層木造別邸「好文亭」更能將千波湖與滿園梅林盡收眼底。",
        "highlights": ["日本三大名園之一，早春三千株百種梅花盛景", "登歷史木造建築「好文亭」俯瞰千波湖與梅林", "漫步幽靜竹林「孟宗竹林」與吐玉泉"],
        "access": "JR 常磐線「水戶站」搭巴士約 20 分鐘（梅花季有臨時「偕樂園站」）", "bestSeason": "2 月下旬–3 月梅花祭、4 月櫻花、9 月萩花", "hours": "06:00–19:00（10–2 月 07:00–18:00）",
        "wikiTitle": "Kairaku-en", "commonsQuery": "Kairakuen Mito Ibaraki plum"
    },
    {
        "id": "oarai-isosaki-shrine", "prefCode": "08", "municipalityCode": "08309", "municipalityName": "大洗町",
        "name": "大洗磯前神社・神磯鳥居", "nameJa": "大洗磯前神社・神磯の鳥居", "category": "自然風景",
        "tagline": "佇立太平洋怒濤礁岩上的孤高鳥居，關東最震撼海上日出聖地",
        "description": "相傳西元 856 年大己貴命與少彥名命兩位神明降臨於大洗海岸礁岩上，人們便在太平洋白浪拍打的岩礁頂端豎立了莊嚴的「神磯鳥居」。\n\n每當破曉時分，橘紅朝陽自海平線緩緩升起，金色光芒穿透鳥居灑落飛濺的雪白浪花，氣勢磅礴而神聖，是日本攝影師心目中的頂級日出絕景。",
        "highlights": ["拍攝太平洋怒濤拍岩與朝陽穿過神磯鳥居絕景", "參拜懸崖上方本殿眺望一望無際太平洋海景", "順遊大洗明太子公園與那珂湊魚市場品嚐現剖生蠔"],
        "access": "鹿島臨海鐵道「大洗站」搭循環巴士海遊號約 15 分鐘", "bestSeason": "秋冬季晴朗日出（尤其元旦初日出最壯觀）", "hours": "神磯鳥居 24 小時開放",
        "wikiTitle": "Ōarai Isosaki Shrine", "commonsQuery": "Oarai Isosaki Shrine torii sunrise"
    },
    {
        "id": "fukuroda-falls", "prefCode": "08", "municipalityCode": "08364", "municipalityName": "大子町",
        "name": "日本三名瀑・袋田瀑布", "nameJa": "袋田の滝", "category": "自然風景",
        "tagline": "高 120 公尺四段奔騰飛瀑，冬季化作震撼巨型冰瀑奇觀",
        "description": "與華嚴瀑布、那智瀑布並列「日本三名瀑」的袋田瀑布，高 120 公尺、寬 73 公尺，因水流沿著巨大的黑色安山岩階梯分四層傾瀉而下，又被詩人西行法師盛讚為「四季各訪一次才算真正看過」的四度之瀑。\n\n穿過隧道搭電梯至觀瀑台近距離感受震撼水氣，深秋楓紅環繞岩壁，嚴冬氣溫驟降時整座巨瀑甚至會凝結成晶瑩剔透的純白冰瀑！",
        "highlights": ["穿過清涼隧道於上下兩層觀瀑台多角度仰望四段名瀑", "秋季漫山紅葉映襯白練飛瀑、冬季罕見「冰瀑」奇景", "品嚐大子町名物奧久慈軍雞親子丼與現烤香魚"],
        "access": "JR 水郡線「袋田站」搭巴士約 10 分鐘", "bestSeason": "11 月上中旬楓紅、1–2 月冰瀑季", "hours": "08:00–18:00（11–4 月 09:00–17:00）",
        "wikiTitle": "Fukuroda Falls", "commonsQuery": "Fukuroda Falls Ibaraki"
    },

    # === 09 栃木 (+3 -> 4) ===
    {
        "id": "ashikaga-flower-park", "prefCode": "09", "municipalityCode": "09202", "municipalityName": "足利市",
        "name": "足利花卉公園・大紫藤", "nameJa": "あしかがフラワーパーク", "category": "自然風景",
        "tagline": "CNN 評選世界十大夢幻景點，樹齡 160 年瀑布般傾瀉的紫藤花海",
        "description": "曾獲美國 CNN 評選為全球十大夢幻旅遊景點的足利花卉公園，以面積廣達千平方公尺、樹齡超過 160 年的奇蹟「大藤」聞名世界。每年 4 月中旬至 5 月中旬，成千上萬串粉紅、淡紫、純白與金黃藤花如夢幻光瀑垂落頭頂，宛如電影《阿凡達》靈魂之樹。\n\n秋冬舉辦的「光之花庭園」更以超過 500 萬顆燈飾連年蟬聯日本三大燈光秀之首！",
        "highlights": ["4–5 月漫步 80 公尺白藤隧道與 160 年奇蹟大藤", "秋冬欣賞超過 500 萬球日本第一燈飾「光之花庭園」", "四季接力綻放鬱金香、玫瑰與睡蓮花海"],
        "access": "JR 兩毛線「足利花卉公園站」步行 3 分鐘", "bestSeason": "4 月下旬–5 月初紫藤季、11–1 月冬季點燈", "hours": "09:00–18:00（花季與點燈延長至 21:00）",
        "wikiTitle": "Ashikaga Flower Park", "commonsQuery": "Ashikaga Flower Park wisteria"
    },
    {
        "id": "nasu-highlands", "prefCode": "09", "municipalityCode": "09407", "municipalityName": "那須町",
        "name": "那須高原・茶臼岳纜車與殺生石", "nameJa": "那須高原・殺生石", "category": "自然風景",
        "tagline": "日本皇室御用避暑高原、九尾狐傳說火山荒原與牧場牛奶甜點",
        "description": "深受日本皇室喜愛的「那須高原」坐擁活火山茶臼岳、清爽白樺林、療癒硫磺溫泉與歐風牧場咖啡館。搭乘那須纜車僅需 4 分鐘就能直達九合目，輕鬆飽覽壯麗火山地貌與關東平原。\n\n山腳下瀰漫硫磺氣息的「殺生石」更流傳著神秘的九尾狐傳說，鄰近還有超過千年歷史的鹿之湯溫泉與可愛羊駝牧場。",
        "highlights": ["搭那須纜車輕鬆登火山九合目賞漫山紅葉", "探訪九尾狐傳說聖地「殺生石」與千年木造鹿之湯", "品嚐那須牧場現擠鮮奶起司蛋糕與麵包名店"],
        "access": "JR 東北新幹線「那須鹽原站」轉乘關東巴士約 45–60 分鐘", "bestSeason": "夏季涼爽避暑、10 月中旬茶臼岳紅葉", "hours": "那須纜車 08:30–16:30（冬季休運）",
        "wikiTitle": "Mount Nasu", "commonsQuery": "Nasu Ropeway Sesshoseki Tochigi"
    },
    {
        "id": "utsunomiya-oya-museum", "prefCode": "09", "municipalityCode": "09201", "municipalityName": "宇都宮市",
        "name": "大谷資料館地下神殿與宇都宮餃子", "nameJa": "大谷資料館", "category": "歷史文化",
        "tagline": "深達地下 30 公尺的兩萬平方公尺奇幻採石場地下宮殿",
        "description": "隱藏在宇都宮市地底的「大谷資料館」，是 1919 年至 1986 年間人工與機械開採大谷石留下的龐大地下採石場遺跡。高達 30 公尺的垂直石壁與深邃光影空間寬達兩萬平方公尺，宛如古羅馬神殿或奇幻電影場景，眾多日本 MV、電影與藝術展皆曾在此取景。\n\n參觀完別忘了回到宇都宮車站周邊大啖全日本消費量第一的酥脆多汁「宇都宮煎餃」！",
        "highlights": ["深入地底 30 公尺、常年 8 度的壯觀奇幻地下石殿", "欣賞結合現代藝術與燈光投影的石壁光影秀", "回到市區「來らっせ」一次品嚐多家名店宇都宮餃子"],
        "access": "JR「宇都宮站」西口搭關東巴士約 30 分鐘至「資料館入口」", "bestSeason": "全年皆宜（夏季地底天然冷氣極度消暑）", "hours": "09:00–17:00（12–3 月 09:30–16:30）",
        "wikiTitle": "Oya History Museum", "commonsQuery": "Oya History Museum Utsunomiya"
    },

    # === 10 群馬 (+3 -> 4) ===
    {
        "id": "tomioka-silk-mill", "prefCode": "10", "municipalityCode": "10210", "municipalityName": "富岡市",
        "name": "世界遺產・富岡製絲廠", "nameJa": "富岡製糸場", "category": "歷史文化",
        "tagline": "見證日本近代工業奇蹟的明治木骨磚造絲綢工廠",
        "description": "建於 1872 年的富岡製絲廠是明治政府引進法國先進技術興建的日本首座官營機械繅絲廠，於 2014 年登錄為世界文化遺產。\n\n長達 140 公尺、採用日式木結構結合西式紅磚砌成的「繰絲所」保存得極為完整，整齊排列的自動繅絲機與挑高採光玻璃窗，完美見證日本絲綢品質躍升世界第一的百年工藝史。",
        "highlights": ["走進 140 公尺無柱挑高國寶木骨紅磚「繰絲所」", "細看日本傳統瓦頂與法式紅磚融合的明治建築美學", "廠外老街品嚐群馬名物烤饅頭與絲綢手作雜貨"],
        "access": "上信電鐵「上州富岡站」步行約 10 分鐘", "bestSeason": "全年皆宜", "hours": "09:00–17:00",
        "wikiTitle": "Tomioka Silk Mill", "commonsQuery": "Tomioka Silk Mill Gunma"
    },
    {
        "id": "ikaho-onsen", "prefCode": "10", "municipalityCode": "10208", "municipalityName": "澀川市",
        "name": "伊香保溫泉・365 階石段街", "nameJa": "伊香保温泉 石段街", "category": "溫泉療癒",
        "tagline": "365 階溫泉石梯、黃金白銀雙湯泉質與溫泉饅頭發源地",
        "description": "座落於榛名山腰的伊香保溫泉擁有逾四百年歷史，象徵「祈願一年 365 天繁榮」的 365 階石段街沿山坡筆直向上，兩旁林立木造湯屋、復古射擊遊藝場與飄香溫泉饅頭老舖。\n\n伊香保更以富含鐵質呈茶褐色的「黃金之湯」與澄澈溫潤的「白銀之湯」雙泉質聞名；走至石段盡頭的伊香保神社再往裡走，就能見到深秋火紅的「河鹿橋」紅葉秘境。",
        "highlights": ["穿浴衣漫步 365 階石段街並挑戰復古溫泉射擊遊戲", "在溫泉饅頭發源地「勝月堂」品嚐熱騰騰湯乃花饅頭", "秋季造訪石段盡頭深紅如畫的「河鹿橋」紅葉點燈"],
        "access": "JR「澀川站」搭關越交通巴士約 25 分鐘", "bestSeason": "10 月底–11 月中紅葉、冬日泡黃金之湯", "hours": "石段街全天開放",
        "wikiTitle": "Ikaho Onsen", "commonsQuery": "Ikaho Onsen stone steps Gunma"
    },
    {
        "id": "minakami-tanigawadake", "prefCode": "10", "municipalityCode": "10449", "municipalityName": "水上町",
        "name": "谷川岳纜車與水上溫泉峽谷", "nameJa": "谷川岳ロープウェイ・みなかみ", "category": "自然風景",
        "tagline": "日本百名山雲海稜線、壯闊一之倉澤斷崖與利根川秘湯",
        "description": "位於群馬最北端、與新潟雪國接壤的水上町，擁有雄偉的日本百名山「谷川岳」與流經峽谷的清澈利根川。搭乘谷川岳纜車僅需 15 分鐘即可直達海拔 1,319 公尺的天神平，放眼望去盡是連綿壯闊的阿爾卑斯級山稜與翻騰雲海。\n\n春夏可體驗刺激的利根川泛舟與健行至巨岩絕壁「一之倉澤」，冬季則是頂級粉雪滑雪與寶川大露天雪見溫泉的夢幻天堂。",
        "highlights": ["搭谷川岳纜車輕鬆飽覽百名山雲海與秋楓稜線", "走訪日本三大岩場之一、魄力滿點的「一之倉澤」", "體驗舉世聞名的水上溪畔露天雪見溫泉"],
        "access": "JR 上越新幹線「上毛高原站」或「水上站」搭巴士約 25–45 分鐘", "bestSeason": "10 月紅葉絕景、1–3 月粉雪與露天雪湯", "hours": "纜車 08:00–17:00（冬季 08:30–16:30）",
        "wikiTitle": "Mount Tanigawa", "commonsQuery": "Mount Tanigawa Ropeway Gunma"
    },

    # === 11 埼玉 (+3 -> 4) ===
    {
        "id": "chichibu-hitsujiyama", "prefCode": "11", "municipalityCode": "11207", "municipalityName": "秩父市",
        "name": "秩父羊山公園芝櫻與三峯神社", "nameJa": "羊山公園・秩父神社", "category": "自然風景",
        "tagline": "武甲山腳下 40 萬株粉紫芝櫻花毯與關東最強靈氣雲海古社",
        "description": "距離東京池袋搭西武特急 Laview 僅 77 分鐘的秩父盆地，是結合自然花海與古老山岳信仰的秘境。每年 4 月中旬至 5 月初，羊山公園「芝櫻之丘」超過 40 萬株粉、白、紫芝櫻拼織成大地花毯，以雄偉的武甲山為背景美得令人驚嘆。\n\n標高 1,100 公尺的「三峯神社」擁有罕見的三連「三柱鳥居」與狼神使信仰，更是關東最負盛名的雲海能量聖地。",
        "highlights": ["4–5 月欣賞 40 萬株粉紫交織的「芝櫻之丘」", "搭乘妹島和世設計的未來感特急「Laview」直達", "參訪百年秩父神社與 1,100 公尺雲海「三峯神社」"],
        "access": "西武秩父線「西武秩父站」步行約 20 分鐘至羊山公園", "bestSeason": "4 月中–5 月初芝櫻、12 月初秩父夜祭", "hours": "公園全天（花季 08:00–17:00）",
        "wikiTitle": "Chichibu, Saitama", "commonsQuery": "Hitsujiyama Park Chichibu shibazakura"
    },
    {
        "id": "nagatoro-gorge", "prefCode": "11", "municipalityCode": "11363", "municipalityName": "長瀞町",
        "name": "長瀞溪谷・岩疊與荒川泛舟", "nameJa": "長瀞渓谷・岩畳", "category": "自然風景",
        "tagline": "宛如層層榻榻米的奇特結晶片岩岸與傳統木舟順流遊峽",
        "description": "名列國家名勝與天然紀念物的長瀞溪谷，兩岸由地殼隆起形成的層層灰青色結晶片岩平鋪延展長達 500 公尺，酷似鋪在溪畔的巨型石頭榻榻米「岩疊」。\n\n乘著由船夫持長竹篙掌舵的傳統木造遊船沿荒川激流與碧綠深潭順流而下，刺激又清涼；秋季月之石紅葉公園的夜間楓葉倒影與天然冰刨冰「阿左美冷蔵」更是不可錯過。",
        "highlights": ["搭乘船夫撐篙木舟暢遊「長瀞溪谷泛舟」", "漫步國家天然紀念物巨型岩石平台「岩疊」", "必嚐百年天然冰名店鬆軟綿密刨冰與寶登山纜車"],
        "access": "秩父鐵道「長瀞站」步行約 5 分鐘", "bestSeason": "7–8 月清涼泛舟、11 月中下旬紅葉絕景", "hours": "岩疊全天；遊船 09:00–16:00（3–12 月初）",
        "wikiTitle": "Nagatoro, Saitama", "commonsQuery": "Nagatoro Gorge Saitama river"
    },
    {
        "id": "omiya-railway-museum", "prefCode": "11", "municipalityCode": "11103", "municipalityName": "埼玉市大宮區",
        "name": "大宮鐵道博物館", "nameJa": "鉄道博物館", "category": "主題樂園",
        "tagline": "集結 40 餘輛真實歷代蒸汽機關車與新幹線的日本鐵道殿堂",
        "description": "由 JR 東日本打造的大宮鐵道博物館是鐵道迷與親子家庭的夢幻天堂！挑高寬闊的車輛大廳內實物陳列超過 40 輛從明治時期 1 號蒸汽機關車、御召列車到經典 0 系、E5 系新幹線的珍貴真實車廂。\n\n旅人不僅能走進復古車廂感受昭和旅情、操控逼真的新幹線駕駛模擬器，還能在館內直接購買經典火車便當坐在退役特急列車內享用！",
        "highlights": ["近距離參觀 40+ 輛真實歷史蒸汽火車與新幹線", "巨型 HO 比例立體鐵道模型燈光動態展演", "屋頂景觀台近看真實新幹線高速呼嘯而過"],
        "access": "JR「大宮站」轉乘 New Shuttle 一站至「鐵道博物館站」步行 1 分鐘", "bestSeason": "全年皆宜（雨天備案與親子首選）", "hours": "10:00–17:00（週二公休）",
        "wikiTitle": "Railway Museum (Saitama)", "commonsQuery": "Railway Museum Saitama Omiya"
    },

    # === 12 千葉 (+2 -> 4) ===
    {
        "id": "kamogawa-seaworld", "prefCode": "12", "municipalityCode": "12223", "municipalityName": "鴨川市",
        "name": "鴨川海洋世界", "nameJa": "鴨川シーワールド", "category": "主題樂園",
        "tagline": "東日本唯一虎鯨（殺人鯨）震撼飛躍表演與太平洋海景水族館",
        "description": "緊鄰太平洋海岸線的鴨川海洋世界，以東日本唯一能欣賞到巨型「虎鯨（殺人鯨）」精彩特技與水花四濺的互動表演聞名全日本！以無垠湛藍太平洋為舞台背景，看著重達數噸的虎鯨與訓練師默契共舞躍出水面，感動又震撼。\n\n館內還有聰明的白鯨聲納表演、海獅喜劇秀與模擬房總半島溪流至深海的豐富生態展區。",
        "highlights": ["必看東日本唯一巨型虎鯨震撼飛躍與潑水互動秀", "在海底景觀餐廳「Ocean」邊用餐邊看虎鯨悠游", "可愛白鯨互動秀與海豚、海獅四大劇場"],
        "access": "JR 外房線「安房鴨川站」搭免費接駁巴士約 10 分鐘", "bestSeason": "全年皆宜（夏季戲水區超清涼）", "hours": "09:00–16:00（週末假日延長）",
        "wikiTitle": "Kamogawa Sea World", "commonsQuery": "Kamogawa Sea World orca"
    },
    {
        "id": "nokogiriyama-nihonji", "prefCode": "12", "municipalityCode": "12463", "municipalityName": "鋸南町",
        "name": "鋸山日本寺・地獄覗與百尺觀音", "nameJa": "鋸山・日本寺（地獄のぞき）", "category": "自然風景",
        "tagline": "百米垂直採石懸崖「地獄覗」俯瞰東京灣與 31 公尺日本最大石佛",
        "description": "因山脊稜線宛如巨鋸齒而得名的房總半島「鋸山」，山腰廣闊的古剎「日本寺」隱身於昔日江戶採石場垂直絕壁之間。最令人心跳加速的莫過於向外突出於百公尺斷崖上的巨岩觀景台「地獄覗」，腳下絕壁與遠方蔚藍東京灣、富士山同框的景致驚心動魄！\n\n寺內還刻有直接雕鑿於垂直岩壁上的 30 公尺「百尺觀音」，以及高達 31 公尺的日本最大石造大佛。",
        "highlights": ["站上百公尺懸崖突出巨岩「地獄覗」挑戰膽量", "瞻仰岩壁浮雕「百尺觀音」與 31 公尺日本最大石大佛", "搭乘鋸山纜車輕鬆俯瞰東京灣與房總半島"],
        "access": "JR 內房線「濱金谷站」步行約 8 分鐘至鋸山纜車站", "bestSeason": "春秋晴日（冬季晴天易見隔海富士山）", "hours": "09:00–16:00",
        "wikiTitle": "Mount Nokogiri (Chiba)", "commonsQuery": "Mount Nokogiri Chiba Nihonji"
    },

    # === 13 東京都 (+5 -> 13) ===
    {
        "id": "tokyo-ginza-tsukiji", "prefCode": "13", "municipalityCode": "13102", "municipalityName": "中央區",
        "name": "銀座大街與築地場外市場", "nameJa": "銀座・築地場外市場", "category": "美食街區",
        "tagline": "百年和光鐘樓優雅奢華大街與飄香現烤海鮮玉子燒的東京廚房",
        "description": "銀座是東京最典雅繁華的時尚地標，百年和光百貨鐘樓、各大國際旗艦店、GINZA SIX 與傳統歌舞伎座交相輝映；每逢週末下午中央通更會封街化為悠閒的「步行者天國」。\n\n步行十餘分鐘即抵「築地場外市場」，超過四百間鮮魚乾貨與小吃老舖從清晨就熱鬧滾滾，現烤海膽干貝、炙燒鮪魚串與熱騰騰的厚切玉子燒令人食指大動。",
        "highlights": ["打卡銀座四丁目和光鐘樓與週末「步行者天國」", "清晨大啖築地場外市場新鮮海鮮丼、玉子燒與抹茶", "順遊百年建築「歌舞伎座」與 GINZA SIX 屋頂花園"],
        "access": "東京 Metro「銀座站」／日比谷線「築地站」步行即達", "bestSeason": "全年皆宜", "hours": "築地多為 07:00–14:00；銀座商店 11:00–20:00",
        "wikiTitle": "Ginza", "commonsQuery": "Ginza Wako Tokyo Tsukiji"
    },
    {
        "id": "tokyo-odaiba-toyosu", "prefCode": "13", "municipalityCode": "13108", "municipalityName": "江東區",
        "name": "台場海濱公園・獨角獸鋼彈與 teamLab", "nameJa": "お台場・チームラボプラネッツ", "category": "城市地標",
        "tagline": "彩虹大橋海灣夜景、1:1 巨型鋼彈立像與赤腳沉浸光影美術館",
        "description": "跨過彩虹大橋來到東京灣臨海副都心，台場海濱公園與自由女神像正對著東京鐵塔與璀璨都市天際線，夕陽西下時浪漫滿分；DiverCity 廣場前高達 19.7 公尺的「實物大獨角獸鋼彈立像」定時變身燈光秀更是動漫迷必朝聖。\n\n鄰近豐洲的「teamLab Planets TOKYO」讓旅人赤腳走進水鏡與飄浮蘭花空間，沉浸於無邊界的夢幻數位藝術宇宙。",
        "highlights": ["與 1:1 實物大「獨角獸鋼彈」合影並看變身秀", "台場海濱公園拍自由女神像、彩虹大橋與東京鐵塔夜景", "豐洲 teamLab Planets 赤腳沉浸夢幻光影藝術展"],
        "access": "百合海鷗號「台場站」或「新豐洲站」步行即達", "bestSeason": "全年皆宜（傍晚海風與夜景最迷人）", "hours": "teamLab 09:00–22:00（需預約）；海濱公園全天",
        "wikiTitle": "Odaiba", "commonsQuery": "Odaiba Rainbow Bridge Gundam Tokyo"
    },
    {
        "id": "tokyo-mount-takao", "prefCode": "13", "municipalityCode": "13201", "municipalityName": "八王子市",
        "name": "高尾山與藥王院", "nameJa": "高尾山・薬王院", "category": "自然風景",
        "tagline": "米其林三星認證、距新宿僅 50 分鐘的都會秘境紅葉名山",
        "description": "海拔 599 公尺的高尾山被米其林綠色指南評為最高三星景點，是全球登山人次最多的親民名山。從新宿搭京王線不到一小時即可遠離塵囂，還能搭乘日本最陡斜坡登山纜車或雙人露天吊椅輕鬆上山。\n\n沿途造訪千年古剎「高尾山藥王院」與威嚴天狗石像、品嚐現烤黑芝麻糰子與天狗燒，晴朗冬日站在山頂展望台更能清晰遠眺潔白壯麗的富士山！",
        "highlights": ["體驗日本最陡 31 度斜坡高尾山登山纜車與吊椅", "參拜天狗信仰古剎藥王院，必吃熱呼呼炭烤三福糰子", "11 月中下旬滿山火紅楓葉與晴朗冬日遠眺富士山"],
        "access": "京王線「高尾山口站」步行 5 分鐘至纜車站", "bestSeason": "11 月中下旬紅葉季、晴朗冬日看富士山", "hours": "纜車 08:00–17:45（季節調整）",
        "wikiTitle": "Mount Takao", "commonsQuery": "Mount Takao Tokyo autumn"
    },
    {
        "id": "tokyo-mitaka-ghibli", "prefCode": "13", "municipalityCode": "13204", "municipalityName": "三鷹市",
        "name": "三鷹之森吉卜力美術館與井之頭公園", "nameJa": "三鷹の森ジブリ美術館", "category": "主題樂園",
        "tagline": "宮崎駿親手構思的童話迷宮美術館與綠意湖畔散步大道",
        "description": "座落於井之頭恩賜公園蒼鬱樹影間的「三鷹之森吉卜力美術館」，以「一起來迷路吧！」為設計理念，彩色玻璃窗、螺旋鐵梯、巨大的龍貓售票亭與屋頂守護著花園的 5 公尺高《天空之城》巨神兵，處處洋溢動畫大師宮崎駿的溫柔巧思。\n\n館內土星座迷你電影院僅此處才能看到吉卜力原創短篇動畫，逛完還可沿井之頭公園划天鵝船漫步至熱鬧的吉祥寺商店街。",
        "highlights": ["與屋頂 5 公尺高《天空之城》巨神兵合影留念", "在「土星座」欣賞全球獨家吉卜力原創短篇動畫", "漫步井之頭公園湖畔並順遊文青聖地吉祥寺"],
        "access": "JR 中央線「三鷹站」南口步行約 15 分鐘或搭龍貓彩繪巴士", "bestSeason": "3–4 月井之頭公園櫻花、全年皆宜（採完全預約制）", "hours": "10:00–18:00（週二公休，需事前購票）",
        "wikiTitle": "Ghibli Museum", "commonsQuery": "Ghibli Museum Mitaka Tokyo"
    },
    {
        "id": "tokyo-gotokuji-shimokitazawa", "prefCode": "13", "municipalityCode": "13112", "municipalityName": "世田谷區",
        "name": "豪德寺招財貓與下北澤古著街", "nameJa": "豪徳寺・下北沢", "category": "歷史文化",
        "tagline": "上千隻舉起右手祈福的純白招財貓軍團與東京獨立文青街區",
        "description": "相傳為招財貓發源地的世田谷古剎「豪德寺」，招福殿旁整齊排列著由海內外信眾還願奉納的上千尊大小純白招財貓，清一色高舉右手、臉帶微笑的壯觀場面既療癒又充滿神聖趣味。\n\n搭小田急線僅幾分鐘便能抵達充滿活力的「下北澤」，巷弄內雲集風格古著店、獨立黑膠唱片行、精品手沖咖啡館與濃郁湯咖哩名店。",
        "highlights": ["朝聖逾千隻純白招財貓排排站的震撼療癒奇景", "搭乘可愛貓咪彩繪「東急世田谷線」慢遊下町", "深入文青潮流聖地「下北澤」逛古著與品嚐湯咖哩"],
        "access": "東急世田谷線「宮之坂站」步行 5 分鐘，或小田急線「豪德寺站」步行 12 分鐘", "bestSeason": "3–4 月櫻花與 11 月寺院楓紅最美", "hours": "豪德寺 06:00–17:00（招福殿授與所 08:00–15:00）",
        "wikiTitle": "Gōtoku-ji", "commonsQuery": "Gotokuji Temple Tokyo maneki neko"
    },

    # === 14 神奈川 (+3 -> 6) ===
    {
        "id": "enoshima-island", "prefCode": "14", "municipalityCode": "14205", "municipalityName": "藤澤市",
        "name": "江之島・海蠟燭展望燈塔", "nameJa": "江の島・シーキャンドル", "category": "海島秘境",
        "tagline": "湘南海岸浪漫戀人聖地、跨海大橋夕陽富士山與現壓章魚仙貝",
        "description": "透過江之島弁天橋與湘南海岸相連的江之島，是距東京僅一小時的陽光海島度假勝地。沿著熱鬧的弁財天仲見世通一邊品嚐酥脆巨型現壓章魚仙貝與生吻仔魚丼，一邊參拜江島神社。\n\n登上島頂的「江之島海蠟燭（Sea Candle）」展望燈塔，360 度相模灣碧海與夕陽剪影下的富士山近在眼前，冬季「湘南寶石」燈海更是關東三大燈光秀之一。",
        "highlights": ["登海蠟燭展望台收藏湘南夕陽與富士山剪影", "深入海浪雕琢的海蝕洞窟「江之島岩屋」探險", "仲見世通必吃巨型現壓章魚仙貝與湘南吻仔魚丼"],
        "access": "小田急「片瀨江之島站」或江之電「江之島站」步行約 15–20 分鐘", "bestSeason": "晴朗冬日賞富士山＋湘南寶石點燈、夏季海風", "hours": "燈塔 09:00–20:00",
        "wikiTitle": "Enoshima", "commonsQuery": "Enoshima Sea Candle Fujisawa"
    },
    {
        "id": "yokohama-chinatown", "prefCode": "14", "municipalityCode": "14104", "municipalityName": "橫濱市中區",
        "name": "橫濱中華街與山下公園", "nameJa": "横浜中華街・山下公園", "category": "美食街區",
        "tagline": "日本規模最大繽紛牌樓中華城、熱騰騰生煎包與百年郵輪海濱公園",
        "description": "擁有超過 160 年歷史的橫濱中華街是日本規模最大、最熱鬧的唐人街，十座色彩鮮豔的傳統牌樓內聚集了逾六百間中華料理、港式點心、爆汁上海生煎包與可愛熊貓包子店。\n\n吃飽喝足後步行 5 分鐘即抵面朝橫濱港的「山下公園」，吹著海風欣賞百年豪華郵輪「冰川丸」與春天百花齊放的未來玫瑰園。",
        "highlights": ["穿梭十座華麗牌樓大啖生煎包、烤鴨捲與杏仁霜淇淋", "參拜色彩金碧輝煌的橫濱關帝廟與媽祖廟", "漫步山下公園賞海港郵輪冰川丸與玫瑰花海"],
        "access": "港未來線「元町・中華街站」步行 1 分鐘", "bestSeason": "全年皆宜（農曆春節舞龍舞獅與 5 月玫瑰季最盛大）", "hours": "街區全天開放（餐廳多為 11:00–21:30）",
        "wikiTitle": "Yokohama Chinatown", "commonsQuery": "Yokohama Chinatown Yamashita Park"
    },
    {
        "id": "odawara-castle", "prefCode": "14", "municipalityCode": "14206", "municipalityName": "小田原市",
        "name": "小田原城與武士鎧甲體驗", "nameJa": "小田原城", "category": "歷史文化",
        "tagline": "關東霸主北條氏五代「難攻不落」名城，箱根門戶賞櫻名所",
        "description": "曾抵禦上杉謙信與武田信玄強攻、被譽為關東「難攻不落」名城的小田原城，是前往箱根溫泉前最值得停留的歷史據點。純白優雅的三重四階天守閣登頂後可遠眺相模灣與房總半島。\n\n園區內還設有互動趣味十足的「忍者館」與武士鎧甲、和服著裝體驗，春天護城河畔三百株櫻花倒映水面，初夏則有夢幻花菖蒲與繡球花綻放。",
        "highlights": ["登小田原城天守閣 360 度眺望相模灣海景", "趣味體驗真實武士鎧甲著裝與互動「忍者館」", "品嚐小田原百年名物彈牙魚板（かまぼこ）與海鮮"],
        "access": "JR 東海道新幹線／小田急線「小田原站」步行 10 分鐘", "bestSeason": "3 月底–4 月初賞櫻、6 月紫陽花與花菖蒲", "hours": "天守閣 09:00–17:00",
        "wikiTitle": "Odawara Castle", "commonsQuery": "Odawara Castle Kanagawa sakura"
    },

    # === 15 新潟 (+3 -> 4) ===
    {
        "id": "niigata-bandai-ponshukan", "prefCode": "15", "municipalityCode": "15103", "municipalityName": "新潟市中央區",
        "name": "萬代橋・清酒博物館與古町花街", "nameJa": "萬代橋・ぽんしゅ館", "category": "美食街區",
        "tagline": "日本第一稻米清酒之鄉，百款地酒試飲機與信濃川國家重要文化財",
        "description": "坐擁日本最長河流信濃川出海口的新潟市，橫跨江面的六連花崗岩拱橋「萬代橋」已列為國家重要文化財，是城市最優雅的歷史地標。\n\n來到酒藏數量全日本第一的新潟，千萬別錯過新潟車站內的「ぽんしゅ館（清酒博物館）」——投下銅板即可自由品飲逾百款新潟縣各酒造頂級純米大吟釀，還能大啖越光米爆彈飯糰與日本海現撈壽司！",
        "highlights": ["清酒博物館投幣自由品飲上百款新潟地酒", "漫步國家重要文化財六連拱橋「萬代橋」與信濃川畔", "探訪江戶北前船商港古建築「舊齋藤家別邸」紅葉庭園"],
        "access": "JR 上越新幹線「新潟站」直結清酒博物館；萬代橋步行約 12 分鐘", "bestSeason": "全年皆宜（秋季紅葉庭園與冬季清酒最香醇）", "hours": "清酒博物館 09:30–20:30",
        "wikiTitle": "Bandai Bridge", "commonsQuery": "Bandai Bridge Niigata Japan"
    },
    {
        "id": "echigo-yuzawa-snow", "prefCode": "15", "municipalityCode": "15461", "municipalityName": "湯澤町",
        "name": "越後湯澤雪國溫泉與 GALA 滑雪場", "nameJa": "越後湯沢・GALA湯沢", "category": "溫泉療癒",
        "tagline": "川端康成《雪國》舞台，搭新幹線 75 分鐘從東京直達雪場與秘湯",
        "description": "「穿過縣界長長的隧道，便是雪國。」諾貝爾文學獎大師川端康成筆下的浪漫雪鄉正是越後湯澤！從東京搭上越新幹線僅需 75 分鐘，冬季甚至有新幹線直通「GALA 湯澤滑雪場」檢票口，出站換裝就能立刻馳騁蓬鬆粉雪。\n\n春夏秋三季則可搭乘世界最大級 166 人座「湯澤高原空中纜車」欣賞高山花園與紅楓絕景，回程在車站泡清酒溫泉！",
        "highlights": ["新幹線直通雪場的「GALA 湯澤」輕鬆體驗粉雪", "搭世界最大級湯澤高原空中纜車飽覽越後三山", "越後湯澤車站體驗超特別「清酒風呂」與爆彈飯糰"],
        "access": "JR 上越新幹線「越後湯澤站」或冬季「GALA 湯澤站」直達", "bestSeason": "12–4 月粉雪滑雪季、10 月下旬紅葉纜車", "hours": "滑雪場與纜車約 08:00–17:00",
        "wikiTitle": "Yuzawa, Niigata", "commonsQuery": "Echigo Yuzawa snow Niigata"
    },
    {
        "id": "kiyotsu-gorge-tunnel", "prefCode": "15", "municipalityCode": "15210", "municipalityName": "十日町市",
        "name": "清津峽溪谷隧道（光之洞窟）", "nameJa": "清津峡渓谷トンネル", "category": "自然風景",
        "tagline": "日本三大峽谷奇景與如鏡面水池倒映山谷的爆紅大地藝術殿堂",
        "description": "與黑部峽谷、大杉谷並列「日本三大峽谷」的清津峽，兩岸聳立壯觀的柱狀節理巨大岩壁。建築大師馬岩松（MAD）為大地藝術祭重新改造了全長 750 公尺的觀景隧道。\n\n走到隧道盡頭的「全景觀景台（Panorama Station）」，整面半圓形不鏽鋼穹頂與地面淺水鏡池將峽谷奇岩、翡翠急流與四季楓雪完美鏡像反射，成為全日本最具魔幻張力的打卡藝術空間！",
        "highlights": ["盡頭水鏡「光之洞窟」拍出對稱絕美峽谷剪影", "沿途四座各具前衛光影設計的藝術觀景穴", "順遊十日町「星峠梯田」晨霧與品嚐越光米海藻蕎麥麵"],
        "access": "JR「越後湯澤站」搭往森宮野原急行巴士約 25 分鐘至「清津峽入口」步行 30 分鐘（自駕最便）", "bestSeason": "10 月底–11 月初紅葉、5–6 月新綠（旺季需預約）", "hours": "08:30–17:00",
        "wikiTitle": "Kiyotsu Gorge", "commonsQuery": "Kiyotsu Gorge Tunnel Niigata"
    },

    # === 16 富山 (+3 -> 4) ===
    {
        "id": "toyama-kansui-park", "prefCode": "16", "municipalityCode": "16201", "municipalityName": "富山市",
        "name": "富岩運河環水公園與玻璃美術館", "nameJa": "富岩運河環水公園・富山市ガラス美術館", "category": "城市地標",
        "tagline": "坐擁世界最美星巴克的水岸天門橋，與隈研吾光影木構美術館",
        "description": "距離富山車站僅步行 9 分鐘的「富岩運河環水公園」，開闊翠綠草坪與優雅的「天門橋」跨越靜謐運河，公園內的星巴克以落地玻璃飽覽水岸與遠方立山連峰雪景，被譽為「世界最美星巴克」之一。\n\n市中心由建築大師隈研吾設計的「富山市玻璃美術館」以大量富山杉木格柵與陽光中庭打造出令人驚嘆的書香與玻璃藝術空間。",
        "highlights": ["打卡「世界最美星巴克」水岸運河與夜間天門橋點燈", "欣賞建築大師隈研吾打造的「富山市玻璃美術館」", "必嚐富山灣寶石白蝦天婦羅丼、冰見寒鰤與富山黑拉麵"],
        "access": "JR 北陸新幹線「富山站」北口步行約 9 分鐘", "bestSeason": "四季皆宜（春櫻夜燈與冬晴見立山連峰最迷人）", "hours": "公園全天；玻璃美術館 09:30–18:00",
        "wikiTitle": "Fugan Canal Kansui Park", "commonsQuery": "Fugan Canal Kansui Park Toyama"
    },
    {
        "id": "gokayama-ainokura", "prefCode": "16", "municipalityCode": "16210", "municipalityName": "南砺市",
        "name": "世界遺產・五箇山相倉合掌造聚落", "nameJa": "五箇山 相倉合掌造り集落", "category": "歷史文化",
        "tagline": "比白川鄉更靜謐原汁原味的深山茅草合掌村與五箇山和紙體驗",
        "description": "與白川鄉同於 1995 年登錄為世界文化遺產的「五箇山（相倉與菅沼合掌造聚落）」，因地處深山而少了商業喧囂，完整保留著最純粹樸實的日本原風景。\n\n二十餘棟百年茅草合掌民家錯落於群山梯田之間，旅人可親手抄製堅韌的傳統「五箇山和紙」、品嚐結實豆香的五箇山豆腐，並登上展望台將整座世外桃源收入眼底。",
        "highlights": ["漫步寧靜無商業化的世界遺產相倉與菅沼合掌聚落", "體驗千年傳統「五箇山和紙」手工抄紙工藝", "品嚐炭火岩魚鹽燒與用繩子綁著提的五箇山堅豆腐"],
        "access": "JR「新高岡站」搭世界遺產巴士約 65 分鐘至「相倉口」", "bestSeason": "1–2 月夢幻積雪、5 月插秧水鏡、10–11 月秋楓", "hours": "聚落 08:30–17:00",
        "wikiTitle": "Gokayama", "commonsQuery": "Gokayama Ainokura Toyama"
    },
    {
        "id": "kurobe-gorge-railway", "prefCode": "16", "municipalityCode": "16207", "municipalityName": "黑部市",
        "name": "黑部峽谷小火車與宇奈月溫泉", "nameJa": "黒部峡谷トロッコ電車・宇奈月温泉", "category": "自然風景",
        "tagline": "搭乘無窗橘紅小火車深入日本最深 V 字斷崖秘境峽谷",
        "description": "從透明度極高的「宇奈月溫泉」出發，搭上可愛的橘紅色開放式無窗「黑部峽谷鐵道小火車」，沿著全長 20.1 公里、穿越 41 座隧道與 21 座鐵橋的險峻崖壁鐵道深入日本最深 V 字峽谷！\n\n鮮紅的新山彥橋跨越翡翠綠黑部川是必拍經典，清風拂面伴隨峽谷轟鳴水聲，秋季漫山金黃火紅更是北陸第一賞楓盛事。",
        "highlights": ["搭乘開放式無窗小火車零距離沉浸最深 V 字峽谷", "拍攝鮮紅「新山彥橋」與小火車同框經典畫面", "回程於美肌名湯「宇奈月溫泉」泡湯放鬆"],
        "access": "北陸新幹線「黑部宇奈月溫泉站」轉富山地方鐵道至「宇奈月溫泉站」", "bestSeason": "5–6 月殘雪新綠、10 月下旬–11 月中紅葉最壯觀", "hours": "約 4 月下旬–11 月底運行（冬季停駛）",
        "wikiTitle": "Kurobe Gorge Railway", "commonsQuery": "Kurobe Gorge Railway Unazuki Toyama"
    },

    # === 17 石川 (+3 -> 4) ===
    {
        "id": "wajima-shiroyone-senmaida", "prefCode": "17", "municipalityCode": "17204", "municipalityName": "輪島市",
        "name": "能登半島・白米千枚田", "nameJa": "白米千枚田", "category": "自然風景",
        "tagline": "層層疊疊直落日本海的 1,004 塊海濱梯田與秋冬星光點燈",
        "description": "位於能登半島海岸陡坡上的「白米千枚田」，由 1,004 塊如幾何拼圖般細小的水稻梯田從山腰一路延伸至湛藍日本海，被認定為世界農業遺產「能登里山里海」的象徵。\n\n春末灌水夕陽倒映波光、初夏一片翠綠、秋收化作金黃稻浪；每年 10 月中旬至 3 月中旬更會點亮超過兩萬盞太陽能 LED「畔之光（あぜのきらめき）」，在夜海畔綻放粉紅與金色奇幻星河。",
        "highlights": ["欣賞 1,004 塊緊貼日本海懸崖的世界農業遺產梯田", "秋冬限定兩萬盞太陽能 LED「畔之光」夢幻夜景", "探訪傳統工藝「輪島塗」漆器與能登里海風光"],
        "access": "金澤搭北鐵奧能登巴士或自駕沿能登里山海道前往", "bestSeason": "5 月灌水夕陽、8–9 月金黃稻浪、10–3 月夜間點燈", "hours": "全天開放",
        "wikiTitle": "Shiroyone Senmaida", "commonsQuery": "Shiroyone Senmaida Wajima Ishikawa"
    },
    {
        "id": "kaga-onsen-yamashiro", "prefCode": "17", "municipalityCode": "17206", "municipalityName": "加賀市",
        "name": "加賀溫泉鄉・山代與山中溫泉鶴仙溪", "nameJa": "加賀温泉郷（山代・山中温泉）", "category": "溫泉療癒",
        "tagline": "1,300 年名湯古總湯彩繪玻璃浴場與翠綠鶴仙溪川床甜品",
        "description": "北陸新幹線直達的加賀溫泉鄉匯聚山代、山中、片山津與粟津四大古老名泉。山代溫泉中心以傳統紅格牆與彩色玻璃復原明治風華的「古總湯」洋溢懷舊湯治美學。\n\n鄰近的山中溫泉則坐擁清幽的「鶴仙溪」，造型前衛的「綾取橋」與古樸檜木「蟋蟀橋」橫跨碧綠溪谷，春夏可在溪畔「川床」榻榻米上品嚐道場六三郎監製的抹茶蕨餅！",
        "highlights": ["在彩繪玻璃環繞的明治復古「山代溫泉古總湯」泡湯", "漫步鶴仙溪「蟋蟀橋」並享受清涼溪畔川床下午茶", "欣賞九谷燒彩繪陶瓷與山中漆器百年工藝"],
        "access": "JR 北陸新幹線「加賀溫泉站」搭周遊巴士約 15–30 分鐘", "bestSeason": "4–11 月鶴仙溪川床、11 月紅葉與冬季加賀蟹", "hours": "古總湯 06:00–22:00",
        "wikiTitle": "Kaga, Ishikawa", "commonsQuery": "Yamashiro Onsen Kakusenkei Kaga Ishikawa"
    },
    {
        "id": "wakura-onsen-notojima", "prefCode": "17", "municipalityCode": "17202", "municipalityName": "七尾市",
        "name": "和倉溫泉與能登島海灣", "nameJa": "和倉温泉・能登島大橋", "category": "溫泉療癒",
        "tagline": "面臨平靜七尾灣的千年海濱鹽泉名湯與跨海大橋海豚海景",
        "description": "開湯長達 1,200 年的和倉溫泉是北陸極少數湧出於海濱的高溫鹽化物名湯，富含豐富礦物質、保溫效果極佳。面朝風平浪靜的七尾灣，一邊泡著海景露天浴池一邊欣賞能登島大橋與海面日出，愜意無比。\n\n跨越長達 1,050 公尺的「能登島大橋」登島後，更有機會邂逅長期定居於七尾灣的野生瓶鼻海豚家族！",
        "highlights": ["享受面向七尾灣的千年海濱名湯與免費海景「妻戀舟足湯」", "跨越 1 公里「能登島大橋」造訪能登島水族館與賞野生海豚", "品嚐甜點大師辻口博啟美術館海景手作蛋糕"],
        "access": "JR 特急「能登篝火號」直達「和倉溫泉站」搭巴士約 5 分鐘", "bestSeason": "全年皆宜（秋冬能登牡蠣與溫泉最迷人）", "hours": "和倉溫泉總湯 07:00–21:00",
        "wikiTitle": "Wakura Onsen", "commonsQuery": "Wakura Onsen Notojima Bridge Ishikawa"
    },

    # === 18 福井 (+3 -> 4) ===
    {
        "id": "fukui-dinosaur-museum", "prefCode": "18", "municipalityCode": "18206", "municipalityName": "勝山市",
        "name": "福井縣立恐龍博物館", "nameJa": "福井県立恐竜博物館", "category": "主題樂園",
        "tagline": "世界三大恐龍博物館之一，黑川紀章銀蛋巨穹與 50 具完整骨架",
        "description": "福井縣是全日本出土最多恐龍化石的「恐龍王國」！由建築大師黑川紀章設計的巨型銀色橢圓穹頂建築內，展示了超過 50 具震撼人心的全身恐龍骨架（其中包含多具珍貴真化石），以及栩栩如生會動會吼的暴龍機械模型。\n\n2023 年全新擴建的「新館」更加入三面巨型恐龍劇院與真實化石挖掘體驗，讓大人與小孩都能沉浸史前巨獸世界！",
        "highlights": ["世界三大恐龍博物館之一，近距離震撼觀賞 50 具骨架", "超人氣機械暴龍與三面環繞史前恐龍劇院", "可預約前往野外化石挖掘現場體驗真實敲石找化石"],
        "access": "越前鐵道「勝山站」轉乘社區巴士約 15 分鐘", "bestSeason": "全年皆宜（需提前於官網預約門票）", "hours": "09:00–17:00（第 2、4 週三公休）",
        "wikiTitle": "Fukui Prefectural Dinosaur Museum", "commonsQuery": "Fukui Prefectural Dinosaur Museum"
    },
    {
        "id": "eiheiji-temple", "prefCode": "18", "municipalityCode": "18322", "municipalityName": "永平寺町",
        "name": "大本山永平寺", "nameJa": "大本山永平寺", "category": "歷史文化",
        "tagline": "道元禪師開創的 780 年曹洞宗禪修總本山與 230 幅花鳥天井畫",
        "description": "隱身於福井深山樹齡七百年老杉林間的「永平寺」，由道元禪師於 1244 年創建，是日本曹洞宗兩大本山之一，至今仍有百餘位雲水僧在此進行嚴謹的日常禪修。\n\n以長廊串聯山坡七座木造殿堂的「七堂伽藍」肅穆非凡，其中「傘松閣」天花板上由昭和畫壇名家繪製的 230 幅彩色花鳥繪天井畫令人嘆為觀止，不妨細細尋找藏在其中的五幅祥瑞動物畫！",
        "highlights": ["赤腳走過一塵不染的迴廊感受 780 年正統禪宗道場", "在傘松閣 230 幅彩繪天井畫中尋找隱藏錦鯉與獅子", "參道品嚐百年老店濃厚胡麻豆腐與越前蘿蔔泥蕎麥麵"],
        "access": "JR 北陸新幹線「福井站」搭特急巴士「永平寺 Liner」約 30 分鐘", "bestSeason": "四季皆靜謐（秋楓與冬季深雪古剎最震撼）", "hours": "08:30–16:30",
        "wikiTitle": "Eihei-ji", "commonsQuery": "Eiheiji Temple Fukui Japan"
    },
    {
        "id": "tsuruga-kehi-jingu", "prefCode": "18", "municipalityCode": "18202", "municipalityName": "敦賀市",
        "name": "氣比神宮・日本三大木造鳥居與紅磚倉庫", "nameJa": "氣比神宮・敦賀赤レンガ倉庫", "category": "歷史文化",
        "tagline": "北陸新幹線敦賀門戶、朱紅國寶級大鳥居與百年海港鐵道風華",
        "description": "自古身為日本海重要良港的敦賀市，擁有高達 11 公尺、與嚴島神社及春日大社並列「日本三大木造鳥居」的氣比神宮大鳥居，鮮紅木構歷經四百年仍巍然矗立，被譽為北陸道總鎮守。\n\n漫步港畔的明治「敦賀紅磚倉庫」可欣賞精細重現昔日歐亞國際聯絡列車時代的巨型鐵道模型，並大啖日本海最大規模海鮮市場「日本海魚街」的肥美越前蟹與海鮮丼！",
        "highlights": ["仰望日本三大木造鳥居之一、高達 11 公尺的氣比大鳥居", "造訪明治百年「敦賀紅磚倉庫」與氣比松原白砂青松", "北陸新幹線直達「敦賀站」，必逛超澎湃「日本海魚街」"],
        "access": "JR 北陸新幹線「敦賀站」搭周遊巴士約 5–10 分鐘", "bestSeason": "11 月–3 月越前蟹盛產季、全年皆宜", "hours": "氣比神宮 06:00–17:00；紅磚倉庫 09:30–17:30",
        "wikiTitle": "Kehi Shrine", "commonsQuery": "Kehi Shrine Tsuruga Fukui"
    },

    # === 19 山梨 (+2 -> 4) ===
    {
        "id": "kofu-shosenkyo", "prefCode": "19", "municipalityCode": "19201", "municipalityName": "甲府市",
        "name": "昇仙峽與武田神社", "nameJa": "昇仙峡・武田神社", "category": "自然風景",
        "tagline": "日本第一溪谷美花崗岩奇峰、30 公尺仙娥瀑布與戰國武田信玄故居",
        "description": "位於甲府市北部的「御岳昇仙峽」被盛讚為「日本第一溪谷美」，經荒川急流長年雕琢出奇特的白色花崗岩峭壁「覺圓峰」與壯觀石門，步行盡頭即可仰望落差 30 公尺、水霧彩虹飛舞的「仙娥瀑布」。\n\n回到甲府市區則可參拜戰國名將武田信玄居館遺址改建的「武田神社」，並品嚐山梨名物熱騰騰南瓜味噌寬麵「餺飥（ほうとう）」與頂級甲州葡萄酒。",
        "highlights": ["沿溪谷步道仰望壯麗花崗岩「覺圓峰」與仙娥瀑布", "搭昇仙峽纜車登頂遠眺富士山與南阿爾卑斯群峰", "參拜武田信玄靈社並品嚐山梨名物餺飥麵與勝沼葡萄酒"],
        "access": "JR 中央本線「甲府站」南口搭山梨交通巴士約 45–60 分鐘", "bestSeason": "10 月底–11 月下旬楓紅峽谷最壯觀", "hours": "溪谷全天開放；纜車 09:00–17:30",
        "wikiTitle": "Shōsenkyō", "commonsQuery": "Shosenkyo Gorge Kofu Yamanashi"
    },
    {
        "id": "oshino-hakkai", "prefCode": "19", "municipalityCode": "19424", "municipalityName": "忍野村",
        "name": "忍野八海", "nameJa": "忍野八海", "category": "自然風景",
        "tagline": "富士山雪水歷經數十年伏流湧出的八座湛藍水晶湧泉聚落",
        "description": "列為富士山世界文化遺產構成資產的「忍野八海」，是富士山融雪經火山熔岩層數十年過濾後湧出地表的八座純淨湧泉池，名列日本名水百選。\n\n清澈見底的深藍色池水中悠游著肥美鱒魚，茅草水車小屋與正後方雄偉無遮蔽的富士山同框，散發濃厚古典日本鄉村風情；別忘了品嚐名水現烤的艾草草餅與清爽山泉豆腐！",
        "highlights": ["俯瞰透明見底、水深達 8 公尺的鈷藍湧池與游魚", "茅草屋、水車小屋與巨幅富士山同框經典構圖", "現飲甘甜富士山伏流名水並品嚐現烤艾草草餅"],
        "access": "富士急行「富士山站」或「河口湖站」搭富士急巴士約 25 分鐘", "bestSeason": "春季櫻花映富士山、秋冬季晴朗清晰度最高", "hours": "聚落全天開放（中池與資料館約 09:00–17:00）",
        "wikiTitle": "Oshino Hakkai", "commonsQuery": "Oshino Hakkai Mount Fuji Yamanashi"
    },

    # === 20 長野 (+3 -> 5) ===
    {
        "id": "nagano-zenkoji", "prefCode": "20", "municipalityCode": "20201", "municipalityName": "長野市",
        "name": "國寶善光寺", "nameJa": "善光寺", "category": "歷史文化",
        "tagline": "「一生必參拜一次」的 1,400 年無宗派古剎與全黑戒壇巡禮",
        "description": "日本古諺云「即使被牛牽著也要去參拜一次善光寺」。創建於 1,400 年前的善光寺不分宗派接納所有信眾，宏偉的檜木皮屋頂國寶本堂是東日本最大級木造建築。\n\n最獨特的體驗莫過於走進本堂地板下伸手不見五指的漆黑通道「戒壇巡禮」，沿牆摸索觸碰象徵通往極樂淨土的「極樂之鎖」；表參道仲見世通滿溢現蒸熱呼呼信州「おやき」烤菜包與味噌霜淇淋香氣。",
        "highlights": ["體驗全黑通道摸索「極樂之鎖」的神秘戒壇巡禮", "參與莊嚴神聖的清晨早課「お朝事」與高僧祈福", "漫步石板表參道品嚐信州蕎麥麵、烤菜包與七味粉"],
        "access": "JR 北陸新幹線「長野站」步行約 25 分鐘或搭巴士 10 分鐘", "bestSeason": "全年皆宜（春季櫻花、2 月長野燈明祭最美）", "hours": "境內全天；本堂約 06:00–16:30（依日出調整）",
        "wikiTitle": "Zenkō-ji", "commonsQuery": "Zenkoji Temple Nagano Japan"
    },
    {
        "id": "jigokudani-snow-monkeys", "prefCode": "20", "municipalityCode": "20561", "municipalityName": "山之內町",
        "name": "地獄谷野猿公苑（雪猴泡溫泉）", "nameJa": "地獄谷野猿公苑", "category": "自然風景",
        "tagline": "舉世聞名！野生日本獼猴在飄雪露天溫泉中閉眼享受的奇蹟畫面",
        "description": "位於長野縣志賀高原山谷深處的「地獄谷野猿公苑」，是全球唯一能近距離觀察野生日本獼猴主動跳進露天溫泉泡湯的奇蹟景點！\n\n每年嚴冬大雪紛飛時，紅通通臉頰的「Snow Monkeys」成群結隊泡在蒸氣裊裊的暖湯中瞇眼打盹、互相理毛，畫面療癒又逗趣；回程更推薦下榻鄰近保留千年九大外湯巡禮的古樸「澀溫泉」！",
        "highlights": ["冬季零距離拍攝野生雪猴在雪中泡溫泉的經典名場面", "徒步 30 分鐘清幽杉林步道體驗北信濃銀白雪境", "順遊鄰近古色古香、充滿復古木造旅館的「澀溫泉」"],
        "access": "長野電鐵「湯田中站」轉乘長電巴士至「雪猴公園」再步行約 30 分鐘", "bestSeason": "12 月下旬–3 月上旬積雪最深泡湯率最高", "hours": "08:30–17:00（11–3 月 09:00–16:00）",
        "wikiTitle": "Jigokudani Monkey Park", "commonsQuery": "Jigokudani snow monkey Nagano"
    },
    {
        "id": "hakuba-alps", "prefCode": "20", "municipalityCode": "20485", "municipalityName": "白馬村",
        "name": "白馬岩岳山岳露台與八方池", "nameJa": "白馬岩岳マウンテンリゾート・八方池", "category": "自然風景",
        "tagline": "3,000 公尺級北阿爾卑斯雪峰全景咖啡露台與日本頂級粉雪聖地",
        "description": "曾舉辦 1998 年長野冬季奧運的白馬村，是日本首屈一指的高山四季度假天堂。搭纜車直上「白馬岩岳 MOUNTAIN HARBOR」懸空木造露台，手捧現沖咖啡正對海拔近 3,000 公尺的雄偉白馬三山，秋季更能一次看到山頂白雪、山腰楓紅、山腳翠綠的「三段紅葉」奇景！\n\n夏季搭纜車健行至海拔 2,060 公尺的「八方池」，澄澈水面如鏡倒映白馬連峰；冬季則吸引全球滑雪客朝聖頂級粉雪。",
        "highlights": ["打卡懸空露台「HAKUBA MOUNTAIN HARBOR」與高空巨人鞦韆", "秋季罕見白雪＋紅葉＋綠林「三段紅葉」與八方池倒影", "冬季暢滑奧運級粉雪勝地 Hakuba Valley"],
        "access": "JR「白馬站」搭接駁巴士約 10–15 分鐘", "bestSeason": "7–10 月高山避暑與三段紅葉、12–3 月粉雪滑雪", "hours": "纜車約 08:30–16:30",
        "wikiTitle": "Hakuba, Nagano", "commonsQuery": "Hakuba Happo Pond Nagano Alps"
    },

    # === 21 岐阜 (+3 -> 5) ===
    {
        "id": "gero-onsen", "prefCode": "21", "municipalityCode": "21220", "municipalityName": "下呂市",
        "name": "日本三名泉・下呂溫泉", "nameJa": "下呂温泉", "category": "溫泉療癒",
        "tagline": "逾千年歷史滑潤「美人湯」、飛驒川開放露天湯與合掌村博物館",
        "description": "與草津、有馬齊名「日本三名泉」的下呂溫泉，無色透明的鹼性單純泉滑嫩如絲綢美容液，泡完肌膚細緻光滑，因而擁有「美人湯」美譽。\n\n飛驒川畔處處設有免費足湯與可愛青蛙石雕，漫步溫泉街品嚐溫泉蛋冰淇淋、飛驒牛壽司與溫潤布丁，還可造訪移築十棟合掌屋的「下呂溫泉合掌村」感受飛驒山鄉文化。",
        "highlights": ["體驗日本三名泉之滑潤「美人湯」與免費街角足湯巡禮", "漫步湯之島溫泉街品嚐人氣溫泉蛋冰淇淋與飛驒牛串", "造訪「下呂溫泉合掌村」欣賞合掌屋與陶藝體驗"],
        "access": "JR 特急「飛驒號（Hida）」自名古屋約 95 分鐘直達「下呂站」", "bestSeason": "全年皆宜（冬季限定週六夜空「下呂溫泉花火物語」）", "hours": "溫泉街全天；合掌村 08:30–17:00",
        "wikiTitle": "Gero Onsen", "commonsQuery": "Gero Onsen Gifu river"
    },
    {
        "id": "gifu-castle-nagara", "prefCode": "21", "municipalityCode": "21201", "municipalityName": "岐阜市",
        "name": "岐阜城（金華山）與長良川鵜飼", "nameJa": "岐阜城・長良川鵜飼", "category": "歷史文化",
        "tagline": "織田信長「天下布武」山頂霸業居城與 1,300 年火把鸕鶿捕魚",
        "description": "巍峨聳立於海拔 329 公尺金華山頂的「岐阜城」，正是戰國霸主織田信長改名岐阜並高舉「天下布武」大旗的歷史名城！搭金華山纜車輕鬆登頂，從天守閣俯瞰腳下蜿蜒如銀龍的長良川與無垠濃尾平原，氣勢磅礴。\n\n每年 5 月至 10 月夜晚，更能搭乘木造屋形船近距離觀賞傳承 1,300 年、在篝火映照下由鸕鶿師指揮鸕鶿捕魚的「長良川鵜飼」。",
        "highlights": ["登織田信長山頂居城 360 度俯瞰濃尾平原與絕美夜景", "夏秋夜晚搭屋形船欣賞千年篝火奇景「長良川鵜飼」", "漫步江戶風情川原町老街品嚐香魚菓子與和傘工藝"],
        "access": "JR「岐阜站」搭岐阜巴士約 15 分鐘至「岐阜公園歷史博物館前」", "bestSeason": "5–10 月長良川鵜飼、夏季限定岐阜城夜間全景開放", "hours": "岐阜城 09:30–17:30（季節延長）",
        "wikiTitle": "Gifu Castle", "commonsQuery": "Gifu Castle Mount Kinka Japan"
    },
    {
        "id": "gujo-hachiman", "prefCode": "21", "municipalityCode": "21219", "municipalityName": "郡上市",
        "name": "郡上八幡城與清流水之城下町", "nameJa": "郡上八幡城・城下町", "category": "歷史文化",
        "tagline": "雲海天空之城、日本名水百選清流老街與食物模型發源地",
        "description": "被清澈吉田川與小駄良川環繞的「郡上八幡」素有「水之城下町」美譽，大街小巷隨處可見潺潺清澈水渠與鯉魚悠游的「伊賀瓦小徑」，以及名水百選第一號的「宗祇水」。\n\n山頂白牆木造的「郡上八幡城」在深秋楓紅與清晨雲海包圍下美如仙境；這裡同時是全日本餐廳「食物模型」的發源地，可以親手體驗用蠟製作逼真天婦羅與生菜！",
        "highlights": ["漫步日本名水百選清流古街與「宗祇水」", "登日本最古老木造再建城「郡上八幡城」賞秋楓雲海", "超有趣！在食物模型發源地親手 DIY 逼真天婦羅模型"],
        "access": "長良川鐵道「郡上八幡站」或名古屋／岐阜搭高速巴士直達", "bestSeason": "7–9 月盛大「郡上舞」通宵盆舞、11 月城山紅葉", "hours": "郡上八幡城 09:00–17:00（冬季至 16:30）",
        "wikiTitle": "Gujō Hachiman Castle", "commonsQuery": "Gujo Hachiman Castle Gifu"
    },

    # === 22 靜岡 (+4 -> 6) ===
    {
        "id": "fujinomiya-shiraito-falls", "prefCode": "22", "municipalityCode": "22207", "municipalityName": "富士宮市",
        "name": "白絲瀑布與富士山本宮淺間大社", "nameJa": "白糸の滝・富士山本宮浅間大社", "category": "自然風景",
        "tagline": "數百道如絹絲垂落的富士山湧水飛瀑與全國淺間神社總本宮",
        "description": "列為富士山世界文化遺產重要構成的「白絲瀑布」，高 20 公尺、寬達 150 公尺的彎月形絕壁間，數百條源自富士山融雪的清冽伏流水如細膩白絹垂落，水霧繚繞間常現夢幻彩虹。\n\n回到富士宮市區則可參拜日本逾千座淺間神社總本宮「富士山本宮淺間大社」，參觀朱紅樓門、透明湧玉池與現代設計「靜岡縣富士山世界遺產中心」，再大啖名物富士宮炒麵！",
        "highlights": ["寬 150 公尺、數百道富士山湧水白絲垂落的國家名勝", "參拜全國淺間神社總本宮與湧玉池清澈富士山泉", "打卡坂茂設計的倒立富士山建築「富士山世界遺產中心」"],
        "access": "JR「富士宮站」搭富士急巴士約 30 分鐘至白絲瀑布", "bestSeason": "四季皆美（初夏新綠彩虹、11 月紅葉與晴冬見富士山）", "hours": "白絲瀑布全天開放",
        "wikiTitle": "Shiraito Falls (Shizuoka)", "commonsQuery": "Shiraito Falls Fujinomiya Shizuoka"
    },
    {
        "id": "ito-mount-omuro", "prefCode": "22", "municipalityCode": "22208", "municipalityName": "伊東市",
        "name": "大室山抹茶火山與城崎海岸吊橋", "nameJa": "大室山・城ヶ崎海岸", "category": "自然風景",
        "tagline": "宛如巨大抹茶布丁的完美對稱火山口與驚險懸崖海上門脇吊橋",
        "description": "伊豆半島最具人氣的天然地標「大室山」是一座高達 580 公尺、形似倒扣抹茶碗的休火山，也是動畫《你的名字》隕石坑場景的視覺靈感來源之一。搭乘雙人登山吊椅 6 分鐘直達山頂，繞行一公里火山口步道可 360 度飽覽富士山、伊豆大島與相模灣！\n\n鄰近的「城崎海岸」由大室山遠古熔岩冷卻形成鋸齒懸崖，跨越 48 公尺長、23 公尺高的「門脇吊橋」俯瞰浪濤拍岸刺激無比。",
        "highlights": ["搭空中吊椅登巨大「抹茶布丁」大室山環繞火山口", "挑戰驚險壯闊的城崎海岸「門脇吊橋」與燈塔", "順遊可愛「伊豆仙人掌動物園」看冬天水豚泡柚子湯"],
        "access": "伊豆急行「伊東站」或「伊豆高原站」搭東海巴士約 20–40 分鐘", "bestSeason": "春夏翠綠如抹茶布丁、冬季水豚泡湯與晴天見富士山", "hours": "大室山吊椅 09:00–17:00（冬季至 16:00）",
        "wikiTitle": "Mount Ōmuro (Shizuoka)", "commonsQuery": "Mount Omuro Ito Shizuoka"
    },
    {
        "id": "shimoda-perry-road", "prefCode": "22", "municipalityCode": "22219", "municipalityName": "下田市",
        "name": "下田佩里之路・白濱海灘與龍宮窟", "nameJa": "下田ペリーロード・龍宮窟", "category": "海島秘境",
        "tagline": "黑船開港垂柳石板老街、透明南伊豆白沙灘與天然愛心海蝕天窗",
        "description": "伊豆半島南端的下田是 1854 年美國培里黑船來航的歷史開港小城。沿平滑川鋪設的「佩里之路」兩側垂柳搖曳，保留著大量伊豆石造與海鼠壁古建築，散發優雅懷舊氣息。\n\n往海岸延伸更是驚豔：擁有關東第一透明度的純白「白濱海灘」，以及經海浪千年鑿穿洞頂、從上方俯瞰呈現完美「愛心形狀」的奇幻秘境「龍宮窟」！",
        "highlights": ["從上方步道俯瞰天然海蝕洞「龍宮窟」愛心天窗奇景", "漫步黑船開港古街「佩里之路」與搭黑船遊下田港", "暢遊透明碧海「白濱海灘」與大啖下田金目鯛料理"],
        "access": "伊豆急行終點「伊豆急下田站」步行或搭東海巴士約 15 分鐘", "bestSeason": "6 月下田公園三百萬朵繡球花、7–9 月戲水季", "hours": "龍宮窟與佩里之路全天開放",
        "wikiTitle": "Shimoda, Shizuoka", "commonsQuery": "Ryugu Sea Cave Shimoda Shizuoka"
    },
    {
        "id": "hamamatsu-lake-hamana", "prefCode": "22", "municipalityCode": "22133", "municipalityName": "濱松市西區",
        "name": "濱名湖館山寺溫泉與濱松花卉公園", "nameJa": "浜名湖・舘山寺温泉", "category": "溫泉療癒",
        "tagline": "日本唯一跨湖空中纜車、四季百萬花卉庭園與元祖濱名湖炭烤鰻魚",
        "description": "汽水湖「濱名湖」因海湖交會而生態豐富，也是日本養殖鰻魚的發源聖地！來到湖畔「館山寺溫泉」，必搭日本唯一橫跨湖面的「館山寺空中纜車」飛越碧波登大草山展望台，順遊音樂盒博物館。\n\n鄰近的「濱松花卉公園」春季櫻花與百萬株鬱金香齊放宛如莫內花園；品嚐外酥內嫩的關西風現烤濱名湖鰻魚飯更是至高享受。",
        "highlights": ["搭乘日本唯一橫跨湖面的「館山寺空中纜車」", "春季造訪「濱松花卉公園」賞櫻花、鬱金香與紫藤", "必吃名聞全國的濱名湖元祖現烤鰻魚飯與濱松煎餃"],
        "access": "JR 東海道新幹線「濱松站」北口搭遠鐵巴士約 45 分鐘", "bestSeason": "3–5 月百花綻放季、秋季晴朗湖景", "hours": "纜車 09:00–17:00",
        "wikiTitle": "Lake Hamana", "commonsQuery": "Lake Hamana Kanzanji Hamamatsu"
    },

    # === 23 愛知 (+3 -> 5) ===
    {
        "id": "nagoya-atsuta-jingu", "prefCode": "23", "municipalityCode": "23109", "municipalityName": "名古屋市熱田區",
        "name": "熱田神宮與蓬萊軒鰻魚飯", "nameJa": "熱田神宮", "category": "歷史文化",
        "tagline": "供奉日本三神器「草薙神劍」的 1,900 年古社與千年大楠森林",
        "description": "擁有 1,900 年歷史的熱田神宮是地位僅次於伊勢神宮的崇高古社，因供奉日本皇室三大神器之一的「草薙神劍」而享有盛名。步入占地 19 萬平方公尺的蒼鬱森林，樹齡超過千年的巨木「大楠」與織田信長桶狹間之戰大勝後還願修築的「信長塀」令人流連。\n\n參拜完別忘了直奔神宮旁的百年元祖名店「あつた蓬萊軒」，品嚐正宗名古屋「鰻魚飯三吃（ひつまぶし）」！",
        "highlights": ["參拜供奉草薙神劍的 1,900 年神聖森林古社", "探訪織田信長戰勝還願修築的歷史「信長塀」與劍之寶庫", "朝聖創始名店「蓬萊軒」正宗鰻魚飯三吃與宮棊子麵"],
        "access": "名鐵「神宮前站」步行 3 分鐘或地下鐵「熱田神宮傳馬町站」步行 7 分鐘", "bestSeason": "全年皆宜", "hours": "境內 24 小時開放；寶物館 09:00–16:30",
        "wikiTitle": "Atsuta Shrine", "commonsQuery": "Atsuta Shrine Nagoya Aichi"
    },
    {
        "id": "aichi-ghibli-park", "prefCode": "23", "municipalityCode": "23238", "municipalityName": "長久手市",
        "name": "吉卜力公園（Ghibli Park）", "nameJa": "ジブリパーク", "category": "主題樂園",
        "tagline": "走進《神隱少女》《霍爾的移動城堡》與《龍貓》真實森林世界",
        "description": "座落於愛・地球博紀念公園廣闊森林中的「吉卜力公園」，將宮崎駿與高畑勳筆下的經典動畫世界真實帶入大自然！全園包含吉卜力大倉庫、青春之丘、咚咚吭森林、魔法故鄉與最新開幕的「魔女之谷」五大主題區。\n\n在這裡既能和《神隱少女》無臉男並肩搭海上電車、走進真實比例的 20 公尺「霍爾的移動城堡」與魔女宅急便麵包店，還能探訪《龍貓》草壁家，沉浸度滿分！",
        "highlights": ["五大主題區全制霸：大倉庫、魔女之谷霍爾城堡、龍貓森林", "與無臉男搭電車、進入《心之谷》地球屋與魔女麵包店", "無大型遊樂設施喧囂，與大片森林公園完美融合"],
        "access": "名古屋地下鐵「藤之丘站」轉乘磁浮林間線 Linimo 至「愛・地球博紀念公園站」", "bestSeason": "全年皆宜（採完全預約購票制）", "hours": "10:00–17:00（週末假日 09:00 開園，週二休）",
        "wikiTitle": "Ghibli Park", "commonsQuery": "Ghibli Park Aichi Nagakute"
    },
    {
        "id": "tokoname-maneki-neko", "prefCode": "23", "municipalityCode": "23216", "municipalityName": "常滑市",
        "name": "常滑陶瓷散步道與巨型招財貓「とこにゃん」", "nameJa": "常滑やきもの散歩道", "category": "歷史文化",
        "tagline": "距中部國際機場僅兩站！千年日本六古窯紅磚煙囪迷宮與巨貓牆",
        "description": "距離名古屋中部國際機場搭名鐵僅 5 分鐘的常滑市，是擁有千年歷史的日本六古窯之一「常滑燒」發源地，也是全日本招財貓產量第一的貓咪小鎮！\n\n沿著高高低低的「陶瓷散步道」探索，紅磚窯煙囪、鑲滿酒甕與陶管的「土管坂」極具特色；從牆頭探出寬達 6.3 公尺的巨型守護招財貓「とこにゃん」更是旅人進出名古屋必拍的超萌地標。",
        "highlights": ["與寬 6.3 公尺的巨型探頭守護貓「とこにゃん」合照", "穿梭鑲嵌陶甕陶管的百年「土管坂」與職人咖啡館", "距中部機場僅 5 分鐘，超適合排入返國前最後一站"],
        "access": "名鐵常滑線「常滑站」步行約 5–10 分鐘", "bestSeason": "全年皆宜", "hours": "散步道全天開放；店舖多為 10:00–17:00",
        "wikiTitle": "Tokoname, Aichi", "commonsQuery": "Tokoname pottery footpath cat Aichi"
    },

    # === 24 三重 (+3 -> 4) ===
    {
        "id": "toba-aquarium-mikimoto", "prefCode": "24", "municipalityCode": "24211", "municipalityName": "鳥羽市",
        "name": "鳥羽水族館與御木本真珠島", "nameJa": "鳥羽水族館・ミキモト真珠島", "category": "主題樂園",
        "tagline": "飼養生物種類日本第一的水族館（獨有美人魚儒艮！）與海女潛水",
        "description": "鳥羽水族館擁有全日本第一、高達 1,200 種的豐富海洋生物展示，也是全亞洲極少數飼養被視為「美人魚原型」的珍稀「儒艮（ジュゴン）」以及超人氣海獺的明星水族館！\n\n步行 5 分鐘即可登陸世界首次成功養殖珍珠的「御木本真珠島」，欣賞身穿純白傳統磯著的海女現場示範無裝備徒手潛海採貝，並一覽璀璨珍珠皇冠工藝。",
        "highlights": ["探訪日本唯一鎮館之寶「儒艮」與超人氣海獺餵食秀", "御木本真珠島現場欣賞傳統海女徒手潛海表演", "伊勢灣海景餐廳品嚐肥美伊勢龍蝦與現烤檜扇貝"],
        "access": "JR／近鐵「鳥羽站」步行約 5–10 分鐘", "bestSeason": "全年皆宜", "hours": "09:30–17:00（夏季延長）",
        "wikiTitle": "Toba Aquarium", "commonsQuery": "Toba Aquarium Mikimoto Pearl Island Mie"
    },
    {
        "id": "shima-yokoyama-ago-bay", "prefCode": "24", "municipalityCode": "24215", "municipalityName": "志摩市",
        "name": "橫山展望台與英虞灣絕景", "nameJa": "横山展望台・英虞湾", "category": "自然風景",
        "tagline": "米其林一星！60 座翠綠小島與珍珠養殖筏交織的夢幻里亞斯海灣",
        "description": "榮獲米其林綠色指南星級評價的「橫山展望台」，坐擁俯瞰伊勢志摩國立公園「英虞灣」的最佳視角。站在寬闊的木造天空露台「橫山天空咖啡露台」，眼前盡是曲折蜿蜒的里亞斯海岸線、60 座星羅棋布的翡翠小島與閃耀波光的珍珠養殖筏。\n\n下山還可搭乘西班牙大帆船造型的「賢島 Espagna 遊船」巡航英虞灣，感受南歐般的悠閒海島假期。",
        "highlights": ["在時尚木造「天空咖啡露台」邊喝咖啡邊賞英虞灣千島", "搭乘西班牙大帆船遊船近距離穿梭珍珠養殖海灣", "順遊地中海純白度假村「志摩地中海村」拍照打卡"],
        "access": "近鐵志摩線「鵜方站」搭計程車約 10 分鐘", "bestSeason": "四季皆美（晴朗上午海色最湛藍、黃昏夕陽絕美）", "hours": "展望台全天；咖啡露台 09:00–16:30",
        "wikiTitle": "Ago Bay", "commonsQuery": "Ago Bay Yokoyama Observatory Mie"
    },
    {
        "id": "nabana-no-sato", "prefCode": "24", "municipalityCode": "24205", "municipalityName": "桑名市",
        "name": "名花之里（なばなの里）", "nameJa": "なばなの里", "category": "主題樂園",
        "tagline": "200 公尺金色光之隧道，日本規模最盛大的夢幻冬季彩燈與花卉庭園",
        "description": "座落於名古屋近郊桑名市的「名花之里」是日本最負盛名的花卉與燈飾主題樂園。每年 10 月下旬至隔年 5 月底舉辦的冬季彩燈節享譽國際，全長 200 公尺、由數百萬顆暖金燈泡交織而成的「光之隧道（華回廊）」走入其中彷彿置身璀璨星河。\n\n白天則可漫步巨型溫室「秋海棠花園」欣賞萬紫千紅的垂吊花海，以及春天壯觀的梅、櫻與鬱金香花田。",
        "highlights": ["漫步享譽全球的 200 公尺暖金色「光之隧道」", "每年更換主題的超大型 3D 立體光影燈海展演", "四季皆盛開的巨型溫室「秋海棠花園」與足湯"],
        "access": "名古屋名鐵巴士中心搭直達高速巴士約 35 分鐘，或近鐵「長島站」轉接駁巴士", "bestSeason": "10 月底–5 月冬季點燈、3–4 月夜櫻鬱金香", "hours": "10:00–21:00（燈季週末至 22:00）",
        "wikiTitle": "Nabana no Sato", "commonsQuery": "Nabana no Sato Mie illumination"
    },

    # === 25 滋賀 (+3 -> 4) ===
    {
        "id": "otsu-biwako-terrace", "prefCode": "25", "municipalityCode": "25201", "municipalityName": "大津市",
        "name": "琵琶湖山谷天空露台與浮御堂", "nameJa": "びわ湖テラス・満月寺浮御堂", "category": "自然風景",
        "tagline": "搭高速纜車登 1,100 公尺無邊際水鏡露台俯瞰日本第一大湖",
        "description": "距離京都車站不到一小時車程的「琵琶湖山谷（Biwako Valley）」，搭乘日本最快級 121 人座全景玻璃纜車僅 5 分鐘即可直上海拔 1,100 公尺山頂！設計俐落的「琵琶湖露台（Biwako Terrace）」以無邊際水盤與時尚沙發席框住一望無際的琵琶湖海天一色。\n\n湖畔另有名列近江八景「堅田落雁」的千年水上木造佛堂「滿月寺浮御堂」，古韻悠然。",
        "highlights": ["打卡 1,100 公尺高空無邊際水鏡「琵琶湖露台」", "體驗滑索冒險或冬季俯瞰琵琶湖的絕景滑雪場", "順遊湖上古剎「浮御堂」與世界遺產「比叡山延曆寺」"],
        "access": "JR 湖西線「志賀站」轉乘江若巴士約 10 分鐘至纜車站", "bestSeason": "5–11 月晴朗雲海與水鏡露台、1–3 月滑雪季", "hours": "纜車 09:00–17:00（季節調整）",
        "wikiTitle": "Lake Biwa", "commonsQuery": "Biwako Terrace Otsu Shiga"
    },
    {
        "id": "omihachiman-la-collina", "prefCode": "25", "municipalityCode": "25204", "municipalityName": "近江八幡市",
        "name": "近江八幡水鄉與童話草屋 La Collina", "nameJa": "八幡堀・ラ コリーナ近江八幡", "category": "美食街區",
        "tagline": "藤森照信設計的奇幻草皮童話屋年輪蛋糕聖地與時代劇古運河",
        "description": "近江八幡是昔日近江商人的發跡水鄉，石垣與白壁倉庫夾岸的「八幡堀」水鄉運河風景如畫，是眾多日本古裝時代劇的御用取景地。\n\n同市由建築大師藤森照信操刀、整座屋頂種滿翠綠青草的童話建築「La Collina 近江八幡」更是關西超人氣打卡聖地！在宛如霍比特人村落的草屋內品嚐剛出爐熱呼呼鬆軟的 Club Harie 現烤年輪蛋糕，幸福指數破表。",
        "highlights": ["朝聖建築大師藤森照信草皮童話屋「La Collina」", "必吃剛出爐入口即化的現烤 Club Harie 年輪蛋糕", "搭八幡山纜車俯瞰琵琶湖並漫步時代劇名景「八幡堀」"],
        "access": "JR 琵琶湖線「近江八幡站」搭近江鐵道巴士約 10 分鐘", "bestSeason": "春季八幡堀櫻花與草屋新綠、秋季楓紅", "hours": "La Collina 09:00–18:00；八幡堀全天",
        "wikiTitle": "Ōmihachiman", "commonsQuery": "Omihachiman Hachimanbori La Collina Shiga"
    },
    {
        "id": "takashima-shirahige-metasequoia", "prefCode": "25", "municipalityCode": "25212", "municipalityName": "高島市",
        "name": "白鬚神社湖中大鳥居與水杉林蔭大道", "nameJa": "白鬚神社・メタセコイア並木", "category": "自然風景",
        "tagline": "矗立琵琶湖碧波的「近江嚴島」水中鳥居與 2.4 公里水杉隧道",
        "description": "位於琵琶湖西岸、擁有兩千年歷史的「白鬚神社」素有「近江之嚴島」美譽。高達 12 公尺的朱紅大鳥居靜靜佇立在浩瀚的琵琶湖水之中，清晨日出與傍晚彩霞映照湖面時美得如夢似幻。\n\n同位於高島市的「牧野水杉林蔭大道」長達 2.4 公里、由 500 株筆直水杉夾道排開，初夏翠綠隧道、深秋化作金紅長廊、冬季則成純白雪林大道，四季皆像電影海報。",
        "highlights": ["於專用高台「藍海露台」安全拍攝琵琶湖水中大鳥居", "漫步或自駕穿越 2.4 公里 500 株筆直「水杉林蔭大道」", "品嚐鄰近牧野高原牧場手作義式冰淇淋與果園採果"],
        "access": "JR 湖西線「近江高島站」或「牧野站」轉乘社區巴士／租單車（自駕最便利）", "bestSeason": "11 月底–12 月初金紅水杉、四季日出湖景", "hours": "全天開放",
        "wikiTitle": "Shirahige Shrine", "commonsQuery": "Shirahige Shrine Lake Biwa Metasequoia Shiga"
    },

    # === 26 京都府 (+3 -> 10) ===
    {
        "id": "kyoto-philosophers-path", "prefCode": "26", "municipalityCode": "26103", "municipalityName": "京都市左京區",
        "name": "銀閣寺・哲學之道與南禪寺水路閣", "nameJa": "銀閣寺・哲学の道・南禅寺", "category": "歷史文化",
        "tagline": "侘寂枯山水銀沙灘、垂櫻小溪散步道與明治紅磚羅馬水道橋",
        "description": "串聯世界遺產「銀閣寺（慈照寺）」與名剎「南禪寺」的兩公里疏水小徑「哲學之道」，因哲學家西田幾多郎常在此散步沉思而得名。春天 400 株關雪櫻垂落水面化為粉紅花河，秋天紅葉鋪地，沿途滿是貓咪、手作咖啡館與工藝小店。\n\n北端銀閣寺展現極致「侘寂」美學的銀沙灘與向月台，南端南禪寺則藏有明治時期紅磚拱形羅馬水道橋「水路閣」，和洋交融極具電影感。",
        "highlights": ["欣賞銀閣寺極簡侘寂「銀沙灘」與苔蘚東山庭園", "漫步京都最浪漫的兩公里「哲學之道」櫻花與楓葉小徑", "打卡南禪寺百年紅磚拱門「水路閣」與品嚐湯豆腐"],
        "access": "京都市巴士「銀閣寺道」或地下鐵「蹴上站」步行約 10 分鐘", "bestSeason": "4 月初櫻花河道、11 月中下旬南禪寺與永觀堂楓紅", "hours": "銀閣寺 08:30–17:00；哲學之道全天",
        "wikiTitle": "Ginkaku-ji", "commonsQuery": "Ginkakuji Nanzenji Kyoto"
    },
    {
        "id": "kyoto-nijo-nishiki", "prefCode": "26", "municipalityCode": "26104", "municipalityName": "京都市中京區",
        "name": "世界遺產二條城與錦市場", "nameJa": "二条城・錦市場", "category": "歷史文化",
        "tagline": "幕府「大政奉還」歷史舞台鶯聲地板與四百年京都廚房錦市場",
        "description": "由德川家康修築、亦是江戶幕府終結「大政奉還」歷史舞台的世界遺產「元離宮二條城」，華麗的唐門與國寶二之丸御殿內收藏逾三千幅狩野派金碧襖繪，行走其間更會發出清脆鳥鳴防刺客的「鶯聲地板」。\n\n車程 10 分鐘即抵被譽為「京都廚房」的四百年拱廊「錦市場」，長約 390 公尺匯聚百餘家京漬物、現烤章魚鵪鶉蛋、豆乳甜甜圈與生麩串美食。",
        "highlights": ["踏上國寶二之丸御殿會發聲的「鶯聲地板」與唐門", "逛遍四百年「京都廚房」錦市場大啖現做京風味小食", "春季二條城夜櫻光雕秀與秋季藝文特展"],
        "access": "京都市營地下鐵東西線「二條城前站」即達；錦市場自「四條／烏丸站」步行 3 分", "bestSeason": "全年皆宜（春季二條城 50 品種櫻花接力綻放）", "hours": "二條城 08:45–16:00；錦市場約 09:30–17:30",
        "wikiTitle": "Nijō Castle", "commonsQuery": "Nijo Castle Nishiki Market Kyoto"
    },
    {
        "id": "kyoto-ine-funaya", "prefCode": "26", "municipalityCode": "26463", "municipalityName": "伊根町",
        "name": "伊根舟屋（海上威尼斯漁村）", "nameJa": "伊根の舟屋", "category": "海島秘境",
        "tagline": "230 棟直接臨水而建的江戶海上木造船庫，海之京都最美秘境",
        "description": "沿著寧靜伊根灣海岸綿延約 5 公里的「伊根舟屋」，230 棟兩層木造傳統建築一樓作為停泊漁船的船庫、二樓作為起居室，遠望宛如漂浮於碧綠海面上的海上聚落，被譽為「日本威尼斯」。\n\n搭乘伊根灣遊覽船餵食成群海鷗從海面回望整排舟屋，或在臨海木造咖啡館「INE CAFE」喝著咖啡聽浪發呆，甚至入住改建舟屋民宿枕浪而眠，皆是極致享受。",
        "highlights": ["搭乘伊根灣遊船從海面欣賞 230 棟漂浮海上木造舟屋", "在「INE CAFE」靠海露台賞無敵碧藍灣景喝下午茶", "可與鄰近日本三景「天橋立」排成海之京都經典行程"],
        "access": "京都丹後鐵道「天橋立站」轉乘丹海巴士約 55 分鐘至「伊根」", "bestSeason": "4–11 月晴朗微風海色最透徹", "hours": "聚落全天；遊船 09:00–16:00",
        "wikiTitle": "Ine, Kyoto", "commonsQuery": "Ine Funaya Kyoto bay"
    },

    # === 27 大阪府 (+4 -> 8) ===
    {
        "id": "osaka-umeda-sky", "prefCode": "27", "municipalityCode": "27127", "municipalityName": "大阪市北區",
        "name": "梅田藍天大廈・空中庭園展望台", "nameJa": "梅田スカイビル 空中庭園展望台", "category": "城市地標",
        "tagline": "英國評選世界 20 大建築！173 公尺全露天 360 度懸空手扶梯夜景",
        "description": "由建築師原廣司設計的「梅田藍天大廈」以兩座 40 層高樓頂端懸空串聯的圓環造型震撼世界建築界，搭乘懸掛於半空中的透明玻璃手扶梯緩緩穿過中庭，未來感十足。\n\n登上 173 公尺高的全露天屋頂迴廊「空中庭園展望台」，無玻璃遮擋迎著晚風 360 度俯瞰淀川橋影、大阪灣與無垠都市光海，腳下星光步道更會在夜色中綻放夢幻螢光！",
        "highlights": ["搭乘懸空透明玻璃手扶梯直上 173 公尺全露天屋頂", "傍晚一次收藏大阪灣落日與璀璨 360 度都會夜景", "地下層「瀧見小路」重現昭和懷舊巷弄品嚐大阪燒"],
        "access": "JR「大阪站」或阪急／Metro「梅田站」步行約 9 分鐘", "bestSeason": "全年皆宜（黃昏至入夜最浪漫）", "hours": "09:30–22:30",
        "wikiTitle": "Umeda Sky Building", "commonsQuery": "Umeda Sky Building Osaka"
    },
    {
        "id": "osaka-kaiyukan", "prefCode": "27", "municipalityCode": "27107", "municipalityName": "大阪市港區",
        "name": "大阪海遊館與天保山大摩天輪", "nameJa": "海遊館・天保山大観覧車", "category": "主題樂園",
        "tagline": "世界最大級太平洋環形巨型水槽，陪鯨鯊從水面向深海螺旋漫步",
        "description": "坐落於大阪港天保山海濱的「海遊館」是全球指標性的巨型城市水族館。以「環太平洋火山帶」為主題，旅人搭乘電梯直達 8 樓後，沿著環繞中央 5,400 噸「太平洋大水槽」的螺旋坡道一路向下，從水面陽光層漫步到深邃海底，近距離凝視巨大鯨鯊、鬼蝠魟與上萬尾閃亮魚群。\n\n館外緊鄰高達 112.5 公尺的天保山大摩天輪與聖瑪麗亞號帆船遊港，超適合安排半日海港之旅！",
        "highlights": ["沿 8 層樓螺旋坡道 360 度多視角觀賞巨型鯨鯊悠游", "「新體感區」近距離看超萌圓滾滾環斑海豹與企鵝", "搭天保山全透明車廂摩天輪與聖瑪麗亞號巡遊大阪灣"],
        "access": "大阪 Metro 中央線「大阪港站」步行 5 分鐘", "bestSeason": "全年皆宜（雨天親子首選）", "hours": "10:00–20:00（依季節微調）",
        "wikiTitle": "Osaka Aquarium Kaiyukan", "commonsQuery": "Osaka Aquarium Kaiyukan Tempozan"
    },
    {
        "id": "osaka-minoh-falls", "prefCode": "27", "municipalityCode": "27220", "municipalityName": "箕面市",
        "name": "箕面大瀑布與楓葉天婦羅", "nameJa": "箕面大滝", "category": "自然風景",
        "tagline": "距梅田僅 30 分鐘的國家明治之森、33 公尺飛瀑與酥脆炸楓葉",
        "description": "想在繁華大阪行程中呼吸清新芬多精？從梅田搭阪急電車僅 30 分鐘便能來到明治之森箕面國定公園！沿著平緩好走的 2.8 公里溪畔林蔭步道漫步，盡頭即是入選日本瀑布百選、高 33 公尺的「箕面大瀑布」。\n\n步道沿途老舖更販售箕面獨有的神奇名物——將食用楓葉鹽漬一年再裹麵衣酥炸的香甜「楓葉天婦羅（もみじの天ぷら）」！",
        "highlights": ["沿 2.8 公里平緩溪畔綠蔭步道直抵 33 公尺箕面大瀑布", "品嚐全大阪獨一無二香脆微甜的「炸楓葉天婦羅」", "11 月中下旬化身為大阪首屈一指的絕美楓紅峽谷"],
        "access": "阪急箕面線「箕面站」步行約 45 分鐘至瀑布", "bestSeason": "11 月中下旬紅葉季、夏季清涼避暑", "hours": "公園全天開放",
        "wikiTitle": "Minoo Park", "commonsQuery": "Minoh Falls Osaka autumn"
    },
    {
        "id": "osaka-expo70-park", "prefCode": "27", "municipalityCode": "27205", "municipalityName": "吹田市",
        "name": "萬博紀念公園・太陽之塔", "nameJa": "万博記念公園・太陽の塔", "category": "城市地標",
        "tagline": "岡本太郎 70 公尺前衛藝術巨作「太陽之塔」與日本櫻花名所百選",
        "description": "為 1970 年大阪世界博覽會打造的「萬博紀念公園」佔地高達 260 公頃，公園中央矗立著藝術大師岡本太郎創作、高達 70 公尺的標誌性巨塔「太陽之塔」，現已開放事前預約進入塔內參觀震撼的 41 公尺紅色「生命之樹」立體雕塑。\n\n園區內種植 5,500 株櫻花與四季花海，旁側更緊鄰超大型複合商場 EXPOCITY 與高 123 公尺日本第一摩天輪！",
        "highlights": ["仰望 70 公尺經典地標「太陽之塔」並預約入內看生命之樹", "春季 5,500 株櫻花祭、秋季波斯菊花海與日本庭園", "緊鄰 EXPOCITY 商場、NIFREL 互動美術館與日本第一大摩天輪"],
        "access": "大阪單軌電車「萬博紀念公園站」步行 5 分鐘", "bestSeason": "3 月底–4 月初賞櫻、10–11 月紅葉與波斯菊", "hours": "09:30–17:00（週三公休）",
        "wikiTitle": "Tower of the Sun", "commonsQuery": "Tower of the Sun Expo 70 Park Osaka"
    },

    # === 28 兵庫 (+2 -> 5) ===
    {
        "id": "arima-onsen", "prefCode": "28", "municipalityCode": "28109", "municipalityName": "神戶市北區",
        "name": "日本三古湯・有馬溫泉", "nameJa": "有馬温泉", "category": "溫泉療癒",
        "tagline": "太閣豐臣秀吉最愛的千年紅褐「金泉」與透明碳酸「銀泉」名鄉",
        "description": "坐落於六甲山北麓的有馬溫泉，名列日本三大古湯與三大名泉，更是戰國英雄豐臣秀吉屢次造訪的愛湯。這裡以富含鐵質與鹽分、氧化後呈現濃郁紅褐色的「金泉」以及清澈碳酸「銀泉」聞名天下。\n\n漫步充滿坡道風情的「湯本坂」古街，現烤脆片碳酸煎餅、金泉燒與熱氣騰騰的溫泉饅頭香氣四溢，還可搭六甲有馬空中纜車直奔六甲山賞千萬夜景！",
        "highlights": ["一次泡遍招牌紅褐「金之湯」與透明療癒「銀之湯」", "漫步古韻坡道「湯本坂」品嚐現烤 5 秒黃金賞味碳酸煎餅", "搭六甲有馬空中纜車串聯六甲山牧場與神戶夜景"],
        "access": "神戶電鐵「有馬溫泉站」即達，或自三宮／大阪搭直達高速巴士", "bestSeason": "11 月瑞寶寺公園楓紅與冬季泡金泉最暖心", "hours": "金之湯 08:00–22:00；銀之湯 09:00–21:00",
        "wikiTitle": "Arima Onsen", "commonsQuery": "Arima Onsen Kobe Hyogo"
    },
    {
        "id": "awaji-island-yumebutai", "prefCode": "28", "municipalityCode": "28226", "municipalityName": "淡路市",
        "name": "淡路島・安藤忠雄淡路夢舞台與明石海峽大橋", "nameJa": "淡路夢舞台・明石海峡大橋", "category": "自然風景",
        "tagline": "建築大師安藤忠雄百段苑海景花壇、二次元之森與世界級跨海吊橋",
        "description": "跨過壯麗的「明石海峽大橋」即抵瀨戶內海最大島嶼「淡路島」。島北部的「淡路夢舞台」由建築巨匠安藤忠雄以清水模與自然共生理念打造，沿山坡階梯層層展開的「百段苑」百座幾何花壇俯瞰大阪灣，優雅震撼。\n\n同市還有超受歡迎的動漫主題自然公園「二次元之森」（哥吉拉滑索、火影忍者、勇者鬥惡龍）與四季花海「淡路花棧敷」，別忘了大啖鮮甜無比的淡路島洋蔥漢堡！",
        "highlights": ["朝聖安藤忠雄清水模經典「百段苑」與海之教會", "近距離仰望 3,911 公尺雄偉「明石海峽大橋」", "暢遊動漫樂園「二次元之森」與淡路花棧敷花海"],
        "access": "神戶三宮或舞子搭高速巴士約 45 分鐘直達淡路夢舞台", "bestSeason": "3–6 月與 9–11 月百花盛開、海風舒爽", "hours": "淡路夢舞台 09:00–18:00",
        "wikiTitle": "Awaji Yumebutai", "commonsQuery": "Awaji Yumebutai Akashi Kaikyo Bridge"
    },

    # === 29 奈良 (+2 -> 4) ===
    {
        "id": "nara-horyuji", "prefCode": "29", "municipalityCode": "29344", "municipalityName": "斑鳩町",
        "name": "世界遺產・法隆寺", "nameJa": "法隆寺", "category": "歷史文化",
        "tagline": "世界現存最古老木造建築群！聖德太子創建的 1,400 年飛鳥古剎",
        "description": "由聖德太子於西元 607 年創建的「法隆寺」，是日本第一批登錄聯合國世界文化遺產的國寶聖地。西院伽藍的金堂與五重塔歷經超過 1,300 年歲月依然屹立不搖，為全人類現存最古老的木造建築群。\n\n寺內匯聚數十件飛鳥時代國寶佛像，包括大寶藏院的百濟觀音像、玉蟲廚子與東院夢殿八角堂，靜謐莊嚴的松林參道彷彿讓時光定格於千年之前。",
        "highlights": ["親眼見證世界現存最古木造建築：五重塔與金堂", "欣賞飛鳥時代藝術巔峰：百濟觀音像與夢殿八角堂", "漫步靜謐古樸的斑鳩之里松林參道"],
        "access": "JR 大和路線「法隆寺站」步行 20 分鐘或搭巴士約 7 分鐘", "bestSeason": "全年皆宜（春秋微涼參訪最愜意）", "hours": "08:00–17:00（11 月–2 月至 16:30）",
        "wikiTitle": "Hōryū-ji", "commonsQuery": "Horyuji Temple Nara pagoda"
    },
    {
        "id": "nara-asuka-ishibutai", "prefCode": "29", "municipalityCode": "29402", "municipalityName": "明日香村",
        "name": "飛鳥歷史公園・石舞台古墳", "nameJa": "明日香村・石舞台古墳", "category": "歷史文化",
        "tagline": "日本國家誕生起源地，騎單車漫遊田園、巨石古墳與神祕石造物",
        "description": "全村受《古都保存法》保護而保有純粹田園景致的「明日香村」，正是 1,400 年前日本最初都城「飛鳥京」所在。其中最震撼的「石舞台古墳」由逾 30 塊巨岩疊砌而成，光是頂石便重達 77 噸，推估為飛鳥權臣蘇我馬子之墓。\n\n在飛鳥車站租台電動單車，迎著清風穿梭於稻浪梯田、高松塚古墳壁畫館、神祕可愛的「龜石」與日本最古老飛鳥大佛之間，是關西最獨特的慢旅體驗。",
        "highlights": ["走進 77 噸巨石構築的「石舞台古墳」神秘石室", "租電動單車暢遊稻田梯田與探尋「龜石」「酒船石」", "春季櫻花映襯石舞台、秋季鮮紅彼岸花開滿稻荷梯田"],
        "access": "近鐵吉野線「飛鳥站」租單車或搭赤龜周遊巴士", "bestSeason": "4 月櫻花、9 月下旬彼岸花梯田", "hours": "石舞台古墳 09:00–17:00",
        "wikiTitle": "Ishibutai Kofun", "commonsQuery": "Ishibutai Kofun Asuka Nara"
    },

    # === 30 和歌山 (+2 -> 4) ===
    {
        "id": "wakayama-shirahama", "prefCode": "30", "municipalityCode": "30401", "municipalityName": "白濱町",
        "name": "白濱溫泉・白良濱與千疊敷・三段壁", "nameJa": "白浜温泉・白良浜・千畳敷", "category": "海島秘境",
        "tagline": "日本三古湯海濱白砂度假灣、層疊岩盤落日與熊貓冒險大世界",
        "description": "與有馬、道後並列「日本三古湯」的南紀白濱，擁有長達 620 公尺如純白細雪般的「白良濱海灘」與棕櫚樹海濱風光。緊貼太平洋湧出的千年「崎之湯」更是能一邊聽海浪拍打岩壁一邊泡湯的絕景露天溫泉！\n\n鄰近還有層層疊疊延伸入海的砂岩奇景「千疊敷」、高 50 公尺的「三段壁洞窟」、天然海蝕洞「圓月島」夕陽，以及超人氣「冒險大世界」動物園。",
        "highlights": ["在緊貼太平洋怒濤的千年絕景露天「崎之湯」泡湯", "打卡純白「白良濱」、壯觀「千疊敷」與「圓月島」夕陽", "品嚐西日本最大海鮮市場「ToreTore 市場」現切鮪魚"],
        "access": "JR 特急「黑潮號」直達「白濱站」轉乘明光巴士約 15–20 分鐘", "bestSeason": "5–9 月戲水海灘、全年皆宜泡海景溫泉", "hours": "白良濱與千疊敷全天；崎之湯 08:00–17:00",
        "wikiTitle": "Shirahama, Wakayama", "commonsQuery": "Shirahama Senjojiki Engetsu Island Wakayama"
    },
    {
        "id": "wakayama-castle-kuroshio", "prefCode": "30", "municipalityCode": "30201", "municipalityName": "和歌山市",
        "name": "和歌山城與貴志川小玉電車・黑潮市場", "nameJa": "和歌山城・黒潮市場", "category": "歷史文化",
        "tagline": "紀州德川家純白連立天守、超萌貓站長彩繪電車與現殺黑鮪魚秀",
        "description": "聳立於虎伏山頂的「和歌山城」為德川御三家之一紀州德川家的居城，白牆天守與獨特的斜廊橋「御橋走廊」典雅秀麗，周邊的西之丸庭園（紅葉溪庭園）秋楓尤為迷人。\n\n從和歌山站還可搭可愛的草莓／小玉貓站長彩繪電車，或前往海濱「和歌山遊艇城黑潮市場」近距離觀賞魄力十足的每日現切生黑鮪魚解體秀，馬上大啖肥美大腹壽司！",
        "highlights": ["登紀州德川家「和歌山城」天守與走過斜廊御橋走廊", "黑潮市場每日必看「生黑鮪魚解體秀」與海景炭烤海鮮", "順遊「友之島」無人島紅磚砲台秘境或搭可愛小玉電車"],
        "access": "JR「和歌山站」或南海「和歌山市站」搭巴士約 10 分鐘", "bestSeason": "3 月底–4 月初賞櫻、11 月紅葉溪庭園楓紅", "hours": "和歌山城 09:00–17:30；黑潮市場 10:00–17:00",
        "wikiTitle": "Wakayama Castle", "commonsQuery": "Wakayama Castle Japan"
    },

    # === 31 鳥取 (+3 -> 4) ===
    {
        "id": "tottori-daisen", "prefCode": "31", "municipalityCode": "31386", "municipalityName": "大山町",
        "name": "伯耆富士・大山與大山牧場", "nameJa": "大山（伯耆富士）", "category": "自然風景",
        "tagline": "中國地方最高峰「伯耆富士」、千年山毛櫸林與濃郁牧場霜淇淋",
        "description": "海拔 1,729 公尺的「大山」為中國地方最高峰，從西側仰望呈現與富士山般優美對稱的圓錐山影，因而享有「伯耆富士」美名，入選日本四大名山之一。\n\n山腰的「大山牧場牛奶之里」坐擁無遮蔽草原與大山背景，必嚐濃醇得驚人的白玫瑰牛奶霜淇淋；深秋時節，山腳鍵掛峠整片山毛櫸金黃火紅交織如油畫，冬季則變身面向日本海的夢幻滑雪場。",
        "highlights": ["鍵掛峠與大山牧場拍攝「伯耆富士」最美對稱山影", "必吃大山牧場濃郁香醇白玫瑰牛奶霜淇淋與烤肉", "健行西日本最大級山毛櫸原生林與參拜千年大山寺"],
        "access": "JR「米子站」搭日本交通巴士約 50 分鐘至大山寺", "bestSeason": "10 月底–11 月上旬紅葉、夏季高原避暑、冬季滑雪", "hours": "牧場 10:00–17:00（冬季休館）",
        "wikiTitle": "Mount Daisen", "commonsQuery": "Mount Daisen Tottori Japan"
    },
    {
        "id": "sakaiminato-mizuki-road", "prefCode": "31", "municipalityCode": "31204", "municipalityName": "境港市",
        "name": "水木茂大道（鬼太郎妖怪街）", "nameJa": "水木しげるロード", "category": "美食街區",
        "tagline": "177 尊活靈活現鬼太郎妖怪銅像、妖怪彩繪列車與紅楚蟹漁港",
        "description": "漫畫大師水木茂成長的漁港小鎮境港，將車站出發長達 800 公尺的商店街打造成充滿歡笑的「水木茂大道」！沿街佇立 177 尊精緻生動的鬼太郎、眼珠老爹、鼠男與塗壁青銅雕像，入夜後地面更會投射出各種會動的妖怪光影剪影。\n\n從米子站搭乘鬼太郎彩繪列車抵達後，逛逛剛翻新開幕的「水木茂紀念館」、收集妖怪郵戳，再大啖境港現撈甜美松葉蟹與紅楚蟹！",
        "highlights": ["與 177 尊鬼太郎妖怪青銅像與夜間妖怪光影合影", "搭乘超吸睛的「鬼太郎／貓女／眼珠老爹彩繪列車」", "造訪 2024 翻新「水木茂紀念館」與品嚐境港新鮮螃蟹"],
        "access": "JR 境線終點「境港站」出站即達", "bestSeason": "全年皆宜（秋冬螃蟹盛產季最澎湃）", "hours": "大道全天開放（夜間點燈至 22:00）；紀念館 09:30–17:00",
        "wikiTitle": "Sakaiminato, Tottori", "commonsQuery": "Mizuki Shigeru Road Sakaiminato Tottori"
    },
    {
        "id": "misasa-onsen-sanbutsuji", "prefCode": "31", "municipalityCode": "31364", "municipalityName": "三朝町",
        "name": "三朝溫泉與國寶三德山投入堂", "nameJa": "三朝温泉・三徳山投入堂", "category": "溫泉療癒",
        "tagline": "世界頂級高濃度鐳泉療癒古湯，與日本最危險國寶懸崖佛堂",
        "description": "相傳「迎接三個早晨即可百病消散」的三朝溫泉開湯逾 850 年，擁有全球名列前茅的高濃度天然鐳溫泉，透過呼吸與泡湯倍增身心活力。昭和懷舊風情的溫泉本通與溪畔免費混浴「河原風呂」獨具特色。\n\n車程 15 分鐘的「三德山三佛寺投入堂」是建於垂直斷崖洞窟內的平安時代國寶木造佛堂，宛如憑空鑲嵌岩壁的建築奇蹟，被稱為日本最驚險國寶參拜道！",
        "highlights": ["泡世界頂級高濃度鐳溫泉與感受昭和懷舊三朝溫泉街", "仰望（或預約挑戰攀登）懸空絕壁國寶「三德山投入堂」", "散步三朝川河畔賞初夏螢火蟲與免費足湯"],
        "access": "JR「倉吉站」轉乘日之丸巴士約 20 分鐘至三朝溫泉", "bestSeason": "春秋氣候宜人（投入堂冬季封山）", "hours": "溫泉街全天；投入堂入山受理 08:00–15:00",
        "wikiTitle": "Misasa Onsen", "commonsQuery": "Sanbutsuji Nageiredo Misasa Tottori"
    },

    # === 32 島根 (+3 -> 4) ===
    {
        "id": "matsue-castle-shinjiko", "prefCode": "32", "municipalityCode": "32201", "municipalityName": "松江市",
        "name": "國寶松江城與宍道湖夕陽", "nameJa": "国宝 松江城・宍道湖", "category": "歷史文化",
        "tagline": "山陰唯一現存國寶千鳥城、護城河堀川遊船與日本百選宍道湖落日",
        "description": "名列日本五大國寶城之一的「松江城」，因屋頂破風宛如展翅千鳥而別稱「千鳥城」。堅實漆黑的木造五層天守保存著四百年前原始棟樑，登頂可飽覽水都松江與廣闊宍道湖。\n\n極推薦搭乘「堀川遊覽船」穿梭護城河古橋（過低矮石橋時船頂還會緩緩降下超有趣！），傍晚再到島根縣立美術館湖畔欣賞被譽為日本夕陽百選的「宍道湖落日」。",
        "highlights": ["登日本五大國寶天守「松江城」與搭趣味降頂「堀川遊船」", "傍晚於島根縣立美術館湖岸收藏絕美「宍道湖夕陽」", "順遊連年蟬聯日本第一庭園的「足立美術館」（安來市）"],
        "access": "JR「松江站」搭松江 Lake Line 觀光巴士約 10 分鐘", "bestSeason": "4 月賞櫻、秋高氣爽黃昏夕陽最絢麗", "hours": "松江城 08:30–18:00（10–3 月至 17:00）",
        "wikiTitle": "Matsue Castle", "commonsQuery": "Matsue Castle Lake Shinji Shimane"
    },
    {
        "id": "iwami-ginzan", "prefCode": "32", "municipalityCode": "32205", "municipalityName": "大田市",
        "name": "世界遺產・石見銀山遺跡", "nameJa": "石見銀山遺跡", "category": "歷史文化",
        "tagline": "曾供應全球三分之一白銀的江戶古礦山、龍源寺間步坑道與大森老街",
        "description": "2007 年登錄為亞洲首座礦山世界文化遺產的「石見銀山」，在 16 至 17 世紀鼎盛時期曾供應全世界近三分之一的白銀產量，並且以與自然森林共生、不破壞生態的永續開採聞名。\n\n租台電動單車從紅瓦白壁的江戶老街「大森代官所街區」一路深入綠意盎然的溪谷，探訪保留手工鑿痕的古老銀礦坑道「龍源寺間步」與五百羅漢石窟。",
        "highlights": ["騎單車穿梭保存完好的紅瓦「大森銀山古街」與文青咖啡店", "深入手鑿百年銀礦坑道「龍源寺間步」感受江戶掏銀史", "探訪藏於石窟中表情各異的「羅漢寺五百羅漢」"],
        "access": "JR「大田市站」搭石見交通巴士約 30 分鐘至大森代官所跡", "bestSeason": "春秋涼爽最適合騎單車探索古道", "hours": "龍源寺間步 09:00–17:00（冬季至 16:00）",
        "wikiTitle": "Iwami Ginzan Silver Mine", "commonsQuery": "Iwami Ginzan Shimane Omori"
    },
    {
        "id": "tsuwano-little-kyoto", "prefCode": "32", "municipalityCode": "32501", "municipalityName": "津和野町",
        "name": "山陰小京都・津和野與太皷谷稻成神社", "nameJa": "津和野・太皷谷稲成神社", "category": "歷史文化",
        "tagline": "錦鯉悠游清澈水渠的殿町古街、千本朱紅鳥居與 SL 山口號蒸汽火車",
        "description": "群山環抱的「津和野」素有「山陰小京都」美譽。筆直的「殿町通」白壁武家屋敷與百年哥德式津和野天主堂並立，街邊清澈見底的水渠裡數百尾五彩錦鯉悠然游動，初夏更開滿紫色花菖蒲。\n\n山腰上名列日本五大稻荷之一的「太皷谷稻成神社」擁有綿延千座朱紅鳥居參道，週末還能搭復古黑煙裊裊的蒸汽火車「SL 山口號」直達小鎮！",
        "highlights": ["漫步白牆黑瓦、百尾錦鯉悠游水渠的「殿町通」", "穿過千座朱紅鳥居登「太皷谷稻成神社」俯瞰紅瓦小鎮", "鐵道迷必搭復古蒸汽機關車「SL 山口號」終點站"],
        "access": "JR 山口線「津和野站」步行約 10 分鐘", "bestSeason": "5–6 月花菖蒲季、11 月紅葉與 SL 運行週末", "hours": "街區與神社全天開放",
        "wikiTitle": "Tsuwano, Shimane", "commonsQuery": "Tsuwano Shimane koi Taikodani"
    },

    # === 33 岡山 (+2 -> 4) ===
    {
        "id": "bizen-imbe-pottery", "prefCode": "33", "municipalityCode": "33211", "municipalityName": "備前市",
        "name": "備前燒之鄉・伊部老街與舊閑谷學校", "nameJa": "備前焼の里・旧閑谷学校", "category": "歷史文化",
        "tagline": "千年不上釉的質樸柴燒名窯與日本最古老庶民公立國寶學堂",
        "description": "擁有千年歷史的日本六古窯之一「備前燒」，以完全不上釉藥、僅憑赤松木柴高溫窯變出獨一無二窯紋的質樸美感聞名。漫步伊部車站周邊紅磚煙囪林立的老街，可隨意走入百家窯元挑選心儀茶碗與體驗手拉坯。\n\n同市深山中更有建於 1670 年、全球最古老平民公立學校之一的國寶「舊閑谷學校」，深秋庭院兩株巨型楷樹轉為金黃與深紅，映襯備前燒屋瓦美不勝收。",
        "highlights": ["探訪國寶「舊閑谷學校」獨特備前燒瓦頂與秋季楷樹紅葉", "漫步紅磚煙囪林立的「備前燒伊部老街」尋寶茶器", "順遊「日生五味之市」大啖冬季超肥美現烤日生牡蠣"],
        "access": "JR 赤穗線「伊部站」出站即達；舊閑谷學校自「吉永站」搭巴士約 10 分鐘", "bestSeason": "11 月上中旬舊閑谷學校楷樹紅葉、10 月備前燒祭", "hours": "舊閑谷學校 09:00–17:00",
        "wikiTitle": "Shizutani School", "commonsQuery": "Shizutani School Bizen Okayama"
    },
    {
        "id": "maniwa-hiruzen-yubara", "prefCode": "33", "municipalityCode": "33214", "municipalityName": "真庭市",
        "name": "湯原溫泉砂湯與蒜山高原・勝山暖簾老街", "nameJa": "湯原温泉 砂湯・蒜山高原", "category": "溫泉療癒",
        "tagline": "西日本露天溫泉橫綱「水壩腳下秘湯砂湯」、娟珊牛牧場與彩繪暖簾古街",
        "description": "真庭市匯集了岡山北部的自然與人文精華：名列日本露天溫泉排行榜西日本「橫綱」的「湯原溫泉砂湯」，座落於雄偉水壩正下方溪畔，泉水直接從河床砂礫自然湧出，免費 24 小時開放且開放感無敵！\n\n北邊的「蒜山高原」擁有西日本最大娟珊牛牧場與隈研吾「GREENable HIRUZEN」木構地標；南邊的「勝山老街」家家戶戶懸掛手工草木染彩色暖簾，隨風輕曳極具詩意。",
        "highlights": ["朝聖西日本露天溫泉橫綱「湯原溫泉砂湯」", "蒜山高原品嚐香濃娟珊牛霜淇淋與 B-1 冠軍蒜山炒麵", "漫步家家懸掛繽紛草木染布簾的「勝山暖簾老街」"],
        "access": "JR 姬新線「中國勝山站」轉乘社區巴士，或自岡山搭高速巴士", "bestSeason": "夏季高原避暑、10–11 月蒜山與勝山紅葉", "hours": "砂湯 24 小時開放（備有免費租借泡湯衣）",
        "wikiTitle": "Yubara Onsen", "commonsQuery": "Hiruzen Plateau Yubara Onsen Okayama"
    },

    # === 34 廣島 (+2 -> 4) ===
    {
        "id": "onomichi-senkoji-shimanami", "prefCode": "34", "municipalityCode": "34205", "municipalityName": "尾道市",
        "name": "尾道千光寺・貓之細道與島波海道", "nameJa": "尾道・千光寺・猫の細道", "category": "歷史文化",
        "tagline": "文學與貓咪之城！瀨戶內海迷人山坡古寺與世界最美跨海單車道",
        "description": "依山面海的「尾道」是無數日本電影與文學大師偏愛的浪漫海港山城。搭千光寺山纜車直上全新螺旋展望台「PEAK」俯瞰瀨戶內海船影與錯落瓦頂，再緩步走下古寺與文青咖啡館交織的「貓之細道」，處處可見可愛彩繪福石貓與慵懶曬太陽的街貓。\n\n這裡同時是享譽全球的「瀨戶內島波海道」起點，騎著單車跨越六座島嶼與跨海大橋前往四國今治，熱血又療癒！",
        "highlights": ["登千光寺全新空中展望台「PEAK」飽覽瀨戶內海與尾道水道", "漫步蜿蜒山坡「貓之細道」與品嚐濃郁背脂「尾道拉麵」", "從尾道港出發體驗世界頂級「島波海道」跨海單車跳島"],
        "access": "JR 山陽本線「尾道站」步行約 15 分鐘至千光寺纜車站", "bestSeason": "3–4 月千光寺公園櫻花、春秋涼爽騎單車最佳", "hours": "纜車 09:00–17:15；山坡古街全天",
        "wikiTitle": "Onomichi", "commonsQuery": "Onomichi Senkoji Hiroshima"
    },
    {
        "id": "kure-yamato-museum", "prefCode": "34", "municipalityCode": "34202", "municipalityName": "吳市",
        "name": "吳市海事歷史科學館（大和博物館）與潛艦館", "nameJa": "大和ミュージアム・てつのくじら館", "category": "歷史文化",
        "tagline": "1/10 巨大戰艦大和精密模型、真實退役潛艦入內探秘與海軍咖哩",
        "description": "昔日東洋第一軍港吳市，擁有兩座震撼力十足的海事殿堂：「大和博物館」大廳正中央展示著長達 26.3 公尺、以 1/10 比例極致還原的戰艦大和模型，深刻講述日本近代造船工藝與和平反思。\n\n隔街相望的「海上自衛隊吳史料館（鐵鯨館）」更是直接將一整艘長達 76 公尺的真實退役潛艦「秋潮號」架設於陸地上，免費開放旅人實際走進狹窄潛艦內部窺探艦長室與潛望鏡！",
        "highlights": ["震撼觀賞 26.3 公尺 1/10 戰艦大和模型與海事工藝史", "免費走進真實退役潛艦「鐵鯨館」內部操作潛望鏡", "品嚐吳市各艘現役艦艇傳承秘方的招牌「吳海自咖哩」"],
        "access": "JR 吳線「吳站」步行約 5 分鐘", "bestSeason": "全年皆宜", "hours": "09:00–18:00（週二公休，鐵鯨館 10:00–18:00）",
        "wikiTitle": "Yamato Museum", "commonsQuery": "Yamato Museum Kure Hiroshima submarine"
    },

    # === 35 山口 (+3 -> 4) ===
    {
        "id": "shimonoseki-karato-tsunoshima", "prefCode": "35", "municipalityCode": "35201", "municipalityName": "下關市",
        "name": "唐戶海鮮市場與角島大橋", "nameJa": "唐戸市場・角島大橋", "category": "美食街區",
        "tagline": "週末限定現握河豚握壽司海鮮嘉年華，與筆直劃過翡翠海的絕美大橋",
        "description": "位於本州最西端的下關市以「河豚之都」聞名！每逢週五至週日及國定假日，海濱「唐戶市場」搖身一變成為熱鬧滾滾的「馬關街」壽司市集，滿桌肥美河豚握壽司、大腹鮪魚、海膽與炸河豚任君挑選，買完坐在關門海峽海堤吹風大啖超痛快！\n\n北部的「角島大橋」長達 1,780 公尺筆直劃破宛如沖繩般的透明翡翠大海，是日本最夢幻的跨海自駕絕景。",
        "highlights": ["週末必衝唐戶市場「馬關街」自由挑滿盒高 CP 值河豚壽司", "朝聖筆直劃過透明翡翠大海的 1.78 公里「角島大橋」", "順遊龍宮造型的「赤間神宮」與步行海底「關門行人隧道」"],
        "access": "JR「下關站」搭巴士約 10 分鐘至唐戶；角島大橋建議自駕或自「特牛站」搭巴士", "bestSeason": "5–10 月角島海色最蔚藍、秋冬河豚最肥美", "hours": "馬關街（週五六 10:00–15:00、週日假 08:00–15:00）",
        "wikiTitle": "Tsunoshima Bridge", "commonsQuery": "Tsunoshima Bridge Karato Market Shimonoseki"
    },
    {
        "id": "nagato-motosumi-shrine", "prefCode": "35", "municipalityCode": "35211", "municipalityName": "長門市",
        "name": "元乃隅神社（海崖 123 座紅鳥居）", "nameJa": "元乃隅神社", "category": "自然風景",
        "tagline": "CNN 評選日本最美 31 景！123 座朱紅鳥居如巨龍蜿蜒直衝日本海",
        "description": "獲美國 CNN 評選為「日本最美 31 個地方」之一的元乃隅神社，123 座鮮豔朱紅色的鳥居沿著翠綠海崖綿延百餘公尺，與碧藍日本海與飛濺白浪交織出極具視覺張力的壯觀畫面。\n\n入口大鳥居正上方高達 6 公尺處設置了號稱「日本最難投進的賽錢箱」，傳說只要成功將硬幣向上拋進箱中，心中願望便能實現！",
        "highlights": ["拍攝 123 座朱紅鳥居蜿蜒於綠崖碧海間的世界級絕景", "挑戰高掛 6 公尺高大鳥居上的「日本最難投賽錢箱」", "運氣好還能看到海浪自岩縫噴出 30 公尺高的「龍宮潮吹」"],
        "access": "JR 山陰本線「長門古市站」搭計程車約 20 分鐘（自駕最推薦）", "bestSeason": "4–10 月陽光燦爛時紅綠藍三色對比最鮮豔", "hours": "07:00–16:30",
        "wikiTitle": "Motonosumi Shrine", "commonsQuery": "Motonosumi Shrine Yamaguchi torii"
    },
    {
        "id": "mine-akiyoshido-cave", "prefCode": "35", "municipalityCode": "35213", "municipalityName": "美祢市",
        "name": "秋芳洞與秋吉台喀斯特草原", "nameJa": "秋芳洞・秋吉台", "category": "自然風景",
        "tagline": "日本規模最大鐘乳石地底洞穴與連綿無際的純白石灰岩丘陵草原",
        "description": "日本最大級喀斯特台地「秋吉台」遍布如羊群般的純白石灰岩柱與遼闊綠草原，地底深處更隱藏著總長超過 11 公里、亞洲數一數二的巨型鐘乳石洞「秋芳洞」！\n\n走進常年恆溫 17 度的 1 公里開放地底步道，百餘層宛如金色梯田水盤的「百枚皿」、高 15 公尺的「黃金柱」與幽藍地下暗河處處展現大自然三億年的鬼斧神工。",
        "highlights": ["深入地底仰望震撼鐘乳石奇觀「百枚皿」與 15 公尺「黃金柱」", "搭洞內電梯直上地上「秋吉台展望台」飽覽喀斯特草原", "品嚐山口名物熱滋滋「瓦片蕎麥麵」與夏蜜柑霜淇淋"],
        "access": "JR 山陽新幹線「新山口站」搭防長巴士約 45 分鐘直達秋芳洞", "bestSeason": "全年皆宜（洞內四季恆溫 17 度，冬暖夏涼）", "hours": "08:30–17:30（12–2 月至 16:30）",
        "wikiTitle": "Akiyoshidō", "commonsQuery": "Akiyoshido Cave Akiyoshidai Yamaguchi"
    },

    # === 36 德島 (+2 -> 3) ===
    {
        "id": "iya-valley-kazurabashi", "prefCode": "36", "municipalityCode": "36208", "municipalityName": "三好市",
        "name": "日本三大秘境・祖谷藤蔓橋與大步危峽谷", "nameJa": "祖谷のかずら橋・大歩危峡", "category": "自然風景",
        "tagline": "千年軟棗獼猴桃藤編織的驚險吊橋、尿尿小僧斷崖與翠綠大步危遊船",
        "description": "隱身四國深山的「祖谷溪」與白川鄉、椎葉村並列日本三大秘境！橫跨翠綠溪谷 14 公尺高的「祖谷藤蔓橋」相傳由平家落人以天然野生藤蔓編織而成，每走一步木板縫隙下奔騰急流清晰可見，刺激又充滿原始古意。\n\n鄰近的大步危峽谷則可搭乘觀光遊船穿梭兩岸白灰結晶片岩絕壁之間，還能朝聖矗立 200 公尺懸崖頂端的經典「祖谷溪尿尿小僧」！",
        "highlights": ["親身走過野生藤蔓編織、腳下透空的「祖谷藤蔓橋」", "搭「大步危峽觀光遊覽船」欣賞兩億年奇岩碧綠溪谷", "打卡 200 公尺深谷懸崖上的「尿尿小僧」與品嚐祖谷蕎麥麵"],
        "access": "JR 土讚線「大步危站」轉乘四國交通巴士約 25 分鐘", "bestSeason": "5–6 月新綠、11 月中旬滿谷火紅楓葉最壯觀", "hours": "藤蔓橋 日出–日落（夜間點燈 19:00–21:30）",
        "wikiTitle": "Iya Valley", "commonsQuery": "Iya Kazurabashi Oboke Tokushima"
    },
    {
        "id": "tokushima-awaodori-bizan", "prefCode": "36", "municipalityCode": "36201", "municipalityName": "德島市",
        "name": "阿波舞會館與眉山纜車", "nameJa": "阿波おどり会館・眉山ロープウェイ", "category": "歷史文化",
        "tagline": "「跳舞的是傻瓜、看舞的也是傻瓜！」全年體驗 400 年熱情阿波舞",
        "description": "擁有 400 年歷史的「德島阿波舞」是四國最澎湃熱血的傳統盆舞盛典。在市中心的「阿波舞會館」，即使非 8 月祭典期間，全年每日皆有專屬舞團帶來活力四射的現場演出，更會邀請台下觀眾一起上場同樂！\n\n演出結束後直接從會館 5 樓搭乘「眉山纜車」6 分鐘登頂，將吉野川出海口、德島市區夜景與遠方淡路島盡收眼底。",
        "highlights": ["全年每日現場欣賞並親自下場同跳熱血「阿波舞」", "從會館 5 樓直搭「眉山纜車」俯瞰德島市景與璀璨夜景", "必嚐德島名物濃郁豚骨醬油配生蛋「德島拉麵」"],
        "access": "JR「德島站」步行約 10 分鐘", "bestSeason": "全年皆宜（8 月 12–15 日為全城沸騰阿波舞祭）", "hours": "09:00–21:00（夜間有特別阿波舞場次）",
        "wikiTitle": "Awa Dance Festival", "commonsQuery": "Awa Odori Bizan Tokushima"
    },

    # === 37 香川 (+2 -> 4) ===
    {
        "id": "kotohira-konpirasan", "prefCode": "37", "municipalityCode": "37403", "municipalityName": "琴平町",
        "name": "金刀比羅宮（785 階海上守護神）", "nameJa": "金刀比羅宮（こんぴらさん）", "category": "歷史文化",
        "tagline": "江戶庶民一生必朝聖的 785 階石梯名社、幸福黃色御守與讚岐烏龍麵",
        "description": "被親切暱稱為「金比羅桑（こんぴらさん）」的金刀比羅宮，自古以來便是守護海上航行與五穀豐收的靈驗聖地。沿著兩旁林立烏龍麵老舖、和三盆糖果店與竹杖租借店的參道一路攀登 785 階石梯（至奧社更達 1,368 階！），抵達御本宮俯瞰讚岐平原與「讚岐富士」飯野山，成就感滿分！\n\n別忘了求一枚這裡獨有的「幸福黃色御守」與超可愛的「金比羅犬」吊飾。",
        "highlights": ["挑戰攀登 785 階石梯至御本宮遠眺讚岐富士全景", "入手超人氣「幸福黃色御守」與忠犬「金比羅犬」紀念品", "在參道體驗手打讚岐烏龍麵與品嚐色彩繽紛「嫁入りおいり」霜淇淋"],
        "access": "JR「琴平站」或琴電「琴電琴平站」步行約 15 分鐘至參道口", "bestSeason": "4 月櫻花參道、11 月紅葉與涼爽春秋", "hours": "御本宮 06:00–18:00（冬季至 17:00）",
        "wikiTitle": "Kotohira-gū", "commonsQuery": "Kotohira-gu Konpirasan Kagawa"
    },
    {
        "id": "naoshima-art-island", "prefCode": "37", "municipalityCode": "37364", "municipalityName": "直島町",
        "name": "瀨戶內藝術聖地・直島（草間彌生南瓜與地中美術館）", "nameJa": "直島・地中美術館・草間彌生かぼちゃ", "category": "海島秘境",
        "tagline": "草間彌生黃紅大南瓜、安藤忠雄地底美術館與莫內睡蓮自然光殿堂",
        "description": "漂浮於瀨戶內海的「直島」是享譽全球的現代藝術之島！甫下宮浦港便能見到草間彌生標誌性的紅底黑點大南瓜，另一側棧橋盡頭則是迎著海風佇立的經典「黃色大南瓜」。\n\n由安藤忠雄深埋於地底以保護島嶼景觀的「地中美術館」，僅憑自然天光展示莫內《睡蓮》真跡與詹姆士·特瑞爾光影空間，騎著單車穿梭本村「家計畫」古民家藝術裝置與「I♥湯」前衛錢湯，每一步皆是美學洗禮。",
        "highlights": ["朝聖海濱棧橋草間彌生經典「黃南瓜」與港口「紅南瓜」", "預約參觀安藤忠雄「地中美術館」自然光莫內《睡蓮》室", "騎單車穿梭「家計畫」古民家藝術與趣味錢湯「I♥湯」"],
        "access": "高松港搭渡輪約 50 分鐘（高速船 30 分鐘）至直島宮浦港", "bestSeason": "春秋晴朗最適合單車跳島（地中美術館需提前預約）", "hours": "地中美術館 10:00–18:00（週一公休）",
        "wikiTitle": "Naoshima, Kagawa", "commonsQuery": "Naoshima pumpkin art Kagawa"
    },

    # === 38 愛媛 (+3 -> 4) ===
    {
        "id": "imabari-shimanami-castle", "prefCode": "38", "municipalityCode": "38202", "municipalityName": "今治市",
        "name": "來島海峽大橋（龜老山展望公園）與今治城", "nameJa": "来島海峡大橋・亀老山展望公園", "category": "自然風景",
        "tagline": "世界首座三連懸索跨海大橋、隈研吾山頂展望台與海水護城河名城",
        "description": "瀨戶內島波海道的四國門戶「今治市」，坐擁世界首座三連懸索橋「來島海峽大橋」。登上大島由隈研吾設計的「龜老山展望公園」，360 度無遮蔽俯瞰雄偉跨海大橋、碧綠群島與世界級落日夕陽，被公認為島波海道第一絕景！\n\n今治市區另有引瀨戶內海水灌入護城河、甚至能看見真鯛悠游其中的「今治城」，並別忘了採買觸感極致蓬鬆柔軟的「今治毛巾」！",
        "highlights": ["登隈研吾「龜老山展望公園」飽覽來島海峽三連大橋落日", "單車奔馳於世界最美跨海自行車道「瀨戶內島波海道」", "探訪海水護城河「今治城」與採購頂級工藝今治毛巾"],
        "access": "JR「今治站」租單車或搭巴士至大島／來島海峽展望館", "bestSeason": "4–6 月與 9–11 月晴朗海風與夕陽最佳", "hours": "龜老山展望公園 24 小時開放；今治城 09:00–17:00",
        "wikiTitle": "Kurushima-Kaikyō Bridge", "commonsQuery": "Kurushima Kaikyo Bridge Imabari Ehime"
    },
    {
        "id": "uchiko-old-town", "prefCode": "38", "municipalityCode": "38422", "municipalityName": "內子町",
        "name": "內子町八日市護國老街與內子座", "nameJa": "内子町・内子座", "category": "歷史文化",
        "tagline": "江戶木蠟豪商淡黃漆喰古街與百年木造歌舞伎劇場「內子座」",
        "description": "江戶後期至明治時期因盛產高品質木蠟而富甲一方的「內子町」，長約 600 公尺的八日市護國街道完整保留了淡黃色淺黃灰泥牆、海鼠壁與精雕鬼瓦的豪商宅邸，寧靜典雅得宛如時光膠囊。\n\n建於 1916 年的傳統木造劇場「內子座」仍保留著花道、旋轉舞台與奈落地下機關，讓旅人一窺百年前四國庶民的戲劇繁華。",
        "highlights": ["漫步 600 公尺淡黃漆喰與海鼠壁交織的江戶木蠟古街", "參觀百年木造傳統歌舞伎劇場「內子座」地下機關", "走訪仍以古法手製木蠟燭的百年老舖「大森和蠟燭屋」"],
        "access": "JR 特急「宇和海號」自松山約 25 分鐘至「內子站」步行約 10–15 分鐘", "bestSeason": "全年皆宜（春秋漫步古街最舒適）", "hours": "街區全天；木蠟資料館 09:00–16:30",
        "wikiTitle": "Uchiko, Ehime", "commonsQuery": "Uchiko Ehime old town Uchiko-za"
    },
    {
        "id": "uwajima-castle", "prefCode": "38", "municipalityCode": "38203", "municipalityName": "宇和島市",
        "name": "現存十二天守・宇和島城與宇和島鯛魚飯", "nameJa": "宇和島城・天赦園", "category": "歷史文化",
        "tagline": "築城名家藤堂高虎打造的五角形巧思古城與生蛋拌鮮鯛名饌",
        "description": "與松山城同為愛媛縣內兩座日本現存十二天守之一的「宇和島城」，由築城大師藤堂高虎以罕見不等邊五角形佈局設計迷惑敵軍，現存三層純白木造天守坐落於蒼鬱山頂，俯瞰宇和海與九島絕景。\n\n來到宇和島絕不能錯過道地的「宇和島鯛魚飯」——不同於炊飯，是將鮮甜生鯛魚片浸泡特製醬汁與生蛋黃，豪邁淋在熱騰騰白飯上大口享用！",
        "highlights": ["登日本現存十二天守之一「宇和島城」俯瞰宇和海", "大啖愛媛必吃極品生魚拌飯「宇和島鯛魚飯」", "漫步紫藤花瀑垂落池面的伊達家名園「天赦園」"],
        "access": "JR 予讚線終點「宇和島站」步行約 15 分鐘至登山口", "bestSeason": "4 月下旬天赦園白紫藤花開、四季皆宜", "hours": "天守閣 09:00–16:00（夏季至 17:00）",
        "wikiTitle": "Uwajima Castle", "commonsQuery": "Uwajima Castle Ehime Japan"
    },

    # === 39 高知 (+2 -> 3) ===
    {
        "id": "kochi-castle-hirome", "prefCode": "39", "municipalityCode": "39201", "municipalityName": "高知市",
        "name": "高知城・弘人市場與桂濱坂本龍馬", "nameJa": "高知城・ひろめ市場・桂浜", "category": "歷史文化",
        "tagline": "唯一天守與本丸御殿雙雙現存的名城、稻草現炙鰹魚與太平洋桂濱",
        "description": "高知城是全日本唯一同時完整保留江戶原裝天守與本丸御殿的奇蹟名城，被列為國家重要文化財。走下城門步行 3 分鐘即抵號稱「高知人的大客廳」的熱鬧美食廣場「弘人市場」，親眼看師傅用熊熊稻草火焰現場炙燒表皮微焦、入口即化的「炙烤鰹魚半敲燒（カツオのたたき）」！\n\n市南端的「桂濱」松林月牙海灘上，維新英雄坂本龍馬銅像正豪邁遠望無垠太平洋。",
        "highlights": ["探訪全日本唯一天守＋本丸御殿雙現存的「高知城」", "弘人市場大啖現點稻草炙燒鰹魚半敲燒配冰涼生啤", "造訪弓形海灘「桂濱」與高達 13.5 公尺坂本龍馬銅像"],
        "access": "路面電車「高知城前」步行 5 分鐘；桂濱自高知站搭 MY 遊巴士約 30 分鐘", "bestSeason": "全年皆宜（春秋季「初鰹／回鰹」最肥美）", "hours": "高知城 09:00–17:00；弘人市場 10:00–23:00",
        "wikiTitle": "Kōchi Castle", "commonsQuery": "Kochi Castle Katsurahama Japan"
    },
    {
        "id": "kochi-ryugado-anpanman", "prefCode": "39", "municipalityCode": "39212", "municipalityName": "香美市",
        "name": "龍河洞鐘乳洞與麵包超人博物館", "nameJa": "龍河洞・アンパンマンミュージアム", "category": "自然風景",
        "tagline": "日本三大鐘乳洞 1.75 億年奇岩秘境與柳瀨嵩故鄉可愛麵包超人館",
        "description": "與秋芳洞、龍泉洞並列「日本三大鐘乳洞」的龍河洞歷經 1.75 億年形成，洞內不僅有壯麗的 11 公尺「天降石」與奇幻投影光雕，更珍藏著兩千年前彌生時代穴居先民留下的「神之壺」——陶壺已被鐘乳石包裹融為一體，世界罕見！\n\n同市亦是《麵包超人》作者柳瀨嵩故鄉，「香美市立柳瀨嵩紀念館」色彩繽紛的繪本原畫與巨型石像讓大小朋友重拾童心。",
        "highlights": ["探訪日本三大鐘乳洞「龍河洞」與兩千年奇觀「神之壺」", "挑戰換裝頭燈爬行泥道的冒險路線（需預約）", "朝聖《麵包超人》作者故鄉「柳瀨嵩紀念館」"],
        "access": "JR「土佐山田站」搭土佐電交通巴士約 20 分鐘至龍河洞", "bestSeason": "全年皆宜（洞內四季涼爽恆溫）", "hours": "08:30–17:00（冬季至 16:30）",
        "wikiTitle": "Ryūgadō Cave", "commonsQuery": "Ryugado Cave Kochi Japan"
    },

    # === 40 福岡 (+3 -> 6) ===
    {
        "id": "fukuoka-itoshima", "prefCode": "40", "municipalityCode": "40230", "municipalityName": "糸島市",
        "name": "糸島・櫻井二見浦夫婦岩白色鳥居", "nameJa": "糸島・桜井二見ヶ浦", "category": "海島秘境",
        "tagline": "福岡最夯海景咖啡聚落！玄界灘純白海上鳥居與椰子樹鞦韆",
        "description": "距離福岡市中心僅約 40 分鐘車程的「糸島半島」，是九州年輕旅人最愛的海濱度假天堂！最著名的地標「櫻井二見浦」以潔白無瑕的海上大鳥居框住以大注連繩相連的「夫婦岩」，夕陽西沉於雙岩之間的畫面浪漫至極。\n\n沿著西海岸「Sunset Road」雲集海景咖啡館、手工甜點屋、椰子樹海濱鞦韆與鹽布丁名店，處處洋溢夏威夷般的悠閒海風。",
        "highlights": ["打卡玄界灘純白海上鳥居與「夫婦岩」夕陽百選", "串遊人氣海景咖啡館、椰子樹鞦韆與手工花鹽布丁", "造訪日本最大級玄武岩海蝕洞「芥屋大門」遊覽船"],
        "access": "JR 筑肥線「九大學研都市站」轉乘昭和巴士「西之浦線」約 30 分鐘（自駕最推）", "bestSeason": "5–10 月晴朗海景與夏至夕陽最美", "hours": "海岸全天開放；海景咖啡多為 11:00–18:00",
        "wikiTitle": "Itoshima", "commonsQuery": "Sakurai Futamigaura Itoshima Fukuoka"
    },
    {
        "id": "fukuoka-yanagawa-canal", "prefCode": "40", "municipalityCode": "40207", "municipalityName": "柳川市",
        "name": "柳川水鄉遊船與百年蒸籠鰻魚飯", "nameJa": "柳川川下り・うなぎのせいろ蒸し", "category": "歷史文化",
        "tagline": "穿行 470 公里城下町護城河聽船夫吟唱，大啖熱騰騰蒸籠鰻魚飯",
        "description": "素有「九州威尼斯」美譽的柳川市，城內縱橫交錯著長達數百公里的護城河水路。坐上傳統木造「丼子舟（どんこ舟）」，頭戴斗笠的船夫一邊靈巧撐篙穿過垂柳低橋、一邊高歌動聽的日本民謠，約 60 分鐘水鄉漫遊悠然寫意。\n\n下船後必吃三百年歷史的柳川招牌料理「蒸籠鰻魚飯」——將蒲燒鰻魚與醬汁米飯、蛋絲一同入木蒸籠蒸至香氣四溢，入口鬆軟銷魂！",
        "highlights": ["搭傳統木舟穿行水鄉垂柳低橋，聽船夫現場吟唱民謠", "冬季限定暖桌被爐船「こたつ舟」超有特色", "品嚐百年老店「元祖本吉屋」或「若松屋」蒸籠鰻魚飯"],
        "access": "西鐵天神大牟田線特急自福岡天神約 50 分鐘直達「西鐵柳川站」", "bestSeason": "3–4 月櫻花與女兒節「さげもん」、11 月紅葉與冬季暖桌船", "hours": "遊船約 09:00–16:30",
        "wikiTitle": "Yanagawa, Fukuoka", "commonsQuery": "Yanagawa canal boat Fukuoka"
    },
    {
        "id": "fukuoka-tower-momochi", "prefCode": "40", "municipalityCode": "40137", "municipalityName": "福岡市早良區",
        "name": "福岡塔與百道海濱公園", "nameJa": "福岡タワー・シーサイドももち", "category": "城市地標",
        "tagline": "日本最高 234 公尺海濱鏡面高塔與歐風水上婚禮海灘日落",
        "description": "矗立於博多灣畔的「福岡塔」高達 234 公尺，是全日本最高的海濱高塔！塔身由 8,000 面半反射鏡面玻璃拼砌成銳利三角柱，白天映照藍天白雲，入夜則隨四季變換櫻花、銀河、萬聖與聖誕巨型燈飾。\n\n登上 123 公尺展望室俯瞰福岡巨蛋與博多灣，塔下的「百道海濱公園」潔白沙灘與歐式水上建築 Marizon 更是傍晚散步賞日落的絕佳去處。",
        "highlights": ["登 123 公尺高空 360 度飽覽博多灣與福岡璀璨夜景", "漫步百道海濱白沙灘與歐風水上建築「Marizon」", "鄰近福岡軟銀鷹主場「瑞穗 PayPay 巨蛋」與博物館"],
        "access": "博多站或天神搭西鐵巴士約 20–25 分鐘至「福岡塔南口」", "bestSeason": "全年皆宜（黃昏海濱日落與夜間塔身點燈最美）", "hours": "09:30–22:00",
        "wikiTitle": "Fukuoka Tower", "commonsQuery": "Fukuoka Tower Momochi Beach"
    },

    # === 41 佐賀 (+3 -> 4) ===
    {
        "id": "saga-karatsu-castle", "prefCode": "41", "municipalityCode": "41202", "municipalityName": "唐津市",
        "name": "唐津城（舞鶴城）與虹之松原", "nameJa": "唐津城・虹の松原", "category": "歷史文化",
        "tagline": "面臨玄界灘的純白海岬天守與綿延 4.5 公里的百萬株青松海灘",
        "description": "座落於松浦川出海口滿島山上的「唐津城」，因左右延展的「虹之松原」宛如仙鶴展開雙翼而博得「舞鶴城」雅號。登上五層天守展望台，腳下湛藍唐津灣、潔白沙灘與一百萬株青松構成的弧形松林一覽無遺。\n\n鄰近還有「呼子朝市」可品嚐透明脆甜的活造花枝生魚片，以及歷史悠久的唐津燒陶藝與盛大秋祭「唐津宮日節」！",
        "highlights": ["登唐津城天守俯瞰日本三大松原之一「虹之松原」", "驅車穿越 4.5 公里百萬株黑松林蔭與品嚐唐津漢堡", "順遊「呼子港」品嚐晶瑩剔透的現切活花枝生魚片"],
        "access": "JR 筑肥線「唐津站」步行約 20 分鐘或搭巴士 5 分鐘", "bestSeason": "4 月初櫻花與 4 月底城下百年紫藤花開", "hours": "唐津城 09:00–17:00",
        "wikiTitle": "Karatsu Castle", "commonsQuery": "Karatsu Castle Niji no Matsubara Saga"
    },
    {
        "id": "saga-arita-porcelain", "prefCode": "41", "municipalityCode": "41401", "municipalityName": "有田町",
        "name": "有田燒陶瓷老街與陶山神社陶瓷鳥居", "nameJa": "有田内山・陶山神社", "category": "歷史文化",
        "tagline": "日本瓷器發源地四百年古街，獨一無二青花瓷鳥居與穿越神社的火車",
        "description": "17 世紀初日本第一批瓷器在此誕生，使「有田燒」成為享譽歐洲王室的頂級工藝。漫步保留白壁町家與廢棄窯磚砌成「東拜牆（トンバイ塀）」的內山古街，處處是精緻瓷器藝廊與咖啡館。\n\n守護窯工的「陶山神社」更以全球罕見的白底藍彩「青花瓷大鳥居」、陶瓷狛犬與 JR 列車直接從神社參道平交道呼嘯而過的奇特畫面爆紅！",
        "highlights": ["打卡舉世罕見的青花瓷「陶山神社大鳥居」與火車穿社奇景", "漫步古窯磚砌成的「東拜牆」小巷尋寶有田燒食器", "順遊歐風巴洛克宮殿「有田陶瓷公園」茨溫格宮"],
        "access": "JR 佐世保線「上有田站」或「有田站」步行約 15 分鐘", "bestSeason": "4 月底–5 月初日本最大級「有田陶器市」、11 月紅葉", "hours": "街區與神社全天開放",
        "wikiTitle": "Arita, Saga", "commonsQuery": "Tozan Shrine Arita porcelain torii Saga"
    },
    {
        "id": "saga-ureshino-onsen", "prefCode": "41", "municipalityCode": "41209", "municipalityName": "嬉野市",
        "name": "日本三大美肌之湯・嬉野溫泉", "nameJa": "嬉野温泉", "category": "溫泉療癒",
        "tagline": "西九州新幹線直達！如精華液滑潤的美肌名泉、溫泉湯豆腐與嬉野茶",
        "description": "名列「日本三大美肌之湯」的嬉野溫泉，富含碳酸氫鈉的滑溜泉水能溫柔軟化角質，泡完肌膚水潤透亮。隨著西九州新幹線開通「嬉野溫泉站」，從博多或長崎前往變得無比輕鬆！\n\n來到嬉野必吃以弱鹼性溫泉水燉煮、入口如奶酪般融化於乳白湯頭中的招牌「溫泉湯豆腐」，再於現代茶室細品香氣甘醇的百年玉綠茶「嬉野茶」。",
        "highlights": ["泡日本三大美肌之湯，打卡德國哥德風公眾浴場「西博爾德之湯」", "必嚐以溫泉水熬煮至入口即化的道地「嬉野溫泉湯豆腐」", "品嚐五百年傳統香醇「嬉野茶」與茶園景觀茶席體驗"],
        "access": "JR 西九州新幹線「嬉野溫泉站」搭巴士約 5 分鐘至溫泉街", "bestSeason": "全年皆宜（春季採茶季與秋冬泡美肌湯最愜意）", "hours": "西博爾德之湯 06:00–22:00",
        "wikiTitle": "Ureshino Onsen", "commonsQuery": "Ureshino Onsen Saga Japan"
    },

    # === 42 長崎 (+2 -> 4) ===
    {
        "id": "nagasaki-unzen-hell", "prefCode": "42", "municipalityCode": "42213", "municipalityName": "雲仙市",
        "name": "雲仙溫泉地獄與仁田峠纜車", "nameJa": "雲仙地獄・仁田峠", "category": "溫泉療癒",
        "tagline": "白煙瀰漫的火山地熱奇景、九州首座國立公園與漫山杜鵑紅葉",
        "description": "日本最早指定的國立公園之一「雲仙天草國立公園」，核心的「雲仙地獄」由三十餘處滾燙噴氣孔構成，乳白熱煙與硫磺氣息籠罩大地，走在木棧道上甚至能透過免費「足蒸」感受腳底滾燙地熱，別忘了買顆地熱現蒸溫泉蛋配清涼雲仙檸檬水！\n\n搭「雲仙纜車」登上妙見岳可 360 度俯瞰島原半島、有明海與遠方阿蘇連峰。",
        "highlights": ["漫步白煙繚繞的「雲仙地獄」體驗超特別天然地熱足蒸", "搭仁田峠纜車賞 5 月深山霧島杜鵑與 11 月滿山紅葉", "品嚐懷舊名物手烤脆餅「湯煎餅」與雲仙溫泉蛋"],
        "access": "JR「諫早站」搭島鐵巴士約 80 分鐘直達雲仙溫泉", "bestSeason": "5 月杜鵑花海、11 月上中旬紅葉、冬季霧冰奇景", "hours": "雲仙地獄全天開放；纜車 08:30–17:15",
        "wikiTitle": "Unzen Onsen", "commonsQuery": "Unzen Jigoku Onsen Nagasaki"
    },
    {
        "id": "nagasaki-hirado-castle", "prefCode": "42", "municipalityCode": "42207", "municipalityName": "平戶市",
        "name": "平戶城・荷蘭商館與寺院教會同框絕景", "nameJa": "平戸城・平戸ザビエル記念教会", "category": "歷史文化",
        "tagline": "日本最初對西洋開放的異國海港，佛寺瓦頂與哥德教堂尖塔夢幻同框",
        "description": "在長崎出島之前，平戶曾是日本最早與葡萄牙、荷蘭、英國展開大航海貿易的國際海港。城鎮最經典的風景莫過於「寺院與教會同框的坡道」——傳統佛教寺院的瓦頂與翠綠尖塔的「聖方濟沙勿略紀念教堂」和諧共處一幅畫面！\n\n三面環海的「平戶城（龜岡城）」更推出全球罕見的城櫓住宿體驗，城下復原的荷蘭商館與平戶和牛同樣值得一訪。",
        "highlights": ["捕捉日本獨一無二的「佛教寺院與西洋教堂同框」名景", "登三面環海的純白「平戶城」天守與復原 1639 年荷蘭商館", "跨過生月大橋驅車奔馳於懸崖海景「生月夕陽之路」"],
        "access": "松浦鐵道「田平平戶口站」搭巴士約 10 分鐘跨平戶大橋至市區", "bestSeason": "全年皆宜（春秋海風清朗最適合漫步海港）", "hours": "平戶城 08:30–17:30",
        "wikiTitle": "Hirado Castle", "commonsQuery": "Hirado Castle Xavier Church Nagasaki"
    },

    # === 43 熊本 (+2 -> 4) ===
    {
        "id": "kumamoto-kurokawa-onsen", "prefCode": "43", "municipalityCode": "43423", "municipalityName": "南小國町",
        "name": "黑川溫泉（入湯手形秘湯巡禮）", "nameJa": "黒川温泉", "category": "溫泉療癒",
        "tagline": "米其林二星評選！隱身阿蘇山谷的 30 棟黑木古韻露天秘湯村",
        "description": "藏身阿蘇外輪山深邃溪谷中的「黑川溫泉」，全村約 30 家傳統旅館統一採用沉穩黑牆木造與自然植栽，沒有霓虹招牌與大型飯店，宛如隱世桃花源，榮獲米其林綠色指南二星極高評價。\n\n購買一塊杉木製的「入湯手形（泡湯通行證）」，即可自由挑選三間各具特色的洞窟湯、溪流瀑布露天湯或竹林風呂巡禮泡湯，冬季溪上點亮的數百盞竹燈「湯明（湯あかり）」更是絕美。",
        "highlights": ["手握杉木「入湯手形」任選三間秘境露天湯屋巡禮", "12 月–3 月夜間點亮數百顆竹編光球的夢幻「湯明」", "溫泉街品嚐人氣現烤泡芙名店「Patisserie Roku」與馬肉可樂餅"],
        "access": "博多／福岡機場／熊本搭產交九州橫斷高速巴士直達黑川溫泉", "bestSeason": "11 月紅葉與 12–3 月「湯明」竹燈季最夢幻", "hours": "各旅館外來泡湯多為 08:30–21:00",
        "wikiTitle": "Kurokawa Onsen", "commonsQuery": "Kurokawa Onsen Kumamoto Japan"
    },
    {
        "id": "kumamoto-amakusa-dolphins", "prefCode": "43", "municipalityCode": "43215", "municipalityName": "天草市",
        "name": "天草五橋・野生海豚巡航與崎津教會", "nameJa": "天草・崎津集落・イルカウォッチング", "category": "海島秘境",
        "tagline": "全年相遇率 98% 的兩百隻野生海豚海灣，與世界遺產海上漁村教堂",
        "description": "由 120 餘座大小島嶼組成的「天草諸島」，透過優美的天草五橋串聯起如畫海景。天草北端海域長年生息著約兩百隻野生南寬吻海豚，搭船出海相遇機率高達 98%，看著成群海豚貼著船身躍出水面驚喜連連！\n\n南端登錄世界文化遺產的「崎津聚落」則藏有一座直接佇立於海邊漁村、內部竟鋪著日式榻榻米的哥德式「崎津天主堂」，展現九州獨有的潛伏基督徒歷史。",
        "highlights": ["出海近距離邂逅相遇率 98% 的兩百隻野生海豚群", "造訪世界遺產「崎津天主堂」海邊哥德教堂與榻榻米聖殿", "品嚐天草頂級鮮甜車蝦、紫海膽與熊本特產「A 列車」串聯行程"],
        "access": "JR 觀光特急「坐 A 列車去吧」至三角站轉搭天草寶島線高速船或巴士（自駕最推）", "bestSeason": "全年皆可賞海豚（春夏海況平穩最舒適）", "hours": "海豚船每日多班約 10:00–16:00；崎津教會 09:00–17:00",
        "wikiTitle": "Amakusa", "commonsQuery": "Sakitsu Church Amakusa Kumamoto"
    },

    # === 44 大分 (+2 -> 4) ===
    {
        "id": "oita-hita-mameda", "prefCode": "44", "municipalityCode": "44204", "municipalityName": "日田市",
        "name": "九州小京都・日田豆田町與進擊的巨人銅像", "nameJa": "日田豆田町・進撃の巨人", "category": "歷史文化",
        "tagline": "白壁江戶天領老街、《進擊的巨人》作者故鄉水壩銅像與脆香日田炒麵",
        "description": "昔日江戶幕府直轄「天領」重鎮的日田市，保留了白壁土藏與百年醬油釀造、日田木屐老舖連綿的「豆田町」古街，漫步其間盡是濃厚九州小京都韻味。\n\n這裡同時是超人氣動漫《進擊的巨人》作者諫山創的故鄉！在雄偉的大山水壩前矗立著仰望巨牆的「艾連、米卡莎、阿爾敏」童年青銅像，JR 日田站前亦有「里維兵長」銅像，吸引全球動漫迷前來熱血朝聖。",
        "highlights": ["漫步白牆黑瓦江戶老街「豆田町」品嚐現釀醬油與羊羹", "朝聖大山水壩《進擊的巨人》三人組銅像與站前兵長像", "必吃鐵板煎到焦脆彈牙、加入大量豆芽的招牌「日田炒麵」"],
        "access": "JR 特急「由布院之森」直達「日田站」步行約 15 分鐘至豆田町", "bestSeason": "2–3 月天領日田女兒節、秋季千年明燈祭", "hours": "老街與銅像全天開放",
        "wikiTitle": "Hita, Ōita", "commonsQuery": "Mamedamachi Hita Oita Japan"
    },
    {
        "id": "oita-usa-jingu", "prefCode": "44", "municipalityCode": "44211", "municipalityName": "宇佐市",
        "name": "國寶宇佐神宮", "nameJa": "宇佐神宮", "category": "歷史文化",
        "tagline": "全日本四萬座八幡宮總本宮！朱紅國寶八幡造本殿與神聖參拜禮儀",
        "description": "創建於西元 725 年的「宇佐神宮」是遍布全日本逾四萬座八幡神社的總本宮，也是日本「神佛習合」文化發源地。三座並列的鮮豔朱紅國寶本殿採用獨步建築史的「八幡造」雙連屋頂結構，在鬱鬱蔥蔥的原生森林中顯得無比莊嚴華麗。\n\n這裡保留與出雲大社相同的古老「二禮四拍手一禮」參拜方式，走在千年參道上還能尋找隱藏地面的「夫婦石」祈求良緣！",
        "highlights": ["參拜全國四萬座八幡宮總本宮與三座朱紅國寶本殿", "體驗古老神聖的「二禮四拍手一禮」參拜儀式", "探訪神聖菱形池、吳橋與品嚐發源地宇佐脆皮炸雞"],
        "access": "JR 日豐本線「宇佐站」搭大交北部巴士約 10 分鐘至「宇佐八幡」", "bestSeason": "春季櫻花、初夏菱形池蓮花與秋季紅葉", "hours": "06:00–18:00（季節微調）",
        "wikiTitle": "Usa Jingū", "commonsQuery": "Usa Jingu Shrine Oita Japan"
    },

    # === 45 宮崎 (+2 -> 3) ===
    {
        "id": "miyazaki-aoshima", "prefCode": "45", "municipalityCode": "45201", "municipalityName": "宮崎市",
        "name": "青島神社與鬼之洗衣板", "nameJa": "青島神社・鬼の洗濯板", "category": "海島秘境",
        "tagline": "亞熱帶棕櫚蒲葵森林包圍的結緣朱紅海島神社與萬年波狀奇岩",
        "description": "透過彌生橋與陸地相連的「青島」是一座周長僅 1.5 公里的神聖熱帶小島，島上長滿逾 200 種亞熱帶植物與五千株高聳蒲葵，海濱環繞著經海浪長年侵蝕成整齊波浪紋路的天然紀念物「鬼之洗衣板」。\n\n島中央的朱紅「青島神社」正是日本神話「海幸彥與山幸彥」的結緣舞台，穿過宛如熱帶雨林的「祈願古道」體驗投擲土器許願與繽紛心願結繩，洋溢濃郁南國度假風情。",
        "highlights": ["退潮時漫步壯觀天然波狀海岸「鬼之洗衣板」", "走進亞熱帶叢林中的朱紅「青島神社」祈求戀愛良緣", "品嚐宮崎元祖南蠻炸雞、地頭雞炭火燒與太陽之子芒果"],
        "access": "JR 日南線「青島站」步行約 10 分鐘", "bestSeason": "全年溫暖如南國（退潮時鬼之洗衣板最清晰）", "hours": "06:00–日落",
        "wikiTitle": "Aoshima, Miyazaki", "commonsQuery": "Aoshima Shrine Miyazaki Japan"
    },
    {
        "id": "miyazaki-udo-jingu-sunmesse", "prefCode": "45", "municipalityCode": "45204", "municipalityName": "日南市",
        "name": "鵜戶神宮海蝕洞本殿與日南太陽花園摩艾像", "nameJa": "鵜戸神宮・サンメッセ日南", "category": "海島秘境",
        "tagline": "建於太平洋海崖洞窟內的朱紅絕景神社與全球唯一復活節島授權摩艾",
        "description": "沿著絕美的日南海岸南下，首屈一指的奇景便是「鵜戶神宮」——沿石階向下步入直接開鑿於太平洋斷崖海蝕洞內的朱紅本殿，海風怒濤近在咫尺！旅人必買五顆「運玉」小石子（男用左手、女用右手）向海崖龜石凹槽投擲許願，趣味十足。\n\n車程 5 分鐘的「日南太陽花園」更聳立著全球唯一獲復活節島長老會正式授權復刻的七尊巨型「摩艾石像」，背對蔚藍日向灘超級好拍！",
        "highlights": ["步入太平洋海蝕懸崖洞窟參拜朱紅「鵜戶神宮」並投擲運玉", "與全球唯一復活節島官方授權的七尊巨型摩艾石像合影", "順遊九州小京都「飫肥城下町」邊逛邊吃厚蛋燒"],
        "access": "JR「宮崎站」搭宮崎交通巴士約 75 分鐘（沿日南海岸自駕最暢快）", "bestSeason": "四季晴朗海景皆極夢幻", "hours": "鵜戶神宮 06:00–18:00；太陽花園 09:30–17:00（週三休）",
        "wikiTitle": "Udo-jingū", "commonsQuery": "Udo Jingu Sun Messe Nichinan Miyazaki"
    },

    # === 46 鹿兒島 (+2 -> 4) ===
    {
        "id": "ibusuki-sand-bath", "prefCode": "46", "municipalityCode": "46210", "municipalityName": "指宿市",
        "name": "指宿天然砂蒸溫泉與開聞岳・西大山站", "nameJa": "指宿砂むし温泉・西大山駅", "category": "溫泉療癒",
        "tagline": "全球罕見 300 年歷史海濱熱砂浴、薩摩富士與 JR 日本最南端幸福黃郵筒",
        "description": "薩摩半島最南端的指宿以擁有 300 年歷史的「天然砂蒸溫泉」聞名世界！換上浴衣躺臥於被地下溫泉加熱至 50 多度的黑砂海灘上，工作人員為您覆蓋上溫熱厚實的溫泉砂，短短 10 分鐘便大汗淋漓、通體舒暢，排毒效果號稱一般溫泉數倍。\n\n順遊 JR 日本最南端無人車站「西大山站」，打卡象徵傳遞幸福的鮮黃色郵筒與正後方優美圓錐形的「薩摩富士」開聞岳！",
        "highlights": ["體驗世界罕見的「砂樂會館」海岸天然熱砂浴", "打卡 JR 最南端「西大山站」黃色幸福郵筒與薩摩富士同框", "搭黑白撞色人氣觀光特急「指宿之玉手箱號」沿錦江灣南下"],
        "access": "JR 特急「指宿之玉手箱」直達「指宿站」搭巴士約 5 分鐘至砂樂會館", "bestSeason": "全年溫暖（1 月就能欣賞油菜花田映開聞岳）", "hours": "砂樂會館 08:30–20:30",
        "wikiTitle": "Ibusuki, Kagoshima", "commonsQuery": "Ibusuki Kaimondake Nishi-Oyama Kagoshima"
    },
    {
        "id": "kirishima-shrine", "prefCode": "46", "municipalityCode": "46218", "municipalityName": "霧島市",
        "name": "國寶霧島神宮與霧島溫泉鄉", "nameJa": "国宝 霧島神宮", "category": "歷史文化",
        "tagline": "天孫降臨神話聖地「西日本日光」、華麗朱紅國寶殿堂與硫磺秘湯",
        "description": "獲指定為日本國寶的「霧島神宮」坐落於高千穗峰苍鬱巨杉森林之中，祭祀日本建國神話天孫降臨主角瓊瓊杵尊。朱紅漆面搭配金箔精雕龍柱與繽紛彩繪的本殿華美絕倫，被盛讚為「西日本日光東照宮」。\n\n神宮境內樹齡 800 年的巨木「御神木」靈氣逼人；參拜後直奔鄰近煙霧蒸騰的「霧島溫泉鄉」，一邊眺望櫻島與錦江灣一邊享受乳白硫磺暖湯！",
        "highlights": ["瞻仰華美朱紅與金箔彩繪的國寶「霧島神宮」本殿", "參拜 800 年御神木與尋找樹枝間隱藏的小神明雕刻", "順遊「丸尾瀑布」、霧島藝術之森與享受霧島溫泉鄉"],
        "access": "JR 日豐本線「霧島神宮站」搭鹿兒島交通巴士約 13 分鐘", "bestSeason": "11 月中下旬朱紅殿堂配紅葉絕美、3 月櫻花", "hours": "境內全天開放（授與所 08:00–17:30）",
        "wikiTitle": "Kirishima-jingū", "commonsQuery": "Kirishima Jingu Shrine Kagoshima"
    },

    # === 47 沖繩縣 (+4 -> 9) ===
    {
        "id": "okinawa-american-village", "prefCode": "47", "municipalityCode": "47326", "municipalityName": "北谷町",
        "name": "美國村（美濱海濱小鎮）與日落海灘", "nameJa": "美浜アメリカンビレッジ", "category": "美食街區",
        "tagline": "繽紛美式壁畫海濱街區、絕美東海落日咖啡與璀璨夜間彩燈",
        "description": "坐落於沖繩中部西海岸北谷町的「美濱美國村」，繽紛鮮豔的美式異國建築、街頭藝術彩繪牆、潮流選物店與海景早午餐咖啡廳林立，充滿陽光加州度假氛圍。\n\n傍晚坐在防波堤或「日落海灘」上看夕陽將東海染成橘紅紫霞，入夜後整座小鎮點亮五光十色的霓虹與聖誕風彩燈，並常有週末限定海上煙火，無論白天拍照或夜晚小酌都超有氣氛！",
        "highlights": ["穿梭色彩繽紛的 Depot Island 美式街角與彩繪壁畫打卡", "於海景第一排咖啡廳欣賞沖繩最美西海岸落日", "品嚐沖繩招牌塔可飯、美式漢堡與 Blue Seal 冰淇淋"],
        "access": "那霸巴士總站搭 20／28／120 號巴士約 45 分鐘（自駕約 35 分鐘）", "bestSeason": "全年皆宜（傍晚落日至夜晚點燈氣氛最棒）", "hours": "園區全天；多數店家 10:00–21:00",
        "wikiTitle": "Chatan, Okinawa", "commonsQuery": "American Village Chatan Okinawa"
    },
    {
        "id": "okinawa-kouri-nakijin", "prefCode": "47", "municipalityCode": "47306", "municipalityName": "今歸仁村",
        "name": "古宇利大橋・心形岩與世界遺產今歸仁城跡", "nameJa": "古宇利大橋・今帰仁城跡", "category": "海島秘境",
        "tagline": "馳騁翡翠珊瑚海上的 2 公里跨海大橋、戀人愛心岩與琉球古城櫻花",
        "description": "全長 1,960 公尺的「古宇利大橋」筆直跨越閃耀翡翠藍光的沖繩北部大海，駕車行駛橋上彷彿直接衝進大海與天空之間！登上有「戀之島」美名的古宇利島，不僅能朝聖天然海蝕「心形岩（Heart Rock）」，更必吃排隊名店蒜香爆棚的古宇利蝦蝦飯。\n\n同位於今歸仁村的世界遺產「今歸仁城跡」保留蜿蜒雄偉的琉球石灰岩城牆，每年 1 月下旬便搶先全日本綻放桃紅緋寒櫻！",
        "highlights": ["自駕奔馳 2 公里翡翠「古宇利大橋」與登古宇利海洋塔", "海灘打卡戀人聖地「心形岩」與必吃蒜香古宇利蝦蝦飯", "1 月底–2 月初於世界遺產「今歸仁城跡」賞日本最早夜櫻"],
        "access": "自那霸機場開車經沖繩自動車道約 1 小時 30 分（可與美麗海水族館順遊）", "bestSeason": "4–10 月翡翠海色最閃耀、1 月底–2 月初城跡賞櫻", "hours": "大橋與海灘全天；今歸仁城跡 08:00–18:00",
        "wikiTitle": "Kouri Island", "commonsQuery": "Kouri Bridge Nakijin Castle Okinawa"
    },
    {
        "id": "okinawa-taketomi-island", "prefCode": "47", "municipalityCode": "47381", "municipalityName": "竹富町",
        "name": "竹富島（水牛車紅瓦聚落與星砂海灘）", "nameJa": "竹富島・コンドイ浜", "category": "海島秘境",
        "tagline": "距石垣島僅 10 分鐘船程！純白珊瑚沙巷弄、傳統水牛車三線琴與星砂",
        "description": "從石垣港搭高速船僅需 10 分鐘即達的「竹富島」，完整保存著沖繩最原始純粹的琉球傳統村落風貌：家家戶戶都是紅瓦屋頂配屋簷風獅爺、石垣上盛開豔紅九重葛，潔白珊瑚沙鋪滿寧靜村道。\n\n坐上悠緩前行的傳統「水牛車」，聽著車伕彈奏三線琴吟唱八重山民謠；接著租台單車前往如透明果凍海般的「孔多伊海灘（Kondoi Beach）」與尋找幸運星形沙粒的「皆治星砂海灘」！",
        "highlights": ["搭乘傳統「水牛車」聽三線琴漫遊紅瓦白砂琉球古村", "騎單車暢遊透明淺灘「孔多伊海灘」與「星砂海灘」", "傍晚於西棧橋欣賞八重山海面夢幻落日"],
        "access": "石垣港離島碼頭搭高速船約 10–15 分鐘直達竹富港", "bestSeason": "3–11 月陽光海島最迷人", "hours": "島嶼全天；水牛車約 09:00–16:00",
        "wikiTitle": "Taketomi Island", "commonsQuery": "Taketomi Island Okinawa buffalo red roof"
    },
    {
        "id": "okinawa-cape-zanpa", "prefCode": "47", "municipalityCode": "47324", "municipalityName": "讀谷村",
        "name": "殘波岬純白燈塔與世界遺產座喜味城跡", "nameJa": "残波岬・座喜味城跡", "category": "自然風景",
        "tagline": "30 公尺垂直珊瑚礁斷崖與可登頂的純白燈塔，與夕陽絕美琉球石拱城",
        "description": "位於沖繩本島西岸讀谷村的「殘波岬」，長達兩公里高達 30 公尺的險峻隆起珊瑚礁斷崖迎向東海滔滔白浪，岬角頂端矗立著沖繩本島唯一開放攀登的 31 公尺純白「殘波岬燈塔」，登頂後 360 度遼闊碧海與最後一道落日餘暉盡收眼底。\n\n鄰近的世界遺產「座喜味城跡」擁有沖繩最古老、線條流暢優雅的拱形石城門，同時讀谷村也是沖繩傳統陶器「壺屋燒（やちむん之里）」的藝術聚落。",
        "highlights": ["攀登 99 階直上純白「殘波岬燈塔」俯瞰 30 公尺海蝕斷崖", "打卡琉球名將護佐丸打造的優雅世界遺產「座喜味城跡」", "逛「やちむん之里」紅瓦登窯陶藝村挑選沖繩手工器皿"],
        "access": "自那霸開車約 60 分鐘（可順遊美國村與恩納村）", "bestSeason": "全年皆宜（黃昏東海夕陽最壯觀）", "hours": "殘波岬全天；燈塔 09:30–16:30（夏季至 17:30）",
        "wikiTitle": "Cape Zanpa", "commonsQuery": "Cape Zanpa Zakimi Castle Okinawa"
    },
]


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
            max_w = 840
            if img.width > max_w:
                ratio = max_w / img.width
                img = img.resize((max_w, int(img.height * ratio)), Image.Resampling.LANCZOS)
            img.save(dest, format="JPEG", quality=78, optimize=True)
            return True
        except Exception:
            time.sleep(1.0 * (attempt + 1))
    return False


def _extract_urls(data: dict[str, Any]) -> list[str]:
    pages = list(data.get("query", {}).get("pages", {}).values())
    scored = []
    for p in pages:
        title = p.get("title", "")
        if BAD_TITLE_WORDS.search(title):
            continue
        ii = (p.get("imageinfo") or [{}])[0]
        if ii.get("mime") not in ("image/jpeg", "image/png"):
            continue
        w, h = ii.get("width", 0), ii.get("height", 0)
        if w < 520 or h < 350:
            continue
        aspect = w / max(h, 1)
        if aspect < 0.85 or aspect > 2.6:
            continue
        turl = ii.get("thumburl") or ii.get("url")
        if turl:
            is_landscape = 0 if (1.15 <= aspect <= 2.0) else 1
            scored.append((is_landscape, p.get("index", 99), turl))
    scored.sort(key=lambda x: (x[0], x[1]))
    return [u for _, _, u in scored]


def get_wiki_lead(client: httpx.Client, lang: str, title: str) -> list[str]:
    if not title:
        return []
    data = fetch_json(
        client,
        f"https://{lang}.wikipedia.org/w/api.php",
        {
            "action": "query",
            "format": "json",
            "prop": "pageimages",
            "titles": title,
            "piprop": "thumbnail|name",
            "pithumbsize": 840,
            "redirects": 1,
        },
    )
    out = []
    for p in data.get("query", {}).get("pages", {}).values():
        src = p.get("thumbnail", {}).get("source")
        fname = p.get("pageimage", "")
        if src and not BAD_TITLE_WORDS.search(fname or src):
            out.append(src)
    return out


def get_wiki_embedded(client: httpx.Client, lang: str, title: str) -> list[str]:
    if not title:
        return []
    data = fetch_json(
        client,
        f"https://{lang}.wikipedia.org/w/api.php",
        {
            "action": "query",
            "format": "json",
            "titles": title,
            "generator": "images",
            "gimlimit": 18,
            "prop": "imageinfo",
            "iiprop": "url|size|mime",
            "iiurlwidth": 840,
            "redirects": 1,
        },
    )
    return _extract_urls(data)


def get_commons_search(client: httpx.Client, query: str) -> list[str]:
    if not query:
        return []
    data = fetch_json(
        client,
        "https://commons.wikimedia.org/w/api.php",
        {
            "action": "query",
            "format": "json",
            "generator": "search",
            "gsrnamespace": 6,
            "gsrsearch": f"{query} filetype:bitmap",
            "gsrlimit": 12,
            "prop": "imageinfo",
            "iiprop": "url|size|mime",
            "iiurlwidth": 840,
        },
    )
    return _extract_urls(data)


def process_one(item: dict[str, Any]) -> dict[str, Any]:
    aid = item["id"]
    target = 4
    existing = sorted([p for p in IMG_DIR.glob(f"{aid}_*.jpg") if p.stat().st_size > 4000])
    if len(existing) >= target:
        out = {k: v for k, v in item.items() if k not in ("wikiTitle", "commonsQuery")}
        out["images"] = [f"/assets/images/{p.name}" for p in existing[:target]]
        return out

    saved = [f"/assets/images/{p.name}" for p in existing]
    existing_sizes = {p.stat().st_size for p in existing}
    next_idx = len(existing)

    wiki_en = item.get("wikiTitle", "")
    ja_primary = item["nameJa"].split("・")[0].split("（")[0].strip()
    short_en = " ".join(item.get("commonsQuery", "").split()[:2])

    candidates: list[str] = []
    seen: set[str] = set()

    def add_urls(urls: list[str]) -> None:
        for u in urls:
            key = u.split("/")[-1].split("?")[0].lower()
            if key not in seen:
                seen.add(key)
                candidates.append(u)

    with httpx.Client(http2=False) as client:
        add_urls(get_wiki_lead(client, "en", wiki_en))
        add_urls(get_wiki_lead(client, "ja", ja_primary))
        add_urls(get_wiki_embedded(client, "en", wiki_en))
        if len(candidates) < 6:
            add_urls(get_wiki_embedded(client, "ja", ja_primary))
        if len(candidates) < 8:
            add_urls(get_commons_search(client, short_en))
        if len(candidates) < 8:
            add_urls(get_commons_search(client, ja_primary))
        if len(candidates) < 8:
            add_urls(get_commons_search(client, wiki_en))

        for url in candidates:
            if next_idx >= target:
                break
            dest = IMG_DIR / f"{aid}_{next_idx}.jpg"
            if download_and_save_jpg(client, url, dest):
                sz = dest.stat().st_size
                if sz in existing_sizes:
                    dest.unlink(missing_ok=True)
                    continue
                existing_sizes.add(sz)
                saved.append(f"/assets/images/{dest.name}")
                next_idx += 1
            time.sleep(0.1)

    print(f"[+{aid}] -> {len(saved)} images", flush=True)
    out = {k: v for k, v in item.items() if k not in ("wikiTitle", "commonsQuery")}
    out["images"] = saved
    return out


def main() -> None:
    # Validate all municipality codes against raw TopoJSON
    with open(ROOT / "scripts" / "raw_topo" / "N03-21_210101.json", "r", encoding="utf-8") as f:
        topo = json.load(f)
    valid_codes = {
        str(g["properties"]["N03_007"])
        for g in topo["objects"]["N03-21_210101"]["geometries"]
        if (g.get("properties") or {}).get("N03_007")
    }

    att_path = DATA_DIR / "attractions.json"
    existing_list = json.loads(att_path.read_text(encoding="utf-8"))
    existing_ids = {a["id"] for a in existing_list}

    to_add = [a for a in NEW_ATTRACTIONS if a["id"] not in existing_ids]
    for a in to_add:
        assert a["municipalityCode"] in valid_codes, f"Bad municipalityCode {a['municipalityCode']} on {a['id']}"

    print(f"Existing: {len(existing_list)} | Adding: {len(to_add)} new attractions...", flush=True)

    added: list[dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        for res in ex.map(process_one, to_add):
            added.append(res)

    merged = existing_list + added
    # Sort cleanly by prefecture code, keeping original curated order within each prefecture
    merged.sort(key=lambda a: a["prefCode"])
    att_path.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")

    # Summary stats
    by_pref: dict[str, int] = {}
    for a in merged:
        by_pref[a["prefCode"]] = by_pref.get(a["prefCode"], 0) + 1
    min_pref = min(by_pref.items(), key=lambda x: x[1])
    low_imgs = [(a["id"], len(a.get("images", []))) for a in merged if len(a.get("images", [])) < 3]
    print(
        f"Expansion complete! Total attractions: {len(merged)} across {len(by_pref)} prefectures "
        f"(min per pref = {min_pref}). Low images (<3): {low_imgs}"
    )


if __name__ == "__main__":
    main()
