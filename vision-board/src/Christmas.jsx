import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { X, Music, VolumeX } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { auth, db, appId, newAudioContext, START_DATE, CHRISTMAS_DAY, XMAS_OPENED_KEY, isSessionActive, isChristmasOpen } from './shared';
import { GiftBox, SantaSleigh, Snow } from './SantaDelivery';
import { TreeBase, Present, FacetStar, halfWidthAt } from './treeArt';
import { Shape, LABELS } from './treeDecorations';

// ---------- Jingle Bells (public domain), played as a little music box with Web Audio ----------
const FREQ = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
const BASS = { C: 130.81, F: 174.61, G: 196.0 };
const HALF_A = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2';
const HALF_B = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 G1 G1 F1 D1 C4';
const MELODY = `${HALF_A} ${HALF_B}`.split(' ').map(t => ({ note: t[0], beats: Number(t.slice(1)) }));
const BASS_LINE = 'CCCCFCGGCCCCFCGC'; // one root per bar
const BEAT_S = 0.3;
const LOOP_BEATS = MELODY.reduce((s, n) => s + n.beats, 0);
console.assert(LOOP_BEATS === BASS_LINE.length * 4, 'Jingle Bells melody must fill every bar');

function startMusicBox() {
    const ctx = newAudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.18;
    master.connect(ctx.destination);

    const tone = (freq, at, len, gain, type = 'sine') => {
        [[1, gain], [2, gain * 0.3], [3, gain * 0.08]].forEach(([mult, g]) => {
            const osc = ctx.createOscillator();
            const env = ctx.createGain();
            osc.type = type;
            osc.frequency.value = freq * mult;
            env.gain.setValueAtTime(0.0001, at);
            env.gain.exponentialRampToValueAtTime(g, at + 0.01);
            env.gain.exponentialRampToValueAtTime(0.0001, at + len);
            osc.connect(env).connect(master);
            osc.start(at);
            osc.stop(at + len + 0.05);
        });
    };

    let timer;
    const scheduleLoop = (start) => {
        let t = start;
        MELODY.forEach(({ note, beats }) => { tone(FREQ[note], t, Math.max(0.6, beats * BEAT_S * 1.4), 0.5); t += beats * BEAT_S; });
        [...BASS_LINE].forEach((root, bar) => {
            const at = start + bar * 4 * BEAT_S;
            tone(BASS[root], at, 1.2, 0.35, 'triangle');
            tone(BASS[root] * 1.5, at + 2 * BEAT_S, 1.0, 0.2, 'triangle');
        });
        const next = start + LOOP_BEATS * BEAT_S + 0.6; // short breath between loops
        timer = setTimeout(() => scheduleLoop(next), (next - ctx.currentTime - 1.5) * 1000);
    };
    scheduleLoop(ctx.currentTime + 0.1);

    return {
        setMuted: (m) => (m ? ctx.suspend() : ctx.resume()),
        stop: () => { clearTimeout(timer); ctx.close(); },
    };
}

const ROW_YS = [124, 164, 204, 244, 284, 324, 364, 404, 446];
const GAP = 40, EDGE = 17;
// Ornament spots in reading order (top row first, left to right), so sort order == position on the tree.
const SPOTS = ROW_YS.flatMap((y) => {
    const max = halfWidthAt(y) - EDGE;
    const centred = [], split = [];
    for (let o = -Math.floor(max / GAP) * GAP; o <= max; o += GAP) centred.push(o);
    for (let o = -(Math.floor((max - GAP / 2) / GAP) * GAP + GAP / 2); o <= max; o += GAP) split.push(o);
    return (split.length > centred.length ? split : centred).map((o) => [200 + o, y]);
});
console.assert(SPOTS.every(([x, y]) => Math.abs(x - 200) <= halfWidthAt(y) - EDGE + 0.01), 'ornament spot outside the tree');
// Spread n ornaments evenly over the whole tree. Still in reading order, so the best-rated stay on top.
const spreadSpots = (n) => (n <= 1 ? Array(n).fill(0) : Array.from({ length: n }, (_, i) => Math.round((i * (SPOTS.length - 1)) / (n - 1))));
console.assert(SPOTS.every((_, k) => new Set(spreadSpots(k + 1)).size === k + 1), 'two ornaments on one spot');

