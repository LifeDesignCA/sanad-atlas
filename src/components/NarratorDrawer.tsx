import React from 'react';
import {
  X,
  MapPin,
  Calendar,
  AlertTriangle,
  Network,
  ExternalLink,
  Users,
  GraduationCap,
  BookOpen,
} from 'lucide-react';
import type { CityInfo, Lang, Narrator } from '../types';
import { GITHUB_REPO_URL, GRADE_META, TABAQA_LABELS } from '../i18n';

interface Props {
  narrator: Narrator | null;
  byId: Map<number, Narrator>;
  citiesByKey: Map<string, CityInfo>;
  lang: Lang;
  onClose: () => void;
  onSelectNarrator: (n: Narrator) => void;
  onOpenInNetwork: (id: number) => void;
}

export const NarratorDrawer: React.FC<Props> = ({
  narrator,
  byId,
  citiesByKey,
  lang,
  onClose,
  onSelectNarrator,
  onOpenInNetwork,
}) => {
  if (!narrator) return null;

  const gradeInfo = GRADE_META[narrator.g] ?? GRADE_META.unclassified;
  const teachers = narrator.f
    .map((id) => byId.get(id))
    .filter((x): x is Narrator => Boolean(x))
    .sort((a, b) => b.o.length - a.o.length);
  const students = narrator.o
    .map((id) => byId.get(id))
    .filter((x): x is Narrator => Boolean(x))
    .sort((a, b) => b.o.length - a.o.length);

  // Detect any chronological anomaly with direct teachers
  const chronoWarnings = teachers
    .filter((t) => t.dy !== null && narrator.dy !== null && (narrator.dy - t.dy < -10 || narrator.dy - t.dy > 130))
    .slice(0, 3);

  const issueUrl = `${GITHUB_REPO_URL}/issues/new?title=${encodeURIComponent(
    `[Rijal Correction] Narrator #${narrator.id}: ${narrator.n}`
  )}&body=${encodeURIComponent(
    `Narrator ID: ${narrator.id}\nName: ${narrator.n}\n\nPlease describe the error and provide a classical primary source citation (book, volume, page):`
  )}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs" onClick={onClose}>
      <aside
        className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto border-s border-[var(--border-gold)] bg-[var(--bg-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{ backgroundColor: gradeInfo.bg, color: gradeInfo.color }}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: gradeInfo.color }} />
                {gradeInfo.label[lang]}
              </span>
              {narrator.t > 0 && (
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs text-[var(--text-secondary)]">
                  {TABAQA_LABELS[narrator.t]?.[lang] ?? `Tabaqa ${narrator.t}`}
                </span>
              )}
              <span className="text-xs text-[var(--text-muted)]">#{narrator.id}</span>
            </div>
            <h2 className="font-arabic-classical text-2xl font-bold text-[var(--accent-gold)]" dir="rtl">
              {narrator.n}
            </h2>
            {narrator.fn && narrator.fn !== narrator.n && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]" dir="rtl">
                {narrator.fn}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Metadata chips */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
              <span>{lang === 'ar' ? 'الوفاة (هجري)' : lang === 'fr' ? 'Décès (Hégire)' : 'Death (Hijri)'}</span>
            </div>
            <div className="mt-1 font-semibold text-[var(--text-primary)]">
              {narrator.dy ? `${narrator.dy} ${lang === 'ar' ? 'هـ' : 'AH'}` : '—'}
            </div>
            {narrator.dr && (
              <div className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]" dir="rtl" title={narrator.dr}>
                {narrator.dr}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
              <span>{lang === 'ar' ? 'المدن والرحلة' : lang === 'fr' ? 'Villes (Rihla)' : 'Cities (Rihla)'}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {narrator.c.length > 0 ? (
                narrator.c.map((ck) => {
                  const ci = citiesByKey.get(ck);
                  return (
                    <span
                      key={ck}
                      className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                    >
                      {ci ? ci[lang] : ck}
                    </span>
                  );
                })
              ) : (
                <span className="text-[var(--text-muted)]">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Kunyas & Aliases */}
        {(narrator.k || narrator.al.length > 0) && (
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              {lang === 'ar'
                ? 'الكنية والأسماء التي يرد بها في الأسانيد:'
                : lang === 'fr'
                  ? 'Kunya & variantes connues dans les chaînes (désambiguïsation) :'
                  : 'Kunya & Known Isnad Aliases (Disambiguation):'}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5" dir="rtl">
              {narrator.k && (
                <span className="rounded-full border border-[var(--border-gold)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-gold)]">
                  {narrator.k}
                </span>
              )}
              {narrator.al.map((a, idx) => (
                <span
                  key={idx}
                  className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs text-[var(--text-primary)]"
                >
                  {a}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Classical Scholar Verdicts */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
            <span>
              {lang === 'ar'
                ? 'أقوال الأئمة (الجرح والتعديل)'
                : lang === 'fr'
                  ? 'Avis des maîtres (Al-Jarh wa at-Ta’dil)'
                  : 'Classical Verdicts (Jarh wa Ta’dil)'}
            </span>
          </div>
          {narrator.ih && (
            <div className="parchment-card rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-[#7c5922]">
                {lang === 'ar' ? 'الحافظ ابن حجر (تقريب التهذيب)' : 'Ibn Hajar al-Asqalani (Taqrib al-Tahdhib)'}
              </div>
              <p className="font-arabic-classical mt-1 text-base font-semibold" dir="rtl">
                {narrator.ih}
              </p>
            </div>
          )}
          {narrator.zh && (
            <div className="parchment-card rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-[#7c5922]">
                {lang === 'ar' ? 'الإمام الذهبي (الكاشف)' : 'Imam al-Dhahabi (Al-Kashif)'}
              </div>
              <p className="font-arabic-classical mt-1 text-base font-semibold" dir="rtl">
                {narrator.zh}
              </p>
            </div>
          )}
          {!narrator.ih && !narrator.zh && (
            <p className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
              {lang === 'ar'
                ? 'لا تتوفر خلاصة نصية في قاعدة البيانات المفتوحة الحالية لهذا الراوي.'
                : lang === 'fr'
                  ? 'Aucun résumé textuel d’Ibn Hajar ou d’Al-Dhahabi dans l’export open-source actuel pour ce rapporteur.'
                  : 'No Ibn Hajar or Al-Dhahabi text summary available in the current open-source dataset for this narrator.'}
            </p>
          )}
        </div>

        {/* Chronological warning if any */}
        {chronoWarnings.length > 0 && (
          <div className="mt-4 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-bg)] p-3 text-xs text-[var(--warn-text)]">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {lang === 'ar'
                  ? 'تنبيه فحص التواريخ الآلي'
                  : lang === 'fr'
                    ? 'Alerte chronologique automatique'
                    : 'Automated Chronology Alert'}
              </span>
            </div>
            <p className="mt-1 opacity-90">
              {lang === 'ar'
                ? 'فارق زمني غير معتاد مع أحد الشيوخ المسجلين في البيانات الآلية (قد يدل على إرسال أو خطأ في الربط الآلي):'
                : lang === 'fr'
                  ? 'Écart inhabituel détecté sur les dates de décès avec un maître lié (possible Irsal ou imprécision d’extraction automatique) :'
                  : 'Unusual death-year gap with a linked teacher (may indicate Mursal transmission or automated extraction mismatch):'}
            </p>
            <ul className="mt-1.5 space-y-1">
              {chronoWarnings.map((t) => (
                <li key={t.id} className="font-medium">
                  • {t.n} ({t.dy} AH → {narrator.dy} AH)
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Teachers & Students */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
                {lang === 'ar' ? 'شيوخه' : lang === 'fr' ? 'Ses maîtres' : 'Teachers'} ({teachers.length})
              </span>
            </div>
            <div className="max-h-48 space-y-1 overflow-y-auto pe-1">
              {teachers.slice(0, 30).map((t) => (
                <button
                  key={t.id}
                  onClick={() => onSelectNarrator(t)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent bg-[var(--bg-subtle)] px-2.5 py-1.5 text-start text-xs transition hover:border-[var(--border-gold)]"
                >
                  <span className="truncate font-medium text-[var(--text-primary)]" dir="rtl">
                    {t.n}
                  </span>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: GRADE_META[t.g].color }}
                  />
                </button>
              ))}
              {teachers.length === 0 && <div className="text-xs text-[var(--text-muted)]">—</div>}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                {lang === 'ar' ? 'تلاميذه' : lang === 'fr' ? 'Ses élèves' : 'Students'} ({students.length})
              </span>
            </div>
            <div className="max-h-48 space-y-1 overflow-y-auto pe-1">
              {students.slice(0, 30).map((s) => (
                <button
                  key={s.id}
                  onClick={() => onSelectNarrator(s)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent bg-[var(--bg-subtle)] px-2.5 py-1.5 text-start text-xs transition hover:border-[var(--border-gold)]"
                >
                  <span className="truncate font-medium text-[var(--text-primary)]" dir="rtl">
                    {s.n}
                  </span>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: GRADE_META[s.g].color }}
                  />
                </button>
              ))}
              {students.length === 0 && <div className="text-xs text-[var(--text-muted)]">—</div>}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
          <button
            onClick={() => {
              onOpenInNetwork(narrator.id);
              onClose();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-gold)] px-4 py-2.5 text-xs font-bold text-[#14110b] transition hover:brightness-110"
          >
            <Network className="h-4 w-4" />
            <span>
              {lang === 'ar'
                ? 'اعرض خريطته في الشبكة'
                : lang === 'fr'
                  ? 'Isoler dans le réseau'
                  : 'Isolate in Network'}
            </span>
          </button>
          <a
            href={issueUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-gold)] hover:text-[var(--text-primary)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'تصحيح' : lang === 'fr' ? 'Signaler' : 'Report'}</span>
          </a>
        </div>
      </aside>
    </div>
  );
};
