import React, { useMemo, useState } from 'react';
import { GraduationCap, HelpCircle, CheckCircle2, XCircle, RotateCcw, BookOpen } from 'lucide-react';
import type { ComplexityMode, Lang, MustalahTerm, QuizQuestion } from '../types';

interface Props {
  lang: Lang;
  mode: ComplexityMode;
  mustalah: MustalahTerm[];
  quiz: QuizQuestion[];
}

export const LearnQuizView: React.FC<Props> = ({ lang, mode, mustalah, quiz }) => {
  const [section, setSection] = useState<'glossary' | 'quiz'>('glossary');
  const [cat, setCat] = useState<string>('all');

  // Quiz state
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const filteredTerms = useMemo(
    () => (cat === 'all' ? mustalah : mustalah.filter((t) => t.category === cat)),
    [mustalah, cat]
  );

  const currentQ = quiz[qIdx];

  const handleChoose = (idx: number) => {
    if (selectedOpt !== null || !currentQ) return;
    setSelectedOpt(idx);
    if (idx === currentQ.correctIndex) setScore((s) => s + 1);
  };

  const handleNext = () => {
    if (qIdx + 1 >= quiz.length) {
      setFinished(true);
    } else {
      setQIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const resetQuiz = () => {
    setQIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
  };

  const categories = [
    { id: 'all', label: { ar: 'الكل', fr: 'Tout', en: 'All' } },
    { id: 'foundations', label: { ar: 'الأساسيات', fr: 'Bases', en: 'Foundations' } },
    { id: 'grades', label: { ar: 'درجات القبول والرد', fr: 'Degrés', en: 'Grades' } },
    { id: 'transmission', label: { ar: 'عدد الطرق', fr: 'Transmission', en: 'Transmission' } },
    { id: 'chains', label: { ar: 'السند والانقطاع', fr: 'Chaînes', en: 'Chains' } },
    { id: 'rijal', label: { ar: 'علم الرجال والرحلة', fr: 'Rijal & Rihla', en: 'Rijal & Rihla' } },
    { id: 'defects', label: { ar: 'العلل والشذوذ', fr: 'Défauts subtils', en: 'Hidden Defects' } },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Switcher */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3">
        <div className="flex gap-2">
          <button
            onClick={() => setSection('glossary')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              section === 'glossary'
                ? 'bg-[var(--accent-gold)] text-[#14110b]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>
              {lang === 'ar' ? 'مصطلح الحديث الميسّر' : lang === 'fr' ? 'Glossaire Mustalah al-Hadith' : 'Mustalah al-Hadith Guide'}
            </span>
          </button>
          <button
            onClick={() => setSection('quiz')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              section === 'quiz'
                ? 'bg-[var(--accent-gold)] text-[#14110b]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            <span>{lang === 'ar' ? 'اختبر نفسك (Quiz)' : lang === 'fr' ? 'Tester mes connaissances' : 'Test Yourself (Quiz)'}</span>
          </button>
        </div>

        <span className="text-xs text-[var(--text-secondary)]">
          {mode === 'simple'
            ? lang === 'ar'
              ? 'تعرض الشروحات حاليًا بالوضع البسيط'
              : lang === 'fr'
                ? 'Affichage actuel : Mode Simple (vulgarisé)'
                : 'Showing Simple beginner explanations'
            : lang === 'ar'
              ? 'تعرض الشروحات حاليًا بالوضع المتقدم مع التفاصيل العلمية'
              : lang === 'fr'
                ? 'Affichage actuel : Mode Avancé (étudiant)'
                : 'Showing Advanced scholarly explanations'}
        </span>
      </div>

      {/* GLOSSARY */}
      {section === 'glossary' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  cat === c.id
                    ? 'bg-[var(--accent-gold)] text-[#14110b]'
                    : 'surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {c.label[lang]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredTerms.map((t) => (
              <article key={t.id} className="surface-card flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-[var(--accent-gold)]">{t[lang]}</h3>
                    {lang !== 'ar' && (
                      <span className="font-arabic-classical shrink-0 text-base font-bold text-[var(--text-secondary)]" dir="rtl">
                        {t.ar}
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                    {mode === 'simple' ? t.simple[lang] : t.advanced[lang]}
                  </p>
                  {mode === 'advanced' && (
                    <p className="mt-2 rounded-xl bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                      <strong className="text-[var(--accent-teal)]">
                        {lang === 'ar' ? 'الخلاصة المبسطة: ' : lang === 'fr' ? 'En bref : ' : 'In short: '}
                      </strong>
                      {t.simple[lang]}
                    </p>
                  )}
                </div>
                <div className="mt-4 border-t border-[var(--border-subtle)] pt-2.5 text-[11px] text-[var(--text-muted)]">
                  📚 {t.source}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* QUIZ */}
      {section === 'quiz' && (
        <div className="mx-auto max-w-2xl">
          {finished ? (
            <div className="surface-card rounded-3xl border border-[var(--border-gold)] p-8 text-center">
              <GraduationCap className="mx-auto h-12 w-12 text-[var(--accent-gold)]" />
              <h2 className="mt-3 text-2xl font-bold text-[var(--text-primary)]">
                {lang === 'ar' ? 'أحسنت! نتيجة الاختبار' : lang === 'fr' ? 'Bravo ! Votre score' : 'Well Done! Your Score'}
              </h2>
              <div className="mt-2 text-5xl font-extrabold text-[var(--accent-gold)]">
                {score} / {quiz.length}
              </div>
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                {score >= quiz.length - 1
                  ? lang === 'ar'
                    ? 'إتقان رائع لأساسيات التثبت وعلم الحديث!'
                    : lang === 'fr'
                      ? 'Excellente maîtrise des réflexes de vérification et du Mustalah !'
                      : 'Excellent mastery of Hadith verification and terminology!'
                  : lang === 'ar'
                    ? 'خطوة جميلة! راجع قسم المصطلحات وجرّب مرة أخرى.'
                    : lang === 'fr'
                      ? 'Très bon début ! Parcourez le glossaire et réessayez pour atteindre 100%.'
                      : 'Great start! Review the Mustalah glossary and try again.'}
              </p>
              <button
                onClick={resetQuiz}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-gold)] px-6 py-3 text-sm font-bold text-[#14110b]"
              >
                <RotateCcw className="h-4 w-4" />
                {lang === 'ar' ? 'أعد الاختبار' : lang === 'fr' ? 'Recommencer' : 'Restart Quiz'}
              </button>
            </div>
          ) : currentQ ? (
            <div className="surface-card rounded-3xl border border-[var(--border-gold)] p-6">
              <div className="mb-4 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>
                  {lang === 'ar'
                    ? `السؤال ${qIdx + 1} من ${quiz.length}`
                    : lang === 'fr'
                      ? `Question ${qIdx + 1} sur ${quiz.length}`
                      : `Question ${qIdx + 1} of ${quiz.length}`}
                </span>
                <span className="font-bold text-[var(--accent-gold)]">
                  {lang === 'ar' ? `النقاط: ${score}` : `Score: ${score}`}
                </span>
              </div>

              {/* Progress bar */}
              <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-canvas)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-gold)] transition-all"
                  style={{ width: `${((qIdx + 1) / quiz.length) * 100}%` }}
                />
              </div>

              <h3 className="text-lg font-bold leading-relaxed text-[var(--text-primary)]">
                {currentQ.question[lang]}
              </h3>

              <div className="mt-5 space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isChosen = selectedOpt === idx;
                  const isRight = idx === currentQ.correctIndex;
                  let cls =
                    'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]';
                  if (selectedOpt !== null) {
                    if (isRight) cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                    else if (isChosen) cls = 'border-rose-500 bg-rose-500/15 text-rose-200';
                    else cls = 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] opacity-55';
                  }

                  return (
                    <button
                      key={idx}
                      disabled={selectedOpt !== null}
                      onClick={() => handleChoose(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-start text-sm font-medium transition ${cls}`}
                    >
                      <span>{opt[lang]}</span>
                      {selectedOpt !== null && isRight && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
                      {selectedOpt !== null && isChosen && !isRight && <XCircle className="h-5 w-5 shrink-0 text-rose-400" />}
                    </button>
                  );
                })}
              </div>

              {selectedOpt !== null && (
                <div className="mt-5 space-y-4">
                  <div className="parchment-card rounded-2xl p-4 text-xs leading-relaxed sm:text-sm">
                    <strong className="text-[#7c5922]">
                      {lang === 'ar' ? 'الشرح العلمي: ' : lang === 'fr' ? 'Explication : ' : 'Explanation: '}
                    </strong>
                    {currentQ.explanation[lang]}
                  </div>
                  <button
                    onClick={handleNext}
                    className="w-full rounded-xl bg-[var(--accent-gold)] py-3 text-sm font-bold text-[#14110b]"
                  >
                    {qIdx + 1 >= quiz.length
                      ? lang === 'ar'
                        ? 'عرض النتيجة'
                        : lang === 'fr'
                          ? 'Voir mon score'
                          : 'See Final Score'
                      : lang === 'ar'
                        ? 'السؤال التالي'
                        : lang === 'fr'
                          ? 'Question suivante'
                          : 'Next Question'}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