const ORNAMENT_COLORS = ['#e11d48', '#93c5fd', '#f9a8d4', '#e2e8f0', '#a78bfa', '#5eead4', '#fb7185'];
const ornamentColor = (m, i) => (m.rating === 5 ? '#fbbf24' : ORNAMENT_COLORS[i % ORNAMENT_COLORS.length]);

// Used only if the memory book has no completed memories yet.
const FALLBACK = [
    { text: 'The night it all began', date: 'AUG 3', rating: 5 },
    { text: 'Every late-night conversation', rating: 5 },
    { text: 'The first time you laughed at my terrible joke', rating: 4 },
    { text: 'Every “one more episode”', rating: 4 },
    { text: 'All the adventures still to come' },
];

// 5-star memories hang at the top, then 4, 3 … unrated at the bottom; oldest first within a rating.
const pickMemories = (items) => [...(items.length ? items : FALLBACK)]
    .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (a.createdAt || 0) - (b.createdAt || 0))
    .slice(0, SPOTS.length);

// Every memory gets its own kind of decoration, in an order that keeps neighbours different;
// kinds only repeat once there are more memories than kinds. 5-star memories are tinted gold.
const MEMORY_KINDS = ['gingerbread', 'bauble', 'bell', 'heart', 'snowman', 'gift', 'candy', 'stripe', 'snowflake', 'bow', 'mistletoe', 'glitter'];
const memoryDecoration = (m, i, [x, y]) => ({ kind: MEMORY_KINDS[i % MEMORY_KINDS.length], x, y, color: ornamentColor(m, i) });
// Wiggle-and-glow hint: each decoration takes a turn every NUDGE_S seconds, staggered so only one or two move at once.
const NUDGE_S = 9;
console.assert(MEMORY_KINDS.every((k) => k in LABELS), 'memory tree uses a decoration kind the home tree does not have');

// Same tree as the home page (lights, garland, elves, reindeer); gold stars fill spots without a memory.
const Tree = ({ memories, onSelect }) => {
    const used = spreadSpots(memories.length);
    const free = SPOTS.filter((_, k) => !used.includes(k));
    return (
        <TreeBase label="Christmas tree of our memories" ground={<>
            <Present x={128} w={40} h={30} body="#be123c" lid="#e11d48" ribbon="#fcd34d" />
            <Present x={172} w={26} h={20} body="#1e40af" lid="#2563eb" ribbon="#e2e8f0" />
            <Present x={204} w={30} h={26} body="#047857" lid="#059669" ribbon="#fecaca" />
            <Present x={238} w={28} h={36} body="#6d28d9" lid="#7c3aed" ribbon="#fde68a" />
        </>}>
            {free.map(([x, y], i) => (
                <g key={i} className="tree-light" style={{ animationDelay: `${(i * 0.53) % 3}s` }}><FacetStar cx={x} cy={y} R={7.5} /></g>
            ))}
            {memories.map((m, i) => {
                const [x, y] = SPOTS[used[i]];
                return (
                    <g
                        key={m.id || i}
                        role="button" tabIndex={0}
                        aria-label={`Memory${m.rating ? `, ${m.rating} stars` : ''}: ${m.text}`}
                        onClick={() => onSelect(i)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(i); } }}
                        className="ornament cursor-pointer focus:outline-none"
                        style={{ animationDelay: `${(i * 0.35) % 4}s` }}
                    >
                        <g className="nudge" style={{ animationDelay: `${(i * 1.37) % NUDGE_S}s` }}>
                            <circle cx={x} cy={y} r="20" fill="url(#ta-warm)" className="nudge-glow" style={{ animationDelay: `${(i * 1.37) % NUDGE_S}s` }} />
                            <circle cx={x} cy={y} r="18" fill="transparent" />
                            <Shape d={memoryDecoration(m, i, [x, y])} />
                        </g>
                    </g>
                );
            })}
        </TreeBase>
    );
};


