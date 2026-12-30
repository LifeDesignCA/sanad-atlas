import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Heart,
  Loader2,
  MapPin,
  Pause,
  Play,
  ScrollText,
  Sparkles,
  Users,
  AlertTriangle,
  Search,
} from 'lucide-react';
import type { ChronologicalSurah, Lang, Narrator, SirahMilestone } from '../types';
import { GRADE_META, UI } from '../i18n';
import { normalizeArabic } from '../utils/hadithUtils';

interface Props {
  lang: Lang;
  milestones: SirahMilestone[];
  surahs: ChronologicalSurah[];
  byId: Map<number, Narrator>;
  onSelectNarrator: (n: Narrator) => void;
}

const PHASE_META: Record<
  SirahMilestone['phase'],
  { color: string; bg: string; label: Record<Lang, string> }
> = {
  meccan_early: {
    color: '#E6B84C',
    bg: 'rgba(230, 184, 76, 0.16)',
    label: { ar: 'العهد المكي · بدء الوحي', fr: 'Mecque · Aube de la Révélation', en: 'Mecca · Dawn of Revelation' },
  },
  meccan_trials: {
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.18)',
    label: { ar: 'العهد المكي · الابتلاء والإسراء', fr: 'Mecque · Épreuves & Isra’', en: 'Mecca · Trials & Night Journey' },
  },
  hijrah: {
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.18)',
    label: { ar: 'الهجرة النبوية المباركة', fr: 'L’Hégire (Tournant)', en: 'The Blessed Hijrah' },
  },
  medinan_build: {
    color: '#14B8A6',
    bg: 'rgba(20, 184, 166, 0.16)',
    label: { ar: 'العهد المدني · بناء الأمة', fr: 'Médine · Fondation & Épreuves', en: 'Medina · Building the Ummah' },
  },
  medinan_triumph: {
    color: '#10B981',
    bg: 'rgba(16, 185, 129, 0.16)',
    label: { ar: 'العهد المدني · الفتح والإكمال', fr: 'Médine · Paix, Pardon & Parachèvement', en: 'Medina · Peace, Conquest & Completion' },
  },
};

// Map projection tailored to the Prophetic Journey:
// Abyssinia (14.1N, 38.7E) → Mecca/Ta'if (21.4N, 39.8E) → Medina/Badr/Khaybar (24.5N, 39.6E) → Tabuk (28.4N) → Jerusalem (31.8N, 35.2E)
function projectSirah(lat: number, lng: number) {
  const minLng = 33.0;
  const maxLng = 43.2;
  const minLat = 13.0;
  const maxLat = 33.2;
  const x = ((lng - minLng) / (maxLng - minLng)) * 560 + 40;
  const y = ((maxLat - lat) / (maxLat - minLat)) * 410 + 30;
  return { x, y };
}

// Curated map landmarks so dense Meccan/Medinan steps don't pile labels on top of each other
const MAP_LANDMARKS = [
  { id: 'jerusalem', lat: 31.7767, lng: 35.2345, ar: 'القدس (الأقصى)', fr: 'Jérusalem (Al-Aqsa)', en: 'Jerusalem (Al-Aqsa)', dx: 0, dy: -14 },
  { id: 'tabuk', lat: 28.3838, lng: 36.555, ar: 'تبوك', fr: 'Tabouk', en: 'Tabuk', dx: 24, dy: 4 },
  { id: 'khaybar', lat: 25.6986, lng: 39.2944, ar: 'خيبر', fr: 'Khaybar', en: 'Khaybar', dx: 28, dy: 3 },
  { id: 'medina', lat: 24.4672, lng: 39.6111, ar: 'المدينة المنورة', fr: 'Médine', en: 'Medina', dx: 40, dy: 4 },
  { id: 'badr', lat: 23.78, lng: 38.79, ar: 'بدر', fr: 'Badr', en: 'Badr', dx: -24, dy: 4 },
  { id: 'mecca', lat: 21.4225, lng: 39.8262, ar: 'مكة وحراء', fr: 'La Mecque & Hira', en: 'Mecca & Hira', dx: -46, dy: -10 },
  { id: 'taif', lat: 21.2703, lng: 40.4158, ar: 'الطائف', fr: 'Taïf', en: 'Ta’if', dx: 28, dy: 12 },
  { id: 'abyssinia', lat: 14.131, lng: 38.7205, ar: 'الحبشة (أكسوم)', fr: 'Abyssinie (Aksoum)', en: 'Abyssinia (Axum)', dx: 0, dy: 18 },
];

