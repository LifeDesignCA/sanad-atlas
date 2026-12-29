import React from 'react';
import { AlertTriangle, Database, ExternalLink, GitPullRequest, ShieldAlert, Clock } from 'lucide-react';
import type { DatasetStats, Lang, Narrator } from '../types';
import { GITHUB_REPO_URL } from '../i18n';

interface Props {
  lang: Lang;
  stats: DatasetStats | null;
  byId: Map<number, Narrator>;
  onSelectNarrator: (n: Narrator) => void;
}

export const SourcesView: React.FC<Props> = ({ lang, stats, byId, onSelectNarrator }) => {
  return (
    <div className="space-y-6 pb-12">
      {/* Unverified Prominent Notice */}
      <section className="rounded-3xl border-2 border-[var(--warn-border)] bg-[var(--warn-bg)] p-6 text-[var(--warn-text)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <ShieldAlert className="h-8 w-8 shrink-0" />
          <div className="space-y-2 text-sm leading-relaxed">
            <h1 className="text-lg font-extrabold sm:text-xl">
              {lang === 'ar'
                ? 'إخلاء مسؤولية علمية: مشروع تجريبي غير مُراجع من متخصصين'
                : lang === 'fr'
                  ? 'Avertissement scientifique : Projet expérimental NON vérifié par des savants'
                  : 'Scientific Disclaimer: Experimental Project — NOT Verified by Scholars'}
            </h1>
            <p>
              {lang === 'ar'
                ? 'أُنشئ «أطلس السند» كمبادرة مفتوحة المصدر لتقريب علوم الحديث وتصوير شبكات الأسانيد وتسهيل التثبت قبل النشر. جميع العمليات الآلية (فصل السند عن المتن، تصنيف الدرجات لونيًا، ربط الأسماء والكنى، وفحص التواريخ) قد تحتوي على أخطاء أو نقص. لا يجوز الاعتماد على هذا الموقع وحده في الفتوى أو التصحيح والتضعيف أو نقل الأحاديث دون الرجوع إلى كتب السنة المعتمدة وأهل العلم المتخصصين.'
                : lang === 'fr'
                  ? 'Sanad Atlas est une initiative open-source destinée à vulgariser la science du Hadith et à aider la Oumma à explorer les chaînes de transmission. Toutes les étapes automatisées (extraction d’Isnad, classification par couleur, résolution de kunyas, géolocalisation et détection chronologique) peuvent contenir des erreurs ou omissions. Ne vous fiez JAMAIS uniquement à cet outil pour un avis religieux ou pour authentifier un hadith : consultez toujours les recueils primaires et les savants qualifiés.'
                  : 'Sanad Atlas is an open-source educational initiative built to visualize Hadith transmission networks and help Muslims check viral narrations. All automated steps (Sanad parsing, visual color-tiering, kunya resolution, city geocoding, and chronology alerts) may contain errors or omissions. NEVER rely solely on this tool for religious rulings or authentication—always consult primary books and qualified Hadith scholars.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <a
                href={`${GITHUB_REPO_URL}/issues/new`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#18140e] px-4 py-2 text-xs font-bold text-[#fde68a] hover:brightness-110"
              >
                <GitPullRequest className="h-4 w-4" />
                <span>
                  {lang === 'ar'
                    ? 'أبلغ عن خطأ أو اقترح تصحيحًا موثّقًا على GitHub'
                    : lang === 'fr'
                      ? 'Signaler une erreur / Proposer une correction sur GitHub'
                      : 'Report an Error / Submit a Cited Correction on GitHub'}
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Open-Source Data Sources */}
      <section className="surface-card rounded-3xl p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--accent-gold)]">
          <Database className="h-5 w-5" />
          <span>
            {lang === 'ar'
              ? 'المصادر المفتوحة وخط معالجة البيانات (Reproducible Pipeline)'
              : lang === 'fr'
                ? 'Sources de données ouvertes & pipeline reproductible'
                : 'Open-Source Datasets & Reproducible Pipeline'}
          </span>
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs leading-relaxed">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">1. AR-Sanad / Itqan Classical Rijal Corpus</h3>
            <p className="mt-1.5 text-[var(--text-secondary)]">
              {lang === 'ar'
                ? 'قاعدة بيانات مفتوحة تضم ١٨٬٢٩٨ راويًا و١٢٦٬٧٩٩ رابطًا بين الشيوخ والتلاميذ مع رتب ابن حجر والذهبي والطبقات وتواريخ الوفاة ومدن الإقامة والرحلة (عولج منها ١٠٬٠٧٧ راويًا أساسيًا عبر سكريبت scripts/build_dataset.py).'
                : lang === 'fr'
                  ? 'Corpus open-source de 18 298 rapporteurs et 126 799 relations maîtres-élèves incluant les avis d’Ibn Hajar (Taqrib), Al-Dhahabi (Al-Kashif), les Tabaqat, les dates de décès et les cités de voyage (10 077 rapporteurs clés traités via scripts/build_dataset.py).'
                  : 'Open-source corpus of 18,298 narrators and 126,799 teacher-student edges including Ibn Hajar (Taqrib), Al-Dhahabi (Al-Kashif), Tabaqat, death years, and historical cities (10,077 core narrators built reproducibly via scripts/build_dataset.py).'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs leading-relaxed">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">2. fawazahmed0/hadith-api (Unlicense CDN)</h3>
            <p className="mt-1.5 text-[var(--text-secondary)]">
              {lang === 'ar'
                ? 'النصوص الكاملة للكتب الستة (البخاري، مسلم، أبو داود، الترمذي، النسائي، ابن ماجه) وموطأ مالك والأربعين النووية بالعربية والفرنسية والإنجليزية مع أحكام المحققين.'
                : lang === 'fr'
                  ? 'Textes complets des 6 Grands Livres (Bukhari, Muslim, Abu Dawud, Tirmidhi, Nasa’i, Ibn Majah), du Muwatta de l’Imam Malik et des 40 Hadiths d’An-Nawawi en arabe, français et anglais, avec les gradings de savants.'
                  : 'Complete editions of the Six Books, Muwatta Malik, and 40 Hadith of an-Nawawi in Arabic, French, and English with multi-scholar gradings.'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs leading-relaxed">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">3. Classical Verification & Mustalah References</h3>
            <p className="mt-1.5 text-[var(--text-secondary)]">
              {lang === 'ar'
                ? 'المصطلحات وأقوال النقاد في الأحاديث المنتشرة مستندة إلى: نزهة النظر وتقريب التهذيب لابن حجر، مقدمة ابن الصلاح، الموضوعات لابن الجوزي والصغاني، الفوائد المجموعة للشوكاني، المقاصد الحسنة للسخاوي، كشف الخفاء للعجلوني.'
                : lang === 'fr'
                  ? 'Glossaire et fiches de vérification appuyés sur les références classiques : Nuzhat al-Nazar & Taqrib (Ibn Hajar), Muqaddimat Ibn al-Salah, Al-Mawdu’at (Ibn al-Jawzi & Al-Saghani), Al-Fawa’id al-Majmu’ah (Al-Shawkani), Al-Maqasid al-Hasanah (Al-Sakhawi), Kashf al-Khafa (Al-Ajluni).'
                  : 'Terminology and viral-hadith verdicts anchored to classical manuals: Nuzhat al-Nazar & Taqrib (Ibn Hajar), Muqaddimat Ibn al-Salah, Al-Mawdu’at (Ibn al-Jawzi & Al-Saghani), Al-Fawa’id al-Majmu’ah (Al-Shawkani), Al-Maqasid al-Hasanah (Al-Sakhawi), and Kashf al-Khafa (Al-Ajluni).'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs leading-relaxed">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">4. Known Limitations (Transparence totale)</h3>
            <ul className="mt-1.5 list-disc space-y-1 ps-4 text-[var(--text-secondary)]">
              <li>
                {lang === 'ar'
                  ? 'فصل السند عن المتن في تصفح الكتب الستة يتم بتحليل نصي آلي (Heuristic) قد يخطئ في الصيغ غير القياسية.'
                  : lang === 'fr'
                    ? 'L’extraction d’Isnad dans l’explorateur des 6 Livres est heuristique et peut manquer des formulations atypiques.'
                    : 'Live Sanad extraction in the Six Books explorer is heuristic and may miss non-standard phrasings.'}
              </li>
              <li>
                {lang === 'ar'
                  ? 'جامع الترمذي لا تتوفر له حاليًا ترجمة فرنسية مفتوحة في hadith-api (يُعرض بالعربية والإنجليزية).'
                  : lang === 'fr'
                    ? 'Jami at-Tirmidhi n’a pas encore de traduction française open-source dans hadith-api (affiché en AR + EN).'
                    : 'Jami at-Tirmidhi currently lacks an open French edition in hadith-api (shown in AR + EN).'}
              </li>
              <li>
                {lang === 'ar'
                  ? 'الموسوعة لا تزال قابلة للتوسعة بمسند أحمد ومصنف عبد الرزاق بمشاركة المجتمع على GitHub.'
                  : lang === 'fr'
                    ? 'L’architecture est prête à accueillir Musnad Ahmad et les autres grands recueils avec l’aide de la communauté.'
                    : 'Architecture is ready to expand to Musnad Ahmad and earlier musannafs via community PRs.'}
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Automated Chronological Sanity Audit */}
      {stats && stats.chronologicalSample.length > 0 && (
        <section className="surface-card rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--accent-gold)]">
                <Clock className="h-5 w-5" />
                <span>
                  {lang === 'ar'
                    ? `فحص التواريخ الآلي (${stats.chronologicalFlagsCount.toLocaleString()} تنبيه مكتشف)`
                    : lang === 'fr'
                      ? `Audit chronologique automatique (${stats.chronologicalFlagsCount.toLocaleString()} anomalies détectées)`
                      : `Automated Chronology Audit (${stats.chronologicalFlagsCount.toLocaleString()} flags detected)`}
                </span>
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {lang === 'ar'
                  ? 'عينة من الروابط التي يظهر فيها فارق غير معتاد بين وفاة الشيخ ووفاة التلميذ (قد تدل على إرسال أو خطأ في قاعدة البيانات الأصلية وتحتاج مراجعة بشرية).'
                  : lang === 'fr'
                    ? 'Échantillon de liens où l’écart entre la mort du maître et celle de l’élève est anormal (< -10 ans ou > 130 ans) — utile aux chercheurs pour vérifier d’éventuels Irsal ou erreurs de données.'
                    : 'Sample edges where teacher-student death-year gaps are unusual (< -10 yrs or > 130 yrs) — helpful for researchers auditing potential Mursal links or upstream data errors.'}
              </p>
            </div>
            <AlertTriangle className="h-5 w-5 text-amber-400" />
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 text-start">{lang === 'ar' ? 'الشيخ' : lang === 'fr' ? 'Maître' : 'Teacher'}</th>
                  <th className="py-2 text-start">{lang === 'ar' ? 'وفاة الشيخ' : lang === 'fr' ? 'Décès maître' : 'Teacher Death'}</th>
                  <th className="py-2 text-start">{lang === 'ar' ? 'التلميذ' : lang === 'fr' ? 'Élève' : 'Student'}</th>
                  <th className="py-2 text-start">{lang === 'ar' ? 'وفاة التلميذ' : lang === 'fr' ? 'Décès élève' : 'Student Death'}</th>
                  <th className="py-2 text-start">{lang === 'ar' ? 'الفارق' : lang === 'fr' ? 'Écart' : 'Gap'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {stats.chronologicalSample.slice(0, 12).map((row, idx) => {
                  const t = byId.get(row.teacherId);
                  const s = byId.get(row.studentId);
                  return (
                    <tr key={idx} className="hover:bg-[var(--bg-subtle)]">
                      <td className="py-2">
                        <button
                          onClick={() => t && onSelectNarrator(t)}
                          className="font-semibold text-[var(--accent-gold)] hover:underline"
                          dir="rtl"
                        >
                          {t?.n ?? `#${row.teacherId}`}
                        </button>
                      </td>
                      <td className="py-2 text-[var(--text-secondary)]">{row.teacherDeath} AH</td>
                      <td className="py-2">
                        <button
                          onClick={() => s && onSelectNarrator(s)}
                          className="font-semibold text-[var(--text-primary)] hover:underline"
                          dir="rtl"
                        >
                          {s?.n ?? `#${row.studentId}`}
                        </button>
                      </td>
                      <td className="py-2 text-[var(--text-secondary)]">{row.studentDeath} AH</td>
                      <td className="py-2 font-mono font-bold text-amber-400">{row.gap} yrs</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
