import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    BookOpen,
    Target,
    ArrowRight,
    Clock,
    CheckCircle2,
    Search,
    Layers,
} from 'lucide-react';
import chaptersData from '../data/chapters';
import { getChapterMedia, SITE_MEDIA } from '../data/chapterMedia';
import { getBestScoreByChapter, loadProgress } from '../lib/storage';

const prefetchedChapters = new Set<number>();
function prefetchLesson(chapter: number) {
    if (prefetchedChapters.has(chapter)) return;
    prefetchedChapters.add(chapter);
    const id = String(chapter).padStart(2, '0');
    import('./Lesson').catch(() => {});
    import(`../data/lessons/ch${id}.json`).catch(() => {});
}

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
        <div className="space-y-12 -mt-2 animate-in fade-in duration-500">
            {/* Editorial Hero — Full-bleed Kurukṣetra Chariot */}
            <section className="relative h-[400px] sm:h-[440px] w-full overflow-hidden rounded-xl border border-[#2c251e]">
                <img
                    src={SITE_MEDIA.hero.url}
                    alt={SITE_MEDIA.hero.alt}
                    width={1280}
                    height={576}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="absolute inset-0 w-full h-full object-cover object-[center_42%]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#100e0c]/95 via-[#100e0c]/75 to-[#100e0c]/15" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#100e0c]/70 via-transparent to-transparent" />

                <div className="relative h-full flex flex-col justify-center px-6 sm:px-12 max-w-2xl space-y-5">
                    <p className="text-[11px] font-medium text-[#d4a24c] tracking-[0.22em] uppercase">
                        Amrita Vishwa Vidyapeetham · Chennai Campus
                    </p>
                    <h1 className="text-3xl sm:text-5xl font-bold text-[#f6efe2] font-cinzel leading-[1.12] tracking-tight">
                        Mahābhārata:
                        <br />
                        <span className="text-[#dfc184]">The Epic of Ages</span>
                    </h1>
                    <p className="text-[#cfc5b4] text-sm sm:text-[15px] leading-relaxed max-w-lg">
                        Study companion to <em>Strategic Lessons from Mahābhārata</em> (pp. 3–193) with scanned book pages, revision notes, {totalQuestions} cited questions, and a book-grounded tutor.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link
                            to={`/lesson/${resumeCh}`}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c89a45] hover:bg-[#d6ab5a] text-[#14110e] text-sm font-semibold rounded-md transition-colors"
                        >
                            {progress.lastChapter ? `Resume Chapter ${resumeCh}` : 'Start Chapter 1'}
                            <ArrowRight size={15} />
                        </Link>
                        <Link
                            to={`/book/${resumeCh}`}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#100e0c]/70 hover:bg-[#1e1914] text-[#ece5d8] text-sm font-medium rounded-md border border-[#4a3f33] transition-colors"
                        >
                            <BookOpen size={15} /> Flipbook Reader
                        </Link>
                        <Link
                            to={`/quiz/${resumeCh}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2.5 text-[#d4a24c] hover:text-[#f0cf8c] text-sm font-medium transition-colors"
                        >
                            <Target size={15} /> Take Quiz
                        </Link>
                    </div>
                </div>

                <span className="hidden md:block absolute bottom-3 right-4 text-[10px] tracking-wide text-[#d4c9b8]/85 bg-[#100e0c]/70 px-2.5 py-1 rounded">
                    Bronze chariot monument, Kurukṣetra
                </span>
            </section>

            {/* Quiet Hairline Metrics Bar */}
            <section className="grid grid-cols-2 md:grid-cols-4 border-y border-[#29221c] divide-y md:divide-y-0 md:divide-x divide-[#29221c]">
                <div className="py-5 md:px-6 first:md:pl-0">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#9b8f7e]">Progress</p>
                    <p className="text-2xl font-semibold text-[#f3ece0] mt-1 font-cinzel">
                        {progress.completedLessons.length}
                        <span className="text-sm text-[#7f7465] font-sans font-normal"> / {chapters.length} chapters</span>
                    </p>
                </div>
                <div className="py-5 md:px-6">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#9b8f7e]">Verified MCQs</p>
                    <p className="text-2xl font-semibold text-[#f3ece0] mt-1 font-cinzel">{totalQuestions}</p>
                </div>
                <div className="py-5 md:px-6">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#9b8f7e]">Study Sections</p>
                    <p className="text-2xl font-semibold text-[#f3ece0] mt-1 font-cinzel">{totalSections}</p>
                </div>
                <div className="py-5 md:px-6">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#9b8f7e]">Flashcards</p>
                    <p className="text-2xl font-semibold text-[#f3ece0] mt-1 font-cinzel">{totalFlashcards}</p>
                </div>
            </section>

            {/* Featured Plate — Side-by-Side Split (artwork unobstructed) */}
            <section className="space-y-4">
                <div className="flex items-baseline justify-between">
                    <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-[#b99352]">
                        Featured Reading
                    </h2>
                    <span className="text-xs text-[#8f8373]">Chapter {featured.chapter} · Book {featured.bookPageRange}</span>
                </div>
                <Link
                    to={`/lesson/${featured.chapter}`}
                    onMouseEnter={() => prefetchLesson(featured.chapter)}
                    onFocus={() => prefetchLesson(featured.chapter)}
                    className="group grid grid-cols-1 md:grid-cols-12 rounded-xl overflow-hidden border border-[#2c251e] hover:border-[#6e5734] bg-[#171310] transition-colors"
                >
                    <div className="md:col-span-5 relative aspect-[16/10] md:aspect-auto md:min-h-[260px] overflow-hidden bg-[#0e0c0a]">
                        <img
                            src={featuredMedia.bannerUrl}
                            alt={featuredMedia.alt}
                            width={800}
                            height={450}
                            decoding="async"
                            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                        />
                    </div>
                    <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#9e9281]">
                            {featured.domain} · {featuredMedia.credit}
                        </p>
                        <h3 className="text-2xl sm:text-3xl font-bold text-[#f6efe2] font-cinzel">
                            {featured.theme}
                        </h3>
                        <p className="text-sm text-[#bfb4a2] leading-relaxed max-w-xl">
                            {featured.abstract}
                        </p>
                        <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-[#9b8f7e]">
                            <span className="inline-flex items-center gap-1.5">
                                <Clock size={13} /> ~{featured.estimatedReadMinutes} min
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Layers size={13} /> {featured.sectionCount} sections
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Target size={13} /> {featured.questionCount} questions
                            </span>
                            <span className="ml-auto inline-flex items-center gap-1.5 text-[#d4a24c] font-medium group-hover:translate-x-1 transition-transform">
                                Read chapter <ArrowRight size={14} />
                            </span>
                        </div>
                    </div>
                </Link>
            </section>

            {/* All 15 Chapters — Clean Museum Plate Grid */}
            <section className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#29221c] pb-4">
                    <div>
                        <p className="text-[11px] uppercase tracking-[0.2em] text-[#b99352]">Curriculum</p>
                        <h2 className="text-2xl font-bold text-[#f3ece0] font-cinzel mt-1">
                            Fifteen Chapters
                        </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#857a6b]" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search chapters…"
                                aria-label="Search chapters"
                                className="pl-9 pr-3 py-2 bg-[#171310] border border-[#302922] rounded-md text-sm text-[#ece5d8] placeholder-[#7d7263] focus:outline-none focus:border-[#c89a45] w-52"
                            />
                        </div>
                        <select
                            value={selectedDomain}
                            onChange={e => setSelectedDomain(e.target.value)}
                            aria-label="Filter by domain"
                            className="px-3 py-2 bg-[#171310] border border-[#302922] rounded-md text-sm text-[#d9cebc] focus:outline-none focus:border-[#c89a45]"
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
                    <div className="bg-[#171310] border border-[#2c251e] rounded-xl p-12 text-center text-[#9b8f7e]">
                        No chapters match your search filter.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filtered.map(ch => {
                            const media = getChapterMedia(ch.chapter);
                            const isDone = progress.completedLessons.includes(ch.chapter);
                            const best = bestScores[ch.chapter];
                            return (
                                <article
                                    key={ch.chapter}
                                    className="group bg-[#171310] rounded-lg border border-[#2a231d] hover:border-[#6e5734] transition-colors overflow-hidden flex flex-col"
                                >
                                    {/* Single clean full-bleed artwork plate — zero overlapping badges */}
                                    <Link
                                        to={`/lesson/${ch.chapter}`}
                                        onMouseEnter={() => prefetchLesson(ch.chapter)}
                                        onFocus={() => prefetchLesson(ch.chapter)}
                                        title={`${media.title} — ${media.credit}`}
                                        className="relative aspect-[16/10] w-full overflow-hidden bg-[#0e0c0a] block border-b border-[#26201a]"
                                    >
                                        <img
                                            src={media.bannerUrl}
                                            alt={media.alt}
                                            width={800}
                                            height={450}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                                        />
                                    </Link>

                                    <div className="p-5 flex-1 flex flex-col space-y-2.5">
                                        <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.1em] uppercase">
                                            <span className="text-[#c89a45] font-medium">
                                                Ch. {String(ch.chapter).padStart(2, '0')} · {ch.bookPageRange}
                                            </span>
                                            {best !== undefined ? (
                                                <span className="text-[#a5b58d] font-medium">Best {best}%</span>
                                            ) : isDone ? (
                                                <span className="inline-flex items-center gap-1 text-[#a5b58d]">
                                                    <CheckCircle2 size={11} /> Read
                                                </span>
                                            ) : ch.important ? (
                                                <span className="text-[#9e9281]">Core · {ch.questionCount}Q</span>
                                            ) : null}
                                        </div>

                                        <Link to={`/lesson/${ch.chapter}`} className="block">
                                            <h3 className="font-cinzel font-semibold text-[#f3ece0] group-hover:text-[#dfc184] transition-colors text-[17px] leading-snug">
                                                {ch.theme}
                                            </h3>
                                        </Link>

                                        <p className="text-[13px] text-[#a39786] line-clamp-2 flex-1 leading-relaxed">
                                            {ch.abstract}
                                        </p>

                                        <div className="flex items-center justify-between pt-3 mt-1 border-t border-[#26201a] text-xs">
                                            <span className="text-[#8f8373]">
                                                ~{ch.estimatedReadMinutes} min · {ch.questionCount} MCQs
                                            </span>
                                            <div className="flex items-center gap-3.5 font-medium">
                                                <Link
                                                    to={`/book/${ch.chapter}`}
                                                    className="text-[#bfb4a2] hover:text-[#f3ece0] transition-colors"
                                                >
                                                    Book
                                                </Link>
                                                <Link
                                                    to={`/lesson/${ch.chapter}`}
                                                    className="text-[#bfb4a2] hover:text-[#f3ece0] transition-colors"
                                                >
                                                    Study
                                                </Link>
                                                <Link
                                                    to={`/quiz/${ch.chapter}`}
                                                    className="text-[#d4a24c] hover:text-[#f0cf8c] transition-colors"
                                                >
                                                    Quiz
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Institutional Masthead — Amrita Vishwa Vidyapeetham, Chennai */}
            <section className="grid grid-cols-1 md:grid-cols-12 rounded-xl overflow-hidden border border-[#2a231d] bg-[#15120f]">
                <div className="md:col-span-5 aspect-[16/9] md:aspect-auto overflow-hidden bg-[#0e0c0a]">
                    <img
                        src={SITE_MEDIA.amritaChennai.url}
                        alt={SITE_MEDIA.amritaChennai.alt}
                        width={960}
                        height={409}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-center"
                    />
                </div>
                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-3">
                    <div className="flex items-center gap-3">
                        <span className="bg-[#f7f4ee] rounded px-2.5 py-1 inline-flex">
                            <img
                                src={SITE_MEDIA.amritaLogo.url}
                                alt={SITE_MEDIA.amritaLogo.alt}
                                className="h-5 w-auto"
                            />
                        </span>
                        <span className="text-[11px] uppercase tracking-[0.16em] text-[#9e9281]">
                            Vengal, Chennai
                        </span>
                    </div>
                    <h2 className="font-cinzel text-lg sm:text-xl font-semibold text-[#f3ece0]">
                        Course Textbook & Campus Edition
                    </h2>
                    <p className="text-sm text-[#a69a89] leading-relaxed max-w-xl">
                        Prepared around <em>Strategic Lessons from Mahābhārata</em> (Amrita Vishwa Vidyapeetham, Amrita Darshanam), uniting the scanned textbook pages, revision decks, historical Indian paintings, and citation-checked practice quizzes.
                    </p>
                </div>
            </section>
        </div>
    );
}
