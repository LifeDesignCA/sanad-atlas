import type { GradeTier, Lang } from './types';

export const GITHUB_REPO_URL = 'https://github.com/LifeDesignCA/sanad-atlas';

export const GRADE_META: Record<
  GradeTier,
  { color: string; bg: string; label: Record<Lang, string> }
> = {
  companion: {
    color: '#E6B84C',
    bg: 'rgba(230, 184, 76, 0.16)',
    label: { ar: 'الصحابة', fr: 'Compagnon (Sahabi)', en: 'Companion (Sahabi)' },
  },
  thiqa: {
    color: '#10B981',
    bg: 'rgba(16, 185, 129, 0.16)',
    label: { ar: 'ثقة وما فوقها', fr: 'Fiable (Thiqa)', en: 'Trustworthy (Thiqa)' },
  },
  saduq: {
    color: '#14B8A6',
    bg: 'rgba(20, 184, 166, 0.16)',
    label: { ar: 'صدوق ونحوه', fr: 'Véridique (Saduq)', en: 'Truthful (Saduq)' },
  },
  maqbul: {
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.16)',
    label: { ar: 'مقبول', fr: 'Acceptable (Maqbul)', en: 'Acceptable (Maqbul)' },
  },
  majhul: {
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.16)',
    label: { ar: 'مجهول أو مستور', fr: 'Inconnu (Majhul)', en: 'Unknown (Majhul)' },
  },
  daif: {
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.18)',
    label: { ar: 'ضعيف أو لين', fr: "Faible (Da'if)", en: "Weak (Da'if)" },
  },
  matruk: {
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.18)',
    label: { ar: 'متروك أو متهم', fr: 'Délaissé / Rejeté', en: 'Abandoned / Accused' },
  },
  unclassified: {
    color: '#64748B',
    bg: 'rgba(100, 116, 139, 0.16)',
    label: { ar: 'غير مصنّف', fr: 'Non classé', en: 'Unclassified' },
  },
};

export const TABAQA_LABELS: Record<number, Record<Lang, string>> = {
  1: { ar: '١. الصحابة', fr: '1. Compagnons', en: '1. Companions' },
  2: { ar: '٢. كبار التابعين', fr: '2. Grands Tabi’un', en: '2. Senior Tabi’un' },
  3: { ar: '٣. أوساط التابعين', fr: '3. Tabi’un intermédiaires', en: '3. Middle Tabi’un' },
  4: { ar: '٤. يلون أوساط التابعين', fr: '4. Après les moyens Tabi’un', en: '4. Post-Middle Tabi’un' },
  5: { ar: '٥. صغار التابعين', fr: '5. Jeunes Tabi’un', en: '5. Junior Tabi’un' },
  6: { ar: '٦. عاصروا صغار التابعين', fr: '6. Contemporains des jeunes', en: '6. Contemporaries of Junior' },
  7: { ar: '٧. كبار أتباع التابعين', fr: '7. Grands Atba’ at-Tabi’in', en: '7. Senior Atba’ al-Tabi’in' },
  8: { ar: '٨. أوساط أتباع التابعين', fr: '8. Moyens Atba’ at-Tabi’in', en: '8. Middle Atba’ al-Tabi’in' },
  9: { ar: '٩. صغار أتباع التابعين', fr: '9. Jeunes Atba’ at-Tabi’in', en: '9. Junior Atba’ al-Tabi’in' },
  10: { ar: '١٠. كبار الآخذين عن تبع الأتباع', fr: '10. Grands maîtres des Imams', en: '10. Senior Teachers of Imams' },
  11: { ar: '١١. أوساط شيوخ الأئمة', fr: '11. Générations des Imams', en: '11. Imams’ Generation' },
  12: { ar: '١٢. صغار الآخذين عنهم', fr: '12. Dernière génération', en: '12. Late Generation' },
};

