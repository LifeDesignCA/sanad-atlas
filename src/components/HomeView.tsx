import React, { useState } from 'react';
import {
  Search,
  Network,
  BookOpen,
  ShieldCheck,
  Compass,
  Users,
  GraduationCap,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import type { DatasetStats, Lang, Narrator, TabId } from '../types';
import { GRADE_META, UI } from '../i18n';

interface Props {
  lang: Lang;
  stats: DatasetStats | null;
  byId: Map<number, Narrator>;
  onNavigate: (tab: TabId) => void;
  onQuickSearch: (query: string) => void;
  onSelectNarrator: (n: Narrator) => void;
}

const SAMPLE_CHAIN = [
  { id: null, label: 'النبي ﷺ', sub: { ar: 'مصدر الوحي', fr: 'Le Prophète ﷺ', en: 'The Prophet ﷺ' }, color: '#E6B84C', isProphet: true },
  { id: 342, label: 'عائشة أم المؤمنين', sub: { ar: 'صحابية · ت ٥٨ هـ', fr: 'Compagnon · m. 58 H', en: 'Companion · d. 58 AH' }, color: GRADE_META.companion.color },
  { id: 569, label: 'ابن شهاب الزهري', sub: { ar: 'ثقة حافظ · مدار الحديث · ت ١٢٤ هـ', fr: 'Thiqa Hafiz · Pivot · m. 124 H', en: 'Thiqa Hafiz · Madar · d. 124 AH' }, color: GRADE_META.thiqa.color },
  { id: 664, label: 'الإمام مالك بن أنس', sub: { ar: 'إمام دار الهجرة · ت ١٧٩ هـ', fr: 'Imam de Médine · m. 179 H', en: 'Imam of Medina · d. 179 AH' }, color: GRADE_META.thiqa.color },
  { id: 618, label: 'الإمام مسلم بن الحجاج', sub: { ar: 'صاحب الصحيح · ت ٢٦١ هـ', fr: 'Auteur du Sahih · m. 261 H', en: 'Author of Sahih · d. 261 AH' }, color: '#38BDF8' },
];

export const HomeView: React.FC<Props> = ({
  lang,
  stats,
  byId,
  onNavigate,
  onQuickSearch,
  onSelectNarrator,
}) => {
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onQuickSearch(query.trim());
  };

  const featureCards: {
    tab: TabId;
    icon: React.ReactNode;
    accent: string;
    title: Record<Lang, string>;
    desc: Record<Lang, string>;
  }[] = [
    {
      tab: 'sirah',
      icon: <Sparkles className="h-5 w-5" />,
      accent: '#F5D076',
      title: {
        ar: 'على خطى النبي ﷺ — مسار الوحي والقرآن',
        fr: 'Sur les Traces du Prophète ﷺ (Coran & Nuzul)',
        en: 'Footsteps of the Prophet ﷺ (Quran & Nuzul)',
      },
      desc: {
        ar: 'اتبع السيرة النبوية بالترتيب الزمني من غار حراء إلى حجة الوداع مع الآيات النازلة وأسباب النزول والأحاديث الصحيحة وترتيب ١١٤ سورة.',
        fr: 'Suivez les 23 années de révélation en ordre chronologique depuis Hira : versets révélés, Asbab al-Nuzul, Hadiths de Bukhari et les 114 sourates.',
        en: 'Walk chronologically through 23 years of Revelation from Cave Hira: verbatim Quran verses, Asbab al-Nuzul, Sahih al-Bukhari Hadiths & all 114 Surahs.',
      },
    },
    {
      tab: 'network',
      icon: <Network className="h-5 w-5" />,
      accent: '#E6B84C',
      title: { ar: 'شبكة الرواة التفاعلية', fr: 'Réseau Radial des Rapporteurs', en: 'Interactive Narrators Graph' },
      desc: {
        ar: 'استكشف أكثر من ١٠٬٠٠٠ راوٍ و١٠٧٬٠٠٠ رابط بين الشيوخ والتلاميذ عبر ١٢ طبقة زمنية مع باحث أقصر طريق بين أي راويين.',
        fr: 'Explorez 10 000+ rapporteurs et 107 000+ liens maîtres-élèves sur 12 générations (Tabaqat), avec recherche de chemin entre 2 savants.',
        en: 'Explore 10,000+ narrators and 107,000+ teacher-student links across 12 Tabaqat rings, plus a shortest-path finder between any 2 narrators.',
      },
    },
    {
      tab: 'books',
      icon: <BookOpen className="h-5 w-5" />,
      accent: '#10B981',
      title: { ar: 'الكتب الستة والموطأ والأربعون', fr: '6 Grands Livres, Muwatta & 40 Nawawi', en: 'Six Books, Muwatta & 40 Nawawi' },
      desc: {
        ar: 'تصفّح عشرات الآلاف من الأحاديث بالعربية والفرنسية والإنجليزية مع فصل السند عن المتن، وشجرة المدارات، ومقارنة الألفاظ.',
        fr: 'Parcourez 36 000+ hadiths en AR/FR/EN avec séparation Sanad/Matn, arbres multi-voies (Madar) et comparateur mot-à-mot.',
        en: 'Browse 36,000+ Hadiths in AR/FR/EN with Sanad/Matn highlighting, multi-path Madar trees, and word-level narration diffing.',
      },
    },
    {
      tab: 'verify',
      icon: <ShieldCheck className="h-5 w-5" />,
      accent: '#F59E0B',
      title: { ar: 'تحقق قبل أن تنشر (واتساب)', fr: 'Vérificateur Anti-Faux Hadiths', en: 'Anti-Fake Hadith Verifier' },
      desc: {
        ar: 'افحص الأحاديث المشهورة والضعيفة والموضوعة مع أقوال العلماء والبديل الصحيح، وشارك بطاقة موثّقة جاهزة لواتساب.',
        fr: 'Vérifiez les hadiths viraux (faibles ou inventés) avec sources classiques, alternative authentique et carte PNG prête pour WhatsApp.',
        en: 'Check viral weak or fabricated sayings with classical verdicts, authentic alternatives, and downloadable PNG share cards.',
      },
    },
    {
      tab: 'rihla',
      icon: <Compass className="h-5 w-5" />,
      accent: '#14B8A6',
      title: { ar: 'خريطة الرحلة في طلب الحديث', fr: 'Carte Géographique (Rihla)', en: 'Rihla Geographic Map' },
      desc: {
        ar: 'شاهد كيف انتقل الحديث جغرافيًا عبر ٤١ مدينة تاريخية من المدينة ومكة إلى الكوفة ودمشق وبغداد ومصر وبخارى عبر القرون.',
        fr: 'Visualisez la transmission historique à travers 41 cités savantes (Médine, Koufa, Damas, Bagdad, Le Caire, Boukhara…) siècle par siècle.',
        en: 'Trace how Hadith traveled across 41 historical centers (Medina, Kufa, Damascus, Baghdad, Egypt, Bukhara…) century by century.',
      },
    },
    {
      tab: 'rijal',
      icon: <Users className="h-5 w-5" />,
      accent: '#38BDF8',
      title: { ar: 'موسوعة علم الرجال والكنى', fr: 'Encyclopédie Ilm al-Rijal', en: 'Ilm al-Rijal Directory' },
      desc: {
        ar: 'ابحث بالاسم أو الكنية أو المدينة أو الطبقة وتعرف على خلاصة ابن حجر والذهبي وتواريخ الوفيات وفحص التواريخ الآلي.',
        fr: 'Recherchez par nom, kunya, ville ou degré de fiabilité : biographies d’Ibn Hajar & Al-Dhahabi, maîtres, élèves et dates.',
        en: 'Search by name, kunya, city, or grade: Ibn Hajar & Al-Dhahabi assessments, teachers, students, and chronology alerts.',
      },
    },
    {
      tab: 'learn',
      icon: <GraduationCap className="h-5 w-5" />,
      accent: '#A78BFA',
      title: { ar: 'مصطلح الحديث واختبر نفسك', fr: 'Académie Mustalah & Quiz', en: 'Hadith Science & Quiz' },
      desc: {
        ar: 'تعلّم أساسيات علم الحديث بوضع بسيط أو متقدم (صحيح، حسن، ضعيف، موضوع، متواتر، مدار...) واختبر معلوماتك.',
        fr: 'Comprenez facilement les concepts clés (Sahih, Hasan, Da’if, Mawdu’, Mutawatir, Madar…) en mode Simple ou Avancé + Quiz.',
        en: 'Master core Hadith terminology (Sahih, Hasan, Da’if, Mawdu’, Mutawatir, Madar…) in Simple or Advanced mode + interactive Quiz.',
      },
    },
  ];

  return (
    <div className="space-y-10 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-6 shadow-2xl sm:p-10">
        <div className="pointer-events-none absolute inset-0 geometric-bg opacity-85" />
        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left / Main Text */}
          <div className="lg:col-span-7">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border-gold)] bg-[var(--bg-elevated)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-gold)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {lang === 'ar'
                  ? 'مفتوح المصدر للوصول الحر · عربي / فرنسي / إنجليزي'
                  : lang === 'fr'
                    ? 'Open-Source pour la Oumma · Arabe / Français / Anglais'
                    : 'Open-Source for the Ummah · Arabic / French / English'}
              </span>
            </div>

            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-[var(--text-primary)] sm:text-5xl">
              {UI.heroTitle[lang]}
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {UI.heroSubtitle[lang]}
            </p>

            {/* Unified Search */}
            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="home-global-search"
                  name="home-global-search"
                  aria-label={UI.searchPlaceholder[lang]}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={UI.searchPlaceholder[lang]}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3 pe-4 ps-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-gold)] px-6 py-3 text-sm font-bold text-[#14110b] shadow-lg shadow-amber-500/15 transition hover:brightness-110"
              >
                <span>{UI.searchBtn[lang]}</span>
                {lang === 'ar' ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            {/* Quick Start Actions */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => onNavigate('sirah')}
                className="rounded-lg border border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 px-3 py-1.5 text-xs font-bold text-[var(--accent-gold)] transition hover:bg-[var(--accent-gold)]/25"
              >
                🌙 {lang === 'ar' ? 'على خطى النبي ﷺ (٢٣ عامًا من الوحي)' : lang === 'fr' ? 'Sur les Traces du Prophète ﷺ (Révélation & Nuzul)' : 'In the Footsteps of the Prophet ﷺ (23 Yrs)'}
              </button>
              <button
                onClick={() => onNavigate('books')}
                className="rounded-lg border border-[var(--border-gold)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--accent-gold)] transition hover:bg-[var(--bg-subtle)]"
              >
                ✦ {UI.demoZuhri[lang]}
              </button>
              <button
                onClick={() => onNavigate('verify')}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-gold)]"
              >
                🛡️ {UI.demoVerify[lang]}
              </button>
            </div>
          </div>

          {/* Right: Live Interactive Sample Isnad */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-canvas)]/90 p-5 shadow-inner">
              <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--accent-gold)]">
                  {lang === 'ar'
                    ? 'سند ذهبي تفاعلي (اضغط على أي راوٍ)'
                    : lang === 'fr'
                      ? 'Chaîne interactive (cliquez un rapporteur)'
                      : 'Interactive Golden Chain (click any narrator)'}
                </span>
                <span>{lang === 'ar' ? 'مسلم ٧٣٦' : 'Muslim #736'}</span>
              </div>
              <div className="relative flex flex-col items-center space-y-2">
                {SAMPLE_CHAIN.map((step, idx) => {
                  const realNarrator = step.id ? byId.get(step.id) : undefined;
                  return (
                    <React.Fragment key={idx}>
                      <button
                        type="button"
                        disabled={!realNarrator}
                        onClick={() => realNarrator && onSelectNarrator(realNarrator)}
                        className={`group flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-start transition ${
                          step.isProphet
                            ? 'border-[var(--accent-gold)] bg-gradient-to-r from-amber-500/20 to-amber-500/5 shadow-md shadow-amber-500/10'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-gold)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: step.color, boxShadow: `0 0 10px ${step.color}` }}
                          />
                          <div>
                            <div className="font-arabic-classical text-base font-bold leading-snug text-[var(--text-primary)]" dir="rtl">
                              {step.label}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">{step.sub[lang]}</div>
                          </div>
                        </div>
                        {realNarrator && (
                          <span className="text-[11px] font-medium text-[var(--accent-gold)] opacity-75 group-hover:opacity-100">
                            {lang === 'ar' ? 'السيرة ←' : lang === 'fr' ? 'Fiche →' : 'Profile →'}
                          </span>
                        )}
                      </button>
                      {idx < SAMPLE_CHAIN.length - 1 && (
                        <div className="h-3 w-px bg-gradient-to-b from-[var(--accent-gold)] to-[var(--border-subtle)]" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Dataset Counters */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          {
            val: stats ? stats.narratorsCount.toLocaleString() : '10,077',
            label: { ar: 'راوٍ في قاعدة الرجال', fr: 'Rapporteurs (Rijal)', en: 'Classical Narrators' },
            color: '#E6B84C',
          },
          {
            val: stats ? stats.edgesCount.toLocaleString() : '107,295',
            label: { ar: 'رابط شيخ ← تلميذ', fr: 'Liens maître → élève', en: 'Teacher → Student Links' },
            color: '#10B981',
          },
          {
            val: `${(36300).toLocaleString()}+`,
            label: { ar: 'حديث في الكتب الستة والموطأ', fr: 'Hadiths (6 Livres + Muwatta)', en: 'Hadiths (6 Books + Muwatta)' },
            color: '#38BDF8',
          },
          {
            val: stats ? `${stats.citiesCount}` : '41',
            label: { ar: 'مدينة تاريخية للرحلة', fr: 'Cités savantes (Rihla)', en: 'Historical Rihla Cities' },
            color: '#14B8A6',
          },
        ].map((kpi, i) => (
          <div key={i} className="surface-card rounded-2xl p-4 text-center sm:p-5">
            <div className="text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: kpi.color }}>
              {kpi.val}
            </div>
            <div className="mt-1 text-xs font-medium text-[var(--text-secondary)]">{kpi.label[lang]}</div>
          </div>
        ))}
      </section>

      {/* Feature Cards Grid */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--text-primary)] sm:text-xl">
            {lang === 'ar'
              ? 'أدوات الأطلس لخدمة طالب العلم وعموم المسلمين'
              : lang === 'fr'
                ? 'Des outils conçus pour servir toute la Oumma'
                : 'Tools Built to Serve Students & the Entire Ummah'}
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featureCards.map((card) => (
            <button
              key={card.tab}
              onClick={() => onNavigate(card.tab)}
              className="surface-card group flex flex-col justify-between rounded-2xl p-5 text-start transition hover:-translate-y-0.5 hover:border-[var(--border-gold)] hover:shadow-xl"
            >
              <div>
                <div
                  className="mb-3.5 inline-flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${card.accent}20`, color: card.accent }}
                >
                  {card.icon}
                </div>
                <h3 className="text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-gold)]">
                  {card.title[lang]}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{card.desc[lang]}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-gold)]">
                <span>{lang === 'ar' ? 'افتح الأداة' : lang === 'fr' ? 'Ouvrir l’outil' : 'Open Tool'}</span>
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1 rtl:rotate-180" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Scientific Integrity Callout */}
      <section className="rounded-2xl border border-[var(--warn-border)] bg-[var(--warn-bg)] p-5 text-[var(--warn-text)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <div className="space-y-1.5 text-xs leading-relaxed sm:text-sm">
            <h3 className="font-bold">
              {lang === 'ar'
                ? 'ميثاق الأمانة العلمية — لا أحكام من الذكاء الاصطناعي'
                : lang === 'fr'
                  ? 'Charte d’intégrité scientifique — Zéro jugement inventé par l’IA'
                  : 'Scientific Integrity Charter — Zero AI-Invented Rulings'}
            </h3>
            <p className="opacity-95">
              {lang === 'ar'
                ? 'جميع نصوص الأحاديث وأقوال الجرح والتعديل مستمدة من قواعد بيانات مفتوحة المصدر تعود لكتب التراث، ولكن الاستخراج والربط والتصنيف اللوني تم آليًا ولم يراجعه متخصص في علم الحديث. ساهم معنا عبر GitHub في الإبلاغ عن أي خطأ لتطوير هذا المشروع كصدقة جارية معرفية.'
                : lang === 'fr'
                  ? 'Aucun jugement religieux n’est généré par une IA : tous les textes et appréciations proviennent de corpus open-source issus des ouvrages classiques. Cependant, l’extraction des chaînes et le classement visuel sont automatisés et NON vérifiés par un savant du Hadith. Revenez toujours aux ouvrages originaux et aux savants, et aidez-nous à corriger toute erreur sur GitHub.'
                  : 'No religious ruling is ever invented by AI: all texts and verdicts come from open-source classical corpora. However, chain extraction and visual tiering are automated and NOT verified by a Hadith scholar. Always consult primary books and qualified scholars, and report any mistake on GitHub.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
