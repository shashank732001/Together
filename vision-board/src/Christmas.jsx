import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, getDocs } from 'firebase/firestore';
import { auth, db, appId, START_DATE, CHRISTMAS_DAY, XMAS_OPENED_KEY, isSessionActive, isChristmasOpen } from './shared';
import { GiftBox, SantaSleigh } from './SantaDelivery';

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
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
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

// ---------- Tree geometry (viewBox 400x560) ----------
// Six stacked tiers with gently concave sides and scalloped hems. [apexY, hemY, halfWidth]
const TIERS = [[56, 148, 56], [90, 210, 88], [134, 276, 114], [184, 346, 138], [238, 414, 160], [296, 480, 180]];
const sideCurve = ([top, base, w]) => [[200, top], [200 + w * 0.42, top + (base - top) * 0.62], [200 + w, base]];
const quad = ([p0, p1, p2], t) => {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
};
const TIER_EDGES = TIERS.map((t) => Array.from({ length: 41 }, (_, i) => quad(sideCurve(t), i / 40)));
// Half-width of the visible tree at height y (max over the tiers covering y).
const halfWidthAt = (y) => Math.max(0, ...TIER_EDGES.map((pts) => {
    for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        if (y >= y0 && y <= y1) return x0 - 200 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    }
    return 0;
}));
const tierPath = (t) => {
    const [top, base, w] = t;
    const [, c] = sideCurve(t);
    const n = Math.max(3, Math.round(w / 20)), step = (2 * w) / n;
    let d = `M200 ${top} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${200 + w} ${base}`;
    for (let k = 0; k < n; k++) {
        const x0 = 200 + w - k * step, x1 = x0 - step;
        d += ` Q${((x0 + x1) / 2).toFixed(1)} ${base + 11} ${x1.toFixed(1)} ${base}`;
    }
    return `${d} Q${(400 - c[0]).toFixed(1)} ${c[1].toFixed(1)} 200 ${top} Z`;
};
const hemPath = (t) => tierPath(t).replace(/^M200 \S+ Q\S+ \S+ /, 'M').replace(/ Q\S+ \S+ 200 \S+ Z$/, '');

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

// Fairy-light strands draped across each tier, alternating which side hangs lower.
const STRANDS = TIERS.slice(1).map(([, base], i) => {
    const hi = base - 50, lo = base - 20;
    const [yl, yr] = i % 2 ? [lo, hi] : [hi, lo];
    return [200 - (halfWidthAt(yl) - 8), yl, 200, Math.max(yl, yr) + 18, 200 + (halfWidthAt(yr) - 8), yr];
});
const BULBS = STRANDS.flatMap(([x0, y0, cx, cy, x1, y1], s) => {
    const n = 9 + s * 2;
    return Array.from({ length: n }, (_, j) => {
        const [x, y] = quad([[x0, y0], [cx, cy], [x1, y1]], (j + 0.5) / n);
        return { x, y, d: ((s * 13 + j) * 0.41) % 3 };
    });
});

const ORNAMENT_COLORS = ['#e11d48', '#93c5fd', '#f9a8d4', '#e2e8f0', '#a78bfa', '#5eead4', '#fb7185'];
const ornamentColor = (m, i) => (m.rating === 5 ? '#fbbf24' : ORNAMENT_COLORS[i % ORNAMENT_COLORS.length]);
const starPoints = (cx, cy, R, r = R * 0.45) => Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2, rad = i % 2 ? r : R;
    return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
}).join(' ');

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

