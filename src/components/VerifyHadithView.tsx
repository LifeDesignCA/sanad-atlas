import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Copy,
  Check,
  Download,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type { Lang, NawawiHadith, WeakHadithEntry } from '../types';
import { normalizeArabic } from '../utils/hadithUtils';

interface Props {
  lang: Lang;
  weakList: WeakHadithEntry[];
  nawawi40: NawawiHadith[];
  initialQuery?: string;
}

const STATUS_STYLE: Record<
  WeakHadithEntry['status'],
  { bg: string; border: string; text: string; label: Record<Lang, string> }
> = {
  fabricated: {
    bg: 'bg-rose-600/15',
    border: 'border-rose-600/40',
    text: 'text-rose-800',
    label: { ar: 'موضوع / باطل', fr: 'Inventé (Mawdu’)', en: 'Fabricated (Mawdu’)' },
  },
  baseless: {
    bg: 'bg-red-700/15',
    border: 'border-red-700/40',
    text: 'text-red-900',
    label: { ar: 'لا أصل له', fr: 'Sans fondement', en: 'Baseless (La Asl Lahu)' },
  },
  weak: {
    bg: 'bg-amber-600/18',
    border: 'border-amber-600/45',
    text: 'text-amber-950',
    label: { ar: 'ضعيف الإسناد', fr: 'Faible (Da’if)', en: 'Weak (Da’if)' },
  },
  weak_wording_authentic_alt: {
    bg: 'bg-amber-500/20',
    border: 'border-amber-600/50',
    text: 'text-amber-950',
    label: {
      ar: 'لفظ ضعيف ← له بديل صحيح!',
      fr: 'Formule faible → Alternative Sahih !',
      en: 'Weak Wording → Authentic Alternative!',
    },
  },
  authentic_verified_ref: {
    bg: 'bg-emerald-600/15',
    border: 'border-emerald-700/40',
    text: 'text-emerald-900',
    label: { ar: 'حديث صحيح مشهور', fr: 'Authentique (Sahih)', en: 'Authentic (Sahih)' },
  },
};

