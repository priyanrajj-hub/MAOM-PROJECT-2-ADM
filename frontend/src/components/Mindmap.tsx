import { useEffect, useId, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Network } from 'lucide-react';

mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    securityLevel: 'strict',
    fontFamily: 'Inter, system-ui, sans-serif',
});

export default function Mindmap({ chart, title }: { chart: string; title?: string }) {
    const reactId = useId().replace(/[^a-zA-Z0-9]/g, '');
    const chartRef = useRef<HTMLDivElement>(null);
    const [renderError, setRenderError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        setRenderError(false);

        if (!chartRef.current || !chart?.trim()) return;
        const cleanChart = chart.trim();
        const svgId = `mermaid-${reactId}-${Date.now()}`;

        mermaid
            .render(svgId, cleanChart)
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
    }, [chart, reactId]);

    return (
        <div className="my-8 bg-slate-900/60 rounded-2xl border border-slate-700/50 p-6 overflow-hidden">
            {title && (
                <h4 className="flex items-center gap-2 text-lg font-bold text-slate-200 mb-6">
                    <Network size={20} className="text-cyan-400" /> {title}
                </h4>
            )}
            {renderError ? (
                <div className="p-5 text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-xl whitespace-pre-wrap font-mono leading-relaxed">
                    {chart}
                </div>
            ) : (
                <div
                    ref={chartRef}
                    className="w-full flex justify-center overflow-x-auto min-h-[240px] text-sm"
                >
                    <div className="text-slate-500 animate-pulse flex items-center justify-center h-40">
                        Rendering Concept Map...
                    </div>
                </div>
            )}
        </div>
    );
}
