import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    BookOpen,
    Target,
    ChevronRight,
    Zap,
    Star,
    Clock,
    CheckCircle2,
    Search,
    ShieldCheck,
    Layers,
} from 'lucide-react';
import HeroCanvas from '../components/HeroCanvas';
import chaptersData from '../data/chapters';
import { getBestScoreByChapter, loadProgress } from '../lib/storage';

const themeColors = [
    'from-violet-500 to-purple-700',
    'from-amber-500 to-orange-600',
    'from-cyan-500 to-blue-600',
    'from-rose-500 to-pink-700',
    'from-emerald-500 to-teal-600',
    'from-indigo-500 to-violet-700',
    'from-fuchsia-500 to-purple-600',
    'from-yellow-500 to-amber-600',
    'from-sky-500 to-blue-700',
    'from-red-500 to-rose-700',
];

export default function Dashboard() {
    const chapters = chaptersData.chapters;
    const progress = useMemo(() => loadProgress(), []);
    const bestScores = useMemo(
        () => getBestScoreByChapter(progress.quizAttempts),
        [progress.quizAttempts]
    );

    const [search, setSearch] = useState('');
    const [selectedDomain, setSelectedDomain] = useState('All');

    const domains = useMemo(
        () => ['All', ...Array.from(new Set(chapters.map(c => c.domain)))],
        [chapters]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return chapters.filter(c => {
            if (selectedDomain !== 'All' && c.domain !== selectedDomain) return false;
            if (!q) return true;
            return (
                c.theme.toLowerCase().includes(q) ||
                c.abstract.toLowerCase().includes(q) ||
                c.domain.toLowerCase().includes(q) ||
                `chapter ${c.chapter}`.includes(q)
            );
        });
    }, [chapters, search, selectedDomain]);

    const totalQuestions = chapters.reduce((acc, c) => acc + c.questionCount, 0);
    const totalSections = chapters.reduce((acc, c) => acc + c.sectionCount, 0);
    const totalFlashcards = chapters.reduce((acc, c) => acc + c.flashcardCount, 0);
    const resumeCh = progress.lastChapter || 1;
    const featured = chapters[6] || chapters[0]; // Chapter 7: Pratijñā

    return (
        <div className="space-y-0 -mt-8 animate-in fade-in duration-700">
            {/* 3D Hero Section */}
            <section className="relative h-[430px] w-full overflow-hidden rounded-3xl mb-8 shadow-2xl">
                <HeroCanvas />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-900/70 to-transparent" />
                <div className="absolute inset-0 flex flex-col justify-center px-8 sm:px-10 max-w-2xl">
                    <p className="text-amber-400 font-semibold text-xs sm:text-sm tracking-[0.25em] uppercase mb-3 flex items-center gap-2">
                        <ShieldCheck size={15} /> Strategic Lessons from Mahābhārata • ADM Platform
                    </p>
                    <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-4">
                        Master the
                        <br />
                        <span className="bg-gradient-to-r from-amber-400 to-orange-300 bg-clip-text text-transparent">
                            Epic of Ages
                        </span>
                    </h1>
                    <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-7 max-w-lg">
                        15 book-verified chapters with deep point-by-point explanations, cited Sanskrit ślokas, {totalQuestions} verified MCQs, {totalFlashcards} flashcards, and a zero-hallucination RAG AI tutor + live RAG quiz generator.
                    </p>
                    <div className="flex flex-wrap gap-3">
                        <Link
                            to={`/lesson/${resumeCh}`}
                            className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold rounded-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-amber-500/30"
                        >
                            <Zap size={18} />
                            {progress.lastChapter ? `Resume Chapter ${resumeCh}` : 'Start Chapter 1'}
                        </Link>
                        <Link
                            to={`/book/${resumeCh}`}
                            className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 backdrop-blur text-white font-bold rounded-xl border border-white/20 transition-all"
                        >
                            <BookOpen size={18} /> Open Flipbook
                        </Link>
                        <Link
                            to={`/quiz/${resumeCh}`}
                            className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 backdrop-blur text-white font-bold rounded-xl border border-white/20 transition-all"
                        >
                            <Target size={18} /> Take Quiz
                        </Link>
                    </div>
                </div>
                <div className="absolute top-1/2 right-16 -translate-y-1/2 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            </section>

            {/* Live Grounded Curriculum Stats */}
            <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Chapters Completed</p>
                    <p className="text-2xl font-black text-white mt-1">
                        {progress.completedLessons.length}
                        <span className="text-slate-500 text-base font-bold"> / {chapters.length}</span>
                    </p>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Verified MCQs</p>
                    <p className="text-2xl font-black text-amber-400 mt-1">{totalQuestions}</p>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">In-Depth Sections</p>
                    <p className="text-2xl font-black text-indigo-400 mt-1">{totalSections}</p>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Review Flashcards</p>
                    <p className="text-2xl font-black text-emerald-400 mt-1">{totalFlashcards}</p>
                </div>
            </section>

            {/* Featured Chapter */}
            <section className="mb-10">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Star size={18} className="text-amber-400" /> Featured Chapter
                    </h2>
                </div>
                <Link to={`/lesson/${featured.chapter}`} className="block group">
                    <div className="relative rounded-2xl overflow-hidden border border-amber-500/30 hover:border-amber-500/60 transition-all hover:shadow-xl hover:shadow-amber-500/10">
                        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent" />
                        <div className="relative p-6 sm:p-8 flex items-center justify-between gap-4">
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-3 py-1 rounded-full">
                                        CHAPTER {featured.chapter}
                                    </span>
                                    <span className="text-xs text-slate-300 bg-slate-800/80 px-2.5 py-0.5 rounded-full">
                                        Book {featured.bookPageRange}
                                    </span>
                                    <span className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                                        {featured.domain}
                                    </span>
                                </div>
                                <h3 className="text-2xl sm:text-3xl font-black text-white">{featured.theme}</h3>
                                <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">{featured.abstract}</p>
                                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-400">
                                    <span className="flex items-center gap-1">
                                        <Clock size={12} /> ~{featured.estimatedReadMinutes} min read
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Layers size={12} /> {featured.sectionCount} deep sections
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Target size={12} /> {featured.questionCount} verified MCQs
                                    </span>
                                </div>
                            </div>
                            <ChevronRight
                                size={32}
                                className="text-amber-400 group-hover:translate-x-2 transition-transform flex-shrink-0"
                            />
                        </div>
                    </div>
                </Link>
            </section>

            {/* All Chapters Grid + Filter */}
            <section className="space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <h2 className="text-xl font-bold text-white">Course Curriculum (15 Chapters)</h2>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search chapters…"
                                aria-label="Search chapters"
                                className="pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 w-52"
                            />
                        </div>
                        <select
                            value={selectedDomain}
                            onChange={e => setSelectedDomain(e.target.value)}
                            aria-label="Filter by domain"
                            className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-amber-500"
                        >
                            {domains.map(d => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-slate-400">
                        No chapters match your search filter.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filtered.map(ch => {
                            const gradient = themeColors[(ch.chapter - 1) % themeColors.length];
                            const isDone = progress.completedLessons.includes(ch.chapter);
                            const best = bestScores[ch.chapter];
                            return (
                                <div
                                    key={ch.chapter}
                                    className="group relative bg-slate-900 rounded-2xl border border-slate-800 hover:border-slate-600 transition-all duration-300 overflow-hidden hover:shadow-lg hover:-translate-y-0.5 flex flex-col"
                                >
                                    <div className={`h-1 w-full bg-gradient-to-r ${gradient}`} />
                                    <div className="p-5 flex-1 flex flex-col space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex flex-wrap gap-1.5 items-center">
                                                <span
                                                    className={`text-xs font-bold px-2 py-0.5 rounded-md bg-gradient-to-r ${gradient} text-white`}
                                                >
                                                    Ch. {ch.chapter}
                                                </span>
                                                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                                    {ch.bookPageRange}
                                                </span>
                                                {ch.important && (
                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
                                                        Core • {ch.questionCount}Q
                                                    </span>
                                                )}
                                                {isDone && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                                        <CheckCircle2 size={10} /> Read
                                                    </span>
                                                )}
                                            </div>
                                            {best !== undefined && (
                                                <span
                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                        best >= 80
                                                            ? 'bg-emerald-500/15 text-emerald-300'
                                                            : best >= 60
                                                            ? 'bg-amber-500/15 text-amber-300'
                                                            : 'bg-rose-500/15 text-rose-300'
                                                    }`}
                                                >
                                                    Best {best}%
                                                </span>
                                            )}
                                        </div>

                                        <h3 className="font-bold text-white text-base leading-snug">{ch.theme}</h3>
                                        <p className="text-xs text-slate-400 line-clamp-3 flex-1 leading-relaxed">
                                            {ch.abstract}
                                        </p>

                                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                                            <span>{ch.sectionCount} sections</span>
                                            <span>{ch.questionCount} MCQs</span>
                                            <span>{ch.estimatedReadMinutes}m</span>
                                        </div>

                                        <div className="flex gap-1.5 pt-1">
                                            <Link
                                                to={`/book/${ch.chapter}`}
                                                className="flex-1 flex items-center justify-center gap-1 py-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-lg text-xs font-semibold transition-colors"
                                            >
                                                <BookOpen size={12} /> Book
                                            </Link>
                                            <Link
                                                to={`/lesson/${ch.chapter}`}
                                                className="flex-1 flex items-center justify-center gap-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition-colors"
                                            >
                                                <Layers size={12} /> Study
                                            </Link>
                                            <Link
                                                to={`/quiz/${ch.chapter}`}
                                                className={`flex-1 flex items-center justify-center gap-1 py-2 bg-gradient-to-r ${gradient} text-white rounded-lg text-xs font-semibold transition-all hover:opacity-90`}
                                            >
                                                <Target size={12} /> Quiz
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