export const VerifyHadithView: React.FC<Props> = ({ lang, weakList, nawawi40, initialQuery = '' }) => {
  const [query, setQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [openScholarId, setOpenScholarId] = useState<string | null>(weakList[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const examples = [
    { ar: 'اطلبوا العلم ولو بالصين', fr: 'Chine', en: 'China' },
    { ar: 'الجنة تحت أقدام الأمهات', fr: 'pieds des mères', en: 'feet of mothers' },
    { ar: 'اختلاف أمتي رحمة', fr: 'divergence', en: 'differences' },
    { ar: 'رمضان أوله رحمة', fr: 'Ramadan', en: 'Ramadan' },
    { ar: 'النظافة من الإيمان', fr: 'propreté', en: 'cleanliness' },
    { ar: 'حب الوطن من الإيمان', fr: 'patrie', en: 'homeland' },
  ];

  const filteredWeak = useMemo(() => {
    const q = query.trim().toLowerCase();
    const normQ = normalizeArabic(query);
    return weakList.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        normalizeArabic(item.ar).includes(normQ) ||
        item.fr.toLowerCase().includes(q) ||
        item.en.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q) || normalizeArabic(k).includes(normQ))
      );
    });
  }, [weakList, query, statusFilter]);

  const matchedNawawi = useMemo(() => {
    const q = query.trim().toLowerCase();
    const normQ = normalizeArabic(query);
    if (q.length < 3) return [];
    return nawawi40
      .filter(
        (h) =>
          normalizeArabic(h.ar).includes(normQ) ||
          h.fr.toLowerCase().includes(q) ||
          h.en.toLowerCase().includes(q)
      )
      .slice(0, 3);
  }, [nawawi40, query]);

  const copyWhatsAppVerdict = (item: WeakHadithEntry) => {
    const scholarLines = item.scholars
      .map((s) => `• ${s.name[lang]} (${s.source[lang]}): ${s.quote[lang]}`)
      .join('\n');
    const txt =
      lang === 'ar'
        ? `⚠️ *التحقق قبل النشر — أطلس السند*\n\n«${item.ar}»\n\n📌 *الحكم:* ${item.verdict.ar}\n\n📚 *من أقوال أهل العلم:*\n${scholarLines}\n\n✅ *البديل الصحيح / التوجيه:*\n${item.authenticAlternative.ar}\n\n_(أداة تعليمية مفتوحة المصدر — راجع دائمًا أهل العلم والمصادر الأصلية)_`
        : lang === 'fr'
          ? `⚠️ *Vérifier avant de partager — Sanad Atlas*\n\n« ${item.fr} »\n(${item.ar})\n\n📌 *Statut :* ${item.verdict.fr}\n\n📚 *Sources classiques :*\n${scholarLines}\n\n✅ *Alternative authentique / Conseil :*\n${item.authenticAlternative.fr}\n\n_(Outil éducatif open-source non vérifié par un Muhaddith — vérifiez toujours les sources primaires)_`
          : `⚠️ *Verify Before Sharing — Sanad Atlas*\n\n"${item.en}"\n(${item.ar})\n\n📌 *Verdict:* ${item.verdict.en}\n\n📚 *Classical Sources:*\n${scholarLines}\n\n✅ *Authentic Alternative / Guidance:*\n${item.authenticAlternative.en}\n\n_(Experimental open-source tool — always double-check with primary sources & scholars)_`;

    navigator.clipboard?.writeText(txt);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  /** Generates a crisp downloadable PNG card for sharing gently on WhatsApp / Instagram / TikTok */
  const downloadShareCardPng = (item: WeakHadithEntry) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deep astrolabe navy background
    const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
    bg.addColorStop(0, '#080E1E');
    bg.addColorStop(1, '#12203E');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    // Golden frame
    ctx.strokeStyle = '#E6B84C';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 1008, 1008);

    // Header
    ctx.fillStyle = '#E6B84C';
    ctx.font = 'bold 34px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Sanad Atlas · أطلس السند', 540, 105);

    // Status pill
    const isAuth = item.status === 'authentic_verified_ref';
    ctx.fillStyle = isAuth ? '#059669' : item.status === 'weak' || item.status === 'weak_wording_authentic_alt' ? '#D97706' : '#DC2626';
    ctx.beginPath();
    ctx.roundRect(240, 138, 600, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(STATUS_STYLE[item.status].label[lang], 540, 175);

    // Parchment box
    ctx.fillStyle = '#FAF5E8';
    ctx.beginPath();
    ctx.roundRect(80, 225, 920, 660, 24);
    ctx.fill();

    // Helper for wrapped text
    const wrapText = (text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) => {
      const words = text.split(' ');
      let line = '';
      let curY = y;
      let count = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line, x, curY);
          line = word;
          curY += lineHeight;
          count++;
          if (count >= maxLines) return curY;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x, curY);
      return curY + lineHeight;
    };

    ctx.fillStyle = '#1E1912';
    ctx.font = 'bold 36px "Amiri", Georgia, serif';
    let nextY = wrapText(`« ${item.ar} »`, 540, 305, 830, 52, 3);

    if (lang !== 'ar') {
      ctx.fillStyle = '#4A3F2F';
      ctx.font = 'italic 25px "IBM Plex Sans Arabic", sans-serif';
      nextY = wrapText(`"${item[lang]}"`, 540, nextY + 12, 830, 36, 3);
    }

    // Verdict
    ctx.fillStyle = isAuth ? '#065F46' : '#991B1B';
    ctx.font = 'bold 24px "IBM Plex Sans Arabic", sans-serif';
    nextY = wrapText(item.verdict[lang], 540, nextY + 25, 830, 34, 3);

    // Scholar source
    const firstSch = item.scholars[0];
    if (firstSch) {
      ctx.fillStyle = '#5C4824';
      ctx.font = '21px "IBM Plex Sans Arabic", sans-serif';
      nextY = wrapText(
        `${firstSch.name[lang]} (${firstSch.source[lang]}): ${firstSch.quote[lang]}`,
        540,
        nextY + 20,
        830,
        30,
        4
      );
    }

    // Authentic Alternative
    ctx.fillStyle = '#0F766E';
    ctx.font = 'bold 22px "IBM Plex Sans Arabic", sans-serif';
    wrapText(`✓ ${item.authenticAlternative[lang]}`, 540, Math.min(nextY + 24, 775), 830, 30, 4);

    // Footer Warning
    ctx.fillStyle = '#FDE68A';
    ctx.font = '19px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(
      lang === 'ar'
        ? 'تنبيه: أداة تعليمية مفتوحة المصدر — راجع دائمًا أهل العلم والمصادر الأصلية'
        : lang === 'fr'
          ? 'Avertissement : outil éducatif non vérifié par un Muhaddith — vérifiez les sources primaires'
          : 'Notice: Experimental open-source tool — always verify with primary sources & scholars',
      540,
      965
    );

    const link = document.createElement('a');
    link.download = `sanad-atlas-${item.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Search Hero */}
      <div className="surface-card rounded-3xl border border-[var(--border-gold)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-[var(--accent-gold)] sm:text-2xl">
              <ShieldAlert className="h-6 w-6" />
              <span>
                {lang === 'ar'
                  ? 'تحقق من حديث قبل نشره (مكافحة الأحاديث المكذوبة)'
                  : lang === 'fr'
                    ? 'Vérifier un Hadith avant de le partager (Anti-Fake)'
                    : 'Verify a Hadith Before Sharing (Anti-Fabrication)'}
              </span>
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)] sm:text-sm">
              {lang === 'ar'
                ? 'الصق عبارة منتشرة على واتساب أو تيك توك، واقرأ حكم العلماء مع المصدر والبديل الصحيح، ثم شارك البطاقة الموثّقة.'
                : lang === 'fr'
                  ? 'Collez un hadith qui circule sur WhatsApp/TikTok, consultez les verdicts classiques sourcés, découvrez l’alternative authentique et partagez une fiche claire.'
                  : 'Paste a viral saying from WhatsApp/TikTok, read classical scholarly verdicts & authentic alternatives, and export a sourced share card.'}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'اكتب كلمات من الحديث المنتشر (مثل: الصين، أقدام الأمهات، اختلاف أمتي، رمضان)...'
                  : lang === 'fr'
                    ? 'Ex. Chine, pieds des mères, divergence, Ramadan, propreté, patrie...'
                    : 'E.g., China, feet of mothers, differences, Ramadan, cleanliness, homeland...'
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3 pe-4 ps-10 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            <option value="all">{lang === 'ar' ? 'كل الحالات' : lang === 'fr' ? 'Tous les statuts' : 'All Statuses'}</option>
            <option value="fabricated">{STATUS_STYLE.fabricated.label[lang]}</option>
            <option value="baseless">{STATUS_STYLE.baseless.label[lang]}</option>
            <option value="weak">{STATUS_STYLE.weak.label[lang]}</option>
            <option value="weak_wording_authentic_alt">{STATUS_STYLE.weak_wording_authentic_alt.label[lang]}</option>
            <option value="authentic_verified_ref">{STATUS_STYLE.authentic_verified_ref.label[lang]}</option>
          </select>
        </div>

        {/* Viral Example Chips */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[var(--text-muted)]">
            {lang === 'ar' ? 'أمثلة منتشرة:' : lang === 'fr' ? 'Exemples viraux :' : 'Viral examples:'}
          </span>
          {examples.map((ex, i) => (
            <button
              key={i}
              onClick={() => setQuery(ex[lang])}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]"
            >
              {ex[lang]}
            </button>
          ))}
          {query && (
            <button
              onClick={() => setQuery('')}
              className="rounded-full px-2 py-1 text-[11px] text-[var(--accent-gold)] underline"
            >
              {lang === 'ar' ? 'مسح' : lang === 'fr' ? 'Effacer' : 'Clear'}
            </button>
          )}
        </div>
      </div>

      {/* Warning Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--warn-border)] bg-[var(--warn-bg)] px-4 py-3 text-xs text-[var(--warn-text)]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {lang === 'ar'
            ? 'تنبيه مهم: كتب الأحاديث المشتهرة على الألسنة (مثل كشف الخفاء والمقاصد الحسنة) تذكر الصحيح والضعيف والموضوع؛ اقرأ دائمًا الحكم الكامل وأقوال العلماء قبل النقل، ولا تعتمد على هذه الأداة التجريبية وحدها.'
            : lang === 'fr'
              ? 'Attention : lisez toujours la nuance complète des savants ci-dessous. Certains propos populaires ont une formulation faible mais un hadith authentique de sens très proche !'
              : 'Important: Always read the full scholarly note below. Some viral phrasings are weak while having a closely related authentic Hadith!'}
        </p>
      </div>

      {/* Matched 40 Nawawi authentic hits if searching */}
      {matchedNawawi.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>
              {lang === 'ar'
                ? 'نتائج مطابقة من الأربعين النووية (أحاديث أصول ثابتة):'
                : lang === 'fr'
                  ? 'Correspondances trouvées dans les 40 Hadiths d’An-Nawawi :'
                  : 'Matches found in 40 Hadith of an-Nawawi:'}
            </span>
          </div>
          {matchedNawawi.map((nh) => (
            <div key={nh.number} className="parchment-card rounded-2xl p-4">
              <div className="mb-1 text-xs font-bold text-emerald-900">40 Nawawi #{nh.number}</div>
              <p className="font-arabic-classical text-lg" dir="rtl">
                {nh.ar}
              </p>
              <p className="mt-2 text-xs text-[#3b3121]">{lang === 'fr' ? nh.fr : nh.en}</p>
            </div>
          ))}
        </div>
      )}

      {/* Results List */}
      <div className="space-y-4">
        {filteredWeak.map((item) => {
          const st = STATUS_STYLE[item.status];
          const isOpen = openScholarId === item.id;
          return (
            <article key={item.id} className="parchment-card rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${st.bg} ${st.border} ${st.text}`}
                >
                  {item.status === 'authentic_verified_ref' ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                  {st.label[lang]}
                </span>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => copyWhatsAppVerdict(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#14532d]"
                  >
                    {copiedId === item.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>
                      {lang === 'ar'
                        ? 'انسخ مع الحكم (واتساب)'
                        : lang === 'fr'
                          ? 'Copier pour WhatsApp'
                          : 'Copy for WhatsApp'}
                    </span>
                  </button>
                  <button
                    onClick={() => downloadShareCardPng(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#b89d67] bg-[#f2e8d1] px-3 py-1.5 text-xs font-bold text-[#3f2e10] transition hover:bg-[#e8dab9]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'بطاقة PNG' : lang === 'fr' ? 'Fiche PNG' : 'PNG Card'}</span>
                  </button>
                </div>
              </div>

              {/* Quote */}
              <div className="mt-4">
                <p className="font-arabic-classical text-2xl font-bold text-[#18140e]" dir="rtl">
                  « {item.ar} »
                </p>
                {lang !== 'ar' && (
                  <p className="mt-1 text-sm font-semibold italic text-[#4a3f2f]">“{item[lang]}”</p>
                )}
              </div>

              {/* Verdict Summary */}
              <div className="mt-3 rounded-xl border border-[#dfd1b2] bg-[#f4ecd9] px-4 py-2.5 text-xs font-bold text-[#2b2214] sm:text-sm">
                {item.verdict[lang]}
              </div>

              {/* Authentic Alternative Box */}
              <div className="mt-3 rounded-xl border border-emerald-700/25 bg-emerald-700/10 p-3.5 text-xs leading-relaxed text-emerald-950">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-emerald-900">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'ar'
                      ? 'البديل الصحيح / التوجيه العلمي:'
                      : lang === 'fr'
                        ? 'Alternative authentique / Orientation :'
                        : 'Authentic Alternative / Guidance:'}
                  </span>
                </div>
                <p className={lang === 'ar' ? 'font-arabic-classical text-base' : 'text-xs sm:text-sm'}>
                  {item.authenticAlternative[lang]}
                </p>
              </div>

              {/* Expandable Scholarly Quotes */}
              <div className="mt-3">
                <button
                  onClick={() => setOpenScholarId(isOpen ? null : item.id)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#7c5922] hover:underline"
                >
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  <span>
                    {lang === 'ar'
                      ? `ماذا قال العلماء؟ (${item.scholars.length})`
                      : lang === 'fr'
                        ? `Voir les citations classiques (${item.scholars.length})`
                        : `Read classical scholar verdicts (${item.scholars.length})`}
                  </span>
                </button>
                {isOpen && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {item.scholars.map((sc, idx) => (
                      <div key={idx} className="rounded-xl border border-[#dccba6] bg-white/75 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2 font-bold text-[#5c4116]">
                          <span>{sc.name[lang]}</span>
                          <span className="text-[11px] font-medium text-[#7c6a4b]">{sc.source[lang]}</span>
                        </div>
                        <p className="mt-1.5 leading-relaxed text-[#251f15]">{sc.quote[lang]}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {filteredWeak.length === 0 && (
          <div className="surface-card rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
            {lang === 'ar'
              ? 'لم نجد هذا النص في قائمة الأحاديث المشتهرة لدينا. جرّب البحث عنه مباشرة في تبويب «الكتب الستة».'
              : lang === 'fr'
                ? 'Aucune entrée trouvée dans notre base de hadiths viraux/faibles. Essayez une recherche dans l’onglet « Livres & Madar » (6 Grands Livres) !'
                : 'No match in our curated viral/weak database. Try searching directly in the "Books & Madar" tab across the full Six Books!'}
          </div>
        )}
      </div>
    </div>
  );
};
