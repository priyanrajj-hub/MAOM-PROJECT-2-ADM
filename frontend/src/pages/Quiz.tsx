import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
    ArrowLeft,
    CheckCircle2,
    XCircle,
    ChevronRight,
    Activity,
    AlertCircle,
    BookOpen,
    RotateCcw,
    ShieldCheck,
    SlidersHorizontal,
} from 'lucide-react';
import { Question, QuizEngine } from '../lib/QuizEngine';
import { recordQuizAttempt } from '../lib/storage';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export default function Quiz() {
    const { chapterId } = useParams();
    const chNum = Number(chapterId);

    const [allQuestions, setAllQuestions] = useState<Question[]>([]);
    const [chapterTheme, setChapterTheme] = useState<string>('');
    const [chapterDomain, setChapterDomain] = useState<string>('Dharma & Ethics');
    const [engine, setEngine] = useState<QuizEngine | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const [showQuote, setShowQuote] = useState(false);
    const [quizLength, setQuizLength] = useState<number>(15);
    const [diffFilter, setDiffFilter] = useState<'all' | 'easy' | 'mid' | 'hard'>('all');
    const [error, setError] = useState<string | null>(null);
    const [savedAttempt, setSavedAttempt] = useState(false);
    const [, setTick] = useState(0);

    useEffect(() => {
        if (!chapterId || !Number.isInteger(chNum) || chNum < 1 || chNum > 15) {
            setError(`Invalid chapter number: ${chapterId}`);
            return;
        }
        setError(null);
        setSelected(null);
        setShowQuote(false);
        setSavedAttempt(false);
        setEngine(null);

        const id = String(chNum).padStart(2, '0');
        import(`../data/questions/ch${id}.json`)
            .then(mod => {
                const payload = mod.default;
                const qs: Question[] = payload.questions || [];
                setAllQuestions(qs);
                setChapterTheme(payload.theme || `Chapter ${chNum}`);
                setChapterDomain(payload.domain || 'Dharma & Ethics');
                setEngine(new QuizEngine(qs, Math.min(15, qs.length)));
            })
            .catch(err =>
                setError(`Could not load questions for Chapter ${chapterId}. (${err.message})`)
            );
    }, [chapterId, chNum]);

    const startCustomQuiz = (customPool?: Question[], customLen?: number) => {
        const base = customPool || filterByDifficulty(allQuestions, diffFilter);
        const len = customLen || Math.min(quizLength, base.length);
        setEngine(new QuizEngine(base, len));
        setSelected(null);
        setShowQuote(false);
        setSavedAttempt(false);
        setTick(t => t + 1);
    };

    const filterByDifficulty = (qs: Question[], f: 'all' | 'easy' | 'mid' | 'hard') => {
        if (f === 'easy') return qs.filter(q => q.difficulty <= 2);
        if (f === 'mid') return qs.filter(q => q.difficulty === 3);
        if (f === 'hard') return qs.filter(q => q.difficulty >= 4);
        return qs;
    };

    const handleSelect = useCallback(
        (opt: string) => {
            if (!engine || selected !== null) return;
            setSelected(opt);
            engine.answerQuestion(opt);
            setTick(t => t + 1);
        },
        [engine, selected]
    );

    const handleNext = useCallback(() => {
        if (!engine) return;
        const more = engine.next();
        setSelected(null);
        setShowQuote(false);
        if (!more && !savedAttempt) {
            recordQuizAttempt(
                {
                    chapter: chNum,
                    domain: chapterDomain,
                    score: engine.state.score,
                    total: engine.state.pool.length,
                    missedQuestionIds: engine.getMissedIds(),
                },
                engine.getCorrectIds()
            );
            setSavedAttempt(true);
        }
        setTick(t => t + 1);
    }, [engine, savedAttempt, chNum, chapterDomain]);

    // Keyboard shortcuts: 1-4 / A-D to pick option, Enter for next
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!engine || engine.state.finished) return;
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
            const q = engine.getCurrentQuestion();
            if (!q) return;
            if (selected === null) {
                const idx = ['1', '2', '3', '4'].indexOf(e.key);
                const alphaIdx = ['a', 'b', 'c', 'd'].indexOf(e.key.toLowerCase());
                const pick = idx !== -1 ? idx : alphaIdx;
                if (pick !== -1 && q.options[pick]) {
                    handleSelect(q.options[pick]);
                }
            } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
                handleNext();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [engine, selected, handleSelect, handleNext]);

    if (error) {
        return (
            <div className="flex flex-col items-center gap-4 py-24 text-center">
                <AlertCircle size={48} className="text-red-400" />
                <p className="text-red-300">{error}</p>
                <Link to="/" className="mt-2 px-6 py-2 bg-indigo-600 rounded-xl text-white hover:bg-indigo-500">
                    Back to Dashboard
                </Link>
            </div>
        );
    }

    if (!engine) {
        return (
            <div className="flex items-center justify-center py-24">
                <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    if (engine.state.finished) {
        const pct = engine.getPercentage();
        const grade = pct >= 85 ? 'Mastery Achieved!' : pct >= 70 ? 'Strong Understanding!' : pct >= 50 ? 'Good Progress' : 'Review Recommended';
        const missed = engine.getMissedQuestions();

        return (
            <div className="max-w-3xl mx-auto space-y-8 mt-8 pb-20 animate-in fade-in zoom-in duration-300">
                <div className="text-center space-y-4 bg-slate-900 border border-slate-800 rounded-3xl p-8">
                    <div
                        className={`w-20 h-20 flex items-center justify-center rounded-full mx-auto border-4 ${
                            pct >= 70
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                        }`}
                    >
                        <Activity size={40} />
                    </div>
                    <p className="text-xs uppercase tracking-widest text-amber-400 font-bold">
                        Chapter {chNum}: {chapterTheme}
                    </p>
                    <h2 className="text-4xl font-black text-white">{pct}% — {grade}</h2>
                    <p className="text-slate-300">
                        You answered <strong className="text-white">{engine.state.score}</strong> of{' '}
                        <strong className="text-white">{engine.state.pool.length}</strong> book-verified questions correctly.
                        {savedAttempt && (
                            <span className="block text-xs text-emerald-400 mt-1">
                                Saved to your Analytics & Spaced Review tracker.
                            </span>
                        )}
                    </p>
                    <div className="flex flex-wrap gap-3 justify-center pt-4">
                        {missed.length > 0 && (
                            <button
                                onClick={() => startCustomQuiz(missed.map(m => m.question), missed.length)}
                                className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold rounded-xl transition-all flex items-center gap-2"
                            >
                                <RotateCcw size={16} /> Retry {missed.length} Missed
                            </button>
                        )}
                        <button
                            onClick={() => startCustomQuiz()}
                            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all"
                        >
                            New Quiz Session
                        </button>
                        <Link
                            to={`/lesson/${chNum}`}
                            className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-all"
                        >
                            Review Lesson
                        </Link>
                        <Link
                            to="/"
                            className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all"
                        >
                            Dashboard
                        </Link>
                    </div>
                </div>

                {missed.length > 0 && (
                    <section className="space-y-4">
                        <h3 className="text-lg font-bold text-white">Review Missed Questions ({missed.length})</h3>
                        {missed.map(({ question, selected: userAns }, i) => (
                            <div key={question.id} className="bg-slate-900 border border-rose-500/20 rounded-2xl p-5 space-y-2.5">
                                <div className="flex items-center justify-between text-xs text-slate-400">
                                    <span>Missed #{i + 1} • {question.section || chapterTheme}</span>
                                    {question.book_page && (
                                        <span className="text-amber-300 font-semibold">Book p. {question.book_page}</span>
                                    )}
                                </div>
                                <p className="font-bold text-white text-sm">{question.stem}</p>
                                <p className="text-xs text-rose-300">Your answer: {userAns}</p>
                                <p className="text-xs text-emerald-300 font-semibold">Correct answer: {question.answer}</p>
                                <p className="text-xs text-slate-300 leading-relaxed pt-1">{question.explanation}</p>
                                {question.source_quote && (
                                    <blockquote className="border-l-2 border-amber-500/50 pl-3 text-[11px] text-slate-400 italic">
                                        “{question.source_quote}”
                                    </blockquote>
                                )}
                            </div>
                        ))}
                    </section>
                )}
            </div>
        );
    }

    const q = engine.getCurrentQuestion();
    if (!q) return null;

    const hasAnswered = selected !== null;
    const progress = engine.getProgress();
    const isFirstUnanswered = engine.state.currentIndex === 0 && !hasAnswered && engine.state.history.length === 0;

    return (
        <div className="max-w-3xl mx-auto space-y-6 pb-20 mt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link to={`/lesson/${chNum}`} className="inline-flex items-center text-sm font-medium text-slate-400 hover:text-white">
                    <ArrowLeft size={16} className="mr-2" /> Back to Chapter {chNum} Lesson
                </Link>
                <span className="text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full flex items-center gap-1.5">
                    <ShieldCheck size={12} /> Book-Verified Pool ({allQuestions.length} MCQs)
                </span>
            </div>

            {/* Session Controls shown cleanly before answering Q1 */}
            {isFirstUnanswered && allQuestions.length > 0 && (
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                        <SlidersHorizontal size={14} className="text-indigo-400" />
                        Session Setup:
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            aria-label="Quiz length"
                            value={quizLength}
                            onChange={e => {
                                const val = Number(e.target.value);
                                setQuizLength(val);
                                startCustomQuiz(filterByDifficulty(allQuestions, diffFilter), val);
                            }}
                            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                        >
                            <option value={10}>10 Questions</option>
                            <option value={15}>15 Questions</option>
                            <option value={allQuestions.length}>All {allQuestions.length} Questions</option>
                        </select>
                        <select
                            aria-label="Difficulty filter"
                            value={diffFilter}
                            onChange={e => {
                                const f = e.target.value as 'all' | 'easy' | 'mid' | 'hard';
                                setDiffFilter(f);
                                const pool = filterByDifficulty(allQuestions, f);
                                if (pool.length > 0) startCustomQuiz(pool, Math.min(quizLength, pool.length));
                            }}
                            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                        >
                            <option value="all">All Levels (1–5)</option>
                            <option value="easy">Foundational (1–2)</option>
                            <option value="mid">Core (3)</option>
                            <option value="hard">Analytical (4–5)</option>
                        </select>
                    </div>
                </div>
            )}

            <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                    Chapter {chNum}: {chapterTheme}
                </p>
                <div className="w-full bg-slate-800 rounded-full h-2">
                    <div
                        className="bg-gradient-to-r from-indigo-500 to-amber-500 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
                <span>
                    Question {engine.state.currentIndex + 1} of {engine.state.pool.length}
                </span>
                <div className="flex items-center gap-2">
                    <span className="text-emerald-400">Score: {engine.state.score}</span>
                    {q.section && (
                        <span className="hidden sm:inline bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800 text-slate-300 truncate max-w-[200px]">
                            {q.section}
                        </span>
                    )}
                    <span className="bg-slate-800 px-3 py-1 rounded-full border border-slate-700 text-white">
                        Level {q.difficulty}/5
                    </span>
                </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-700 p-6 sm:p-8 rounded-2xl shadow-xl">
                <h2 className="text-xl sm:text-2xl font-bold text-white mb-6 leading-snug">{q.stem}</h2>

                <div className="space-y-3">
                    {q.options.map((opt, i) => {
                        const isSelected = selected === opt;
                        const isCorrect = opt === q.answer;
                        let btnStyle =
                            'bg-slate-950/60 border-slate-700 text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800';
                        if (hasAnswered) {
                            if (isCorrect)
                                btnStyle = 'bg-emerald-900/30 border-emerald-500 text-emerald-200';
                            else if (isSelected)
                                btnStyle = 'bg-rose-900/30 border-rose-500 text-rose-200';
                            else btnStyle = 'bg-slate-950/40 border-slate-800 text-slate-500 opacity-60';
                        }
                        return (
                            <button
                                key={i}
                                disabled={hasAnswered}
                                onClick={() => handleSelect(opt)}
                                className={`w-full text-left p-4 rounded-xl border-2 transition-all font-medium flex justify-between items-center gap-3 ${btnStyle}`}
                            >
                                <div className="flex items-start gap-3">
                                    <span className="w-6 h-6 rounded-md bg-white/10 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                                        {OPTION_LETTERS[i]}
                                    </span>
                                    <span className="text-sm sm:text-base leading-snug">{opt}</span>
                                </div>
                                {hasAnswered && isCorrect && (
                                    <CheckCircle2 size={20} className="text-emerald-400 flex-shrink-0" />
                                )}
                                {hasAnswered && isSelected && !isCorrect && (
                                    <XCircle size={20} className="text-rose-400 flex-shrink-0" />
                                )}
                            </button>
                        );
                    })}
                </div>

                {!hasAnswered && (
                    <p className="text-[11px] text-slate-500 mt-4 text-center">
                        Tip: Press keys 1–4 (or A–D) to answer, then Enter to continue.
                    </p>
                )}

                {hasAnswered && (
                    <div className="mt-7 p-5 bg-slate-950/90 rounded-xl border border-indigo-500/30 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="font-bold text-indigo-300 text-xs uppercase tracking-wider flex items-center gap-1.5">
                                <BookOpen size={14} /> Verified Concept Explanation
                            </h4>
                            {q.book_page && (
                                <span className="text-[11px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 rounded-full">
                                    Book p. {q.book_page}
                                </span>
                            )}
                        </div>
                        <p className="text-slate-200 text-sm leading-relaxed">{q.explanation}</p>

                        {q.source_quote && (
                            <div className="pt-1">
                                <button
                                    onClick={() => setShowQuote(s => !s)}
                                    className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2"
                                >
                                    {showQuote ? 'Hide verbatim book quote' : 'Verify against book quote'}
                                </button>
                                {showQuote && (
                                    <blockquote className="mt-2 border-l-2 border-amber-500/60 pl-3 py-1 text-xs text-slate-300 italic bg-amber-500/5 rounded-r-lg">
                                        “{q.source_quote}”
                                        {q.book_page ? ` — Strategic Lessons from Mahābhārata, p. ${q.book_page}` : ''}
                                    </blockquote>
                                )}
                            </div>
                        )}

                        <button
                            onClick={handleNext}
                            className="mt-4 w-full flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl transition-colors"
                        >
                            {engine.state.currentIndex + 1 < engine.state.pool.length
                                ? 'Continue'
                                : 'View Results'}{' '}
                            <ChevronRight size={20} className="ml-1" />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
