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
import { getChapterMedia, SITE_MEDIA } from '../data/chapterMedia';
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
    const featuredMedia = getChapterMedia(featured.chapter);

    return (
        <div className="space-y-0 -mt-8 animate-in fade-in duration-700">
            {/* Real Kurukṣetra Chariot + 3D Sudarshana Chakra Hero */}
            <section className="relative h-[440px] sm:h-[460px] w-full overflow-hidden rounded-3xl mb-8 shadow-2xl border border-amber-500/20">
                <img
                    src={SITE_MEDIA.hero.url}
                    alt={SITE_MEDIA.hero.alt}
                    className="absolute inset-0 w-full h-full object-cover object-[center_45%] scale-105 opacity-75"
                />
                <div className="absolute inset-0 opacity-65 mix-blend-screen pointer-events-none">
                    <HeroCanvas />
                </div>
                <div className="absolute inset-0 bg-gradient-to-r from-[#080b14]/95 via-[#080b14]/80 to-[#080b14]/25" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080b14]/85 via-transparent to-[#080b14]/30" />
                <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-10 max-w-2xl">
                    <p className="text-amber-300 font-semibold text-xs tracking-[0.14em] uppercase mb-3 flex items-center gap-2">
                        <ShieldCheck size={15} className="flex-shrink-0" />
                        <span>Amrita Chennai • Strategic Lessons from Mahābhārata</span>
                    </p>
                    <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-4 drop-shadow-lg">
                        Master the
                        <br />
                        <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-300 bg-clip-text text-transparent">
                            Epic of Ages
                        </span>
                    </h1>
                    <p className="text-slate-200 text-sm sm:text-base leading-relaxed mb-7 max-w-lg drop-shadow">
                        15 book-verified chapters with authentic classical artwork, deep point-by-point explanations, cited Sanskrit ślokas, {totalQuestions} verified MCQs, {totalFlashcards} flashcards, and a zero-hallucination RAG AI tutor.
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
                            className="flex items-center gap-2 px-6 py-3 bg-slate-950/60 hover:bg-slate-900/80 backdrop-blur text-white font-bold rounded-xl border border-white/25 transition-all"
                        >
                            <BookOpen size={18} /> Open Flipbook
                        </Link>
                        <Link
                            to={`/quiz/${resumeCh}`}
                            className="flex items-center gap-2 px-6 py-3 bg-slate-950/60 hover:bg-slate-900/80 backdrop-blur text-white font-bold rounded-xl border border-white/25 transition-all"
                        >
                            <Target size={18} /> Take Quiz
                        </Link>
                    </div>
                </div>
                <span className="hidden md:block absolute bottom-3 right-4 text-[10px] text-slate-300/80 bg-slate-950/60 backdrop-blur px-2.5 py-1 rounded-full border border-white/10">
                    {SITE_MEDIA.hero.title} • Kurukṣetra
                </span>
            </section>

            {/* Amrita Vishwa Vidyapeetham — Chennai Campus Showcase */}
            <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-slate-900/90 mb-8 shadow-xl">
                <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    <div className="lg:col-span-5 relative min-h-[190px] sm:min-h-[220px] overflow-hidden">
                        <img
                            src={SITE_MEDIA.amritaChennai.url}
                            alt={SITE_MEDIA.amritaChennai.alt}
                            className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-slate-900/90" />
                        <span className="absolute bottom-3 left-3 text-[10px] font-bold uppercase tracking-wider text-white bg-slate-950/75 backdrop-blur border border-white/15 px-2.5 py-1 rounded-full">
                            Vengal, Chennai Campus
                        </span>
                    </div>
                    <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-center gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="bg-white rounded-lg px-2.5 py-1.5 shadow-sm">
                                <img
                                    src={SITE_MEDIA.amritaLogo.url}
                                    alt={SITE_MEDIA.amritaLogo.alt}
                                    className="h-6 sm:h-7 w-auto"
                                />
                            </div>
                            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-full">
                                Amrita Darshanam • ADM
                            </span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-black text-white font-cinzel">
                            Amrita Vishwa Vidyapeetham, Chennai — Strategic Lessons from Mahābhārata
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                            Built directly around the Amrita textbook covering all 15 chapters (pp. 3–193), complete with scanned flipbook pages, revision notes, teaching decks, classical museum artwork icons for every chapter, and citation-verified assessment tools.
                        </p>
                    </div>
                </div>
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
                    <div className="relative rounded-2xl overflow-hidden border border-amber-500/35 hover:border-amber-400/70 transition-all hover:shadow-2xl hover:shadow-amber-500/15 bg-slate-900">
                        <img
                            src={featuredMedia.bannerUrl}
                            alt={featuredMedia.alt}
                            className="absolute inset-0 w-full h-full object-cover object-[center_28%] opacity-40 group-hover:scale-105 group-hover:opacity-50 transition-all duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-[#080b14]/95 via-slate-950/85 to-slate-950/35" />
                        <div className="relative p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="flex items-start gap-4 sm:gap-5">
                                <img
                                    src={featuredMedia.iconUrl}
                                    alt={`Chapter ${featured.chapter} icon`}
                                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shadow-2xl flex-shrink-0 hidden sm:block group-hover:scale-105 transition-transform"
                                />
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold text-amber-300 bg-amber-400/15 border border-amber-400/30 px-3 py-1 rounded-full">
                                            CHAPTER {featured.chapter}
                                        </span>
                                        <span className="text-xs text-slate-200 bg-slate-900/80 border border-white/10 px-2.5 py-0.5 rounded-full">
                                            Book {featured.bookPageRange}
                                        </span>
                                        <span className="text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                                            {featured.domain}
                                        </span>
                                    </div>
                                    <h3 className="text-2xl sm:text-3xl font-black text-white font-cinzel">{featured.theme}</h3>
                                    <p className="text-slate-200 text-sm max-w-2xl leading-relaxed">{featured.abstract}</p>
                                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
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
                            </div>
                            <ChevronRight
                                size={32}
                                className="text-amber-400 group-hover:translate-x-2 transition-transform flex-shrink-0 hidden sm:block"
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
                            const media = getChapterMedia(ch.chapter);
                            const isDone = progress.completedLessons.includes(ch.chapter);
                            const best = bestScores[ch.chapter];
                            return (
                                <div
                                    key={ch.chapter}
                                    className="group relative bg-slate-900 rounded-2xl border border-slate-800 hover:border-amber-500/40 transition-all duration-300 overflow-hidden hover:shadow-xl hover:shadow-amber-500/10 hover:-translate-y-0.5 flex flex-col"
                                >
                                    {/* Real Mahabharata Artwork Banner */}
                                    <Link
                                        to={`/lesson/${ch.chapter}`}
                                        title={media.title}
                                        className="relative h-40 w-full overflow-hidden bg-slate-950 block"
                                    >
                                        <img
                                            src={media.bannerUrl}
                                            alt={media.alt}
                                            loading="lazy"
                                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-transparent" />
                                        <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${gradient}`} />
                                        {best !== undefined && (
                                            <span
                                                className={`absolute top-3 right-3 text-[10px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur shadow ${
                                                    best >= 80
                                                        ? 'bg-emerald-950/85 text-emerald-300 border border-emerald-500/40'
                                                        : best >= 60
                                                        ? 'bg-amber-950/85 text-amber-300 border border-amber-500/40'
                                                        : 'bg-rose-950/85 text-rose-300 border border-rose-500/40'
                                                }`}
                                            >
                                                Best {best}%
                                            </span>
                                        )}
                                    </Link>

                                    <div className="px-5 pb-5 pt-2 flex-1 flex flex-col space-y-3">
                                        <div className="flex items-end justify-between gap-2 -mt-9 relative z-10">
                                            <div className="flex items-end gap-2.5">
                                                <img
                                                    src={media.iconUrl}
                                                    alt={`Chapter ${ch.chapter} icon — ${media.title}`}
                                                    loading="lazy"
                                                    className="w-14 h-14 rounded-xl shadow-xl flex-shrink-0 group-hover:scale-105 transition-transform bg-slate-950"
                                                />
                                                <div className="flex flex-wrap gap-1.5 items-center pb-0.5">
                                                    <span
                                                        className={`text-xs font-bold px-2 py-0.5 rounded-md bg-gradient-to-r ${gradient} text-white shadow`}
                                                    >
                                                        Ch. {ch.chapter}
                                                    </span>
                                                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                                        {ch.bookPageRange}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5 items-center">
                                            {ch.important && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
                                                    Core • {ch.questionCount}Q
                                                </span>
                                            )}
                                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                                                {ch.domain}
                                            </span>
                                            {isDone && (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                                    <CheckCircle2 size={10} /> Read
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