// ---------- Characters (flat illustrations, feet at local 0,0) ----------
const Elf = ({ x, y, s = 1, flip, tunic = '#15803d', hat = '#dc2626', wave }) => (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
        <ellipse cx="0" cy="0" rx="15" ry="2.6" fill="#000" opacity=".2" />
        <path d="M-2 0 H-10 Q-15 0 -15 -5 Q-12 -2.5 -8 -3.5 V-4 H-2 Z" fill="#7c2d12" />
        <path d="M2 0 H10 Q15 0 15 -5 Q12 -2.5 8 -3.5 V-4 H2 Z" fill="#7c2d12" />
        <rect x="-7" y="-16" width="4.6" height="12" fill="#fff" />
        <rect x="2.4" y="-16" width="4.6" height="12" fill="#fff" />
        <path d="M-7 -13 h4.6 M-7 -8.5 h4.6 M2.4 -13 h4.6 M2.4 -8.5 h4.6" stroke="#dc2626" strokeWidth="2" />
        <path d="M-8 -38 L8 -38 L13 -16 L10 -13 L7 -16 L4 -13 L1 -16 L-2 -13 L-5 -16 L-8 -13 L-11 -16 L-13 -16 Z" fill={tunic} />
        <rect x="-10.6" y="-27" width="21.2" height="3.6" fill="#3f2a14" />
        <rect x="-2.6" y="-27.6" width="5.2" height="4.8" rx="1" fill="none" stroke="#fbbf24" strokeWidth="1.3" />
        <path d="M-9 -38.5 L-6 -34 L-3 -38.5 L0 -34 L3 -38.5 L6 -34 L9 -38.5 Z" fill="#dc2626" />
        <path d="M-8 -36 Q-14 -30 -13 -22" stroke={tunic} strokeWidth="4.6" strokeLinecap="round" fill="none" />
        <circle cx="-13" cy="-20.5" r="2.7" fill="#f6c9a4" />
        {wave ? (
            <g className="elf-wave">
                <path d="M8 -36 Q14 -42 15 -51" stroke={tunic} strokeWidth="4.6" strokeLinecap="round" fill="none" />
                <circle cx="15.3" cy="-53" r="2.7" fill="#f6c9a4" />
            </g>
        ) : (
            <>
                <path d="M8 -36 Q14 -30 13 -22" stroke={tunic} strokeWidth="4.6" strokeLinecap="round" fill="none" />
                <circle cx="13" cy="-20.5" r="2.7" fill="#f6c9a4" />
            </>
        )}
        <path d="M-8.5 -47 L-16 -53 L-8 -42.5 Z" fill="#efb48d" />
        <path d="M8.5 -47 L16 -53 L8 -42.5 Z" fill="#efb48d" />
        <circle cx="0" cy="-46" r="9" fill="#f6c9a4" />
        <circle cx="-3.2" cy="-47" r="1.2" fill="#1f2937" />
        <circle cx="3.2" cy="-47" r="1.2" fill="#1f2937" />
        <circle cx="-5.2" cy="-43.5" r="1.9" fill="#fb7185" opacity=".55" />
        <circle cx="5.2" cy="-43.5" r="1.9" fill="#fb7185" opacity=".55" />
        <path d="M-2.6 -42.6 Q0 -40.4 2.6 -42.6" stroke="#9a3412" strokeWidth="1" fill="none" strokeLinecap="round" />
        <path d="M-9.5 -51 C-7 -63 4 -71 16 -67 L13 -63.5 C7 -64.5 4 -58 9 -51 Z" fill={hat} />
        <rect x="-10.6" y="-53.6" width="21.2" height="4.6" rx="2.3" fill="#fff" />
        <circle cx="16" cy="-67" r="3.1" fill="#fde68a" />
    </g>
);

