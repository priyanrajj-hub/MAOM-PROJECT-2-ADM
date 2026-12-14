import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
    MessageSquare,
    X,
    Send,
    Sparkles,
    AlertCircle,
    RotateCcw,
    Lightbulb,
    ShieldCheck,
    BookOpen,
    ChevronDown,
    ChevronUp,
    ShieldAlert,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Citation {
    id: string;
    source: 'book' | 'revision_notes';
    chapter: number;
    chapter_title: string;
    book_page: number | null;
    book_page_range?: string | null;
    section: string;
    citation_label: string;
    excerpt: string;
    score: number;
}

interface ChatMessage {
    role: 'user' | 'model';
    text: string;
    grounded?: boolean;
    confidence?: 'high' | 'medium' | 'low' | 'none';
    mode?: 'rag-llm' | 'rag-extractive' | 'abstention';
    provider?: string;
    citations?: Citation[];
    invalidCitationsRemoved?: string[];
}

const DEFAULT_PROMPTS = [
    'Why is Mahābhārata called the pañcama-veda?',
    'What did the butcher teach in Vyādha Gītā?',
    'Explain Bhīṣma’s vow in Chapter 7',
    'Why did Yudhiṣṭhira refuse to abandon the dog (Ch 14)?',
];

const CHAPTER_PROMPTS: Record<number, string[]> = {
    1: ['Explain the weighing of the four Vedas vs Mahābhārata', 'What is the meaning of Itihāsa?', 'Compare the two trees in Ādi Parva'],
    2: ['Trace the main timeline of Mahābhārata in Chapter 2', 'What role does Vyāsa play in the summary?'],
    3: ['What misconceptions about Mahābhārata does Ch 3 clear?'],
    4: ['What are the three Gītās named in Chapter 4?', 'Why did Dharmavyādha rebuke the young Brāhmaṇa?'],
    5: ['Which regional versions of Mahābhārata are listed in Ch 5?', 'How has Mahābhārata shaped Indian literature?'],
    6: ['Why is Mahābhārata still timely for modern life?'],
    7: ['Compare Bhīṣma’s and Śrī Kṛṣṇa’s vows in Chapter 7', 'Why does Ch 7 critique Gāndhārī’s blindfold?'],
    8: ['Why did Karṇa go wide of the mark?', 'Summarize Karṇa’s vows, charity, and loyalty in Ch 8'],
    9: ['What are the key kingship principles in Chapter 9?'],
    10: ['Explain the adages from Mahābhārata in Chapter 10'],
    11: ['Which regional tales are highlighted in Chapter 11?'],
    12: ['Why did Kṛṣṇa undertake the peace mission in Ch 12?'],
    13: ['Explain the pañca-kanyā verse and Draupadī as a manager in Ch 13', 'What is vipatti-dhairya in Chapter 13?'],
    14: ['Explain Asato mā sad gamaya in Chapter 14', 'Why did each Pāṇḍava fall in Mahāprasthānika Parva?'],
    15: ['What is the Bhārata Sāvitrī in Chapter 15?', 'What does Ch 15 teach about wealth and Sanātana Dharma?'],
};

const WELCOME: ChatMessage = {
    role: 'model',
    text: 'Namaste! I am your **RAG-grounded** AI Tutor for *Strategic Lessons from Mahābhārata* (Chapters 1–15). Every answer is retrieved from the actual book pages and revision notes with inline `[Ch. X, p. Y]` citations — if a detail is not in the book, I will say so rather than hallucinate.',
};

function getCurrentChapterFromPath(pathname: string): number | null {
    const m = pathname.match(/^\/(?:lesson|quiz)\/(\d{1,2})/);
    if (!m) return null;
    const ch = parseInt(m[1], 10);
    return ch >= 1 && ch <= 15 ? ch : null;
}

