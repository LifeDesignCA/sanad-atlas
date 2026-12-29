import React, { useMemo, useState } from 'react';
import { Search, Users, MapPin, ChevronLeft, ChevronRight } from 'lucide-react';
import type { CityInfo, GradeTier, Lang, Narrator } from '../types';
import { GRADE_META, TABAQA_LABELS } from '../i18n';
import { normalizeArabic } from '../utils/hadithUtils';

interface Props {
  lang: Lang;
  narrators: Narrator[];
  cities: CityInfo[];
  initialQuery?: string;
  onSelectNarrator: (n: Narrator) => void;
}

export const RijalDirectoryView: React.FC<Props> = ({
  lang,
  narrators,
  cities,
  initialQuery = '',
  onSelectNarrator,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [grade, setGrade] = useState<GradeTier | 'all'>('all');
  const [tabaqa, setTabaqa] = useState<number>(0);
  const [city, setCity] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'students' | 'teachers' | 'death'>('students');
  const [page, setPage] = useState(0);

  const citiesByKey = useMemo(() => new Map(cities.map((c) => [c.key, c])), [cities]);

  const filtered = useMemo(() => {
    const normQ = normalizeArabic(query);
    const list = narrators.filter((n) => {
      if (grade !== 'all' && n.g !== grade) return false;
      if (tabaqa !== 0 && n.t !== tabaqa) return false;
      if (city !== 'all' && !n.c.includes(city)) return false;
      if (normQ) {
        const hitName = normalizeArabic(n.n).includes(normQ) || normalizeArabic(n.fn).includes(normQ);
        const hitKunya = n.k && normalizeArabic(n.k).includes(normQ);
        const hitAlias = n.al.some((a) => normalizeArabic(a).includes(normQ));
        if (!hitName && !hitKunya && !hitAlias) return false;
      }
      return true;
    });

    if (sortBy === 'students') list.sort((a, b) => b.o.length - a.o.length);
    else if (sortBy === 'teachers') list.sort((a, b) => b.f.length - a.f.length);
    else list.sort((a, b) => (a.dy ?? 9999) - (b.dy ?? 9999));

    return list;
  }, [narrators, query, grade, tabaqa, city, sortBy]);

  const pageSize = 24;
  const paged = filtered.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <div className="space-y-5 pb-12">
      {/* Header & Filters */}
      <div className="surface-card rounded-3xl border border-[var(--border-gold)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-[var(--accent-gold)] sm:text-2xl">
              <Users className="h-6 w-6" />
              <span>
                {lang === 'ar'
                  ? 'موسوعة علم الرجال والكنى'
                  : lang === 'fr'
                    ? 'Encyclopédie Ilm al-Rijal (10 077 rapporteurs)'
                    : 'Ilm al-Rijal Directory (10,077 Narrators)'}
              </span>
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {lang === 'ar'
                ? 'ابحث بالاسم أو الكنية (مثل: أبو حفص، أبو هريرة، الزهري) أو صفّ حسب الطبقة والمدينة والجرح والتعديل.'
                : lang === 'fr'
                  ? 'Recherchez par nom ou kunya (ex. أبو هريرة, أبو حفص, الزهري) et filtrez par degré de fiabilité, génération ou cité.'
                  : 'Search by Arabic name or kunya (e.g., أبو هريرة, الزهري) and filter by reliability grade, generation, or city.'}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--accent-gold)]">
            {filtered.length.toLocaleString()} {lang === 'ar' ? 'راوٍ' : lang === 'fr' ? 'résultats' : 'matches'}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder={
                lang === 'ar'
                  ? 'الاسم أو الكنية أو اللقب...'
                  : lang === 'fr'
                    ? 'Nom arabe ou Kunya (ex. الزهري, مالك)...'
                    : 'Arabic name or Kunya (e.g. الزهري, مالك)...'
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pe-3 ps-9 text-xs text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
            />
          </div>

          <select
            value={grade}
            onChange={(e) => {
              setGrade(e.target.value as GradeTier | 'all');
              setPage(0);
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="all">{lang === 'ar' ? 'كل الدرجات' : lang === 'fr' ? 'Tous les degrés' : 'All Grades'}</option>
            {(Object.keys(GRADE_META) as GradeTier[]).map((g) => (
              <option key={g} value={g}>
                {GRADE_META[g].label[lang]}
              </option>
            ))}
          </select>

          <select
            value={tabaqa}
            onChange={(e) => {
              setTabaqa(Number(e.target.value));
              setPage(0);
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value={0}>{lang === 'ar' ? 'كل الطبقات' : lang === 'fr' ? 'Toutes générations' : 'All Tabaqat'}</option>
            {Object.entries(TABAQA_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v[lang]}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(0);
              }}
              className="w-1/2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="all">{lang === 'ar' ? 'كل المدن' : lang === 'fr' ? 'Villes' : 'Cities'}</option>
              {cities.map((c) => (
                <option key={c.key} value={c.key}>
                  {c[lang]}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'students' | 'teachers' | 'death')}
              className="w-1/2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="students">{lang === 'ar' ? 'الأكثر تلاميذ' : lang === 'fr' ? '+ Élèves' : 'Most Students'}</option>
              <option value="teachers">{lang === 'ar' ? 'الأكثر شيوخًا' : lang === 'fr' ? '+ Maîtres' : 'Most Teachers'}</option>
              <option value="death">{lang === 'ar' ? 'الأقدم وفاة' : lang === 'fr' ? 'Chronologie' : 'Earliest Death'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {paged.map((n) => {
          const gm = GRADE_META[n.g];
          return (
            <button
              key={n.id}
              onClick={() => onSelectNarrator(n)}
              className="surface-card group flex flex-col justify-between rounded-2xl p-4 text-start transition hover:-translate-y-0.5 hover:border-[var(--border-gold)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{ backgroundColor: gm.bg, color: gm.color }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: gm.color }} />
                    {gm.label[lang]}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {n.dy ? `${n.dy} ${lang === 'ar' ? 'هـ' : 'AH'}` : '—'}
                  </span>
                </div>

                <h3
                  className="font-arabic-classical mt-2 truncate text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-gold)]"
                  dir="rtl"
                >
                  {n.n}
                </h3>

                {n.ih && (
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]" dir="rtl">
                    {n.ih}
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[11px] text-[var(--text-muted)]">
                <span className="flex items-center gap-1 truncate">
                  {n.c[0] && (
                    <>
                      <MapPin className="h-3 w-3 text-[var(--accent-teal)]" />
                      {citiesByKey.get(n.c[0])?.[lang] ?? n.c[0]}
                    </>
                  )}
                </span>
                <span>
                  {n.f.length} ↑ · {n.o.length} ↓
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Pagination */}
      {filtered.length > pageSize && (
        <div className="flex items-center justify-center gap-3">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            {lang === 'ar' ? 'السابق' : lang === 'fr' ? 'Précédent' : 'Prev'}
          </button>
          <span className="text-xs text-[var(--text-secondary)]">
            {page + 1} / {Math.ceil(filtered.length / pageSize)}
          </span>
          <button
            disabled={(page + 1) * pageSize >= filtered.length}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
          >
            {lang === 'ar' ? 'التالي' : lang === 'fr' ? 'Suivant' : 'Next'}
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>
        </div>
      )}
    </div>
  );
};