const SkyScene = () => (
    <div className="absolute inset-x-0 top-0 h-[760px] pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute top-[-120px] left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full bg-[radial-gradient(closest-side,rgba(251,191,36,0.10),transparent)]" />
        <div className="absolute top-[30%] left-[-10%] w-[620px] h-[620px] -translate-x-[100px] -translate-y-[100px] bg-[radial-gradient(closest-side,rgba(16,185,129,0.10),transparent)]" />
        <div className="absolute top-[10%] right-[-8%] w-[580px] h-[580px] translate-x-[100px] -translate-y-[100px] bg-[radial-gradient(closest-side,rgba(244,63,94,0.10),transparent)]" />
        {/* Christmas moon: warmer than the home page's, same construction (lit disc, faint maria, wide halo). */}
        <div className="absolute top-16 right-[9%] w-20 h-20 sm:w-28 sm:h-28">
            <div className="absolute -inset-[140%] rounded-full bg-[radial-gradient(circle,rgba(253,230,138,0.2)_0%,rgba(253,230,138,0.06)_30%,rgba(253,230,138,0)_62%)]" />
            <svg viewBox="0 0 100 100" className="relative w-full h-full">
                <defs>
                    <radialGradient id="xmas-moon" cx="0.36" cy="0.32" r="0.75">
                        <stop offset="0" stopColor="#fffdf3" /><stop offset="0.55" stopColor="#fbefc8" /><stop offset="1" stopColor="#d9c48e" />
                    </radialGradient>
                </defs>
                <circle cx="50" cy="50" r="48" fill="url(#xmas-moon)" />
                <g fill="#b89b5c" opacity="0.22"><ellipse cx="38" cy="40" rx="13" ry="10" /><ellipse cx="60" cy="58" rx="9" ry="7" /><circle cx="68" cy="38" r="4" /><circle cx="34" cy="66" r="5" /></g>
            </svg>
        </div>
        {/* Silhouette passing in front of the moon (moon centre ≈ 104px / 120px from the top). */}
        <div className="sky-santa absolute top-[82px] sm:top-[96px] left-0">
            <SantaSleigh width={150} />
        </div>
    </div>
);

const Hills = () => (
    <svg className="absolute inset-x-0 bottom-0 w-full h-[220px] pointer-events-none" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
        <defs>
            <linearGradient id="hillFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a4669" /><stop offset="1" stopColor="#13263f" /></linearGradient>
            <linearGradient id="hillNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eef4ff" /><stop offset="1" stopColor="#9fb4d6" /></linearGradient>
        </defs>
        <path d="M0 120 Q180 60 360 100 T720 90 T1080 80 T1440 100 V220 H0 Z" fill="url(#hillFar)" opacity="0.9" />
        {[160, 250, 330, 980, 1060, 1150, 1240].map((x, i) => (
            <path key={x} d={`M${x} ${92 - (i % 3) * 6} l14 34 h-28 Z M${x} ${78 - (i % 3) * 6} l11 26 h-22 Z`} fill="#0d1d33" />
        ))}
        <path d="M0 170 Q240 120 480 155 T960 150 T1440 140 V220 H0 Z" fill="url(#hillNear)" />
    </svg>
);

const Holly = ({ className = '' }) => (
    <svg viewBox="0 0 80 48" className={className} aria-hidden="true">
        <path d="M40 26 C30 10 14 10 4 18 C11 20 13 27 10 34 C19 29 30 31 40 26 Z" fill="#15803d" />
        <path d="M40 26 C50 10 66 10 76 18 C69 20 67 27 70 34 C61 29 50 31 40 26 Z" fill="#166534" />
        <circle cx="36" cy="27" r="5" fill="#dc2626" /><circle cx="44" cy="27" r="5" fill="#b91c1c" /><circle cx="40" cy="20" r="5" fill="#ef4444" />
        <circle cx="38.5" cy="18.5" r="1.4" fill="#fff" opacity=".7" />
    </svg>
);

