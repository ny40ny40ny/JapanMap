"""Build authoritative data/airports.json for all 83 scheduled passenger airports in Japan."""
from __future__ import annotations

import json
from pathlib import Path

RAW_PATH = Path(r"C:\Users\ny40n\.gemini\antigravity\brain\28e93ee7-5b24-414f-8b39-a5d198c7e043\scratch\jp_airports_raw.json")
OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "airports.json"

HUB_IATAS = {"HND", "NRT", "KIX", "CTS", "FUK", "OKA", "NGO", "ITM"}
INTL_IATAS = {
    "HKD", "AKJ", "AOJ", "SDJ", "IBR", "KIJ", "TOY", "KMQ", "FSZ", "UKB",
    "YGJ", "OKJ", "HIJ", "TAK", "MYJ", "KCZ", "TKS", "KKJ", "HSG", "NGS",
    "KMJ", "OIT", "KMI", "KOJ", "ISG", "MMY", "SHI", "ASJ", "HNA", "AXT",
    "UBJ", "IWK", "GAJ", "FKS", "NKM", "IZO", "TTJ",
}

# iata: (nameZh, nameJa, nameEn, wikiJa)
CURATED: dict[str, tuple[str, str, str, str]] = {
    # Hokkaido (01)
    "CTS": ("新千歲機場", "新千歳空港", "New Chitose Airport", "新千歳空港"),
    "HKD": ("函館機場", "函館空港", "Hakodate Airport", "函館空港"),
    "AKJ": ("旭川機場", "旭川空港", "Asahikawa Airport", "旭川空港"),
    "KUH": ("釧路機場", "釧路空港", "Kushiro Airport", "釧路空港"),
    "MMB": ("女滿別機場", "女満別空港", "Memanbetsu Airport", "女満別空港"),
    "OBO": ("十勝帶廣機場", "帯広空港", "Tokachi-Obihiro Airport", "帯広空港"),
    "SHB": ("根室中標津機場", "中標津空港", "Nakashibetsu Airport", "中標津空港"),
    "WKJ": ("稚內機場", "稚内空港", "Wakkanai Airport", "稚内空港"),
    "MBE": ("鄂霍次克紋別機場", "紋別空港", "Monbetsu Airport", "紋別空港"),
    "OKD": ("札幌丘珠機場", "札幌飛行場（丘珠空港）", "Sapporo Okadama Airport", "札幌飛行場"),
    "RIS": ("利尻機場", "利尻空港", "Rishiri Airport", "利尻空港"),
    "OIR": ("奧尻機場", "奥尻空港", "Okushiri Airport", "奥尻空港"),
    # Tohoku (02-07)
    "AOJ": ("青森機場", "青森空港", "Aomori Airport", "青森空港"),
    "MSJ": ("三澤機場", "三沢飛行場（三沢空港）", "Misawa Airport", "三沢飛行場"),
    "HNA": ("岩手花卷機場", "花巻空港", "Iwate Hanamaki Airport", "花巻空港"),
    "SDJ": ("仙台國際機場", "仙台空港", "Sendai Airport", "仙台空港"),
    "AXT": ("秋田機場", "秋田空港", "Akita Airport", "秋田空港"),
    "ONJ": ("大館能代機場", "大館能代空港", "Odate-Noshiro Airport", "大館能代空港"),
    "GAJ": ("山形機場", "山形空港", "Yamagata Airport", "山形空港"),
    "SYO": ("庄內機場", "庄内空港", "Shonai Airport", "庄内空港"),
    "FKS": ("福島機場", "福島空港", "Fukushima Airport", "福島空港"),
    # Kanto (08-14)
    "IBR": ("茨城機場", "茨城空港", "Ibaraki Airport", "百里飛行場"),
    "NRT": ("成田國際機場", "成田国際空港", "Narita International Airport", "成田国際空港"),
    "HND": ("東京羽田國際機場", "東京国際空港（羽田空港）", "Tokyo Haneda Airport", "東京国際空港"),
    "OIM": ("大島機場", "大島空港", "Oshima Airport", "大島空港"),
    "MYE": ("三宅島機場", "三宅島空港", "Miyakejima Airport", "三宅島空港"),
    "HAC": ("八丈島機場", "八丈島空港", "Hachijojima Airport", "八丈島空港"),
    # Chubu / Hokuriku (15-23)
    "KIJ": ("新潟機場", "新潟空港", "Niigata Airport", "新潟空港"),
    "SDS": ("佐渡機場", "佐渡空港", "Sado Airport", "佐渡空港"),
    "TOY": ("富山機場", "富山空港", "Toyama Airport", "富山空港"),
    "KMQ": ("小松機場", "小松飛行場（小松空港）", "Komatsu Airport", "小松飛行場"),
    "NTQ": ("能登里山機場", "能登空港", "Noto Satoyama Airport", "能登空港"),
    "MMJ": ("信州松本機場", "松本空港", "Shinshu-Matsumoto Airport", "松本空港"),
    "FSZ": ("富士山靜岡機場", "静岡空港", "Mt. Fuji Shizuoka Airport", "静岡空港"),
    "NGO": ("中部國際機場", "中部国際空港（セントレア）", "Chubu Centrair International Airport", "中部国際空港"),
    "NKM": ("縣營名古屋機場", "名古屋飛行場（小牧空港）", "Nagoya Komaki Airport", "名古屋飛行場"),
    # Kansai (27-30)
    "KIX": ("關西國際機場", "関西国際空港", "Kansai International Airport", "関西国際空港"),
    "ITM": ("大阪伊丹機場", "大阪国際空港（伊丹空港）", "Osaka Itami Airport", "大阪国際空港"),
    "UKB": ("神戶機場", "神戸空港", "Kobe Airport", "神戸空港"),
    "TJH": ("但馬機場", "但馬飛行場", "Tajima Airport", "但馬飛行場"),
    "SHM": ("南紀白濱機場", "南紀白浜空港", "Nanki-Shirahama Airport", "南紀白浜空港"),
    # Chugoku (31-35)
    "TTJ": ("鳥取砂丘柯南機場", "鳥取空港", "Tottori Sand Dunes Conan Airport", "鳥取空港"),
    "YGJ": ("米子鬼太郎機場", "美保飛行場（米子空港）", "Yonago Kitaro Airport", "美保飛行場"),
    "IZO": ("出雲結緣機場", "出雲空港", "Izumo Enmusubi Airport", "出雲空港"),
    "IWJ": ("萩・石見機場", "石見空港", "Hagi-Iwami Airport", "石見空港"),
    "OKI": ("隱岐世界地質公園機場", "隠岐空港", "Oki Airport", "隠岐空港"),
    "OKJ": ("岡山桃太郎機場", "岡山空港", "Okayama Momotaro Airport", "岡山空港"),
    "HIJ": ("廣島機場", "広島空港", "Hiroshima Airport", "広島空港"),
    "IWK": ("岩國錦帶橋機場", "岩国飛行場（岩国錦帯橋空港）", "Iwakuni Kintaikyo Airport", "岩国飛行場"),
    "UBJ": ("山口宇部機場", "山口宇部空港", "Yamaguchi Ube Airport", "山口宇部空港"),
    # Shikoku (36-39)
    "TKS": ("德島阿波舞機場", "徳島飛行場（徳島阿波おどり空港）", "Tokushima Awaodori Airport", "徳島飛行場"),
    "TAK": ("高松機場", "高松空港", "Takamatsu Airport", "高松空港"),
    "MYJ": ("松山機場", "松山空港", "Matsuyama Airport", "松山空港"),
    "KCZ": ("高知龍馬機場", "高知空港（高知龍馬空港）", "Kochi Ryoma Airport", "高知空港"),
    # Kyushu (40-46)
    "FUK": ("福岡機場", "福岡空港", "Fukuoka Airport", "福岡空港"),
    "KKJ": ("北九州機場", "北九州空港", "Kitakyushu Airport", "北九州空港"),
    "HSG": ("九州佐賀國際機場", "佐賀空港", "Kyushu Saga International Airport", "佐賀空港"),
    "NGS": ("長崎機場", "長崎空港", "Nagasaki Airport", "長崎空港"),
    "TSJ": ("對馬機場", "対馬空港", "Tsushima Airport", "対馬空港"),
    "IKI": ("壹岐機場", "壱岐空港", "Iki Airport", "壱岐空港"),
    "FUJ": ("五島福江機場", "福江空港", "Goto-Fukue Airport", "福江空港"),
    "KMJ": ("阿蘇熊本機場", "熊本空港", "Aso Kumamoto Airport", "熊本空港"),
    "AXJ": ("天草飛行場", "天草飛行場", "Amakusa Airfield", "天草飛行場"),
    "OIT": ("大分機場", "大分空港", "Oita Airport", "大分空港"),
    "KMI": ("宮崎九重葛機場", "宮崎空港", "Miyazaki Airport", "宮崎空港"),
    "KOJ": ("鹿兒島機場", "鹿児島空港", "Kagoshima Airport", "鹿児島空港"),
    "TNE": ("種子島機場", "種子島空港", "Tanegashima Airport", "種子島空港"),
    "KUM": ("屋久島機場", "屋久島空港", "Yakushima Airport", "屋久島空港"),
    "ASJ": ("奄美機場", "奄美空港", "Amami Airport", "奄美空港"),
    "KKX": ("喜界機場", "喜界空港", "Kikai Airport", "喜界空港"),
    "TKN": ("德之島機場", "徳之島空港", "Tokunoshima Airport", "徳之島空港"),
    "OKE": ("沖永良部機場", "沖永良部空港", "Okinoerabu Airport", "沖永良部空港"),
    "RNJ": ("與論機場", "与論空港", "Yoron Airport", "与論空港"),
    # Okinawa (47)
    "OKA": ("那霸國際機場", "那覇空港", "Naha Airport", "那覇空港"),
    "ISG": ("新石垣機場", "新石垣空港", "New Ishigaki Airport", "新石垣空港"),
    "MMY": ("宮古機場", "宮古空港", "Miyako Airport", "宮古空港"),
    "SHI": ("下地島機場", "下地島空港", "Shimojishima Airport", "下地島空港"),
    "UEO": ("久米島機場", "久米島空港", "Kumejima Airport", "久米島空港"),
    "OGN": ("與那國機場", "与那国空港", "Yonaguni Airport", "与那国空港"),
    "KTD": ("北大東機場", "北大東空港", "Kitadaito Airport", "北大東空港"),
    "MMD": ("南大東機場", "南大東空港", "Minamidaito Airport", "南大東空港"),
    "TRA": ("多良間機場", "多良間空港", "Tarama Airport", "多良間空港"),
    "AGJ": ("粟國機場", "粟国空港", "Aguni Airport", "粟国空港"),
}


