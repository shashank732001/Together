import { useState, useRef, useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellOff, ChevronDown, Check } from 'lucide-react';
import { TreeBase, halfWidthAt, Present, SNOW_TIPS } from './treeArt';
import { KINDS, LABELS, BAUBLE_COLORS, NOTE_COLORS, Shape } from './treeDecorations';
import { newAudioContext } from './shared';

// Spoken names for the bauble swatches (same order as BAUBLE_COLORS); other palettes fall back to the hex.
const COLOUR_NAMES = Object.fromEntries(BAUBLE_COLORS.map((c, i) => [c, ['red', 'gold', 'blue', 'purple', 'green', 'pink', 'silver'][i]]));

// Matches Tailwind's lg breakpoint: below it the tapped decoration opens as a pop-up sheet.
const WIDE = '(min-width: 1024px)';
const subscribeWide = (cb) => { const m = matchMedia(WIDE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
const getWide = () => matchMedia(WIDE).matches;

const NOTE_MAX = 60;
const READ_KEY = 'tree_notes_read';
const MUTE_KEY = 'tree_jingle_muted';
const YEAR = new Date().getFullYear(); // each December gets a fresh tree; older years stay saved
const LIGHTS = [['warm', 'Warm'], ['rainbow', 'Rainbow'], ['off', 'Off']];
const SHAKE_MS = 5200; // long enough for the snow to settle back on the branches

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
const colorsFor = (kind) => KINDS.find((k) => k.kind === kind)?.colors || null;
console.assert(colorsFor('bauble')?.length > 0 && colorsFor('candy') === null, 'colorsFor');

// "Sat, 6 Dec, 9:41 pm · 19 days before Christmas", so the tree reads like a diary of the season.
const hungWhen = (ms) => {
    if (!Number.isFinite(ms)) return '';
    const d = new Date(ms);
    const when = d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const left = d.getMonth() === 11 ? 25 - d.getDate() : -1;
    const tag = left > 1 ? `${left} days before Christmas` : left === 1 ? 'Christmas Eve' : left === 0 ? 'Christmas Day' : '';
    return tag ? `${when} · ${tag}` : when;
};
console.assert(hungWhen(new Date(2026, 11, 24, 20).getTime()).endsWith('Christmas Eve') && hungWhen(undefined) === '', 'hungWhen');

const readNotes = () => {
    try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]')); } catch { return new Set(); }
};
const readMuted = () => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
};

// A small synthesized sleigh-bell chime. Loud enough for a phone speaker; see newAudioContext for the iPhone part.
let audio;
const jingle = () => {
    try {
        audio ||= newAudioContext();
        if (audio.state !== 'running') audio.resume(); // phones suspend it in the background ("interrupted" on iOS)
        const t = audio.currentTime + 0.02;
        [1568, 2093, 2637, 3136].forEach((f, i) => {
            const o = audio.createOscillator(), g = audio.createGain(), at = t + i * 0.055;
            o.type = 'triangle';
            o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.14, at + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 0.8);
            o.connect(g).connect(audio.destination);
            o.start(at);
            o.stop(at + 0.85);
        });
    } catch { /* no audio, no problem */ }
};

const SPARKS = Array.from({ length: 10 }, (_, i) => [Math.cos((i * Math.PI) / 5) * 24, Math.sin((i * Math.PI) / 5) * 24]);
const spotKey = (d) => `${d.kind}:${Math.round(d.x)}:${Math.round(d.y)}`;

// Snow shaken loose: from the snowy tips and from inside the branches, drifting down to the ground.
const FLAKES = [...SNOW_TIPS, ...Array.from({ length: 30 }, () => randomSpot([]))].map(([x, y], i) => ({
    x, y, r: 0.9 + ((i * 7) % 5) * 0.35,
    dx: ((i * 37) % 23) - 11, dy: 528 - y - ((i * 13) % 18),
    dur: 1 + ((i * 11) % 9) / 10, delay: ((i * 17) % 10) / 20,
}));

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

const Preview = ({ kind, color, size = 'w-9 h-9' }) => (
    <svg viewBox="-18 -18 36 36" className={`tray-preview ${size} shrink-0`} aria-hidden="true">
        <Shape d={{ kind, x: 0, y: 2, color: color || (colorsFor(kind) || NOTE_COLORS)[0] }} />
    </svg>
);

