import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Compass,
  ExternalLink,
  Globe,
  GraduationCap,
  Home,
  Info,
  Loader2,
  Menu,
  Moon,
  Network,
  Palette,
  ScrollText,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type {
  ChronologicalSurah,
  CityInfo,
  ComplexityMode,
  CuratedShowcase,
  DatasetStats,
  Lang,
  MustalahTerm,
  Narrator,
  NawawiHadith,
  QuizQuestion,
  SirahMilestone,
  TabId,
  Theme,
  WeakHadithEntry,
} from './types';
import { GITHUB_REPO_URL, UI } from './i18n';
import { HomeView } from './components/HomeView';
import { SirahJourneyView } from './components/SirahJourneyView';
import { NetworkGraphView } from './components/NetworkGraphView';
import { BooksExplorerView } from './components/BooksExplorerView';
import { RihlaMapView } from './components/RihlaMapView';
import { VerifyHadithView } from './components/VerifyHadithView';
import { RijalDirectoryView } from './components/RijalDirectoryView';
import { LearnQuizView } from './components/LearnQuizView';
import { SourcesView } from './components/SourcesView';
import { NarratorDrawer } from './components/NarratorDrawer';
import { normalizeArabic } from './utils/hadithUtils';

export function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('sa_lang') as Lang) || 'fr');
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('sa_theme') as Theme) || 'astrolabe');
  const [mode, setMode] = useState<ComplexityMode>('simple');
  const [tab, setTab] = useState<TabId>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Loaded Datasets
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [narrators, setNarrators] = useState<Narrator[]>([]);
  const [cities, setCities] = useState<CityInfo[]>([]);
  const [stats, setStats] = useState<DatasetStats | null>(null);
  const [nawawi40, setNawawi40] = useState<NawawiHadith[]>([]);
  const [curated, setCurated] = useState<CuratedShowcase[]>([]);
  const [weakList, setWeakList] = useState<WeakHadithEntry[]>([]);
  const [mustalah, setMustalah] = useState<MustalahTerm[]>([]);
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [sirahMilestones, setSirahMilestones] = useState<SirahMilestone[]>([]);
  const [chronSurahs, setChronSurahs] = useState<ChronologicalSurah[]>([]);

  // Shared interactive states
  const [selectedNarrator, setSelectedNarrator] = useState<Narrator | null>(null);
  const [networkFocusId, setNetworkFocusId] = useState<number | null>(null);
  const [searchSeed, setSearchSeed] = useState<string>('');

  // Sync HTML dir/lang/theme
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('sa_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sa_theme', theme);
  }, [theme]);

  // Load all static open-source JSON bundles once
  useEffect(() => {
    const base = './data/';
    Promise.all([
      fetch(`${base}narrators.json`).then((r) => r.json()),
      fetch(`${base}cities.json`).then((r) => r.json()),
      fetch(`${base}stats.json`).then((r) => r.json()),
      fetch(`${base}nawawi40.json`).then((r) => r.json()),
      fetch(`${base}curated_hadiths.json`).then((r) => r.json()),
      fetch(`${base}weak_fabricated.json`).then((r) => r.json()),
      fetch(`${base}mustalah.json`).then((r) => r.json()),
      fetch(`${base}quiz.json`).then((r) => r.json()),
      fetch(`${base}sirah_journey.json`).then((r) => r.json()),
      fetch(`${base}quran_chronology.json`).then((r) => r.json()),
    ])
      .then(([nar, cit, st, naw, cur, wk, mus, qz, sirah, qchron]) => {
        setNarrators(nar as Narrator[]);
        setCities(cit as CityInfo[]);
        setStats(st as DatasetStats);
        setNawawi40(naw as NawawiHadith[]);
        setCurated(cur as CuratedShowcase[]);
        setWeakList(wk as WeakHadithEntry[]);
        setMustalah(mus as MustalahTerm[]);
        setQuiz(qz as QuizQuestion[]);
        setSirahMilestones(sirah as SirahMilestone[]);
        setChronSurahs(qchron as ChronologicalSurah[]);
      })
      .catch((err) => {
        console.error(err);
        setLoadError('Failed to load open-source dataset files.');
      })
      .finally(() => setLoading(false));
  }, []);

  const byId = useMemo(() => new Map(narrators.map((n) => [n.id, n])), [narrators]);
  const citiesByKey = useMemo(() => new Map(cities.map((c) => [c.key, c])), [cities]);

  // Smart global search routing from Home
  const handleQuickSearch = (query: string) => {
    setSearchSeed(query);
    const low = query.toLowerCase();
    const norm = normalizeArabic(query);

    // 1. Check viral/weak sayings first
    const hitWeak = weakList.some(
      (w) =>
        normalizeArabic(w.ar).includes(norm) ||
        w.fr.toLowerCase().includes(low) ||
        w.en.toLowerCase().includes(low) ||
        w.keywords.some((k) => k.toLowerCase().includes(low) || normalizeArabic(k).includes(norm))
    );
    if (hitWeak) {
      setTab('verify');
      return;
    }

    // 2. Check narrators by name/kunya
    const hitNarrator = narrators.find(
      (n) => normalizeArabic(n.n).includes(norm) || n.al.some((a) => normalizeArabic(a).includes(norm))
    );
    if (hitNarrator && norm.length >= 3) {
      setTab('rijal');
      return;
    }

    // 3. Fallback to Six Books explorer
    setTab('books');
  };

  const navItems: { id: TabId; icon: React.ReactNode }[] = [
    { id: 'home', icon: <Home className="h-4 w-4" /> },
    { id: 'sirah', icon: <ScrollText className="h-4 w-4" /> },
    { id: 'network', icon: <Network className="h-4 w-4" /> },
    { id: 'books', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'rihla', icon: <Compass className="h-4 w-4" /> },
    { id: 'verify', icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'rijal', icon: <Users className="h-4 w-4" /> },
    { id: 'learn', icon: <GraduationCap className="h-4 w-4" /> },
    { id: 'sources', icon: <Info className="h-4 w-4" /> },
  ];

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'astrolabe' ? 'parchment' : prev === 'parchment' ? 'emerald' : 'astrolabe'));
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* ================= PERMANENT UNVERIFIED SCIENTIFIC WARNING BANNER ================= */}
      <div className="border-b border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-2 text-[var(--warn-text)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2 sm:items-center">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
            <p className="leading-snug">
              <strong className="me-1.5 rounded bg-amber-500/25 px-1.5 py-0.5 font-extrabold">
                {UI.warningBadge[lang]}
              </strong>
              {UI.warningBannerShort[lang]}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setTab('sources')}
              className="font-bold underline decoration-dotted underline-offset-2 hover:opacity-80"
            >
              {lang === 'ar' ? 'التفاصيل' : lang === 'fr' ? 'En savoir plus' : 'Details'}
            </button>
            <a
              href={`${GITHUB_REPO_URL}/issues/new`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--warn-border)] px-2 py-0.5 font-semibold hover:bg-black/10"
            >
              <span>{UI.reportError[lang]}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* ================= STICKY TOP HEADER ================= */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          {/* Brand */}
          <button
            onClick={() => setTab('home')}
            className="flex shrink-0 items-center gap-2.5 text-start"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-gold)] bg-gradient-to-br from-amber-500/25 to-teal-500/15 font-arabic-classical text-lg font-bold text-[var(--accent-gold)] shadow-sm">
              س
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight text-[var(--accent-gold)] sm:text-base">
                {UI.brand[lang]}
              </div>
              <div className="hidden text-[10px] text-[var(--text-muted)] sm:block">{UI.brandSub[lang]}</div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-0.5 xl:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-[var(--accent-gold)] text-[#14110b] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.icon}
                <span>{UI.tabs[item.id][lang]}</span>
              </button>
            ))}
          </nav>

          {/* Right Controls: Complexity + Lang + Theme + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Simple / Advanced toggle */}
            <div className="hidden items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-[11px] md:flex">
              <button
                onClick={() => setMode('simple')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  mode === 'simple' ? 'bg-[var(--accent-gold)] text-[#14110b]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {UI.modeSimple[lang]}
              </button>
              <button
                onClick={() => setMode('advanced')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  mode === 'advanced' ? 'bg-[var(--accent-gold)] text-[#14110b]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {UI.modeAdvanced[lang]}
              </button>
            </div>

            {/* Language Switcher */}
            <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-[11px]">
              <Globe className="mx-1.5 hidden h-3.5 w-3.5 text-[var(--text-muted)] sm:block" />
              {(['ar', 'fr', 'en'] as Lang[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`rounded-lg px-2 py-1 font-bold uppercase transition ${
                    lang === l ? 'bg-[var(--accent-gold)] text-[#14110b]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {l === 'ar' ? 'ع' : l}
                </button>
              ))}
            </div>

            {/* Theme Switcher */}
            <button
              onClick={cycleTheme}
              title={UI.themes[theme][lang]}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-gold)]"
            >
              {theme === 'parchment' ? (
                <Sun className="h-3.5 w-3.5 text-amber-600" />
              ) : theme === 'emerald' ? (
                <Palette className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
              )}
              <span className="hidden 2xl:inline">{UI.themes[theme][lang]}</span>
            </button>

            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileNavOpen((o) => !o)}
              className="rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-primary)] xl:hidden"
              aria-label="Menu"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Bar */}
        {mobileNavOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 xl:hidden">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${
                    tab === item.id
                      ? 'bg-[var(--accent-gold)] text-[#14110b]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {item.icon}
                  <span>{UI.tabs[item.id][lang]}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 md:hidden">
              <span className="text-xs text-[var(--text-muted)]">
                {lang === 'ar' ? 'مستوى العرض:' : lang === 'fr' ? 'Mode :' : 'Mode:'}
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setMode('simple')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    mode === 'simple' ? 'bg-[var(--accent-gold)] text-[#14110b]' : 'bg-[var(--bg-elevated)]'
                  }`}
                >
                  {UI.modeSimple[lang]}
                </button>
                <button
                  onClick={() => setMode('advanced')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    mode === 'advanced' ? 'bg-[var(--accent-gold)] text-[#14110b]' : 'bg-[var(--bg-elevated)]'
                  }`}
                >
                  {UI.modeAdvanced[lang]}
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* ================= MAIN CONTENT ================= */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-28">
            <Loader2 className="h-10 w-10 animate-spin text-[var(--accent-gold)]" />
            <p className="mt-4 text-sm font-medium text-[var(--text-secondary)]">
              {lang === 'ar'
                ? 'جاري تحميل شبكة الرواة (١٠٬٠٧٧ راوٍ و١٠٧٬٢٩٥ رابطًا)...'
                : lang === 'fr'
                  ? 'Chargement de l’atlas (10 077 rapporteurs & 107 295 liens)...'
                  : 'Loading Sanad Atlas (10,077 narrators & 107,295 links)...'}
            </p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center text-sm text-rose-300">
            {loadError}
          </div>
        ) : (
          <>
            {tab === 'home' && (
              <HomeView
                lang={lang}
                stats={stats}
                byId={byId}
                onNavigate={setTab}
                onQuickSearch={handleQuickSearch}
                onSelectNarrator={setSelectedNarrator}
              />
            )}
            {tab === 'sirah' && (
              <SirahJourneyView
                lang={lang}
                milestones={sirahMilestones}
                surahs={chronSurahs}
                byId={byId}
                onSelectNarrator={setSelectedNarrator}
              />
            )}
            {tab === 'network' && (
              <NetworkGraphView
                lang={lang}
                theme={theme}
                narrators={narrators}
                byId={byId}
                stats={stats}
                focusedNarratorId={networkFocusId}
                onSelectNarrator={setSelectedNarrator}
                onClearFocus={() => setNetworkFocusId(null)}
              />
            )}
            {tab === 'books' && (
              <BooksExplorerView
                lang={lang}
                mode={mode}
                booksSummary={stats?.booksSummary ?? []}
                curated={curated}
                nawawi40={nawawi40}
                narrators={narrators}
                byId={byId}
                initialQuery={searchSeed}
                onSelectNarrator={setSelectedNarrator}
              />
            )}
            {tab === 'rihla' && (
              <RihlaMapView
                lang={lang}
                cities={cities}
                narrators={narrators}
                byId={byId}
                onSelectNarrator={setSelectedNarrator}
              />
            )}
            {tab === 'verify' && (
              <VerifyHadithView
                lang={lang}
                weakList={weakList}
                nawawi40={nawawi40}
                initialQuery={searchSeed}
              />
            )}
            {tab === 'rijal' && (
              <RijalDirectoryView
                lang={lang}
                narrators={narrators}
                cities={cities}
                initialQuery={searchSeed}
                onSelectNarrator={setSelectedNarrator}
              />
            )}
            {tab === 'learn' && (
              <LearnQuizView lang={lang} mode={mode} mustalah={mustalah} quiz={quiz} />
            )}
            {tab === 'sources' && (
              <SourcesView
                lang={lang}
                stats={stats}
                byId={byId}
                onSelectNarrator={setSelectedNarrator}
              />
            )}
          </>
        )}
      </main>

      {/* ================= PERSISTENT DISCLAIMER FOOTER ================= */}
      <footer className="mt-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center text-xs text-[var(--text-secondary)] sm:flex-row sm:text-start">
          <div className="space-y-1">
            <div className="font-bold text-[var(--accent-gold)]">
              Sanad Atlas · أطلس السند — Open Source (MIT)
            </div>
            <p className="max-w-2xl text-[11px] leading-relaxed text-[var(--text-muted)]">
              {UI.warningBannerShort[lang]}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
            >
              GitHub Repo
            </a>
            <a
              href={`${GITHUB_REPO_URL}/issues/new`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-[var(--bg-elevated)] px-3 py-1.5 font-semibold text-[var(--accent-gold)] hover:brightness-110"
            >
              {UI.reportError[lang]}
            </a>
          </div>
        </div>
      </footer>

      {/* Global Slide-Over Narrator Biography Drawer */}
      <NarratorDrawer
        narrator={selectedNarrator}
        byId={byId}
        citiesByKey={citiesByKey}
        lang={lang}
        onClose={() => setSelectedNarrator(null)}
        onSelectNarrator={setSelectedNarrator}
        onOpenInNetwork={(id) => {
          setNetworkFocusId(id);
          setTab('network');
        }}
      />
    </div>
  );
}

export default App;
