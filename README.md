# Sanad Atlas — أطلس السند

> ⚠️ **AVERTISSEMENT SCIENTIFIQUE / SCIENTIFIC DISCLAIMER / تنبيه علمي هام**
>
> **Ce projet est un outil éducatif open-source expérimental. Les chaînes extraites, classifications visuelles, correspondances de kunyas et données n'ont PAS été vérifiées par un savant du Hadith (*Muhaddith*).**
> Ne vous fiez jamais uniquement à cette application pour citer un hadith, juger son authenticité ou établir un avis religieux. Revenez toujours aux ouvrages primaires et aux gens de science.
>
> *This is an experimental open-source educational tool. Automated chain extraction, color classifications, and links have NOT been verified by a Hadith scholar. Never rely on it alone for religious rulings or quoting Hadiths.*
>
> *هذا مشروع تعليمي مفتوح المصدر قيد التجربة؛ الاستخراج الآلي والربط والتصنيف اللوني لم يراجعه متخصص في علم الحديث. لا تعتمد عليه وحده في نقل حديث أو الحكم عليه.*

---

## À propos / About

**Sanad Atlas (أطلس السند)** est une application web statique **open-source et trilingue (Arabe / Français / Anglais, RTL/LTR)** conçue pour rendre la science du Hadith (*Ulum al-Hadith*), les chaînes de transmission (*Isnad*) et l'histoire des rapporteurs (*Ilm al-Rijal*) accessibles à toute la Oumma.

### Fonctionnalités principales
- **Sur les Traces du Prophète ﷺ (`على خطى النبي ﷺ`)** : parcours chronologique interactif des **23 années de Révélation (610–632, 22 étapes majeures)** de la grotte de Hira au Pèlerinage d'Adieu avec carte géographique animée, **versets coraniques Uthmani exacts + FR/EN**, **explications des *Asbab al-Nuzul***, **Hadiths authentiques de *Sahih al-Bukhari***, Compagnons cliquables, et **chronologie complète des 114 sourates (*Tartib al-Nuzul*)**.
- **Réseau Radial Interactif des Rapporteurs (`شبكة الرواة`)** : Canvas 60fps de **10 091 rapporteurs classiques** et **107 329 liens maîtres ↔ élèves** répartis sur 12 *Tabaqat* (générations) + les 8 Grands Imams, avec zoom/pan, isolation d'un rapporteur et **recherche du plus court chemin (BFS)** entre deux rapporteurs.
- **Explorateur des 6 Grands Livres + Muwatta Malik + 40 Hadiths d'An-Nawawi (`الكتب والمدارات`)** : accès à ~36 300+ hadiths en AR/FR/EN, séparation visuelle *Sanad / Matn*, analyseur d'Isnad automatique, **arbres multi-voies (*Madar*)** interactifs et **comparateur mot-à-mot des variantes (Diff)**.
- **Carte Géographique de la *Rihla* (`خريطة الرحلة`)** : 41 cités savantes historiques (Médine, La Mecque, Koufa, Bassora, Damas, Bagdad, Le Caire, Nishapur, Boukhara, Kairouan, Cordoue…) avec flux réels de transmission et curseur chronologique (1er–4e siècle H).
- **Vérificateur Anti-Faux Hadiths (`تحقق من حديث`)** : base sourcée de hadiths viraux faibles, inventés ou sans fondement, avec citations classiques, **alternatives authentiques**, copie prête pour WhatsApp et **export en carte image PNG**.
- **Encyclopédie *Ilm al-Rijal* (`علم الرجال`)** : recherche par nom, *kunya* ou cité, résumés d'Ibn Hajar (*Taqrib*) et d'Al-Dhahabi (*Al-Kashif*), et **audit chronologique automatique** des dates de décès.
- **Académie *Mustalah al-Hadith* & Quiz (`تعلّم واختبر`)** : mode **Simple** (grand public) et **Avancé** (étudiant).
- **3 Thèmes visuels** : *Nuit Astrolabe* (sombre), *Parchemin Clair* (mode jour demandé par les lecteurs), et *Émeraude de Médine*.

---

## Sources de données ouvertes & Pipeline reproductible

Aucune règle ni jugement religieux n'est inventé par une IA :
1. **AR-Sanad / Itqan** (`arsanad_narrators.csv`) — 18 298 rapporteurs classiques, 126 799 relations maîtres-élèves, rangs d'Ibn Hajar et Al-Dhahabi, dates et cités.
2. **fawazahmed0/hadith-api** (Unlicense CDN) — Éditions AR / FR / EN des *Kutub al-Sittah*, *Muwatta Malik* et *40 Nawawi*.
3. **Ouvrages classiques cités** : *Nuzhat al-Nazar*, *Taqrib al-Tahdhib*, *Muqaddimat Ibn al-Salah*, *Al-Mawdu'at*, *Al-Fawa'id al-Majmu'ah*, *Al-Maqasid al-Hasanah*, *Kashf al-Khafa*.

### Reproduire les données & lancer en local
```bash
# 1. Reconstruire les données JSON depuis les sources ouvertes (Python 3.10+)
python scripts/build_dataset.py

# 2. Installer et lancer l'interface web
npm install
npm run dev

# 3. Construire pour la production (GitHub Pages)
npm run build
```

## Contribuer (Sadaqah Jariyah collaborative)
Vous avez repéré une erreur de chaîne, de traduction, de date ou de kunya ? Ouvrez une **GitHub Issue** en citant un ouvrage primaire (titre, tome, page) pour aider à améliorer cet outil au service de la Oumma.

## Licence
Code source sous licence MIT. Les textes classiques du patrimoine islamique appartiennent au domaine public ; les jeux de données ouverts conservent leurs licences respectives.
