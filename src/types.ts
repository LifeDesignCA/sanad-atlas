export type Lang = 'ar' | 'fr' | 'en';
export type Theme = 'astrolabe' | 'parchment' | 'emerald';
export type ComplexityMode = 'simple' | 'advanced';
export type TabId =
  | 'home'
  | 'sirah'
  | 'network'
  | 'books'
  | 'rihla'
  | 'verify'
  | 'rijal'
  | 'learn'
  | 'sources';

export type GradeTier =
  | 'companion'
  | 'thiqa'
  | 'saduq'
  | 'maqbul'
  | 'majhul'
  | 'daif'
  | 'matruk'
  | 'unclassified';

export interface Narrator {
  id: number;
  /** Short canonical display name */
  n: string;
  /** Full classical name */
  fn: string;
  /** Kunya */
  k: string;
  /** Classified Jarh wa Ta'dil grade tier */
  g: GradeTier;
  /** Generation / Tabaqa (1-12, 0 if unknown) */
  t: number;
  /** Raw Arabic tabaqa text */
  tr: string;
  /** Ibn Hajar Taqrib rank */
  ih: string;
  /** Al-Dhahabi rank */
  zh: string;
  /** Parsed Hijri death year */
  dy: number | null;
  /** Raw Hijri death text */
  dr: string;
  /** Parsed Hijri birth year */
  by: number | null;
  /** Matched city keys */
  c: string[];
  /** Aliases & Kunyas */
  al: string[];
  /** Teachers (narrated_from IDs) */
  f: number[];
  /** Students (narrated_to IDs) */
  o: number[];
}

export interface CityInfo {
  key: string;
  ar: string;
  fr: string;
  en: string;
  lat: number;
  lng: number;
  region: string;
  count: number;
  topNarrators: { id: number; n: string; g: GradeTier; dy: number | null; students: number }[];
}

export interface BookMeta {
  id: string;
  ar: string;
  fr: string;
  en: string;
  authorAr: string;
  death: number;
  approxCount: number;
  imamId: number | null;
}

export interface ChronologicalFlag {
  teacherId: number;
  studentId: number;
  teacherDeath: number;
  studentDeath: number;
  gap: number;
}

export interface DatasetStats {
  totalRawNarrators: number;
  narratorsCount: number;
  edgesCount: number;
  citiesCount: number;
  chronologicalFlagsCount: number;
  chronologicalSample: ChronologicalFlag[];
  imamIds: Record<string, number>;
  gradeCounts: Record<string, number>;
  tabaqaCounts: Record<string, number>;
  topCompanions: { id: number; n: string; students: number; dy: number | null }[];
  topNarrators: { id: number; n: string; students: number; dy: number | null; g: GradeTier }[];
  topByTeachers: { id: number; n: string; teachers: number; dy: number | null; g: GradeTier }[];
  booksSummary: BookMeta[];
}

export interface NawawiHadith {
  number: number;
  ar: string;
  fr: string;
  en: string;
}

export interface TrilingualText {
  ar: string;
  fr: string;
  en: string;
}

export interface CuratedNarration {
  book: string;
  number: string | number;
  ar: string;
  fr: string;
  en: string;
  grades: { name: string; grade: string }[];
  section: string;
}

export interface DagNode {
  id: string;
  label: string;
  sub: string;
  tier: 'prophet' | 'companion' | 'madar' | 'thiqa' | 'book';
  layer: number;
  narratorId?: number;
}

export interface CuratedShowcase {
  slug: string;
  title: TrilingualText;
  subtitle: TrilingualText;
  madarAr: string;
  madarId: number | null;
  scholarlyNotes: { scholar: TrilingualText; book: TrilingualText; text: TrilingualText }[];
  dag: {
    nodes: DagNode[];
    edges: [string, string][];
  };
  narrations: CuratedNarration[];
}

export interface WeakHadithEntry {
  id: string;
  status: 'fabricated' | 'baseless' | 'weak' | 'weak_wording_authentic_alt' | 'authentic_verified_ref';
  ar: string;
  fr: string;
  en: string;
  keywords: string[];
  verdict: TrilingualText;
  scholars: { name: TrilingualText; source: TrilingualText; quote: TrilingualText }[];
  authenticAlternative: TrilingualText;
}

export interface MustalahTerm {
  id: string;
  category: 'foundations' | 'grades' | 'transmission' | 'chains' | 'rijal' | 'defects';
  ar: string;
  fr: string;
  en: string;
  simple: TrilingualText;
  advanced: TrilingualText;
  source: string;
}

export interface QuizQuestion {
  id: string;
  category: string;
  question: TrilingualText;
  options: TrilingualText[];
  correctIndex: number;
  explanation: TrilingualText;
}

export interface LiveHadith {
  hadithnumber: number;
  arabicnumber?: number;
  text: string;
  grades?: { name: string; grade: string }[];
  reference?: { book: number; hadith: number };
}

export interface QuranVerseItem {
  surah: number;
  ayah: number;
  surahAr: string;
  surahEn: string;
  surahFr: string;
  ar: string;
  fr: string;
  en: string;
}

export interface SirahMilestone {
  step: number;
  id: string;
  phase: 'meccan_early' | 'meccan_trials' | 'hijrah' | 'medinan_build' | 'medinan_triumph';
  yearCe: string;
  yearHijri: TrilingualText;
  location: TrilingualText;
  lat: number;
  lng: number;
  title: TrilingualText;
  summary: TrilingualText;
  asbabNuzul: TrilingualText;
  asbabSources: string;
  lesson: TrilingualText;
  companionIds: number[];
  verses: QuranVerseItem[];
  hadith: {
    book: string;
    number: number;
    ar: string;
    fr: string;
    en: string;
  };
}

export interface ChronologicalSurah {
  revOrder: number;
  number: number;
  ar: string;
  en: string;
  enMeaning: string;
  frMeaning: string;
  ayahs: number;
  period: 'meccan' | 'medinan';
}
