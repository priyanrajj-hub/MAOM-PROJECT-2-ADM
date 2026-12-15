import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Lesson from './pages/Lesson';
import Quiz from './pages/Quiz';
import Review from './pages/Review';
import Analytics from './pages/Analytics';
import BookReader from './pages/BookReader';
import Chatbot from './components/Chatbot';
import NotFound from './pages/NotFound';
import { CHAPTER_MEDIA, SITE_MEDIA } from './data/chapterMedia';
import { LayoutDashboard, Activity, Clock, BookOpen, ExternalLink } from 'lucide-react';

const navLinks = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/book/1', icon: BookOpen, label: 'Book Reader' },
    { to: '/review', icon: Clock, label: 'Spaced Review' },
    { to: '/analytics', icon: Activity, label: 'Analytics' },
];

function Navigation() {
    const location = useLocation();
    return (
        <nav aria-label="Main Navigation" className="border-b border-white/5 sticky top-0 z-50 bg-[#080b14]/85 backdrop-blur-xl">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between gap-4">
                    <Link to="/" className="flex items-center gap-2.5 group flex-shrink-0">
                        <div className="relative w-10 h-10">
                            <div className="absolute inset-0 bg-amber-500 rounded-full opacity-25 group-hover:opacity-45 transition-opacity blur-sm" />
                            <img
                                src={SITE_MEDIA.appIcon}
                                alt="Mahābhārata ADM Kurukṣetra Chariot"
                                className="relative w-10 h-10 rounded-full object-cover shadow-lg ring-1 ring-amber-400/50"
                            />
                        </div>
                        <div>
                            <span className="text-base font-black tracking-tight text-white font-cinzel">Mahābhārata</span>
                            <span className="text-[10px] sm:text-xs block text-amber-400 font-semibold tracking-[0.12em] uppercase -mt-0.5">Amrita Chennai • ADM</span>
                        </div>
                    </Link>

                    <div className="flex flex-1 justify-end items-center gap-2 overflow-x-auto hide-scrollbar pb-1 sm:pb-0">
                        {navLinks.map(({ to, icon: Icon, label }) => {
                            const active = to.startsWith('/book') ? location.pathname.startsWith('/book') : location.pathname === to;
                            return (
                                <Link key={to} to={to} className={`px-3.5 sm:px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 whitespace-nowrap transition-all ${active
                                    ? 'text-white bg-white/10 border border-white/10'
                                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                                    }`}
                                    aria-current={active ? 'page' : undefined}
                                >
                                    <Icon size={15} />
                                    {label}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </div>
        </nav>
    );
}

function SiteFooter() {
    const mediaList = Object.values(CHAPTER_MEDIA);
    return (
        <footer className="border-t border-white/5 bg-slate-950/70 mt-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="flex items-center gap-4">
                        <a
                            href={SITE_MEDIA.amritaChennai.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-white rounded-xl px-3 py-1.5 shadow-sm flex-shrink-0 hover:opacity-95 transition-opacity"
                        >
                            <img
                                src={SITE_MEDIA.amritaLogo.url}
                                alt={SITE_MEDIA.amritaLogo.alt}
                                className="h-7 w-auto"
                            />
                        </a>
                        <div className="space-y-0.5">
                            <p className="text-sm font-bold text-white">
                                Amrita Vishwa Vidyapeetham • Chennai Campus
                            </p>
                            <p className="text-xs text-slate-400">
                                Course companion for <em className="text-slate-300">Strategic Lessons from Mahābhārata</em> (Amrita Darshanam • ADM)
                            </p>
                        </div>
                    </div>
                    <img
                        src={SITE_MEDIA.amritaChennai.url}
                        alt={SITE_MEDIA.amritaChennai.alt}
                        loading="lazy"
                        className="h-14 w-32 rounded-lg object-cover border border-white/10 shadow-md hidden sm:block"
                    />
                </div>

                <details className="text-xs text-slate-400 border border-slate-800/80 rounded-xl bg-slate-900/40 px-4 py-2.5">
                    <summary className="cursor-pointer font-semibold text-slate-300 hover:text-amber-300 transition-colors select-none">
                        Authentic Artwork & Image Credits (Public Domain / Creative Commons — Wikimedia Commons & Amrita)
                    </summary>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 pt-3 text-[11px] leading-relaxed">
                        <a href={SITE_MEDIA.hero.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-amber-300 inline-flex items-center gap-1">
                            Hero: {SITE_MEDIA.hero.title} ({SITE_MEDIA.hero.license}) <ExternalLink size={10} />
                        </a>
                        <a href={SITE_MEDIA.amritaChennai.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-amber-300 inline-flex items-center gap-1">
                            Campus: {SITE_MEDIA.amritaChennai.title} <ExternalLink size={10} />
                        </a>
                        <a href={SITE_MEDIA.amritaLogo.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-amber-300 inline-flex items-center gap-1">
                            Logo: Amrita Vishwa Vidyapeetham ({SITE_MEDIA.amritaLogo.license}) <ExternalLink size={10} />
                        </a>
                        {mediaList.map(m => (
                            <a key={m.chapter} href={m.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-amber-300 inline-flex items-center gap-1">
                                Ch. {m.chapter}: {m.title} ({m.license}) <ExternalLink size={10} />
                            </a>
                        ))}
                    </div>
                </details>
            </div>
        </footer>
    );
}

function App() {
    return (
        <BrowserRouter>
            <div className="min-h-screen bg-[#080b14] text-slate-100 flex flex-col selection:bg-indigo-500/30">
                <Navigation />
                <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/book" element={<Navigate to="/book/1" replace />} />
                        <Route path="/book/:chapterId" element={<BookReader />} />
                        <Route path="/lesson/:chapterId" element={<Lesson />} />
                        <Route path="/quiz/:chapterId" element={<Quiz />} />
                        <Route path="/review" element={<Review />} />
                        <Route path="/analytics" element={<Analytics />} />
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </main>
                <SiteFooter />
                <Chatbot />
            </div>
        </BrowserRouter>
    )
}

export default App;