const MemoryModal = ({ memories, index, onClose, onNav }) => {
    const closeRef = useRef(null);
    const mem = memories[index];
    const accent = ornamentColor(mem, index);

    useEffect(() => {
        const opener = document.activeElement;
        closeRef.current?.focus();
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; opener?.focus?.(); };
    }, []);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowRight') onNav(1);
            if (e.key === 'ArrowLeft') onNav(-1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, onNav]);

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="memory-title">
            <div className="absolute inset-0 bg-[#02040a]/75 backdrop-blur-md modal-fade" onClick={onClose} />
            <div className="modal-pop relative w-full sm:max-w-xl max-h-[88dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0)_40%),#0b1524]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_40px_120px_rgba(0,0,0,0.7)] overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-40 pointer-events-none opacity-60" style={{ background: `radial-gradient(120% 100% at 50% 0%, ${accent}33, transparent 70%)` }} />

                <div className="relative flex items-center gap-3 px-6 sm:px-8 pt-6 sm:pt-7">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: accent, boxShadow: `0 0 14px ${accent}` }} />
                    <span className="text-sm text-neutral-300 capitalize truncate">{(mem.category || 'A memory').toLowerCase()}</span>
                    {mem.date && <span className="text-xs text-neutral-500 tabular-nums shrink-0">{mem.date}</span>}
                    <button ref={closeRef} onClick={onClose} aria-label="Close memory" className="ml-auto -mr-2 w-10 h-10 shrink-0 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center"><X size={20} /></button>
                </div>

                <div key={index} className="relative modal-fade flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 sm:px-8 pt-3 pb-6 memory-scroll">
                    <h3 id="memory-title" className="font-serif text-[2rem] sm:text-[2.5rem] text-white leading-[1.1]">{mem.text}</h3>
                    {mem.rating > 0 && (
                        <p className="mt-3 text-amber-300 text-base tracking-[0.25em]" aria-label={`${mem.rating} out of 5 stars`}>
                            {'★'.repeat(mem.rating)}<span className="text-white/15">{'★'.repeat(5 - mem.rating)}</span>
                        </p>
                    )}
                    {mem.comment && (
                        <p className="mt-5 text-[15px] sm:text-base text-neutral-300 leading-7 whitespace-pre-line break-words">{mem.comment}</p>
                    )}
                </div>

                {memories.length > 1 && (
                    <div className="relative flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-t border-white/10 bg-white/[0.02] text-sm">
                        <button onClick={() => onNav(-1)} className="px-4 py-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors">← Previous</button>
                        <span className="text-xs text-neutral-500 tabular-nums">{index + 1} / {memories.length}</span>
                        <button onClick={() => onNav(1)} className="px-4 py-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors">Next →</button>
                    </div>
                )}
            </div>
        </div>
    );
};

// Fixed to Christmas Eve (the day she opens it), counted in calendar days.
const DAYS_ON_CHRISTMAS = (() => {
    const s = new Date(START_DATE), c = CHRISTMAS_DAY;
    return Math.round((Date.UTC(c.getFullYear(), c.getMonth(), c.getDate()) - Date.UTC(s.getFullYear(), s.getMonth(), s.getDate())) / 86400000);
})();

