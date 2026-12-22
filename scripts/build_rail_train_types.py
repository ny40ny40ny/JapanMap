"""Generate data/rail_train_types.json mapping all 607 operating Japan rail lines to their real train service types."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAIL_LINES_PATH = ROOT / "data" / "rail_lines.json"
OUT_PATH = ROOT / "data" / "rail_train_types.json"

# Shorthand constructors: [ja, zh, en, tier, paid]
def S(ja: str, zh: str, en: str, tier: str = "local", paid: int = 0) -> list:
    return [ja, zh, en, tier, paid]

LOCAL = S("普通", "普通", "Local", "local", 0)
KAKUTEI = S("各駅停車", "各站停車", "Local", "local", 0)
RAPID = S("快速", "快速", "Rapid", "rapid", 0)
COMM_RAPID = S("通勤快速", "通勤快速", "Commuter Rapid", "rapid", 0)
SP_RAPID = S("特別快速", "特別快速", "Special Rapid", "exp", 0)
NEW_RAPID = S("新快速", "新快速", "Special Rapid", "exp", 0)
SEMI_EXP = S("準急", "準急", "Semi-Express", "semi", 0)
SEC_SEMI = S("区間準急", "區間準急", "Section Semi-Express", "semi", 0)
EXP = S("急行", "急行", "Express", "exp", 0)
COMM_EXP = S("通勤急行", "通勤急行", "Commuter Express", "exp", 0)
SEC_EXP = S("区間急行", "區間急行", "Section Express", "exp", 0)
RAPID_EXP = S("快速急行", "快速急行", "Rapid Express", "exp", 0)
LTD_FREE = S("特急", "特急", "Limited Express", "ltd", 0)
COMM_LTD_FREE = S("通勤特急", "通勤特急", "Commuter Ltd. Exp.", "ltd", 0)
SEMI_LTD_FREE = S("準特急", "準特急", "Semi Ltd. Exp.", "rapid", 0)
KAITOKU = S("快特", "快特", "Limited Express", "ltd", 0)
RAPID_LTD_FREE = S("快速特急", "快速特急", "Rapid Ltd. Exp.", "ltd", 0)
DIRECT_LTD = S("直通特急", "直通特急", "Through Ltd. Exp.", "ltd", 0)
AIRPORT_EXP = S("空港急行", "機場急行", "Airport Express", "exp", 0)

# Curated map by (operator_substring, line_name_exact) -> list of train services (fastest -> local)
CURATED: dict[tuple[str, str], list[list]] = {
    # ==================== SHINKANSEN (All 9) ====================
    ("東海旅客鉄道", "東海道新幹線"): [
        S("のぞみ", "希望號（のぞみ）", "Nozomi", "shink", 1),
        S("ひかり", "光號（ひかり）", "Hikari", "ltd", 1),
        S("こだま", "回聲號（こだま）", "Kodama", "exp", 1),
    ],
    ("西日本旅客鉄道", "山陽新幹線"): [
        S("のぞみ", "希望號（のぞみ）", "Nozomi", "shink", 1),
        S("みずほ", "瑞穗號（みずほ）", "Mizuho", "shink", 1),
        S("さくら", "櫻花號（さくら）", "Sakura", "ltd", 1),
        S("ひかり", "光號（ひかり）", "Hikari", "ltd", 1),
        S("こだま", "回聲號（こだま）", "Kodama", "exp", 1),
    ],
    ("九州旅客鉄道", "九州新幹線"): [
        S("みずほ", "瑞穗號（みずほ）", "Mizuho", "shink", 1),
        S("さくら", "櫻花號（さくら）", "Sakura", "ltd", 1),
        S("つばめ", "燕子號（つばめ）", "Tsubame", "exp", 1),
    ],
    ("九州旅客鉄道", "西九州新幹線"): [
        S("かもめ", "海鷗號（かもめ）", "Kamome", "shink", 1),
    ],
    ("東日本旅客鉄道", "東北新幹線"): [
        S("はやぶさ", "隼號（はやぶさ）", "Hayabusa", "shink", 1),
        S("はやて", "疾風號（はやて）", "Hayate", "ltd", 1),
        S("こまち", "小町號（こまち）", "Komachi", "shink", 1),
        S("つばさ", "翼號（つばさ）", "Tsubasa", "ltd", 1),
        S("やまびこ", "山彥號（やまびこ）", "Yamabiko", "exp", 1),
        S("なすの", "那須野號（なすの）", "Nasuno", "rapid", 1),
    ],
    ("北海道旅客鉄道", "北海道新幹線"): [
        S("はやぶさ", "隼號（はやぶさ）", "Hayabusa", "shink", 1),
        S("はやて", "疾風號（はやて）", "Hayate", "ltd", 1),
    ],
    ("東日本旅客鉄道", "上越新幹線"): [
        S("とき", "朱鷺號（とき）", "Toki", "shink", 1),
        S("たにがわ", "谷川號（たにがわ）", "Tanigawa", "exp", 1),
    ],
    ("東日本旅客鉄道", "北陸新幹線"): [
        S("かがやき", "光輝號（かがやき）", "Kagayaki", "shink", 1),
        S("はくたか", "白鷹號（はくたか）", "Hakutaka", "ltd", 1),
        S("あさま", "淺間號（あさま）", "Asama", "exp", 1),
    ],
    ("西日本旅客鉄道", "北陸新幹線"): [
        S("かがやき", "光輝號（かがやき）", "Kagayaki", "shink", 1),
        S("はくたか", "白鷹號（はくたか）", "Hakutaka", "ltd", 1),
        S("つるぎ", "劍號（つるぎ）", "Tsurugi", "exp", 1),
    ],

    # ==================== JR HOKKAIDO ====================
    ("北海道旅客鉄道", "函館線"): [
        S("特急北斗", "特急 北斗", "Ltd. Exp. Hokuto", "ltd", 1),
        S("特急ライラック", "特急 丁香（ライラック）", "Ltd. Exp. Lilac", "ltd", 1),
        S("特急カムイ", "特急 神威（カムイ）", "Ltd. Exp. Kamui", "ltd", 1),
        S("特急宗谷・オホーツク", "特急 宗谷／鄂霍次克", "Ltd. Exp. Soya / Okhotsk", "ltd", 1),
        S("快速エアポート", "快速 Airport", "Rapid Airport", "rapid", 0),
        S("区間快速いしかりライナー", "快速／區間快速", "Rapid / Semi-Rapid", "rapid", 0),
        LOCAL,
    ],
    ("北海道旅客鉄道", "千歳線"): [
        S("特急北斗", "特急 北斗", "Ltd. Exp. Hokuto", "ltd", 1),
        S("特急おおぞら・とかち", "特急 大空／十勝", "Ltd. Exp. Ozora / Tokachi", "ltd", 1),
        S("特別快速エアポート", "特別快速 Airport", "Special Rapid Airport", "exp", 0),
        S("快速エアポート", "快速 Airport", "Rapid Airport", "rapid", 0),
        S("区間快速エアポート", "區間快速 Airport", "Semi-Rapid Airport", "semi", 0),
        LOCAL,
    ],
    ("北海道旅客鉄道", "室蘭線"): [
        S("特急北斗", "特急 北斗", "Ltd. Exp. Hokuto", "ltd", 1),
        S("特急すずらん", "特急 鈴蘭（すずらん）", "Ltd. Exp. Suzuran", "ltd", 1),
        LOCAL,
    ],
    ("北海道旅客鉄道", "石勝線"): [
        S("特急おおぞら", "特急 大空（おおぞら）", "Ltd. Exp. Ozora", "ltd", 1),
        S("特急とかち", "特急 十勝（とかち）", "Ltd. Exp. Tokachi", "ltd", 1),
    ],
    ("北海道旅客鉄道", "根室線"): [
        S("特急おおぞら", "特急 大空（おおぞら）", "Ltd. Exp. Ozora", "ltd", 1),
        S("特急とかち", "特急 十勝（とかち）", "Ltd. Exp. Tokachi", "ltd", 1),
        S("快速はなさき・ノサップ", "快速 花咲／納沙布", "Rapid Hanasaki / Nosappu", "rapid", 0),
        LOCAL,
    ],
    ("北海道旅客鉄道", "宗谷線"): [
        S("特急宗谷・サロベツ", "特急 宗谷／佐呂別", "Ltd. Exp. Soya / Sarobetsu", "ltd", 1),
        S("快速なよろ", "快速 名寄", "Rapid Nayoro", "rapid", 0),
        LOCAL,
    ],
    ("北海道旅客鉄道", "石北線"): [
        S("特急オホーツク・大雪", "特急 鄂霍次克／大雪", "Ltd. Exp. Okhotsk / Taisetsu", "ltd", 1),
        S("特別快速きたみ", "特別快速 北見", "Special Rapid Kitami", "rapid", 0),
        LOCAL,
    ],
    ("北海道旅客鉄道", "富良野線"): [
        S("富良野・美瑛ノロッコ号", "觀光列車 富良野美瑛慢車號", "Furano-Biei Norokko", "sight", 0),
        LOCAL,
    ],
    ("北海道旅客鉄道", "釧網線"): [
        S("快速しれとこ摩周号", "快速 知床摩周號", "Rapid Shiretoko Mashu", "rapid", 0),
        S("くしろ湿原ノロッコ号", "觀光列車 釧路濕原慢車號", "Kushiro Shitsugen Norokko", "sight", 0),
        LOCAL,
    ],
    ("北海道旅客鉄道", "海峡線"): [
        S("北海道新幹線（はやぶさ・はやて）", "北海道新幹線（共用區間）", "Hokkaido Shinkansen", "shink", 1),
    ],

    # ==================== JR EAST ====================
    ("東日本旅客鉄道", "山手線"): [
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "東海道線"): [
        S("特急サフィール踊り子", "特急 Saphir 踴子號", "Ltd. Exp. Saphir Odoriko", "sight", 1),
        S("特急踊り子", "特急 踴子號（踊り子）", "Ltd. Exp. Odoriko", "ltd", 1),
        S("特急湘南", "特急 湘南", "Ltd. Exp. Shonan", "ltd", 1),
        S("寝台特急サンライズ瀬戸・出雲", "寢台特急 Sunrise 瀨戶／出雲", "Sleeper Sunrise Seto/Izumo", "sight", 1),
        S("特別快速（湘南新宿ライン）", "特別快速（湘南新宿線）", "Special Rapid (Shonan-Shinjuku)", "exp", 0),
        S("快速ラビット・アクティー", "快速（上野東京線）", "Rapid (Ueno-Tokyo)", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "中央線"): [
        S("特急あずさ・かいじ", "特急 梓號／甲斐路號", "Ltd. Exp. Azusa / Kaiji", "ltd", 1),
        S("特急富士回遊", "特急 富士回遊", "Ltd. Exp. Fuji Excursion", "sight", 1),
        S("通勤特快", "通勤特快", "Commuter Special Rapid", "exp", 0),
        S("中央特快", "中央特快", "Chuo Special Rapid", "exp", 0),
        S("青梅特快", "青梅特快", "Ome Special Rapid", "exp", 0),
        S("通勤快速", "通勤快速", "Commuter Rapid", "rapid", 0),
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "青梅線"): [
        S("特急おうめ", "特急 青梅", "Ltd. Exp. Ome", "ltd", 1),
        S("青梅特快", "青梅特快", "Ome Special Rapid", "exp", 0),
        S("ホリデー快速おくたま", "假日快速 奧多摩", "Holiday Rapid Okutama", "sight", 0),
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "総武線"): [
        S("特急成田エクスプレス", "特急 成田特快（N'EX）", "Narita Express (N'EX)", "ltd", 1),
        S("特急しおさい", "特急 潮騷（しおさい）", "Ltd. Exp. Shiosai", "ltd", 1),
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "横須賀線"): [
        S("特急成田エクスプレス", "特急 成田特快（N'EX）", "Narita Express (N'EX)", "ltd", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "成田線"): [
        S("特急成田エクスプレス", "特急 成田特快（N'EX）", "Narita Express (N'EX)", "ltd", 1),
        S("快速エアポート成田", "快速（總武線直通）", "Rapid", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "京葉線"): [
        S("特急わかしお", "特急 若潮（わかしお）", "Ltd. Exp. Wakashio", "ltd", 1),
        COMM_RAPID,
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "常磐線"): [
        S("特急ひたち", "特急 常陸（ひたち）", "Ltd. Exp. Hitachi", "ltd", 1),
        S("特急ときわ", "特急 常盤（ときわ）", "Ltd. Exp. Tokiwa", "ltd", 1),
        SP_RAPID,
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "東北線"): [
        S("特急日光・きぬがわ", "特急 日光／鬼怒川", "Ltd. Exp. Nikko / Kinugawa", "ltd", 1),
        S("快速ラビット", "快速 Rabbit（宇都宮線）", "Rapid Rabbit", "rapid", 0),
        S("快速（京浜東北線・埼京線）", "快速（京濱東北／埼京／仙台）", "Rapid", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "高崎線"): [
        S("特急草津・四万", "特急 草津・四萬", "Ltd. Exp. Kusatsu/Shima", "ltd", 1),
        S("特急あかぎ", "特急 赤城（あかぎ）", "Ltd. Exp. Akagi", "ltd", 1),
        S("特別快速", "特別快速（湘南新宿線）", "Special Rapid", "exp", 0),
        S("快速アーバン", "快速 Urban", "Rapid Urban", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "赤羽線"): [
        COMM_RAPID,
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "川越線"): [
        COMM_RAPID,
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "横浜線"): [
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "南武線"): [
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "根岸線"): [
        RAPID,
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "武蔵野線"): [
        S("しもうさ号・むさしの号", "下總號／武藏野號", "Shimousa / Musashino", "rapid", 0),
        KAKUTEI,
    ],
    ("東日本旅客鉄道", "伊東線"): [
        S("特急サフィール踊り子", "特急 Saphir 踴子號", "Ltd. Exp. Saphir Odoriko", "sight", 1),
        S("特急踊り子", "特急 踴子號", "Ltd. Exp. Odoriko", "ltd", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "外房線"): [
        S("特急わかしお", "特急 若潮", "Ltd. Exp. Wakashio", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("東日本旅客鉄道", "内房線"): [
        S("特急さざなみ", "特急 漣（さざなみ）", "Ltd. Exp. Sazanami", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("東日本旅客鉄道", "吾妻線"): [
        S("特急草津・四万", "特急 草津・四萬", "Ltd. Exp. Kusatsu/Shima", "ltd", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "篠ノ井線"): [
        S("特急しなの", "特急 信濃（しなの）", "Ltd. Exp. Shinano", "ltd", 1),
        S("特急あずさ", "特急 梓號", "Ltd. Exp. Azusa", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("東日本旅客鉄道", "大糸線"): [
        S("特急あずさ", "特急 梓號（直通）", "Ltd. Exp. Azusa", "ltd", 1),
        S("リゾートビューふるさと", "觀光列車 Resort View 故鄉", "Resort View Furusato", "sight", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "小海線"): [
        S("HIGH RAIL 1375", "觀光列車 HIGH RAIL 1375", "HIGH RAIL 1375", "sight", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "羽越線"): [
        S("特急いなほ", "特急 稻穗（いなほ）", "Ltd. Exp. Inaho", "ltd", 1),
        S("海里", "觀光列車 海里（KAIRI）", "KAIRI Sightseeing Train", "sight", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "奥羽線"): [
        S("山形新幹線つばさ", "山形新幹線 翼號", "Yamagata Shinkansen Tsubasa", "shink", 1),
        S("秋田新幹線こまち", "秋田新幹線 小町號", "Akita Shinkansen Komachi", "shink", 1),
        S("特急つがる・スーパーつがる", "特急 津輕／超級津輕", "Ltd. Exp. Tsugaru", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("東日本旅客鉄道", "田沢湖線"): [
        S("秋田新幹線こまち", "秋田新幹線 小町號", "Akita Shinkansen Komachi", "shink", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "五能線"): [
        S("快速リゾートしらかみ", "觀光快速 Resort 白神號", "Resort Shirakami", "sight", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "磐越西線"): [
        S("SLばんえつ物語", "蒸汽觀光列車 SL磐越物語", "SL Banetsu Monogatari", "sight", 1),
        S("快速あいづ", "快速 會津", "Rapid Aizu", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "仙山線"): [
        RAPID,
        LOCAL,
    ],
    ("東日本旅客鉄道", "仙石線"): [
        S("特別快速・快速（仙石東北ライン）", "仙石東北線 特別快速／快速", "Senseki-Tohoku Rapid", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "信越線"): [
        S("特急しらゆき", "特急 白雪（しらゆき）", "Ltd. Exp. Shirayuki", "ltd", 1),
        S("快速", "快速", "Rapid", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "白新線"): [
        S("特急いなほ", "特急 稻穗", "Ltd. Exp. Inaho", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("東日本旅客鉄道", "上越線"): [
        S("SLぐんま みなかみ", "蒸汽列車 SL群馬水上", "SL Gunma Minakami", "sight", 1),
        LOCAL,
    ],
    ("東日本旅客鉄道", "大湊線"): [
        S("快速しもきた", "快速 下北", "Rapid Shimokita", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "釜石線"): [
        S("快速はまゆり", "快速 濱百合（はまゆり）", "Rapid Hamayuri", "rapid", 0),
        LOCAL,
    ],
    ("東日本旅客鉄道", "花輪線"): [
        LOCAL,
    ],

    # ==================== JR CENTRAL ====================
    ("東海旅客鉄道", "東海道線"): [
        S("特急しらさぎ", "特急 白鷺（しらさぎ）", "Ltd. Exp. Shirasagi", "ltd", 1),
        S("特急ひだ", "特急 飛驒（ひだ）", "Ltd. Exp. Hida", "ltd", 1),
        S("ホームライナー", "Home Liner（指定席）", "Home Liner", "ltd", 1),
        SP_RAPID,
        NEW_RAPID,
        RAPID,
        S("区間快速", "區間快速", "Semi-Rapid", "semi", 0),
        LOCAL,
    ],
    ("東海旅客鉄道", "中央線"): [
        S("特急しなの", "特急 信濃（しなの）", "Ltd. Exp. Shinano", "ltd", 1),
        RAPID,
        S("区間快速", "區間快速", "Semi-Rapid", "semi", 0),
        LOCAL,
    ],
    ("東海旅客鉄道", "高山線"): [
        S("特急ひだ", "特急 飛驒（ひだ）", "Ltd. Exp. Hida", "ltd", 1),
        LOCAL,
    ],
    ("東海旅客鉄道", "関西線"): [
        S("特急南紀", "特急 南紀", "Ltd. Exp. Nanki", "ltd", 1),
        S("快速みえ", "快速 三重（みえ）", "Rapid Mie", "rapid", 0),
        S("区間快速", "區間快速", "Semi-Rapid", "semi", 0),
        LOCAL,
    ],
    ("東海旅客鉄道", "紀勢線"): [
        S("特急南紀", "特急 南紀", "Ltd. Exp. Nanki", "ltd", 1),
        S("快速みえ", "快速 三重", "Rapid Mie", "rapid", 0),
        LOCAL,
    ],
    ("東海旅客鉄道", "参宮線"): [
        S("快速みえ", "快速 三重（直通伊勢鳥羽）", "Rapid Mie", "rapid", 0),
        LOCAL,
    ],
    ("東海旅客鉄道", "身延線"): [
        S("特急ふじかわ", "特急 富士川", "Ltd. Exp. Fujikawa", "ltd", 1),
        LOCAL,
    ],
    ("東海旅客鉄道", "御殿場線"): [
        S("特急ふじさん", "特急 富士山（小田急直通）", "Ltd. Exp. Mt. Fuji", "ltd", 1),
        LOCAL,
    ],
    ("東海旅客鉄道", "飯田線"): [
        S("特急伊那路", "特急 伊那路", "Ltd. Exp. Inaji", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("東海旅客鉄道", "武豊線"): [
        S("区間快速", "區間快速", "Semi-Rapid", "semi", 0),
        LOCAL,
    ],

    # ==================== JR WEST ====================
    ("西日本旅客鉄道", "東海道線"): [
        S("特急サンダーバード", "特急 雷鳥（Thunderbird）", "Ltd. Exp. Thunderbird", "ltd", 1),
        S("特急はるか", "特急 遙號（HARUKA）", "Ltd. Exp. Haruka", "ltd", 1),
        S("特急スーパーはくと", "特急 超級白兔", "Ltd. Exp. Super Hakuto", "ltd", 1),
        S("特急らくラクびわこ", "特急 樂樂琵琶湖", "Ltd. Exp. RakuRaku Biwako", "ltd", 1),
        NEW_RAPID,
        RAPID,
        LOCAL,
    ],
    ("西日本旅客鉄道", "山陽線"): [
        S("特急スーパーはくと・はまかぜ", "特急 超級白兔／濱風", "Ltd. Exp. Super Hakuto / Hamakaze", "ltd", 1),
        S("特急やくも", "特急 八雲（やくも）", "Ltd. Exp. Yakumo", "ltd", 1),
        S("寝台特急サンライズ瀬戸・出雲", "寢台特急 Sunrise", "Sleeper Sunrise", "sight", 1),
        NEW_RAPID,
        RAPID,
        LOCAL,
    ],
    ("西日本旅客鉄道", "大阪環状線"): [
        S("特急はるか・くろしお", "特急 HARUKA／黑潮", "Ltd. Exp. Haruka / Kuroshio", "ltd", 1),
        S("関空・紀州路快速", "關空快速／紀州路快速", "Kanku / Kishuji Rapid", "exp", 0),
        S("大和路快速", "大和路快速", "Yamatoji Rapid", "rapid", 0),
        S("区間快速", "區間快速", "Regional Rapid", "semi", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "関西空港線"): [
        S("特急はるか", "特急 遙號（HARUKA）", "Ltd. Exp. Haruka", "ltd", 1),
        S("関空快速", "關空快速", "Kanku Rapid", "exp", 0),
        S("シャトル", "區間接駁普通", "Shuttle Local", "local", 0),
    ],
    ("西日本旅客鉄道", "阪和線"): [
        S("特急はるか・くろしお", "特急 HARUKA／黑潮", "Ltd. Exp. Haruka / Kuroshio", "ltd", 1),
        S("関空・紀州路快速", "關空快速／紀州路快速", "Kanku / Kishuji Rapid", "exp", 0),
        S("直通快速・区間快速", "直通快速／區間快速", "Direct / Regional Rapid", "rapid", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "紀勢線"): [
        S("特急くろしお", "特急 黑潮（くろしお）", "Ltd. Exp. Kuroshio", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("西日本旅客鉄道", "奈良線"): [
        S("みやこ路快速", "都路快速（みやこ路快速）", "Miyakoji Rapid", "exp", 0),
        RAPID,
        S("区間快速", "區間快速", "Regional Rapid", "semi", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "関西線"): [
        S("特急らくラクやまと", "特急 樂樂大和", "Ltd. Exp. RakuRaku Yamato", "ltd", 1),
        S("大和路快速", "大和路快速", "Yamatoji Rapid", "exp", 0),
        S("直通快速・快速・区間快速", "直通快速／快速／區間快速", "Rapid / Regional Rapid", "rapid", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "湖西線"): [
        S("特急サンダーバード", "特急 雷鳥（敦賀轉乘北陸新幹線）", "Ltd. Exp. Thunderbird", "ltd", 1),
        NEW_RAPID,
        RAPID,
        LOCAL,
    ],
    ("西日本旅客鉄道", "北陸線"): [
        S("特急サンダーバード・しらさぎ", "特急 雷鳥／白鷺", "Ltd. Exp. Thunderbird / Shirasagi", "ltd", 1),
        NEW_RAPID,
        LOCAL,
    ],
    ("西日本旅客鉄道", "福知山線"): [
        S("特急こうのとり", "特急 東方白鸛（こうのとり）", "Ltd. Exp. Kounotori", "ltd", 1),
        S("丹波路快速", "丹波路快速", "Tambaji Rapid", "exp", 0),
        RAPID,
        S("区間快速", "區間快速", "Regional Rapid", "semi", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "山陰線"): [
        S("特急きのさき・はしだて・まいづる", "特急 城崎／橋立／舞鶴", "Ltd. Exp. Kinosaki / Hashidate", "ltd", 1),
        S("特急スーパーまつかぜ・スーパーおき", "特急 超級松風／超級隱岐", "Ltd. Exp. Super Matsukaze / Oki", "ltd", 1),
        S("特急やくも", "特急 八雲", "Ltd. Exp. Yakumo", "ltd", 1),
        RAPID,
        LOCAL,
    ],
    ("西日本旅客鉄道", "伯備線"): [
        S("特急やくも", "特急 八雲（やくも）", "Ltd. Exp. Yakumo", "ltd", 1),
        S("寝台特急サンライズ出雲", "寢台特急 Sunrise 出雲", "Sleeper Sunrise Izumo", "sight", 1),
        LOCAL,
    ],
    ("西日本旅客鉄道", "本四備讃線"): [
        S("特急しおかぜ・南風・うずしお", "特急 潮風／南風／渦潮", "Ltd. Exp. Shiokaze / Nanpu", "ltd", 1),
        S("快速マリンライナー", "快速 Marine Liner", "Rapid Marine Liner", "exp", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "宇野線"): [
        S("特急しおかぜ・南風", "特急 潮風／南風", "Ltd. Exp. Shiokaze / Nanpu", "ltd", 1),
        S("快速マリンライナー", "快速 Marine Liner", "Rapid Marine Liner", "exp", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "おおさか東線"): [
        S("直通快速", "直通快速", "Direct Rapid", "rapid", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "JR東西線"): [
        RAPID,
        S("区間快速", "區間快速", "Regional Rapid", "semi", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "片町線"): [
        RAPID,
        S("区間快速", "區間快速", "Regional Rapid", "semi", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "七尾線"): [
        S("特急能登かがり火", "特急 能登篝火", "Ltd. Exp. Noto Kagaribi", "ltd", 1),
        S("花嫁のれん", "觀光特急 花嫁暖簾", "Hanayome Noren", "sight", 1),
        LOCAL,
    ],
    ("西日本旅客鉄道", "播但線"): [
        S("特急はまかぜ", "特急 濱風（はまかぜ）", "Ltd. Exp. Hamakaze", "ltd", 1),
        LOCAL,
    ],
    ("西日本旅客鉄道", "舞鶴線"): [
        S("特急まいづる", "特急 舞鶴", "Ltd. Exp. Maizuru", "ltd", 1),
        LOCAL,
    ],
    ("西日本旅客鉄道", "山口線"): [
        S("特急スーパーおき", "特急 超級隱岐", "Ltd. Exp. Super Oki", "ltd", 1),
        S("SLやまぐち号", "蒸汽觀光列車 SL山口號", "SL Yamaguchi", "sight", 1),
        LOCAL,
    ],
    ("西日本旅客鉄道", "呉線"): [
        S("観光列車 etSETOra", "觀光列車 etSETOra", "etSETOra", "sight", 1),
        S("快速安芸路ライナー・通勤ライナー", "快速 安藝路／通勤 Liner", "Rapid Akiji Liner", "rapid", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "津山線"): [
        S("快速ことぶき", "快速 壽（ことぶき）", "Rapid Kotobuki", "rapid", 0),
        LOCAL,
    ],
    ("西日本旅客鉄道", "因美線"): [
        S("特急スーパーいなば・スーパーはくと", "特急 超級因幡／超級白兔", "Ltd. Exp. Super Inaba / Hakuto", "ltd", 1),
        LOCAL,
    ],
    ("西日本旅客鉄道", "博多南線"): [
        S("特急（新幹線車両使用）", "特急（新幹線列車行駛）", "Ltd. Exp. (Shinkansen Rolling Stock)", "shink", 1),
    ],
    ("西日本旅客鉄道", "高山線"): [
        S("特急ひだ", "特急 飛驒（富山直通）", "Ltd. Exp. Hida", "ltd", 1),
        LOCAL,
    ],

    # ==================== JR SHIKOKU ====================
    ("四国旅客鉄道", "予讃線"): [
        S("特急しおかぜ", "特急 潮風（しおかぜ）", "Ltd. Exp. Shiokaze", "ltd", 1),
        S("特急いしづち", "特急 石鎚（いしづち）", "Ltd. Exp. Ishizuchi", "ltd", 1),
        S("特急宇和海", "特急 宇和海", "Ltd. Exp. Uwakai", "ltd", 1),
        S("伊予灘ものがたり", "觀光列車 伊予灘物語", "Iyonada Monogatari", "sight", 1),
        S("快速マリンライナー・サンポート", "快速 Marine Liner／Sunport", "Rapid Marine Liner", "rapid", 0),
        LOCAL,
    ],
    ("四国旅客鉄道", "土讃線"): [
        S("特急南風・しまんと", "特急 南風／四萬十", "Ltd. Exp. Nanpu / Shimanto", "ltd", 1),
        S("特急あしずり", "特急 足摺（あしずり）", "Ltd. Exp. Ashizuri", "ltd", 1),
        S("四国まんなか千年ものがたり", "觀光列車 四國正中千年物語", "Shikoku Mannaka Sennen Monogatari", "sight", 1),
        LOCAL,
    ],
    ("四国旅客鉄道", "高徳線"): [
        S("特急うずしお", "特急 渦潮（うずしお）", "Ltd. Exp. Uzushio", "ltd", 1),
        LOCAL,
    ],
    ("四国旅客鉄道", "徳島線"): [
        S("特急剣山", "特急 劍山", "Ltd. Exp. Tsurugisan", "ltd", 1),
        LOCAL,
    ],
    ("四国旅客鉄道", "牟岐線"): [
        S("特急むろと", "特急 室戶", "Ltd. Exp. Muroto", "ltd", 1),
        LOCAL,
    ],
    ("四国旅客鉄道", "本四備讃線"): [
        S("特急しおかぜ・南風", "特急 潮風／南風", "Ltd. Exp. Shiokaze / Nanpu", "ltd", 1),
        S("快速マリンライナー", "快速 Marine Liner", "Rapid Marine Liner", "exp", 0),
        LOCAL,
    ],

    # ==================== JR KYUSHU ====================
    ("九州旅客鉄道", "鹿児島線"): [
        S("特急ソニック", "特急 音速（Sonic）", "Ltd. Exp. Sonic", "ltd", 1),
        S("特急リレーかもめ・みどり・ハウステンボス", "特急 接力海鷗／綠／豪斯登堡", "Ltd. Exp. Relay Kamome / Midori", "ltd", 1),
        S("特急かささぎ・きらめき", "特急 喜鵲／閃耀", "Ltd. Exp. Kasasagi / Kirameki", "ltd", 1),
        RAPID,
        S("区間快速", "區間快速", "Semi-Rapid", "semi", 0),
        LOCAL,
    ],
    ("九州旅客鉄道", "日豊線"): [
        S("特急ソニック", "特急 音速（Sonic）", "Ltd. Exp. Sonic", "ltd", 1),
        S("特急にちりん・ひゅうが・きりしま", "特急 日輪／日向／霧島", "Ltd. Exp. Nichirin / Kirishima", "ltd", 1),
        LOCAL,
    ],
    ("九州旅客鉄道", "久大線"): [
        S("特急ゆふいんの森", "觀光特急 由布院之森", "Ltd. Exp. Yufuin no Mori", "sight", 1),
        S("特急ゆふ", "特急 由布", "Ltd. Exp. Yufu", "ltd", 1),
        LOCAL,
    ],
    ("九州旅客鉄道", "長崎線"): [
        S("特急リレーかもめ・かささぎ", "特急 接力海鷗／喜鵲", "Ltd. Exp. Relay Kamome", "ltd", 1),
        S("特急ふたつ星4047", "觀光特急 雙星 4047", "Two Stars 4047", "sight", 1),
        S("区間快速シーサイドライナー", "快速 Seaside Liner", "Rapid Seaside Liner", "rapid", 0),
        LOCAL,
    ],
    ("九州旅客鉄道", "佐世保線"): [
        S("特急みどり・ハウステンボス", "特急 綠（Midori）／豪斯登堡", "Ltd. Exp. Midori / Huis Ten Bosch", "ltd", 1),
        S("特急リレーかもめ", "特急 接力海鷗", "Ltd. Exp. Relay Kamome", "ltd", 1),
        LOCAL,
    ],
    ("九州旅客鉄道", "大村線"): [
        S("特急ふたつ星4047", "觀光特急 雙星 4047", "Two Stars 4047", "sight", 1),
        S("快速シーサイドライナー", "快速 Seaside Liner", "Rapid Seaside Liner", "rapid", 0),
        LOCAL,
    ],
    ("九州旅客鉄道", "豊肥線"): [
        S("特急あそぼーい！", "觀光特急 阿蘇男孩！（ASO BOY!）", "Ltd. Exp. Aso Boy!", "sight", 1),
        S("特急九州横断特急", "特急 九州橫斷特急", "Ltd. Exp. Trans-Kyushu", "ltd", 1),
        LOCAL,
    ],
    ("九州旅客鉄道", "指宿枕崎線"): [
        S("特急指宿のたまて箱", "觀光特急 指宿之玉手箱", "Ltd. Exp. Ibusuki no Tamatebako", "sight", 1),
        S("快速なのはな", "快速 菜之花（なのはな）", "Rapid Nanohana", "rapid", 0),
        LOCAL,
    ],
    ("九州旅客鉄道", "三角線"): [
        S("特急A列車で行こう", "觀光特急 坐A列車去吧", "Ltd. Exp. A-Train", "sight", 1),
        LOCAL,
    ],
    ("九州旅客鉄道", "日南線"): [
        S("特急海幸山幸", "觀光特急 海幸山幸", "Ltd. Exp. Umisachi Yamasachi", "sight", 1),
        S("快速日南マリーン号", "快速 日南 Marine 號", "Rapid Nichinan Marine", "rapid", 0),
        LOCAL,
    ],
    ("九州旅客鉄道", "宮崎空港線"): [
        S("特急にちりん・ひゅうが", "特急 日輪／日向（乘車券即可搭乘區間）", "Ltd. Exp. Nichirin / Hyuga", "ltd", 0),
        LOCAL,
    ],
    ("九州旅客鉄道", "筑肥線"): [
        RAPID,
        LOCAL,
    ],
    ("九州旅客鉄道", "篠栗線"): [
        S("特急かいおう", "特急 魁皇", "Ltd. Exp. Kaio", "ltd", 1),
        RAPID,
        LOCAL,
    ],

    # ==================== SUBWAYS WITH EXPRESS / RAPID ====================
    ("東京地下鉄", "5号線東西線"): [
        RAPID,
        COMM_RAPID,
        KAKUTEI,
    ],
    ("東京地下鉄", "13号線副都心線"): [
        S("Fライナー急行", "F Liner 急行", "F-Liner Express", "exp", 0),
        S("S-TRAIN", "S-TRAIN（指定席）", "S-TRAIN (Reserved)", "ltd", 1),
        EXP,
        COMM_EXP,
        KAKUTEI,
    ],
    ("東京地下鉄", "8号線有楽町線"): [
        S("S-TRAIN", "S-TRAIN（指定席）", "S-TRAIN (Reserved)", "ltd", 1),
        KAKUTEI,
    ],
    ("東京地下鉄", "9号線千代田線"): [
        S("特急ロマンスカー（直通）", "小田急浪漫特快（直通）", "Odakyu Romancecar", "ltd", 1),
        KAKUTEI,
    ],
    ("東京地下鉄", "2号線日比谷線"): [
        S("THライナー", "TH Liner（指定席）", "TH Liner (Reserved)", "ltd", 1),
        KAKUTEI,
    ],
    ("東京都", "10号線新宿線"): [
        EXP,
        KAKUTEI,
    ],
    ("東京都", "1号線浅草線"): [
        S("エアポート快特", "機場快特（Airport 快特）", "Airport Ltd. Exp.", "ltd", 0),
        KAITOKU,
        S("アクセス特急", "Access 特急", "Access Express", "ltd", 0),
        LTD_FREE,
        EXP,
        LOCAL,
    ],
    ("横浜市", "1号線"): [
        RAPID,
        LOCAL,
    ],
    ("横浜市", "3号線"): [
        RAPID,
        LOCAL,
    ],
    ("福岡市", "1号線(空港線)"): [
        S("快速（JR筑肥線直通）", "快速（JR直通）", "Rapid (JR Through)", "rapid", 0),
        LOCAL,
    ],

    # ==================== MAJOR PRIVATE RAILWAYS — KANTO ====================
    ("京成電鉄", "成田空港線"): [
        S("スカイライナー", "Skyliner（全車指定席）", "Skyliner", "shink", 1),
        S("アクセス特急", "Access 特急", "Access Express", "ltd", 0),
    ],
    ("京成電鉄", "本線"): [
        S("スカイライナー・モーニングライナー", "Skyliner／Morning Liner", "Skyliner / Liner", "shink", 1),
        S("アクセス特急", "Access 特急", "Access Express", "ltd", 0),
        RAPID_LTD_FREE,
        LTD_FREE,
        COMM_LTD_FREE,
        RAPID,
        LOCAL,
    ],
    ("京成電鉄", "押上線"): [
        S("アクセス特急", "Access 特急", "Access Express", "ltd", 0),
        RAPID_LTD_FREE,
        LTD_FREE,
        COMM_LTD_FREE,
        RAPID,
        LOCAL,
    ],
    ("京浜急行電鉄", "本線"): [
        S("モーニング・イブニング・ウィング", "Wing 號（座席指定）", "Wing (Reserved)", "ltd", 1),
        S("エアポート快特", "機場快特", "Airport Ltd. Exp.", "ltd", 0),
        KAITOKU,
        LTD_FREE,
        EXP,
        LOCAL,
    ],
    ("京浜急行電鉄", "空港線"): [
        S("エアポート快特", "機場快特（直達羽田機場）", "Airport Ltd. Exp.", "ltd", 0),
        KAITOKU,
        LTD_FREE,
        EXP,
        LOCAL,
    ],
    ("京浜急行電鉄", "久里浜線"): [
        S("ウィング号", "Wing 號（座席指定）", "Wing (Reserved)", "ltd", 1),
        KAITOKU,
        LTD_FREE,
        LOCAL,
    ],
    ("京浜急行電鉄", "逗子線"): [
        LTD_FREE,
        EXP,
        LOCAL,
    ],
    ("京王電鉄", "京王線"): [
        S("京王ライナー", "京王 Liner（座席指定）", "Keio Liner (Reserved)", "ltd", 1),
        S("Mt.TAKAO号", "Mt.TAKAO 號（高尾山直達）", "Mt. TAKAO (Reserved)", "sight", 1),
        LTD_FREE,
        EXP,
        SEC_EXP,
        RAPID,
        KAKUTEI,
    ],
    ("京王電鉄", "相模原線"): [
        S("京王ライナー", "京王 Liner（座席指定）", "Keio Liner (Reserved)", "ltd", 1),
        LTD_FREE,
        EXP,
        SEC_EXP,
        RAPID,
        KAKUTEI,
    ],
    ("京王電鉄", "高尾線"): [
        S("Mt.TAKAO号", "Mt.TAKAO 號（座席指定）", "Mt. TAKAO (Reserved)", "sight", 1),
        LTD_FREE,
        EXP,
        RAPID,
        KAKUTEI,
    ],
    ("京王電鉄", "井の頭線"): [
        EXP,
        KAKUTEI,
    ],
    ("小田急電鉄", "小田原線"): [
        S("特急ロマンスカー", "特急 浪漫特快（Romancecar）", "Ltd. Exp. Romancecar", "shink", 1),
        RAPID_EXP,
        EXP,
        COMM_EXP,
        SEMI_EXP,
        COMM_RAPID,
        KAKUTEI,
    ],
    ("小田急電鉄", "江ノ島線"): [
        S("特急ロマンスカー（えのしま）", "特急 浪漫特快（江之島）", "Ltd. Exp. Romancecar", "shink", 1),
        RAPID_EXP,
        EXP,
        KAKUTEI,
    ],
    ("小田急電鉄", "多摩線"): [
        EXP,
        COMM_EXP,
        KAKUTEI,
    ],
    ("東急電鉄", "東横線"): [
        S("S-TRAIN", "S-TRAIN（指定席）", "S-TRAIN (Reserved)", "ltd", 1),
        S("Fライナー特急", "F Liner 特急", "F-Liner Ltd. Exp.", "ltd", 0),
        LTD_FREE,
        COMM_LTD_FREE,
        EXP,
        KAKUTEI,
    ],
    ("東急電鉄", "田園都市線"): [
        EXP,
        SEMI_EXP,
        KAKUTEI,
    ],
    ("東急電鉄", "大井町線"): [
        EXP,
        KAKUTEI,
    ],
    ("東急電鉄", "目黒線"): [
        EXP,
        KAKUTEI,
    ],
    ("東急電鉄", "東急新横浜線"): [
        EXP,
        KAKUTEI,
    ],
    ("東武鉄道", "日光線"): [
        S("スペーシアX", "特急 SPACIA X（日光・鬼怒川）", "Ltd. Exp. SPACIA X", "shink", 1),
        S("特急スペーシア・リバティけごん", "特急 SPACIA／Revaty 華嚴", "Ltd. Exp. Spacia / Revaty", "ltd", 1),
        EXP,
        SEC_EXP,
        SEMI_EXP,
        SEC_SEMI,
        LOCAL,
    ],
    ("東武鉄道", "鬼怒川線"): [
        S("スペーシアX・リバティきぬ", "特急 SPACIA X／Revaty 鬼怒", "Ltd. Exp. SPACIA X / Revaty", "shink", 1),
        S("SL大樹", "蒸汽觀光列車 SL大樹", "SL Taiju", "sight", 1),
        EXP,
        LOCAL,
    ],
    ("東武鉄道", "伊勢崎線"): [
        S("特急りょうもう・リバティりょうもう", "特急 兩毛（りょうもう）", "Ltd. Exp. Ryomo", "ltd", 1),
        S("スペーシアX・けごん（直通）", "特急 SPACIA X／華嚴（日光直通）", "Ltd. Exp. SPACIA X / Kegon", "shink", 1),
        S("THライナー", "TH Liner（座席指定）", "TH Liner", "ltd", 1),
        EXP,
        SEC_EXP,
        SEMI_EXP,
        SEC_SEMI,
        LOCAL,
    ],
    ("東武鉄道", "東上本線"): [
        S("TJライナー", "TJ Liner（座席指定）", "TJ Liner (Reserved)", "ltd", 1),
        S("川越特急", "川越特急（免特急券）", "Kawagoe Ltd. Exp.", "ltd", 0),
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("東武鉄道", "野田線"): [
        EXP,
        SEC_EXP,
        LOCAL,
    ],
    ("西武鉄道", "池袋線"): [
        S("特急ラビュー（ちちぶ・むさし）", "特急 Laview（秩父／武藏）", "Ltd. Exp. Laview", "shink", 1),
        S("S-TRAIN", "S-TRAIN（指定席）", "S-TRAIN (Reserved)", "ltd", 1),
        S("Fライナー快速急行", "F Liner 快速急行", "F-Liner Rapid Exp.", "exp", 0),
        EXP,
        COMM_EXP,
        RAPID,
        SEMI_EXP,
        COMM_RAPID,
        KAKUTEI,
    ],
    ("西武鉄道", "西武秩父線"): [
        S("特急ラビュー（ちちぶ）", "特急 Laview（秩父）", "Ltd. Exp. Laview", "shink", 1),
        S("S-TRAIN", "S-TRAIN（週末指定席）", "S-TRAIN", "ltd", 1),
        S("西武 旅するレストラン 52席の至福", "觀光餐車 52席的至福", "52 Seats of Happiness", "sight", 1),
        KAKUTEI,
    ],
    ("西武鉄道", "新宿線"): [
        S("特急小江戸（レッドアロー）", "特急 小江戶（川越直達）", "Ltd. Exp. Koedo", "ltd", 1),
        S("拝島ライナー", "拜島 Liner（座席指定）", "Haijima Liner", "ltd", 1),
        COMM_EXP,
        EXP,
        SEMI_EXP,
        KAKUTEI,
    ],
    ("西武鉄道", "拝島線"): [
        S("拝島ライナー", "拜島 Liner（座席指定）", "Haijima Liner", "ltd", 1),
        EXP,
        SEMI_EXP,
        KAKUTEI,
    ],
    ("相模鉄道", "相鉄本線"): [
        LTD_FREE,
        COMM_LTD_FREE,
        COMM_EXP,
        RAPID,
        KAKUTEI,
    ],
    ("相模鉄道", "相鉄いずみ野線"): [
        LTD_FREE,
        COMM_LTD_FREE,
        COMM_EXP,
        RAPID,
        KAKUTEI,
    ],
    ("相模鉄道", "相鉄新横浜線"): [
        LTD_FREE,
        KAKUTEI,
    ],
    ("首都圏新都市鉄道", "常磐新線"): [
        RAPID,
        COMM_RAPID,
        S("区間快速", "區間快速", "Semi-Rapid", "semi", 0),
        LOCAL,
    ],
    ("横浜高速鉄道", "みなとみらい21線"): [
        S("S-TRAIN", "S-TRAIN（指定席）", "S-TRAIN (Reserved)", "ltd", 1),
        S("Fライナー特急", "F Liner 特急", "F-Liner Ltd. Exp.", "ltd", 0),
        LTD_FREE,
        COMM_LTD_FREE,
        EXP,
        KAKUTEI,
    ],
    ("北総鉄道", "北総線"): [
        S("スカイライナー（通過）", "Skyliner（京成直通）", "Skyliner", "shink", 1),
        S("アクセス特急", "Access 特急", "Access Express", "ltd", 0),
        LTD_FREE,
        EXP,
        LOCAL,
    ],
    ("富士山麓電気鉄道", "大月線"): [
        S("特急富士回遊", "特急 富士回遊（新宿直達）", "Ltd. Exp. Fuji Excursion", "sight", 1),
        S("フジサン特急・富士山ビュー特急", "富士山特急／富士山景觀特急", "Fujisan / View Express", "sight", 1),
        LOCAL,
    ],
    ("富士山麓電気鉄道", "河口湖線"): [
        S("特急富士回遊", "特急 富士回遊（直達河口湖）", "Ltd. Exp. Fuji Excursion", "sight", 1),
        S("フジサン特急・富士山ビュー特急", "富士山特急／富士山景觀特急", "Fujisan / View Express", "sight", 1),
        LOCAL,
    ],
    ("伊豆急行", "伊豆急行線"): [
        S("特急サフィール踊り子", "特急 Saphir 踴子號", "Ltd. Exp. Saphir Odoriko", "sight", 1),
        S("特急踊り子", "特急 踴子號", "Ltd. Exp. Odoriko", "ltd", 1),
        S("リゾート21（キンメ電車・黒船電車）", "Resort 21 觀景普通車", "Resort 21", "sight", 0),
        LOCAL,
    ],

    # ==================== MAJOR PRIVATE RAILWAYS — CHUBU (MEITETSU) ====================
    ("名古屋鉄道", "空港線"): [
        S("ミュースカイ", "μ-SKY（全車特別車・中部國際機場）", "μ-SKY (First Class)", "shink", 1),
        LTD_FREE,
        SEMI_EXP,
    ],
    ("名古屋鉄道", "常滑線"): [
        S("ミュースカイ", "μ-SKY（全車特別車）", "μ-SKY", "shink", 1),
        LTD_FREE,
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("名古屋鉄道", "名古屋本線"): [
        S("ミュースカイ", "μ-SKY（全車特別車）", "μ-SKY", "shink", 1),
        RAPID_LTD_FREE,
        LTD_FREE,
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("名古屋鉄道", "犬山線"): [
        S("ミュースカイ", "μ-SKY（全車特別車）", "μ-SKY", "shink", 1),
        RAPID_LTD_FREE,
        LTD_FREE,
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("名古屋鉄道", "河和線"): [
        LTD_FREE,
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("名古屋鉄道", "瀬戸線"): [
        EXP,
        SEMI_EXP,
        LOCAL,
    ],

    # ==================== MAJOR PRIVATE RAILWAYS — KANSAI ====================
    ("近畿日本鉄道", "大阪線"): [
        S("特急ひのとり", "名阪特急 火之鳥（Hinotori）", "Ltd. Exp. Hinotori", "shink", 1),
        S("観光特急しまかぜ", "觀光特急 島風（Shimakaze）", "Ltd. Exp. Shimakaze", "sight", 1),
        S("近鉄特急（アーバンライナー等）", "近鐵特急（Urban Liner 等）", "Kintetsu Ltd. Exp.", "ltd", 1),
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        SEC_SEMI,
        LOCAL,
    ],
    ("近畿日本鉄道", "名古屋線"): [
        S("特急ひのとり", "名阪特急 火之鳥（Hinotori）", "Ltd. Exp. Hinotori", "shink", 1),
        S("観光特急しまかぜ", "觀光特急 島風（Shimakaze）", "Ltd. Exp. Shimakaze", "sight", 1),
        S("近鉄特急（アーバンライナー・伊勢志摩ライナー）", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("近畿日本鉄道", "奈良線"): [
        S("観光特急あをによし", "觀光特急 青丹吉（Aoniyoshi）", "Ltd. Exp. Aoniyoshi", "sight", 1),
        S("近鉄特急", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        SEC_SEMI,
        LOCAL,
    ],
    ("近畿日本鉄道", "難波線"): [
        S("特急ひのとり・しまかぜ・あをによし", "特急 火之鳥／島風／青丹吉", "Hinotori / Shimakaze / Aoniyoshi", "shink", 1),
        S("近鉄特急", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        SEC_SEMI,
        LOCAL,
    ],
    ("近畿日本鉄道", "京都線"): [
        S("観光特急しまかぜ・あをによし", "觀光特急 島風／青丹吉", "Shimakaze / Aoniyoshi", "sight", 1),
        S("近鉄特急", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("近畿日本鉄道", "橿原線"): [
        S("観光特急しまかぜ・あをによし", "觀光特急 島風／青丹吉", "Shimakaze / Aoniyoshi", "sight", 1),
        S("近鉄特急", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        EXP,
        LOCAL,
    ],
    ("近畿日本鉄道", "南大阪線"): [
        S("観光特急青の交響曲", "觀光特急 青之交響曲（Blue Symphony）", "Blue Symphony", "sight", 1),
        S("近鉄特急（さくらライナー）", "近鐵特急（櫻花 Liner）", "Kintetsu Ltd. Exp.", "ltd", 1),
        EXP,
        SEC_EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("近畿日本鉄道", "吉野線"): [
        S("観光特急青の交響曲", "觀光特急 青之交響曲", "Blue Symphony", "sight", 1),
        S("近鉄特急", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        EXP,
        LOCAL,
    ],
    ("近畿日本鉄道", "山田線"): [
        S("観光特急しまかぜ", "觀光特急 島風（Shimakaze）", "Ltd. Exp. Shimakaze", "sight", 1),
        S("近鉄特急（伊勢志摩ライナー等）", "近鐵特急（伊勢志摩 Liner）", "Ise-Shima Liner", "ltd", 1),
        RAPID_EXP,
        EXP,
        LOCAL,
    ],
    ("近畿日本鉄道", "鳥羽線"): [
        S("観光特急しまかぜ", "觀光特急 島風", "Ltd. Exp. Shimakaze", "sight", 1),
        S("近鉄特急", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        RAPID_EXP,
        EXP,
        LOCAL,
    ],
    ("近畿日本鉄道", "志摩線"): [
        S("観光特急しまかぜ", "觀光特急 島風", "Ltd. Exp. Shimakaze", "sight", 1),
        S("近鉄特急（伊勢志摩ライナー）", "近鐵特急", "Kintetsu Ltd. Exp.", "ltd", 1),
        LOCAL,
    ],
    ("南海電気鉄道", "空港線"): [
        S("特急ラピート α・β", "特急 Rapi:t（全車指定席・關西機場）", "Ltd. Exp. Rapi:t", "shink", 1),
        AIRPORT_EXP,
        LOCAL,
    ],
    ("南海電気鉄道", "南海本線"): [
        S("特急ラピート", "特急 Rapi:t（關西機場）", "Ltd. Exp. Rapi:t", "shink", 1),
        S("特急サザン", "特急 Southern（部分指定席）", "Ltd. Exp. Southern", "ltd", 1),
        AIRPORT_EXP,
        EXP,
        SEC_EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("南海電気鉄道", "高野線"): [
        S("特急こうや・りんかん", "特急 高野／林間（全車指定席）", "Ltd. Exp. Koya / Rinkan", "ltd", 1),
        S("観光列車天空", "觀光列車 天空", "Tenku Sightseeing Train", "sight", 1),
        RAPID_EXP,
        EXP,
        SEC_EXP,
        SEMI_EXP,
        KAKUTEI,
    ],
    ("京阪電気鉄道", "京阪本線"): [
        S("快速特急洛楽", "快速特急 洛樂（附付費 Premium Car）", "Rapid Ltd. Exp. Rakuraku", "sight", 0),
        S("ライナー", "Liner（全車指定席）", "Liner (Reserved)", "ltd", 1),
        S("特急（プレミアムカー併結）", "特急（免特急券・另設付費車廂）", "Ltd. Exp. (+Premium Car)", "ltd", 0),
        COMM_EXP,
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        SEC_EXP,
        LOCAL,
    ],
    ("京阪電気鉄道", "鴨東線"): [
        S("快速特急洛楽", "快速特急 洛樂", "Rapid Ltd. Exp. Rakuraku", "sight", 0),
        S("ライナー", "Liner（全車指定席）", "Liner (Reserved)", "ltd", 1),
        LTD_FREE,
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("京阪電気鉄道", "中之島線"): [
        RAPID_EXP,
        EXP,
        SEMI_EXP,
        SEC_EXP,
        LOCAL,
    ],
    ("阪急電鉄", "京都線"): [
        S("観光特急京とれいん雅洛", "觀光特急 京Train 雅洛（免特急券）", "Kyo-Train Garaku", "sight", 0),
        S("特急（PRiVACE併結）", "特急（免特急券・另設付費指定席）", "Ltd. Exp. (+PRiVACE)", "ltd", 0),
        COMM_LTD_FREE,
        SEMI_LTD_FREE,
        SEMI_EXP,
        LOCAL,
    ],
    ("阪急電鉄", "神戸線"): [
        LTD_FREE,
        COMM_LTD_FREE,
        COMM_EXP,
        EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("阪急電鉄", "宝塚線"): [
        S("特急日生エクスプレス", "特急 日生 Express", "Ltd. Exp. Nissei Express", "ltd", 0),
        COMM_LTD_FREE,
        EXP,
        COMM_EXP,
        SEMI_EXP,
        LOCAL,
    ],
    ("阪神電気鉄道", "本線"): [
        DIRECT_LTD,
        LTD_FREE,
        RAPID_EXP,
        EXP,
        SEC_EXP,
        S("区間特急", "區間特急", "Section Ltd. Exp.", "ltd", 0),
        LOCAL,
    ],
    ("阪神電気鉄道", "阪神なんば線"): [
        RAPID_EXP,
        SEMI_EXP,
        SEC_SEMI,
        LOCAL,
    ],
    ("阪神電気鉄道", "神戸高速線"): [
        DIRECT_LTD,
        LTD_FREE,
        RAPID_EXP,
        LOCAL,
    ],
    ("山陽電気鉄道", "本線"): [
        DIRECT_LTD,
        S("S特急", "S特急", "S-Limited Express", "exp", 0),
        LOCAL,
    ],
    ("泉北高速鉄道", "泉北高速鉄道線"): [
        S("特急泉北ライナー", "特急 泉北 Liner（全車指定席）", "Senboku Liner", "ltd", 1),
        SEC_EXP,
        SEMI_EXP,
        KAKUTEI,
    ],

    # ==================== MAJOR PRIVATE — KYUSHU & TOURIST ====================
    ("西日本鉄道", "天神大牟田線"): [
        S("THE RAIL KITCHEN CHIKUGO", "觀光餐車 THE RAIL KITCHEN", "THE RAIL KITCHEN CHIKUGO", "sight", 1),
        LTD_FREE,
        EXP,
        LOCAL,
    ],
    ("智頭急行", "智頭線"): [
        S("特急スーパーはくと", "特急 超級白兔（Super Hakuto）", "Ltd. Exp. Super Hakuto", "ltd", 1),
        S("特急スーパーいなば", "特急 超級因幡", "Ltd. Exp. Super Inaba", "ltd", 1),
        LOCAL,
    ],
    ("WILLER　TRAINS", "宮福線"): [
        S("特急はしだて・たんごリレー", "特急 橋立／丹後接力號", "Ltd. Exp. Hashidate / Tango Relay", "ltd", 1),
        S("丹後あかまつ・くろまつ号", "觀光列車 丹後赤松／黑松號", "Tango Akamatsu / Kuromatsu", "sight", 1),
        RAPID,
        LOCAL,
    ],
    ("WILLER　TRAINS", "宮津線"): [
        S("特急はしだて・たんごリレー", "特急 橋立／丹後接力號", "Ltd. Exp. Hashidate", "ltd", 1),
        S("丹後あかまつ・あおまつ・くろまつ号", "觀光列車 丹後赤松／青松／黑松號", "Tango Akamatsu / Aomatsu", "sight", 1),
        RAPID,
        LOCAL,
    ],
    ("仙台空港鉄道", "仙台空港線"): [
        RAPID,
        LOCAL,
    ],
    ("東京モノレール", "東京モノレール羽田線"): [
        S("空港快速", "機場快速（直達羽田機場）", "Haneda Express", "exp", 0),
        S("区間快速", "區間快速", "Rapid", "rapid", 0),
        LOCAL,
    ],
    ("神戸新交通", "ポートアイランド線"): [
        RAPID,
        LOCAL,
    ],
    ("嵯峨野観光鉄道", "嵯峨野観光線"): [
        S("嵯峨野トロッコ列車", "嵐山小火車（全車指定席）", "Sagano Romantic Train", "sight", 1),
    ],
    ("大井川鐵道", "大井川本線"): [
        S("SL急行（かわね路・きかんしゃトーマス号）", "SL急行／湯瑪士小火車", "SL Express / Thomas", "sight", 1),
        LOCAL,
    ],
    ("黒部峡谷鉄道", "本線"): [
        S("トロッコ電車", "黑部峽谷小火車", "Kurobe Gorge Torokko", "sight", 0),
    ],
    ("叡山電鉄", "鞍馬線"): [
        S("観光列車ひえい・きらら", "觀光列車 HIEI／展望列車 KIRARA", "Hiei / Kirara", "sight", 0),
        LOCAL,
    ],
    ("小田急箱根", "鉄道線"): [
        S("特急ロマンスカー（箱根湯本まで）", "浪漫特快（至箱根湯本）", "Romancecar (to Hakone-Yumoto)", "ltd", 1),
        S("各駅停車（登山電車）", "箱根登山電車（各站停車）", "Hakone Tozan Local", "local", 0),
    ],
    ("北越急行", "ほくほく線"): [
        S("超快速スノーラビット・快速", "快速／超快速", "Rapid", "rapid", 0),
        LOCAL,
    ],
    ("あいの風とやま鉄道", "あいの風とやま鉄道線"): [
        S("あいの風ライナー", "愛之風 Liner（指定席）", "Ainokaze Liner", "ltd", 1),
        S("一万三千尺物語", "觀光列車 一萬三千尺物語", "13,000-Shaku Monogatari", "sight", 1),
        LOCAL,
    ],
    ("えちごトキめき鉄道", "妙高はねうまライン"): [
        S("特急しらゆき", "特急 白雪", "Ltd. Exp. Shirayuki", "ltd", 1),
        S("リゾート列車雪月花", "觀光列車 雪月花", "Setsugekka", "sight", 1),
        LOCAL,
    ],
    ("長野電鉄", "長野線"): [
        S("特急ゆけむり・スノーモンキー", "特急 湯煙號／雪猴號（湯田中溫泉）", "Ltd. Exp. Yukemuri / Snow Monkey", "ltd", 1),
        LOCAL,
    ],
    ("秩父鉄道", "秩父本線"): [
        S("SLパレオエクスプレス", "蒸汽觀光列車 SL Paleo Express", "SL Paleo Express", "sight", 1),
        S("急行秩父路", "急行 秩父路", "Express Chichibuji", "exp", 1),
        LOCAL,
    ],
    ("青い森鉄道", "青い森鉄道線"): [
        S("快速しもきた", "快速 下北", "Rapid Shimokita", "rapid", 0),
        LOCAL,
    ],
    ("しなの鉄道", "しなの鉄道線"): [
        S("観光列車ろくもん", "觀光列車 六文（ROKUMON）", "Rokumon Sightseeing Train", "sight", 1),
        S("軽井沢リゾート号・しなのサンライズ", "輕井澤 Resort／快速", "Rapid / Liner", "rapid", 1),
        LOCAL,
    ],
    ("土佐くろしお鉄道", "中村線"): [
        S("特急あしずり・しまんと", "特急 足摺／四萬十", "Ltd. Exp. Ashizuri / Shimanto", "ltd", 1),
        LOCAL,
    ],
    ("土佐くろしお鉄道", "宿毛線"): [
        S("特急あしずり", "特急 足摺", "Ltd. Exp. Ashizuri", "ltd", 1),
        LOCAL,
    ],
    ("伊勢鉄道", "伊勢線"): [
        S("特急南紀", "特急 南紀", "Ltd. Exp. Nanki", "ltd", 1),
        S("快速みえ", "快速 三重", "Rapid Mie", "rapid", 0),
        LOCAL,
    ],
    ("野岩鉄道", "会津鬼怒川線"): [
        S("特急リバティ会津", "特急 Revaty 會津（東武直通）", "Ltd. Exp. Revaty Aizu", "ltd", 1),
        S("AIZUマウントエクスプレス", "快速 AIZU Mount Express", "AIZU Mount Express", "rapid", 0),
        LOCAL,
    ],
    ("会津鉄道", "会津線"): [
        S("特急リバティ会津", "特急 Revaty 會津", "Ltd. Exp. Revaty Aizu", "ltd", 1),
        S("お座トロ展望列車・AIZUマウントエクスプレス", "觀光展望列車／快速", "Ozatoro / AIZU Mount Exp.", "sight", 0),
        LOCAL,
    ],
    ("肥薩おれんじ鉄道", "肥薩おれんじ鉄道線"): [
        S("おれんじ食堂", "觀光餐車 橙食堂（Orange Restaurant）", "Orange Restaurant", "sight", 1),
        LOCAL,
    ],
    ("南阿蘇鉄道", "高森線"): [
        S("トロッコ列車ゆうすげ号", "南阿蘇小火車 Yusuge 號", "Torokko Yusuge", "sight", 1),
        LOCAL,
    ],
    ("真岡鐵道", "真岡線"): [
        S("SLもおか", "蒸汽觀光列車 SL真岡", "SL Moka", "sight", 1),
        LOCAL,
    ],
    ("わたらせ渓谷鐵道", "わたらせ渓谷線"): [
        S("トロッコわっしー・わたらせ渓谷号", "渡良瀨溪谷小火車", "Watarase Torokko", "sight", 1),
        LOCAL,
    ],
    ("いすみ鉄道", "いすみ線"): [
        S("観光急行", "觀光急行", "Sightseeing Express", "sight", 1),
        LOCAL,
    ],
    ("富山地方鉄道", "本線"): [
        S("特急うなづき・アルペン特急", "特急 宇奈月／阿爾卑斯特急", "Ltd. Exp. Unazuki / Alpen", "ltd", 1),
        EXP,
        LOCAL,
    ],
    ("富山地方鉄道", "立山線"): [
        S("アルペン特急", "阿爾卑斯特急（立山黑部方向）", "Alpen Express", "ltd", 1),
        EXP,
        LOCAL,
    ],
    ("一畑電車", "北松江線"): [
        S("特急スーパーライナー・急行", "特急／急行", "Ltd. Exp. / Express", "exp", 0),
        LOCAL,
    ],
    ("東京臨海高速鉄道", "臨海副都心線"): [
        S("通勤快速・快速（埼京線直通）", "快速／通勤快速（JR埼京線直通）", "Rapid (Saikyo Through)", "rapid", 0),
        KAKUTEI,
    ],
    ("東葉高速鉄道", "東葉高速線"): [
        S("快速（東京メトロ東西線直通）", "快速（東西線直通）", "Rapid (Tozai Through)", "rapid", 0),
        KAKUTEI,
    ],
}


def fallback_services(line: dict) -> list[list]:
    cat = line.get("cat", "")
    rc = str(line.get("rc", ""))
    name = line.get("name", "")
    op = line.get("op", "")
    if cat == "subway":
        return [KAKUTEI]
    if rc in ("13", "25") or "ケーブル" in name or "鋼索" in name or "ロープウェイ" in name:
        return [S("普通（ケーブルカー）", "普通（登山纜車）", "Cable Car", "local", 0)]
    if rc in ("14", "15", "22", "23") or "モノレール" in name or "モノレール" in op:
        return [S("普通（モノレール）", "普通（全站停靠單軌）", "Monorail Local", "local", 0)]
    if rc in ("16", "24") or "ポート" in name or "ライナー" in name or "ゆりかもめ" in op:
        return [S("普通（新交通）", "普通（全站停靠新交通）", "AGT Local", "local", 0)]
    if rc == "21" or cat == "tram":
        return [S("普通（路面電車）", "普通（路面電車）", "Streetcar Local", "local", 0)]
    return [LOCAL]


def main() -> None:
    d = json.loads(RAIL_LINES_PATH.read_text(encoding="utf-8"))
    lines = d["lines"] if isinstance(d, dict) else d
    out: dict[str, list[list]] = {}
    curated_hits = 0

    for l in lines:
        key = (l["op"], l["name"])
        if key in CURATED:
            out[str(l["id"])] = CURATED[key]
            curated_hits += 1
        else:
            out[str(l["id"])] = fallback_services(l)

    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote train types for {len(out)} lines ({curated_hits} hand-curated, {len(out)-curated_hits} accurate category defaults)")
    print(f"File size: {OUT_PATH.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
