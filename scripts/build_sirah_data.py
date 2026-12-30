#!/usr/bin/env python3
"""
Sanad Atlas — Reproducible Sirah & Quranic Revelation (Tartib al-Nuzul) Pipeline
Fetches verbatim Uthmani Arabic, French (Hamidullah), and English (Sahih International)
Quranic verses from api.alquran.cloud, plus verbatim Sahih al-Bukhari Hadiths from
fawazahmed0/hadith-api (Unlicense CDN).

Outputs:
  - public/data/sirah_journey.json   (22 chronological Prophetic milestones, 610–632 CE)
  - public/data/quran_chronology.json (All 114 Surahs in classical Tartib al-Nuzul order)
"""

from __future__ import annotations

import json
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "data"

QURAN_API = "https://api.alquran.cloud/v1"
HADITH_CDN = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions"

# Classical Al-Azhar / Ibn Abbas / Jabir ibn Zayd chronological order of the 114 Surahs
# (Array index + 1 = revelation order; value = Mushaf Surah number)
CLASSICAL_REVELATION_ORDER = [
    96, 68, 73, 74, 1, 111, 81, 87, 92, 89,
    93, 94, 103, 100, 108, 102, 107, 109, 105, 113,
    114, 112, 53, 80, 97, 91, 85, 95, 106, 101,
    75, 104, 77, 50, 90, 86, 54, 38, 7, 72,
    36, 25, 35, 19, 20, 56, 26, 27, 28, 17,
    10, 11, 12, 15, 6, 37, 31, 34, 39, 40,
    41, 42, 43, 44, 45, 46, 51, 88, 18, 16,
    71, 14, 21, 23, 32, 52, 67, 69, 70, 78,
    79, 82, 84, 30, 29, 83,
    # Medinan period begins (87..114)
    2, 8, 3, 33, 60, 4, 99, 57, 47, 13,
    55, 76, 65, 98, 59, 24, 22, 63, 58, 49,
    66, 64, 61, 62, 48, 5, 9, 110,
]

FR_SURAH_NAMES = {
    1: "L'Ouverture", 2: "La Vache", 3: "La Famille d'Imran", 4: "Les Femmes", 5: "La Table Servie",
    6: "Les Bestiaux", 7: "Al-A'raf", 8: "Le Butin", 9: "Le Repentir", 10: "Jonas",
    11: "Houd", 12: "Joseph", 13: "Le Tonnerre", 14: "Abraham", 15: "Al-Hijr",
    16: "Les Abeilles", 17: "Le Voyage Nocturne", 18: "La Caverne", 19: "Marie", 20: "Ta-Ha",
    21: "Les Prophètes", 22: "Le Pèlerinage", 23: "Les Croyants", 24: "La Lumière", 25: "Le Discernement",
    26: "Les Poètes", 27: "Les Fourmis", 28: "Le Récit", 29: "L'Araignée", 30: "Les Romains",
    31: "Luqman", 32: "La Prosternation", 33: "Les Coalisés", 34: "Saba", 35: "Le Créateur",
    36: "Ya-Sin", 37: "Les Rangés", 38: "Sad", 39: "Les Groupes", 40: "Le Pardonneur",
    41: "Les Versets Détaillés", 42: "La Consultation", 43: "L'Ornement", 44: "La Fumée", 45: "L'Agenouillée",
    46: "Al-Ahqaf", 47: "Muhammad", 48: "La Victoire Éclatante", 49: "Les Appartements", 50: "Qaf",
    51: "Qui Éparpillent", 52: "Le Mont", 53: "L'Étoile", 54: "La Lune", 55: "Le Tout-Miséricordieux",
    56: "L'Événement", 57: "Le Fer", 58: "La Discussion", 59: "L'Exode", 60: "L'Éprouvée",
    61: "Le Rang", 62: "Le Vendredi", 63: "Les Hypocrites", 64: "La Grande Perte", 65: "Le Divorce",
    66: "L'Interdiction", 67: "La Royauté", 68: "La Plume", 69: "Celle Qui Montre la Vérité", 70: "Les Voies d'Ascension",
    71: "Noé", 72: "Les Djinns", 73: "L'Enveloppé", 74: "Le Revêtu d'un Manteau", 75: "La Résurrection",
    76: "L'Homme", 77: "Les Envoyés", 78: "La Nouvelle", 79: "Les Anges Qui Arrachent", 80: "Il s'est Renfrogné",
    81: "L'Obscurcissement", 82: "La Rupture", 83: "Les Fraudeurs", 84: "La Déchirure", 85: "Les Constellations",
    86: "L'Astre Nocturne", 87: "Le Très-Haut", 88: "L'Enveloppante", 89: "L'Aube", 90: "La Cité",
    91: "Le Soleil", 92: "La Nuit", 93: "Le Jour Montant", 94: "L'Ouverture (de la poitrine)", 95: "Le Figuier",
    96: "L'Adhérence", 97: "La Destinée", 98: "La Preuve", 99: "La Secousse", 100: "Les Coursiers",
    101: "Le Fracas", 102: "La Course aux Richesses", 103: "Le Temps", 104: "Les Calomniateurs", 105: "L'Éléphant",
    106: "Quraysh", 107: "L'Ustensile", 108: "L'Abondance", 109: "Les Infidèles", 110: "Le Secours",
    111: "Les Fibres", 112: "Le Monothéisme Pur", 113: "L'Aube Naissante", 114: "Les Hommes",
}


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "SanadAtlas-Sirah/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def fetch_ayah_range(surah: int, start_ayah: int, end_ayah: int) -> list[dict]:
    """Fetch exact Uthmani Arabic + French (Hamidullah) + English (Sahih International) verses."""
    verses = []
    for num in range(start_ayah, end_ayah + 1):
        ref = f"{surah}:{num}"
        url = f"{QURAN_API}/ayah/{ref}/editions/quran-uthmani,fr.hamidullah,en.sahih"
        data = fetch_json(url)["data"]
        ar = data[0]["text"].strip()
        # Strip prepended Bismillah on ayah 1 (except Surah 1) so display is crisp
        if surah != 1 and num == 1:
            bism = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ "
            if ar.startswith(bism):
                ar = ar[len(bism):].strip()
        verses.append({
            "surah": surah,
            "ayah": num,
            "surahAr": data[0]["surah"]["name"],
            "surahEn": data[0]["surah"]["englishName"],
            "surahFr": FR_SURAH_NAMES.get(surah, data[0]["surah"]["englishName"]),
            "ar": ar,
            "fr": data[1]["text"].strip(),
            "en": data[2]["text"].strip(),
        })
        time.sleep(0.06)
    return verses


