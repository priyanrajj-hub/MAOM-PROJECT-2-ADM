import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import { CHAPTER_MEDIA, SITE_MEDIA } from './data/chapterMedia';
import { LayoutDashboard, Activity, Clock, BookOpen, ExternalLink, MessageSquare } from 'lucide-react';

// Route-level code splitting keeps `/` initial JS tiny and fast.
const Lesson = lazy(() => import('./pages/Lesson'));
const Quiz = lazy(() => import('./pages/Quiz'));
const Review = lazy(() => import('./pages/Review'));
const Analytics = lazy(() => import('./pages/Analytics'));
const BookReader = lazy(() => import('./pages/BookReader'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Chatbot = lazy(() => import('./components/Chatbot'));

function PageFallback() {
    return (
        <div className="min-h-[50vh] flex items-center justify-center">
            <div className="w-7 h-7 border-2 border-[#c89a45] border-t-transparent rounded-full animate-spin" />
        </div>
    );
}

function LazyChatbot() {
    const [mounted, setMounted] = useState(false);
    if (!mounted) {
        return (
            <button
                onClick={() => setMounted(true)}
                onMouseEnter={() => { import('./components/Chatbot'); }}
                aria-label="Open AI tutor"
                className="fixed bottom-6 right-6 bg-[#1b1612] hover:bg-[#241d17] text-[#efe5d4] border border-[#c89a45]/60 px-4 py-3 rounded-lg shadow-xl transition-colors z-50 flex items-center gap-2"
            >
                <MessageSquare size={16} className="text-[#d4a24c]" />
                <span className="hidden sm:inline text-xs font-medium tracking-wide">Book Tutor</span>
            </button>
        );
    }
    return (
        <Suspense fallback={null}>
            <Chatbot initialOpen />
        </Suspense>
    );
}

const navLinks = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/book/1', icon: BookOpen, label: 'Book Reader' },
    { to: '/review', icon: Clock, label: 'Spaced Review' },
    { to: '/analytics', icon: Activity, label: 'Analytics' },
];

function Navigation() {
    const location = useLocation();
    return (
        <nav aria-label="Main Navigation" className="border-b border-[#2a241d] sticky top-0 z-50 bg-[#100e0c]/95 backdrop-blur-md">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between gap-4">
                    <Link to="/" className="flex items-center gap-3 group flex-shrink-0">
                        <img
                            src={SITE_MEDIA.appIcon}
                            alt="Kurukṣetra Chariot emblem"
                            className="w-9 h-9 rounded-full object-cover ring-1 ring-[#c89a45]/60"
                        />
                        <div className="leading-tight">
                            <span className="text-sm sm:text-base font-bold tracking-[0.04em] text-[#f3ece0] font-cinzel block">Mahābhārata</span>
                            <span className="text-[10px] block text-[#b99352] font-medium tracking-[0.14em] uppercase">Amrita Chennai</span>
                        </div>
                    </Link>

                    <div className="flex flex-1 justify-start sm:justify-end items-center gap-1 sm:gap-2 overflow-x-auto hide-scrollbar min-w-0">
                        {navLinks.map(({ to, icon: Icon, label }) => {
                            const active = to.startsWith('/book') ? location.pathname.startsWith('/book') : location.pathname === to;
                            return (
                                <Link key={to} to={to} className={`px-3 sm:px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${active
                                    ? 'text-[#f3ece0] bg-[#1e1914] border border-[#3a3127]'
                                    : 'text-[#9e9281] hover:text-[#f3ece0] hover:bg-[#191511]'
                                    }`}
                                    aria-current={active ? 'page' : undefined}
                                >
                                    <Icon size={14} className={active ? 'text-[#c89a45]' : 'opacity-75'} />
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
        <footer className="border-t border-[#26201a] bg-[#0c0a09] mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="flex items-center gap-4">
                        <a
                            href={SITE_MEDIA.amritaChennai.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-[#f7f4ee] rounded-md px-3 py-1.5 flex-shrink-0 hover:opacity-90 transition-opacity"
                        >
                            <img
                                src={SITE_MEDIA.amritaLogo.url}
                                alt={SITE_MEDIA.amritaLogo.alt}
                                className="h-6 w-auto"
                            />
                        </a>
                        <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-[#ece5d8]">
                                Amrita Vishwa Vidyapeetham, Chennai Campus
                            </p>
                            <p className="text-xs text-[#9b8f7e]">
                                Study companion for <em className="text-[#c9beac]">Strategic Lessons from Mahābhārata</em> (Vengal, Tamil Nadu)
                            </p>
                        </div>
                    </div>
                    <img
                        src={SITE_MEDIA.amritaChennai.url}
                        alt={SITE_MEDIA.amritaChennai.alt}
                        loading="lazy"
                        className="h-14 w-36 rounded-md object-cover border border-[#2c251f] hidden sm:block"
                    />
                </div>

                <details className="text-xs text-[#9b8f7e] border-t border-[#221d18] pt-4">
                    <summary className="cursor-pointer font-medium text-[#c5b9a6] hover:text-[#d4a24c] transition-colors select-none">
                        Image & Artwork Credits — Public Domain / Creative Commons (Wikimedia Commons & Amrita)
                    </summary>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 pt-3 text-[11px] leading-relaxed">
                        <a href={SITE_MEDIA.hero.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-[#d4a24c] inline-flex items-center gap-1">
                            Hero: {SITE_MEDIA.hero.title} ({SITE_MEDIA.hero.license}) <ExternalLink size={10} />
                        </a>
                        <a href={SITE_MEDIA.amritaChennai.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-[#d4a24c] inline-flex items-center gap-1">
                            Campus: {SITE_MEDIA.amritaChennai.title} <ExternalLink size={10} />
                        </a>
                        <a href={SITE_MEDIA.amritaLogo.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-[#d4a24c] inline-flex items-center gap-1">
                            Logo: Amrita Vishwa Vidyapeetham ({SITE_MEDIA.amritaLogo.license}) <ExternalLink size={10} />
                        </a>
                        {mediaList.map(m => (
                            <a key={m.chapter} href={m.sourceUrl} target="_blank" rel="noreferrer" className="hover:text-[#d4a24c] inline-flex items-center gap-1">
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
            <div className="min-h-screen bg-[#100e0c] text-[#ece5d8] flex flex-col selection:bg-[#c89a45]/30">
                <Navigation />
                <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <Suspense fallback={<PageFallback />}>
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
                    </Suspense>
                </main>
                <SiteFooter />
                <LazyChatbot />
            </div>
        </BrowserRouter>
    )
}

export default App;
