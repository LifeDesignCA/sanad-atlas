#!/usr/bin/env python3
"""
Sanad Atlas — Reproducible Open-Source Data Pipeline
Builds compact, static-hostable JSON datasets from open Islamic scholarship corpora:
  1. AR-Sanad / Itqan Narrators CSV (18,298 narrators, 126,799 teacher-student edges)
  2. fawazahmed0/hadith-api (Unlicense CDN — Arabic, French & English Kutub al-Sittah, Muwatta, 40 Nawawi)

IMPORTANT: All automated parsing, tier classification, and coordinate mapping are
experimental and NOT verified by a Hadith scholar (Muhaddith).
"""

from __future__ import annotations

import ast
import collections
import csv
import json
import os
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "scripts" / "raw"
OUT_DIR = ROOT / "public" / "data"

ARSANAD_URL = "https://raw.githubusercontent.com/R3GENESI5/Itqan/master/src/arsanad_narrators.csv"
HADITH_CDN = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions"

# Famous Imams with exact AR-Sanad IDs
IMAM_IDS = {
    "bukhari": 336,
    "muslim": 618,
    "abudawud": 74,
    "tirmidhi": 297,
    "nasai": 134,
    "ibnmajah": 514,
    "malik": 664,
    "ahmad": 353,
}

# Short canonical Arabic display names for famous narrators whose raw CSV entry has long genealogical notes
DISPLAY_OVERRIDES = {
    106: "أبو هريرة الدوسي",
    165: "عمر بن الخطاب",
    120: "عبد الله بن عمر",
    187: "علي بن أبي طالب",
    48: "عبد الله بن عباس",
    8: "أنس بن مالك",
    342: "عائشة أم المؤمنين",
    529: "عبد الله بن مسعود",
    569: "ابن شهاب الزهري",
    336: "الإمام البخاري",
    618: "الإمام مسلم",
    74: "الإمام أبو داود",
    297: "الإمام الترمذي",
    134: "الإمام النسائي",
    514: "الإمام ابن ماجه",
    664: "الإمام مالك بن أنس",
    353: "الإمام أحمد بن حنبل",
    192: "سفيان بن عيينة",
    434: "سفيان الثوري",
    209: "الحسن البصري",
    1990: "عطاء بن أبي رباح",
}

# Historical Islamic scholarship centers with accurate coordinates & trilingual names
CITY_COORDS: dict[str, dict] = {
    "المدينة": {"ar": "المدينة المنورة", "fr": "Médine", "en": "Medina", "lat": 24.4672, "lng": 39.6111, "region": "Hijaz"},
    "مكة": {"ar": "مكة المكرمة", "fr": "La Mecque", "en": "Mecca", "lat": 21.4225, "lng": 39.8262, "region": "Hijaz"},
    "الحجاز": {"ar": "الحجاز", "fr": "Hedjaz", "en": "Hijaz", "lat": 23.0, "lng": 39.8, "region": "Hijaz"},
    "الطائف": {"ar": "الطائف", "fr": "Taïf", "en": "Taif", "lat": 21.2703, "lng": 40.4158, "region": "Hijaz"},
    "الكوفة": {"ar": "الكوفة", "fr": "Koufa", "en": "Kufa", "lat": 32.0289, "lng": 44.4008, "region": "Iraq"},
    "البصرة": {"ar": "البصرة", "fr": "Bassora", "en": "Basra", "lat": 30.5085, "lng": 47.7804, "region": "Iraq"},
    "بغداد": {"ar": "بغداد", "fr": "Bagdad", "en": "Baghdad", "lat": 33.3152, "lng": 44.3661, "region": "Iraq"},
    "واسط": {"ar": "واسط", "fr": "Wasit", "en": "Wasit", "lat": 32.1925, "lng": 46.3019, "region": "Iraq"},
    "الموصل": {"ar": "الموصل", "fr": "Mossoul", "en": "Mosul", "lat": 36.3489, "lng": 43.1577, "region": "Iraq"},
    "العراق": {"ar": "العراق", "fr": "Irak", "en": "Iraq", "lat": 32.8, "lng": 44.8, "region": "Iraq"},
    "دمشق": {"ar": "دمشق", "fr": "Damas", "en": "Damascus", "lat": 33.5138, "lng": 36.2765, "region": "Sham"},
    "الشام": {"ar": "الشام", "fr": "Levant (Cham)", "en": "Levant (Sham)", "lat": 34.0, "lng": 36.5, "region": "Sham"},
    "حمص": {"ar": "حمص", "fr": "Homs", "en": "Homs", "lat": 34.7324, "lng": 36.7137, "region": "Sham"},
    "الرملة": {"ar": "الرملة", "fr": "Ramla", "en": "Ramla", "lat": 31.9292, "lng": 34.8656, "region": "Sham"},
    "بيت المقدس": {"ar": "بيت المقدس", "fr": "Jérusalem", "en": "Jerusalem", "lat": 31.7767, "lng": 35.2345, "region": "Sham"},
    "فلسطين": {"ar": "فلسطين", "fr": "Palestine", "en": "Palestine", "lat": 31.9, "lng": 35.2, "region": "Sham"},
    "حلب": {"ar": "حلب", "fr": "Alep", "en": "Aleppo", "lat": 36.2021, "lng": 37.1343, "region": "Sham"},
    "طرسوس": {"ar": "طرسوس", "fr": "Tarse", "en": "Tarsus", "lat": 36.9166, "lng": 34.8952, "region": "Sham"},
    "الرقة": {"ar": "الرقة", "fr": "Raqqa", "en": "Raqqa", "lat": 35.9506, "lng": 39.0094, "region": "Jazira"},
    "حران": {"ar": "حران", "fr": "Harran", "en": "Harran", "lat": 36.8653, "lng": 39.0314, "region": "Jazira"},
    "مصر": {"ar": "مصر (الفسطاط)", "fr": "Égypte (Fostat)", "en": "Egypt (Fustat)", "lat": 30.0061, "lng": 31.2336, "region": "Egypt"},
    "الإسكندرية": {"ar": "الإسكندرية", "fr": "Alexandrie", "en": "Alexandria", "lat": 31.2001, "lng": 29.9187, "region": "Egypt"},
    "اليمن": {"ar": "اليمن", "fr": "Yémen", "en": "Yemen", "lat": 15.3694, "lng": 44.191, "region": "Yemen"},
    "صنعاء": {"ar": "صنعاء", "fr": "Sanaa", "en": "Sanaa", "lat": 15.3694, "lng": 44.191, "region": "Yemen"},
    "نيسابور": {"ar": "نيسابور", "fr": "Nishapur", "en": "Nishapur", "lat": 36.2133, "lng": 58.7958, "region": "Khorasan"},
    "مرو": {"ar": "مرو", "fr": "Merv", "en": "Merv", "lat": 37.6627, "lng": 62.1897, "region": "Khorasan"},
    "هراة": {"ar": "هراة", "fr": "Hérat", "en": "Herat", "lat": 34.3529, "lng": 62.204, "region": "Khorasan"},
    "بلخ": {"ar": "بلخ", "fr": "Balkh", "en": "Balkh", "lat": 36.7563, "lng": 66.8972, "region": "Khorasan"},
    "خراسان": {"ar": "خراسان", "fr": "Khorasan", "en": "Khorasan", "lat": 36.0, "lng": 59.5, "region": "Khorasan"},
    "الري": {"ar": "الري", "fr": "Rayy", "en": "Rayy", "lat": 35.5975, "lng": 51.4344, "region": "Persia"},
    "أصبهان": {"ar": "أصبهان", "fr": "Ispahan", "en": "Isfahan", "lat": 32.6546, "lng": 51.668, "region": "Persia"},
    "همذان": {"ar": "همذان", "fr": "Hamadan", "en": "Hamadan", "lat": 34.7989, "lng": 48.515, "region": "Persia"},
    "قزوين": {"ar": "قزوين", "fr": "Qazvin", "en": "Qazvin", "lat": 36.2688, "lng": 50.0041, "region": "Persia"},
    "جرجان": {"ar": "جرجان", "fr": "Gorgan", "en": "Gorgan", "lat": 36.8427, "lng": 54.4439, "region": "Persia"},
    "بخارى": {"ar": "بخارى", "fr": "Boukhara", "en": "Bukhara", "lat": 39.7747, "lng": 64.4286, "region": "Transoxiana"},
    "سمرقند": {"ar": "سمرقند", "fr": "Samarcande", "en": "Samarkand", "lat": 39.6542, "lng": 66.9597, "region": "Transoxiana"},
    "ترمذ": {"ar": "ترمذ", "fr": "Termez", "en": "Termez", "lat": 37.2242, "lng": 67.2783, "region": "Transoxiana"},
    "البحرين": {"ar": "البحرين", "fr": "Bahreïn", "en": "Bahrain", "lat": 26.0667, "lng": 50.5577, "region": "Arabia"},
    "القيروان": {"ar": "القيروان", "fr": "Kairouan", "en": "Kairouan", "lat": 35.6781, "lng": 10.0963, "region": "Maghreb"},
    "الأندلس": {"ar": "الأندلس", "fr": "Al-Andalus", "en": "Al-Andalus", "lat": 37.8882, "lng": -4.7794, "region": "Maghreb"},
    "قرطبة": {"ar": "قرطبة", "fr": "Cordoue", "en": "Cordoba", "lat": 37.8882, "lng": -4.7794, "region": "Maghreb"},
}