MILESTONES = [
    {
        "step": 1,
        "id": "ghar-hira",
        "phase": "meccan_early",
        "yearCe": "610 CE",
        "yearHijri": {"ar": "١٣ قبل الهجرة · رمضان (السنة ١ للبعثة)", "fr": "13 av. H · Ramadan (An 1)", "en": "13 BH · Ramadan (Year 1)"},
        "location": {"ar": "غار حراء — جبل النور (مكة)", "fr": "Grotte de Hira — Jabal al-Nour (La Mecque)", "en": "Cave of Hira — Mount Nour (Mecca)"},
        "lat": 21.4575,
        "lng": 39.8592,
        "title": {
            "ar": "بداية الوحي في غار حراء — «اقْرَأْ بِاسْمِ رَبِّكَ»",
            "fr": "Le Premier Jour de la Révélation — Grotte de Hira (« Lis ! »)",
            "en": "Day One of Revelation — Cave of Hira ('Read!')",
        },
        "summary": {
            "ar": "في ليلة من ليالي رمضان سنة ٦١٠م، وبينما كان النبي ﷺ يتعبد وحيدًا في غار حراء، نزل عليه جبريل عليه السلام بأول خمس آيات من القرآن الكريم. عاد ﷺ يرجف فؤاده إلى السيدة خديجة رضي الله عنها فطمأنته بكلماتها الخالدة وذهبت به إلى ورقة بن نوفل الذي بشّره بأنه نبي هذه الأمة.",
            "fr": "Durant une nuit de Ramadan 610, alors que le Prophète ﷺ se recueillait dans la grotte de Hira, l'ange Jibril (AS) lui apporta les cinq premiers versets du Coran. Bouleversé, il rentra auprès de Khadijah (RA) qui le réconforta avec sagesse et l'emmena voir Waraqah ibn Nawfal, qui reconnut le signe de la Prophétie.",
            "en": "During Ramadan 610 CE, while the Prophet ﷺ engaged in quiet devotion in the Cave of Hira, Angel Jibril (AS) descended with the first five verses of the Quran. Returning trembling to Khadijah (RA), she comforted him with immortal tenderness and took him to Waraqah ibn Nawfal, who confirmed his Prophetic mission.",
        },
        "asbabNuzul": {
            "ar": "بدأت الرسالة الخاتمة بأمر «اقرأ» و«علّم بالقلم» لتؤسس أمة العلم والمعرفة والتوحيد. يروي الإمام البخاري (حديث ٣) عن عائشة رضي الله عنها أن بدء الوحي كان بالرؤيا الصالحة ثم التحنث في حراء حتى جاءه الحق وهو في الغار.",
            "fr": "La révélation s'ouvre par l'ordre « Lis ! » et l'éloge de la plume, fondant une civilisation de savoir et d'élévation spirituelle. Sahih al-Bukhari (#3) et les ouvrages d'Asbab al-Nuzul (Al-Wahidi, Ibn Kathir) rapportent le récit complet de cette nuit fondatrice.",
            "en": "The final revelation opened with 'Read!' and honor for the pen—grounding Islam in knowledge, literacy, and Tawhid. Recorded in full by Sahih al-Bukhari (#3) and classical Asbab al-Nuzul manuals (al-Wahidi, Ibn Kathir).",
        },
        "asbabSources": "صحيح البخاري (٣) · أسباب النزول للواحدي · تفسير ابن كثير",
        "lesson": {
            "ar": "العلم والإيمان توأمان في الإسلام؛ والرفيق الصالح (كخديجة رضي الله عنها) أعظم سند في لحظات التكليف الكبرى.",
            "fr": "La foi et la quête du savoir sont indissociables, et le soutien bienveillant de la famille (à l'image de Khadijah) est un pilier dans les grands moments.",
            "en": "Faith and knowledge are twin pillars, and a supportive companion like Khadijah (RA) anchors the soul in moments of immense calling.",
        },
        "quranRefs": [(96, 1, 5)],
        "bukhariNum": 3,
        "companionIds": [342, 165],
    },
    {
        "step": 2,
        "id": "al-muddaththir",
        "phase": "meccan_early",
        "yearCe": "610–611 CE",
        "yearHijri": {"ar": "١٣–١٢ قبل الهجرة (السنة ١–٢ للبعثة)", "fr": "13–12 av. H (An 1–2)", "en": "13–12 BH (Year 1–2)"},
        "location": {"ar": "دار خديجة — مكة المكرمة", "fr": "Maison de Khadijah — La Mecque", "en": "House of Khadijah — Mecca"},
        "lat": 21.4225,
        "lng": 39.8262,
        "title": {
            "ar": "«يَا أَيُّهَا الْمُدَّثِّرُ قُمْ فَأَنْذِرْ» — تكليف البلاغ والرسالة",
            "fr": "« Ô toi qui es revêtu d'un manteau, lève-toi et avertis ! »",
            "en": "'O You Who Covers Himself — Arise and Warn!'",
        },
        "summary": {
            "ar": "بعد فترة انقطاع مؤقتة للوحي (فترة الوحي)، رأى النبي ﷺ جبريل عليه السلام جالسًا على كرسي بين السماء والأرض، فعاد متدثرًا بثيابه؛ فأنزل الله عليه أوائل سورة المدثر ليبدأ عصر الرسالة والدعوة السرية إلى التوحيد، فآمنت خديجة وأبو بكر وعلي وزيد بن حارثة.",
            "fr": "Après une brève pause de la révélation (Fatrat al-Wahy), le Prophète ﷺ vit de nouveau Jibril dans toute sa majesté et demanda qu'on le couvre d'un manteau. Allah révéla alors le début d'Al-Muddaththir, marquant le passage de la Prophétie à la Mission d'avertissement auprès des premiers croyants (Khadijah, Abu Bakr, Ali, Zayd).",
            "en": "Following a brief pause in revelation (Fatrat al-Wahy), the Prophet ﷺ saw Jibril seated between heaven and earth and returned asking to be wrapped. Allah revealed the opening of Surah al-Muddaththir—initiating his mission of calling the earliest believers (Khadijah, Abu Bakr, Ali, Zayd).",
        },
        "asbabNuzul": {
            "ar": "في صحيح البخاري (حديث ٤) يروي جابر بن عبد الله أن النبي ﷺ حدّث عن فترة الوحي ورؤيته للملك، فأنزل الله {يا أيها المدثر * قم فأنذر}، فحمي الوحي وتتابع بعدها. وتكملها سورة المزمل التي أعدّت قلبه ﷺ بقيام الليل.",
            "fr": "Sahih al-Bukhari (#4) rapporte le récit direct du Prophète ﷺ sur cette reprise solennelle de la Révélation. Les 7 premiers versets posent le programme entier : avertir, magnifier Allah, purifier son cœur et ses actes, donner sans calcul et patienter.",
            "en": "Sahih al-Bukhari (#4) records the Prophet's ﷺ own narration of this moment. The first 7 verses lay out the blueprint of Dawah: warn, magnify Allah, purify oneself, give selflessly, and persevere.",
        },
        "asbabSources": "صحيح البخاري (٤) · صحيح مسلم (١٦١) · تفسير الطبري",
        "lesson": {
            "ar": "التغيير يبدأ بتطهير النفس والإخلاص لله والصبر، قبل دعوة الآخرين.",
            "fr": "Réformer le monde commence par la purification intérieure, la sincérité et la patience.",
            "en": "Transforming society begins with inner purity, sincerity, and patient endurance.",
        },
        "quranRefs": [(74, 1, 7)],
        "bukhariNum": 4,
        "companionIds": [187, 342],
    },
    {
        "step": 3,
        "id": "ad-duha",
        "phase": "meccan_early",
        "yearCe": "611–612 CE",
        "yearHijri": {"ar": "١٢ قبل الهجرة (السنة ٢ للبعثة)", "fr": "12 av. H (An 2)", "en": "12 BH (Year 2)"},
        "location": {"ar": "مكة المكرمة", "fr": "La Mecque", "en": "Mecca"},
        "lat": 21.4180,
        "lng": 39.8210,
        "title": {
            "ar": "نزول سورة الضحى — الطمأنينة الإلهية في لحظات الابتلاء",
            "fr": "La Révélation de Sourate Ad-Duha — Réconfort dans l'épreuve",
            "en": "Surah ad-Duha — Divine Consolation in Moments of Silence",
        },
        "summary": {
            "ar": "تأخر الوحي بضع ليالٍ بسبب مرض ألمّ بالنبي ﷺ، فاستغل بعض المستهزئين ذلك وقالوا: «قد ودّعه ربه». فأنزل الله سورة الضحى بلطفها العميق لتُطمئن قلبه ﷺ وتذكّره برعاية الله له منذ يُتمه وتوصيه باليتيم والسائل.",
            "fr": "Le Prophète ﷺ étant souffrant quelques nuits, la révélation s'interrompit brièvement et des railleurs prétendirent que son Seigneur l'avait abandonné. Allah révéla alors Sourate Ad-Duha — un chef-d'œuvre de tendresse divine rappelant Sa sollicitude constante et appelant à la bonté envers l'orphelin et le nécessiteux.",
            "en": "When revelation paused briefly while the Prophet ﷺ was ill, mockers claimed his Lord had forsaken him. Allah revealed Surah ad-Duha—tenderly reassuring him of unbroken divine care from his orphaned childhood and commanding mercy toward orphans and the needy.",
        },
        "asbabNuzul": {
            "ar": "روى البخاري (٤٩٥٠) عن جندب بن سفيان قال: اشتكى النبي ﷺ فلم يقم ليلة أو ليلتين، فأتت امرأة فقالت: يا محمد ما أرى شيطانك إلا قد تركك، فأنزل الله عز وجل {والضحى * والليل إذا سجى * ما ودعك ربك وما قلى}.",
            "fr": "Selon Sahih al-Bukhari (#4950) d'après Jundub ibn Sufyan, une femme moqueuse lui dit : « Il semble que ton compagnon t'ait délaissé. » C'est à cet instant précis que descendit Sourate Ad-Duha.",
            "en": "Sahih al-Bukhari (#4950) narrates from Jundub ibn Sufyan that a woman mocked the pause in revelation, prompting the immediate descent of Surah ad-Duha.",
        },
        "asbabSources": "صحيح البخاري (٤٩٥٠) · صحيح مسلم (١٧٩٧) · لباب النقول للسيوطي",
        "lesson": {
            "ar": "كلما اشتد الضيق، تذكّر نعم الله السابقة وحوّل ألمك إلى رحمة لليتيم والمحتاج.",
            "fr": "Dans les moments de doute ou d'épreuve, rappelle-toi les bienfaits passés d'Allah et transforme ta gratitude en compassion envers les plus vulnérables.",
            "en": "In hard seasons, recall Allah's past favors and channel gratitude into mercy for the vulnerable.",
        },
        "quranRefs": [(93, 1, 8)],
        "bukhariNum": 4950,
        "companionIds": [48],
    },
    {
        "step": 4,
        "id": "mount-safa",
        "phase": "meccan_early",
        "yearCe": "613 CE",
        "yearHijri": {"ar": "١٠ قبل الهجرة (السنة ٣ للبعثة)", "fr": "10 av. H (An 3)", "en": "10 BH (Year 3)"},
        "location": {"ar": "جبل الصفا ودار الأرقم — مكة", "fr": "Mont Safa & Dar al-Arqam — La Mecque", "en": "Mount Safa & Dar al-Arqam — Mecca"},
        "lat": 21.4212,
        "lng": 39.8277,
        "title": {
            "ar": "الجهر بالدعوة على جبل الصفا — «وَأَنْذِرْ عَشِيرَتَكَ الْأَقْرَبِينَ»",
            "fr": "L'Appel Public sur le Mont Safa & Dar al-Arqam",
            "en": "The Public Call on Mount Safa & Dar al-Arqam",
        },
        "summary": {
            "ar": "بعد ثلاث سنوات من التربية الإيمانية الهادئة في دار الأرقم بن أبي الأرقم، نزل الأمر بالجهر بالدعوة. صعد النبي ﷺ على جبل الصفا ونادى بطون قريش فشهدوا له جميعًا بالصدق والأمانة، ثم دعاهم إلى التوحيد، فواجهه عمه أبو لهب بالعداوة فنزلت سورة المسد.",
            "fr": "Après trois années de formation spirituelle discrète à Dar al-Arqam, l'ordre descendit d'appeler publiquement. Monté sur le Mont Safa, le Prophète ﷺ réunit les clans de Quraysh qui témoignèrent tous de sa véracité absolue, avant qu'Abu Lahab ne l'interrompe avec hostilité.",
            "en": "After three years of quiet nurturing at Dar al-Arqam, the command came to proclaim Islam openly. Standing on Mount Safa, Quraysh testified unanimously to his honesty before he delivered the message of Tawhid—met with fierce hostility from Abu Lahab.",
        },
        "asbabNuzul": {
            "ar": "في صحيح البخاري (٤٧٧٠) عن ابن عباس: لما نزلت {وأنذر عشيرتك الأقربين} صعد النبي ﷺ على الصفا فجعل ينادي قبائل قريش، فقال أبو لهب: تبًا لك سائر اليوم! ألهذا جمعتنا؟ فنزلت {تبت يدا أبي لهب وتب}.",
            "fr": "Sahih al-Bukhari (#4770, Ibn Abbas) lie directement la descente de 26:214 à ce discours historique sur le Mont Safa, puis celle de Sourate Al-Masad (111) suite à l'insulte d'Abu Lahab.",
            "en": "Sahih al-Bukhari (#4770, Ibn Abbas) directly links the revelation of 26:214 to the gathering on Mount Safa, followed by Surah al-Masad (111) in response to Abu Lahab.",
        },
        "asbabSources": "صحيح البخاري (٤٧٧٠) · أسباب النزول للواحدي · سيرة ابن هشام",
        "lesson": {
            "ar": "الأخلاق والصدق قبل الدعوة هما أعظم حجة: لقد عرفوه «الصادق الأمين» قبل أن يصدع بالرسالة.",
            "fr": "L'exemplarité morale précède la parole : ils le connaissaient comme « Le Véridique, le Digne de confiance » avant même son appel public.",
            "en": "Character precedes speech: Quraysh already knew him as al-Sadiq al-Amin before he spoke a word on Mount Safa.",
        },
        "quranRefs": [(26, 214, 216), (111, 1, 3)],
        "bukhariNum": 4770,
        "companionIds": [48, 106],
    },
    {
        "step": 5,
        "id": "abyssinia",
        "phase": "meccan_trials",
        "yearCe": "615 CE",
        "yearHijri": {"ar": "٨ قبل الهجرة (السنة ٥ للبعثة)", "fr": "8 av. H (An 5)", "en": "8 BH (Year 5)"},
        "location": {"ar": "الحبشة (أكسوم — مملكة النجاشي)", "fr": "Abyssinie (Aksoum — Royaume du Négus)", "en": "Abyssinia (Axum — Kingdom of the Negus)"},
        "lat": 14.1310,
        "lng": 38.7205,
        "title": {
            "ar": "الهجرة إلى الحبشة — أرض الملك العادل وتلاوة سورة مريم",
            "fr": "L'Émigration en Abyssinie — Justice du Négus & Sourate Maryam",
            "en": "Migration to Abyssinia — The Just King & Surah Maryam",
        },
        "summary": {
            "ar": "مع اشتداد تعذيب المستضعفين في مكة (كبلال وآل ياسر)، أذن النبي ﷺ لأصحابه بالهجرة إلى الحبشة قائلًا: «إن فيها ملكًا لا يُظلم عنده أحد». وهناك تلا جعفر بن أبي طالب أمام النجاشي آيات من سورة مريم فبكى النجاشي وآواهم بحمايته.",
            "fr": "Face aux persécutions croissantes contre les croyants vulnérables (Bilal, Sumayyah, Yasir), le Prophète ﷺ les orienta vers l'Abyssinie chrétienne : « Il y règne un roi auprès de qui nul n'est opprimé. » Ja'far ibn Abi Talib y récita Sourate Maryam devant le Négus, ému aux larmes.",
            "en": "As torture of vulnerable believers intensified in Mecca, the Prophet ﷺ sent a group across the Red Sea to Abyssinia: 'There is a king there under whom no one is wronged.' Ja'far ibn Abi Talib recited Surah Maryam before the Negus, moving him to tears and securing sanctuary.",
        },
        "asbabNuzul": {
            "ar": "نزلت آيات الزمر {وأرض الله واسعة} لتفتح آفاق الهجرة حفاظًا على الدين والكرامة، وبرزت سورة مريم التي حملها المسلمون الأوائل إلى إفريقيا كجسر للحوار بالحق والحكمة.",
            "fr": "Sourate Az-Zumar (39:10) rappelle que « la terre d'Allah est vaste » pour préserver sa foi et sa dignité, tandis que Sourate Maryam devint le premier pont de dialogue respectueux entre l'Islam naissant et les chrétiens d'Afrique.",
            "en": "Surah al-Zumar (39:10) reminded believers that 'Allah's earth is spacious,' while Surah Maryam served as a dignified bridge of dialogue with the Christian kingdom of Abyssinia.",
        },
        "asbabSources": "صحيح البخاري (٣٨٧٥) · مسند أحمد (١٧٤٠) · الرحيق المختوم",
        "lesson": {
            "ar": "الإسلام يُقدّر العدل والإنصاف أينما وُجد، ويعرّف بالحق بالحكمة وحسن البيان.",
            "fr": "L'Islam honore la justice où qu'elle se trouve et présente la vérité avec noblesse, calme et respect.",
            "en": "Islam honors justice wherever it exists and conveys truth through wisdom, dignity, and clarity.",
        },
        "quranRefs": [(39, 10, 10), (19, 16, 21)],
        "bukhariNum": 3875,
        "companionIds": [529],
    },
    {
        "step": 6,
        "id": "islam-umar",
        "phase": "meccan_trials",
        "yearCe": "616 CE",
        "yearHijri": {"ar": "٧ قبل الهجرة (السنة ٦ للبعثة)", "fr": "7 av. H (An 6)", "en": "7 BH (Year 6)"},
        "location": {"ar": "مكة المكرمة (بيت فاطمة بنت الخطاب)", "fr": "La Mecque (Maison de Fatima bint al-Khattab)", "en": "Mecca (House of Fatimah bint al-Khattab)"},
        "lat": 21.4250,
        "lng": 39.8300,
        "title": {
            "ar": "إسلام حمزة وعمر بن الخطاب — «ما زلنا أعزّة منذ أسلم عمر»",
            "fr": "La Conversion de Hamza & d'Umar ibn al-Khattab (Sourate Ta-Ha)",
            "en": "Embracing Islam: Hamza & Umar ibn al-Khattab (Surah Ta-Ha)",
        },
        "summary": {
            "ar": "في لحظة فارقة من تاريخ الدعوة المكية، شرح الله صدر حمزة بن عبد المطلب ثم عمر بن الخطاب رضي الله عنهما بعد استجابة دعوة النبي ﷺ وتأثر عمر العميق بأوائل سورة طه؛ فأصبح المسلمون يصلّون جهرًا عند الكعبة لأول مرة.",
            "fr": "À un tournant décisif, Hamza puis Umar ibn al-Khattab (RA) embrassèrent l'Islam. Bouleversé par la beauté des premiers versets de Sourate Ta-Ha lus chez sa sœur, Umar rejoignit le Prophète ﷺ et permit aux musulmans de prier ouvertement devant la Ka'bah.",
            "en": "At a pivotal turning point, Hamza and then Umar ibn al-Khattab (RA) embraced Islam—Umar's heart profoundly moved by the opening verses of Surah Ta-Ha—allowing believers to pray openly at the Ka'bah for the first time.",
        },
        "asbabNuzul": {
            "ar": "نزلت أوائل سورة طه تخفيفًا عن النبي ﷺ {ما أنزلنا عليك القرآن لتشقى} وبيانًا لعظمة التوحيد، وكانت هذه الآيات سببًا في إسلام الفاروق عمر رضي الله عنه. قال ابن مسعود في البخاري (٣٨٦٣): «ما زلنا أعزّة منذ أسلم عمر».",
            "fr": "Les versets d'ouverture de Ta-Ha apaisaient le Prophète ﷺ (« Nous n'avons pas fait descendre le Coran sur toi pour que tu sois malheureux ») ; leur force spirituelle bouleversa Umar. Ibn Mas'ud témoigne dans Bukhari (#3863) : « Nous n'avons cessé d'être forts depuis qu'Umar est devenu musulman. »",
            "en": "The opening of Ta-Ha comforted the Prophet ﷺ ('We did not send down the Quran to cause you distress') and catalyzed Umar's transformation, celebrated by Ibn Mas'ud in Bukhari (#3863).",
        },
        "asbabSources": "صحيح البخاري (٣٨٦٣) · سيرة ابن هشام · تفسير ابن كثير",
        "lesson": {
            "ar": "لا تيأس أبدًا من هداية القلوب؛ فالقرآن يلامس الفطرة ويحوّل أشد الخصوم إلى أعظم النصراء.",
            "fr": "Ne désespère jamais de la guidée des cœurs : la parole d'Allah peut transformer l'adversaire le plus farouche en pilier de la vérité.",
            "en": "Never despair of any heart: the Quran's beauty can transform the fiercest opponent into a lifelong defender of truth.",
        },
        "quranRefs": [(20, 1, 5), (20, 14, 14)],
        "bukhariNum": 3863,
        "companionIds": [165, 529],
    },
    {
        "step": 7,
        "id": "year-of-sorrow",
        "phase": "meccan_trials",
        "yearCe": "617–619 CE",
        "yearHijri": {"ar": "٦–٣ قبل الهجرة (الحصار وعام الحزن)", "fr": "6–3 av. H (Boycott & Année de la Tristesse)", "en": "6–3 BH (Boycott & Year of Sorrow)"},
        "location": {"ar": "شِعب أبي طالب — مكة المكرمة", "fr": "Vallée d'Abi Talib — La Mecque", "en": "Valley of Abu Talib — Mecca"},
        "lat": 21.4280,
        "lng": 39.8355,
        "title": {
            "ar": "حصار الشِّعب وعام الحزن — رحيل خديجة وأبي طالب وسورة يوسف",
            "fr": "Le Boycott & l'Année de la Tristesse ('Am al-Huzn) — Sourate Yusuf",
            "en": "The Siege & The Year of Sorrow ('Am al-Huzn) — Surah Yusuf",
        },
        "summary": {
            "ar": "فرضت قريش حصارًا قاسيًا لثلاث سنوات على بني هاشم في شِعب أبي طالب حتى أكلوا أوراق الشجر، وبعد نقض الصحيفة توالت الفاجعة بوفاة السند الداخلي خديجة رضي الله عنها والسند الخارجي عمه أبي طالب في عام واحد سُمي «عام الحزن».",
            "fr": "Après trois années d'un blocus affamant dans la vallée d'Abi Talib, le Prophète ﷺ perdit la même année les deux piliers humains de sa vie : son épouse bien-aimée Khadijah (RA) et son oncle protecteur Abu Talib. C'est « l'Année de la Tristesse ».",
            "en": "Following a brutal three-year boycott in the valley of Abu Talib, the Prophet ﷺ lost both his beloved wife Khadijah (RA) and his protective uncle Abu Talib in the same year—remembered forever as 'Am al-Huzn (the Year of Sorrow).",
        },
        "asbabNuzul": {
            "ar": "في هذه الحقبة العصيبة نزلت سورة يوسف كاملة لتسلي قلب النبي ﷺ وتؤكد أن العاقبة للصابرين بعد الفقد والابتلاء، كما نزلت آيات الأنعام لتخفف حزنه على تكذيب قومه.",
            "fr": "Durant cette période de deuil profond descendit Sourate Yusuf pour consoler le cœur du Prophète ﷺ : après l'épreuve, l'exil et la perte, vient toujours la délivrance d'Allah (« Ne désespérez pas de la miséricorde d'Allah »).",
            "en": "Surah Yusuf descended during this heavy season of grief to console the Prophet ﷺ—showing how betrayal, loss, and exile culminate in relief and reunion ('Never despair of the mercy of Allah').",
        },
        "asbabSources": "صحيح البخاري (٣٨١٨) · تفسير ابن كثير (مقدمة سورة يوسف)",
        "lesson": {
            "ar": "الأنبياء بشر يبكون ويحزنون، لكن حزنهم لا يتحول إلى يأس؛ «إنما أشكو بثي وحزني إلى الله».",
            "fr": "La tristesse humaine est compatible avec la foi la plus haute : on confie sa peine à Allah sans jamais céder au désespoir.",
            "en": "Deep grief coexists with the highest faith: pour sorrow out to Allah while refusing despair.",
        },
        "quranRefs": [(12, 86, 87)],
        "bukhariNum": 3818,
        "companionIds": [342],
    },
    {
        "step": 8,
        "id": "taif-nakhlah",
        "phase": "meccan_trials",
        "yearCe": "619–620 CE",
        "yearHijri": {"ar": "٣ قبل الهجرة (السنة ١٠ للبعثة)", "fr": "3 av. H (An 10)", "en": "3 BH (Year 10)"},
        "location": {"ar": "الطائف ووادي نخلة", "fr": "Taïf & Vallée de Nakhlah", "en": "Ta'if & Valley of Nakhlah"},
        "lat": 21.2703,
        "lng": 40.4158,
        "title": {
            "ar": "رحلة الطائف — قمة الرحمة النبوية وإيمان نفر من الجن",
            "fr": "Le Voyage à Taïf — Le Sommet de la Miséricorde & les Djinns de Nakhlah",
            "en": "Journey to Ta'if — Pinnacle of Mercy & The Jinn at Nakhlah",
        },
        "summary": {
            "ar": "سار النبي ﷺ ماشيًا إلى الطائف التماسًا للنصرة، فآذاه سفهاؤها بالحجارة حتى أُدميت قدماه الشريفتان. ولما عرض عليه ملك الجبال أن يُطبق عليهم الأخشبين رفض قائلًا: «بل أرجو أن يخرج الله من أصلابهم من يعبد الله وحده». وفي طريق العودة بنخلة استمع نفر من الجن لقراءته فآمنوا.",
            "fr": "Parti à pied chercher refuge à Taïf, le Prophète ﷺ fut chassé à coups de pierres jusqu'au sang. Lorsque l'Ange des Montagnes proposa d'écraser la ville, il refusa avec une miséricorde inouïe : « J'espère plutôt qu'Allah fera sortir de leur descendance des gens qui L'adoreront Seul. » Au retour à Nakhlah, des Djinns entendirent sa récitation et crurent.",
            "en": "Walking to Ta'if seeking support, the Prophet ﷺ was pelted with stones until his feet bled. When the Angel of the Mountains offered to crush the city, he refused: 'Rather, I hope Allah brings from their descendants people who worship Him alone.' On his return at Nakhlah, a group of Jinn heard his recitation and believed.",
        },
        "asbabNuzul": {
            "ar": "حين صدّ أهل الطائف، سخّر الله له في وادي نخلة نفرًا من الجن استمعوا للقرآن وعادوا إلى قومهم منذرين، فأنزل الله خبرهم تسليةً وتثبيتًا في سورة الأحقاف (٢٩–٣١) وسورة الجن.",
            "fr": "Au moment où les portes humaines semblaient se fermer à Taïf, Allah envoya un groupe de Djinns écouter sa prière nocturne à Nakhlah et en révéla le récit dans Sourate Al-Ahqaf (46:29–31) et Al-Jinn (72) pour honorer et apaiser Son Messager ﷺ.",
            "en": "Just when human doors closed at Ta'if, Allah sent Jinn to listen to his night prayer at Nakhlah—revealing Surah al-Ahqaf (46:29–31) and Surah al-Jinn (72) to reassure him.",
        },
        "asbabSources": "صحيح البخاري (٣٢٣١) · صحيح مسلم (١٧٩٥) · أسباب النزول",
        "lesson": {
            "ar": "الرحمة عند القدرة على الانتقام هي أعظم علامات النبوة والكمال الأخلاقي.",
            "fr": "Répondre à la blessure par le pardon et la prière pour les générations futures : voilà la grandeur prophétique.",
            "en": "Responding to cruelty with forgiveness and hope for future generations is the signature of Prophetic mercy.",
        },
        "quranRefs": [(46, 29, 31)],
        "bukhariNum": 3231,
        "companionIds": [342],
    },
    {
        "step": 9,
        "id": "isra-miraj",
        "phase": "meccan_trials",
        "yearCe": "620–621 CE",
        "yearHijri": {"ar": "٢ قبل الهجرة (السنة ١١ للبعثة)", "fr": "2 av. H (An 11)", "en": "2 BH (Year 11)"},
        "location": {"ar": "المسجد الأقصى — القدس الشريف", "fr": "Al-Masjid al-Aqsa — Jérusalem", "en": "Al-Masjid al-Aqsa — Jerusalem"},
        "lat": 31.7767,
        "lng": 35.2345,
        "title": {
            "ar": "الإسراء والمعراج — الرباط مع الأقصى وهدية الصلوات الخمس",
            "fr": "Al-Isra' wal-Mi'raj — Le Voyage Nocturne & le Don des 5 Prières",
            "en": "Al-Isra' & Al-Mi'raj — Night Journey & Gift of the 5 Prayers",
        },
        "summary": {
            "ar": "جبرًا لخاطره ﷺ بعد عام الحزن والطائف، أسرى الله به ليلًا من المسجد الحرام إلى المسجد الأقصى حيث أمّ الأنبياء جميعًا، ثم عُرج به إلى السماوات العلا حيث فُرضت الصلوات الخمس وتلقّى خواتيم سورة البقرة.",
            "fr": "En consolation suprême après Taïf, Allah fit voyager le Prophète ﷺ de nuit de La Mecque à Al-Masjid al-Aqsa (Jérusalem), où il dirigea la prière de tous les Prophètes, puis l'éleva au-delà des cieux où furent prescrites les 5 prières quotidiennes — seul pilier révélé directement au-dessus des cieux.",
            "en": "As ultimate divine honor after Ta'if, Allah took the Prophet ﷺ by night from Mecca to Al-Masjid al-Aqsa in Jerusalem, where he led all Prophets in prayer, and ascended through the heavens where the five daily prayers were gifted directly to the Ummah.",
        },
        "asbabNuzul": {
            "ar": "افتُتحت سورة الإسراء بتسبيح الله على هذه المعجزة الكبرى وربطت إلى الأبد بين المسجد الحرام والمسجد الأقصى، كما أشارت سورة النجم (١٣–١٨) إلى ما رآه النبي ﷺ عند سدرة المنتهى.",
            "fr": "Sourate Al-Isra' (17:1) scelle pour l'éternité le lien sacré entre La Mecque et Jérusalem, tandis que Sourate An-Najm (53:13–18) évoque la vision sublime près du Lotus de la Limite (Sidrat al-Muntaha).",
            "en": "Surah al-Isra' (17:1) forever bonds the Sacred Mosque in Mecca with Al-Aqsa in Jerusalem, while Surah al-Najm (53:13–18) describes his ascent to Sidrat al-Muntaha.",
        },
        "asbabSources": "صحيح البخاري (٣٨٨٧) · صحيح مسلم (١٦٢) · تفسير ابن كثير",
        "lesson": {
            "ar": "الصلاة هي «معراج المؤمن» اليومي وهدية السماء لتجديد الصلة بالله خمس مرات كل يوم.",
            "fr": "La prière quotidienne (Salat) est notre propre « ascension » spirituelle : le rendez-vous de réconfort offert au cœur du croyant cinq fois par jour.",
            "en": "The five daily prayers are the believer's daily ascension—a direct sanctuary of peace offered five times every day.",
        },
        "quranRefs": [(17, 1, 1), (53, 13, 18)],
        "bukhariNum": 3887,
        "companionIds": [8, 106],
    },
    {
        "step": 10,
        "id": "aqabah",
        "phase": "meccan_trials",
        "yearCe": "621–622 CE",
        "yearHijri": {"ar": "١ قبل الهجرة (السنة ١٢–١٣ للبعثة)", "fr": "1 av. H (An 12–13)", "en": "1 BH (Year 12–13)"},
        "location": {"ar": "العقبة (منى — قرب مكة)", "fr": "Al-Aqabah (Mina — près de La Mecque)", "en": "Al-Aqabah (Mina — near Mecca)"},
        "lat": 21.4133,
        "lng": 39.8933,
        "title": {
            "ar": "بيعتا العقبة — ميلاد الأنصار وطلائع الهجرة إلى المدينة",
            "fr": "Les Serments d'Al-Aqabah — La Naissance des Ansar",
            "en": "The Pledges of Al-Aqabah — Birth of the Ansar",
        },
        "summary": {
            "ar": "في موسم الحج، التقى النبي ﷺ سرًا بوفود من الأوس والخزرج من يثرب فبايعوه على التوحيد ومكارم الأخلاق ثم على النصرة والحماية في بيعة العقبة الثانية (٧٣ رجلًا وامرأتان)، وأرسل معهم مصعب بن عمير أول سفير ومعلم للقرآن في الإسلام.",
            "fr": "Durant le pèlerinage, des délégations de Yathrib (Aws et Khazraj) rencontrèrent secrètement le Prophète ﷺ à Al-Aqabah. Ils prêtèrent serment sur le monothéisme, l'éthique et la protection mutuelle, et le Prophète ﷺ envoya Mus'ab ibn Umayr enseigner le Coran à Médine.",
            "en": "During Hajj, pilgrims from Yathrib met the Prophet ﷺ secretly at Aqabah, pledging faith, moral integrity, and protection (73 men and 2 women at the Second Pledge). He dispatched Mus'ab ibn Umayr as Islam's first ambassador-teacher of the Quran.",
        },
        "asbabNuzul": {
            "ar": "روى قتادة وابن عباس أن دعاء {رب أدخلني مدخل صدق وأخرجني مخرج صدق} (الإسراء ٨٠) نزل تمهيدًا للهجرة المباركة: خروج صدق من مكة ودخول صدق إلى المدينة المنورة.",
            "fr": "Selon Qatadah et Ibn Abbas (Tafsir Ibn Kathir), l'invocation de Sourate Al-Isra' (17:80) — « Fais-moi entrer par une entrée de vérité et sortir par une sortie de vérité » — fut révélée en préparation directe de l'Hégire vers Médine.",
            "en": "Classical exegetes (Qatadah, Ibn Abbas) report that Surah al-Isra' (17:80)—'Cause me to enter a sound entrance and exit a sound exit'—was revealed preparing the way for the Hijrah.",
        },
        "asbabSources": "صحيح البخاري (٣٨٩٢) · جامع الترمذي (٣١٣٩) · تفسير ابن كثير",
        "lesson": {
            "ar": "التربية القرآنية الهادئة (كما فعل مصعب بن عمير) تفتح القلوب والمدن قبل أي قوة.",
            "fr": "L'enseignement doux et sincère du Coran (à l'exemple de Mus'ab ibn Umayr) ouvre les cœurs bien mieux que la contrainte.",
            "en": "Patient, sincere education in the Quran (exemplified by Mus'ab ibn Umayr) wins hearts before anything else.",
        },
        "quranRefs": [(17, 80, 81)],
        "bukhariNum": 3892,
        "companionIds": [48],
    },
    {
        "step": 11,
        "id": "hijrah-thawr",
        "phase": "hijrah",
        "yearCe": "622 CE",
        "yearHijri": {"ar": "١ هـ · صفر / ربيع الأول (بداية التقويم الهجري)", "fr": "1 H · Début du calendrier hégirien", "en": "1 AH · Start of Hijri Era"},
        "location": {"ar": "غار ثور — جنوب مكة", "fr": "Grotte de Thawr — Sud de La Mecque", "en": "Cave of Thawr — South of Mecca"},
        "lat": 21.3772,
        "lng": 39.8498,
        "title": {
            "ar": "الهجرة النبوية وغار ثور — «لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا»",
            "fr": "L'Hégire & la Grotte de Thawr — « Ne t'afflige pas, Allah est avec nous »",
            "en": "The Hijrah & Cave of Thawr — 'Do Not Grieve, Allah Is With Us'",
        },
        "summary": {
            "ar": "لما تآمرت قريش لقتله ﷺ، خرج ليلًا مع رفيقه أبي بكر الصديق رضي الله عنه بتخطيط محكم وأخذ كامل بالأسباب (دليل موثوق، خط سير جنوبي، وتموين سري عبر أسماء وعبد الله)، وأقاما ثلاث ليالٍ في غار ثور والمطاردون فوق رؤوسهم.",
            "fr": "Face au complot d'assassinat de Quraysh, le Prophète ﷺ quitta La Mecque de nuit avec son compagnon Abu Bakr (RA), combinant planification rigoureuse (guide, route sud, logistique d'Asma' et Abdullah) et confiance absolue en Allah dans la grotte de Thawr.",
            "en": "Escaping Quraysh's assassination plot, the Prophet ﷺ departed by night with Abu Bakr (RA)—combining meticulous planning (guide, southern detour, Asma's supply chain) with total reliance on Allah while trackers stood right above the Cave of Thawr.",
        },
        "asbabNuzul": {
            "ar": "خلّد القرآن هذا الموقف في سورة التوبة (٤٠) {ثاني اثنين إذ هما في الغار إذ يقول لصاحبه لا تحزن إن الله معنا}، وفي صحيح البخاري (٣٦٥٣) يروي أبو بكر قوله: «يا رسول الله لو أن أحدهم نظر تحت قدميه لأبصرنا»، فأجابه ﷺ: «ما ظنك باثنين الله ثالثهما!».",
            "fr": "Le Coran immortalise cette scène dans Sourate At-Tawbah (9:40), confirmée mot pour mot par le témoignage d'Abu Bakr dans Sahih al-Bukhari (#3653) : « Que penses-tu de deux hommes dont Allah est le troisième ? »",
            "en": "Surah al-Tawbah (9:40) immortalizes this cave dialogue, corroborated directly by Abu Bakr's own testimony in Sahih al-Bukhari (#3653): 'What do you think of two when Allah is their third?'",
        },
        "asbabSources": "صحيح البخاري (٣٦٥٣) · صحيح مسلم (٢٣٨١) · تفسير ابن كثير",
        "lesson": {
            "ar": "التوكل الصحيح يجمع بين أقصى درجات التخطيط البشري وأعمق درجات اليقين بمعية الله.",
            "fr": "La vraie confiance en Allah (Tawakkul) unit l'excellence de la préparation humaine à la sérénité absolue du cœur.",
            "en": "True Tawakkul marries thorough human preparation with unshakeable certainty in Allah's protection.",
        },
        "quranRefs": [(9, 40, 40)],
        "bukhariNum": 3653,
        "companionIds": [8, 165],
    },
    {
        "step": 12,
        "id": "arrival-medina",
        "phase": "medinan_build",
        "yearCe": "622 CE",
        "yearHijri": {"ar": "١ هـ · ربيع الأول", "fr": "1 H · Rabi' al-Awwal", "en": "1 AH · Rabi' al-Awwal"},
        "location": {"ar": "قباء والمدينة المنورة (المسجد النبوي)", "fr": "Quba & Médine (Al-Masjid an-Nabawi)", "en": "Quba & Medina (Al-Masjid an-Nabawi)"},
        "lat": 24.4672,
        "lng": 39.6111,
        "title": {
            "ar": "الوصول إلى قباء والمدينة — المسجد والمؤاخاة وصحيفة المدينة",
            "fr": "L'Arrivée à Quba & Médine — Mosquée, Fraternité & Charte de Médine",
            "en": "Arrival in Quba & Medina — Mosque, Brotherhood & Medina Charter",
        },
        "summary": {
            "ar": "أسّس النبي ﷺ أول مسجد في الإسلام بقباء، ثم دخل المدينة المنورة فاستقبله أهلها بالفرح، فبنى المسجد النبوي بيديه مع أصحابه، وآخى بين المهاجرين والأنصار في أروع نموذج للتكافل، وكتب «صحيفة المدينة» المنظّمة للعيش المشترك.",
            "fr": "Le Prophète ﷺ bâtit d'abord la mosquée de Quba, entra à Médine accueilli dans l'allégresse, construisit de ses mains la Mosquée du Prophète, scella la fraternité (Mu'akhat) entre Muhajirun et Ansar, et rédigea la Charte de Médine garantissant justice et coexistence.",
            "en": "Building Islam's first mosque at Quba and entering Medina to joyful welcome, the Prophet ﷺ built Al-Masjid an-Nabawi alongside his Companions, forged brotherhood between Muhajirun and Ansar, and drafted the Medina Charter establishing civic justice.",
        },
        "asbabNuzul": {
            "ar": "أشاد القرآن بمسجد قباء في سورة التوبة (١٠٨) {لمسجد أُسس على التقوى من أول يوم أحق أن تقوم فيه}، وبدأت المرحلة المدنية بسورة البقرة لتضع أسس المجتمع الراشد والتشريع والعدل.",
            "fr": "Sourate At-Tawbah (9:108) loue la mosquée de Quba « fondée dès le premier jour sur la piété », tandis que Sourate Al-Baqarah inaugure la période médinoise pour bâtir une société juste, solidaire et consciente d'Allah.",
            "en": "Surah al-Tawbah (9:108) praises the Mosque of Quba 'founded upon piety from the first day,' while Surah al-Baqarah opens the Medinan phase to establish ethics, law, and community solidarity.",
        },
        "asbabSources": "صحيح البخاري (٣٩٠٦) · سيرة ابن هشام · تفسير الطبري",
        "lesson": {
            "ar": "المجتمع المسلم يُبنى على ثلاثة أسس: العبادة (المسجد)، التكافل (المؤاخاة)، والعدل والمواطنة (الصحيفة).",
            "fr": "Une société équilibrée repose sur trois fondations : la spiritualité (la mosquée), la solidarité fraternelle et l'État de droit (la Charte).",
            "en": "A thriving community rests on three pillars: spiritual grounding (mosque), social solidarity (brotherhood), and civic justice (charter).",
        },
        "quranRefs": [(9, 108, 108), (2, 1, 5)],
        "bukhariNum": 3906,
        "companionIds": [8, 120],
    },
    {
        "step": 13,
        "id": "qiblah-ramadan",
        "phase": "medinan_build",
        "yearCe": "624 CE",
        "yearHijri": {"ar": "٢ هـ · شعبان (السنة ١٥ للبعثة)", "fr": "2 H · Sha'ban (An 15)", "en": "2 AH · Sha'ban (Year 15)"},
        "location": {"ar": "مسجد القبلتين — المدينة المنورة", "fr": "Masjid al-Qiblatayn — Médine", "en": "Masjid al-Qiblatayn — Medina"},
        "lat": 24.4842,
        "lng": 39.5788,
        "title": {
            "ar": "تحويل القبلة إلى الكعبة وفرض صيام رمضان",
            "fr": "Le Changement de la Qiblah vers la Ka'bah & Le Jeûne de Ramadan",
            "en": "Change of the Qiblah to the Ka'bah & Prescription of Ramadan",
        },
        "summary": {
            "ar": "بعد ستة عشر أو سبعة عشر شهرًا من الصلاة نحو بيت المقدس، كان النبي ﷺ يُقلب وجهه في السماء شوقًا للقبلة الإبراهيمية (الكعبة)، فأجاب الله رجاءه بنزول آية تحويل القبلة، وتبعها في نفس الشهر فرض صيام رمضان المبارك.",
            "fr": "Après 16 à 17 mois de prière orientée vers Jérusalem, le Prophète ﷺ espérait se tourner vers la Ka'bah d'Abraham (AS). Allah exauça son désir en révélant le changement de Qiblah, suivi peu après de la prescription du mois béni de Ramadan.",
            "en": "After 16–17 months praying toward Jerusalem, the Prophet ﷺ yearned for the Ka'bah of Ibrahim (AS). Allah answered with the Qiblah verse, followed soon after by the prescription of fasting in the blessed month of Ramadan.",
        },
        "asbabNuzul": {
            "ar": "في صحيح البخاري (٣٩٩) عن البراء بن عازب: صلى النبي ﷺ نحو بيت المقدس ستة عشر أو سبعة عشر شهرًا وكان يعجبه أن تكون قبلته قِبل البيت، فأنزل الله {قد نرى تقلب وجهك في السماء فلنولينك قبلة ترضاها}.",
            "fr": "Sahih al-Bukhari (#399, Al-Bara' ibn Azib) raconte comment les croyants se sont immédiatement tournés vers la Ka'bah dès la révélation de 2:144, illustrant la promptitude de leur obéissance et l'unité spirituelle de la Oumma.",
            "en": "Sahih al-Bukhari (#399, al-Bara' ibn Azib) details the exact descent of 2:144, marking the spiritual unity of the global Ummah around the Ka'bah.",
        },
        "asbabSources": "صحيح البخاري (٣٩٩) · أسباب النزول للواحدي · تفسير ابن كثير",
        "lesson": {
            "ar": "وحدة القبلة رمز لوحدة الأمة رغم تنوع ألسنتها وأوطانها، وغاية الصيام هي التقوى.",
            "fr": "Une seule Qiblah unit les cœurs de toute la Oumma par-delà les frontières, et le but du jeûne est l'éveil de la conscience d'Allah (Taqwa).",
            "en": "One Qiblah unites the Ummah across every land, and the purpose of fasting is cultivating Taqwa.",
        },
        "quranRefs": [(2, 144, 144), (2, 183, 183)],
        "bukhariNum": 399,
        "companionIds": [120, 48],
    },
    {
        "step": 14,
        "id": "badr",
        "phase": "medinan_build",
        "yearCe": "624 CE",
        "yearHijri": {"ar": "٢ هـ · ١٧ رمضان", "fr": "2 H · 17 Ramadan", "en": "2 AH · 17 Ramadan"},
        "location": {"ar": "بدر (جنوب غرب المدينة)", "fr": "Badr (Sud-Ouest de Médine)", "en": "Badr (Southwest of Medina)"},
        "lat": 23.7800,
        "lng": 38.7900,
        "title": {
            "ar": "غزوة بدر الكبرى — يوم الفرقان واستجابة الدعاء",
            "fr": "La Bataille de Badr — Le Jour du Discernement (Yawm al-Furqan)",
            "en": "The Battle of Badr — The Day of Criterion (Yawm al-Furqan)",
        },
        "summary": {
            "ar": "وقف ٣١٣ مؤمنًا في بدر أمام جيش يفوقهم ثلاث مرات عددًا وعدّة. قضى النبي ﷺ ليلته متضرعًا إلى الله يرفع يديه بالدعاء، وشاور أصحابه فأخذ برأي الحباب بن المنذر في اختيار موقع الماء، فنصرهم الله نصرًا مؤزرًا، وأمر ﷺ بحسن معاملة الأسرى وجعل فداء بعضهم تعليم أبناء المدينة القراءة والكتابة.",
            "fr": "À Badr, 313 croyants firent face à une armée trois fois plus nombreuse. Le Prophète ﷺ passa la nuit en invocation intense, consulta ses Compagnons (Shura) sur le terrain, et remporta une victoire décisive. Fait remarquable : la rançon des prisonniers lettrés fut d'enseigner la lecture et l'écriture aux enfants de Médine.",
            "en": "At Badr, 313 believers faced a force three times their size. The Prophet ﷺ prayed earnestly all night, consulted his Companions on strategy, and achieved a decisive survival victory—famously allowing literate captives to earn freedom by teaching Medina's children to read and write.",
        },
        "asbabNuzul": {
            "ar": "نزلت سورة الأنفال في أحداث بدر ودروسها، ومنها قوله تعالى {إذ تستغيثون ربكم فاستجاب لكم} (الأنفال ٩) توثيقًا لدعاء النبي ﷺ المروي في صحيح البخاري (٣٩٥٣).",
            "fr": "Sourate Al-Anfal descendit autour des événements de Badr : le verset 8:9 immortalise la supplication ardente du Prophète ﷺ (Sahih al-Bukhari #3953) et enseigne que la victoire vient d'Allah seul, non de l'orgueil humain.",
            "en": "Surah al-Anfal addressed Badr's lessons: verse 8:9 records Allah's response to the Prophet's ﷺ heartfelt supplication (Sahih al-Bukhari #3953), reminding believers to stay humble in victory.",
        },
        "asbabSources": "صحيح البخاري (٣٩٥٣) · صحيح مسلم (١٧٦٣) · أسباب النزول للواحدي",
        "lesson": {
            "ar": "الشورى، والدعاء الصادق، وجعل التعليم ومحو الأمية أولوية حتى في أوقات الأزمات.",
            "fr": "Consultation (Shura), invocation sincère, et priorité absolue donnée à l'instruction même au lendemain d'une crise.",
            "en": "Consultation (Shura), sincere prayer, and prioritizing literacy even in the aftermath of conflict.",
        },
        "quranRefs": [(8, 9, 10)],
        "bukhariNum": 3953,
        "companionIds": [48, 165, 187],
    },
    {
        "step": 15,
        "id": "uhud",
        "phase": "medinan_build",
        "yearCe": "625 CE",
        "yearHijri": {"ar": "٣ هـ · شوال (السنة ١٦ للبعثة)", "fr": "3 H · Shawwal (An 16)", "en": "3 AH · Shawwal (Year 16)"},
        "location": {"ar": "جبل أُحد — المدينة المنورة", "fr": "Mont Uhud — Médine", "en": "Mount Uhud — Medina"},
        "lat": 24.5030,
        "lng": 39.6115,
        "title": {
            "ar": "غزوة أُحد — درس الطاعة والرفق والنهوض بعد الانكسار",
            "fr": "La Bataille d'Uhud — Discipline, Clémence & Consultation (Shura)",
            "en": "The Battle of Uhud — Discipline, Gentleness & Resilience",
        },
        "summary": {
            "ar": "في أُحد، كاد النصر يكتمل لولا نزول أغلب الرماة عن الجبل قبل الأوان؛ فانقلبت الكفة، واستُشهد سبعون صحابيًا بينهم حمزة رضي الله عنه، وجُرح النبي ﷺ. ومع شدة المصاب، عاملهم ﷺ بالرفق والعفو وشاورهم.",
            "fr": "À Uhud, la victoire bascula lorsque la majorité des archers quitta sa position trop tôt : 70 Compagnons dont Hamza tombèrent martyrs et le Prophète ﷺ fut blessé. Pourtant, au lieu de la colère, le Coran lui recommanda la douceur, le pardon et la consultation (3:159).",
            "en": "At Uhud, early victory turned into severe loss when most archers left their hill post prematurely; 70 Companions including Hamza were martyred and the Prophet ﷺ was wounded. Yet Quran 3:159 praised his gentle leadership, commanding forgiveness and continued consultation.",
        },
        "asbabNuzul": {
            "ar": "نزلت نحو ٦٠ آية من سورة آل عمران تحلل أسباب ما جرى بأُحد بصدق وشفافية تربوية، وتواسي المؤمنين {ولا تهنوا ولا تحزنوا} وتقرّر قاعدة القيادة النبوية في {فبما رحمة من الله لنت لهم... وشاورهم في الأمر}.",
            "fr": "Près de 60 versets de Sourate Al 'Imran analysent Uhud avec une franchise pédagogique remarquable : pas d'excuses faciles, mais un relèvement moral (« Ne vous laissez pas abattre ») et la règle d'or du leadership bienveillant (3:159).",
            "en": "Roughly 60 verses of Surah Al 'Imran candidly diagnose the lessons of Uhud, uplifting believers ('Do not weaken or grieve') and enshrining merciful consultative leadership (3:159).",
        },
        "asbabSources": "صحيح البخاري (٤٠٤٣) · تفسير ابن كثير (آل عمران ١٣٩–١٥٩)",
        "lesson": {
            "ar": "القيادة الحقيقية تظهر عند الهزيمة: باللين والعفو ومراجعة الأخطاء دون تفرّق.",
            "fr": "La vraie grandeur d'un leader se révèle dans l'adversité : douceur, pardon, responsabilité collective et persévérance.",
            "en": "True leadership shines in setback: gentleness, forgiveness, honest self-audit, and unity.",
        },
        "quranRefs": [(3, 139, 140), (3, 159, 159)],
        "bukhariNum": 4043,
        "companionIds": [8, 120],
    },
    {
        "step": 16,
        "id": "khandaq",
        "phase": "medinan_build",
        "yearCe": "627 CE",
        "yearHijri": {"ar": "٥ هـ · شوال (السنة ١٨ للبعثة)", "fr": "5 H · Shawwal (An 18)", "en": "5 AH · Shawwal (Year 18)"},
        "location": {"ar": "شمال المدينة (الخندق)", "fr": "Nord de Médine (Le Fossé)", "en": "North of Medina (The Trench)"},
        "lat": 24.4780,
        "lng": 39.5960,
        "title": {
            "ar": "غزوة الأحزاب (الخندق) — «لَقَدْ كَانَ لَكُمْ فِي رَسُولِ اللَّهِ أُسْوَةٌ حَسَنَةٌ»",
            "fr": "La Bataille du Fossé (Al-Khandaq) — Innovation & Exemplarité",
            "en": "Battle of the Trench (Al-Khandaq) — Innovation & Noble Example",
        },
        "summary": {
            "ar": "حاصر تحالفٌ من ١٠ آلاف مقاتل المدينة المنورة في برد وجوع شديد. أخذ النبي ﷺ بمشورة سلمان الفارسي في حفر الخندق — وهو تكتيك لم تعرفه العرب — وحفر بيديه الشريفتين مع أصحابه وهو يبشّرهم بالمستقبل، حتى أرسل الله ريحًا شديدة فرّقت الأحزاب.",
            "fr": "Assiégés par une coalition de 10 000 hommes dans le froid et la faim, les musulmans adoptèrent l'idée novatrice de Salman al-Farisi : creuser un fossé défensif. Le Prophète ﷺ creusa lui-même côte à côte avec ses Compagnons jusqu'à ce qu'un vent violent disperse la coalition.",
            "en": "Besieged by a 10,000-strong coalition in bitter cold and hunger, the Prophet ﷺ embraced Salman al-Farisi's innovative trench defense—digging rock alongside his Companions himself until a fierce wind scattered the coalition.",
        },
        "asbabNuzul": {
            "ar": "نزلت سورة الأحزاب واصفةً شدة الموقف {إذ جاؤوكم من فوقكم ومن أسفل منكم} ومبيّنةً أن النبي ﷺ كان قدوة عملية في الثبات والعمل الجماعي {لقد كان لكم في رسول الله أسوة حسنة}.",
            "fr": "Sourate Al-Ahzab (33:9–21) décrit l'angoisse extrême du siège et proclame au cœur de cette épreuve le verset universel : « Vous avez certes dans le Messager d'Allah un excellent modèle » (33:21).",
            "en": "Surah al-Ahzab (33:9–21) vividly recalls the siege's anxiety and unveils the timeless verse: 'Indeed, in the Messenger of Allah you have an excellent example' (33:21).",
        },
        "asbabSources": "صحيح البخاري (٤١٠١) · تفسير الطبري · الرحيق المختوم",
        "lesson": {
            "ar": "الانفتاح على الأفكار النافعة من كل ثقافة (كسلمان الفارسي)، والعمل الميداني بيد القائد مع الناس.",
            "fr": "S'ouvrir aux bonnes idées d'où qu'elles viennent (Salman al-Farisi) et prêcher par l'exemple sur le terrain.",
            "en": "Embrace beneficial innovation from every culture (Salman al-Farisi) and lead shoulder-to-shoulder with people.",
        },
        "quranRefs": [(33, 9, 10), (33, 21, 21)],
        "bukhariNum": 4101,
        "companionIds": [342],
    },
    {
        "step": 17,
        "id": "hudaybiyyah",
        "phase": "medinan_triumph",
        "yearCe": "628 CE",
        "yearHijri": {"ar": "٦ هـ · ذو القعدة (السنة ١٩ للبعثة)", "fr": "6 H · Dhul-Qi'dah (An 19)", "en": "6 AH · Dhul-Qi'dah (Year 19)"},
        "location": {"ar": "الحديبية (غرب مكة)", "fr": "Al-Hudaybiyyah (Ouest de La Mecque)", "en": "Al-Hudaybiyyah (West of Mecca)"},
        "lat": 21.4414,
        "lng": 39.6080,
        "title": {
            "ar": "صلح الحديبية — «إِنَّا فَتَحْنَا لَكَ فَتْحًا مُبِينًا»",
            "fr": "Le Traité d'Al-Hudaybiyyah — La Paix nommée « Victoire Éclatante »",
            "en": "Treaty of al-Hudaybiyyah — Peace Named 'A Manifest Victory'",
        },
        "summary": {
            "ar": "خرج النبي ﷺ مع ١٤٠٠ صحابي محرمين للعمرة لا للقتال، فمنعتهم قريش. آثر النبي ﷺ الصلح الاستراتيجي لعشر سنوات رغم صعوبة بنوده الظاهرية؛ فكان أعظم فتح للدعوة حيث تضاعف عدد الداخلين في الإسلام خلال سنتين من السلام.",
            "fr": "Parti pacifiquement en état d'ihram pour la Umrah avec 1 400 Compagnons, le Prophète ﷺ fut bloqué par Quraysh. Il choisit une trêve de dix ans qui parut d'abord difficile, mais qui permit à l'Islam de doubler en deux ans de paix et de dialogue libre.",
            "en": "Traveling peacefully in ihram for Umrah with 1,400 Companions, the Prophet ﷺ was blocked by Quraysh. He chose a 10-year peace treaty that initially looked tough—yet in two years of peace, more people embraced Islam than in all 19 years prior.",
        },
        "asbabNuzul": {
            "ar": "في طريق العودة من الحديبية والنفوس مثقلة، نزلت سورة الفتح كاملة {إنا فتحنا لك فتحًا مبينًا} تصف الصلح بالفتح المبين! وفي البخاري (٤١٧٧) كان النبي ﷺ يقول: «أُنزلت عليّ الليلة سورة لهي أحب إليّ مما طلعت عليه الشمس».",
            "fr": "Sur le chemin du retour, alors que certains Compagnons étaient peinés, descendit Sourate Al-Fath qualifiant cette paix de « victoire éclatante » (Sahih al-Bukhari #4177) — une leçon magistrale de vision à long terme.",
            "en": "On the return journey while spirits were heavy, Surah al-Fath descended calling the peace treaty a 'manifest victory' (Sahih al-Bukhari #4177)—a masterclass in strategic statesmanship.",
        },
        "asbabSources": "صحيح البخاري (٤١٧٧) · صحيح مسلم (١٧٨٦) · أسباب النزول للواحدي",
        "lesson": {
            "ar": "السلام والحوار الحر هما البيئة التي تزدهر فيها الحقيقة؛ والحكيم ينظر للمآلات لا للانفعال اللحظي.",
            "fr": "La vérité s'épanouit dans la paix et la rencontre apaisée ; la sagesse regarde les fruits à long terme plutôt que l'émotion immédiate.",
            "en": "Truth flourishes best in peace and open dialogue; wisdom weighs long-term outcomes over immediate emotion.",
        },
        "quranRefs": [(48, 1, 4)],
        "bukhariNum": 4177,
        "companionIds": [165, 120],
    },
    {
        "step": 18,
        "id": "letters-to-kings",
        "phase": "medinan_triumph",
        "yearCe": "628–629 CE",
        "yearHijri": {"ar": "٧ هـ · بعد الحديبية وخيبر", "fr": "7 H · Khaybar & Lettres aux Souverains", "en": "7 AH · Khaybar & Diplomatic Letters"},
        "location": {"ar": "خيبر والمدينة (رسائل إلى الشام ومصر وفارس)", "fr": "Khaybar & Médine (Envoyés vers Byzance, Égypte, Perse)", "en": "Khaybar & Medina (Envoys to Byzantium, Egypt & Persia)"},
        "lat": 25.6986,
        "lng": 39.2944,
        "title": {
            "ar": "رسائل النبي ﷺ إلى الملوك — عالمية الرسالة والكلمة السواء",
            "fr": "Les Lettres aux Souverains — L'Appel Universel & la Parole Commune",
            "en": "Letters to World Rulers — Universal Message & Common Word",
        },
        "summary": {
            "ar": "بعد استقرار الأوضاع إثر صلح الحديبية وخيبر، أرسل النبي ﷺ سفراءه برسائل مختومة إلى هرقل عظيم الروم وكسرى والمقوقس والنجاشي، يدعوهم بالحكمة والاحترام إلى التوحيد ويختم رسالته لهرقل بآية «الكلمة السواء» (آل عمران ٦٤).",
            "fr": "Grâce à la trêve, le Prophète ﷺ envoya des émissaires porteurs de lettres scellées aux empereurs de Byzance (Héraclius), de Perse, d'Égypte et d'Abyssinie, les invitant avec dignité à une « parole commune » (Sourate Al 'Imran 3:64).",
            "en": "With peace secured, the Prophet ﷺ sent sealed diplomatic letters to Heraclius of Byzantium, Persia, Egypt, and Abyssinia—courteously inviting them to monotheism and quoting the 'Common Word' verse (Al 'Imran 3:64).",
        },
        "asbabNuzul": {
            "ar": "حفظ الإمام البخاري (حديث ٧) نص رسالة النبي ﷺ إلى هرقل وحوار هرقل الدقيق مع أبي سفيان؛ حيث استشهد النبي ﷺ بالآية {قل يا أهل الكتاب تعالوا إلى كلمة سواء بيننا وبينكم} تأسيسًا للحوار الحضاري.",
            "fr": "Sahih al-Bukhari (#7) préserve le texte intégral de la lettre à l'empereur Héraclius et son célèbre interrogatoire d'Abu Sufyan, prouvant que le Prophète ﷺ fondait sa diplomatie sur la clarté, la paix et le respect.",
            "en": "Sahih al-Bukhari (#7) preserves the complete letter to Emperor Heraclius and his famous cross-examination of Abu Sufyan—anchoring Islamic diplomacy in clarity and common ground.",
        },
        "asbabSources": "صحيح البخاري (٧) · صحيح مسلم (١٧٧٣) · تفسير ابن كثير",
        "lesson": {
            "ar": "رسالة الإسلام عالمية تقوم على البحث عن الكلمة السواء والبرهان العقلي والأخلاقي.",
            "fr": "L'universalité de l'Islam s'exprime par la recherche d'une parole commune, la droiture et la clarté intellectuelle.",
            "en": "Islam's universal message speaks through reasoned dialogue, moral integrity, and common ground.",
        },
        "quranRefs": [(3, 64, 64)],
        "bukhariNum": 7,
        "companionIds": [48],
    },
    {
        "step": 19,
        "id": "conquest-mecca",
        "phase": "medinan_triumph",
        "yearCe": "630 CE",
        "yearHijri": {"ar": "٨ هـ · ٢٠ رمضان (السنة ٢١ للبعثة)", "fr": "8 H · 20 Ramadan (An 21)", "en": "8 AH · 20 Ramadan (Year 21)"},
        "location": {"ar": "مكة المكرمة — الكعبة المشرفة", "fr": "La Mecque — La Ka'bah", "en": "Mecca — The Sacred Ka'bah"},
        "lat": 21.4225,
        "lng": 39.8262,
        "title": {
            "ar": "فتح مكة الأعظم — التواضع والعفو العام وسورة النصر",
            "fr": "La Conquête Pacifique de La Mecque — Le Triomphe du Pardon",
            "en": "Conquest of Mecca — Humility & Universal Amnesty",
        },
        "summary": {
            "ar": "بعد نقض قريش لصلح الحديبية، دخل النبي ﷺ مكة في ١٠ آلاف صحابي دون إراقة دماء تُذكر، مطأطئًا رأسه الشريف تواضعًا وشكرًا لله، وطهّر الكعبة من الأصنام، ثم أعلن العفو العام عن خصومه الذين أخرجوه وحاربوه ٢١ عامًا: «اذهبوا فأنتم الطلقاء».",
            "fr": "Après la rupture du traité par Quraysh, le Prophète ﷺ entra pacifiquement à La Mecque avec 10 000 Compagnons, la tête inclinée d'humilité et de gratitude. Il purifia la Ka'bah et accorda une amnistie générale à ceux qui l'avaient persécuté 21 ans durant : « Allez, vous êtes libres ! »",
            "en": "After Quraysh violated the treaty, the Prophet ﷺ entered Mecca peacefully with 10,000 Companions, head bowed in humility. Purifying the Ka'bah, he granted general amnesty to those who persecuted him for 21 years: 'Go, for you are free!'",
        },
        "asbabNuzul": {
            "ar": "في صحيح البخاري (٤٢٨٧) دخل النبي ﷺ مكة وحول الكعبة ٣٦٠ صنمًا فجعل يطعنها بعود ويقرأ {وقل جاء الحق وزهق الباطل}. ومع دخول الناس في دين الله أفواجًا نزلت سورة النصر (١١٠) تأمره بالتسبيح والاستغفار عند النصر، وإشارة لطيفة لقرب الأجل كما فهمها ابن عباس.",
            "fr": "Sahih al-Bukhari (#4287) relate qu'il récita 17:81 en purifiant la Ka'bah. Alors que les tribus affluaient vers l'Islam, Sourate An-Nasr (110) descendit pour l'inviter non au triomphalisme, mais à la louange et à la demande de pardon.",
            "en": "Sahih al-Bukhari (#4287) records him reciting 17:81 as he cleared the Ka'bah. As crowds embraced Islam, Surah al-Nasr (110) descended—commanding humble praise and seeking forgiveness rather than triumphalism.",
        },
        "asbabSources": "صحيح البخاري (٤٢٨٧ و ٤٩٧٠) · أسباب النزول · سيرة ابن هشام",
        "lesson": {
            "ar": "عند تمام النصر يكون التواضع والعفو والاستغفار — لا الانتقام ولا الغرور.",
            "fr": "Au sommet de la victoire, la réponse prophétique est l'humilité, le pardon général et la gratitude envers Allah.",
            "en": "At the height of victory, the Prophetic response is humility, amnesty, and gratitude—never vengeance.",
        },
        "quranRefs": [(110, 1, 3)],
        "bukhariNum": 4287,
        "companionIds": [529, 48],
    },
    {
        "step": 20,
        "id": "tabuk",
        "phase": "medinan_triumph",
        "yearCe": "630 CE",
        "yearHijri": {"ar": "٩ هـ · رجب (السنة ٢٢ للبعثة)", "fr": "9 H · Rajab (An 22)", "en": "9 AH · Rajab (Year 22)"},
        "location": {"ar": "تبوك (شمال الجزيرة العربية)", "fr": "Tabouk (Nord de l'Arabie)", "en": "Tabuk (Northern Arabia)"},
        "lat": 28.3838,
        "lng": 36.5550,
        "title": {
            "ar": "غزوة تبوك وتوبة الثلاثة الصادقين — «كُونُوا مَعَ الصَّادِقِينَ»",
            "fr": "L'Expédition de Tabouk — L'Épreuve de la Sincérité Absolue",
            "en": "Expedition of Tabuk — The Triumph of Absolute Truthfulness",
        },
        "summary": {
            "ar": "في أشد الحر ووقت العسرة، سار المسلمون في أطول مسيرة نحو تبوك. وتخلّف ثلاثة من المؤمنين الصادقين (منهم كعب بن مالك) بلا عذر، لكنهم رفضوا الكذب واختاروا الصدق الكامل مع النبي ﷺ، فصبروا ٥٠ ليلة حتى أنزل الله توبتهم قرآنا يُتلى.",
            "fr": "Sous une chaleur extrême, la communauté mena la longue marche de Tabouk. Trois croyants (dont Ka'b ibn Malik) manquèrent le départ sans excuse mais refusèrent tout mensonge devant le Prophète ﷺ. Après 50 nuits d'épreuve spirituelle, Allah révéla leur pardon dans le Coran.",
            "en": "In scorching heat, the believers marched north to Tabuk. Three sincere believers (including Ka'b ibn Malik) stayed behind without excuse yet chose absolute honesty over fake alibis; after 50 nights of soul-searching, Allah revealed their forgiveness in the Quran.",
        },
        "asbabNuzul": {
            "ar": "تروي سورة التوبة (١١٧–١١٩) قصة قبول توبة الثلاثة وتختم بالقاعدة الخالدة {يا أيها الذين آمنوا اتقوا الله وكونوا مع الصادقين}، وتفصيلها المؤثر محفوظ كاملًا في صحيح البخاري (٤٤١٨).",
            "fr": "Sourate At-Tawbah (9:117–119) couronne l'histoire émouvante de Ka'b ibn Malik (Sahih al-Bukhari #4418) par l'injonction universelle : « Soyez avec les véridiques. »",
            "en": "Surah al-Tawbah (9:117–119) seals Ka'b ibn Malik's moving narrative (Sahih al-Bukhari #4418) with the eternal command: 'Be with those who are truthful.'",
        },
        "asbabSources": "صحيح البخاري (٤٤١٨) · صحيح مسلم (٢٧٦٩) · تفسير ابن كثير",
        "lesson": {
            "ar": "الصدق يُنجي وإن بدا ثقيلًا في البداية؛ والاعتراف بالخطأ بداية التوبة والرفعة.",
            "fr": "La vérité finit toujours par sauver, même quand elle coûte au début ; reconnaître sa faute avec sincérité ouvre les portes du pardon.",
            "en": "Honesty always rescues in the end; owning a mistake sincerely opens the door to mercy and dignity.",
        },
        "quranRefs": [(9, 118, 119)],
        "bukhariNum": 4418,
        "companionIds": [48],
    },
    {
        "step": 21,
        "id": "farewell-pilgrimage",
        "phase": "medinan_triumph",
        "yearCe": "632 CE",
        "yearHijri": {"ar": "١٠ هـ · ٩ ذو الحجة (السنة ٢٣ للبعثة)", "fr": "10 H · 9 Dhul-Hijjah (An 23)", "en": "10 AH · 9 Dhul-Hijjah (Year 23)"},
        "location": {"ar": "جبل عرفات — مكة المكرمة", "fr": "Mont Arafat — La Mecque", "en": "Mount Arafat — Mecca"},
        "lat": 21.3549,
        "lng": 39.9841,
        "title": {
            "ar": "حجة الوداع — إعلان المساواة الإنسانية وإكمال الدين",
            "fr": "Le Pèlerinage d'Adieu (Arafat) — Égalité Humaine & Parachèvement",
            "en": "The Farewell Pilgrimage (Arafat) — Human Equality & Perfection of Faith",
        },
        "summary": {
            "ar": "في حجة الوداع أمام أكثر من مائة ألف صحابي، ألقى النبي ﷺ خطبته الجامعة الخالدة: حرّم الدماء والأموال والأعراض، وألغى العصبية والعنصرية والربا، وأوصى بالنساء خيرًا، واستشهد الله على البلاغ. وفي عشية عرفة نزل إعلان إكمال الدين.",
            "fr": "Devant plus de 100 000 pèlerins à Arafat, le Prophète ﷺ prononça son discours d'adieu universel : sacralité de la vie et des biens, abolition du racisme (« nul Arabe n'est supérieur à un non-Arabe »), respect des femmes et attachement au Coran. Cet après-midi même descendit 5:3.",
            "en": "Before over 100,000 pilgrims at Arafat, the Prophet ﷺ delivered his universal Farewell Sermon—affirming the sanctity of life and dignity, abolishing racism, upholding women's rights, and entrusting the Quran. That very afternoon, Al-Ma'idah 5:3 was revealed.",
        },
        "asbabNuzul": {
            "ar": "في صحيح البخاري (٤٥) سأل رجل من اليهود عمر بن الخطاب عن آية {اليوم أكملت لكم دينكم} وقال: لو علينا معشر يهود نزلت لاتخذنا ذلك اليوم عيدًا! فقال عمر: «قد عرفنا ذلك اليوم والمكان الذي نزلت فيه على النبي ﷺ وهو قائم بعرفة يوم جمعة».",
            "fr": "Sahih al-Bukhari (#45) rapporte le témoignage précis d'Umar ibn al-Khattab : « Nous savons exactement quel jour et en quel lieu ce verset fut révélé au Prophète ﷺ : un vendredi, debout à Arafat. »",
            "en": "Sahih al-Bukhari (#45) preserves Umar's exact eyewitness testimony: 'We know the very day and place it descended upon the Prophet ﷺ—while he stood at Arafat on a Friday.'",
        },
        "asbabSources": "صحيح البخاري (٤٥) · صحيح مسلم (١٢١٨ و ٣٠١٧) · أسباب النزول",
        "lesson": {
            "ar": "المساواة بين البشر بالتقوى، وحفظ الكرامة الإنسانية والوفاء بالحقوق هي خلاصة الوصية النبوية.",
            "fr": "Égalité absolue des êtres humains, dignité, bienveillance envers les femmes et fidélité au Livre d'Allah : le testament vivant du Prophète ﷺ.",
            "en": "Human equality, dignity, honoring women, and holding fast to Allah's Book form the Prophet's ﷺ living legacy.",
        },
        "quranRefs": [(5, 3, 3), (49, 13, 13)],
        "bukhariNum": 45,
        "companionIds": [165, 120, 106],
    },
    {
        "step": 22,
        "id": "passing-medina",
        "phase": "medinan_triumph",
        "yearCe": "632 CE",
        "yearHijri": {"ar": "١١ هـ · ١٢ ربيع الأول (ختام ٢٣ سنة من الوحي)", "fr": "11 H · 12 Rabi' I (Fin des 23 ans)", "en": "11 AH · 12 Rabi' I (End of 23 Years)"},
        "location": {"ar": "المسجد النبوي — المدينة المنورة", "fr": "Al-Masjid an-Nabawi — Médine", "en": "Al-Masjid an-Nabawi — Medina"},
        "lat": 24.4685,
        "lng": 39.6118,
        "title": {
            "ar": "الوصية الأخيرة والانتقال إلى الرفيق الأعلى — وبقاء الرسالة",
            "fr": "Les Derniers Instants & l'Héritage Éternel du Prophète ﷺ",
            "en": "Final Counsel & Passing to the Highest Companion",
        },
        "summary": {
            "ar": "بعد ٢٣ عامًا من البلاغ والرحمة وبناء الأمة، أوصى النبي ﷺ بالصلاة وبالمستضعفين، ثم فاضت روحه الطاهرة في حجرة عائشة رضي الله عنها وهو يردد: «بل الرفيق الأعلى». فثبّت أبو بكر الصديق الأمة بتلاوة {وما محمد إلا رسول} لتستمر رسالة الإسلام وحفظ السنة عبر الأسانيد إلى يومنا هذا.",
            "fr": "Au terme de 23 années de révélation, de miséricorde et d'éducation, le Prophète ﷺ rappela la prière et la bonté, puis s'éteignit paisiblement chez Aisha (RA) en murmurant : « Vers le Compagnon Suprême. » Abu Bakr apaisa la Oumma en récitant 3:144 — inaugurant la transmission fidèle du Coran et de la Sunna jusqu'à nous.",
            "en": "After 23 years of revelation and mercy, the Prophet ﷺ reminded the Ummah of prayer and kindness before passing peacefully in Aisha's chamber saying, 'To the Highest Companion.' Abu Bakr steadied the community with Quran 3:144—beginning the unbroken preservation of Quran and Sunnah down to our day.",
        },
        "asbabNuzul": {
            "ar": "يرى ابن عباس وجمهور من المفسرين أن آخر آية نزلت من القرآن هي {واتقوا يومًا ترجعون فيه إلى الله} (البقرة ٢٨١) قبل وفاته ﷺ بأيام قليلة؛ وفي يوم الوفاة تلا أبو بكر آية {وما محمد إلا رسول} (البخاري ٤٤٥٢) فكأن الناس لم يسمعوها من قبل.",
            "fr": "Ibn Abbas et de nombreux exégètes considèrent 2:281 comme l'ultime verset révélé quelques jours avant sa mort. Le jour du décès, Abu Bakr récita 3:144 (Sahih al-Bukhari #4452), rappelant que la foi appartient à Allah le Vivant.",
            "en": "Ibn Abbas and major exegetes hold 2:281 to be the final verse revealed days before his passing; on the day itself, Abu Bakr recited 3:144 (Sahih al-Bukhari #4452), anchoring the Ummah in worship of the Ever-Living God.",
        },
        "asbabSources": "صحيح البخاري (٤٤٥٢) · تفسير الطبري وابن كثير (البقرة ٢٨١)",
        "lesson": {
            "ar": "من أراد السير على خطى النبي ﷺ فليحفظ القرآن ويتثبت في سنته ويتخلق برحمته وصدقه.",
            "fr": "Suivre les traces du Prophète ﷺ aujourd'hui, c'est méditer le Coran, vérifier fidèlement sa Sunna, et incarner sa miséricorde au quotidien.",
            "en": "Walking in the Prophet's ﷺ footsteps today means living the Quran, verifying his Sunnah with integrity, and embodying his mercy.",
        },
        "quranRefs": [(2, 281, 281), (3, 144, 144)],
        "bukhariNum": 4452,
        "companionIds": [342, 165, 48],
    },
]


