import { useState, useRef, useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

// Matches Tailwind's lg breakpoint: below it the note opens as a pop-up sheet.
const WIDE = '(min-width: 1024px)';
const subscribeWide = (cb) => { const m = matchMedia(WIDE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
const getWide = () => matchMedia(WIDE).matches;
import { TreeBase, halfWidthAt, Present } from './treeArt';
import { KINDS, LABELS, BAUBLE_COLORS, NOTE_COLORS, Shape } from './treeDecorations';

const NOTE_MAX = 60;
const READ_KEY = 'tree_notes_read';
const MUTE_KEY = 'tree_jingle_muted';
const YEAR = new Date().getFullYear(); // each December gets a fresh tree; older years stay saved
const LIGHTS = [['warm', 'Warm'], ['rainbow', 'Rainbow'], ['off', 'Off']];


// Inside the tree outline, clear of the scalloped hem and the star on top.
const onTree = (x, y) => y >= 90 && y <= 462 && Math.abs(x - 200) <= halfWidthAt(y) - 10;
console.assert(onTree(200, 300) && !onTree(10, 300) && !onTree(200, 40) && !onTree(200, 500), 'onTree bounds');

const randomSpot = (taken) => {
    for (let i = 0; i < 200; i++) {
        const x = 30 + Math.random() * 340, y = 90 + Math.random() * 372;
        if (onTree(x, y) && taken.every((d) => Math.hypot(d.x - x, d.y - y) > 20)) return [x, y];
    }
    return [200, 300];
};
console.assert(onTree(...randomSpot([])) && onTree(...randomSpot([{ x: 200, y: 300 }])), 'randomSpot lands on the tree');

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// Which colours a kind offers: its own list, the bauble palette, or none (notes pick a random paper colour).
const colorsFor = (kind) => (kind === 'note' ? null : KINDS.find((k) => k.kind === kind)?.colors || (kind === 'bauble' ? BAUBLE_COLORS : null));
console.assert(colorsFor('note') === null && colorsFor('bauble')?.length > 0, 'colorsFor');

const readNotes = () => {
    try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]')); } catch { return new Set(); }
};
const readMuted = () => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
};

// A tiny synthesized sleigh-bell chime, kept quiet on purpose.
let audio;
const jingle = () => {
    try {
        audio ||= new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === 'suspended') audio.resume();
        const t = audio.currentTime;
        [1568, 2093, 2637].forEach((f, i) => {
            const o = audio.createOscillator(), g = audio.createGain(), at = t + i * 0.06;
            o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.035, at + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
            o.connect(g).connect(audio.destination);
            o.start(at);
            o.stop(at + 1);
        });
    } catch { /* no audio, no problem */ }
};

const SPARKS = Array.from({ length: 10 }, (_, i) => [Math.cos((i * Math.PI) / 5) * 24, Math.sin((i * Math.PI) / 5) * 24]);
const spotKey = (d) => `${d.kind}:${Math.round(d.x)}:${Math.round(d.y)}`;

const chip = 'px-3 py-1.5 rounded-full text-xs font-medium transition-colors border';
const chipOn = 'bg-emerald-400/15 border-emerald-300/60 text-emerald-200';
const chipOff = 'border-white/10 text-neutral-300 hover:border-white/30 hover:text-white';

