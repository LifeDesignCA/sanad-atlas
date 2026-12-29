import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  GitBranch,
  Columns2,
  Search,
  Copy,
  Check,
  Sparkles,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  BookMeta,
  ComplexityMode,
  CuratedShowcase,
  Lang,
  LiveHadith,
  Narrator,
  NawawiHadith,
} from '../types';
import { GRADE_META, UI } from '../i18n';
import {
  buildNarratorLookup,
  diffHadithTexts,
  fetchBookEdition,
  matchExtractedChain,
  normalizeArabic,
  splitSanadAndMatn,
} from '../utils/hadithUtils';

interface Props {
  lang: Lang;
  mode: ComplexityMode;
  booksSummary: BookMeta[];
  curated: CuratedShowcase[];
  nawawi40: NawawiHadith[];
  narrators: Narrator[];
  byId: Map<number, Narrator>;
  initialQuery?: string;
  onSelectNarrator: (n: Narrator) => void;
}

export const BooksExplorerView: React.FC<Props> = ({
  lang,
  mode,
  booksSummary,
  curated,
  nawawi40,
  narrators,
  byId,
  initialQuery = '',
  onSelectNarrator,
}) => {
  const [subTab, setSubTab] = useState<'madar' | 'sixbooks' | 'nawawi'>('madar');

  // --- Sub-tab A: Curated Madar DAG & Comparator ---
  const [selectedSlug, setSelectedSlug] = useState<string>(curated[1]?.slug ?? curated[0]?.slug ?? 'night-prayer-zuhri');
  const [hoveredDagNode, setHoveredDagNode] = useState<string | null>(null);
  const [compareLeftIdx, setCompareLeftIdx] = useState(0);
  const [compareRightIdx, setCompareRightIdx] = useState(1);

  const activeShowcase = useMemo(
    () => curated.find((c) => c.slug === selectedSlug) ?? curated[0],
    [curated, selectedSlug]
  );

  // Reset comparator indices when switching showcase
  useEffect(() => {
    setCompareLeftIdx(0);
    setCompareRightIdx(1);
    setHoveredDagNode(null);
  }, [selectedSlug]);

  // Compute highlighted ancestors/descendants when hovering a DAG node (e.g. a Book Imam!)
  const dagHighlightSet = useMemo(() => {
    if (!hoveredDagNode || !activeShowcase) return null;
    const set = new Set<string>([hoveredDagNode]);
    // Walk upwards to Prophet ﷺ
    let changed = true;
    while (changed) {
      changed = false;
      for (const [u, v] of activeShowcase.dag.edges) {
        if (set.has(v) && !set.has(u)) {
          set.add(u);
          changed = true;
        }
      }
    }
    // Also walk downwards from hovered node
    const down = new Set<string>([hoveredDagNode]);
    changed = true;
    while (changed) {
      changed = false;
      for (const [u, v] of activeShowcase.dag.edges) {
        if (down.has(u) && !down.has(v)) {
          down.add(v);
          changed = true;
        }
      }
    }
    down.forEach((x) => set.add(x));
    return set;
  }, [hoveredDagNode, activeShowcase]);

  // --- Sub-tab B: Live Six Books + Muwatta Explorer ---
  const liveBooks = useMemo(() => booksSummary.filter((b) => b.id !== 'nawawi'), [booksSummary]);
  const [selectedBookId, setSelectedBookId] = useState<string>('bukhari');
  const [bookSearch, setBookSearch] = useState<string>(initialQuery);
  const [loadingBook, setLoadingBook] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [araHadiths, setAraHadiths] = useState<LiveHadith[]>([]);
  const [fraMap, setFraMap] = useState<Map<number, string>>(new Map());
  const [engMap, setEngMap] = useState<Map<number, string>>(new Map());
  const [page, setPage] = useState(0);
  const [expandedIsnadNum, setExpandedIsnadNum] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // --- Sub-tab C: 40 Nawawi ---
  const [nawawiSearch, setNawawiSearch] = useState('');

  const narratorLookup = useMemo(() => buildNarratorLookup(narrators), [narrators]);

  // Fetch live book edition when on Six Books tab
  useEffect(() => {
    if (subTab !== 'sixbooks') return;
    let cancelled = false;
    setLoadingBook(true);
    setBookError(null);
    setPage(0);
    setExpandedIsnadNum(null);

    Promise.all([
      fetchBookEdition(selectedBookId, 'ara'),
      fetchBookEdition(selectedBookId, 'fra'),
      fetchBookEdition(selectedBookId, 'eng'),
    ])
      .then(([ara, fra, eng]) => {
        if (cancelled) return;
        if (!ara) {
          setBookError('Could not load collection from CDN.');
          setAraHadiths([]);
          return;
        }
        setAraHadiths(ara.hadiths.filter((h) => h.text && h.text.trim().length > 0));
        setFraMap(new Map((fra?.hadiths ?? []).map((h) => [h.hadithnumber, h.text])));
        setEngMap(new Map((eng?.hadiths ?? []).map((h) => [h.hadithnumber, h.text])));
      })
      .catch(() => {
        if (!cancelled) setBookError('Network error loading Hadith collection.');
      })
      .finally(() => {
        if (!cancelled) setLoadingBook(false);
      });

    return () => {
      cancelled = true;
    };
  }, [subTab, selectedBookId]);

  const filteredLiveHadiths = useMemo(() => {
    const rawQ = bookSearch.trim();
    if (!rawQ) return araHadiths;
    const numQ = Number(rawQ);
    if (!Number.isNaN(numQ) && numQ > 0) {
      return araHadiths.filter((h) => h.hadithnumber === numQ || h.arabicnumber === numQ);
    }
    const normQ = normalizeArabic(rawQ).toLowerCase();
    const lowQ = rawQ.toLowerCase();
    return araHadiths.filter((h) => {
      if (normalizeArabic(h.text).includes(normQ)) return true;
      const f = fraMap.get(h.hadithnumber)?.toLowerCase() ?? '';
      if (f.includes(lowQ)) return true;
      const e = engMap.get(h.hadithnumber)?.toLowerCase() ?? '';
      return e.includes(lowQ);
    });
  }, [araHadiths, bookSearch, fraMap, engMap]);

  const pageSize = 12;
  const pagedHadiths = filteredLiveHadiths.slice(page * pageSize, (page + 1) * pageSize);

  const filteredNawawi = useMemo(() => {
    const q = nawawiSearch.trim().toLowerCase();
    const normQ = normalizeArabic(nawawiSearch);
    if (!q) return nawawi40;
    return nawawi40.filter(
      (h) =>
        String(h.number) === q ||
        normalizeArabic(h.ar).includes(normQ) ||
        h.fr.toLowerCase().includes(q) ||
        h.en.toLowerCase().includes(q)
    );
  }, [nawawi40, nawawiSearch]);

  const copyCitation = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  // Compute DAG node SVG positions by layer
  const dagLayout = useMemo(() => {
    if (!activeShowcase) return { positions: new Map<string, { x: number; y: number }>(), height: 480 };
    const byLayer = new Map<number, typeof activeShowcase.dag.nodes>();
    let maxLayer = 0;
    for (const node of activeShowcase.dag.nodes) {
      maxLayer = Math.max(maxLayer, node.layer);
      if (!byLayer.has(node.layer)) byLayer.set(node.layer, []);
      byLayer.get(node.layer)!.push(node);
    }
    const positions = new Map<string, { x: number; y: number }>();
    const width = 960;
    const rowGap = 92;
    byLayer.forEach((nodes, layer) => {
      const y = 44 + layer * rowGap;
      const spacing = width / (nodes.length + 1);
      nodes.forEach((node, idx) => {
        positions.set(node.id, { x: spacing * (idx + 1), y });
      });
    });
    return { positions, height: Math.max(460, (maxLayer + 1) * rowGap + 30) };
  }, [activeShowcase]);

  const leftNar = activeShowcase?.narrations[compareLeftIdx];
  const rightNar = activeShowcase?.narrations[compareRightIdx] ?? activeShowcase?.narrations[0];
  const diffResult = useMemo(() => {
    if (!leftNar || !rightNar) return null;
    const textA = lang === 'ar' ? leftNar.ar : lang === 'fr' && leftNar.fr ? leftNar.fr : leftNar.en;
    const textB = lang === 'ar' ? rightNar.ar : lang === 'fr' && rightNar.fr ? rightNar.fr : rightNar.en;
    return diffHadithTexts(textA, textB);
  }, [leftNar, rightNar, lang]);

  return (
    <div className="space-y-6 pb-12">
      {/* Sub-navigation */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3">
        <div className="flex flex-wrap gap-2">
          {[
            {
              id: 'madar',
              icon: <GitBranch className="h-4 w-4" />,
              label: {
                ar: 'شجرة المدارات ومقارنة الروايات',
                fr: 'Arbres Madar & Comparateur',
                en: 'Madar Trees & Diff Comparator',
              },
            },
            {
              id: 'sixbooks',
              icon: <BookOpen className="h-4 w-4" />,
              label: {
                ar: 'الكتب الستة + الموطأ (٣٦ ألف حديث)',
                fr: '6 Livres + Muwatta (36k hadiths)',
                en: 'Six Books + Muwatta (36k Hadiths)',
              },
            },
            {
              id: 'nawawi',
              icon: <Sparkles className="h-4 w-4" />,
              label: {
                ar: 'الأربعون النووية (٣ لغات)',
                fr: 'Les 40 Hadiths d’An-Nawawi',
                en: '40 Hadith of an-Nawawi',
              },
            },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as 'madar' | 'sixbooks' | 'nawawi')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                subTab === t.id
                  ? 'bg-[var(--accent-gold)] text-[#14110b] shadow-md'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.icon}
              <span>{t.label[lang]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ================= SUB-TAB A: MADAR DAG & WORD-BY-WORD DIFF ================= */}
      {subTab === 'madar' && activeShowcase && (
        <div className="space-y-6">
          {/* Showcase Selector */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {curated.map((item) => (
              <button
                key={item.slug}
                onClick={() => setSelectedSlug(item.slug)}
                className={`rounded-2xl border p-4 text-start transition ${
                  item.slug === activeShowcase.slug
                    ? 'border-[var(--accent-gold)] bg-[var(--bg-elevated)] shadow-lg'
                    : 'surface-card hover:border-[var(--border-gold)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--accent-teal)]" dir="rtl">
                  {item.madarAr}
                </div>
                <div className="mt-1 font-bold text-[var(--text-primary)]">{item.title[lang]}</div>
                <div className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">{item.subtitle[lang]}</div>
              </button>
            ))}
          </div>

          {/* Interactive Branching Isnad DAG */}
          <div className="surface-card overflow-hidden rounded-3xl border border-[var(--border-gold)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[var(--accent-gold)]">{activeShowcase.title[lang]}</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {lang === 'ar'
                    ? 'مرّر الفأرة فوق أي كتاب أو راوٍ لتتبع مساره الذهبي الكامل من النبي ﷺ، واضغط لفتح سيرته.'
                    : lang === 'fr'
                      ? 'Survolez un recueil ou un rapporteur pour illuminer tout son chemin jusqu’au Prophète ﷺ. Cliquez pour ouvrir sa biographie.'
                      : 'Hover any book or narrator to glow its full transmission path from the Prophet ﷺ. Click to open their biography.'}
                </p>
              </div>
              <span className="rounded-full border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--warn-text)]">
                {mode === 'simple'
                  ? lang === 'ar'
                    ? 'وضع بسيط (شجرة موجزة)'
                    : lang === 'fr'
                      ? 'Mode Simple'
                      : 'Simple Mode'
                  : lang === 'ar'
                    ? 'وضع متقدم (جميع الطرق)'
                    : lang === 'fr'
                      ? 'Mode Avancé (Multi-voies)'
                      : 'Advanced Multi-Path'}
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl bg-[var(--canvas-bg)] p-3">
              <svg viewBox={`0 0 960 ${dagLayout.height}`} className="min-w-[740px] w-full">
                {/* Edges */}
                {activeShowcase.dag.edges.map(([u, v], idx) => {
                  const p1 = dagLayout.positions.get(u);
                  const p2 = dagLayout.positions.get(v);
                  if (!p1 || !p2) return null;
                  const isGlow = dagHighlightSet ? dagHighlightSet.has(u) && dagHighlightSet.has(v) : false;
                  const dimmed = dagHighlightSet !== null && !isGlow;
                  const midY = (p1.y + p2.y) / 2;
                  return (
                    <path
                      key={idx}
                      d={`M ${p1.x},${p1.y + 20} C ${p1.x},${midY} ${p2.x},${midY} ${p2.x},${p2.y - 20}`}
                      fill="none"
                      stroke={isGlow ? '#F5D076' : '#64748B'}
                      strokeWidth={isGlow ? 3 : 1.5}
                      opacity={dimmed ? 0.14 : isGlow ? 1 : 0.45}
                    />
                  );
                })}

                {/* Nodes */}
                {activeShowcase.dag.nodes.map((node) => {
                  const pos = dagLayout.positions.get(node.id);
                  if (!pos) return null;
                  const isGlow = dagHighlightSet ? dagHighlightSet.has(node.id) : false;
                  const dimmed = dagHighlightSet !== null && !isGlow;
                  const fill =
                    node.tier === 'prophet'
                      ? '#E6B84C'
                      : node.tier === 'madar'
                        ? '#0F766E'
                        : node.tier === 'book'
                          ? '#1E293B'
                          : '#111B33';
                  const stroke =
                    node.tier === 'prophet' || node.tier === 'madar' || isGlow
                      ? '#F5D076'
                      : node.tier === 'companion'
                        ? '#E6B84C'
                        : node.tier === 'book'
                          ? '#38BDF8'
                          : '#10B981';
                  const textFill = node.tier === 'prophet' ? '#14110B' : '#F8FAFC';

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      opacity={dimmed ? 0.22 : 1}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredDagNode(node.id)}
                      onMouseLeave={() => setHoveredDagNode(null)}
                      onClick={() => {
                        if (node.narratorId && byId.has(node.narratorId)) {
                          onSelectNarrator(byId.get(node.narratorId)!);
                        }
                      }}
                    >
                      <rect
                        x={-72}
                        y={-22}
                        width={144}
                        height={44}
                        rx={12}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={isGlow || node.tier === 'madar' ? 2.4 : 1.4}
                      />
                      <text
                        y={-3}
                        textAnchor="middle"
                        fill={textFill}
                        fontSize="12"
                        fontWeight="700"
                        fontFamily="IBM Plex Sans Arabic, sans-serif"
                      >
                        {node.label}
                      </text>
                      <text
                        y={13}
                        textAnchor="middle"
                        fill={node.tier === 'prophet' ? '#3f2e0a' : '#CBD5E1'}
                        fontSize="9.5"
                      >
                        {node.sub}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Scholarly Notes (Neutral, cited) */}
            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {activeShowcase.scholarlyNotes.map((note, idx) => (
                <div key={idx} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--accent-gold)]">{note.scholar[lang]}</span>
                    <span className="text-[var(--text-muted)]">{note.book[lang]}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">{note.text[lang]}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Side-by-Side Narration Diff Comparator */}
          {activeShowcase.narrations.length >= 2 && diffResult && leftNar && rightNar && (
            <div className="surface-card rounded-3xl p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Columns2 className="h-5 w-5 text-[var(--accent-gold)]" />
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {lang === 'ar'
                      ? 'قارن روايتين جنبًا إلى جنب (تمييز آلي للفروق اللفظية)'
                      : lang === 'fr'
                        ? 'Comparateur mot-à-mot des variantes (Diff)'
                        : 'Side-by-Side Word-Level Narration Comparator'}
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-md bg-amber-300/40 px-2 py-0.5 text-[var(--text-primary)]">
                    {lang === 'ar' ? 'في الرواية الأولى فقط' : lang === 'fr' ? 'Version A uniquement' : 'Only in A'}
                  </span>
                  <span className="rounded-md bg-sky-300/40 px-2 py-0.5 text-[var(--text-primary)]">
                    {lang === 'ar' ? 'في الرواية الثانية فقط' : lang === 'fr' ? 'Version B uniquement' : 'Only in B'}
                  </span>
                  <span className="rounded-md bg-rose-300/40 px-2 py-0.5 text-[var(--text-primary)]">
                    {lang === 'ar' ? 'موضعه مختلف' : lang === 'fr' ? 'Ordre différent' : 'Different order'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Left narration */}
                <div className="space-y-2">
                  <select
                    value={compareLeftIdx}
                    onChange={(e) => setCompareLeftIdx(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {activeShowcase.narrations.map((nar, i) => (
                      <option key={i} value={i}>
                        {nar.book.toUpperCase()} #{nar.number} {nar.section ? `— ${nar.section}` : ''}
                      </option>
                    ))}
                  </select>
                  <div className="parchment-card rounded-2xl p-5" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                    <div className={lang === 'ar' ? 'font-arabic-classical text-lg leading-loose' : 'text-sm leading-relaxed'}>
                      {diffResult.left.map((tok, i) => (
                        <span
                          key={i}
                          className={`me-1 inline-block rounded px-0.5 ${
                            tok.status === 'only-left'
                              ? 'bg-amber-300/65 font-semibold'
                              : tok.status === 'moved'
                                ? 'bg-rose-300/55 underline decoration-rose-500'
                                : ''
                          }`}
                        >
                          {tok.word}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right narration */}
                <div className="space-y-2">
                  <select
                    value={compareRightIdx}
                    onChange={(e) => setCompareRightIdx(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {activeShowcase.narrations.map((nar, i) => (
                      <option key={i} value={i}>
                        {nar.book.toUpperCase()} #{nar.number} {nar.section ? `— ${nar.section}` : ''}
                      </option>
                    ))}
                  </select>
                  <div className="parchment-card rounded-2xl p-5" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                    <div className={lang === 'ar' ? 'font-arabic-classical text-lg leading-loose' : 'text-sm leading-relaxed'}>
                      {diffResult.right.map((tok, i) => (
                        <span
                          key={i}
                          className={`me-1 inline-block rounded px-0.5 ${
                            tok.status === 'only-right'
                              ? 'bg-sky-300/65 font-semibold'
                              : tok.status === 'moved'
                                ? 'bg-rose-300/55 underline decoration-rose-500'
                                : ''
                          }`}
                        >
                          {tok.word}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-TAB B: LIVE SIX BOOKS & MUWATTA EXPLORER ================= */}
      {subTab === 'sixbooks' && (
        <div className="space-y-4">
          {/* Book Selector Pills */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {liveBooks.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedBookId(b.id)}
                className={`rounded-2xl border p-3 text-start transition ${
                  selectedBookId === b.id
                    ? 'border-[var(--accent-gold)] bg-[var(--bg-elevated)] shadow-md'
                    : 'surface-card hover:border-[var(--border-gold)]'
                }`}
              >
                <div className="truncate text-xs font-bold text-[var(--accent-gold)]">{b[lang]}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  ~{b.approxCount.toLocaleString()} {lang === 'ar' ? 'حديث' : 'hadiths'}
                </div>
              </button>
            ))}
          </div>

          {/* Search bar inside book */}
          <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={bookSearch}
                onChange={(e) => {
                  setBookSearch(e.target.value);
                  setPage(0);
                }}
                placeholder={
                  lang === 'ar'
                    ? 'ابحث برقم الحديث (مثل 1 أو 736) أو بكلمات من النص بالعربية أو الفرنسية أو الإنجليزية...'
                    : lang === 'fr'
                      ? 'Rechercher par numéro (ex. 1, 736) ou mot-clé en arabe, français ou anglais...'
                      : 'Search by Hadith number (e.g. 1, 736) or keyword in Arabic, French, or English...'
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pe-4 ps-10 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              {loadingBook
                ? '...'
                : `${filteredLiveHadiths.length.toLocaleString()} ${lang === 'ar' ? 'نتيجة' : lang === 'fr' ? 'résultats' : 'results'}`}
            </div>
          </div>

          {selectedBookId === 'tirmidhi' && lang === 'fr' && (
            <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
              Note : L’édition ouverte francophone de Jami at-Tirmidhi n’est pas encore disponible dans le dépôt open-source `hadith-api` ; l’affichage combine donc le texte arabe complet et la traduction anglaise.
            </div>
          )}

          {loadingBook ? (
            <div className="surface-card flex flex-col items-center justify-center rounded-3xl py-16">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-gold)]" />
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                {lang === 'ar'
                  ? 'جاري تحميل الكتاب كاملًا من قاعدة البيانات المفتوحة...'
                  : lang === 'fr'
                    ? 'Chargement du recueil complet depuis le CDN open-source...'
                    : 'Loading full collection from open-source CDN...'}
              </p>
            </div>
          ) : bookError ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-center text-sm text-rose-300">
              {bookError}
            </div>
          ) : (
            <div className="space-y-4">
              {pagedHadiths.map((h) => {
                const parsed = splitSanadAndMatn(h.text);
                const frText = fraMap.get(h.hadithnumber) ?? '';
                const enText = engMap.get(h.hadithnumber) ?? '';
                const isExpanded = expandedIsnadNum === h.hadithnumber;
                const matchedLinks = isExpanded ? matchExtractedChain(parsed.extractedNames, narratorLookup) : [];
                const bookTitle = liveBooks.find((b) => b.id === selectedBookId)?.[lang] ?? selectedBookId;

                return (
                  <article key={h.hadithnumber} className="parchment-card rounded-2xl p-5 sm:p-6">
                    {/* Header */}
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--parchment-border)] pb-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#1b2438] px-3 py-1 font-bold text-[#f5d076]">
                          {bookTitle} #{h.hadithnumber}
                        </span>
                        {(selectedBookId === 'bukhari' || selectedBookId === 'muslim') && (
                          <span className="rounded-full bg-emerald-700/15 px-2.5 py-0.5 font-semibold text-emerald-900">
                            {lang === 'ar' ? 'في الصحيح' : 'Sahih'}
                          </span>
                        )}
                        {h.grades?.slice(0, 2).map((gr, idx) => (
                          <span
                            key={idx}
                            className="rounded-full bg-amber-700/15 px-2.5 py-0.5 font-semibold text-amber-950"
                          >
                            {gr.name}: {gr.grade}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setExpandedIsnadNum(isExpanded ? null : h.hadithnumber)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#7c5922] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#5e4216]"
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          <span>
                            {lang === 'ar' ? 'شاهد السند الآلي' : lang === 'fr' ? 'Analyser l’Isnad' : 'Inspect Isnad'}
                          </span>
                        </button>
                        <button
                          onClick={() =>
                            copyCitation(
                              `${selectedBookId}-${h.hadithnumber}`,
                              `${h.text}\n\n${lang === 'fr' && frText ? frText : enText}\n— ${bookTitle} #${h.hadithnumber} (Sanad Atlas — unverified automated tool)`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#c7b38a] px-2.5 py-1.5 text-xs font-semibold text-[#3f311b] hover:bg-[#efe6d0]"
                        >
                          {copiedId === `${selectedBookId}-${h.hadithnumber}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{lang === 'ar' ? 'نسخ' : lang === 'fr' ? 'Copier' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Arabic Text with Sanad vs Matn visual split */}
                    <div className="font-arabic-classical text-xl leading-[2.15]" dir="rtl">
                      {parsed.sanad && (
                        <span className="text-[var(--parchment-sanad)]">{parsed.sanad} </span>
                      )}
                      <span className="font-bold text-[var(--parchment-ink)]">{parsed.matn}</span>
                    </div>

                    {/* French / English Translations */}
                    {(frText || enText) && (
                      <div className="mt-4 space-y-2 border-t border-[var(--parchment-border)] pt-3 text-sm leading-relaxed text-[#2c2519]">
                        {lang !== 'en' && frText && (
                          <p>
                            <span className="me-1.5 rounded bg-[#e8dcc1] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#5c4824]">
                              FR
                            </span>
                            {frText}
                          </p>
                        )}
                        {(lang === 'en' || !frText || mode === 'advanced') && enText && (
                          <p className="text-[#4a3f2f]">
                            <span className="me-1.5 rounded bg-[#e8dcc1] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#5c4824]">
                              EN
                            </span>
                            {enText}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Auto-parsed Isnad Chain Drawer */}
                    {isExpanded && (
                      <div className="mt-4 rounded-2xl border border-[#d6c298] bg-[#f3ead6] p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#5c4116]">
                            {lang === 'ar'
                              ? 'خريطة السند المستخرجة آليًا (اضغط على أي راوٍ معروف لفتح سيرته):'
                              : lang === 'fr'
                                ? 'Chaîne extraite automatiquement (cliquez un rapporteur reconnu pour sa fiche) :'
                                : 'Auto-parsed Isnad chain (click any matched narrator for biography):'}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-950">
                            <AlertTriangle className="h-3 w-3" />
                            {UI.autoParsedBadge[lang]}
                          </span>
                        </div>

                        {matchedLinks.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-2" dir="rtl">
                            {matchedLinks.map((link, idx) => (
                              <React.Fragment key={idx}>
                                <button
                                  type="button"
                                  disabled={!link.narrator}
                                  onClick={() => link.narrator && onSelectNarrator(link.narrator)}
                                  className={`rounded-xl border px-3 py-2 text-start text-xs transition ${
                                    link.narrator
                                      ? 'border-[#b99b63] bg-white hover:border-[#7c5922] hover:shadow-md'
                                      : 'border-dashed border-[#c7b38a] bg-white/50 opacity-80'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 font-bold text-[#1a1712]">
                                    <span
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{
                                        backgroundColor: link.narrator
                                          ? GRADE_META[link.narrator.g].color
                                          : '#94A3B8',
                                      }}
                                    />
                                    <span>{link.narrator ? link.narrator.n : link.rawName}</span>
                                  </div>
                                  <div className="mt-0.5 text-[10px] text-[#5e5038]">
                                    {link.narrator
                                      ? `${GRADE_META[link.narrator.g].label[lang]}${
                                          link.narrator.dy ? ` · ت ${link.narrator.dy} هـ` : ''
                                        }`
                                      : lang === 'ar'
                                        ? 'غير محسوم آليًا'
                                        : lang === 'fr'
                                          ? 'Non résolu automatiquement'
                                          : 'Unresolved automatically'}
                                  </div>
                                </button>
                                {idx < matchedLinks.length - 1 && (
                                  <span className="font-bold text-[#8c6b32]">←</span>
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#6b5835]">
                            {lang === 'ar'
                              ? 'لم يتمكن المحلل الآلي من فصل سند صريح في هذا الموضع (قد يكون بلاغًا أو تعليقًا أو صيغة مختصرة).'
                              : lang === 'fr'
                                ? 'L’analyseur automatique n’a pas détecté de chaîne complète explicite sur cette entrée.'
                                : 'The automated parser could not isolate a full chain on this entry.'}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {/* Pagination */}
              {filteredLiveHadiths.length > pageSize && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                    {lang === 'ar' ? 'السابق' : lang === 'fr' ? 'Précédent' : 'Prev'}
                  </button>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {page + 1} / {Math.ceil(filteredLiveHadiths.length / pageSize)}
                  </span>
                  <button
                    disabled={(page + 1) * pageSize >= filteredLiveHadiths.length}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
                  >
                    {lang === 'ar' ? 'التالي' : lang === 'fr' ? 'Suivant' : 'Next'}
                    <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-TAB C: 40 NAWAWI (TRILINGUAL) ================= */}
      {subTab === 'nawawi' && (
        <div className="space-y-4">
          <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-[var(--accent-gold)]">
                {lang === 'ar'
                  ? 'الأربعون النووية كاملة (عربي / فرنسي / إنجليزي)'
                  : lang === 'fr'
                    ? 'Les 40 Hadiths de l’Imam An-Nawawi (AR / FR / EN)'
                    : 'Complete 40 Hadith of Imam an-Nawawi (AR / FR / EN)'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {lang === 'ar'
                  ? 'متوفرة محليًا بالكامل للتعلم اليومي والمراجعة والنسخ بالمصدر.'
                  : lang === 'fr'
                    ? 'Disponibles instantanément hors-ligne en 3 langues pour l’apprentissage quotidien.'
                    : 'Available instantly offline in all 3 languages for daily study and sharing.'}
              </p>
            </div>
            <input
              type="text"
              value={nawawiSearch}
              onChange={(e) => setNawawiSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث في الأربعين النووية...' : 'Filtrer / Search...'}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none sm:w-64"
            />
          </div>

          <div className="grid grid-cols-1 gap-4">
            {filteredNawawi.map((h) => (
              <article key={h.number} className="parchment-card rounded-2xl p-5">
                <div className="mb-3 flex items-center justify-between border-b border-[var(--parchment-border)] pb-2">
                  <span className="rounded-full bg-[#1b2438] px-3 py-1 text-xs font-bold text-[#f5d076]">
                    {lang === 'ar' ? `الحديث ${h.number}` : lang === 'fr' ? `Hadith #${h.number}` : `Hadith #${h.number}`}
                  </span>
                  <button
                    onClick={() =>
                      copyCitation(
                        `nawawi-${h.number}`,
                        `${h.ar}\n\n${lang === 'fr' ? h.fr : h.en}\n— 40 Nawawi #${h.number}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#c7b38a] px-2.5 py-1 text-xs font-semibold text-[#3f311b] hover:bg-[#efe6d0]"
                  >
                    {copiedId === `nawawi-${h.number}` ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {lang === 'ar' ? 'نسخ' : lang === 'fr' ? 'Copier' : 'Copy'}
                  </button>
                </div>
                <p className="font-arabic-classical text-xl leading-[2.1]" dir="rtl">
                  {h.ar}
                </p>
                <div className="mt-4 space-y-2 border-t border-[var(--parchment-border)] pt-3 text-sm leading-relaxed text-[#2c2519]">
                  {h.fr && (
                    <p>
                      <span className="me-1.5 rounded bg-[#e8dcc1] px-1.5 py-0.5 text-[10px] font-bold text-[#5c4824]">
                        FR
                      </span>
                      {h.fr}
                    </p>
                  )}
                  {h.en && (
                    <p className="text-[#4a3f2f]">
                      <span className="me-1.5 rounded bg-[#e8dcc1] px-1.5 py-0.5 text-[10px] font-bold text-[#5c4824]">
                        EN
                      </span>
                      {h.en}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
