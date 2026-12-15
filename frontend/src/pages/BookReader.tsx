import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
    ArrowLeft,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    Download,
    FileText,
    Grid,
    Maximize2,
    Minimize2,
    Presentation,
    ScrollText,
    Target,
    ZoomIn,
    ZoomOut,
    Columns,
    Square,
    StickyNote,
    Layers,
} from 'lucide-react';
import chaptersData from '../data/chapters';
import { getChapterMedia } from '../data/chapterMedia';

interface BookPageItem {
    index: number;
    url: string;
    bookPage: number | null;
    label: string;
    isDivider: boolean;
    heading: string | null;
    width: number;
    height: number;
}

interface ReadablePage {
    bookPage: number | null;
    headings: string[];
    text: string;
    slokas: string[];
    footnotes: string[];
}

interface DocxSection {
    heading: string;
    level: number;
    items: string[];
}

interface PptxSlide {
    slide: number;
    text: string;
    notes: string;
}

interface ChapterExtras {
    chapter: number;
    title: string;
    pageRange: string;
    pageCount: number;
    pages: BookPageItem[];
    readablePages: ReadablePage[];
    docx: {
        filename: string | null;
        pageRange: number[] | null;
        wordCount: number;
        sections: DocxSection[];
        tables: string[][][];
    } | null;
    pptx: {
        filename: string | null;
        slideCount: number;
        slides: PptxSlide[];
    } | null;
    downloads: {
        docxUrl: string | null;
        pptxUrl: string | null;
    };
}

type ReaderTab = 'flipbook' | 'text' | 'docx' | 'slides';
type PaperTheme = 'dark' | 'sepia' | 'light';

const BOOKMARK_KEY = 'mahabharata_adm_book_bookmarks_v1';

function loadBookmark(ch: number): number {
    try {
        const raw = localStorage.getItem(BOOKMARK_KEY);
        if (!raw) return 0;
        const map = JSON.parse(raw);
        const val = Number(map?.[String(ch)]);
        return Number.isInteger(val) && val >= 0 ? val : 0;
    } catch {
        return 0;
    }
}

function saveBookmark(ch: number, pageIdx: number): void {
    try {
        const raw = localStorage.getItem(BOOKMARK_KEY);
        const map = raw ? JSON.parse(raw) : {};
        map[String(ch)] = pageIdx;
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(map));
    } catch {
        // ignore storage errors
    }
}