def download_file(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        req = urllib.request.Request(url, headers={"User-Agent": "SanadAtlas-Pipeline/1.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            dest.write_bytes(resp.read())
    return dest


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "SanadAtlas-Pipeline/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def normalize_arabic(text: str) -> str:
    if not text:
        return ""
    # Strip diacritics & tatweel
    text = re.sub(r"[\u064B-\u065F\u0670\u0640]", "", text)
    text = re.sub(r"[أإآٱ]", "ا", text)
    text = text.replace("ى", "ي").replace("ة", "ه")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def parse_hijri_year(raw: str) -> int | None:
    if not raw or raw.strip() == "-":
        return None
    # Find 1 to 3 digit Hijri year (up to ~550 AH)
    nums = [int(m) for m in re.findall(r"\b(\d{1,3})\b", raw)]
    valid = [n for n in nums if 1 <= n <= 550]
    if not valid:
        return None
    # Prefer the first plausible year
    return valid[0]


def classify_grade(ibn_hajar: str, zahabi: str, tabaqa: str) -> str:
    combined = f"{ibn_hajar} {tabaqa}".strip()
    if any(k in combined for k in ["صحابي", "صحابية", "الصحابة", "أم المؤمنين", "أمير المؤمنين", "أحد العشرة", "السابقين الأولين", "له صحبة", "صحبة"]):
        return "companion"
    rank = ibn_hajar if (ibn_hajar and ibn_hajar != "-") else zahabi
    if not rank or rank == "-":
        return "unclassified"
    if any(k in rank for k in ["كذاب", "وضاع", "متروك", "متهم", "هالك", "ساقط", "منكر الحديث جدا", "ذاهب"]):
        return "matruk"
    if any(k in rank for k in ["ضعيف", "لين", "فيه ضعف", "ليس بالقوي", "منكر", "سيئ الحفظ", "واهي", "مضطرب", "يخطئ كثيرا", "فاحش الغلط"]):
        return "daif"
    if any(k in rank for k in ["مجهول", "مستور", "لا يعرف", "مبهم"]):
        return "majhul"
    if any(k in rank for k in ["مقبول", "مقارب"]):
        return "maqbul"
    if any(k in rank for k in ["ثقة", "حجة", "ثبت", "إمام", "حافظ", "متقن", "أحد الأئمة", "جبل الحفظ", "رأس المتقنين", "الفقيه الحافظ"]):
        # Distinguish "صدوق" qualified vs "ثقة"
        if "صدوق" in rank and "ثقة" not in rank:
            return "saduq"
        return "thiqa"
    if any(k in rank for k in ["صدوق", "لا بأس به", "صالح الحديث", "حسن الحديث", "محله الصدق", "مستقيم"]):
        return "saduq"
    return "unclassified"


def classify_tabaqa(tabaqa_raw: str, grade: str, death_year: int | None) -> int:
    if grade == "companion":
        return 1
    t = (tabaqa_raw or "").strip()
    mapping = [
        ("الثانية عشرة", 12),
        ("الحادية عشرة", 11),
        ("العاشرة", 10),
        ("التاسعة", 9),
        ("الثامنة", 8),
        ("السابعة", 7),
        ("السادسة", 6),
        ("الخامسة", 5),
        ("الرابعة", 4),
        ("الثالثة", 3),
        ("الثانية", 2),
        ("الأولى", 1),
        ("صحابي", 1),
        ("صحابية", 1),
    ]
    for key, val in mapping:
        if key in t:
            return val
    # Chronological fallback by death year (Hijri)
    if death_year is not None:
        if death_year <= 75:
            return 2
        if death_year <= 105:
            return 3
        if death_year <= 125:
            return 4
        if death_year <= 140:
            return 5
        if death_year <= 155:
            return 6
        if death_year <= 175:
            return 7
        if death_year <= 195:
            return 8
        if death_year <= 215:
            return 9
        if death_year <= 245:
            return 10
        if death_year <= 275:
            return 11
        return 12
    return 0


def shorten_display_name(nid: int, raw_name: str, shuhra: str) -> str:
    if nid in DISPLAY_OVERRIDES:
        return DISPLAY_OVERRIDES[nid]
    clean = (raw_name or "").strip()
    # Cut at genealogical digressions
    for sep in ["، وقيل", "، ويقال", "، يقال", " ، ", " : "]:
        if sep in clean:
            first = clean.split(sep)[0].strip()
            if len(first) >= 6:
                clean = first
    words = clean.split()
    if len(words) > 6:
        clean = " ".join(words[:5])
    if shuhra and shuhra != "-" and len(shuhra) < 28 and shuhra not in clean:
        first_shuhra = shuhra.split("،")[0].strip()
        if first_shuhra and first_shuhra not in clean and len(clean) < 30:
            return f"{clean} ({first_shuhra})"
    return clean


def extract_cities(living: str, journey: str, death: str) -> list[str]:
    found: list[str] = []
    for raw in (living, journey, death):
        if not raw or raw.strip() == "-":
            continue
        for token in re.split(r"[،,;]+", raw):
            t = token.strip()
            if not t or t == "-":
                continue
            for key in CITY_COORDS:
                if key == t or (len(key) >= 4 and key in t):
                    if key not in found:
                        found.append(key)
                    break
    return found


def build_narrators():
    csv_path = download_file(ARSANAD_URL, RAW_DIR / "arsanad_narrators.csv")
    with open(csv_path, encoding="utf-8", errors="replace") as f:
        rows = list(csv.DictReader(f))

    raw_by_id: dict[int, dict] = {}
    parsed_edges_from: dict[int, list[int]] = {}
    parsed_edges_to: dict[int, list[int]] = {}

    for r in rows:
        try:
            nid = int(r["id"])
        except (ValueError, KeyError):
            continue
        raw_by_id[nid] = r
        try:
            nf = ast.literal_eval(r["narrated_from"]) if r.get("narrated_from", "").startswith("[") else []
        except Exception:
            nf = []
        try:
            nt = ast.literal_eval(r["narrated_to"]) if r.get("narrated_to", "").startswith("[") else []
        except Exception:
            nt = []
        parsed_edges_from[nid] = [int(x) for x in nf if isinstance(x, int)]
        parsed_edges_to[nid] = [int(x) for x in nt if isinstance(x, int)]

    # Keep all graded narrators, high-connectivity hubs (deg >= 6), and the 8 Great Imams
    # Yields ~8,500+ core classical narrators with fast <3MB static payload (~650KB gzipped)
    kept_ids: set[int] = set(IMAM_IDS.values())
    for nid, r in raw_by_id.items():
        grade = classify_grade(r.get("Ibnhajar_rank", ""), r.get("zahabi_rank", ""), r.get("tabaqa", ""))
        deg = len(parsed_edges_from.get(nid, [])) + len(parsed_edges_to.get(nid, []))
        if grade != "unclassified" or deg >= 6:
            kept_ids.add(nid)

    narrators_out = []
    narrator_death: dict[int, int | None] = {}
    narrator_grade: dict[int, str] = {}
    narrator_tabaqa: dict[int, int] = {}
    city_counts = collections.Counter()
    grade_counts = collections.Counter()
    tabaqa_counts = collections.Counter()
    total_edges = 0

    for nid in sorted(kept_ids):
        r = raw_by_id.get(nid)
        if not r:
            continue
        ibn_hajar = (r.get("Ibnhajar_rank") or "").strip()
        zahabi = (r.get("zahabi_rank") or "").strip()
        tabaqa_raw = (r.get("tabaqa") or "").strip()
        shuhra = (r.get("shuhra") or "").strip()
        kunya = (r.get("kunia") or "").strip()
        death_raw = (r.get("death_year") or "").strip()
        birth_raw = (r.get("birth_year") or "").strip()

        grade = classify_grade(ibn_hajar, zahabi, tabaqa_raw)
        d_year = parse_hijri_year(death_raw)
        b_year = parse_hijri_year(birth_raw)
        tabaqa = classify_tabaqa(tabaqa_raw, grade, d_year)
        display = shorten_display_name(nid, r.get("name", ""), shuhra)
        cities = extract_cities(r.get("living_city", ""), r.get("journey_city", ""), r.get("death_city", ""))

        # Parse aliases (namings) — keep up to 8 shortest distinct aliases for fast client-side matching & Kunya resolution
        aliases: list[str] = []
        raw_namings = r.get("namings", "")
        if raw_namings.startswith("["):
            try:
                lst = ast.literal_eval(raw_namings)
                seen_norm = {normalize_arabic(display)}
                for a in sorted(set(str(x).strip() for x in lst if x), key=len):
                    na = normalize_arabic(a)
                    if na and na not in seen_norm and len(a) <= 48:
                        seen_norm.add(na)
                        aliases.append(a)
                    if len(aliases) >= 8:
                        break
            except Exception:
                pass
        if kunya and kunya != "-" and kunya not in aliases and len(kunya) <= 30:
            aliases.insert(0, kunya)

        teachers = [t for t in parsed_edges_from.get(nid, []) if t in kept_ids and t != nid]
        students = [s for s in parsed_edges_to.get(nid, []) if s in kept_ids and s != nid]
        total_edges += len(students)

        narrator_death[nid] = d_year
        narrator_grade[nid] = grade
        narrator_tabaqa[nid] = tabaqa
        grade_counts[grade] += 1
        tabaqa_counts[tabaqa] += 1
        for c in cities:
            city_counts[c] += 1

        # Compact record for fast web loading
        rec = {
            "id": nid,
            "n": display,
            "fn": (r.get("name") or "").strip()[:240],
            "k": "" if kunya == "-" else kunya,
            "g": grade,
            "t": tabaqa,
            "tr": "" if tabaqa_raw == "-" else tabaqa_raw[:60],
            "ih": "" if ibn_hajar == "-" else ibn_hajar[:180],
            "zh": "" if zahabi == "-" else zahabi[:140],
            "dy": d_year,
            "dr": "" if death_raw == "-" else death_raw[:70],
            "by": b_year,
            "c": cities,
            "al": aliases[:6],
            "f": teachers,   # narrated_from (teachers)
            "o": students,   # narrated_to (students)
        }
        narrators_out.append(rec)

    # Chronological sanity check across teacher -> student links
    chronological_anomalies = []
    for rec in narrators_out:
        sid = rec["id"]
        s_dy = rec["dy"]
        if s_dy is None:
            continue
        for tid in rec["f"]:
            t_dy = narrator_death.get(tid)
            if t_dy is None:
                continue
            gap = s_dy - t_dy
            # Flag suspicious chronological gaps (student died > 10 years before teacher, or > 130 years after teacher)
            if gap < -10 or gap > 130:
                chronological_anomalies.append({
                    "teacherId": tid,
                    "studentId": sid,
                    "teacherDeath": t_dy,
                    "studentDeath": s_dy,
                    "gap": gap,
                })

    # Rankings
    companions_top = sorted(
        [n for n in narrators_out if n["g"] == "companion"],
        key=lambda x: len(x["o"]),
        reverse=True,
    )[:20]
    non_comp_top = sorted(
        [n for n in narrators_out if n["g"] != "companion"],
        key=lambda x: len(x["o"]),
        reverse=True,
    )[:20]
    teachers_top = sorted(
        narrators_out,
        key=lambda x: len(x["f"]),
        reverse=True,
    )[:20]

    # Build lightweight graph-only index + full profiles
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(OUT_DIR / "narrators.json", "w", encoding="utf-8") as f:
        json.dump(narrators_out, f, ensure_ascii=False, separators=(",", ":"))

    # Cities payload with narrator counts and top narrators per city
    cities_payload = []
    for key, info in CITY_COORDS.items():
        city_narrators = [n for n in narrators_out if key in n["c"]]
        if not city_narrators:
            continue
        city_narrators.sort(key=lambda x: len(x["o"]) + len(x["f"]), reverse=True)
        cities_payload.append({
            "key": key,
            **info,
            "count": len(city_narrators),
            "topNarrators": [
                {"id": n["id"], "n": n["n"], "g": n["g"], "dy": n["dy"], "students": len(n["o"])}
                for n in city_narrators[:8]
            ],
        })
    cities_payload.sort(key=lambda x: x["count"], reverse=True)

    with open(OUT_DIR / "cities.json", "w", encoding="utf-8") as f:
        json.dump(cities_payload, f, ensure_ascii=False, separators=(",", ":"))

    stats = {
        "totalRawNarrators": len(raw_by_id),
        "narratorsCount": len(narrators_out),
        "edgesCount": total_edges,
        "citiesCount": len(cities_payload),
        "chronologicalFlagsCount": len(chronological_anomalies),
        "chronologicalSample": chronological_anomalies[:40],
        "imamIds": IMAM_IDS,
        "gradeCounts": dict(grade_counts),
        "tabaqaCounts": {str(k): v for k, v in sorted(tabaqa_counts.items())},
        "topCompanions": [{"id": n["id"], "n": n["n"], "students": len(n["o"]), "dy": n["dy"]} for n in companions_top],
        "topNarrators": [{"id": n["id"], "n": n["n"], "students": len(n["o"]), "dy": n["dy"], "g": n["g"]} for n in non_comp_top],
        "topByTeachers": [{"id": n["id"], "n": n["n"], "teachers": len(n["f"]), "dy": n["dy"], "g": n["g"]} for n in teachers_top],
        "booksSummary": [
            {"id": "bukhari", "ar": "صحيح البخاري", "fr": "Sahih al-Bukhari", "en": "Sahih al-Bukhari", "authorAr": "الإمام البخاري", "death": 256, "approxCount": 7563, "imamId": 336},
            {"id": "muslim", "ar": "صحيح مسلم", "fr": "Sahih Muslim", "en": "Sahih Muslim", "authorAr": "الإمام مسلم", "death": 261, "approxCount": 7563, "imamId": 618},
            {"id": "abudawud", "ar": "سنن أبي داود", "fr": "Sunan Abi Dawud", "en": "Sunan Abi Dawud", "authorAr": "الإمام أبو داود", "death": 275, "approxCount": 5274, "imamId": 74},
            {"id": "tirmidhi", "ar": "جامع الترمذي", "fr": "Jami at-Tirmidhi", "en": "Jami at-Tirmidhi", "authorAr": "الإمام الترمذي", "death": 279, "approxCount": 3956, "imamId": 297},
            {"id": "nasai", "ar": "سنن النسائي", "fr": "Sunan an-Nasa'i", "en": "Sunan an-Nasa'i", "authorAr": "الإمام النسائي", "death": 303, "approxCount": 5758, "imamId": 134},
            {"id": "ibnmajah", "ar": "سنن ابن ماجه", "fr": "Sunan Ibn Majah", "en": "Sunan Ibn Majah", "authorAr": "الإمام ابن ماجه", "death": 273, "approxCount": 4341, "imamId": 514},
            {"id": "malik", "ar": "موطأ مالك", "fr": "Muwatta Malik", "en": "Muwatta Malik", "authorAr": "الإمام مالك بن أنس", "death": 179, "approxCount": 1858, "imamId": 664},
            {"id": "nawawi", "ar": "الأربعون النووية", "fr": "Les 40 Hadiths d'An-Nawawi", "en": "Forty Hadith of an-Nawawi", "authorAr": "الإمام النووي", "death": 676, "approxCount": 42, "imamId": None},
        ],
    }

    with open(OUT_DIR / "stats.json", "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=2)

    print(
        f"Narrators built: {len(narrators_out)} narrators, {total_edges} edges, "
        f"{len(cities_payload)} cities, {len(chronological_anomalies)} chronological flags."
    )
    print(f"narrators.json size: {(OUT_DIR / 'narrators.json').stat().st_size / 1024 / 1024:.2f} MB")


def build_nawawi40():
    print("Fetching 40 Nawawi (AR / FR / EN) from fawazahmed0/hadith-api...")
    ara = fetch_json(f"{HADITH_CDN}/ara-nawawi.min.json")
    fra = fetch_json(f"{HADITH_CDN}/fra-nawawi.min.json")
    eng = fetch_json(f"{HADITH_CDN}/eng-nawawi.min.json")

    fra_map = {h["hadithnumber"]: h.get("text", "") for h in fra.get("hadiths", [])}
    eng_map = {h["hadithnumber"]: h.get("text", "") for h in eng.get("hadiths", [])}

    out = []
    for h in ara.get("hadiths", []):
        num = h["hadithnumber"]
        out.append({
            "number": num,
            "ar": h.get("text", "").strip(),
            "fr": fra_map.get(num, "").strip(),
            "en": eng_map.get(num, "").strip(),
        })

    with open(OUT_DIR / "nawawi40.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"nawawi40.json built: {len(out)} hadiths.")


def build_curated_multi_path():
    """Fetch real parallel narrations across Kutub al-Sittah for deep-dive Isnad DAG & Diff showcase."""
    print("Fetching curated parallel hadiths from Kutub al-Sittah (AR / FR / EN)...")
    showcase_specs = [
        {
            "slug": "intentions",
            "title": {
                "ar": "إنما الأعمال بالنيات",
                "fr": "Les actes ne valent que par les intentions",
                "en": "Actions are judged by intentions",
            },
            "subtitle": {
                "ar": "مثال شهير للحديث الغريب في بدايته ثم استفاض عن يحيى بن سعيد الأنصاري في الكتب الستة",
                "fr": "Exemple classique d'un hadith Gharib au début de la chaîne, puis largement diffusé via Yahya ibn Sa'id al-Ansari",
                "en": "Classic example of a Gharib chain in its early links that branched widely through Yahya ibn Sa'id al-Ansari",
            },
            "madarAr": "يحيى بن سعيد الأنصاري",
            "madarId": None,
            "refs": [
                ("bukhari", 1, "1"),
                ("muslim", 4927, "1907"),
                ("abudawud", 2201, "2201"),
                ("tirmidhi", 1647, "1647"),
                ("nasai", 75, "75"),
                ("ibnmajah", 4227, "4227"),
            ],
            "scholarlyNotes": [
                {
                    "scholar": {"ar": "الإمام البخاري", "fr": "Imam al-Bukhari", "en": "Imam al-Bukhari"},
                    "book": {"ar": "صحيح البخاري (حديث ١)", "fr": "Sahih al-Bukhari (#1)", "en": "Sahih al-Bukhari (#1)"},
                    "text": {
                        "ar": "افتتح به الإمام البخاري صحيحه تنبيهًا على إخلاص النية في طلب العلم والعمل، وأخرجه في سبعة مواضع من صحيحه.",
                        "fr": "L'Imam al-Bukhari a ouvert son Sahih par ce hadith pour rappeler la sincérité de l'intention dans la quête du savoir, et l'a rapporté à sept endroits.",
                        "en": "Imam al-Bukhari opened his Sahih with this hadith to emphasize sincerity of intention, citing it across seven different chapters.",
                    },
                },
                {
                    "scholar": {"ar": "الحافظ ابن حجر العسقلاني", "fr": "Ibn Hajar al-Asqalani", "en": "Ibn Hajar al-Asqalani"},
                    "book": {"ar": "فتح الباري (١/١٣)", "fr": "Fath al-Bari (1/13)", "en": "Fath al-Bari (1/13)"},
                    "text": {
                        "ar": "هذا حديث فرد غريب في ثلاث طبقات (عمر، ثم علقمة، ثم محمد بن إبراهيم التيمي، ثم يحيى بن سعيد)، ثم اشتهر وتواتر عن يحيى بن سعيد فرواه عنه خلق كثير.",
                        "fr": "Ce hadith est unique (Fard/Gharib) sur les trois premiers maillons (Umar → Alqamah → Muhammad b. Ibrahim → Yahya b. Sa'id), puis s'est ramifié en une multitude de voies à partir de Yahya.",
                        "en": "This narration was transmitted singly across its first links (Umar → Alqamah → Muhammad b. Ibrahim → Yahya b. Sa'id) before branching out widely from Yahya ibn Sa'id.",
                    },
                },
            ],
            "dag": {
                "nodes": [
                    {"id": "prophet", "label": "النبي ﷺ", "sub": "مصدر الوحي", "tier": "prophet", "layer": 0},
                    {"id": "umar", "label": "عمر بن الخطاب", "sub": "صحابي · ت ٢٣ هـ", "tier": "companion", "layer": 1, "narratorId": 165},
                    {"id": "alqamah", "label": "علقمة بن وقاص الليثي", "sub": "ثقة · تابعي", "tier": "thiqa", "layer": 2},
                    {"id": "mtaymi", "label": "محمد بن إبراهيم التيمي", "sub": "ثقة · ت ١٢٠ هـ", "tier": "thiqa", "layer": 3},
                    {"id": "yahya", "label": "يحيى بن سعيد الأنصاري", "sub": "مدار الحديث · ثقة ثبت · ت ١٤٣ هـ", "tier": "madar", "layer": 4},
                    {"id": "sufyan_u", "label": "سفيان بن عيينة", "sub": "ثقة حافظ · ت ١٩٨ هـ", "tier": "thiqa", "layer": 5, "narratorId": 192},
                    {"id": "malik", "label": "مالك بن أنس", "sub": "إمام دار الهجرة · ت ١٧٩ هـ", "tier": "thiqa", "layer": 5, "narratorId": 664},
                    {"id": "hammad", "label": "حماد بن زيد", "sub": "ثقة ثبت · ت ١٧٩ هـ", "tier": "thiqa", "layer": 5},
                    {"id": "layth", "label": "الليث بن سعد", "sub": "ثقة ثبت فقيه · ت ١٧٥ هـ", "tier": "thiqa", "layer": 5},
                    {"id": "thawri", "label": "سفيان الثوري", "sub": "ثقة حافظ إمام · ت ١٦١ هـ", "tier": "thiqa", "layer": 5, "narratorId": 434},
                    {"id": "humaydi", "label": "الحميدي", "sub": "ثقة حافظ · ت ٢١٩ هـ", "tier": "thiqa", "layer": 6},
                    {"id": "qutaybah", "label": "قتيبة بن سعيد", "sub": "ثقة ثبت · ت ٢٤٠ هـ", "tier": "thiqa", "layer": 6},
                    {"id": "qa_nabi", "label": "القعنبي", "sub": "ثقة عابد · ت ٢٢١ هـ", "tier": "thiqa", "layer": 6},
                    {"id": "bukhari", "label": "صحيح البخاري (١)", "sub": "ت ٢٥٦ هـ", "tier": "book", "layer": 7, "narratorId": 336},
                    {"id": "muslim", "label": "صحيح مسلم (١٩٠٧)", "sub": "ت ٢٦١ هـ", "tier": "book", "layer": 7, "narratorId": 618},
                    {"id": "abudawud", "label": "سنن أبي داود (٢٢٠١)", "sub": "ت ٢٧٥ هـ", "tier": "book", "layer": 7, "narratorId": 74},
                    {"id": "tirmidhi", "label": "جامع الترمذي (١٦٤٧)", "sub": "ت ٢٧٩ هـ", "tier": "book", "layer": 7, "narratorId": 297},
                    {"id": "nasai", "label": "سنن النسائي (٧٥)", "sub": "ت ٣٠٣ هـ", "tier": "book", "layer": 7, "narratorId": 134},
                    {"id": "ibnmajah", "label": "سنن ابن ماجه (٤٢٢٧)", "sub": "ت ٢٧٣ هـ", "tier": 7, "layer": 7, "narratorId": 514},
                ],
                "edges": [
                    ["prophet", "umar"],
                    ["umar", "alqamah"],
                    ["alqamah", "mtaymi"],
                    ["mtaymi", "yahya"],
                    ["yahya", "sufyan_u"],
                    ["yahya", "malik"],
                    ["yahya", "hammad"],
                    ["yahya", "layth"],
                    ["yahya", "thawri"],
                    ["sufyan_u", "humaydi"],
                    ["sufyan_u", "qutaybah"],
                    ["malik", "qa_nabi"],
                    ["hammad", "muslim"],
                    ["layth", "nasai"],
                    ["thawri", "ibnmajah"],
                    ["humaydi", "bukhari"],
                    ["qutaybah", "tirmidhi"],
                    ["qutaybah", "muslim"],
                    ["qa_nabi", "abudawud"],
                    ["qa_nabi", "bukhari"],
                ],
            },
        },
        {
            "slug": "night-prayer-zuhri",
            "title": {
                "ar": "صلاة الليل والاضطجاع — مدار الإمام الزهري",
                "fr": "La prière nocturne et le repos — Pivot (Madar) d'al-Zuhri",
                "en": "Night Prayer & Lying Down — Common Link (Madar) of al-Zuhri",
            },
            "subtitle": {
                "ar": "الحديث الشهير لمقارنة رواية الإمام مالك برواية بقية أصحاب الزهري عبر الكتب الستة",
                "fr": "L'exemple célèbre comparant la narration de l'Imam Malik aux autres disciples d'al-Zuhri à travers les Six Livres",
                "en": "The renowned case study comparing Imam Malik's wording with other students of al-Zuhri across the Six Books",
            },
            "madarAr": "ابن شهاب الزهري",
            "madarId": 569,
            "refs": [
                ("muslim", 1717, "736"),
                ("bukhari", 6310, "6310"),
                ("abudawud", 1336, "1336"),
                ("tirmidhi", 440, "440"),
                ("nasai", 1749, "1749"),
                ("ibnmajah", 1358, "1358"),
            ],
            "scholarlyNotes": [
                {
                    "scholar": {"ar": "الإمام النووي", "fr": "Imam an-Nawawi", "en": "Imam an-Nawawi"},
                    "book": {"ar": "شرح صحيح مسلم", "fr": "Sharh Sahih Muslim", "en": "Sharh Sahih Muslim"},
                    "text": {
                        "ar": "أشار العلماء إلى الفارق الدقيق في ترتيب الاضطجاع بين رواية مالك وبقية أصحاب الزهري، مع بقاء أصل الحديث في أعلى درجات الصحة.",
                        "fr": "Les savants ont analysé la nuance subtile sur le moment du repos (al-idtija') entre la version de Malik et celle des autres élèves d'al-Zuhri, tout en confirmant la haute authenticité du hadith.",
                        "en": "Scholars analyzed the subtle ordering difference of lying down between Malik's narration and other students of al-Zuhri, while affirming the hadith's top authenticity.",
                    },
                },
                {
                    "scholar": {"ar": "الحافظ ابن حجر العسقلاني", "fr": "Ibn Hajar al-Asqalani", "en": "Ibn Hajar al-Asqalani"},
                    "book": {"ar": "فتح الباري", "fr": "Fath al-Bari", "en": "Fath al-Bari"},
                    "text": {
                        "ar": "جمع طرق الحديث يكشف كيف تتلاقى روايات أصحاب الزهري (عقيل، يونس، معمر، مالك، الأوزاعي) وتُفسّر بعضها بعضًا.",
                        "fr": "Réunir toutes les chaînes (turuq) des élèves d'al-Zuhri (Uqayl, Yunus, Ma'mar, Malik, al-Awza'i) montre comment les versions s'éclairent mutuellement.",
                        "en": "Gathering all transmission routes from al-Zuhri's students (Uqayl, Yunus, Ma'mar, Malik, al-Awza'i) demonstrates how parallel wordings clarify each other.",
                    },
                },
            ],
            "dag": {
                "nodes": [
                    {"id": "prophet", "label": "النبي ﷺ", "sub": "مصدر الوحي", "tier": "prophet", "layer": 0},
                    {"id": "aisha", "label": "عائشة أم المؤمنين", "sub": "صحابية · ت ٥٨ هـ", "tier": "companion", "layer": 1, "narratorId": 342},
                    {"id": "urwah", "label": "عروة بن الزبير", "sub": "ثقة فقيه · ت ٩٤ هـ", "tier": "thiqa", "layer": 2},
                    {"id": "zuhri", "label": "ابن شهاب الزهري", "sub": "مدار الحديث · ت ١٢٤ هـ", "tier": "madar", "layer": 3, "narratorId": 569},
                    {"id": "malik", "label": "مالك بن أنس", "sub": "إمام دار الهجرة · ت ١٧٩ هـ", "tier": "thiqa", "layer": 4, "narratorId": 664},
                    {"id": "yunus", "label": "يونس بن يزيد الأيلي", "sub": "ثقة · ت ١٥٩ هـ", "tier": "thiqa", "layer": 4},
                    {"id": "uqayl", "label": "عقيل بن خالد", "sub": "ثقة ثبت · ت ١٤٤ هـ", "tier": "thiqa", "layer": 4},
                    {"id": "mamar", "label": "معمر بن راشد", "sub": "ثقة ثبت · ت ١٥٣ هـ", "tier": "thiqa", "layer": 4},
                    {"id": "awzai", "label": "الأوزاعي", "sub": "ثقة جليل · ت ١٥٧ هـ", "tier": "thiqa", "layer": 4},
                    {"id": "yahya_y", "label": "يحيى بن يحيى", "sub": "ثقة ثبت · ت ٢٢٦ هـ", "tier": "thiqa", "layer": 5},
                    {"id": "ibn_wahb", "label": "عبد الله بن وهب", "sub": "ثقة حافظ · ت ١٩٧ هـ", "tier": "thiqa", "layer": 5},
                    {"id": "abdurrazzaq", "label": "عبد الرزاق الصنعاني", "sub": "ثقة حافظ · ت ٢١١ هـ", "tier": "thiqa", "layer": 5},
                    {"id": "muslim", "label": "صحيح مسلم (٧٣٦)", "sub": "ت ٢٦١ هـ", "tier": "book", "layer": 6, "narratorId": 618},
                    {"id": "bukhari", "label": "صحيح البخاري (٦٣١٠)", "sub": "ت ٢٥٦ هـ", "tier": "book", "layer": 6, "narratorId": 336},
                    {"id": "abudawud", "label": "سنن أبي داود (١٣٣٦)", "sub": "ت ٢٧٥ هـ", "tier": "book", "layer": 6, "narratorId": 74},
                    {"id": "tirmidhi", "label": "جامع الترمذي (٤٤٠)", "sub": "ت ٢٧٩ هـ", "tier": "book", "layer": 6, "narratorId": 297},
                    {"id": "nasai", "label": "سنن النسائي (١٧٤٩)", "sub": "ت ٣٠٣ هـ", "tier": "book", "layer": 6, "narratorId": 134},
                    {"id": "ibnmajah", "label": "سنن ابن ماجه (١٣٥٨)", "sub": "ت ٢٧٣ هـ", "tier": "book", "layer": 6, "narratorId": 514},
                ],
                "edges": [
                    ["prophet", "aisha"],
                    ["aisha", "urwah"],
                    ["urwah", "zuhri"],
                    ["zuhri", "malik"],
                    ["zuhri", "yunus"],
                    ["zuhri", "uqayl"],
                    ["zuhri", "mamar"],
                    ["zuhri", "awzai"],
                    ["malik", "yahya_y"],
                    ["yahya_y", "muslim"],
                    ["yunus", "ibn_wahb"],
                    ["ibn_wahb", "muslim"],
                    ["ibn_wahb", "nasai"],
                    ["uqayl", "bukhari"],
                    ["mamar", "abdurrazzaq"],
                    ["abdurrazzaq", "abudawud"],
                    ["abdurrazzaq", "tirmidhi"],
                    ["awzai", "ibnmajah"],
                ],
            },
        },
        {
            "slug": "mutawatir-lying",
            "title": {
                "ar": "من كذب علي متعمدًا — مثال الحديث المتواتر",
                "fr": "Quiconque ment délibérément à mon sujet — Exemple de Mutawatir",
                "en": "Whoever lies upon me intentionally — Mutawatir Example",
            },
            "subtitle": {
                "ar": "أشهر حديث متواتر لفظًا؛ رواه أكثر من ستين صحابيًا لحفظ السنة النبوية من الكذب",
                "fr": "Le plus célèbre hadith Mutawatir (rapporté par plus de 60 Compagnons), fondement de la préservation rigoureuse de la Sunna",
                "en": "The most famous verbally Mutawatir hadith — transmitted by over 60 Companions, safeguarding the Sunnah from fabrication",
            },
            "madarAr": "متواتر عن عشرات الصحابة",
            "madarId": None,
            "refs": [
                ("bukhari", 107, "107"),
                ("bukhari", 108, "108"),
                ("bukhari", 110, "110"),
                ("muslim", 3, "Intro #3"),
                ("abudawud", 3651, "3651"),
                ("tirmidhi", 2660, "2660"),
            ],
            "scholarlyNotes": [
                {
                    "scholar": {"ar": "الإمام النووي وابن الصلاح", "fr": "An-Nawawi & Ibn al-Salah", "en": "An-Nawawi & Ibn al-Salah"},
                    "book": {"ar": "مقدمة ابن الصلاح / التقريب", "fr": "Muqaddimat Ibn al-Salah", "en": "Muqaddimat Ibn al-Salah"},
                    "text": {
                        "ar": "يُضرب بهذا الحديث المثل في المتواتر اللفظي؛ فقد رواه العشرة المبشرون بالجنة وعشرات غيرهم من الصحابة، وهو الأساس الشرعي للتحقق قبل نشر أي حديث.",
                        "fr": "Cité comme l'exemple type du Mutawatir verbal : transmis par plus de 60 Compagnons, il fonde l'obligation morale de vérifier tout hadith avant de le diffuser.",
                        "en": "Cited as the classic example of verbatim Mutawatir: transmitted by over 60 Companions, forming the ethical foundation for verifying every narration before sharing.",
                    },
                }
            ],
            "dag": {
                "nodes": [
                    {"id": "prophet", "label": "النبي ﷺ", "sub": "مصدر الوحي", "tier": "prophet", "layer": 0},
                    {"id": "ali", "label": "علي بن أبي طالب", "sub": "صحابي · ت ٤٠ هـ", "tier": "companion", "layer": 1, "narratorId": 187},
                    {"id": "zubayr", "label": "الزبير بن العوام", "sub": "صحابي · ت ٣٦ هـ", "tier": "companion", "layer": 1},
                    {"id": "anas", "label": "أنس بن مالك", "sub": "صحابي · ت ٩٣ هـ", "tier": "companion", "layer": 1, "narratorId": 8},
                    {"id": "abuhurayrah", "label": "أبو هريرة الدوسي", "sub": "صحابي · ت ٥٧ هـ", "tier": "companion", "layer": 1, "narratorId": 106},
                    {"id": "salama", "label": "سلمة بن الأكوع", "sub": "صحابي · ت ٧٤ هـ", "tier": "companion", "layer": 1},
                    {"id": "rib_i", "label": "ربعي بن حراش", "sub": "ثقة عابد · ت ١٠١ هـ", "tier": "thiqa", "layer": 2},
                    {"id": "abdullah_z", "label": "عبد الله بن الزبير", "sub": "صحابي · ت ٧٣ هـ", "tier": "companion", "layer": 2},
                    {"id": "abdulaziz_s", "label": "عبد العزيز بن صهيب", "sub": "ثقة · ت ١٣٠ هـ", "tier": "thiqa", "layer": 2},
                    {"id": "abu_salih", "label": "أبو صالح السمان", "sub": "ثقة ثبت · ت ١٠١ هـ", "tier": "thiqa", "layer": 2},
                    {"id": "mansur", "label": "منصور بن المعتمر", "sub": "ثقة ثبت · ت ١٣٢ هـ", "tier": "thiqa", "layer": 3},
                    {"id": "shubah", "label": "شعبة بن الحجاج", "sub": "أمير المؤمنين في الحديث · ت ١٦٠ هـ", "tier": "thiqa", "layer": 3},
                    {"id": "amash", "label": "سليمان الأعمش", "sub": "ثقة حافظ · ت ١٤٨ هـ", "tier": "thiqa", "layer": 3},
                    {"id": "bukhari", "label": "صحيح البخاري (١٠٦–١١٠)", "sub": "ت ٢٥٦ هـ", "tier": "book", "layer": 4, "narratorId": 336},
                    {"id": "muslim", "label": "صحيح مسلم (المقدمة)", "sub": "ت ٢٦١ هـ", "tier": "book", "layer": 4, "narratorId": 618},
                    {"id": "abudawud", "label": "سنن أبي داود (٣٦٥١)", "sub": "ت ٢٧٥ هـ", "tier": "book", "layer": 4, "narratorId": 74},
                    {"id": "tirmidhi", "label": "جامع الترمذي (٢٦٦٠)", "sub": "ت ٢٧٩ هـ", "tier": "book", "layer": 4, "narratorId": 297},
                ],
                "edges": [
                    ["prophet", "ali"],
                    ["prophet", "zubayr"],
                    ["prophet", "anas"],
                    ["prophet", "abuhurayrah"],
                    ["prophet", "salama"],
                    ["ali", "rib_i"],
                    ["rib_i", "mansur"],
                    ["mansur", "bukhari"],
                    ["mansur", "muslim"],
                    ["zubayr", "abdullah_z"],
                    ["abdullah_z", "bukhari"],
                    ["zubayr", "abudawud"],
                    ["anas", "abdulaziz_s"],
                    ["abdulaziz_s", "shubah"],
                    ["shubah", "bukhari"],
                    ["shubah", "tirmidhi"],
                    ["abuhurayrah", "abu_salih"],
                    ["abu_salih", "amash"],
                    ["amash", "bukhari"],
                    ["amash", "muslim"],
                    ["salama", "bukhari"],
                ],
            },
        },
    ]

    results = []
    for spec in showcase_specs:
        narrations = []
        for book, num, display_num in spec["refs"]:
            try:
                ara = fetch_json(f"{HADITH_CDN}/ara-{book}/{num}.json")
                eng = fetch_json(f"{HADITH_CDN}/eng-{book}/{num}.json")
                try:
                    fra = fetch_json(f"{HADITH_CDN}/fra-{book}/{num}.json")
                    fh_text = fra["hadiths"][0].get("text", "").strip()
                except Exception:
                    fh_text = ""
                ah = ara["hadiths"][0]
                eh = eng["hadiths"][0]
                narrations.append({
                    "book": book,
                    "number": display_num,
                    "ar": ah.get("text", "").strip(),
                    "fr": fh_text,
                    "en": eh.get("text", "").strip(),
                    "grades": ah.get("grades", []),
                    "section": list(ara.get("metadata", {}).get("section", {}).values())[0] if ara.get("metadata", {}).get("section") else "",
                })
            except Exception as exc:
                print(f"  WARN: could not fetch {book}/{num}: {exc}")
        item = {k: v for k, v in spec.items() if k != "refs"}
        item["narrations"] = narrations
        results.append(item)

    with open(OUT_DIR / "curated_hadiths.json", "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, separators=(",", ":"))
    print(f"curated_hadiths.json built: {len(results)} showcases.")


if __name__ == "__main__":
    build_narrators()
    build_nawawi40()
    build_curated_multi_path()
    print("Pipeline complete!")
