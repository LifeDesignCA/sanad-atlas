import React, { useMemo, useState } from 'react';
import { Compass, MapPin, Calendar, ArrowRight } from 'lucide-react';
import type { CityInfo, Lang, Narrator } from '../types';
import { GRADE_META } from '../i18n';

interface Props {
  lang: Lang;
  cities: CityInfo[];
  narrators: Narrator[];
  byId: Map<number, Narrator>;
  onSelectNarrator: (n: Narrator) => void;
}

// Map bounding box covering Al-Andalus (-8 lng) to Transoxiana (72 lng), Yemen (12 lat) to Bukhara (43 lat)
const MIN_LNG = -8;
const MAX_LNG = 72;
const MIN_LAT = 12;
const MAX_LAT = 43;

function project(lat: number, lng: number) {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 960 + 20;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * 460 + 20;
  return { x, y };
}

export const RihlaMapView: React.FC<Props> = ({ lang, cities, narrators, byId, onSelectNarrator }) => {
  const [maxCentury, setMaxCentury] = useState<number>(4); // 1st..4th century AH
  const [selectedCity, setSelectedCity] = useState<CityInfo | null>(cities[0] ?? null);

  const maxDeathYear = maxCentury === 1 ? 100 : maxCentury === 2 ? 200 : maxCentury === 3 ? 300 : 500;

  const citiesByKey = useMemo(() => new Map(cities.map((c) => [c.key, c])), [cities]);

  // Compute filtered city counts and real inter-city teacher -> student travel arcs!
  const { cityCounts, topArcs } = useMemo(() => {
    const counts = new Map<string, number>();
    const arcMap = new Map<string, { from: string; to: string; weight: number }>();

    for (const n of narrators) {
      if (n.dy !== null && n.dy > maxDeathYear) continue;
      for (const ck of n.c) {
        counts.set(ck, (counts.get(ck) ?? 0) + 1);
      }
      if (n.c.length > 0) {
        const fromCity = n.c[0];
        for (let i = 0; i < Math.min(n.o.length, 15); i++) {
          const st = byId.get(n.o[i]);
          if (!st || (st.dy !== null && st.dy > maxDeathYear) || st.c.length === 0) continue;
          const toCity = st.c[0];
          if (fromCity === toCity) continue;
          const key = `${fromCity}=>${toCity}`;
          const cur = arcMap.get(key);
          if (cur) cur.weight++;
          else arcMap.set(key, { from: fromCity, to: toCity, weight: 1 });
        }
      }
    }

    const sortedArcs = [...arcMap.values()].sort((a, b) => b.weight - a.weight).slice(0, 42);
    return { cityCounts: counts, topArcs: sortedArcs };
  }, [narrators, byId, maxDeathYear]);

  const activeCity = selectedCity ?? cities[0] ?? null;

  const activeCityNarrators = useMemo(() => {
    if (!activeCity) return [];
    return narrators
      .filter((n) => n.c.includes(activeCity.key) && (n.dy === null || n.dy <= maxDeathYear))
      .sort((a, b) => b.o.length - a.o.length)
      .slice(0, 18);
  }, [activeCity, narrators, maxDeathYear]);

  return (
    <div className="space-y-5 pb-12">
      {/* Header & Century Slider */}
      <div className="surface-card flex flex-col justify-between gap-4 rounded-3xl p-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[var(--accent-gold)] sm:text-2xl">
            <Compass className="h-6 w-6" />
            <span>
              {lang === 'ar'
                ? 'خريطة الرحلة في طلب الحديث (القرن ١ – ٤ هـ)'
                : lang === 'fr'
                  ? 'Carte de la Rihla — Voyages des savants du Hadith (1er – 4e s. H)'
                  : 'Rihla Map — Geographic Transmission of Hadith (1st – 4th c. AH)'}
            </span>
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)] sm:text-sm">
            {lang === 'ar'
              ? 'الأقواس الذهبية تمثل انتقال الرواية الحقيقي بين شيوخ وتلاميذ من مدن مختلفة عبر العالم الإسلامي.'
              : lang === 'fr'
                ? 'Les arcs dorés représentent les flux réels de transmission entre maîtres et élèves à travers 41 cités historiques.'
                : 'Golden arcs map real teacher-to-student transmission flows across 41 historical Islamic scholarship centers.'}
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] px-4 py-3">
          <Calendar className="h-4 w-4 text-[var(--accent-gold)]" />
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {lang === 'ar' ? 'الحقبة الزمنية:' : lang === 'fr' ? 'Période historique :' : 'Historical Era:'}
            </div>
            <div className="mt-1 flex gap-1.5">
              {[
                { c: 1, label: { ar: 'القرن ١ هـ', fr: '1er s. H', en: '1st c. AH' } },
                { c: 2, label: { ar: 'حتى ٢ هـ', fr: '≤ 2e s. H', en: '≤ 2nd c. AH' } },
                { c: 3, label: { ar: 'حتى ٣ هـ', fr: '≤ 3e s. H', en: '≤ 3rd c. AH' } },
                { c: 4, label: { ar: 'الكل', fr: 'Tout', en: 'All Eras' } },
              ].map((item) => (
                <button
                  key={item.c}
                  onClick={() => setMaxCentury(item.c)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    maxCentury === item.c
                      ? 'bg-[var(--accent-gold)] text-[#14110b]'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label[lang]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Map + City Detail Drawer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Stylized Vector Map of the Classical Islamic World */}
        <div className="surface-card relative overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--canvas-bg)] p-3 lg:col-span-8">
          <svg viewBox="0 0 1000 500" className="h-[420px] w-full sm:h-[500px]">
            <defs>
              <radialGradient id="cityGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E6B84C" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#E6B84C" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#E6B84C" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            {/* Subtle Latitude/Longitude Astrolabe Grid */}
            {[100, 200, 300, 400].map((y) => (
              <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="var(--canvas-ring)" strokeWidth="1" strokeDasharray="4 6" />
            ))}
            {[150, 300, 450, 600, 750, 900].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="500" stroke="var(--canvas-ring)" strokeWidth="1" strokeDasharray="4 6" />
            ))}

            {/* Stylized landmass silhouettes (North Africa, Arabia, Levant, Anatolia, Persia, Central Asia) */}
            <path
              d="M 20,120 Q 110,90 190,110 L 265,120 Q 330,155 430,165 L 490,185 L 545,250 Q 615,340 650,435 L 590,465 Q 520,390 485,305 L 420,235 L 320,225 L 180,210 L 20,235 Z"
              fill="rgba(230, 184, 76, 0.045)"
              stroke="rgba(230, 184, 76, 0.14)"
              strokeWidth="1.2"
            />
            <path
              d="M 480,145 Q 560,70 670,90 L 790,115 Q 890,75 975,85 L 975,260 Q 860,295 760,285 L 675,255 Q 585,220 535,205 Z"
              fill="rgba(20, 184, 166, 0.045)"
              stroke="rgba(20, 184, 166, 0.14)"
              strokeWidth="1.2"
            />

            {/* Region labels */}
            <text x="115" y="155" fill="var(--text-muted)" fontSize="11" opacity="0.55">
              {lang === 'ar' ? 'المغرب والأندلس' : lang === 'fr' ? 'Maghreb & Al-Andalus' : 'Maghreb & Al-Andalus'}
            </text>
            <text x="530" y="365" fill="var(--text-muted)" fontSize="11" opacity="0.55">
              {lang === 'ar' ? 'الحجاز والجزيرة' : lang === 'fr' ? 'Hedjaz & Arabie' : 'Hijaz & Arabia'}
            </text>
            <text x="805" y="128" fill="var(--text-muted)" fontSize="11" opacity="0.55">
              {lang === 'ar' ? 'خراسان وما وراء النهر' : lang === 'fr' ? 'Khorasan & Transoxiane' : 'Khorasan & Transoxiana'}
            </text>

            {/* Curved Teacher -> Student Transmission Arcs */}
            {topArcs.map((arc, idx) => {
              const c1 = citiesByKey.get(arc.from);
              const c2 = citiesByKey.get(arc.to);
              if (!c1 || !c2) return null;
              const p1 = project(c1.lat, c1.lng);
              const p2 = project(c2.lat, c2.lng);
              const mx = (p1.x + p2.x) / 2;
              const my = (p1.y + p2.y) / 2 - Math.min(75, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.24);
              const isSelectedArc = activeCity && (arc.from === activeCity.key || arc.to === activeCity.key);
              return (
                <path
                  key={idx}
                  d={`M ${p1.x},${p1.y} Q ${mx},${my} ${p2.x},${p2.y}`}
                  fill="none"
                  stroke={isSelectedArc ? '#F5D076' : 'url(#arcGrad)'}
                  strokeWidth={isSelectedArc ? Math.min(3.5, 1.3 + Math.log1p(arc.weight) * 0.5) : 1.1}
                  opacity={isSelectedArc ? 0.92 : 0.34}
                />
              );
            })}

            {/* Interactive City Nodes */}
            {cities.map((city) => {
              const count = cityCounts.get(city.key) ?? 0;
              if (count === 0) return null;
              const { x, y } = project(city.lat, city.lng);
              const r = Math.max(4.5, Math.min(14, 3.5 + Math.log1p(count) * 1.45));
              const isSelected = activeCity?.key === city.key;
              // Curated non-overlapping flagship labels with custom offsets
              const labelOffsets: Record<string, [number, number]> = {
                'بغداد': [0, -r - 7],
                'البصرة': [26, r + 11],
                'الكوفة': [-24, r + 11],
                'دمشق': [-26, -r - 4],
                'مصر': [-10, r + 13],
                'المدينة': [-28, 3],
                'مكة': [-24, r + 10],
                'نيسابور': [0, -r - 7],
                'بخارى': [0, -r - 6],
                'أصبهان': [0, r + 12],
                'اليمن': [0, r + 12],
                'القيروان': [0, -r - 6],
                'قرطبة': [0, -r - 6],
              };
              const showLabel = isSelected || city.key in labelOffsets;
              const [dx, dy] = labelOffsets[city.key] ?? [0, -r - 6];
              return (
                <g
                  key={city.key}
                  onClick={() => setSelectedCity(city)}
                  className="cursor-pointer"
                >
                  {isSelected && <circle cx={x} cy={y} r={r * 2.4} fill="url(#cityGlow)" />}
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={isSelected ? '#F5D076' : '#E6B84C'}
                    stroke={isSelected ? '#FFFFFF' : '#080E1E'}
                    strokeWidth={isSelected ? 2.4 : 1.3}
                    opacity={isSelected ? 1 : 0.88}
                  />
                  {showLabel && (
                    <text
                      x={x + dx}
                      y={y + dy}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize={isSelected ? 12 : 10.5}
                      fontWeight={isSelected ? 700 : 600}
                    >
                      {city[lang]}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Bottom quick city chips */}
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
            {cities.slice(0, 14).map((c) => (
              <button
                key={c.key}
                onClick={() => setSelectedCity(c)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  activeCity?.key === c.key
                    ? 'bg-[var(--accent-gold)] font-bold text-[#14110b]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-gold)]'
                }`}
              >
                {c[lang]} ({cityCounts.get(c.key) ?? 0})
              </button>
            ))}
          </div>
        </div>

        {/* Selected City Inspector */}
        <div className="surface-card flex flex-col justify-between rounded-3xl p-5 lg:col-span-4">
          {activeCity ? (
            <div>
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[var(--accent-teal)]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{activeCity.region}</span>
                  </div>
                  <h2 className="mt-0.5 text-xl font-bold text-[var(--accent-gold)]">{activeCity[lang]}</h2>
                </div>
                <div className="rounded-xl bg-[var(--bg-elevated)] px-3 py-1.5 text-center">
                  <div className="text-lg font-extrabold text-[var(--text-primary)]">
                    {cityCounts.get(activeCity.key) ?? 0}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {lang === 'ar' ? 'راوٍ' : lang === 'fr' ? 'rapporteurs' : 'narrators'}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  {lang === 'ar'
                    ? 'أبرز رواة الحديث في هذه المدينة'
                    : lang === 'fr'
                      ? 'Grands rapporteurs liés à cette cité'
                      : 'Prominent Narrators of This Center'}
                </h3>
                <div className="max-h-[390px] space-y-2 overflow-y-auto pe-1">
                  {activeCityNarrators.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => onSelectNarrator(n)}
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-start transition hover:border-[var(--accent-gold)]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-arabic-classical text-base font-bold text-[var(--text-primary)]" dir="rtl">
                          {n.n}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                          <span style={{ color: GRADE_META[n.g].color }}>{GRADE_META[n.g].label[lang]}</span>
                          {n.dy && <span>· {n.dy} AH</span>}
                          <span>· {n.o.length} {lang === 'ar' ? 'تلميذ' : lang === 'fr' ? 'élèves' : 'students'}</span>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[var(--accent-gold)] rtl:rotate-180" />
                    </button>
                  ))}
                  {activeCityNarrators.length === 0 && (
                    <p className="text-xs text-[var(--text-muted)]">
                      {lang === 'ar'
                        ? 'لا يوجد رواة مسجلون في هذه الحقبة الزمنية المبكرة.'
                        : lang === 'fr'
                          ? 'Aucun rapporteur enregistré pour cette cité à cette période.'
                          : 'No narrators recorded for this city in this early century.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
