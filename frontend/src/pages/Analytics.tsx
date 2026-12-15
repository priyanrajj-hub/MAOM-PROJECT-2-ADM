import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Activity,
    Target,
    Zap,
    BookOpen,
    TrendingUp,
    TrendingDown,
    Award,
    Trash2,
    ArrowRight,
} from 'lucide-react';
import chaptersData from '../data/chapters';
import { getChapterMedia } from '../data/chapterMedia';
import { clearProgress, computeStreakDays, getBestScoreByChapter, loadProgress } from '../lib/storage';

export default function Analytics() {
    const [progress, setProgress] = useState(() => loadProgress());
    const chapters = chaptersData.chapters;

    const stats = useMemo(() => {
        const attempts = progress.quizAttempts;
        const bestByCh = getBestScoreByChapter(attempts);
        const passed = Object.values(bestByCh).filter(pct => pct >= 70).length;
        const avgScore = attempts.length
            ? Math.round(attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length)
            : 0;
        const streak = computeStreakDays(progress.studyDays);

        // Domain proficiency from actual quiz attempts
        const domainTotals: Record<string, { score: number; total: number }> = {};
        for (const a of attempts) {
            if (!domainTotals[a.domain]) domainTotals[a.domain] = { score: 0, total: 0 };
            domainTotals[a.domain].score += a.score;
            domainTotals[a.domain].total += a.total;
        }
        const domains = Object.entries(domainTotals)
            .map(([domain, { score, total }]) => ({
                domain,
                percent: total > 0 ? Math.round((score / total) * 100) : 0,
                total,
            }))
            .sort((a, b) => b.percent - a.percent);

        const weakChapters = Object.entries(bestByCh)
            .map(([chStr, pct]) => ({
                chapter: Number(chStr),
                percent: pct,
                theme: chapters.find(c => c.chapter === Number(chStr))?.theme || `Chapter ${chStr}`,
            }))
            .filter(x => x.percent < 80)
            .sort((a, b) => a.percent - b.percent)
            .slice(0, 5);

        return { attempts, passed, avgScore, streak, domains, weakChapters };
    }, [progress, chapters]);

    const handleReset = () => {
        if (!window.confirm('Clear all local quiz history, reading checkmarks, and flashcard progress?')) return;
        clearProgress();
        setProgress(loadProgress());
    };

    const colors = ['bg-emerald-500', 'bg-indigo-500', 'bg-amber-500', 'bg-cyan-500', 'bg-rose-500', 'bg-violet-500'];

    return (
        <div className="max-w-6xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-white font-cinzel mb-2 flex items-center gap-3">
                        <Activity className="text-indigo-400" />
                        Learning Analytics
                    </h1>
                    <p className="text-slate-400">
                        Live proficiency tracked directly from your completed chapters, quizzes, and SM-2 reviews.
                    </p>
                </div>
                {(stats.attempts.length > 0 || progress.completedLessons.length > 0) && (
                    <button
                        onClick={handleReset}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-400 px-3 py-2 rounded-lg border border-slate-800 hover:border-rose-500/30 transition-colors w-fit"
                    >
                        <Trash2 size={13} /> Reset Local Progress
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard
                    icon={<Target className="text-amber-400" />}
                    title="Average Quiz Score"
                    value={stats.attempts.length ? `${stats.avgScore}%` : '—'}
                />
                <MetricCard
                    icon={<Zap className="text-indigo-400" />}
                    title="Chapters Passed (≥70%)"
                    value={`${stats.passed} / 15`}
                />
                <MetricCard
                    icon={<BookOpen className="text-emerald-400" />}
                    title="Lessons Completed"
                    value={`${progress.completedLessons.length} / 15`}
                />
                <MetricCard
                    icon={<TrendingUp className="text-rose-400" />}
                    title="Active Study Streak"
                    value={`${stats.streak} Day${stats.streak === 1 ? '' : 's'}`}
                />
            </div>

            {stats.attempts.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-4">
                    <Award size={44} className="text-amber-400 mx-auto" />
                    <h3 className="text-xl font-bold text-white">No quiz attempts yet</h3>
                    <p className="text-slate-400 text-sm max-w-md mx-auto">
                        Take a chapter quiz to populate your live dimensional mastery bars, weak-topic recommendations, and attempt history.
                    </p>
                    <Link
                        to="/quiz/1"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors"
                    >
                        Start Chapter 1 Quiz <ArrowRight size={16} />
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-6">
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                            <Award className="text-amber-500" /> Domain Proficiency
                        </h3>
                        <div className="space-y-5">
                            {stats.domains.map((d, i) => (
                                <ProgressBar
                                    key={d.domain}
                                    label={`${d.domain} (${d.total} Qs)`}
                                    percent={d.percent}
                                    color={colors[i % colors.length]}
                                />
                            ))}
                        </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-4">
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                            <TrendingDown className="text-rose-400" /> Focus Areas
                        </h3>
                        {stats.weakChapters.length === 0 ? (
                            <p className="text-sm text-emerald-300">
                                Every attempted chapter is at 80%+ mastery! Try another chapter.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {stats.weakChapters.map(w => (
                                    <div key={w.chapter} className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50 space-y-2">
                                        <div className="flex justify-between items-center gap-2">
                                            <h4 className="font-bold text-slate-200 text-sm flex items-center gap-2.5">
                                                <img
                                                    src={getChapterMedia(w.chapter).iconUrl}
                                                    alt={`Chapter ${w.chapter} icon`}
                                                    className="w-7 h-7 rounded-lg flex-shrink-0"
                                                />
                                                <span>Ch {w.chapter}: {w.theme}</span>
                                            </h4>
                                            <span className="text-xs font-bold text-rose-400">{w.percent}%</span>
                                        </div>
                                        <div className="flex gap-2 text-xs">
                                            <Link to={`/lesson/${w.chapter}`} className="text-indigo-300 hover:underline">
                                                Review Lesson
                                            </Link>
                                            <span className="text-slate-600">•</span>
                                            <Link to={`/quiz/${w.chapter}`} className="text-amber-300 hover:underline">
                                                Retake Quiz
                                            </Link>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {stats.attempts.length > 0 && (
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 overflow-x-auto">
                    <h3 className="text-lg font-bold text-white mb-4">Recent Quiz History</h3>
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                            <tr>
                                <th className="py-2 pr-4">Chapter</th>
                                <th className="py-2 pr-4">Domain</th>
                                <th className="py-2 pr-4">Score</th>
                                <th className="py-2 pr-4">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                            {stats.attempts.slice(0, 12).map(a => {
                                const chTheme = chapters.find(c => c.chapter === a.chapter)?.theme || '';
                                return (
                                    <tr key={a.id}>
                                        <td className="py-3 pr-4 text-white font-medium">
                                            <Link to={`/quiz/${a.chapter}`} className="hover:text-amber-300 inline-flex items-center gap-2.5">
                                                <img
                                                    src={getChapterMedia(a.chapter).iconUrl}
                                                    alt={`Chapter ${a.chapter} icon`}
                                                    className="w-7 h-7 rounded-lg flex-shrink-0"
                                                />
                                                <span>Ch {a.chapter}: {chTheme}</span>
                                            </Link>
                                        </td>
                                        <td className="py-3 pr-4 text-slate-400">{a.domain}</td>
                                        <td className="py-3 pr-4 font-bold">
                                            <span className={a.percentage >= 70 ? 'text-emerald-400' : 'text-amber-400'}>
                                                {a.score}/{a.total} ({a.percentage}%)
                                            </span>
                                        </td>
                                        <td className="py-3 pr-4 text-slate-500 text-xs">
                                            {new Date(a.timestamp).toLocaleDateString()}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <p className="text-center text-slate-500 text-xs">
                Stored privately in your browser’s localStorage — {Object.keys(progress.flashcards).length} flashcards scheduled • {progress.missedQuestionIds.length} active missed question(s).
            </p>
        </div>
    );
}

function MetricCard({ icon, title, value }: { icon: React.ReactNode; title: string; value: string }) {
    return (
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl flex flex-col justify-between hover:border-slate-700 transition-colors">
            <div className="p-3 bg-slate-800 rounded-xl w-fit mb-4">{icon}</div>
            <div>
                <p className="text-slate-400 text-xs font-medium mb-1 uppercase tracking-wider">{title}</p>
                <h4 className="text-3xl font-black text-white">{value}</h4>
            </div>
        </div>
    );
}

function ProgressBar({ label, percent, color }: { label: string; percent: number; color: string }) {
    return (
        <div className="space-y-2">
            <div className="flex justify-between text-sm font-bold">
                <span className="text-slate-200">{label}</span>
                <span className="text-slate-400">{percent}%</span>
            </div>
            <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${percent}%` }} />
            </div>
        </div>
    );
}