const StandingReindeer = ({ x, y, s = 1, flip }) => (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
        <ellipse cx="2" cy="0" rx="25" ry="3" fill="#000" opacity=".2" />
        {[-17, -10, 10, 16].map((lx) => (
            <g key={lx}>
                <rect x={lx} y="-25" width="4" height="24" rx="1.6" fill="#7a4a26" />
                <rect x={lx - 0.4} y="-3.5" width="4.8" height="3.5" rx="1" fill="#2b1a0e" />
            </g>
        ))}
        <ellipse cx="0" cy="-31" rx="21" ry="11" fill="#9a6234" />
        <ellipse cx="2" cy="-25.5" rx="14" ry="5" fill="#d9b48f" />
        <ellipse cx="-21" cy="-37" rx="4" ry="3" fill="#f5e6d3" />
        <path d="M10 -37 L18 -59 L27 -57 L21 -31 Z" fill="#9a6234" />
        <path d="M12 -43 Q20 -38 25 -45 L26 -41 Q19 -33 11 -38 Z" fill="#dc2626" />
        <path d="M17 -40 L15 -29 L19.5 -30 Z" fill="#b91c1c" />
        <path d="M22 -67 Q18 -77 12 -81 M17 -75 L11 -74 M27 -68 Q30 -79 37 -83 M31.5 -77 L37 -75" stroke="#5b3a1e" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <ellipse cx="18" cy="-65" rx="4.5" ry="2" fill="#7a4a26" transform="rotate(-25 18 -65)" />
        <ellipse cx="25" cy="-61" rx="8" ry="6.5" fill="#9a6234" />
        <ellipse cx="32" cy="-58" rx="5" ry="4" fill="#c58f5c" />
        <circle cx="36.5" cy="-59" r="2.6" fill="#ef4444" className="glow-nose" />
        <circle cx="26" cy="-63" r="1.3" fill="#1f2937" />
    </g>
);

const Present = ({ x, w, h, body, lid, ribbon }) => {
    const y = 528 - h, mid = x + w / 2;
    return (
        <g>
            <rect x={x} y={y} width={w} height={h} rx="3" fill={body} />
            <rect x={x} y={y} width={w} height={h} rx="3" fill="url(#boxShade)" />
            <rect x={x - 2} y={y} width={w + 4} height="7" rx="2.5" fill={lid} />
            <rect x={mid - 3} y={y} width="6" height={h} fill={ribbon} />
            <ellipse cx={mid - 6} cy={y - 3} rx="6.5" ry="3.6" fill={ribbon} transform={`rotate(-28 ${mid - 6} ${y - 3})`} />
            <ellipse cx={mid + 6} cy={y - 3} rx="6.5" ry="3.6" fill={ribbon} transform={`rotate(28 ${mid + 6} ${y - 3})`} />
            <circle cx={mid} cy={y - 1} r="2.8" fill={ribbon} style={{ filter: 'brightness(.85)' }} />
        </g>
    );
};

