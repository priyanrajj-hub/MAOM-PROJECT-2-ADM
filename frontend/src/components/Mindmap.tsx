import { useEffect, useId, useRef, useState } from 'react';
import { Network } from 'lucide-react';

let mermaidInitPromise: Promise<typeof import('mermaid')['default']> | null = null;

function loadMermaid() {
    if (!mermaidInitPromise) {
        mermaidInitPromise = import('mermaid').then(({ default: mermaid }) => {
            mermaid.initialize({
                startOnLoad: false,
                theme: 'dark',
                securityLevel: 'strict',
                fontFamily: 'Inter, system-ui, sans-serif',
            });
            return mermaid;
        });
    }
    return mermaidInitPromise;
}

export default function Mindmap({ chart, title }: { chart: string; title?: string }) {
    const reactId = useId().replace(/[^a-zA-Z0-9]/g, '');
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<HTMLDivElement>(null);
    const [shouldRender, setShouldRender] = useState(false);
    const [renderError, setRenderError] = useState(false);

    // Only fetch & initialize the heavy Mermaid library when scrolled near view.
    useEffect(() => {
        if (shouldRender) return;
        const el = containerRef.current;
        if (!el || typeof IntersectionObserver === 'undefined') {
            setShouldRender(true);
            return;
        }
        const obs = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting)) {
                    setShouldRender(true);
                    obs.disconnect();
                }
            },
            { rootMargin: '400px 0px' }
        );
        obs.observe(el);
        return () => obs.disconnect();
    }, [shouldRender]);

    useEffect(() => {
        if (!shouldRender) return;
        let cancelled = false;
        setRenderError(false);

        if (!chartRef.current || !chart?.trim()) return;
        const cleanChart = chart.trim();
        const svgId = `mermaid-${reactId}-${Date.now()}`;

        loadMermaid()
            .then(mermaid => mermaid.render(svgId, cleanChart))
            .then(({ svg }) => {
                if (!cancelled && chartRef.current) {
                    chartRef.current.innerHTML = svg;
                    const svgEl = chartRef.current.querySelector('svg');
                    if (svgEl) {
                        svgEl.style.maxWidth = '100%';
                        svgEl.style.height = 'auto';
                    }
                }
            })
            .catch(err => {
                console.warn('Mermaid diagram render issue:', err?.message || err);
                if (!cancelled) setRenderError(true);
            });

        return () => {
            cancelled = true;
        };
    }, [chart, reactId, shouldRender]);

    return (
        <div ref={containerRef} className="my-8 bg-[#161310] rounded-xl border border-[#2c251e] p-6 overflow-hidden">
            {title && (
                <h4 className="flex items-center gap-2 text-base font-semibold text-[#ece5d8] font-cinzel mb-5">
                    <Network size={18} className="text-[#c89a45]" /> {title}
                </h4>
            )}
            {renderError ? (
                <div className="p-5 text-xs text-[#cfc5b4] bg-[#100e0c] border border-[#2c251e] rounded-lg whitespace-pre-wrap font-mono leading-relaxed">
                    {chart}
                </div>
            ) : (
                <div
                    ref={chartRef}
                    className="w-full flex justify-center overflow-x-auto min-h-[240px] text-sm"
                >
                    <div className="text-[#8a7f70] flex items-center justify-center h-40 text-xs">
                        Loading concept map…
                    </div>
                </div>
            )}
        </div>
    );
}
