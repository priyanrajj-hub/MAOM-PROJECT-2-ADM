import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Target, CheckCircle2, RefreshCcw, ChevronRight, BrainCircuit, X } from 'lucide-react';
import flashcardsData from '../data/flashcards.json';
import { getChapterMedia } from '../data/chapterMedia';
import { loadProgress, rateFlashcard } from '../lib/storage';

interface Flashcard {
    id: string;
    chapter: number;
    chapterLabel: string;
    domain: string;
    concept: string;
    question: string;
    answer: string;
}

const ALL_CARDS: Flashcard[] = flashcardsData.flashcards || [];

export default function Review() {
    const [searchParams] = useSearchParams();
    const initialCh = searchParams.get('chapter') || 'due';

    const [filter, setFilter] = useState<string>(initialCh);
    const [cardState, setCardState] = useState<'question' | 'answer'>('question');
    const [currentIndex, setCurrentIndex] = useState(0);
    const [progress, setProgress] = useState(() => loadProgress());

    const deck = useMemo(() => {
        const now = Date.now();
        if (filter === 'all') return ALL_CARDS;
        if (filter === 'due') {
            const due = ALL_CARDS.filter(c => {
                const state = progress.flashcards[c.id];
                return !state || state.dueAt <= now;
            });
            return due.length > 0 ? due : ALL_CARDS;
        }
        const ch = Number(filter);
        if (Number.isInteger(ch) && ch >= 1 && ch <= 15) {
            return ALL_CARDS.filter(c => c.chapter === ch);
        }
        return ALL_CARDS;
    }, [filter, progress.flashcards]);

    const dueCount = useMemo(() => {
        const now = Date.now();
        return ALL_CARDS.filter(c => {
            const st = progress.flashcards[c.id];
            return !st || st.dueAt <= now;
        }).length;
    }, [progress.flashcards]);

    useEffect(() => {
        setCurrentIndex(0);
        setCardState('question');
    }, [filter]);

    const currentCard = deck[currentIndex % Math.max(1, deck.length)];

    const handleRating = (rating: 'hard' | 'good' | 'easy') => {
        if (!currentCard) return;
        rateFlashcard(currentCard.id, rating);
        setProgress(loadProgress());
        setCardState('question');
        setCurrentIndex(prev => (prev + 1) % Math.max(1, deck.length));
    };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
            if (e.key === ' ' && cardState === 'question') {
                e.preventDefault();
                setCardState('answer');
            } else if (cardState === 'answer') {
                if (e.key === '1') handleRating('hard');
                else if (e.key === '2') handleRating('good');
                else if (e.key === '3') handleRating('easy');
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    const chapters = Array.from(new Set(ALL_CARDS.map(c => c.chapter))).sort((a, b) => a - b);

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-white font-cinzel mb-2 flex items-center gap-3">
                        <RefreshCcw className="text-amber-500" />
                        Spaced Repetition (SM-2)
                    </h1>
                    <p className="text-slate-400">
                        Active-recall flashcards across all 15 book chapters ({ALL_CARDS.length} verified cards).
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <select
                        aria-label="Filter flashcards"
                        value={filter}
                        onChange={e => setFilter(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    >
                        <option value="due">Due Today ({dueCount})</option>
                        <option value="all">All Chapters ({ALL_CARDS.length})</option>
                        {chapters.map(ch => (
                            <option key={ch} value={String(ch)}>
                                Chapter {ch} ({ALL_CARDS.filter(c => c.chapter === ch).length})
                            </option>
                        ))}
                    </select>
                    <div className="bg-indigo-900/40 border border-indigo-500/30 rounded-xl px-4 py-2 flex items-center gap-2">
                        <BrainCircuit className="text-indigo-400" size={18} />
                        <span className="text-indigo-200 text-sm font-semibold">
                            Card {(currentIndex % Math.max(1, deck.length)) + 1} / {deck.length}
                        </span>
                    </div>
                </div>
            </div>

            {currentCard ? (
                <div className="min-h-[400px] flex flex-col justify-center">
                    <div className="relative w-full max-w-2xl mx-auto bg-slate-900 rounded-3xl border border-slate-700 shadow-2xl overflow-hidden">
                        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 to-indigo-500" />
                        <div className="p-8 md:p-12 space-y-8 min-h-[300px] flex flex-col">
                            <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
                                <span className="inline-flex items-center gap-2.5">
                                    <img
                                        src={getChapterMedia(currentCard.chapter).iconUrl}
                                        alt={`Chapter ${currentCard.chapter} icon`}
                                        className="w-8 h-8 rounded-lg shadow"
                                    />
                                    <span>{currentCard.chapterLabel}</span>
                                </span>
                                <span className="bg-slate-800 px-3 py-1 rounded-full text-amber-300">
                                    {currentCard.concept}
                                </span>
                            </div>

                            <div className="flex-1 flex flex-col justify-center">
                                <h2 className="text-xl md:text-2xl font-semibold text-white text-center leading-snug">
                                    {currentCard.question}
                                </h2>

                                {cardState === 'answer' && (
                                    <div className="mt-8 p-6 bg-slate-800/60 rounded-2xl border border-emerald-500/25">
                                        <p className="text-slate-100 text-base leading-relaxed text-center">
                                            {currentCard.answer}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="bg-slate-800/80 p-6 border-t border-slate-700 flex justify-center">
                            {cardState === 'question' ? (
                                <button
                                    onClick={() => setCardState('answer')}
                                    className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-transform hover:scale-105 active:scale-95 flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                                >
                                    Reveal Answer <ChevronRight size={18} />
                                </button>
                            ) : (
                                <div className="flex gap-3 w-full max-w-md">
                                    <button
                                        onClick={() => handleRating('hard')}
                                        className="flex-1 py-3 bg-rose-900/30 hover:bg-rose-900/50 text-rose-300 border border-rose-500/30 rounded-xl font-bold transition-colors flex flex-col items-center gap-0.5 text-sm"
                                    >
                                        <span className="flex items-center gap-1"><X size={15} /> Hard</span>
                                        <span className="text-[10px] opacity-75">Review soon</span>
                                    </button>
                                    <button
                                        onClick={() => handleRating('good')}
                                        className="flex-1 py-3 bg-amber-900/30 hover:bg-amber-900/50 text-amber-300 border border-amber-500/30 rounded-xl font-bold transition-colors flex flex-col items-center gap-0.5 text-sm"
                                    >
                                        <span className="flex items-center gap-1"><Target size={15} /> Good</span>
                                        <span className="text-[10px] opacity-75">1–3+ days</span>
                                    </button>
                                    <button
                                        onClick={() => handleRating('easy')}
                                        className="flex-1 py-3 bg-emerald-900/30 hover:bg-emerald-900/50 text-emerald-300 border border-emerald-500/30 rounded-xl font-bold transition-colors flex flex-col items-center gap-0.5 text-sm"
                                    >
                                        <span className="flex items-center gap-1"><CheckCircle2 size={15} /> Easy</span>
                                        <span className="text-[10px] opacity-75">4+ days</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
                    No flashcards available for this filter.
                </div>
            )}

            <p className="text-center text-slate-500 text-xs">
                Keyboard: Space to reveal answer • 1 (Hard) / 2 (Good) / 3 (Easy). Review schedule is saved automatically in your browser.
            </p>
        </div>
    );
}