const Tree = ({ memories, onSelect }) => {
    const used = spreadSpots(memories.length);
    const free = SPOTS.filter((_, k) => !used.includes(k));
    return (
    <svg viewBox="0 0 400 560" className="w-full max-w-[520px] mx-auto" role="group" aria-label="Christmas tree of our memories">
        <defs>
            <linearGradient id="needles" x1="20" y1="0" x2="380" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#2f9e6a" />
                <stop offset="0.45" stopColor="#17673f" />
                <stop offset="1" stopColor="#08301e" />
            </linearGradient>
            <linearGradient id="tierShade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0.35" stopColor="#000" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity="0.38" />
            </linearGradient>
            <radialGradient id="treeGlow" cx="0.5" cy="0.55" r="0.5">
                <stop offset="0" stopColor="#fde68a" stopOpacity="0.22" />
                <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="starGlow">
                <stop offset="0" stopColor="#fde68a" stopOpacity="0.95" />
                <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="shine" cx="0.32" cy="0.28" r="0.8">
                <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
                <stop offset="0.25" stopColor="#fff" stopOpacity="0.08" />
                <stop offset="1" stopColor="#000" stopOpacity="0.45" />
            </radialGradient>
            <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fef3c7" />
                <stop offset="0.45" stopColor="#f59e0b" />
                <stop offset="1" stopColor="#fcd34d" />
            </linearGradient>
            <linearGradient id="boxShade" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
                <stop offset="1" stopColor="#000" stopOpacity="0.3" />
            </linearGradient>
            <linearGradient id="snowMound" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f8fbff" />
                <stop offset="1" stopColor="#b6c8e6" />
            </linearGradient>
            <filter id="bulbGlow" x="-200%" y="-200%" width="500%" height="500%">
                <feGaussianBlur stdDeviation="2.4" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
        </defs>

        <ellipse cx="200" cy="300" rx="230" ry="260" fill="url(#treeGlow)" />

        {/* trunk */}
        <rect x="186" y="470" width="28" height="50" rx="3" fill="#4a2f1a" />

        {/* tiers: needles gradient + shading + frosted hem */}
        {[...TIERS].reverse().map((t, i) => (
            <g key={i}>
                <path d={tierPath(t)} fill="url(#needles)" />
                <path d={tierPath(t)} fill="url(#tierShade)" />
                <path d={hemPath(t)} stroke="#e8f1ff" strokeOpacity="0.55" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </g>
        ))}

        {/* fairy lights */}
        {STRANDS.map(([x0, y0, cx, cy, x1, y1], i) => (
            <path key={i} d={`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`} stroke="#fde68a" strokeOpacity="0.28" strokeWidth="0.9" fill="none" />
        ))}
        <g filter="url(#bulbGlow)">
            {BULBS.map((b, i) => (
                <circle key={i} cx={b.x} cy={b.y} r="2.3" fill={i % 4 === 3 ? '#fecaca' : '#fff1c1'} className="tree-light" style={{ animationDelay: `${b.d}s` }} />
            ))}
        </g>

        {/* gold stars fill any spot without a memory */}
        {free.map(([x, y], i) => (
            <polygon key={i} points={starPoints(x, y, 7.5)} fill="url(#gold)" className="tree-light" style={{ animationDelay: `${(i * 0.53) % 3}s` }} />
        ))}

        {/* topper */}
        <g className="star-rays" style={{ transformOrigin: '200px 50px' }}>
            {Array.from({ length: 12 }, (_, i) => (
                <line key={i} x1="200" y1="50" x2={200 + 46 * Math.cos((i * Math.PI) / 6)} y2={50 + 46 * Math.sin((i * Math.PI) / 6)} stroke="#fde68a" strokeOpacity={i % 2 ? 0.25 : 0.5} strokeWidth="1" />
            ))}
        </g>
        <circle cx="200" cy="50" r="34" fill="url(#starGlow)" className="star-glow" />
        <polygon points={starPoints(200, 50, 22, 9.5)} fill="url(#gold)" stroke="#fef3c7" strokeWidth="1" />

        {/* snowy ground, presents and friends */}
        <path d="M14 548 C14 520 70 508 130 512 Q200 500 270 512 C330 508 386 520 386 548 Q200 562 14 548 Z" fill="url(#snowMound)" />
        <Present x={128} w={40} h={30} body="#be123c" lid="#e11d48" ribbon="#fcd34d" />
        <Present x={172} w={26} h={20} body="#1e40af" lid="#2563eb" ribbon="#e2e8f0" />
        <Present x={204} w={30} h={26} body="#047857" lid="#059669" ribbon="#fecaca" />
        <Present x={238} w={28} h={36} body="#6d28d9" lid="#7c3aed" ribbon="#fde68a" />
        <Elf x={52} y={530} s={1.05} wave />
        <Elf x={96} y={532} s={0.9} flip tunic="#b91c1c" hat="#15803d" />
        <StandingReindeer x={336} y={532} s={1.1} flip />

        {/* memory ornaments */}
        {memories.map((m, i) => {
            const [x, y] = SPOTS[used[i]];
            const five = m.rating === 5;
            const r = five ? 12.5 : 10.5;
            return (
                <g
                    key={m.id || i}
                    role="button" tabIndex={0}
                    aria-label={`Memory${m.rating ? `, ${m.rating} stars` : ''}: ${m.text}`}
                    onClick={() => onSelect(i)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(i); } }}
                    className="ornament cursor-pointer focus:outline-none"
                    style={{ transformOrigin: `${x}px ${y - r - 4}px`, animationDelay: `${(i * 0.35) % 4}s` }}
                >
                    <circle cx={x} cy={y} r={r + 9} fill="transparent" />
                    <line x1={x} y1={y - r - 5} x2={x} y2={y - r} stroke="#fde68a" strokeOpacity="0.7" strokeWidth="0.8" />
                    <rect x={x - 3.5} y={y - r - 2.5} width="7" height="4" rx="1.2" fill="#e5e7eb" />
                    <circle cx={x} cy={y} r={r} fill={five ? 'url(#gold)' : ornamentColor(m, i)} />
                    <circle cx={x} cy={y} r={r} fill="url(#shine)" />
                    {five && <polygon points={starPoints(x, y + 0.5, 4.8)} fill="#fff" opacity="0.92" />}
                </g>
            );
        })}
    </svg>
    );
};