export default function Christmas() {
    const [opened, setOpened] = useState(false);
    const [unwrapping, setUnwrapping] = useState(false);
    const [muted, setMuted] = useState(false);
    const [memories, setMemories] = useState(null);
    const [selected, setSelected] = useState(null);
    const music = useRef(null);

    // Private memories: needs the home page's passcode session, and stays sealed until Christmas Eve.
    const [allowed] = useState(() => isSessionActive() && isChristmasOpen());
    useEffect(() => { if (!allowed) window.location.replace('/'); }, [allowed]);

    useEffect(() => {
        document.title = 'Our First Christmas ✨';
        // Reuses the Google sign-in from the home page; without one, send her there to sign in.
        let dead = false; // the auth callback is async; don't set state after unmount
        const unsub = onAuthStateChanged(auth, async (user) => {
            if (dead) return;
            if (!user) { window.location.replace('/'); return; }
            try {
                const snap = await getDocs(collection(db, 'artifacts', appId, 'public', 'data', 'archivedItems'));
                if (dead) return;
                setMemories(pickMemories(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
            } catch (e) { console.error('Could not load memories:', e); if (!dead) setMemories(pickMemories([])); }
        });
        return () => { dead = true; unsub(); music.current?.stop(); };
    }, []);

    const open = () => {
        if (unwrapping) return;
        setUnwrapping(true);
        // The box lifts and bursts into light first; the page comes in as the light fades.
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        setTimeout(() => setOpened(true), still ? 0 : 1050);
        try { localStorage.setItem(XMAS_OPENED_KEY, '1'); } catch { /* ignore storage errors */ }
        try { music.current = startMusicBox(); } catch (e) { console.error('Audio unavailable:', e); }
    };

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        music.current?.setMuted(next);
    };

    const closeModal = useCallback(() => setSelected(null), []);
    const navModal = useCallback((d) => setSelected((i) => (i + d + memories.length) % (memories.length || 1)), [memories]);

    if (!allowed) return null;

    return (
        <div className="theme-dark min-h-dvh w-full text-neutral-200 overflow-x-hidden relative bg-[linear-gradient(180deg,#020617_0%,#071a33_45%,#0c2747_100%)]" style={{ fontFamily: "'Geist', sans-serif" }}>
            <style>{`
                .font-serif { font-family: 'Instrument Serif', serif !important; }
                @keyframes twinkle { 0%,100% { opacity:1 } 50% { opacity:.3 } }
                .tree-light { animation: twinkle 3s ease-in-out infinite; }
                @keyframes glow { 0%,100% { transform:scale(1); opacity:.8 } 50% { transform:scale(1.2); opacity:1 } }
                .star-glow { transform-origin:200px 50px; animation: glow 3s ease-in-out infinite; }
                @keyframes sway { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
                .ornament { animation: sway 4.5s ease-in-out infinite; transition: filter .2s; transform-box: fill-box; transform-origin: 50% 0%; }
                .ornament:hover, .ornament:focus-visible { filter: brightness(1.25) drop-shadow(0 0 8px rgba(255,241,193,.9)); }
                /* "Tap me" hint without words: a quick wiggle plus a warm glow, one decoration at a time. */
                .nudge { transform-box: fill-box; transform-origin: 50% 0%; animation: nudge ${NUDGE_S}s ease-in-out infinite; }
                @keyframes nudge { 0%,86%,100% { transform: none } 88% { transform: rotate(-13deg) scale(1.18) } 90.5% { transform: rotate(11deg) scale(1.18) } 93% { transform: rotate(-7deg) scale(1.1) } 95.5% { transform: rotate(3deg) } }
                .nudge-glow { opacity: 0; animation: nudge-glow ${NUDGE_S}s ease-in-out infinite; }
                @keyframes nudge-glow { 0%,85%,99%,100% { opacity: 0 } 89%,95% { opacity: 1 } }
                .ornament:hover .nudge-glow, .ornament:focus-visible .nudge-glow { animation: none; opacity: 1; }
                @keyframes sky-santa {
                    0% { transform: translate(-200px, 56px) rotate(-5deg); }
                    24% { transform: translate(calc(100vw + 40px), -8px) rotate(-5deg); }
                    100% { transform: translate(calc(100vw + 40px), -8px) rotate(-5deg); }
                }
                .sky-santa { animation: sky-santa 30s linear 1.5s infinite; transform: translate(-200px, 56px); filter: brightness(0); opacity: .88; will-change: transform; }
                @keyframes rise { from { opacity:0; transform: translateY(22px); filter: blur(8px) } to { opacity:1; transform:none; filter: none } }
                .rise { animation: rise 1.1s cubic-bezier(.16,1,.3,1) both; }
                /* Unwrap: the box lifts and swells, a warm light bursts out of it, the words step back. */
                .unwrapping .bob { animation: none; }
                .unwrapping .gift { animation: gift-out 1s cubic-bezier(.5,0,.75,0) forwards; }
                @keyframes gift-out { 30% { transform: translateY(-14px) scale(1.06) rotate(-3deg) } 100% { transform: translateY(-30px) scale(1.5); opacity: 0; filter: blur(6px) brightness(2) } }
                .burst { opacity: 0; background: radial-gradient(circle, #fffbe8 0%, rgba(253,224,140,.75) 30%, rgba(251,191,36,0) 70%); }
                .unwrapping .burst { animation: burst 1.05s cubic-bezier(.16,1,.3,1) .25s forwards; }
                @keyframes burst { 0% { opacity: 0; transform: scale(.3) } 35% { opacity: 1 } 100% { opacity: 0; transform: scale(14) } }
                .unwrapping .fade-on-open { transition: opacity .4s, filter .4s; opacity: 0 !important; filter: blur(6px); }
                @keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
                .bob { animation: bob 3s ease-in-out infinite; }
                @keyframes modal-fade { from { opacity:0 } to { opacity:1 } }
                .modal-fade { animation: modal-fade .25s ease both; }
                @keyframes modal-pop { from { opacity:0; transform: translateY(24px) scale(.97) } to { opacity:1; transform:none } }
                .modal-pop { animation: modal-pop .5s cubic-bezier(.16,1,.3,1) both; }
                .memory-scroll::-webkit-scrollbar { width: 4px } .memory-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.15); border-radius: 4px }
                .grain { background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"); }
                @media (prefers-reduced-motion: reduce) {
                    .nudge, .nudge-glow, .ornament, .tree-light, .star-glow, .bob, .rise, .modal-pop, .modal-fade, .sky-santa, .gift, .burst { animation: none !important; }
                    .sky-santa { display: none; }
                }
            `}</style>

            <SkyScene />
            <Snow />

            {!opened ? (
                <div className={`min-h-dvh flex flex-col items-center justify-center text-center px-6 pb-24 relative z-10 ${unwrapping ? 'unwrapping' : ''}`}>
                    <p className="font-serif italic text-3xl sm:text-4xl text-amber-100/90 mb-10 rise fade-on-open">For Chinnu, with love</p>
                    <button onClick={open} aria-label="Unwrap your present" className="relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 rounded-3xl">
                        <div className="absolute inset-0 rounded-full bg-amber-300/30 blur-3xl group-hover:bg-amber-300/45 transition-colors" />
                        <div className="burst absolute left-1/2 top-1/2 w-[140px] h-[140px] -ml-[70px] -mt-[70px] rounded-full pointer-events-none" aria-hidden="true" />
                        <div className="bob"><GiftBox size={190} className="gift relative transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2" /></div>
                    </button>
                    <p className="mt-10 text-lg text-white/90 rise fade-on-open" style={{ animationDelay: '.3s' }}>Tap to unwrap</p>
                    <p className="mt-1.5 text-sm text-neutral-400 rise fade-on-open" style={{ animationDelay: '.5s' }}>Turn your sound on</p>
                </div>
            ) : (
                <main className="relative z-10 max-w-6xl mx-auto px-5 sm:px-6 pb-64">
                    {/* Hero */}
                    <section className="pt-28 sm:pt-32 pb-10 sm:pb-14 text-center">
                        <h1 className="rise font-serif text-[3.2rem] leading-[0.98] sm:text-7xl md:text-[6.5rem] tracking-[-0.02em] text-white" style={{ animationDelay: '.15s' }}>
                            Our first<br />
                            <span className="italic text-[#fbe3b0]">Christmas together.</span>
                        </h1>
                        <p className="rise mt-8 max-w-xl mx-auto text-base sm:text-lg text-neutral-300/90 leading-relaxed" style={{ animationDelay: '.3s' }}>
                            <span className="font-medium text-white tabular-nums">{DAYS_ON_CHRISTMAS} days</span> in, and every one of them has felt like opening a present.
                        </p>
                        <p className="rise mt-3 text-sm text-neutral-400" style={{ animationDelay: '.4s' }}>Christmas Eve, 2026</p>
                    </section>

                    {/* Tree beside the note */}
                    <section className="grid lg:grid-cols-[1.4fr_1fr] gap-10 lg:gap-12 items-center rise" style={{ animationDelay: '.45s' }}>
                        <div className="text-center">
                            <h2 className="font-serif text-3xl sm:text-4xl text-white leading-tight">Every ornament is a moment we made.</h2>
                            <p className="text-sm text-neutral-400 mt-2 mb-4">
                                Tap one to unwrap it
                            </p>
                            <Tree memories={memories ?? []} onSelect={setSelected} />
                        </div>

                        {/* Handwritten letter on paper. Edit the words below to make them yours. */}
                        <article className="relative w-full max-w-md mx-auto -rotate-1">
                            {/* washi tape holding the note up */}
                            <div className="absolute -top-3 left-1/2 -translate-x-1/2 rotate-2 w-28 h-7 bg-rose-300/70 shadow-sm z-10" aria-hidden="true" />
                            <div
                                className="relative rounded-[6px] px-7 pt-10 pb-8 sm:px-9 shadow-[0_30px_70px_rgba(0,0,0,0.55)] overflow-hidden"
                                style={{
                                    color: '#2d2433',
                                    fontFamily: "'Caveat', cursive",
                                    background: 'repeating-linear-gradient(180deg, transparent 0 2.15rem, rgba(96,130,182,.22) 2.15rem calc(2.15rem + 1px)), #fbf6ea',
                                    backgroundPosition: '0 2.35rem',
                                }}
                            >
                                <Holly className="absolute top-3 right-3 w-12 rotate-12" />
                                <div className="text-[1.6rem] leading-[2.15rem] space-y-[2.15rem]">
                                    <p className="text-[1.9rem] font-semibold">My Chinnu,</p>
                                    <p>Our first Christmas! I hope you liked your present, the 1000-piece puzzle.</p>
                                    <p>I went with a memories theme this year, since it's our first Christmas together. So I thought, why not visit all the memories we've made so far? That's why I made you this little corner of the internet too.</p>
                                    <p>Every ornament on that tree is something we actually did together. Go on, tap them. Some of them still make me smile like an idiot.</p>
                                    <p>Thank you for being so patient with me, for all the late night talks, and for making the normal days feel like the best ones.</p>
                                    <p>Can't wait to celebrate many, many more Christmases with you.</p>
                                    <p>Merry Christmas, I love you so much <span className="text-rose-600">♥</span></p>
                                    <p className="text-right font-semibold text-[1.8rem]" style={{ color: '#9f1239' }}>Yours, chaton</p>
                                </div>
                            </div>
                        </article>
                    </section>

                    <footer className="mt-24 text-center">
                        <a href="/" className="font-serif italic text-lg text-neutral-400 hover:text-white transition-colors">← Back to our memory book</a>
                    </footer>
                </main>
            )}

            <Hills />

            {selected !== null && memories?.[selected] && (
                <MemoryModal memories={memories} index={selected} onClose={closeModal} onNav={navModal} />
            )}

            {opened && (
                <button
                    onClick={toggleMute}
                    aria-label={muted ? 'Play music' : 'Mute music'}
                    className="fixed bottom-5 right-5 z-20 h-11 px-4 rounded-full border border-white/10 bg-[#020617]/70 backdrop-blur-xl text-sm text-neutral-200 hover:bg-white/10 transition-colors flex items-center gap-2"
                >
                    {muted ? <VolumeX size={16} aria-hidden="true" /> : <Music size={16} aria-hidden="true" />}{muted ? 'Music off' : 'Jingle bells'}
                </button>
            )}
        </div>
    );
}