export default function BookReader() {
    const { chapterId } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const chNum = Math.min(15, Math.max(1, Number(chapterId) || 1));

    const initialTab = (['flipbook', 'text', 'docx', 'slides'].includes(searchParams.get('tab') || '')
        ? searchParams.get('tab')
        : 'flipbook') as ReaderTab;

    const [tab, setTab] = useState<ReaderTab>(initialTab);
    const [extras, setExtras] = useState<ChapterExtras | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Flipbook state
    const [pageIdx, setPageIdx] = useState(0);
    const [spreadMode, setSpreadMode] = useState<'double' | 'single'>(() =>
        typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'double' : 'single'
    );
    const [zoom, setZoom] = useState(100);
    const [turnDir, setTurnDir] = useState<'next' | 'prev' | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showThumbs, setShowThumbs] = useState(true);
    const [jumpInput, setJumpInput] = useState('');
    const stageRef = useRef<HTMLDivElement>(null);
    const touchStartX = useRef<number | null>(null);

    // Readable text state
    const [paperTheme, setPaperTheme] = useState<PaperTheme>('sepia');
    const [fontSize, setFontSize] = useState<number>(17);

    // Slides state
    const [slideIdx, setSlideIdx] = useState(0);
    const [showNotes, setShowNotes] = useState(true);
    const [showSlideGrid, setShowSlideGrid] = useState(false);

    useEffect(() => {
        const nextTab = (['flipbook', 'text', 'docx', 'slides'].includes(searchParams.get('tab') || '')
            ? searchParams.get('tab')
            : 'flipbook') as ReaderTab;
        setTab(nextTab);
    }, [searchParams]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        setExtras(null);
        setSlideIdx(0);
        setShowSlideGrid(false);
        setZoom(100);

        const id = String(chNum).padStart(2, '0');
        fetch(`/book/ch${id}/extras.json`)
            .then(async res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((data: ChapterExtras) => {
                if (cancelled) return;
                setExtras(data);
                const saved = loadBookmark(chNum);
                const clamped = Math.min(saved, Math.max(0, (data.pages?.length || 1) - 1));
                setPageIdx(clamped);
                setJumpInput(String(clamped + 1));
                setLoading(false);
            })
            .catch(err => {
                if (cancelled) return;
                setError(`Could not load Chapter ${chNum} book assets (${err?.message || err}).`);
                setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [chNum]);

    const pages = extras?.pages || [];
    const totalPages = pages.length;

    // Preload adjacent flipbook images for instant turns
    useEffect(() => {
        if (!pages.length) return;
        for (let offset = -2; offset <= 4; offset++) {
            const p = pages[pageIdx + offset];
            if (p) {
                const img = new Image();
                img.src = p.url;
            }
        }
        saveBookmark(chNum, pageIdx);
        setJumpInput(String(pageIdx + 1));
    }, [pageIdx, pages, chNum]);

    // Determine visible spread (cover sits solo on index 0 in double-page mode, like a real book!)
    const visibleIndices = useMemo(() => {
        if (totalPages === 0) return [];
        if (spreadMode === 'single' || pageIdx === 0) return [pageIdx];
        // Normalize spread pairs so (1,2), (3,4), ... stay aligned
        const left = pageIdx % 2 === 1 ? pageIdx : Math.max(1, pageIdx - 1);
        return left + 1 < totalPages ? [left, left + 1] : [left];
    }, [pageIdx, spreadMode, totalPages]);

    const goNext = useCallback(() => {
        if (!totalPages) return;
        const step = spreadMode === 'double' && pageIdx > 0 ? 2 : 1;
        const next = Math.min(totalPages - 1, pageIdx + step);
        if (next !== pageIdx) {
            setTurnDir('next');
            setPageIdx(next);
        }
    }, [pageIdx, spreadMode, totalPages]);

    const goPrev = useCallback(() => {
        if (!totalPages) return;
        const step = spreadMode === 'double' && pageIdx > 2 ? 2 : pageIdx === 2 && spreadMode === 'double' ? 1 : 1;
        const prev = Math.max(0, pageIdx - step);
        if (prev !== pageIdx) {
            setTurnDir('prev');
            setPageIdx(prev);
        }
    }, [pageIdx, spreadMode, totalPages]);

    const slides = extras?.pptx?.slides || [];

    // Keyboard navigation for Flipbook & Slides
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
            if (tab === 'flipbook') {
                if (e.key === 'ArrowRight' || e.key === 'PageDown') {
                    e.preventDefault();
                    goNext();
                } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
                    e.preventDefault();
                    goPrev();
                }
            } else if (tab === 'slides' && slides.length) {
                if (e.key === 'ArrowRight') setSlideIdx(s => Math.min(slides.length - 1, s + 1));
                else if (e.key === 'ArrowLeft') setSlideIdx(s => Math.max(0, s - 1));
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [tab, goNext, goPrev, slides.length]);

    // Sync fullscreen state
    useEffect(() => {
        const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', handler);
        return () => document.removeEventListener('fullscreenchange', handler);
    }, []);

    const toggleFullscreen = () => {
        if (!stageRef.current) return;
        if (!document.fullscreenElement) {
            stageRef.current.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    const switchTab = (next: ReaderTab) => {
        setTab(next);
        setSearchParams(next === 'flipbook' ? {} : { tab: next }, { replace: true });
    };

    const jumpToBookPage = (bp: number | null) => {
        if (bp === null) return;
        const found = pages.findIndex(p => p.bookPage === bp);
        if (found >= 0) {
            setTurnDir(found > pageIdx ? 'next' : 'prev');
            setPageIdx(found);
            switchTab('flipbook');
        }
    };

    const themeClasses: Record<PaperTheme, string> = {
        dark: 'bg-slate-900 text-slate-100 border-slate-700',
        sepia: 'bg-[#f4ebd9] text-[#2c2218] border-[#d6c7a9]',
        light: 'bg-white text-slate-900 border-slate-200',
    };

    const handleJumpSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const num = parseInt(jumpInput, 10);
        if (!Number.isInteger(num)) return;
        // Support entering either sheet number (1..totalPages) or printed book page!
        const byBookPage = pages.findIndex(p => p.bookPage === num);
        if (byBookPage >= 0) {
            setPageIdx(byBookPage);
        } else {
            setPageIdx(Math.min(totalPages - 1, Math.max(0, num - 1)));
        }
    };

    const currentSlide = slides[slideIdx];
    const animClass = turnDir === 'next' ? 'animate-page-next' : turnDir === 'prev' ? 'animate-page-prev' : '';
    const chapterMedia = getChapterMedia(chNum);

    return (
        <div className="max-w-7xl mx-auto space-y-5 pb-20">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs font-medium"
                    >
                        <ArrowLeft size={14} /> Dashboard
                    </Link>
                    <select
                        aria-label="Select chapter book"
                        value={chNum}
                        onChange={e => navigate(`/book/${e.target.value}${tab !== 'flipbook' ? `?tab=${tab}` : ''}`)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-amber-500 max-w-[290px]"
                    >
                        {chaptersData.chapters.map(c => (
                            <option key={c.chapter} value={c.chapter}>
                                Ch {c.chapter}: {c.theme} ({c.bookPageRange})
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to={`/lesson/${chNum}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/30 text-indigo-200 text-xs font-bold"
                    >
                        <Layers size={13} /> Summary & Notes
                    </Link>
                    <Link
                        to={`/quiz/${chNum}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-bold"
                    >
                        <Target size={13} /> Chapter {chNum} Quiz
                    </Link>
                </div>
            </div>

            {/* Header + 4-Mode Switcher */}
            <div className="relative overflow-hidden bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <img
                    src={chapterMedia.bannerUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-15 pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-950/90 pointer-events-none" />
                <div className="relative flex items-center gap-3.5">
                    <img
                        src={chapterMedia.iconUrl}
                        alt={`Chapter ${chNum} icon`}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl shadow-xl flex-shrink-0"
                    />
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                Chapter {chNum} Book Reader
                            </span>
                            {extras?.pageRange && (
                                <span className="text-[11px] text-slate-300 bg-slate-800/90 px-2.5 py-0.5 rounded-full">
                                    {extras.pageRange} • {totalPages} scanned pages
                                </span>
                            )}
                        </div>
                        <h1 className="text-xl sm:text-2xl font-black text-white font-cinzel">
                            {extras?.title || chaptersData.chapters[chNum - 1]?.theme}
                        </h1>
                    </div>
                </div>

                <div className="relative flex flex-wrap items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
                    {(
                        [
                            { id: 'flipbook', label: 'Flipbook', icon: BookOpen },
                            { id: 'text', label: 'Readable Text', icon: ScrollText },
                            { id: 'docx', label: 'Word Notes', icon: FileText },
                            { id: 'slides', label: `Slides (${extras?.pptx?.slideCount || 0})`, icon: Presentation },
                        ] as const
                    ).map(t => {
                        const Icon = t.icon;
                        const active = tab === t.id;
                        return (
                            <button
                                key={t.id}
                                onClick={() => switchTab(t.id)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                                    active
                                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 shadow-md'
                                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                                }`}
                            >
                                <Icon size={14} />
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {loading && (
                <div className="flex flex-col items-center justify-center py-28 gap-3">
                    <div className="animate-spin w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full" />
                    <p className="text-sm text-slate-400">Opening Chapter {chNum} book…</p>
                </div>
            )}

            {error && !loading && (
                <div className="bg-rose-950/40 border border-rose-500/30 rounded-2xl p-8 text-center text-rose-200">
                    {error}
                </div>
            )}

            {/* === MODE 1: INTERACTIVE FLIPBOOK === */}
            {!loading && extras && tab === 'flipbook' && (
                <div
                    ref={stageRef}
                    className={`space-y-4 ${isFullscreen ? 'bg-[#080b14] p-4 sm:p-6 overflow-auto h-screen' : ''}`}
                >
                    {/* Flipbook Toolbar */}
                    <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <button
                                onClick={goPrev}
                                disabled={pageIdx === 0}
                                aria-label="Previous page"
                                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5 text-xs text-slate-300">
                                <input
                                    type="text"
                                    value={jumpInput}
                                    onChange={e => setJumpInput(e.target.value)}
                                    aria-label="Jump to page number"
                                    className="w-12 text-center bg-slate-950 border border-slate-700 rounded-md py-1 text-white font-bold"
                                />
                                <span>/ {totalPages}</span>
                                <span className="hidden sm:inline text-amber-300 font-semibold ml-1">
                                    ({pages[visibleIndices[0]]?.label}
                                    {visibleIndices.length === 2 ? ` – ${pages[visibleIndices[1]]?.label}` : ''})
                                </span>
                            </form>
                            <button
                                onClick={goNext}
                                disabled={visibleIndices[visibleIndices.length - 1] >= totalPages - 1}
                                aria-label="Next page"
                                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                onClick={() => setSpreadMode(m => (m === 'double' ? 'single' : 'double'))}
                                title={spreadMode === 'double' ? 'Switch to single page' : 'Switch to two-page spread'}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium"
                            >
                                {spreadMode === 'double' ? <Columns size={14} /> : <Square size={14} />}
                                {spreadMode === 'double' ? '2-Page' : '1-Page'}
                            </button>
                            <button
                                onClick={() => setZoom(z => Math.max(75, z - 25))}
                                aria-label="Zoom out"
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                            >
                                <ZoomOut size={15} />
                            </button>
                            <span className="text-xs text-slate-300 w-10 text-center font-mono">{zoom}%</span>
                            <button
                                onClick={() => setZoom(z => Math.min(175, z + 25))}
                                aria-label="Zoom in"
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                            >
                                <ZoomIn size={15} />
                            </button>
                            <button
                                onClick={() => setShowThumbs(s => !s)}
                                title="Toggle thumbnail strip"
                                className={`p-1.5 rounded-lg border text-xs ${
                                    showThumbs
                                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                        : 'bg-slate-800 border-slate-700 text-slate-300'
                                }`}
                            >
                                <Grid size={15} />
                            </button>
                            <button
                                onClick={toggleFullscreen}
                                title="Toggle fullscreen"
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                            >
                                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                            </button>
                        </div>
                    </div>

                    {/* 3D Flipbook Spread Stage */}
                    <div
                        className="flipbook-stage relative bg-gradient-to-b from-slate-900/90 via-[#151822] to-slate-950 border border-slate-800 rounded-3xl p-4 sm:p-8 overflow-x-auto flex justify-center min-h-[540px] shadow-2xl"
                        onTouchStart={e => {
                            touchStartX.current = e.touches[0].clientX;
                        }}
                        onTouchEnd={e => {
                            if (touchStartX.current === null) return;
                            const dx = e.changedTouches[0].clientX - touchStartX.current;
                            touchStartX.current = null;
                            if (dx < -45) goNext();
                            else if (dx > 45) goPrev();
                        }}
                    >
                        <div
                            key={`${chNum}-${visibleIndices.join('-')}-${spreadMode}`}
                            className={`flex items-start justify-center gap-0 transition-all duration-300 ${animClass}`}
                            style={{ width: `${zoom}%`, maxWidth: zoom === 100 ? (visibleIndices.length === 2 ? '1060px' : '560px') : 'none' }}
                        >
                            {visibleIndices.map((idx, slot) => {
                                const pg = pages[idx];
                                const isLeft = visibleIndices.length === 2 && slot === 0;
                                const isRight = visibleIndices.length === 2 && slot === 1;
                                return (
                                    <div
                                        key={pg.url}
                                        onClick={() => {
                                            if (isLeft) goPrev();
                                            else if (isRight) goNext();
                                        }}
                                        title={isLeft ? 'Click to flip back' : isRight ? 'Click to flip forward' : pg.label}
                                        className={`relative bg-[#faf6ee] shadow-2xl overflow-hidden flex-1 cursor-pointer select-none ${
                                            visibleIndices.length === 2
                                                ? isLeft
                                                    ? 'rounded-l-xl border-r border-slate-400/50'
                                                    : 'rounded-r-xl border-l border-slate-400/40'
                                                : 'rounded-xl'
                                        }`}
                                    >
                                        <img
                                            src={pg.url}
                                            alt={`Chapter ${chNum} ${pg.label}`}
                                            className="w-full h-auto block"
                                            draggable={false}
                                        />
                                        {/* Subtle center spine shadow for authentic open-book depth */}
                                        {isLeft && (
                                            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black/25 via-black/10 to-transparent" />
                                        )}
                                        {isRight && (
                                            <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-black/25 via-black/10 to-transparent" />
                                        )}
                                        <div className="absolute bottom-2 right-2 bg-slate-900/75 text-white text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur">
                                            {pg.label}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Floating Side Turn Arrows */}
                        <button
                            onClick={goPrev}
                            disabled={pageIdx === 0}
                            aria-label="Turn to previous page"
                            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/80 hover:bg-amber-500 hover:text-slate-900 disabled:opacity-25 text-white border border-slate-700 items-center justify-center shadow-lg transition-all"
                        >
                            <ChevronLeft size={20} />
                        </button>
                        <button
                            onClick={goNext}
                            disabled={visibleIndices[visibleIndices.length - 1] >= totalPages - 1}
                            aria-label="Turn to next page"
                            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/80 hover:bg-amber-500 hover:text-slate-900 disabled:opacity-25 text-white border border-slate-700 items-center justify-center shadow-lg transition-all"
                        >
                            <ChevronRight size={20} />
                        </button>
                    </div>

                    <p className="text-center text-xs text-slate-500">
                        Use ← / → arrow keys, swipe on mobile, or click the left/right page to turn. Progress is bookmarked automatically.
                    </p>

                    {/* Thumbnail Strip */}
                    {showThumbs && (
                        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3 flex gap-2.5 overflow-x-auto">
                            {pages.map((p, i) => {
                                const isActive = visibleIndices.includes(i);
                                return (
                                    <button
                                        key={p.url}
                                        onClick={() => {
                                            setTurnDir(i > pageIdx ? 'next' : 'prev');
                                            setPageIdx(i);
                                        }}
                                        className={`flex-shrink-0 w-16 rounded-lg overflow-hidden border-2 transition-all ${
                                            isActive
                                                ? 'border-amber-400 scale-105 shadow-lg shadow-amber-500/20'
                                                : 'border-slate-700 opacity-65 hover:opacity-100'
                                        }`}
                                    >
                                        <img src={p.url} alt={p.label} className="w-full h-20 object-cover bg-white" loading="lazy" />
                                        <div className="text-[9px] font-bold bg-slate-950 text-slate-200 py-0.5 truncate px-1">
                                            {p.isDivider ? 'Cover' : p.bookPage ?? i + 1}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* === MODE 2: READABLE TEXT E-READER === */}
            {!loading && extras && tab === 'text' && (
                <div className="space-y-4">
                    <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs">
                            <span className="text-slate-400 font-semibold">Theme:</span>
                            {(['sepia', 'light', 'dark'] as PaperTheme[]).map(t => (
                                <button
                                    key={t}
                                    onClick={() => setPaperTheme(t)}
                                    className={`px-3 py-1 rounded-lg capitalize font-semibold border ${
                                        paperTheme === t
                                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                            : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                    }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                            <span className="text-slate-400 font-semibold">Font:</span>
                            <button
                                onClick={() => setFontSize(s => Math.max(14, s - 2))}
                                className="px-2.5 py-1 rounded bg-slate-800 text-white font-bold"
                            >
                                A-
                            </button>
                            <span className="font-mono text-slate-300">{fontSize}px</span>
                            <button
                                onClick={() => setFontSize(s => Math.min(24, s + 2))}
                                className="px-2.5 py-1 rounded bg-slate-800 text-white font-bold"
                            >
                                A+
                            </button>
                        </div>
                    </div>

                    <div className={`max-w-3xl mx-auto rounded-3xl border shadow-2xl p-6 sm:p-10 space-y-10 ${themeClasses[paperTheme]}`}>
                        <div className="text-center border-b border-current/15 pb-6 space-y-2">
                            <p className="text-xs font-bold uppercase tracking-[0.25em] opacity-70">
                                Strategic Lessons from Mahābhārata • Chapter {chNum}
                            </p>
                            <h2 className="text-3xl font-black font-cinzel">{extras.title}</h2>
                            {extras.pageRange && <p className="text-xs opacity-65">Book {extras.pageRange}</p>}
                        </div>

                        {extras.readablePages.map((rp, i) => (
                            <article key={i} className="space-y-4 border-b border-current/10 pb-8 last:border-b-0">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wider opacity-65">
                                        {rp.bookPage ? `Book Page ${rp.bookPage}` : `Section ${i + 1}`}
                                    </span>
                                    {rp.bookPage && (
                                        <button
                                            onClick={() => jumpToBookPage(rp.bookPage)}
                                            className="text-xs font-semibold underline underline-offset-2 opacity-75 hover:opacity-100"
                                        >
                                            View scanned page →
                                        </button>
                                    )}
                                </div>
                                {rp.headings?.length > 0 && (
                                    <h3 className="text-lg font-bold">{rp.headings[0]}</h3>
                                )}
                                <div
                                    className="whitespace-pre-line leading-relaxed font-serif"
                                    style={{ fontSize: `${fontSize}px`, lineHeight: 1.8 }}
                                >
                                    {rp.text}
                                </div>
                                {rp.slokas?.length > 0 && (
                                    <blockquote className="border-l-4 border-amber-500/60 pl-4 py-2 italic opacity-90 whitespace-pre-line text-sm">
                                        {rp.slokas.join('\n')}
                                    </blockquote>
                                )}
                                {rp.footnotes?.length > 0 && (
                                    <div className="text-xs opacity-70 pt-2 space-y-1 border-t border-dashed border-current/15">
                                        {rp.footnotes.map((fn, fi) => (
                                            <p key={fi}>{fn}</p>
                                        ))}
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                </div>
            )}

            {/* === MODE 3: WORD REVISION NOTES (DOCX) === */}
            {!loading && extras && tab === 'docx' && (
                <div className="max-w-4xl mx-auto space-y-6">
                    <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                <FileText size={18} className="text-indigo-400" />
                                {extras.docx?.filename?.replace(/_/g, ' ') || `Chapter ${chNum} Revision Notes`}
                            </h2>
                            <p className="text-xs text-slate-400">
                                {extras.docx?.wordCount || 0} words • {extras.docx?.sections.length || 0} sections • {extras.docx?.tables.length || 0} structured tables
                            </p>
                        </div>
                        {extras.downloads.docxUrl && (
                            <a
                                href={extras.downloads.docxUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                            >
                                <Download size={14} /> Download .docx
                            </a>
                        )}
                    </div>

                    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
                        {extras.docx?.sections.map((sec, si) => (
                            <section key={si} className="space-y-2">
                                {sec.heading !== 'Header' && (
                                    <h3
                                        className={
                                            sec.level === 1
                                                ? 'text-lg font-black text-amber-400 border-b border-slate-800 pb-2 pt-3'
                                                : 'text-sm font-bold text-indigo-300 pt-2'
                                        }
                                    >
                                        {sec.heading}
                                    </h3>
                                )}
                                <ul className="space-y-1.5">
                                    {sec.items.map((item, ii) => (
                                        <li key={ii} className="text-sm text-slate-200 leading-relaxed pl-3 border-l border-slate-700">
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>

                    {extras.docx?.tables && extras.docx.tables.length > 0 && (
                        <div className="space-y-4">
                            <h3 className="text-sm font-bold uppercase tracking-widest text-amber-400">
                                Revision Tables & Frameworks ({extras.docx.tables.length})
                            </h3>
                            {extras.docx.tables.map((tbl, ti) => (
                                <div key={ti} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-slate-950/70 text-xs uppercase text-amber-300">
                                                <tr>
                                                    {tbl[0]?.map((h, hi) => (
                                                        <th key={hi} className="px-4 py-3 font-bold">
                                                            {h}
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800">
                                                {tbl.slice(1).map((row, ri) => (
                                                    <tr key={ri} className="hover:bg-slate-800/40">
                                                        {row.map((cell, ci) => (
                                                            <td key={ci} className="px-4 py-3 text-slate-200 align-top">
                                                                {cell}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* === MODE 4: TEACHING SLIDES (PPT) === */}
            {!loading && extras && tab === 'slides' && (
                <div className="max-w-5xl mx-auto space-y-4">
                    <div className="bg-slate-900 border border-purple-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-base font-bold text-white flex items-center gap-2">
                                <Presentation size={17} className="text-purple-400" />
                                Chapter {chNum} Teaching Deck ({slides.length} slides)
                            </h2>
                            <p className="text-[11px] text-slate-400">{extras.pptx?.filename?.replace(/_/g, ' ')}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                onClick={() => setShowNotes(s => !s)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                    showNotes
                                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                        : 'bg-slate-800 border-slate-700 text-slate-300'
                                }`}
                            >
                                <StickyNote size={13} /> Notes
                            </button>
                            <button
                                onClick={() => setShowSlideGrid(g => !g)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                            >
                                <Grid size={13} /> {showSlideGrid ? 'Slide View' : 'All Slides'}
                            </button>
                            {extras.downloads.pptxUrl && (
                                <a
                                    href={extras.downloads.pptxUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold"
                                >
                                    <Download size={13} /> Download .pptx
                                </a>
                            )}
                        </div>
                    </div>

                    {showSlideGrid ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {slides.map((sl, idx) => (
                                <button
                                    key={sl.slide}
                                    onClick={() => {
                                        setSlideIdx(idx);
                                        setShowSlideGrid(false);
                                    }}
                                    className={`text-left bg-slate-900 border rounded-xl p-4 space-y-2 hover:border-amber-400 transition-colors ${
                                        idx === slideIdx ? 'border-amber-400' : 'border-slate-800'
                                    }`}
                                >
                                    <span className="text-[10px] font-bold text-amber-400 uppercase">Slide {sl.slide}</span>
                                    <p className="text-xs text-slate-200 line-clamp-5 whitespace-pre-line">{sl.text}</p>
                                </button>
                            ))}
                        </div>
                    ) : (
                        currentSlide && (
                            <div className="space-y-4">
                                <div className="min-h-[380px] bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-950 border-2 border-indigo-500/30 rounded-3xl p-6 sm:p-10 shadow-2xl flex flex-col justify-between gap-4">
                                    <div className="flex items-center justify-between text-xs text-amber-300/90 font-bold uppercase tracking-widest">
                                        <span>Ch {chNum}: {extras.title}</span>
                                        <span>Slide {currentSlide.slide} / {slides.length}</span>
                                    </div>
                                    <div className="my-auto py-4 text-slate-100 text-sm sm:text-base md:text-lg leading-relaxed whitespace-pre-line">
                                        {currentSlide.text}
                                    </div>
                                    <div className="text-[11px] text-slate-500">Strategic Lessons from Mahābhārata • ADM Teaching Deck</div>
                                </div>

                                <div className="flex items-center justify-center gap-4">
                                    <button
                                        onClick={() => setSlideIdx(s => Math.max(0, s - 1))}
                                        disabled={slideIdx === 0}
                                        className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-sm font-bold flex items-center gap-1"
                                    >
                                        <ChevronLeft size={16} /> Prev
                                    </button>
                                    <span className="text-sm font-bold text-slate-300">
                                        {slideIdx + 1} / {slides.length}
                                    </span>
                                    <button
                                        onClick={() => setSlideIdx(s => Math.min(slides.length - 1, s + 1))}
                                        disabled={slideIdx >= slides.length - 1}
                                        className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-900 text-sm font-bold flex items-center gap-1"
                                    >
                                        Next <ChevronRight size={16} />
                                    </button>
                                </div>

                                {showNotes && currentSlide.notes && (
                                    <div className="bg-slate-900 border border-amber-500/20 rounded-2xl p-5 space-y-2">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                                            <StickyNote size={13} /> Presenter / Speaker Notes
                                        </h4>
                                        <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                                            {currentSlide.notes}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )
                    )}
                </div>
            )}

            {/* Bottom Prev / Next Chapter Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-6">
                {chNum > 1 ? (
                    <Link
                        to={`/book/${chNum - 1}${tab !== 'flipbook' ? `?tab=${tab}` : ''}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-300 hover:text-white"
                    >
                        <ChevronLeft size={16} /> Chapter {chNum - 1} Book
                    </Link>
                ) : (
                    <div />
                )}
                {chNum < 15 ? (
                    <Link
                        to={`/book/${chNum + 1}${tab !== 'flipbook' ? `?tab=${tab}` : ''}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-300 hover:text-white"
                    >
                        Chapter {chNum + 1} Book <ChevronRight size={16} />
                    </Link>
                ) : (
                    <div />
                )}
            </div>
        </div>
    );
}