// Depth-layered snowfall on a canvas. Most flakes are far away (small, dim, slow); a few near ones
// are large, soft and out of focus. All drift with a slowly shifting wind and sway as they fall.
const Snow = () => {
    const ref = useRef(null);
    useEffect(() => {
        const canvas = ref.current;
        const ctx = canvas.getContext('2d');
        const sprite = document.createElement('canvas');
        sprite.width = sprite.height = 64;
        const sg = sprite.getContext('2d');
        const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.3, 'rgba(255,255,255,0.75)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        sg.fillStyle = grad;
        sg.fillRect(0, 0, 64, 64);

        let w = 0, h = 0, raf = 0, last = performance.now();
        const flakes = [];
        const make = (top) => {
            const z = Math.random() ** 1.8; // depth 0 (far) … 1 (near), skewed towards far
            return {
                x: Math.random() * w, y: top ? -10 : Math.random() * h, z,
                r: 0.6 + z * z * 5.5 + Math.random() * 0.6,
                vy: 14 + z * 62 + Math.random() * 8,
                sway: 4 + z * 22, freq: 0.25 + Math.random() * 0.6, phase: Math.random() * Math.PI * 2,
                a: z > 0.82 ? 0.32 : 0.22 + z * 0.65,
            };
        };
        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth; h = window.innerHeight;
            canvas.width = w * dpr; canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const target = Math.min(340, Math.round((w * h) / 5200));
            while (flakes.length < target) flakes.push(make(false));
            flakes.length = target;
        };
        const draw = (t) => {
            const dt = Math.min(0.05, (t - last) / 1000);
            last = t;
            ctx.clearRect(0, 0, w, h);
            const wind = Math.sin(t / 9000) * 14 + 6;
            for (const f of flakes) {
                f.y += f.vy * dt;
                f.x += wind * (0.35 + f.z) * dt;
                if (f.y - f.r * 2 > h) Object.assign(f, make(true));
                if (f.x > w + 20) f.x = -20; else if (f.x < -20) f.x = w + 20;
                const x = f.x + Math.sin((t / 1000) * f.freq + f.phase) * f.sway;
                const size = f.r * 4;
                ctx.globalAlpha = f.a;
                ctx.drawImage(sprite, x - size / 2, f.y - size / 2, size, size);
            }
        };
        const loop = (t) => { draw(t); raf = requestAnimationFrame(loop); };

        resize();
        window.addEventListener('resize', resize);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) draw(last);
        else raf = requestAnimationFrame(loop);
        return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
    }, []);
    return <canvas ref={ref} className="fixed inset-0 w-full h-full pointer-events-none z-[1]" aria-hidden="true" />;
};