// One dropdown for every decoration: shows what you are holding, opens a grid with a preview of each.
const DecorationPicker = ({ value, color, onChange }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return;
        const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        const esc = (e) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); } };
        document.addEventListener('pointerdown', away);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
    }, [open]);
    return (
        <div ref={ref} className="relative">
            <button type="button" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}
                className="w-full flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 pl-2 pr-4 py-2 text-left transition-colors hover:border-white/25 focus-visible:outline-none focus-visible:border-emerald-300/60">
                <span className="w-11 h-11 rounded-xl bg-black/25 flex items-center justify-center"><Preview kind={value} color={color} /></span>
                <span className="flex-1 min-w-0">
                    <span className="block text-[11px] text-neutral-500">Decoration</span>
                    <span className="block text-sm text-white font-medium truncate">{LABELS[value]}</span>
                </span>
                <ChevronDown size={18} className={`text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {open && (
                <div className="absolute z-30 left-0 right-0 mt-2 rounded-2xl border border-white/10 bg-neutral-900/95 shadow-2xl shadow-black/50 p-1.5 grid grid-cols-2 gap-1 max-h-80 overflow-y-auto overscroll-contain"
                    role="group" aria-label="Decorations">
                    {KINDS.map(({ kind, label }) => (
                        <button key={kind} type="button" aria-pressed={value === kind}
                            onClick={() => { onChange(kind); setOpen(false); }}
                            className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-left transition-colors ${value === kind ? 'bg-emerald-400/10 text-emerald-100' : 'text-neutral-300 hover:bg-white/5 hover:text-white'}`}>
                            <Preview kind={kind} size="w-8 h-8" />
                            <span className="flex-1 truncate">{label}</span>
                            {value === kind && <Check size={14} className="text-emerald-300 shrink-0" aria-hidden="true" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

// Shared tree on the home page: both of you hang decorations and love notes; everything is saved.
export default function DecorateTree({ items, myName, onAdd, onRemove, onMove, Tag }) {
    const [picked, setPicked] = useState(KINDS[0].kind);
    const [color, setColor] = useState(BAUBLE_COLORS[0]);
    const [noteText, setNoteText] = useState('');
    const [openId, setOpenId] = useState(null);
    const [read, setRead] = useState(readNotes);
    const [status, setStatus] = useState('');
    const [drag, setDrag] = useState(null); // { id, x, y } while a decoration is being moved
    const [bursts, setBursts] = useState([]); // sparkles + drop-in for things just hung
    const [lights, setLights] = useState('warm');
    const [shake, setShake] = useState(0); // counts shakes; 0 = still
    const [muted, setMuted] = useState(readMuted);
    const wide = useSyncExternalStore(subscribeWide, getWide);
    const svgRef = useRef(null);
    const dragRef = useRef(null);
    const shakeTimer = useRef();
    useEffect(() => () => clearTimeout(shakeTimer.current), []);

    const decorations = items.filter((d) => d.year === YEAR);
    const open = decorations.find((d) => d.id === openId);
    const sheetRef = useRef(null);
    // Once a held touch is dragging, stop the page from scrolling under the finger (touch-action alone can't change mid-gesture).
    useEffect(() => {
        const el = svgRef.current;
        const stop = (e) => { if (dragRef.current?.armed && e.cancelable) e.preventDefault(); };
        el?.addEventListener('touchmove', stop, { passive: false });
        return () => el?.removeEventListener('touchmove', stop);
    }, []);
    const sheetOpen = !wide && !!open;
    // Phone sheet: Escape closes it, focus moves in on open and back to the tree on close.
    useEffect(() => {
        if (!sheetOpen) return;
        sheetRef.current?.focus();
        const onKey = (e) => { if (e.key === 'Escape') setOpenId(null); };
        document.addEventListener('keydown', onKey);
        const tree = svgRef.current;
        return () => { document.removeEventListener('keydown', onKey); tree?.focus({ preventScroll: true }); };
    }, [sheetOpen]);
    const palette = colorsFor(picked);
    const note = noteText.trim().slice(0, NOTE_MAX);
    const counts = decorations.reduce((acc, d) => (d.addedBy ? { ...acc, [d.addedBy]: (acc[d.addedBy] || 0) + 1 } : acc), {});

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

    const hang = (x, y) => add({
        kind: picked, x: Math.round(x), y: Math.round(y), year: YEAR,
        color: palette?.includes(color) ? color : palette?.[0] || color,
    });

    const hangNote = (e) => {
        e.preventDefault();
        if (!note) return;
        const [x, y] = randomSpot(decorations);
        add({ kind: 'note', x: Math.round(x), y: Math.round(y), year: YEAR, color: pickOne(NOTE_COLORS), text: note });
        setNoteText('');
    };

    const surprise = () => {
        const kind = pickOne(KINDS).kind;
        const [x, y] = randomSpot(decorations);
        add({ kind, x: Math.round(x), y: Math.round(y), year: YEAR, color: pickOne(colorsFor(kind) || BAUBLE_COLORS) });
    };

    const shakeTree = () => {
        setShake((n) => n + 1);
        clearTimeout(shakeTimer.current);
        shakeTimer.current = setTimeout(() => setShake(0), SHAKE_MS);
        if (!muted) jingle();
    };

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        if (!next) jingle(); // audio unlocks on a tap, so turning sound on is the moment to play it
        try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* ignore storage errors */ }
    };

    const onTreeClick = (e) => {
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

    // Drag to move: a press that travels more than a few units becomes a drag; otherwise it is a tap.
    const onPointerDown = (e, d) => {
        if (e.button !== 0) return;
        const p = toSvg(e);
        const el = e.currentTarget, id = e.pointerId;
        const r = dragRef.current = { id: d.id, ox: p.x - d.x, oy: p.y - d.y, sx: p.x, sy: p.y, cx: e.clientX, cy: e.clientY, moved: false, armed: e.pointerType !== 'touch', x: d.x, y: d.y };
        if (r.armed) el.setPointerCapture(id);
        // Touch: only a ~250 ms hold starts a drag; a quick swipe is left to scroll the page.
        else r.timer = setTimeout(() => { r.armed = true; try { el.setPointerCapture(id); } catch { /* pointer already gone */ } }, 250);
    };
    const onPointerMove = (e) => {
        const r = dragRef.current;
        if (!r) return;
        if (!r.armed) {
            if (Math.hypot(e.clientX - r.cx, e.clientY - r.cy) > 10) { clearTimeout(r.timer); dragRef.current = null; }
            return;
        }
        const p = toSvg(e);
        if (!r.moved && Math.hypot(p.x - r.sx, p.y - r.sy) < 4) return;
        r.moved = true;
        r.x = p.x - r.ox;
        r.y = p.y - r.oy;
        setDrag({ id: r.id, x: r.x, y: r.y });
    };
    const onPointerUp = () => {
        const r = dragRef.current;
        clearTimeout(r?.timer);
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
        openDecoration(d);
    };

    const pickKind = (kind) => {
        setPicked(kind);
        if (colorsFor(kind)) setColor(colorsFor(kind)[0]);
        setStatus('');
    };

    const header = (
        <div>
            <span className="text-[10px] tracking-[0.25em] font-bold text-emerald-300/90 uppercase">Decorate it together</span>
            <h2 className="text-3xl font-serif text-white tracking-tight mt-2">Our Christmas tree</h2>
            <p className="text-sm text-neutral-400 mt-2 leading-relaxed">
                Choose a decoration and tap a branch to hang it. Tap anything on the tree to see who hung it, and when.
            </p>
            {Object.keys(counts).length > 0 && (
                <p className="text-xs text-neutral-500 mt-3">{Object.entries(counts).map(([n, c]) => `${n} hung ${c}`).join(' · ')}</p>
            )}
        </div>
    );
    const when = open && hungWhen(open.createdAt);
    const openPanel = open && (
        <div className="relative rounded-2xl border border-white/10 bg-white/5 max-lg:bg-neutral-900 p-5" role="region" aria-live="polite" aria-label={LABELS[open.kind]}>
            <button type="button" onClick={() => setOpenId(null)} aria-label="Close" className="absolute top-2 right-2 w-10 h-10 text-xl text-neutral-500 hover:text-white">×</button>
            {open.kind === 'note' ? (
                <div className="rounded-md p-5 shadow-lg -rotate-1 mr-8" style={{ background: open.color, color: '#3b1f2b' }}>
                    {/* Fixed ink colours: the paper is always pastel, but the theme flips neutral-* shades in light mode. */}
                    <p className="font-serif italic text-xl leading-snug break-words">{open.text}</p>
                    <p className="text-xs mt-3" style={{ color: '#7a4a5c' }}>From {open.addedBy || 'someone special'} ♥</p>
                </div>
            ) : (
                <div className="flex items-center gap-3 pr-8">
                    <span className="w-12 h-12 rounded-xl bg-black/25 flex items-center justify-center"><Preview kind={open.kind} color={open.color} size="w-10 h-10" /></span>
                    <p className="text-sm text-neutral-300">{LABELS[open.kind] || 'Decoration'}<Tag name={open.addedBy} verb="Hung" /></p>
                </div>
            )}
            {when && <p className="text-xs text-amber-200/80 mt-3">Hung {when}</p>}
            <button type="button" onClick={() => { onRemove([open]); setOpenId(null); setStatus('Took it off the tree.'); }} className="mt-4 text-xs text-neutral-500 hover:text-rose-300">
                Take it off the tree
            </button>
        </div>
    );

    return (
        <div className={`deco-panel grid lg:grid-cols-2 lg:grid-rows-[auto_auto_auto_auto_auto_1fr] gap-x-8 gap-y-5 items-start lights-${lights}${shake ? ' shaking' : ''}`}>
            <style>{`
                @keyframes twinkle { 0%,100% { opacity:1 } 50% { opacity:.55 } }
                .tree-light { animation: twinkle 3.2s ease-in-out infinite; transition: opacity .4s, color .4s; }
                .lights-rainbow .tree-light { color: var(--c); }
                .lights-off .tree-light { animation: none; opacity: .1; }
                @keyframes glow { 0%,100% { transform:scale(1); opacity:.85 } 50% { transform:scale(1.12); opacity:1 } }
                .star-glow { transform-origin:200px 50px; animation: glow 3.5s ease-in-out infinite; }
                /* Hung things float: a slow pendulum from the hook with a slight bob, like a breeze through the branches. */
                @keyframes sway { 0%,100% { transform: rotate(-6deg) translateY(0) } 25% { transform: rotate(0) translateY(1.6px) } 50% { transform: rotate(6deg) translateY(0) } 75% { transform: rotate(0) translateY(1.6px) } }
                .deco { animation: sway var(--sway-dur, 4.6s) ease-in-out var(--sway-delay, 0s) infinite; transform-box: fill-box; transform-origin: 50% 0%; cursor: grab; transition: filter .2s; touch-action: pan-y; }
                .deco.dragging { animation: none; cursor: grabbing; filter: drop-shadow(0 6px 6px rgba(0,0,0,.45)); }
                .deco:hover, .deco:focus-visible { outline: none; filter: brightness(1.15) drop-shadow(0 0 5px rgba(255,226,160,.8)); }
                @keyframes unread { 0%,100% { filter: drop-shadow(0 0 2px rgba(251,113,133,.6)) } 50% { filter: drop-shadow(0 0 9px rgba(251,113,133,1)) } }
                .deco.unread { animation: sway var(--sway-dur, 4.6s) ease-in-out var(--sway-delay, 0s) infinite, unread 1.6s ease-in-out infinite; }
                @keyframes dropin { 0% { transform: translateY(-60px); opacity:0 } 60% { transform: translateY(4px); opacity:1 } 80% { transform: translateY(-3px) } 100% { transform: none } }
                .drop { animation: dropin .7s cubic-bezier(.3,1.4,.5,1) both; }
                @keyframes spark { from { transform: translate(0,0) scale(1); opacity:1 } to { transform: translate(var(--dx),var(--dy)) scale(.2); opacity:0 } }
                .spark { animation: spark .8s ease-out forwards; transform-box: fill-box; transform-origin: center; pointer-events: none; }
                /* Only the tree sways, pivoting on its trunk; the ground, presents and friends stay still. */
                @keyframes shake { 0%,100% { transform: rotate(0) } 12% { transform: rotate(-2.6deg) } 28% { transform: rotate(2.2deg) } 44% { transform: rotate(-1.6deg) } 60% { transform: rotate(1deg) } 76% { transform: rotate(-.5deg) } }
                .shaking .tree-body { animation: shake 1.1s ease-in-out; }
                @keyframes jiggle { 0%,100% { transform: rotate(0) } 25% { transform: rotate(-14deg) } 75% { transform: rotate(14deg) } }
                .shaking .deco { animation: jiggle .3s ease-in-out 3; }
                @keyframes fall { 0% { transform: translate(0,0); opacity: 0 } 10% { opacity: 1 } 85% { opacity: .9 } 100% { transform: translate(var(--dx), var(--dy)); opacity: 0 } }
                /* The snow on the branches is knocked off, then slowly settles back as if it is still snowing. */
                @keyframes shed { 0% { opacity: 1; transform: none } 8% { opacity: .08; transform: translateY(7px) } 30% { opacity: .1; transform: none } 100% { opacity: 1 } }
                .shaking .tree-snow { animation: shed 5s ease-in both; }
                .flake { animation: fall var(--dur) cubic-bezier(.45,.05,.75,.6) var(--delay) both; pointer-events: none; }
                /* Light theme only remaps neutral-* text; the pale accent text here needs deeper shades on the white card. */
                html[data-theme="light"] .deco-panel .text-emerald-200, html[data-theme="light"] .deco-panel .text-emerald-100, html[data-theme="light"] .deco-panel .text-emerald-300, html[data-theme="light"] .deco-panel .text-emerald-300\\/90 { color: #047857; }
                html[data-theme="light"] .deco-panel .text-amber-200\\/80 { color: #92400e; }
                html[data-theme="light"] .deco-panel .tray-preview { filter: drop-shadow(0 0 .6px rgba(15,23,42,.7)); }
                @media (prefers-reduced-motion: reduce) {
                    .tree-light, .star-glow, .deco, .deco.unread, .drop, .spark, .shaking .tree-body, .shaking .deco, .shaking .tree-snow { animation: none !important; }
                    .lights-off .tree-light { opacity: .1; }
                    .spark, .flake { display: none; }
                }
            `}</style>

            <div className="lg:col-start-2 lg:row-start-1 lg:pt-12">{header}</div>

            {/* Phones: the picker sits right above the tree, so choosing and hanging need no scrolling. */}
            <div className="lg:col-start-2 lg:row-start-2 space-y-3">
                <DecorationPicker value={picked} color={color} onChange={pickKind} />
                {palette && (
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`${LABELS[picked]} colour`}>
                        {palette.map((c) => (
                            <button key={c} type="button" aria-label={`Colour ${COLOUR_NAMES[c] || c}`} aria-pressed={color === c} onClick={() => setColor(c)}
                                className={`w-7 h-7 rounded-full border-2 transition-transform ${color === c ? 'border-white scale-110' : 'border-white/10 hover:scale-105'}`}
                                style={{ background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,.55), transparent 35%), ${c}` }} />
                        ))}
                    </div>
                )}
                <p className="text-xs text-neutral-400">
                    Tap a branch to hang it, or{' '}
                    <button type="button" onClick={() => hang(...randomSpot(decorations))} className="text-emerald-300 hover:text-emerald-200 underline underline-offset-4">hang it anywhere</button>.
                </p>
            </div>

            <div className="tree-wrap lg:col-start-1 lg:row-start-1 lg:row-span-6">
                <TreeBase
                    label="Our Christmas tree, decorated together" ref={svgRef} onClick={onTreeClick}
                    tabIndex={-1} style={{ cursor: 'copy', outline: 'none', touchAction: drag ? 'none' : undefined }}
                    ground={<>
                        <Present x={140} w={38} h={28} body="#9f1239" lid="#be123c" ribbon="#e8c065" />
                        <Present x={184} w={30} h={22} body="#1e3a8a" lid="#1d4ed8" ribbon="#e2e8f0" />
                        <Present x={222} w={32} h={32} body="#065f46" lid="#047857" ribbon="#fecaca" />
                        {shake > 0 && (
                            <g key={shake} fill="#f8fbff" aria-hidden="true">
                                {FLAKES.map((f, i) => (
                                    <circle key={i} cx={f.x} cy={f.y} r={f.r} className="flake"
                                        style={{ '--dx': `${f.dx}px`, '--dy': `${f.dy}px`, '--dur': `${f.dur}s`, '--delay': `${f.delay}s` }} />
                                ))}
                            </g>
                        )}
                    </>}
                >
                    {decorations.map((d, i) => {
                        const unread = d.kind === 'note' && d.addedBy !== myName && !read.has(d.id);
                        const pos = drag?.id === d.id ? { ...d, x: drag.x, y: drag.y } : d;
                        const fresh = bursts.some((b) => b.key === spotKey(d));
                        return (
                            <g
                                key={d.id}
                                role="button" tabIndex={0}
                                aria-label={`${LABELS[d.kind] || 'Decoration'}${d.addedBy ? ` from ${d.addedBy}` : ''}${unread ? ', not read yet' : ''}`}
                                className={`deco${unread ? ' unread' : ''}${drag?.id === d.id ? ' dragging' : ''}`}
                                style={{ '--sway-delay': `${-((i * 1.7) % 4.6)}s`, '--sway-dur': `${4.2 + (i % 5) * 0.25}s` }}
                                onClick={(e) => onDecoClick(e, d)}
                                onPointerDown={(e) => onPointerDown(e, d)}
                                onPointerMove={onPointerMove}
                                onPointerUp={onPointerUp}
                                onPointerCancel={() => { clearTimeout(dragRef.current?.timer); dragRef.current = null; setDrag(null); }}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDecoration(d); } }}
                            >
                                {/* a soft warm glow behind each decoration, as if the tree lights catch it */}
                                <circle cx={pos.x} cy={pos.y} r="17" fill="url(#ta-warm)" opacity=".45" />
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

            <form onSubmit={hangNote} className="lg:col-start-2 lg:row-start-3 flex gap-2">
                <label className="flex-1">
                    <span className="sr-only">Love note</span>
                    <input
                        value={noteText} maxLength={NOTE_MAX}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Write a love note…"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none focus:border-rose-300/50"
                    />
                </label>
                <button type="submit" disabled={!note}
                    className="shrink-0 rounded-xl px-4 text-sm font-medium border border-rose-300/40 text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 transition-colors">
                    Hang note
                </button>
            </form>

            <div className="lg:col-start-2 lg:row-start-4 rounded-2xl border border-white/10 bg-white/5 p-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={surprise} className={`${chip} ${chipOff}`}>Surprise me</button>
                <button type="button" onClick={shakeTree} className={`${chip} ${chipOff}`}>Shake the tree</button>
                <Segmented label="Lights" value={lights} onChange={setLights} options={LIGHTS} />
                <button type="button" onClick={toggleMute} aria-pressed={!muted} aria-label="Jingle sound"
                    className={`${chip} ${muted ? chipOff : chipOn}`}>
                    <span className="inline-flex items-center gap-1.5">{muted ? <BellOff size={13} aria-hidden="true" /> : <Bell size={13} aria-hidden="true" />}{muted ? 'Sound off' : 'Sound on'}</span>
                </button>
            </div>

            <div className="lg:col-start-2 lg:row-start-5 space-y-4">
                <p className="text-xs text-neutral-400 min-h-4" role="status" aria-live="polite">{status}</p>
                {wide && openPanel}
            </div>

            {/* Phones: the tapped decoration opens as a sheet. Portalled, since the frosted card around us would trap position:fixed. */}
            {!wide && openPanel && createPortal(
                <div className="fixed inset-0 z-[60] flex items-end p-3" onClick={() => setOpenId(null)}>
                    <div className="absolute inset-0 bg-black/45" aria-hidden="true" />
                    <div ref={sheetRef} role="dialog" aria-modal="true" aria-label={LABELS[open.kind]} tabIndex={-1} className="relative w-full outline-none" onClick={(e) => e.stopPropagation()}>{openPanel}</div>
                </div>,
                document.body,
            )}
        </div>
    );
}