export const SirahJourneyView: React.FC<Props> = ({
  lang,
  milestones,
  surahs,
  byId,
  onSelectNarrator,
}) => {
  const [subTab, setSubTab] = useState<'journey' | 'nuzul114'>('journey');
  const [activeIdx, setActiveIdx] = useState(0);
  const [phaseFilter, setPhaseFilter] = useState<'all' | 'meccan' | 'medinan'>('all');
  const [playing, setPlaying] = useState(false);
  const [expandHadith, setExpandHadith] = useState(false);
  const [copiedStep, setCopiedStep] = useState<string | null>(null);

  // 114 Surahs Tartib al-Nuzul state
  const [surahFilter, setSurahFilter] = useState<'all' | 'meccan' | 'medinan'>('all');
  const [surahSearch, setSurahSearch] = useState('');
  const [previewSurah, setPreviewSurah] = useState<{
    surah: ChronologicalSurah;
    loading: boolean;
    verses: { ayah: number; ar: string; fr: string; en: string }[];
  } | null>(null);

  const visibleMilestones = useMemo(() => {
    if (phaseFilter === 'all') return milestones;
    if (phaseFilter === 'meccan') {
      return milestones.filter((m) => m.phase === 'meccan_early' || m.phase === 'meccan_trials');
    }
    return milestones.filter((m) => m.phase === 'hijrah' || m.phase === 'medinan_build' || m.phase === 'medinan_triumph');
  }, [milestones, phaseFilter]);

  const current = visibleMilestones[activeIdx] ?? visibleMilestones[0] ?? milestones[0];

  useEffect(() => {
    setActiveIdx(0);
    setExpandHadith(false);
  }, [phaseFilter]);

  useEffect(() => {
    setExpandHadith(false);
  }, [activeIdx]);

  // Guided auto-walk mode
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => {
        if (prev + 1 >= visibleMilestones.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, [playing, visibleMilestones.length]);

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    const normQ = normalizeArabic(surahSearch);
    return surahs.filter((s) => {
      if (surahFilter !== 'all' && s.period !== surahFilter) return false;
      if (!q) return true;
      return (
        String(s.number) === q ||
        String(s.revOrder) === q ||
        normalizeArabic(s.ar).includes(normQ) ||
        s.en.toLowerCase().includes(q) ||
        s.frMeaning.toLowerCase().includes(q) ||
        s.enMeaning.toLowerCase().includes(q)
      );
    });
  }, [surahs, surahFilter, surahSearch]);

  const openSurahPreview = async (s: ChronologicalSurah) => {
    setPreviewSurah({ surah: s, loading: true, verses: [] });
    try {
      const limit = Math.min(5, s.ayahs);
      const res = await fetch(
        `https://api.alquran.cloud/v1/surah/${s.number}/editions/quran-uthmani,fr.hamidullah,en.sahih?offset=0&limit=${limit}`
      );
      const json = await res.json();
      const [arEd, frEd, enEd] = json.data;
      const verses = arEd.ayahs.map((a: { numberInSurah: number; text: string }, i: number) => ({
        ayah: a.numberInSurah,
        ar: a.text,
        fr: frEd.ayahs[i]?.text ?? '',
        en: enEd.ayahs[i]?.text ?? '',
      }));
      setPreviewSurah({ surah: s, loading: false, verses });
    } catch {
      setPreviewSurah({ surah: s, loading: false, verses: [] });
    }
  };

  const copyMilestone = (m: SirahMilestone) => {
    const verseStr = m.verses
      .map((v) => `« ${v.ar} » (${v.surahAr} ${v.surah}:${v.ayah})\n${lang === 'fr' ? v.fr : lang === 'en' ? v.en : ''}`)
      .join('\n');
    const txt = `${m.title[lang]}\n${m.yearHijri[lang]} · ${m.yearCe} · ${m.location[lang]}\n\n${m.summary[lang]}\n\n📖 ${verseStr}\n\n🔎 ${m.asbabNuzul[lang]}\n(${m.asbabSources})\n\n— Sanad Atlas (Outil éducatif open-source — vérifiez toujours les sources primaires)`;
    navigator.clipboard?.writeText(txt);
    setCopiedStep(m.id);
    setTimeout(() => setCopiedStep(null), 2000);
  };

  // Build SVG path polyline through milestones up to current step
  const activeStepNumber = current?.step ?? 1;
  const trailPoints = useMemo(() => {
    return milestones
      .filter((m) => m.step <= activeStepNumber)
      .map((m) => {
        const p = projectSirah(m.lat, m.lng);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');
  }, [milestones, activeStepNumber]);

  const currentPt = current ? projectSirah(current.lat, current.lng) : { x: 380, y: 240 };

  if (!current) return null;

  const phaseStyle = PHASE_META[current.phase];
  const hadithText =
    lang === 'ar'
      ? current.hadith.ar
      : lang === 'fr' && current.hadith.fr
        ? current.hadith.fr
        : current.hadith.en;
  const isLongHadith = hadithText.length > 420 || current.hadith.ar.length > 420;

  return (
    <div className="space-y-6 pb-14">
      {/* ================= CINEMATIC HERO HEADER ================= */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-6 shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute inset-0 geometric-bg opacity-80" />
        <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-gold)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-bold text-[var(--accent-gold)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {lang === 'ar'
                  ? '٢٣ عامًا من الوحي والرحمة (٦١٠ – ٦٣٢ م)'
                  : lang === 'fr'
                    ? '23 années de Révélation & de Miséricorde (610 – 632)'
                    : '23 Years of Revelation & Mercy (610 – 632 CE)'}
              </span>
            </div>
            <h1 className="font-display mt-2.5 text-2xl font-bold text-[var(--text-primary)] sm:text-4xl">
              {lang === 'ar'
                ? 'على خطى النبي ﷺ — المسار الزمني للوحي والقرآن والسنة'
                : lang === 'fr'
                  ? 'Sur les Traces du Prophète ﷺ — Révélation, Asbab al-Nuzul & Hadiths'
                  : 'In the Footsteps of the Prophet ﷺ — Chronological Quran, Nuzul & Hadith'}
            </h1>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              {lang === 'ar'
                ? 'اتبع مسيرة النبي ﷺ خطوة بخطوة منذ أول يوم نزل فيه الوحي في غار حراء إلى حجة الوداع: الآيات النازلة بالرسم العثماني، أسباب النزول من المصادر الكلاسيكية، والأحاديث الصحيحة من صحيح البخاري.'
                : lang === 'fr'
                  ? 'Suivez pas à pas le parcours du Prophète ﷺ depuis le premier jour à la grotte de Hira jusqu’au Pèlerinage d’Adieu : versets révélés en ordre chronologique (texte Uthmani exact), explications des circonstances de révélation (Asbab al-Nuzul) et Hadiths authentiques de Sahih al-Bukhari.'
                  : 'Walk step-by-step from Day 1 of Revelation in the Cave of Hira to the Farewell Pilgrimage: verbatim Uthmani Quran verses in chronological order, classical Asbab al-Nuzul explanations, and linked authentic Sahih al-Bukhari Hadiths.'}
            </p>
          </div>

          {/* Sub-tab Switcher */}
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              onClick={() => setSubTab('journey')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                subTab === 'journey'
                  ? 'bg-[var(--accent-gold)] text-[#14110b] shadow-lg'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>
                {lang === 'ar'
                  ? 'المسار التفاعلي (٢٢ محطة)'
                  : lang === 'fr'
                    ? 'Parcours Guidé (22 étapes)'
                    : 'Guided Path (22 Steps)'}
              </span>
            </button>
            <button
              onClick={() => setSubTab('nuzul114')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                subTab === 'nuzul114'
                  ? 'bg-[var(--accent-gold)] text-[#14110b] shadow-lg'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ScrollText className="h-4 w-4" />
              <span>
                {lang === 'ar'
                  ? 'ترتيب نزول ١١٤ سورة'
                  : lang === 'fr'
                    ? 'Les 114 Sourates (Nuzul)'
                    : 'All 114 Surahs (Nuzul)'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ================= VIEW 1: INTERACTIVE 22-STEP CHRONOLOGICAL JOURNEY ================= */}
      {subTab === 'journey' && (
        <div className="space-y-6">
          {/* Guided Playback + Phase Filter Controls */}
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: { ar: `الكل (${milestones.length})`, fr: `Tout (${milestones.length})`, en: `All (${milestones.length})` } },
                { id: 'meccan', label: { ar: 'العهد المكي (١٣ سنة)', fr: 'Période Mecquoise (13 ans)', en: 'Meccan Era (13 yrs)' } },
                { id: 'medinan', label: { ar: 'الهجرة والعهد المدني (١٠ سنوات)', fr: 'Hégire & Médine (10 ans)', en: 'Hijrah & Medina (10 yrs)' } },
              ].map((pf) => (
                <button
                  key={pf.id}
                  onClick={() => setPhaseFilter(pf.id as 'all' | 'meccan' | 'medinan')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    phaseFilter === pf.id
                      ? 'bg-[var(--accent-gold)] text-[#14110b]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {pf.label[lang]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={activeIdx === 0}
                onClick={() => {
                  setPlaying(false);
                  setActiveIdx((i) => Math.max(0, i - 1));
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-gold)] disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                <span>{lang === 'ar' ? 'السابق' : lang === 'fr' ? 'Précédent' : 'Prev'}</span>
              </button>

              <button
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-gold)] px-3.5 py-1.5 text-xs font-bold text-[#14110b] shadow-sm transition hover:brightness-110"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>
                  {playing
                    ? lang === 'ar'
                      ? 'إيقاف'
                      : lang === 'fr'
                        ? 'Pause'
                        : 'Pause'
                    : lang === 'ar'
                      ? 'جولة تلقائية'
                      : lang === 'fr'
                        ? 'Suivre auto'
                        : 'Auto Walk'}
                </span>
              </button>

              <button
                disabled={activeIdx + 1 >= visibleMilestones.length}
                onClick={() => {
                  setPlaying(false);
                  setActiveIdx((i) => Math.min(visibleMilestones.length - 1, i + 1));
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-gold)] disabled:opacity-35"
              >
                <span>{lang === 'ar' ? 'التالي' : lang === 'fr' ? 'Suivant' : 'Next'}</span>
                <ChevronRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            </div>
          </div>

          {/* Interactive Chronological Step Strip */}
          <div className="flex gap-2 overflow-x-auto pb-2">
            {visibleMilestones.map((m, idx) => {
              const isActive = idx === activeIdx;
              const isVisited = m.step < current.step;
              const pMeta = PHASE_META[m.phase];
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setPlaying(false);
                    setActiveIdx(idx);
                  }}
                  className={`flex min-w-[170px] shrink-0 flex-col justify-between rounded-2xl border p-3 text-start transition ${
                    isActive
                      ? 'border-[var(--accent-gold)] bg-[var(--bg-elevated)] shadow-lg ring-1 ring-[var(--accent-gold)]/40'
                      : isVisited
                        ? 'border-[var(--border-gold)]/40 bg-[var(--bg-surface)] opacity-90 hover:opacity-100'
                        : 'surface-card opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full font-extrabold"
                      style={{
                        backgroundColor: isActive ? pMeta.color : pMeta.bg,
                        color: isActive ? '#14110b' : pMeta.color,
                      }}
                    >
                      {m.step}
                    </span>
                    <span className="font-mono text-[var(--text-muted)]">{m.yearCe}</span>
                  </div>
                  <div className="mt-2 line-clamp-2 text-xs font-bold leading-snug text-[var(--text-primary)]">
                    {m.title[lang]}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Main 12-Column Split: Left Footsteps Map + Right Masterpiece Reading Panel */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT: Interactive Prophetic Geography Map */}
            <div className="lg:col-span-5">
              <div className="surface-card sticky top-20 overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--canvas-bg)] p-4 shadow-xl">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-[var(--accent-gold)]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{current.location[lang]}</span>
                  </span>
                  <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                    {current.step} / {milestones.length}
                  </span>
                </div>

                <svg viewBox="0 0 640 470" className="w-full rounded-2xl bg-[var(--canvas-bg)]">
                  <defs>
                    <radialGradient id="activeBeacon" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#F5D076" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#F5D076" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  {/* Subtle Astrolabe Lat/Lng grid */}
                  {[90, 180, 270, 360].map((y) => (
                    <line key={y} x1="20" y1={y} x2="620" y2={y} stroke="var(--canvas-ring)" strokeDasharray="3 6" />
                  ))}
                  {[140, 280, 420, 560].map((x) => (
                    <line key={x} x1={x} y1="20" x2={x} y2="450" stroke="var(--canvas-ring)" strokeDasharray="3 6" />
                  ))}

                  {/* Stylized Red Sea & Arabian Peninsula + Horn of Africa + Levant silhouettes */}
                  {/* Arabian Peninsula */}
                  <path
                    d="M 180,45 L 300,35 L 590,75 L 605,435 L 440,450 L 385,310 L 295,180 L 200,115 Z"
                    fill="rgba(230, 184, 76, 0.055)"
                    stroke="rgba(230, 184, 76, 0.18)"
                    strokeWidth="1.2"
                  />
                  {/* Red Sea water ribbon */}
                  <path
                    d="M 170,120 Q 250,210 345,340 Q 375,390 405,445 L 330,455 Q 290,375 235,280 Q 175,195 140,130 Z"
                    fill="rgba(56, 189, 248, 0.075)"
                    stroke="rgba(56, 189, 248, 0.2)"
                    strokeWidth="1"
                  />
                  {/* Northeast Africa / Abyssinia */}
                  <path
                    d="M 40,120 L 135,140 Q 225,270 325,455 L 40,455 Z"
                    fill="rgba(20, 184, 166, 0.045)"
                    stroke="rgba(20, 184, 166, 0.16)"
                    strokeWidth="1.1"
                  />

                  <text x="242" y="330" fill="rgba(56, 189, 248, 0.55)" fontSize="10" transform="rotate(52 242 330)">
                    {lang === 'ar' ? 'البحر الأحمر' : lang === 'fr' ? 'Mer Rouge' : 'Red Sea'}
                  </text>

                  {/* Full subtle journey preview trail */}
                  <polyline
                    points={milestones
                      .map((m) => {
                        const p = projectSirah(m.lat, m.lng);
                        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.18)"
                    strokeWidth="1.5"
                    strokeDasharray="4 5"
                  />

                  {/* Animated Golden Footsteps up to Current Step */}
                  {trailPoints && (
                    <polyline
                      points={trailPoints}
                      fill="none"
                      stroke="#E6B84C"
                      strokeWidth="2.6"
                      strokeDasharray="6 4"
                      opacity="0.9"
                    />
                  )}

                  {/* Interactive Milestone Dots */}
                  {milestones.map((m) => {
                    const pt = projectSirah(m.lat, m.lng);
                    const isVisited = m.step <= current.step;
                    const isCur = m.step === current.step;
                    const idxInVisible = visibleMilestones.findIndex((vm) => vm.id === m.id);
                    return (
                      <g
                        key={m.id}
                        className="cursor-pointer"
                        onClick={() => {
                          setPlaying(false);
                          if (idxInVisible >= 0) {
                            setActiveIdx(idxInVisible);
                          } else {
                            setPhaseFilter('all');
                            setTimeout(() => setActiveIdx(m.step - 1), 0);
                          }
                        }}
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isCur ? 7.5 : 4.2}
                          fill={isCur ? '#F5D076' : isVisited ? PHASE_META[m.phase].color : '#475569'}
                          stroke={isCur ? '#FFFFFF' : '#080E1E'}
                          strokeWidth={isCur ? 2.4 : 1.1}
                          opacity={isVisited ? 0.95 : 0.45}
                        />
                      </g>
                    );
                  })}

                  {/* Pulsing Beacon on Current Location */}
                  <circle cx={currentPt.x} cy={currentPt.y} r="24" fill="url(#activeBeacon)" />
                  <circle
                    cx={currentPt.x}
                    cy={currentPt.y}
                    r="12"
                    fill="none"
                    stroke="#F5D076"
                    strokeWidth="1.6"
                    opacity="0.75"
                  />

                  {/* Clean Non-Overlapping Landmark Labels */}
                  {MAP_LANDMARKS.map((lm) => {
                    const pt = projectSirah(lm.lat, lm.lng);
                    return (
                      <text
                        key={lm.id}
                        x={pt.x + lm.dx}
                        y={pt.y + lm.dy}
                        textAnchor="middle"
                        fill="var(--text-primary)"
                        fontSize="10.5"
                        fontWeight="600"
                        opacity="0.88"
                      >
                        {lm[lang]}
                      </text>
                    );
                  })}
                </svg>

                {/* Progress Bar across 23 Years */}
                <div className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span>610 CE ({lang === 'ar' ? 'حراء' : 'Hira'})</span>
                    <span className="font-bold text-[var(--accent-gold)]">{current.yearHijri[lang]}</span>
                    <span>632 CE ({lang === 'ar' ? 'المدينة' : lang === 'fr' ? 'Médine' : 'Medina'})</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-surface)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E6B84C] via-[#38BDF8] to-[#10B981] transition-all duration-500"
                      style={{ width: `${(current.step / milestones.length) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Rich Historical Story + Quran + Asbab al-Nuzul + Authentic Hadith */}
            <div className="space-y-5 lg:col-span-7">
              {/* 1. Milestone Story Card */}
              <article className="surface-card rounded-3xl border border-[var(--border-gold)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                    style={{ backgroundColor: phaseStyle.bg, color: phaseStyle.color }}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {phaseStyle.label[lang]}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                      {current.yearCe} · {current.yearHijri[lang]}
                    </span>
                    <button
                      onClick={() => copyMilestone(current)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]"
                    >
                      {copiedStep === current.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{lang === 'ar' ? 'نسخ' : lang === 'fr' ? 'Partager' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <h2 className="mt-3 text-xl font-extrabold leading-snug text-[var(--accent-gold)] sm:text-2xl">
                  {current.step}. {current.title[lang]}
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)] sm:text-[15px]">
                  {current.summary[lang]}
                </p>

                {/* Life Lesson Box */}
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
                  <Heart className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <strong className="text-emerald-400">
                      {lang === 'ar'
                        ? 'عبرة للأمة اليوم: '
                        : lang === 'fr'
                          ? 'Leçon vivante pour la Oumma : '
                          : 'Living Lesson for the Ummah: '}
                    </strong>
                    {current.lesson[lang]}
                  </div>
                </div>
              </article>

              {/* 2. Verbatim Quranic Revelation Card (Parchment Manuscript) */}
              <article className="parchment-card rounded-3xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--parchment-border)] pb-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-[#7c5922]" />
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#5c4116]">
                      {lang === 'ar'
                        ? 'القرآن الكريم النازل في هذه المحطة (الرسم العثماني)'
                        : lang === 'fr'
                          ? 'Révélation Coranique liée (Texte Uthmani & Traductions)'
                          : 'Quranic Revelation at This Milestone (Uthmani & Translations)'}
                    </h3>
                  </div>
                  {current.verses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(() => {
                        const groups: { surah: number; surahAr: string; first: number; last: number }[] = [];
                        for (const v of current.verses) {
                          const prev = groups[groups.length - 1];
                          if (prev && prev.surah === v.surah) {
                            prev.last = v.ayah;
                          } else {
                            groups.push({ surah: v.surah, surahAr: v.surahAr, first: v.ayah, last: v.ayah });
                          }
                        }
                        return groups.map((g, idx) => (
                          <span
                            key={idx}
                            className="rounded-full bg-[#1b2438] px-3 py-1 text-xs font-bold text-[#f5d076]"
                          >
                            {g.surahAr} ({g.surah}:{g.first}
                            {g.last !== g.first ? `–${g.last}` : ''})
                          </span>
                        ));
                      })()}
                    </div>
                  )}
                </div>

                {/* Uthmani Arabic Verses */}
                <div className="font-arabic-classical space-y-2 text-2xl leading-[2.3] text-[#18140e]" dir="rtl">
                  <p>
                    {current.verses.map((v) => (
                      <React.Fragment key={`${v.surah}-${v.ayah}`}>
                        <span>{v.ar}</span>{' '}
                        <span className="mx-1 inline-flex items-center justify-center rounded-full border border-[#b4832c] bg-[#f3e7c9] px-2 py-0.5 text-sm font-bold text-[#6e4c14]">
                          ﴿{v.ayah}﴾
                        </span>{' '}
                      </React.Fragment>
                    ))}
                  </p>
                </div>

                {/* French & English Translations */}
                <div
                  dir="ltr"
                  className="mt-4 space-y-2.5 border-t border-[var(--parchment-border)] pt-4 text-left text-sm leading-relaxed text-[#2b2318]"
                >
                  {lang !== 'en' && (
                    <div>
                      <span className="me-1.5 rounded bg-[#e8dcc1] px-1.5 py-0.5 text-[10px] font-bold text-[#5c4824]">
                        FR · Hamidullah
                      </span>
                      {current.verses.map((v) => (
                        <span key={`fr-${v.surah}-${v.ayah}`} className="me-1">
                          <sup className="font-bold text-[#7c5922]">[{v.surah}:{v.ayah}]</sup> {v.fr}
                        </span>
                      ))}
                    </div>
                  )}
                  {lang !== 'fr' && (
                    <div className="text-[#4a3f2f]">
                      <span className="me-1.5 rounded bg-[#e8dcc1] px-1.5 py-0.5 text-[10px] font-bold text-[#5c4824]">
                        EN · Sahih Intl
                      </span>
                      {current.verses.map((v) => (
                        <span key={`en-${v.surah}-${v.ayah}`} className="me-1">
                          <sup className="font-bold text-[#7c5922]">[{v.surah}:{v.ayah}]</sup> {v.en}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </article>

              {/* 3. Explications du Nuzul (Asbab al-Nuzul) */}
              <article className="surface-card rounded-3xl border border-[var(--border-gold)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-base font-bold text-[var(--accent-gold)]">
                    <ScrollText className="h-5 w-5" />
                    <span>
                      {lang === 'ar'
                        ? 'أسباب النزول والسياق التاريخي'
                        : lang === 'fr'
                          ? 'Explications du Nuzul (Asbab al-Nuzul — Circonstances de révélation)'
                          : 'Asbab al-Nuzul — Historical Circumstances of Revelation'}
                    </span>
                  </h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)]">
                  {current.asbabNuzul[lang]}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                  <span>📚 {current.asbabSources}</span>
                  <span className="inline-flex items-center gap-1 text-amber-400/90">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {UI.warningBadge[lang]}
                  </span>
                </div>
              </article>

              {/* 4. Linked Authentic Hadith (Sahih al-Bukhari) + Companion Biographies */}
              <article className="parchment-card rounded-3xl p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--parchment-border)] pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#1b2438] px-3 py-1 text-xs font-bold text-[#f5d076]">
                      {lang === 'ar'
                        ? `صحيح البخاري — حديث ${current.hadith.number}`
                        : `Sahih al-Bukhari #${current.hadith.number}`}
                    </span>
                    <span className="rounded-full bg-emerald-700/15 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                      {lang === 'ar' ? 'حديث صحيح مرتبط بالحدث' : lang === 'fr' ? 'Hadith Authentique lié' : 'Linked Authentic Hadith'}
                    </span>
                  </div>
                </div>

                {/* Arabic Hadith */}
                <p
                  className={`font-arabic-classical text-lg leading-[2.1] text-[#1e1912] ${
                    !expandHadith && isLongHadith ? 'line-clamp-4' : ''
                  }`}
                  dir="rtl"
                >
                  {current.hadith.ar}
                </p>

                {/* Translation */}
                {lang !== 'ar' && (
                  <p
                    className={`mt-3 border-t border-[var(--parchment-border)] pt-3 text-sm leading-relaxed text-[#2c2519] ${
                      !expandHadith && isLongHadith ? 'line-clamp-4' : ''
                    }`}
                  >
                    {hadithText}
                  </p>
                )}

                {isLongHadith && (
                  <button
                    onClick={() => setExpandHadith((e) => !e)}
                    className="mt-2.5 text-xs font-bold text-[#7c5922] underline hover:text-[#4e350d]"
                  >
                    {expandHadith
                      ? lang === 'ar'
                        ? 'عرض مختصر'
                        : lang === 'fr'
                          ? 'Réduire le hadith'
                          : 'Show less'
                      : lang === 'ar'
                        ? 'اقرأ نص الحديث كاملًا ↓'
                        : lang === 'fr'
                          ? 'Lire le hadith complet ↓'
                          : 'Read full Hadith ↓'}
                  </button>
                )}

                {/* Linked Companions -> Click to open Rijal Biography Drawer! */}
                {current.companionIds.length > 0 && (
                  <div className="mt-4 border-t border-[var(--parchment-border)] pt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#5c4116]">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {lang === 'ar'
                          ? 'الصحابة الرواة المرتبطون بهذه المحطة (اضغط لعرض السيرة في علم الرجال):'
                          : lang === 'fr'
                            ? 'Compagnons liés à cet événement (cliquez pour ouvrir leur fiche Rijal) :'
                            : 'Companions linked to this milestone (click for Rijal profile):'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {current.companionIds.map((cid) => {
                        const comp = byId.get(cid);
                        if (!comp) return null;
                        return (
                          <button
                            key={cid}
                            onClick={() => onSelectNarrator(comp)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#b99b63] bg-white px-3 py-1 text-xs font-bold text-[#18140e] shadow-xs transition hover:border-[#7c5922] hover:bg-[#f6ecd4]"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: GRADE_META.companion.color }}
                            />
                            <span dir="rtl">{comp.n}</span>
                            {comp.dy && <span className="text-[10px] font-normal text-[#6b5835]">({comp.dy} AH)</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 2: ALL 114 SURAHS IN CHRONOLOGICAL ORDER OF REVELATION ================= */}
      {subTab === 'nuzul114' && (
        <div className="space-y-5">
          {/* Scholarly Note on Tartib al-Nuzul */}
          <div className="rounded-2xl border border-[var(--warn-border)] bg-[var(--warn-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--warn-text)]">
            <strong>
              {lang === 'ar'
                ? 'ملاحظة علمية حول ترتيب النزول: '
                : lang === 'fr'
                  ? 'Précision savante sur l’ordre chronologique (Tartib al-Nuzul) : '
                  : 'Scholarly Note on Chronological Order (Tartib al-Nuzul): '}
            </strong>
            {lang === 'ar'
              ? 'الترتيب المعروض هو الترتيب الكلاسيكي المشهور (المروي عن ابن عباس وجابر بن زيد والمعتمد في مصحف الأزهر)، مع العلم بوجود خلافات يسيرة بين المفسرين في ترتيب بعض السور وتداخل نزول بعض الآيات المدنية داخل سور مكية. اضغط على أي سورة لقراءة أولى آياتها مباشرة.'
              : lang === 'fr'
                ? 'L’ordre présenté suit la séquence classique majoritaire (transmise via Ibn Abbas / Jabir ibn Zayd / Al-Azhar : 86 sourates mecquoises puis 28 médinoises). Les savants ont noté de légères nuances sur quelques sourates, certaines ayant été révélées par fragments sur plusieurs années. Cliquez sur une sourate pour lire ses premiers versets.'
                : 'The order shown follows the widely cited classical sequence (transmitted via Ibn Abbas / Jabir ibn Zayd / Al-Azhar: 86 Meccan then 28 Medinan Surahs), while classical scholars noted minor differences on a few Surahs revealed over multiple periods. Click any Surah to read its opening verses.'}
          </div>

          {/* Search & Period Filter */}
          <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="nuzul-surah-search"
                name="nuzul-surah-search"
                type="text"
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'ابحث باسم السورة أو رقمها (مثل: العلق، البقرة، 96)...'
                    : lang === 'fr'
                      ? 'Rechercher une sourate (ex. Al-Alaq, Al-Baqarah, 96, Victoire)...'
                      : 'Search Surah by name or number (e.g. Al-Alaq, Baqarah, 96)...'
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pe-4 ps-10 text-xs text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>

            <div className="flex gap-1.5">
              {[
                { id: 'all', label: { ar: 'الكل (١١٤)', fr: 'Tout (114)', en: 'All (114)' } },
                { id: 'meccan', label: { ar: 'مكية (٨٦)', fr: 'Mecquoises (86)', en: 'Meccan (86)' } },
                { id: 'medinan', label: { ar: 'مدنية (٢٨)', fr: 'Médinoises (28)', en: 'Medinan (28)' } },
              ].map((sf) => (
                <button
                  key={sf.id}
                  onClick={() => setSurahFilter(sf.id as 'all' | 'meccan' | 'medinan')}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    surahFilter === sf.id
                      ? 'bg-[var(--accent-gold)] text-[#14110b]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {sf.label[lang]}
                </button>
              ))}
            </div>
          </div>

          {/* Live Surah Opening Verses Preview Drawer/Card */}
          {previewSurah && (
            <div className="parchment-card rounded-3xl p-5 sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--parchment-border)] pb-3">
                <div>
                  <span className="rounded-full bg-[#1b2438] px-3 py-1 text-xs font-bold text-[#f5d076]">
                    {lang === 'ar'
                      ? `ترتيب النزول #${previewSurah.surah.revOrder} · المصحف #${previewSurah.surah.number}`
                      : lang === 'fr'
                        ? `Révélation n°${previewSurah.surah.revOrder} · Mushaf n°${previewSurah.surah.number}`
                        : `Revelation #${previewSurah.surah.revOrder} · Mushaf #${previewSurah.surah.number}`}
                  </span>
                  <h3 className="mt-2 font-arabic-classical text-2xl font-bold text-[#18140e]">
                    {previewSurah.surah.ar} — {previewSurah.surah.en} ({lang === 'fr' ? previewSurah.surah.frMeaning : previewSurah.surah.enMeaning})
                  </h3>
                </div>
                <button
                  onClick={() => setPreviewSurah(null)}
                  className="rounded-lg border border-[#c7b38a] px-3 py-1 text-xs font-bold text-[#3f311b]"
                >
                  ✕ {lang === 'ar' ? 'إغلاق' : lang === 'fr' ? 'Fermer' : 'Close'}
                </button>
              </div>

              {previewSurah.loading ? (
                <div className="flex items-center justify-center py-8 text-xs text-[#6b5835]">
                  <Loader2 className="me-2 h-5 w-5 animate-spin" />
                  <span>Loading verses...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="font-arabic-classical text-2xl leading-[2.2] text-[#18140e]" dir="rtl">
                    {previewSurah.verses.map((v) => (
                      <React.Fragment key={v.ayah}>
                        <span>{v.ar}</span>{' '}
                        <span className="mx-1 inline-flex rounded-full border border-[#b4832c] bg-[#f3e7c9] px-2 py-0.5 text-sm font-bold text-[#6e4c14]">
                          ﴿{v.ayah}﴾
                        </span>{' '}
                      </React.Fragment>
                    ))}
                  </div>
                  {lang !== 'ar' && (
                    <div className="space-y-1.5 border-t border-[var(--parchment-border)] pt-3 text-sm text-[#2c2519]">
                      {previewSurah.verses.map((v) => (
                        <p key={`t-${v.ayah}`}>
                          <strong className="text-[#7c5922]">[{v.ayah}]</strong> {lang === 'fr' ? v.fr : v.en}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 114 Surahs Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSurahs.map((s) => {
              const isMed = s.period === 'medinan';
              return (
                <button
                  key={s.number}
                  onClick={() => openSurahPreview(s)}
                  className="surface-card group flex items-center justify-between gap-3 rounded-2xl p-4 text-start transition hover:-translate-y-0.5 hover:border-[var(--border-gold)]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-extrabold"
                      style={{
                        backgroundColor: isMed ? 'rgba(16, 185, 129, 0.16)' : 'rgba(230, 184, 76, 0.16)',
                        color: isMed ? '#10B981' : '#E6B84C',
                      }}
                    >
                      <span>#{s.revOrder}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-gold)]">
                          {s.en}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          ({lang === 'ar' ? `مصحف ${s.number}` : `Mushaf ${s.number}`})
                        </span>
                      </div>
                      <div className="truncate text-xs text-[var(--text-secondary)]">
                        {lang === 'fr' ? s.frMeaning : s.enMeaning} · {s.ayahs}{' '}
                        {lang === 'ar' ? 'آية' : lang === 'fr' ? 'versets' : 'verses'}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-end">
                    <div className="font-arabic-classical text-lg font-bold text-[var(--accent-gold)]" dir="rtl">
                      {s.ar}
                    </div>
                    <div
                      className="text-[10px] font-semibold"
                      style={{ color: isMed ? '#10B981' : '#E6B84C' }}
                    >
                      {isMed
                        ? lang === 'ar'
                          ? 'مدنية'
                          : lang === 'fr'
                            ? 'Médinoise'
                            : 'Medinan'
                        : lang === 'ar'
                          ? 'مكية'
                          : lang === 'fr'
                            ? 'Mecquoise'
                            : 'Meccan'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