const SkyScene = () => (
    <div className="absolute inset-x-0 top-0 h-[760px] pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute top-[-120px] left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full bg-[radial-gradient(closest-side,rgba(251,191,36,0.10),transparent)]" />
        <div className="absolute top-[30%] left-[-10%] w-[420px] h-[420px] rounded-full bg-emerald-500/10 blur-[110px]" />
        <div className="absolute top-[10%] right-[-8%] w-[380px] h-[380px] rounded-full bg-rose-500/10 blur-[110px]" />
        <div className="absolute top-16 right-[9%] w-20 h-20 sm:w-28 sm:h-28 rounded-full bg-gradient-to-br from-[#fffbeb] to-[#fde68a] shadow-[0_0_80px_30px_rgba(253,230,138,0.25)]">
            <div className="absolute top-[28%] left-[30%] w-[16%] h-[16%] rounded-full bg-amber-900/10" />
            <div className="absolute top-[55%] left-[55%] w-[11%] h-[11%] rounded-full bg-amber-900/10" />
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
            <div className="modal-pop relative w-full sm:max-w-xl max-h-[88dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] border border-white/10 bg-[#0c1626]/95 shadow-[0_40px_120px_rgba(0,0,0,0.7)] overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-40 pointer-events-none opacity-60" style={{ background: `radial-gradient(120% 100% at 50% 0%, ${accent}33, transparent 70%)` }} />

                <div className="relative flex items-center gap-3 px-6 sm:px-8 pt-6 sm:pt-7">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: accent, boxShadow: `0 0 14px ${accent}` }} />
                    <span className="text-[10px] tracking-[0.22em] font-semibold text-neutral-300 uppercase truncate">{mem.category || 'A memory'}</span>
                    {mem.date && <span className="text-[10px] font-mono text-neutral-400 border border-white/10 rounded-full px-2.5 py-0.5 shrink-0">{mem.date}</span>}
                    <button ref={closeRef} onClick={onClose} aria-label="Close memory" className="ml-auto -mr-2 w-10 h-10 shrink-0 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center text-2xl leading-none">×</button>
                </div>

                <div key={index} className="relative modal-fade flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 sm:px-8 pt-3 pb-6 memory-scroll">
                    <h3 id="memory-title" className="font-serif text-[1.65rem] sm:text-3xl text-white leading-[1.2] tracking-tight">{mem.text}</h3>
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
    const [muted, setMuted] = useState(false);
    const [memories, setMemories] = useState(() => pickMemories([]));
    const [selected, setSelected] = useState(null);
    const music = useRef(null);

    // Private memories: needs the home page's passcode session, and stays sealed until Christmas Eve.
    const allowed = isSessionActive() && isChristmasOpen();
    useEffect(() => { if (!allowed) window.location.replace('/'); }, [allowed]);

    useEffect(() => {
        document.title = 'Our First Christmas ✨';
        // Reuses the Google sign-in from the home page; without one, send her there to sign in.
        const unsub = onAuthStateChanged(auth, async (user) => {
            if (!user) { window.location.replace('/'); return; }
            try {
                const snap = await getDocs(collection(db, 'artifacts', appId, 'public', 'data', 'archivedItems'));
                setMemories(pickMemories(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
            } catch (e) { console.error('Could not load memories:', e); }
        });
        return () => { unsub(); music.current?.stop(); };
    }, []);

    const open = () => {
        setOpened(true);
        try { localStorage.setItem(XMAS_OPENED_KEY, '1'); } catch { /* ignore storage errors */ }
        try { music.current = startMusicBox(); } catch (e) { console.error('Audio unavailable:', e); }
    };

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        music.current?.setMuted(next);
    };

    const closeModal = useCallback(() => setSelected(null), []);
    const navModal = useCallback((d) => setSelected((i) => (i + d + memories.length) % memories.length), [memories.length]);

    if (!allowed) return null;

    return (
        <div className="min-h-screen w-full text-neutral-200 overflow-x-hidden relative bg-[linear-gradient(180deg,#020617_0%,#071a33_45%,#0c2747_100%)]" style={{ fontFamily: "'Outfit', sans-serif" }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,600;1,400;1,600&display=swap');
                .font-serif { font-family: 'Playfair Display', serif !important; }
                @keyframes twinkle { 0%,100% { opacity:1 } 50% { opacity:.3 } }
                .tree-light { animation: twinkle 3s ease-in-out infinite; }
                @keyframes glow { 0%,100% { transform:scale(1); opacity:.8 } 50% { transform:scale(1.2); opacity:1 } }
                .star-glow { transform-origin:200px 50px; animation: glow 3s ease-in-out infinite; }
                @keyframes spin { to { transform: rotate(360deg) } }
                .star-rays { animation: spin 40s linear infinite; }
                @keyframes sway { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
                .ornament { animation: sway 4.5s ease-in-out infinite; transition: filter .2s; }
                .ornament:hover, .ornament:focus-visible { filter: brightness(1.25) drop-shadow(0 0 8px rgba(255,241,193,.9)); }
                @keyframes wave { 0%,100% { transform: rotate(-12deg) } 50% { transform: rotate(18deg) } }
                .elf-wave { transform-box: fill-box; transform-origin: 0% 100%; animation: wave 1.4s ease-in-out infinite; }
                @keyframes glow-nose { 0%,100% { opacity:1 } 50% { opacity:.45 } }
                .glow-nose { animation: glow-nose 1.2s infinite; filter: drop-shadow(0 0 4px #ef4444); }
                @keyframes sky-santa {
                    0% { transform: translate(-200px, 56px) rotate(-5deg); }
                    24% { transform: translate(calc(100vw + 40px), -8px) rotate(-5deg); }
                    100% { transform: translate(calc(100vw + 40px), -8px) rotate(-5deg); }
                }
                .sky-santa { animation: sky-santa 30s linear 1.5s infinite; transform: translate(-200px, 56px); filter: brightness(0); opacity: .88; }
                @keyframes rise { from { opacity:0; transform: translateY(24px) } to { opacity:1; transform:none } }
                .rise { animation: rise 1s cubic-bezier(.2,.8,.2,1) both; }
                @keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
                .bob { animation: bob 3s ease-in-out infinite; }
                @keyframes modal-fade { from { opacity:0 } to { opacity:1 } }
                .modal-fade { animation: modal-fade .25s ease both; }
                @keyframes modal-pop { from { opacity:0; transform: translateY(24px) scale(.97) } to { opacity:1; transform:none } }
                .modal-pop { animation: modal-pop .35s cubic-bezier(.2,.9,.3,1.1) both; }
                .memory-scroll::-webkit-scrollbar { width: 4px } .memory-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.15); border-radius: 4px }
                .grain { background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"); }
                @media (prefers-reduced-motion: reduce) {
                    .ornament, .tree-light, .star-glow, .star-rays, .bob, .rise, .modal-pop, .modal-fade, .elf-wave, .sky-santa, .glow-nose { animation: none !important; }
                    .sky-santa { display: none; }
                }
            `}</style>

            <div className="grain fixed inset-0 pointer-events-none opacity-[0.05] mix-blend-overlay z-[2]" />
            <SkyScene />
            <Snow />

            {!opened ? (
                <div className="min-h-screen flex flex-col items-center justify-center text-center px-6 pb-24 relative z-10">
                    <p className="text-[11px] tracking-[0.35em] font-semibold text-amber-200/80 uppercase mb-8 rise">For Chinnu, with love</p>
                    <button onClick={open} aria-label="Unwrap your present" className="bob relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 rounded-3xl">
                        <div className="absolute inset-0 rounded-full bg-amber-300/30 blur-3xl group-hover:bg-amber-300/45 transition-colors" />
                        <GiftBox size={190} className="relative transition-transform duration-300 group-hover:scale-105" />
                    </button>
                    <p className="mt-10 font-serif italic text-2xl text-white/90 rise" style={{ animationDelay: '.3s' }}>Tap to unwrap</p>
                    <p className="mt-2 text-xs text-neutral-400 rise" style={{ animationDelay: '.5s' }}>turn your sound on 🔔</p>
                </div>
            ) : (
                <main className="relative z-10 max-w-6xl mx-auto px-5 sm:px-6 pb-64">
                    {/* Hero */}
                    <section className="pt-28 sm:pt-32 pb-10 sm:pb-14 text-center">
                        <div className="rise inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] backdrop-blur-xl px-4 py-1.5 mb-8">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.9)]" />
                            <span className="text-[10px] sm:text-[11px] tracking-[0.28em] font-semibold text-white/80 uppercase">Christmas Eve · 2026</span>
                        </div>
                        <h1 className="rise font-serif text-[3.2rem] leading-[0.98] sm:text-7xl md:text-[6.5rem] tracking-[-0.02em] text-white" style={{ animationDelay: '.15s' }}>
                            Our first<br />
                            <span className="italic text-transparent bg-clip-text bg-gradient-to-r from-amber-100 via-rose-200 to-amber-200">Christmas together.</span>
                        </h1>
                        <p className="rise mt-8 max-w-xl mx-auto text-base sm:text-lg text-neutral-300/90 leading-relaxed" style={{ animationDelay: '.3s' }}>
                            <span className="font-semibold text-white">{DAYS_ON_CHRISTMAS} days</span> in, and every one of them has felt like opening a present.
                        </p>
                    </section>

                    {/* Tree beside the note */}
                    <section className="grid lg:grid-cols-[1.4fr_1fr] gap-10 lg:gap-12 items-center rise" style={{ animationDelay: '.45s' }}>
                        <div className="text-center">
                            <span className="text-[10px] tracking-[0.28em] font-semibold text-emerald-300/90 uppercase">Our memory tree</span>
                            <h2 className="font-serif text-2xl sm:text-3xl text-white mt-3 tracking-tight">Every ornament is a moment we made.</h2>
                            <p className="text-sm text-neutral-400 mt-2 mb-4">
                                Tap one to unwrap it
                            </p>
                            <Tree memories={memories} onSelect={setSelected} />
                        </div>

                        {/* Letter — edit the words below to make it yours */}
                        <article className="relative w-full max-w-md mx-auto rounded-[24px] p-[1px] bg-gradient-to-b from-amber-200/30 via-white/10 to-rose-300/20 shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
                            <div className="relative rounded-[23px] bg-[#0b1729]/85 backdrop-blur-2xl px-6 py-7 sm:px-8 sm:py-8 overflow-hidden">
                                <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-rose-400/10 blur-3xl" />
                                <Holly className="absolute top-4 right-4 w-12 sm:w-14 rotate-12" />
                                <span className="relative text-[10px] tracking-[0.28em] font-semibold text-rose-300/90 uppercase">A note for you</span>
                                <div className="relative mt-5 space-y-4 font-serif text-base sm:text-[1.05rem] text-neutral-100/90 leading-[1.7]">
                                    <p className="text-xl sm:text-2xl text-white">My Chinnu,</p>
                                    <p>This is our very first Christmas, and I wanted to give you something that holds a little piece of us — every plan we made, every memory we checked off together.</p>
                                    <p>Thank you for being my favourite person to build a universe with. Here's to this Christmas, and all the ones after it.</p>
                                    <p className="italic text-amber-200">Merry Christmas. I love you.</p>
                                    <p className="text-right italic text-neutral-400">— Ank</p>
                                </div>
                            </div>
                        </article>
                    </section>

                    <footer className="mt-24 text-center">
                        <a href="/" className="text-xs tracking-[0.22em] uppercase text-neutral-400 hover:text-white transition-colors">← Back to our memory book</a>
                    </footer>
                </main>
            )}

            <Hills />

            {selected !== null && memories[selected] && (
                <MemoryModal memories={memories} index={selected} onClose={closeModal} onNav={navModal} />
            )}

            {opened && (
                <button
                    onClick={toggleMute}
                    aria-label={muted ? 'Play music' : 'Mute music'}
                    className="fixed bottom-5 right-5 z-20 h-11 px-4 rounded-full border border-white/10 bg-[#020617]/70 backdrop-blur-xl text-sm text-neutral-200 hover:bg-white/10 transition-colors flex items-center gap-2"
                >
                    <span aria-hidden="true">{muted ? '🔇' : '🎶'}</span>{muted ? 'Music off' : 'Jingle bells'}
                </button>
            )}
        </div>
    );
}