const Segmented = ({ label, options, value, onChange }) => (
    <div role="group" aria-label={label} className="inline-flex p-1 rounded-full bg-white/5 border border-white/10">
        {options.map(([v, text]) => (
            <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${value === v ? 'bg-emerald-400/20 text-emerald-200 shadow-sm' : 'text-neutral-400 hover:text-white'}`}>
                {text}
            </button>
        ))}
    </div>
);

// Shared tree on the home page: both of you hang decorations and love notes; everything is saved.
export default function DecorateTree({ items, myName, onAdd, onRemove, onMove, Tag }) {
    const [picked, setPicked] = useState(null);
    const [color, setColor] = useState(BAUBLE_COLORS[0]);
    const [noteText, setNoteText] = useState('');
    const [openId, setOpenId] = useState(null);
    const [read, setRead] = useState(readNotes);
    const [status, setStatus] = useState('');
    const [selecting, setSelecting] = useState(false);
    const [selected, setSelected] = useState(() => new Set());
    const [drag, setDrag] = useState(null); // { id, x, y } while a decoration is being moved
    const [bursts, setBursts] = useState([]); // sparkles + drop-in for things just hung
    const [lights, setLights] = useState('warm');
    const [shaking, setShaking] = useState(false);
    const [muted, setMuted] = useState(readMuted);
    const wide = useSyncExternalStore(subscribeWide, getWide);
    const svgRef = useRef(null);
    const dragRef = useRef(null);

    const decorations = items.filter((d) => d.year === YEAR);
    const open = decorations.find((d) => d.id === openId);
    const selectedItems = decorations.filter((d) => selected.has(d.id));
    const palette = colorsFor(picked);
    const note = noteText.trim().slice(0, NOTE_MAX);
    const needsText = picked === 'note' && !note;
    const counts = decorations.reduce((acc, d) => (d.addedBy ? { ...acc, [d.addedBy]: (acc[d.addedBy] || 0) + 1 } : acc), {});

    useEffect(() => {
        if (!selecting) return;
        const onKey = (e) => { if (e.key === 'Escape') { setSelecting(false); setSelected(new Set()); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [selecting]);

    const toSvg = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svgRef.current.getScreenCTM().inverse());

    const celebrate = (data) => {
        const id = `${Date.now()}-${Math.random()}`;
        setBursts((b) => [...b, { id, key: spotKey(data), x: data.x, y: data.y }]);
        setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1200);
        if (!muted) jingle();
    };

    const add = (data) => {
        onAdd(data);
        celebrate(data);
        setStatus(`Hung ${(LABELS[data.kind] || 'a decoration').toLowerCase()} on the tree.`);
    };

    const hang = (x, y) => {
        if (!picked || needsText) return;
        const isNote = picked === 'note';
        add({
            kind: picked, x: Math.round(x), y: Math.round(y), year: YEAR,
            color: isNote ? pickOne(NOTE_COLORS) : palette?.includes(color) ? color : palette?.[0] || color,
            ...(isNote ? { text: note } : {}),
        });
        if (isNote) { setNoteText(''); setPicked(null); }
    };

    const surprise = () => {
        const kind = pickOne(KINDS.filter((k) => k.kind !== 'note')).kind;
        const [x, y] = randomSpot(decorations);
        add({ kind, x: Math.round(x), y: Math.round(y), year: YEAR, color: pickOne(colorsFor(kind) || BAUBLE_COLORS) });
    };

    const shake = () => {
        setShaking(true);
        setTimeout(() => setShaking(false), 900);
        if (!muted) jingle();
    };

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* ignore storage errors */ }
    };

    const onTreeClick = (e) => {
        if (!picked || selecting) return;
        const p = toSvg(e);
        if (onTree(p.x, p.y)) hang(p.x, p.y);
        else setStatus('That one missed the branches. Try a little closer to the middle.');
    };

    const openDecoration = (d) => {
        setOpenId(d.id);
        if (d.kind === 'note' && !read.has(d.id)) {
            const next = new Set(read).add(d.id);
            setRead(next);
            try { localStorage.setItem(READ_KEY, JSON.stringify([...next])); } catch { /* ignore storage errors */ }
        }
    };

    const toggleSelect = (d) => setSelected((s) => {
        const next = new Set(s);
        if (!next.delete(d.id)) next.add(d.id);
        return next;
    });

    const activate = (d) => (selecting ? toggleSelect(d) : openDecoration(d));

    const removeSelected = () => {
        if (!selectedItems.length) return;
        onRemove(selectedItems);
        setStatus(`Took ${selectedItems.length} off the tree.`);
        setSelected(new Set());
        if (selectedItems.some((d) => d.id === openId)) setOpenId(null);
    };

    const setMode = (mode) => {
        setSelecting(mode === 'select');
        setSelected(new Set());
        setPicked(null);
        setStatus('');
    };

    // Drag to move: a press that travels more than a few units becomes a drag; otherwise it is a tap.
    const onPointerDown = (e, d) => {
        if (e.button !== 0) return;
        const p = toSvg(e);
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { id: d.id, ox: p.x - d.x, oy: p.y - d.y, sx: p.x, sy: p.y, moved: false, x: d.x, y: d.y };
    };
    const onPointerMove = (e) => {
        const r = dragRef.current;
        if (!r) return;
        const p = toSvg(e);
        if (!r.moved && Math.hypot(p.x - r.sx, p.y - r.sy) < 4) return;
        r.moved = true;
        r.x = p.x - r.ox;
        r.y = p.y - r.oy;
        setDrag({ id: r.id, x: r.x, y: r.y });
    };
    const onPointerUp = () => {
        const r = dragRef.current;
        if (!r?.moved) { dragRef.current = null; return; }
        if (onTree(r.x, r.y)) { onMove(r.id, { x: Math.round(r.x), y: Math.round(r.y) }); setStatus('Moved it.'); }
        else setStatus('That spot is off the branches, so it went back.');
        setDrag(null);
        // Ignore the click browsers may fire right after a drag, but only briefly: if none comes, the next real tap must still work.
        r.endedAt = performance.now();
    };
    const onDecoClick = (e, d) => {
        e.stopPropagation();
        const r = dragRef.current;
        dragRef.current = null;
        if (r?.moved && performance.now() - (r.endedAt ?? 0) < 350) return;
        activate(d);
    };

    const pickKind = (kind) => {
        const next = picked === kind ? null : kind;
        setPicked(next);
        if (colorsFor(next)) setColor(colorsFor(next)[0]);
        setStatus('');
    };
    const preview = (kind) => (
        <svg viewBox="-18 -18 36 36" className="tray-preview w-9 h-9" aria-hidden="true">
            <Shape d={{ kind, x: 0, y: 0, color: picked === kind && colorsFor(kind) ? color : (colorsFor(kind) || NOTE_COLORS)[0] }} />
        </svg>
    );
    const header = (
        <div>
            <span className="text-[10px] tracking-[0.25em] font-bold text-emerald-300/90 uppercase">Decorate it together</span>
            <h2 className="text-3xl font-serif text-white tracking-tight mt-2">Our Christmas tree</h2>
            <p className="text-sm text-neutral-400 mt-2 leading-relaxed">
                Pick something, then tap a branch to hang it. Drag anything to move it. Love notes glow until they are opened.
            </p>
            {Object.keys(counts).length > 0 && (
                <p className="text-xs text-neutral-500 mt-3">{Object.entries(counts).map(([n, c]) => `${n} ${c}`).join(' · ')} decorations</p>
            )}
        </div>
    );
    const openPanel = open && (
        <div className="relative rounded-2xl border border-white/10 bg-white/5 max-lg:bg-neutral-900 p-5" role="dialog" aria-label={LABELS[open.kind]}>
            <button type="button" onClick={() => setOpenId(null)} aria-label="Close" className="absolute top-2 right-2 w-10 h-10 text-xl text-neutral-500 hover:text-white">×</button>
            {open.kind === 'note' ? (
                <div className="rounded-md p-5 shadow-lg -rotate-1" style={{ background: open.color, color: '#3b1f2b' }}>
                    {/* Fixed ink colours: the paper is always pastel, but the theme flips neutral-* shades in light mode. */}
                    <p className="font-serif italic text-xl leading-snug break-words">{open.text}</p>
                    <p className="text-xs mt-3" style={{ color: '#7a4a5c' }}>From {open.addedBy || 'someone special'} ♥</p>
                </div>
            ) : (
                <p className="text-sm text-neutral-300">{LABELS[open.kind]}<Tag name={open.addedBy} verb="Hung" /></p>
            )}
            <button type="button" onClick={() => { onRemove([open]); setOpenId(null); setStatus('Took it off the tree.'); }} className="mt-4 text-xs text-neutral-500 hover:text-rose-300">
                Take it off the tree
            </button>
        </div>
    );

    return (
        <div className={`deco-panel grid grid-cols-[1fr_4.25rem] sm:grid-cols-[1fr_5rem] lg:grid-cols-2 gap-x-3 gap-y-6 lg:gap-8 items-start lights-${lights}${shaking ? ' shaking' : ''}`}>
            {/* Phones: title above, then the tree with a narrow tray right beside it, so picking and hanging need no scrolling. */}
            <div className="col-span-2 lg:hidden">{header}</div>
            <style>{`
                @keyframes twinkle { 0%,100% { opacity:1 } 50% { opacity:.3 } }
                .tree-light { animation: twinkle 3s ease-in-out infinite; transition: opacity .4s; }
                @keyframes rainbow { 0% { fill:#f87171 } 25% { fill:#facc15 } 50% { fill:#4ade80 } 75% { fill:#60a5fa } 100% { fill:#f472b6 } }
                .lights-rainbow .tree-light:nth-child(3n) { fill:#60a5fa } .lights-rainbow .tree-light:nth-child(3n+1) { fill:#f87171 } .lights-rainbow .tree-light:nth-child(3n+2) { fill:#4ade80 }
                .lights-rainbow .tree-light { animation: twinkle 3s ease-in-out infinite, rainbow 4s linear infinite; }
                .lights-off .tree-light { animation: none; opacity: .12; }
                @keyframes glow { 0%,100% { transform:scale(1); opacity:.8 } 50% { transform:scale(1.2); opacity:1 } }
                .star-glow { transform-origin:200px 50px; animation: glow 3s ease-in-out infinite; }
                @keyframes spin { to { transform: rotate(360deg) } }
                .star-rays { animation: spin 40s linear infinite; }
                @keyframes sway { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
                .deco { animation: sway 4.5s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 0%; cursor: grab; transition: filter .2s; touch-action: none; }
                .deco.dragging { animation: none; cursor: grabbing; filter: drop-shadow(0 6px 6px rgba(0,0,0,.45)); }
                .deco:hover, .deco:focus-visible { outline: none; filter: brightness(1.2) drop-shadow(0 0 6px rgba(255,241,193,.9)); }
                @keyframes unread { 0%,100% { filter: drop-shadow(0 0 2px rgba(251,113,133,.6)) } 50% { filter: drop-shadow(0 0 9px rgba(251,113,133,1)) } }
                .deco.unread { animation: sway 4.5s ease-in-out infinite, unread 1.6s ease-in-out infinite; }
                @keyframes dropin { 0% { transform: translateY(-60px); opacity:0 } 60% { transform: translateY(4px); opacity:1 } 80% { transform: translateY(-3px) } 100% { transform: none } }
                .drop { animation: dropin .7s cubic-bezier(.3,1.4,.5,1) both; }
                @keyframes spark { from { transform: translate(0,0) scale(1); opacity:1 } to { transform: translate(var(--dx),var(--dy)) scale(.2); opacity:0 } }
                .spark { animation: spark .8s ease-out forwards; transform-box: fill-box; transform-origin: center; pointer-events: none; }
                @keyframes ring { to { stroke-dashoffset: -14 } }
                .sel-ring { animation: ring 1s linear infinite; pointer-events: none; }
                @keyframes shake { 0%,100% { transform: rotate(0) } 20% { transform: rotate(-2.5deg) } 40% { transform: rotate(2deg) } 60% { transform: rotate(-1.5deg) } 80% { transform: rotate(1deg) } }
                .shaking .tree-wrap > svg { animation: shake .8s ease-in-out; transform-origin: 50% 95%; }
                @keyframes jiggle { 0%,100% { transform: rotate(0) } 25% { transform: rotate(-18deg) } 75% { transform: rotate(18deg) } }
                .shaking .deco { animation: jiggle .27s ease-in-out 3; }
                /* Light theme only remaps neutral-* text; the pale accent text here needs deeper shades on the white card. */
                html[data-theme="light"] .deco-panel .text-emerald-200, html[data-theme="light"] .deco-panel .text-emerald-300, html[data-theme="light"] .deco-panel .text-emerald-300\\/90 { color: #047857; }
                html[data-theme="light"] .deco-panel .text-rose-200 { color: #be123c; }
                html[data-theme="light"] .deco-panel .tray-preview { filter: drop-shadow(0 0 .6px rgba(15,23,42,.7)); }
                @media (prefers-reduced-motion: reduce) {
                    .tree-light, .star-glow, .star-rays, .deco, .deco.unread, .drop, .spark, .sel-ring, .shaking .tree-wrap > svg, .shaking .deco { animation: none !important; }
                    .lights-off .tree-light { opacity: .12; }
                    .spark { display: none; }
                }
            `}</style>

            <div className="tree-wrap">
                <TreeBase
                    label="Our Christmas tree, decorated together" ref={svgRef} onClick={onTreeClick}
                    style={{ cursor: picked && !selecting ? 'copy' : 'default', touchAction: drag ? 'none' : undefined }}
                >
                    <Present x={140} w={38} h={28} body="#be123c" lid="#e11d48" ribbon="#fcd34d" />
                    <Present x={184} w={30} h={22} body="#1e40af" lid="#2563eb" ribbon="#e2e8f0" />
                    <Present x={222} w={32} h={32} body="#047857" lid="#059669" ribbon="#fecaca" />
                    {decorations.map((d, i) => {
                        const unread = d.kind === 'note' && d.addedBy !== myName && !read.has(d.id);
                        const isSel = selected.has(d.id);
                        const pos = drag?.id === d.id ? { ...d, x: drag.x, y: drag.y } : d;
                        const fresh = bursts.some((b) => b.key === spotKey(d));
                        return (
                            <g
                                key={d.id}
                                role="button" tabIndex={0}
                                aria-pressed={selecting ? isSel : undefined}
                                aria-label={`${LABELS[d.kind] || 'Decoration'}${d.addedBy ? ` from ${d.addedBy}` : ''}${unread ? ', not read yet' : ''}`}
                                className={`deco${unread ? ' unread' : ''}${drag?.id === d.id ? ' dragging' : ''}`}
                                style={{ animationDelay: `${(i * 0.35) % 4}s` }}
                                onClick={(e) => onDecoClick(e, d)}
                                onPointerDown={(e) => onPointerDown(e, d)}
                                onPointerMove={onPointerMove}
                                onPointerUp={onPointerUp}
                                onPointerCancel={() => { dragRef.current = null; setDrag(null); }}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(d); } }}
                            >
                                {isSel && <circle cx={pos.x} cy={pos.y} r="17" fill="rgba(110,231,183,.12)" stroke="#6ee7b7" strokeWidth="2" strokeDasharray="4 3" className="sel-ring" />}
                                <g className={fresh ? 'drop' : undefined}><Shape d={pos} /></g>
                            </g>
                        );
                    })}
                    {bursts.map((b) => (
                        <g key={b.id} aria-hidden="true">
                            {SPARKS.map(([dx, dy], i) => (
                                <circle key={i} cx={b.x} cy={b.y} r={i % 2 ? 1.6 : 2.4} fill={i % 3 ? '#fde68a' : '#fff'} className="spark"
                                    style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: '.45s' }} />
                            ))}
                        </g>
                    ))}
                </TreeBase>
            </div>

            {/* Phone tray: scrolls on its own, exactly as tall as the tree beside it. */}
            <div className="lg:hidden relative self-stretch">
                <div className="absolute inset-0 overflow-y-auto overscroll-contain flex flex-col gap-1.5 pr-0.5" role="group" aria-label="Decorations">
                    {KINDS.map(({ kind, label }) => (
                        <button key={kind} type="button" aria-pressed={picked === kind} aria-label={label} title={label} onClick={() => pickKind(kind)}
                            className={`shrink-0 flex items-center justify-center rounded-xl border min-h-11 py-1 transition-colors ${picked === kind ? 'border-emerald-300/70 bg-emerald-400/15' : 'border-white/10 bg-white/5'}`}>
                            {preview(kind)}
                        </button>
                    ))}
                </div>
            </div>

            <div className="col-span-2 lg:col-span-1 flex flex-col gap-5 lg:pt-12">
                <div className="hidden lg:block">{header}</div>

                {decorations.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-emerald-300/30 bg-emerald-400/5 p-4 flex items-center gap-4">
                        <span className="text-3xl" aria-hidden="true">🎄</span>
                        <div className="flex-1">
                            <p className="text-sm text-white font-medium">The branches are bare!</p>
                            <p className="text-xs text-neutral-400 mt-0.5">Be the first to hang something, or let the tree pick.</p>
                        </div>
                        <button type="button" onClick={surprise} className={`${chip} ${chipOn}`}>Surprise me</button>
                    </div>
                )}

                <Segmented label="Mode" value={selecting ? 'select' : 'decorate'} onChange={setMode}
                    options={[['decorate', 'Decorate'], ['select', 'Select & remove']]} />

                {!selecting ? (
                    <div className="space-y-4 max-lg:order-first">
                        <div className="hidden lg:grid grid-cols-4 gap-2" role="group" aria-label="Decorations">
                            {KINDS.map(({ kind, label }) => (
                                <button
                                    key={kind} type="button" aria-pressed={picked === kind}
                                    onClick={() => pickKind(kind)}
                                    className={`group flex flex-col items-center gap-1 rounded-2xl border p-2 transition-all ${picked === kind ? 'border-emerald-300/70 bg-emerald-400/15 shadow-[0_0_18px_rgba(110,231,183,.25)]' : 'border-white/10 bg-white/5 hover:border-white/30 hover:-translate-y-0.5'}`}
                                >
                                    {preview(kind)}
                                    <span className={`text-[11px] font-medium leading-tight text-center ${picked === kind ? 'text-emerald-200' : 'text-neutral-300'}`}>{label}</span>
                                </button>
                            ))}
                        </div>

                        {palette && (
                            <div className="flex flex-wrap gap-2" role="group" aria-label={`${LABELS[picked]} colour`}>
                                {palette.map((c) => (
                                    <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)}
                                        className={`w-7 h-7 rounded-full border-2 transition-transform ${color === c ? 'border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,.4)]' : 'border-white/10 hover:scale-105'}`} style={{ background: c }} />
                                ))}
                            </div>
                        )}

                        {picked === 'note' && (
                            <label className="block">
                                <span className="sr-only">Your note</span>
                                <input
                                    value={noteText} maxLength={NOTE_MAX} autoFocus
                                    onChange={(e) => setNoteText(e.target.value)}
                                    placeholder="Love you, sweetie"
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none focus:border-rose-300/50"
                                />
                                <span className="text-[10px] text-neutral-500 mt-1 block text-right">{noteText.length}/{NOTE_MAX}</span>
                            </label>
                        )}

                        {picked && (
                            <div className="flex items-center gap-3 flex-wrap">
                                <p className="text-xs text-neutral-400">{needsText ? 'Write your note first.' : 'Now tap a branch to hang it.'}</p>
                                <button type="button" disabled={needsText} onClick={() => hang(...randomSpot(decorations))}
                                    className="text-xs text-emerald-300 hover:text-emerald-200 underline underline-offset-4 disabled:opacity-40">
                                    Hang it anywhere
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-3">
                        <p className="text-xs text-neutral-400">Tap decorations to select them. Press Esc when you are done.</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => setSelected(new Set(decorations.map((d) => d.id)))} className={`${chip} ${chipOff}`}>Select all</button>
                            <button type="button" onClick={() => setSelected(new Set())} disabled={!selectedItems.length} className={`${chip} ${chipOff} disabled:opacity-40`}>Clear</button>
                            <button type="button" onClick={removeSelected} disabled={!selectedItems.length}
                                className={`${chip} border-rose-300/40 text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40`}>
                                Remove selected ({selectedItems.length})
                            </button>
                        </div>
                    </div>
                )}

                <div className="rounded-2xl border border-white/10 bg-white/5 p-3 flex flex-wrap items-center gap-2">
                    {decorations.length > 0 && <button type="button" onClick={surprise} className={`${chip} ${chipOff}`}>✨ Surprise me</button>}
                    <button type="button" onClick={shake} className={`${chip} ${chipOff}`}>Shake the tree</button>
                    <Segmented label="Lights" value={lights} onChange={setLights} options={LIGHTS} />
                    <button type="button" onClick={toggleMute} aria-pressed={!muted} aria-label="Jingle sound"
                        className={`${chip} ${muted ? chipOff : chipOn}`}>
                        {muted ? '🔕 Sound off' : '🔔 Sound on'}
                    </button>
                </div>

                <p className="text-xs text-neutral-400 min-h-4" role="status" aria-live="polite">{status}</p>

                {wide && openPanel}
            </div>

            {/* Phones: open notes as a sheet over the screen. Portalled, since the frosted card around us would trap position:fixed. */}
            {!wide && openPanel && createPortal(
                <div className="fixed inset-0 z-[60] flex items-end p-3" onClick={() => setOpenId(null)}>
                    <div className="absolute inset-0 bg-black/45" aria-hidden="true" />
                    <div className="relative w-full" onClick={(e) => e.stopPropagation()}>{openPanel}</div>
                </div>,
                document.body,
            )}
        </div>
    );
}
