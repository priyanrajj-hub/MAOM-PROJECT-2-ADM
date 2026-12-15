import { useMemo } from 'react';
import { Network } from 'lucide-react';

interface ParsedTree {
    rootIds: string[];
    labels: Map<string, string>;
    children: Map<string, string[]>;
}

const NODE_RE = /^\s*([A-Za-z0-9_]+)\s*\["?(.+?)"?\]\s*$/;
const EDGE_RE = /^\s*([A-Za-z0-9_]+)\s*-->\s*([A-Za-z0-9_]+)\s*$/;

function parseFlowchart(chart: string): ParsedTree | null {
    const labels = new Map<string, string>();
    const children = new Map<string, string[]>();
    const hasParent = new Set<string>();
    const nodeOrder: string[] = [];

    for (const raw of (chart || '').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || /^(flowchart|graph)\s+/i.test(line)) continue;

        const nm = line.match(NODE_RE);
        if (nm) {
            const [, id, label] = nm;
            if (!labels.has(id)) nodeOrder.push(id);
            labels.set(id, label.replace(/\\"/g, '"').trim());
            continue;
        }

        const em = line.match(EDGE_RE);
        if (em) {
            const [, from, to] = em;
            if (!labels.has(from)) {
                labels.set(from, from);
                nodeOrder.push(from);
            }
            if (!labels.has(to)) {
                labels.set(to, to);
                nodeOrder.push(to);
            }
            const list = children.get(from) || [];
            if (!list.includes(to)) list.push(to);
            children.set(from, list);
            hasParent.add(to);
        }
    }

    if (labels.size === 0) return null;
    const roots = nodeOrder.filter(id => !hasParent.has(id));
    const rootIds = roots.length > 0 ? roots : [nodeOrder[0]];
    return { rootIds, labels, children };
}

function SubNodes({
    ids,
    labels,
    childrenMap,
    visited,
    depth = 0,
}: {
    ids: string[];
    labels: Map<string, string>;
    childrenMap: Map<string, string[]>;
    visited: Set<string>;
    depth?: number;
}) {
    if (ids.length === 0 || depth > 8) return null;
    return (
        <ul className={depth === 0 ? 'space-y-1.5 mt-3 pt-3 border-t border-[#2a231d]' : 'space-y-1 mt-1.5 pl-3 border-l border-[#342c24] ml-[2px]'}>
            {ids.map(id => {
                if (visited.has(id)) return null;
                const nextVisited = new Set(visited);
                nextVisited.add(id);
                const subIds = childrenMap.get(id) || [];
                return (
                    <li key={id} className={depth === 0 ? 'text-xs text-[#d6cbb9] leading-snug' : 'text-[11px] text-[#a69a89] leading-snug'}>
                        <div className="flex items-start gap-2">
                            <span
                                className={`rounded-full mt-1.5 flex-shrink-0 ${
                                    depth === 0 ? 'w-1.5 h-1.5 bg-[#c89a45]/80' : 'w-1 h-1 bg-[#8f8373]'
                                }`}
                            />
                            <span>{labels.get(id) || id}</span>
                        </div>
                        {subIds.length > 0 && (
                            <SubNodes
                                ids={subIds}
                                labels={labels}
                                childrenMap={childrenMap}
                                visited={nextVisited}
                                depth={depth + 1}
                            />
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

export default function Mindmap({ chart, title }: { chart: string; title?: string }) {
    const tree = useMemo(() => parseFlowchart(chart), [chart]);

    if (!tree) return null;

    const rootId = tree.rootIds[0];
    const rootLabel = tree.labels.get(rootId) || title || 'Chapter Overview';
    const branchIds = tree.children.get(rootId) || [];
    const baseVisited = new Set<string>([rootId]);

    return (
        <section
            aria-label={title || 'Concept Map'}
            className="my-8 bg-[#161310] rounded-xl border border-[#2c251e] p-5 sm:p-7 space-y-6"
        >
            {title && (
                <h4 className="flex items-center gap-2 text-base font-semibold text-[#f3ece0] font-cinzel">
                    <Network size={18} className="text-[#c89a45]" /> {title}
                </h4>
            )}

            {/* Central Root Node */}
            <div className="flex flex-col items-center">
                <div className="px-6 py-3 rounded-lg bg-[#c89a45]/15 border border-[#c89a45]/60 text-center shadow-sm">
                    <span className="font-cinzel font-semibold text-sm sm:text-base text-[#f6efe2] tracking-wide">
                        {rootLabel}
                    </span>
                </div>

                {branchIds.length > 0 && (
                    <div className="w-px h-6 bg-[#4a3e30]" aria-hidden="true" />
                )}
            </div>

            {/* Branch Grid */}
            {branchIds.length > 0 ? (
                <div className="relative">
                    <div
                        className="hidden sm:block absolute top-0 left-8 right-8 h-px bg-[#3a3126]"
                        aria-hidden="true"
                    />
                    <div
                        className={`grid grid-cols-1 sm:grid-cols-2 ${
                            branchIds.length >= 4 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
                        } gap-4 sm:pt-4`}
                    >
                        {branchIds.map((bid, idx) => {
                            const branchVisited = new Set(baseVisited);
                            branchVisited.add(bid);
                            const leafIds = tree.children.get(bid) || [];
                            return (
                                <div
                                    key={bid}
                                    className="bg-[#1d1814] border border-[#2f2821] hover:border-[#6e5734] rounded-lg p-4 transition-colors"
                                >
                                    <div className="flex items-start gap-2.5">
                                        <span className="text-[10px] font-semibold text-[#c89a45] bg-[#c89a45]/10 border border-[#c89a45]/25 rounded px-1.5 py-0.5 mt-0.5 flex-shrink-0">
                                            {String(idx + 1).padStart(2, '0')}
                                        </span>
                                        <h5 className="font-semibold text-sm text-[#f0e8da] leading-snug">
                                            {tree.labels.get(bid) || bid}
                                        </h5>
                                    </div>
                                    <SubNodes
                                        ids={leafIds}
                                        labels={tree.labels}
                                        childrenMap={tree.children}
                                        visited={branchVisited}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : (
                // Flat fallback if a chapter ever has disconnected nodes (still never shows raw code!)
                <div className="flex flex-wrap justify-center gap-2">
                    {Array.from(tree.labels.entries()).map(([id, label]) => (
                        <span
                            key={id}
                            className="px-3 py-1.5 rounded-md bg-[#1d1814] border border-[#2f2821] text-xs text-[#e8dfd0]"
                        >
                            {label}
                        </span>
                    ))}
                </div>
            )}
        </section>
    );
}