export default function Chatbot() {
    const location = useLocation();
    const currentChapter = getCurrentChapterFromPath(location.pathname);

    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
    const [expandedSources, setExpandedSources] = useState<Record<number, boolean>>({});
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const endRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen) endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isOpen]);

    const suggestedPrompts =
        (currentChapter && CHAPTER_PROMPTS[currentChapter]) || DEFAULT_PROMPTS;

    const handleSend = async (customText?: string) => {
        const text = (customText || input).trim();
        if (!text || isLoading) return;
        if (text.length > 2000) {
            setError('Message too long (max 2000 characters).');
            return;
        }

        setMessages(prev => [...prev, { role: 'user', text }]);
        if (!customText) setInput('');
        setIsLoading(true);
        setError(null);

        try {
            const history = messages
                .slice(-8)
                .map(m => ({ role: m.role, parts: m.text.slice(0, 1200) }));

            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text, history, currentChapter }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({ error: 'Server error' }));
                throw new Error(errData.error || `HTTP ${res.status}`);
            }

            const data = await res.json();
            setMessages(prev => [
                ...prev,
                {
                    role: 'model',
                    text: data.text,
                    grounded: data.grounded,
                    confidence: data.confidence,
                    mode: data.mode,
                    provider: data.provider,
                    citations: Array.isArray(data.citations) ? data.citations : [],
                    invalidCitationsRemoved: Array.isArray(data.invalidCitationsRemoved)
                        ? data.invalidCitationsRemoved
                        : [],
                },
            ]);
        } catch (e: any) {
            const msg = e.message?.includes('Failed to fetch')
                ? 'Network connection issue. Please check your connection and try again.'
                : e.message || 'Unable to reach RAG tutor.';
            setError(msg);
            setMessages(prev => [...prev, { role: 'model', text: `⚠️ ${msg}` }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleReset = () => {
        setMessages([WELCOME]);
        setExpandedSources({});
        setError(null);
    };

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                aria-label="Open AI tutor"
                className="fixed bottom-6 right-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white p-4 rounded-full shadow-[0_10px_25px_rgba(79,70,229,0.5)] transition-all hover:scale-110 active:scale-95 z-50 flex items-center gap-2 group"
            >
                <Sparkles size={22} className="group-hover:rotate-12 transition-transform" />
                <span className="hidden sm:inline text-xs font-bold pr-1">RAG Tutor</span>
            </button>
        );
    }

    return (
        <div className="fixed bottom-6 right-6 w-[430px] max-w-[calc(100vw-1.5rem)] h-[610px] max-h-[calc(100vh-3rem)] bg-slate-900 border border-indigo-500/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-50">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-purple-700 px-4 py-3 flex justify-between items-center shadow-md">
                <div className="flex items-center gap-2.5">
                    <div className="relative">
                        <MessageSquare size={18} className="text-white" />
                        <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full border border-indigo-900" />
                    </div>
                    <div>
                        <h3 className="text-white font-bold text-sm tracking-wide">Mahābhārata RAG Tutor</h3>
                        <p className="text-[10px] text-indigo-100 flex items-center gap-1">
                            <ShieldCheck size={10} /> Book-Grounded • Zero-Hallucination Guard
                            {currentChapter ? ` • Ch ${currentChapter}` : ''}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={handleReset}
                        title="Reset Chat"
                        aria-label="Reset chat"
                        className="text-indigo-200 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                    >
                        <RotateCcw size={15} />
                    </button>
                    <button
                        onClick={() => setIsOpen(false)}
                        aria-label="Close chat"
                        className="text-indigo-200 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                    >
                        <X size={17} />
                    </button>
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-950/60">
                {messages.map((m, i) => {
                    const hasSources = Boolean(m.citations && m.citations.length > 0);
                    const isExpanded = Boolean(expandedSources[i]);
                    return (
                        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div
                                className={`max-w-[90%] rounded-2xl p-3.5 text-sm ${
                                    m.role === 'user'
                                        ? 'bg-indigo-600 text-white rounded-br-none shadow-md font-medium'
                                        : 'bg-slate-900 text-slate-100 border border-slate-800 rounded-bl-none shadow-md space-y-2.5'
                                }`}
                            >
                                {m.role === 'model' && m.mode && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {m.mode === 'abstention' ? (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                                                <ShieldAlert size={10} /> Not in Book — Abstained
                                            </span>
                                        ) : m.mode === 'rag-extractive' ? (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                                <BookOpen size={10} /> Extractive Book Excerpts
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                                <ShieldCheck size={10} /> RAG Verified • {m.confidence} confidence
                                            </span>
                                        )}
                                        {m.invalidCitationsRemoved && m.invalidCitationsRemoved.length > 0 && (
                                            <span className="text-[10px] text-amber-400">
                                                ({m.invalidCitationsRemoved.length} unverified ref filtered)
                                            </span>
                                        )}
                                    </div>
                                )}

                                {m.role === 'model' ? (
                                    <div className="leading-relaxed text-slate-200 space-y-2 [&_h3]:text-amber-400 [&_h3]:font-bold [&_h3]:text-sm [&_h4]:text-indigo-300 [&_h4]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_blockquote]:border-l-2 [&_blockquote]:border-amber-500/50 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-slate-300 [&_code]:bg-slate-800 [&_code]:px-1 [&_code]:rounded [&_code]:text-amber-200 [&_code]:text-xs [&_strong]:text-white">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
                                    </div>
                                ) : (
                                    <div className="whitespace-pre-wrap">{m.text}</div>
                                )}

                                {m.role === 'model' && hasSources && (
                                    <div className="pt-2 border-t border-slate-800">
                                        <button
                                            onClick={() =>
                                                setExpandedSources(prev => ({ ...prev, [i]: !prev[i] }))
                                            }
                                            className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-300 hover:text-indigo-200 transition-colors"
                                        >
                                            <BookOpen size={12} />
                                            {m.citations!.length} Verified Source Passages
                                            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                        </button>
                                        {isExpanded && (
                                            <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
                                                {m.citations!.map(c => (
                                                    <div
                                                        key={c.id}
                                                        className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-[11px] space-y-1"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="font-bold text-amber-300">
                                                                {c.citation_label}
                                                            </span>
                                                            <span
                                                                className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold ${
                                                                    c.source === 'book'
                                                                        ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                                                                        : 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                                                                }`}
                                                            >
                                                                {c.source === 'book' ? 'Book' : 'Notes'}
                                                            </span>
                                                        </div>
                                                        <p className="text-slate-400 font-medium">{c.section}</p>
                                                        <p className="text-slate-300 leading-snug">{c.excerpt}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
                {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-bl-none p-3 px-4 flex items-center gap-1.5 shadow-md">
                            <span className="text-xs text-indigo-400 font-medium mr-1">
                                Retrieving & verifying
                            </span>
                            {[0, 150, 300].map(d => (
                                <span
                                    key={d}
                                    className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
                                    style={{ animationDelay: `${d}ms` }}
                                />
                            ))}
                        </div>
                    </div>
                )}
                {error && !isLoading && (
                    <div className="flex items-center gap-2 text-xs text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg p-2.5">
                        <AlertCircle size={14} className="flex-shrink-0" /> {error}
                    </div>
                )}
                <div ref={endRef} />
            </div>

            {/* Prompt Suggestions */}
            {messages.length <= 2 && !isLoading && (
                <div className="px-3 py-2 bg-slate-900/90 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1 w-full font-medium">
                        <Lightbulb size={10} className="text-amber-400" />
                        {currentChapter ? `Try asking about Chapter ${currentChapter}:` : 'Suggested questions:'}
                    </span>
                    {suggestedPrompts.map((prompt, pIdx) => (
                        <button
                            key={pIdx}
                            onClick={() => handleSend(prompt)}
                            className="text-[11px] bg-slate-800 hover:bg-indigo-600/30 text-indigo-200 hover:text-white border border-indigo-500/20 rounded-lg px-2.5 py-1 text-left transition-colors"
                        >
                            {prompt}
                        </button>
                    ))}
                </div>
            )}

            {/* Input Bar */}
            <div className="p-3 bg-slate-900 border-t border-slate-800 flex gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                    placeholder={
                        currentChapter
                            ? `Ask about Chapter ${currentChapter} or any chapter…`
                            : 'Ask from Strategic Lessons from Mahābhārata…'
                    }
                    maxLength={2000}
                    disabled={isLoading}
                    className="flex-1 bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-50 transition-colors"
                />
                <button
                    onClick={() => handleSend()}
                    disabled={!input.trim() || isLoading}
                    aria-label="Send message"
                    className="p-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white rounded-xl transition-all disabled:text-slate-500 disabled:cursor-not-allowed"
                >
                    <Send size={16} />
                </button>
            </div>
        </div>
    );
}