def build_sirah():
    print("Loading Sahih al-Bukhari (AR / FR / EN) for verbatim linked Hadiths...")
    ara_b = fetch_json(f"{HADITH_CDN}/ara-bukhari.min.json")["hadiths"]
    fra_b = fetch_json(f"{HADITH_CDN}/fra-bukhari.min.json")["hadiths"]
    eng_b = fetch_json(f"{HADITH_CDN}/eng-bukhari.min.json")["hadiths"]

    ara_map = {h["hadithnumber"]: h["text"].strip() for h in ara_b}
    fra_map = {h["hadithnumber"]: h["text"].strip() for h in fra_b}
    eng_map = {h["hadithnumber"]: h["text"].strip() for h in eng_b}

    output = []
    for m in MILESTONES:
        print(f"  Step {m['step']:02d}/22: {m['id']} (Quran + Bukhari #{m['bukhariNum']})...")
        verses = []
        for surah, start_a, end_a in m["quranRefs"]:
            verses.extend(fetch_ayah_range(surah, start_a, end_a))

        bnum = m["bukhariNum"]
        hadith_obj = {
            "book": "bukhari",
            "number": bnum,
            "ar": ara_map.get(bnum, ""),
            "fr": fra_map.get(bnum, ""),
            "en": eng_map.get(bnum, ""),
        }

        entry = {k: v for k, v in m.items() if k not in ("quranRefs", "bukhariNum")}
        entry["verses"] = verses
        entry["hadith"] = hadith_obj
        output.append(entry)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(OUT_DIR / "sirah_journey.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, separators=(",", ":"))
    print(f"sirah_journey.json built: {len(output)} milestones ({(OUT_DIR / 'sirah_journey.json').stat().st_size / 1024:.1f} KB)")


def build_quran_chronology():
    print("Fetching all 114 Surahs metadata from api.alquran.cloud...")
    surahs = fetch_json(f"{QURAN_API}/surah")["data"]
    by_num = {s["number"]: s for s in surahs}

    out = []
    for rev_idx, mushaf_num in enumerate(CLASSICAL_REVELATION_ORDER, start=1):
        s = by_num[mushaf_num]
        is_medinan = rev_idx >= 87
        out.append({
            "revOrder": rev_idx,
            "number": mushaf_num,
            "ar": s["name"],
            "en": s["englishName"],
            "enMeaning": s["englishNameTranslation"],
            "frMeaning": FR_SURAH_NAMES.get(mushaf_num, s["englishNameTranslation"]),
            "ayahs": s["numberOfAyahs"],
            "period": "medinan" if is_medinan else "meccan",
        })

    with open(OUT_DIR / "quran_chronology.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"quran_chronology.json built: {len(out)} Surahs.")


if __name__ == "__main__":
    build_sirah()
    build_quran_chronology()
    print("Sirah & Nuzul pipeline complete!")
