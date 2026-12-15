import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
    ArrowLeft,
    ArrowRight,
    BookOpen,
    Quote,
    Bookmark,
    Target,
    AlertCircle,
    Users,
    Lightbulb,
    Zap,
    Layers,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Compass,
    FileQuestion,
    Clock,
    ShieldCheck,
    Table as TableIcon,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Mindmap from '../components/Mindmap';
import { getChapterMedia } from '../data/chapterMedia';
import { loadProgress, setLastChapter, toggleLessonComplete } from '../lib/storage';

export default function Lesson() {
    const { chapterId } = useParams();
    const chNum = Number(chapterId);
    const [data, setData] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [completed, setCompleted] = useState(false);
    const [openQA, setOpenQA] = useState<Record<number, boolean>>({});

    useEffect(() => {
        if (!chapterId || !Number.isInteger(chNum) || chNum < 1 || chNum > 15) {
            setError(`Invalid chapter number: ${chapterId}`);
            return;
        }
        setData(null);
        setError(null);
        setOpenQA({});
        window.scrollTo({ top: 0, behavior: 'smooth' });

        const id = String(chNum).padStart(2, '0');
        import(`../data/lessons/ch${id}.json`)
            .then(mod => {
                setData(mod.default);
                setLastChapter(chNum);
                setCompleted(loadProgress().completedLessons.includes(chNum));
            })
            .catch(err => setError(`Could not load Chapter ${chapterId}. (${err.message})`));
    }, [chapterId, chNum]);

    const handleToggleComplete = () => {
        const next = toggleLessonComplete(chNum);
        setCompleted(next);
    };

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

    if (!data) {
        return (
            <div className="flex items-center justify-center py-24">
                <div className="animate-spin w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    const mdClasses =
        '[&_strong]:text-white [&_em]:text-amber-200/90 [&_p]:m-0 [&_code]:bg-slate-800 [&_code]:px-1 [&_code]:rounded';

    const navChips = [
        { id: 'sec-summary', label: 'Detailed Summary' },
        { id: 'sec-highlights', label: 'Highlights' },
        { id: 'sec-takeaways', label: 'Key Takeaways' },
        { id: 'sec-points', label: 'Point-by-Point' },
        { id: 'sec-mindmap', label: 'Concept Map' },
        data.content_blocks?.length ? { id: 'sec-slokas', label: 'Ślokas & Concepts' } : null,
        data.key_facts?.length ? { id: 'sec-facts', label: 'Facts & Numbers' } : null,
        data.comparisons?.length ? { id: 'sec-comparisons', label: 'Comparisons' } : null,
        data.adm_takeaways?.length ? { id: 'sec-adm', label: 'ADM Takeaways' } : null,
        data.glossary?.length ? { id: 'sec-glossary', label: 'Glossary' } : null,
        data.exam_practice?.length ? { id: 'sec-practice', label: 'Exam Practice' } : null,
    ].filter(Boolean) as { id: string; label: string }[];

    const media = getChapterMedia(data.chapter || chNum);

    return (
        <div className="max-w-4xl mx-auto space-y-10 pb-28">
            {/* Top Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-medium"
                >
                    <ArrowLeft size={16} /> Back to Dashboard
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to={`/book/${chNum}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition-all"
                    >
                        <BookOpen size={13} /> Open Flipbook & Slides
                    </Link>
                    <button
                        onClick={handleToggleComplete}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                            completed
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-emerald-500/50 hover:text-white'
                        }`}
                    >
                        <CheckCircle2 size={14} />
                        {completed ? 'Completed' : 'Mark as Read'}
                    </button>
                </div>
            </div>

            {/* Chapter Header with Real Artwork Hero */}
            <header id="sec-summary" className="space-y-5 border-b border-slate-800 pb-8">
                <div className="relative rounded-3xl overflow-hidden border border-amber-500/25 shadow-2xl bg-slate-950">
                    <img
                        src={media.bannerUrl}
                        alt={media.alt}
                        className="w-full h-56 sm:h-72 object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080b14] via-[#080b14]/55 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="flex items-end gap-4">
                            <img
                                src={media.iconUrl}
                                alt={`Chapter ${data.chapter} icon`}
                                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shadow-2xl flex-shrink-0"
                            />
                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-amber-300 border border-amber-400/35 bg-slate-950/75 backdrop-blur px-3 py-0.5 rounded-full tracking-widest uppercase">
                                        Chapter {data.chapter}
                                    </span>
                                    {data.book_page_range && (
                                        <span className="text-xs font-semibold text-emerald-300 bg-slate-950/75 backdrop-blur border border-emerald-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                            <ShieldCheck size={12} /> Book {data.book_page_range}
                                        </span>
                                    )}
                                    {data.domain && (
                                        <span className="text-xs font-semibold text-indigo-300 bg-slate-950/75 backdrop-blur border border-indigo-500/30 px-2.5 py-0.5 rounded-full">
                                            {data.domain}
                                        </span>
                                    )}
                                    {data.estimated_read_minutes && (
                                        <span className="text-xs text-slate-300 bg-slate-950/70 px-2 py-0.5 rounded-full flex items-center gap-1">
                                            <Clock size={12} /> ~{data.estimated_read_minutes} min
                                        </span>
                                    )}
                                </div>
                                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white font-cinzel leading-tight drop-shadow-lg">
                                    {data.theme}
                                </h1>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 -mt-2 px-1">
                    <span>Artwork: <em className="text-slate-300">{media.title}</em></span>
                    <a
                        href={media.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-300/80 hover:text-amber-300 hover:underline"
                    >
                        {media.credit} • {media.license}
                    </a>
                </div>
                <p className="text-slate-300 text-base leading-relaxed">{data.abstract}</p>

                {/* Quick Jump Chips */}
                <div className="flex flex-wrap gap-1.5 pt-2">
                    {navChips.map(chip => (
                        <a
                            key={chip.id}
                            href={`#${chip.id}`}
                            className="text-xs font-medium px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors"
                        >
                            {chip.label}
                        </a>
                    ))}
                </div>

                {data.detailed_summary?.overview ? (
                    <div className="mt-4 bg-slate-900/90 p-6 rounded-2xl border border-amber-500/25 shadow-xl space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
                                <Lightbulb size={15} /> Complete Chapter Summary
                            </div>
                            {data.book_page_range && (
                                <span className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full font-semibold">
                                    Book {data.book_page_range}
                                </span>
                            )}
                        </div>
                        <div className="space-y-4">
                            <div className="bg-slate-950/60 border-l-2 border-amber-400 rounded-r-xl p-4 space-y-1.5">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">1. Overview & Thesis</h3>
                                <div className={`text-slate-200 text-sm leading-relaxed space-y-2 ${mdClasses}`}>
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.detailed_summary.overview}</ReactMarkdown>
                                </div>
                            </div>
                            {data.detailed_summary.core_narrative && (
                                <div className="bg-slate-950/60 border-l-2 border-indigo-400 rounded-r-xl p-4 space-y-1.5">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">2. Core Narrative, Arguments & Examples</h3>
                                    <div className={`text-slate-200 text-sm leading-relaxed space-y-2 whitespace-pre-wrap ${mdClasses}`}>
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.detailed_summary.core_narrative}</ReactMarkdown>
                                    </div>
                                </div>
                            )}
                            {data.detailed_summary.resolution_and_message && (
                                <div className="bg-slate-950/60 border-l-2 border-emerald-400 rounded-r-xl p-4 space-y-1.5">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">3. Resolution & Core Message</h3>
                                    <div className={`text-slate-200 text-sm leading-relaxed space-y-2 ${mdClasses}`}>
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.detailed_summary.resolution_and_message}</ReactMarkdown>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ) : data.summary && (
                    <div className="mt-4 bg-slate-900/80 p-6 rounded-2xl border border-amber-500/20 shadow-lg space-y-2">
                        <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
                            <Lightbulb size={15} /> Complete Executive Summary
                        </div>
                        <div className="text-slate-200 text-sm leading-relaxed space-y-3 whitespace-pre-wrap">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.summary}</ReactMarkdown>
                        </div>
                    </div>
                )}
            </header>

            {/* Detailed Chapter Highlights */}
            {(data.detailed_highlights?.length > 0 || data.highlights?.length > 0) && (
                <section id="sec-highlights" className="bg-gradient-to-br from-slate-900 to-slate-800/40 rounded-2xl border border-amber-500/20 p-6 space-y-4 scroll-mt-20">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                            <Zap size={15} /> Detailed Chapter Highlights
                        </h2>
                        <span className="text-xs font-semibold text-amber-300/90 bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 rounded-full">
                            {data.detailed_highlights?.length || data.highlights.length} Key Points
                        </span>
                    </div>
                    {data.detailed_highlights?.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {data.detailed_highlights.map((h: any, i: number) => (
                                <div key={i} className="bg-slate-950/70 border border-slate-800 hover:border-amber-500/40 transition-colors rounded-xl p-4 space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="font-bold text-white text-sm flex items-start gap-2 leading-snug">
                                            <span className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black flex items-center justify-center flex-shrink-0 mt-0.5">
                                                {i + 1}
                                            </span>
                                            <span>{h.title}</span>
                                        </h3>
                                        {h.book_page && (
                                            <span className="text-[10px] font-semibold text-amber-300 bg-slate-800 px-2 py-0.5 rounded-full flex-shrink-0">
                                                {h.book_page}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-300 leading-relaxed pl-7">{h.detail}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <ul className="space-y-2.5">
                            {data.highlights.map((h: string, i: number) => (
                                <li key={i} className="flex items-start gap-3 text-slate-200 text-sm leading-relaxed">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 flex-shrink-0" />
                                    <span className={mdClasses}>
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{h}</ReactMarkdown>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}

            {/* Key Takeaways */}
            {data.key_takeaways?.length > 0 && (
                <section id="sec-takeaways" className="bg-gradient-to-br from-emerald-950/40 to-slate-900 rounded-2xl border border-emerald-500/30 p-6 space-y-4 scroll-mt-20">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-2">
                            <CheckCircle2 size={15} /> Key Takeaways & Practical Application
                        </h2>
                        <span className="text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                            {data.key_takeaways.length} Takeaways
                        </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {data.key_takeaways.map((kt: any, i: number) => (
                            <div key={i} className="bg-slate-950/75 border border-emerald-500/20 rounded-xl p-4 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <h3 className="font-bold text-emerald-200 text-sm leading-snug">{kt.title}</h3>
                                    {kt.book_page && (
                                        <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full flex-shrink-0">
                                            {kt.book_page}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-200 leading-relaxed">{kt.takeaway}</p>
                                {kt.practical_action && (
                                    <p className="text-[11px] text-amber-200/90 bg-amber-500/5 border border-amber-500/15 rounded-lg px-2.5 py-1.5 leading-snug">
                                        <strong className="text-amber-300">Apply:</strong> {kt.practical_action}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Learning Objectives */}
            {data.objectives?.length > 0 && (
                <section className="bg-slate-900/80 rounded-2xl border border-indigo-500/20 p-6">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-indigo-400 flex items-center gap-2 mb-4">
                        <Target size={14} /> Learning Objectives
                    </h2>
                    <ul className="space-y-2.5">
                        {data.objectives.map((obj: string, i: number) => (
                            <li key={i} className="flex items-start gap-3 text-slate-200 text-sm leading-relaxed">
                                <span className="flex-shrink-0 w-5 h-5 rounded-lg bg-indigo-500/20 text-indigo-300 text-xs flex items-center justify-center font-bold mt-0.5">
                                    {i + 1}
                                </span>
                                <span>{obj}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {/* Character / Text Spotlight */}
            {data.characters?.length > 0 && (
                <section>
                    <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2 mb-4">
                        <Users size={14} /> People, Voices & Texts in This Chapter
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {data.characters.map((c: any, i: number) => (
                            <div key={i} className="bg-slate-900 rounded-xl border border-slate-800 p-4 space-y-1.5">
                                <div className="font-bold text-white text-sm">{c.name}</div>
                                <p className="text-xs text-slate-400 leading-relaxed">{c.role}</p>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Point-by-Point In-Depth Explanation */}
            {data.point_by_point_explanation?.length > 0 && (
                <section id="sec-points" className="space-y-6 scroll-mt-20">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                        <div className="flex items-center gap-3">
                            <div className="bg-indigo-500/10 p-2.5 rounded-xl text-indigo-400 border border-indigo-500/20">
                                <Layers size={22} />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-white font-cinzel">
                                    Point-by-Point Complete Explanation
                                </h2>
                                <p className="text-xs text-slate-400">
                                    Every section, incident, argument, and citation directly from the book
                                </p>
                            </div>
                        </div>
                        <span className="text-xs font-semibold px-3 py-1 bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 rounded-full">
                            {data.point_by_point_explanation.length} Sections
                        </span>
                    </div>

                    <div className="space-y-5">
                        {data.point_by_point_explanation.map((item: any, idx: number) => (
                            <article
                                key={idx}
                                className="bg-slate-900/90 rounded-2xl border border-indigo-500/20 hover:border-indigo-500/40 transition-colors p-6 shadow-xl space-y-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-lg font-bold text-indigo-200 flex items-center gap-3">
                                        <span className="w-7 h-7 rounded-lg bg-indigo-600/30 text-indigo-300 text-xs flex items-center justify-center font-bold border border-indigo-500/30 flex-shrink-0">
                                            {idx + 1}
                                        </span>
                                        <span>{item.section_title}</span>
                                    </h3>
                                    {item.book_pages && (
                                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300 border border-slate-700">
                                            {item.book_pages}
                                        </span>
                                    )}
                                </div>
                                <ul className="space-y-3 pl-1">
                                    {item.points?.map((pt: string, pIdx: number) => (
                                        <li
                                            key={pIdx}
                                            className="flex items-start gap-3 text-slate-200 text-sm leading-relaxed"
                                        >
                                            <CheckCircle2
                                                size={16}
                                                className="text-indigo-400 mt-1 flex-shrink-0"
                                            />
                                            <div className={`flex-1 ${mdClasses}`}>
                                                <ReactMarkdown remarkPlugins={[remarkGfm]}>{pt}</ReactMarkdown>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        ))}
                    </div>
                </section>
            )}

            {/* Mindmap */}
            <div id="sec-mindmap" className="scroll-mt-20">
                <Mindmap title={`Chapter ${data.chapter} Concept Map`} chart={data.mindmap_chart} />
            </div>

            {/* Slokas & Key Concepts */}
            {data.content_blocks?.length > 0 && (
                <section id="sec-slokas" className="space-y-5 scroll-mt-20">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-indigo-300 flex items-center gap-2">
                        <Quote size={14} /> Ślokas, Quotations & Key Concepts
                    </h2>
                    {data.content_blocks.map((block: any, idx: number) => {
                        if (block.type === 'paragraph') {
                            return (
                                <p key={idx} className="text-slate-300 text-base leading-relaxed">
                                    {block.content}
                                </p>
                            );
                        }
                        if (block.type === 'sloka_translation') {
                            return (
                                <div
                                    key={idx}
                                    className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-950/60 to-slate-900 border border-indigo-500/25 p-7 shadow-xl"
                                >
                                    <Quote
                                        size={42}
                                        className="absolute -top-2 -left-2 text-indigo-500/10 rotate-180"
                                    />
                                    {block.sanskrit && (
                                        <p className="text-center font-bold text-lg text-indigo-200 mb-3 whitespace-pre-line">
                                            {block.sanskrit}
                                        </p>
                                    )}
                                    {block.english_translation && (
                                        <p className="text-center italic text-slate-200 text-base leading-relaxed">
                                            “{block.english_translation}”
                                        </p>
                                    )}
                                    {block.content && (
                                        <p className="mt-3 text-xs text-amber-300/80 text-center font-medium">
                                            {block.content}
                                        </p>
                                    )}
                                </div>
                            );
                        }
                        if (block.type === 'key_concept') {
                            return (
                                <div
                                    key={idx}
                                    className="flex gap-4 p-5 rounded-xl bg-amber-500/5 border border-amber-500/20"
                                >
                                    <Lightbulb size={20} className="text-amber-400 flex-shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                        <p className="text-xs font-bold text-amber-400 uppercase tracking-widest">
                                            {block.title || 'Key Concept'}
                                        </p>
                                        <div className={`text-slate-200 text-sm leading-relaxed ${mdClasses}`}>
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                {block.content}
                                            </ReactMarkdown>
                                        </div>
                                    </div>
                                </div>
                            );
                        }
                        return null;
                    })}
                </section>
            )}

            {/* Numbers & Key Facts */}
            {data.key_facts?.length > 0 && (
                <section id="sec-facts" className="space-y-4 scroll-mt-20">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-cyan-400 flex items-center gap-2">
                        <Zap size={14} /> Numbers, Facts & Texts
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {data.key_facts.map((f: any, i: number) => (
                            <div
                                key={i}
                                className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1"
                            >
                                <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                                    {f.label}
                                </div>
                                <div className="text-sm text-slate-200 leading-relaxed">{f.value}</div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Comparison Tables */}
            {data.comparisons?.length > 0 && (
                <section id="sec-comparisons" className="space-y-5 scroll-mt-20">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                        <TableIcon size={14} /> Comparisons & Frameworks
                    </h2>
                    {data.comparisons.map((tbl: any, ti: number) => (
                        <div
                            key={ti}
                            className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden"
                        >
                            {tbl.title && (
                                <div className="px-5 py-3 bg-slate-800/70 border-b border-slate-700 font-bold text-white text-sm">
                                    {tbl.title}
                                </div>
                            )}
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    {tbl.headers?.length > 0 && (
                                        <thead className="bg-slate-950/60 text-xs uppercase text-amber-300">
                                            <tr>
                                                {tbl.headers.map((h: string, hi: number) => (
                                                    <th key={hi} className="px-4 py-3 font-bold">
                                                        {h}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                    )}
                                    <tbody className="divide-y divide-slate-800">
                                        {tbl.rows?.map((row: string[], ri: number) => (
                                            <tr key={ri} className="hover:bg-slate-800/40">
                                                {row.map((cell: string, ci: number) => (
                                                    <td
                                                        key={ci}
                                                        className={`px-4 py-3 text-slate-200 align-top ${
                                                            ci === 0 ? 'font-semibold text-white' : ''
                                                        }`}
                                                    >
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
                </section>
            )}

            {/* Strategic ADM Takeaways */}
            {data.adm_takeaways?.length > 0 && (
                <section id="sec-adm" className="bg-gradient-to-br from-emerald-950/30 to-slate-900 rounded-2xl border border-emerald-500/25 p-6 space-y-4 scroll-mt-20">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-2">
                        <Compass size={15} /> Adaptive Decision-Making (ADM) Takeaways
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {data.adm_takeaways.map((t: any, i: number) => (
                            <div key={i} className="bg-slate-900/80 border border-emerald-500/20 rounded-xl p-4 space-y-1.5">
                                <h3 className="font-bold text-emerald-200 text-sm">{t.principle}</h3>
                                <p className="text-xs text-slate-300 leading-relaxed">{t.application}</p>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Glossary */}
            {data.glossary?.length > 0 && (
                <section id="sec-glossary" className="bg-slate-900/60 rounded-2xl p-6 border border-slate-800 scroll-mt-20">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-purple-400 flex items-center gap-2 mb-5">
                        <Bookmark size={14} /> Sanskrit & Key Glossary ({data.glossary.length})
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {data.glossary.map((item: any, i: number) => (
                            <div key={i} className="border-l-2 border-purple-500/50 pl-4 space-y-1">
                                <h4 className="font-bold text-purple-200 font-cinzel text-sm">{item.term}</h4>
                                <p className="text-xs text-slate-200 leading-relaxed">{item.definition}</p>
                                {item.context && (
                                    <p className="text-[11px] text-slate-400 italic">{item.context}</p>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Exam Practice Q&A */}
            {data.exam_practice?.length > 0 && (
                <section id="sec-practice" className="space-y-3 scroll-mt-20">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-rose-400 flex items-center gap-2 mb-2">
                        <FileQuestion size={15} /> Exam Practice Questions & Model Answers
                    </h2>
                    {data.exam_practice.map((qa: any, i: number) => {
                        const isOpen = Boolean(openQA[i]);
                        return (
                            <div
                                key={i}
                                className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden"
                            >
                                <button
                                    onClick={() => setOpenQA(prev => ({ ...prev, [i]: !prev[i] }))}
                                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 hover:bg-slate-800/50 transition-colors"
                                >
                                    <span className="font-semibold text-white text-sm">{qa.question}</span>
                                    {isOpen ? (
                                        <ChevronUp size={16} className="text-slate-400 flex-shrink-0" />
                                    ) : (
                                        <ChevronDown size={16} className="text-slate-400 flex-shrink-0" />
                                    )}
                                </button>
                                {isOpen && (
                                    <div className="px-5 pb-4 pt-1 border-t border-slate-800 text-sm text-slate-300 leading-relaxed">
                                        {qa.answer}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </section>
            )}

            {/* Chapter Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-8 pb-6">
                {chNum > 1 ? (
                    <Link
                        to={`/lesson/${chNum - 1}`}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-all"
                    >
                        <ArrowLeft size={16} /> Previous: Chapter {chNum - 1}
                    </Link>
                ) : (
                    <div />
                )}

                <Link
                    to={`/review?chapter=${chNum}`}
                    className="px-4 py-2.5 rounded-xl bg-indigo-950/60 border border-indigo-500/30 text-sm font-semibold text-indigo-300 hover:bg-indigo-900/50 transition-colors"
                >
                    Drill Chapter {chNum} Flashcards
                </Link>

                {chNum < 15 ? (
                    <Link
                        to={`/lesson/${chNum + 1}`}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-all"
                    >
                        Next: Chapter {chNum + 1} <ArrowRight size={16} />
                    </Link>
                ) : (
                    <div />
                )}
            </div>

            {/* Sticky CTA */}
            <div className="fixed bottom-0 left-0 right-0 p-3.5 bg-[#080b14]/95 backdrop-blur-xl border-t border-white/5 flex justify-center z-40">
                <Link
                    to={`/quiz/${chNum}`}
                    className="flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-900 font-black py-3 px-10 rounded-xl shadow-lg shadow-amber-500/25 transition-all hover:scale-105 active:scale-95"
                >
                    <Target size={18} /> Start Chapter {data.chapter} Verified Quiz
                </Link>
            </div>
        </div>
    );
}