def main() -> None:
    raw = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    out = []
    missing = []
    for r in raw:
        iata = r["iata"]
        if iata not in CURATED:
            missing.append(iata)
            continue
        name_zh, name_ja, name_en, wiki_ja = CURATED[iata]
        pref_code = r["region"].split("-")[1]
        if iata in HUB_IATAS:
            tier = "hub"
        elif iata in INTL_IATAS:
            tier = "intl"
        else:
            tier = "dom"
        out.append({
            "iata": iata,
            "icao": r["icao"],
            "prefCode": pref_code,
            "tier": tier,
            "nameZh": name_zh,
            "nameJa": name_ja,
            "nameEn": name_en,
            "lat": r["lat"],
            "lon": r["lon"],
            "wikiJa": wiki_ja,
        })

    if missing:
        raise RuntimeError(f"Missing curated entries: {missing}")

    # Sort hubs first, then intl, then dom, then prefCode + iata
    tier_ord = {"hub": 0, "intl": 1, "dom": 2}
    out.sort(key=lambda a: (tier_ord[a["tier"]], a["prefCode"], a["iata"]))

    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(out)} airports to {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")
    counts = {t: sum(1 for a in out if a["tier"] == t) for t in ("hub", "intl", "dom")}
    print("Tier breakdown:", counts)


if __name__ == "__main__":
    main()