export const UI = {
  brand: {
    ar: 'أطلس السند',
    fr: 'Sanad Atlas',
    en: 'Sanad Atlas',
  },
  brandSub: {
    ar: 'مدارات الحديث المفتوحة',
    fr: 'Atlas ouvert des chaînes du Hadith',
    en: 'Open Atlas of Hadith Chains',
  },
  warningBannerShort: {
    ar: 'تنبيه علمي هام: هذا مشروع مفتوح المصدر قيد التجربة؛ البيانات والرسوم والروابط مستخرجة آليًا ولم يراجعها متخصص في علم الحديث. لا تعتمد عليه وحده في نقل حديث أو الحكم عليه.',
    fr: 'AVERTISSEMENT IMPORTANT : Projet open-source expérimental — données et chaînes extraites automatiquement, NON vérifiées par un savant du Hadith (Muhaddith). Ne jamais s’y fier seul pour un jugement religieux ou une citation sans vérifier les sources primaires.',
    en: 'IMPORTANT WARNING: Experimental open-source project — chains and data are automatically extracted and NOT verified by a Hadith scholar (Muhaddith). Do not rely on it alone to quote or authenticate a Hadith without consulting primary sources & scholars.',
  },
  warningBadge: {
    ar: 'غير مُراجع من متخصص',
    fr: 'NON VÉRIFIÉ',
    en: 'UNVERIFIED',
  },
  reportError: {
    ar: 'أبلغ عن خطأ (GitHub)',
    fr: 'Signaler une erreur',
    en: 'Report an Error',
  },
  tabs: {
    home: { ar: 'الرئيسية', fr: 'Accueil', en: 'Home' },
    sirah: { ar: 'خطى النبي ﷺ', fr: 'Parcours ﷺ', en: 'Prophet ﷺ' },
    network: { ar: 'الشبكة', fr: 'Réseau', en: 'Network' },
    books: { ar: 'الكتب', fr: 'Livres', en: 'Books' },
    rihla: { ar: 'الرحلة', fr: 'Rihla', en: 'Rihla' },
    verify: { ar: 'تحقق', fr: 'Vérifier', en: 'Verify' },
    rijal: { ar: 'الرجال', fr: 'Rijal', en: 'Rijal' },
    learn: { ar: 'تعلّم', fr: 'Quiz', en: 'Learn' },
    sources: { ar: 'المصادر', fr: 'Sources', en: 'Sources' },
  },
  modeSimple: { ar: 'بسيط', fr: 'Simple', en: 'Simple' },
  modeAdvanced: { ar: 'متقدم', fr: 'Avancé', en: 'Advanced' },
  themes: {
    astrolabe: { ar: 'ليل الأسطرلاب', fr: 'Nuit Astrolabe', en: 'Astrolabe Night' },
    parchment: { ar: 'مخطوط فاتح', fr: 'Parchemin Clair', en: 'Light Parchment' },
    emerald: { ar: 'أخضر المدينة', fr: 'Émeraude', en: 'Medina Emerald' },
  },
  heroTitle: {
    ar: 'من النبي ﷺ إلى كتابك: كيف حُفظت السنة عبر الأجيال؟',
    fr: 'Du Prophète ﷺ jusqu’à vos livres : explorez la science vivante de l’Isnad',
    en: 'From the Prophet ﷺ to Your Book: Explore the Living Science of Isnad',
  },
  heroSubtitle: {
    ar: 'أطلس تفاعلي مفتوح المصدر بثلاث لغات (العربية، الفرنسية، الإنجليزية) لاستكشاف شبكة رواة الحديث، ومقارنة الروايات، وتتبع رحلات العلماء الجغرافية، والتحقق من الأحاديث المنتشرة قبل نشرها.',
    fr: 'Un atlas interactif open-source en 3 langues (Arabe, Français, Anglais) pour explorer le réseau historique des rapporteurs, comparer les variantes des 6 Grands Livres, visualiser la carte des voyages (Rihla) et stopper la diffusion des faux hadiths.',
    en: 'An open-source trilingual interactive atlas (Arabic, French, English) to explore the classical narrator network, compare Six-Books variations, trace geographic Rihla routes, and verify viral Hadiths before sharing.',
  },
  searchPlaceholder: {
    ar: 'ابحث عن حديث، راوٍ، كنية (مثل: أبو هريرة، الزهري، النيات، الصين)...',
    fr: 'Rechercher un hadith, un rapporteur, une kunya (ex. Boukhari, Zuhri, intentions, Chine)...',
    en: 'Search a Hadith, narrator, kunya (e.g. Abu Hurayrah, Zuhri, intentions, China)...',
  },
  searchBtn: { ar: 'ابحث', fr: 'Explorer', en: 'Explore' },
  demoZuhri: {
    ar: 'مثال تفاعلي: مدار الزهري (مسلم ٧٣٦)',
    fr: 'Démo : Pivot d’al-Zuhri (Muslim #736)',
    en: 'Demo: Al-Zuhri Madar (Muslim #736)',
  },
  demoVerify: {
    ar: 'تحقق من حديث منتشر على واتساب',
    fr: 'Vérifier un hadith viral (WhatsApp)',
    en: 'Verify a Viral Hadith',
  },
  demoNetwork: {
    ar: 'افتح شبكة الرواة التفاعلية',
    fr: 'Ouvrir le réseau interactif',
    en: 'Open Interactive Network',
  },
  autoParsedBadge: {
    ar: 'استخراج آلي للسند — غير مراجع من مختص',
    fr: 'Chaîne extraite automatiquement — non vérifiée par un spécialiste',
    en: 'Auto-parsed Isnad — unverified by a specialist',
  },
} as const;
