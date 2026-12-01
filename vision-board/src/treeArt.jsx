// Home-page tree art. A separate copy of the drawing from Christmas.jsx, so the Christmas Eve surprise page stays untouched.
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
export const halfWidthAt = (y) => Math.max(0, ...TIER_EDGES.map((pts) => {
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

// Fairy-light strands draped across each tier, alternating which side hangs lower.
const STRANDS = TIERS.slice(1).map(([, base], i) => {
    const hi = base - 50, lo = base - 20;
    const [yl, yr] = i % 2 ? [lo, hi] : [hi, lo];
    return [200 - (halfWidthAt(yl) - 8), yl, 200, Math.max(yl, yr) + 18, 200 + (halfWidthAt(yr) - 8), yr];
});
const BULB_COLORS = ['#fff1c1', '#fca5a5', '#93c5fd', '#fde68a', '#86efac', '#f0abfc'];
const BULBS = STRANDS.flatMap(([x0, y0, cx, cy, x1, y1], s) => {
    const n = 9 + s * 2;
    return Array.from({ length: n }, (_, j) => {
        const [x, y] = quad([[x0, y0], [cx, cy], [x1, y1]], (j + 0.5) / n);
        return { x, y, d: ((s * 13 + j) * 0.41) % 3, c: BULB_COLORS[(s + j) % BULB_COLORS.length] };
    });
});

// Gold bead garland swagged across the middle tiers, sagging the opposite way to the lights.
const GARLANDS = TIERS.slice(2, 6).map(([, base], i) => {
    const [yl, yr] = i % 2 ? [base - 70, base - 34] : [base - 34, base - 70];
    return `M${200 - (halfWidthAt(yl) - 6)} ${yl} Q200 ${Math.max(yl, yr) + 26} ${200 + (halfWidthAt(yr) - 6)} ${yr}`;
});
// Snow resting on each scalloped branch tip.
const SNOW_TIPS = TIERS.flatMap(([, base, w]) => {
    const n = Math.max(3, Math.round(w / 20)), step = (2 * w) / n;
    return Array.from({ length: n + 1 }, (_, k) => [200 + w - k * step, base]);
});
const SPARKLES = [[62, 118, 5], [338, 142, 6], [36, 298, 4], [364, 322, 5], [92, 214, 3.5], [316, 238, 4], [134, 84, 4], [270, 92, 3.5], [28, 432, 5], [374, 450, 4], [168, 262, 3], [246, 368, 3], [148, 410, 3.5], [226, 176, 3]];
const sparklePath = (x, y, s) => `M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`;

// Only for new ta- classes; tree-light / star-glow / star-rays keyframes live in DecorateTree.
const TA_CSS = `
.ta-twinkle { animation: ta-twinkle 3.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes ta-twinkle { 0%,100% { opacity: .1; transform: scale(.5) } 50% { opacity: 1; transform: scale(1) } }
.ta-flicker { animation: ta-flicker 2.2s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes ta-flicker { 0%,100% { opacity: .85; transform: scaleY(1) } 35% { opacity: 1; transform: scaleY(1.12) } 70% { opacity: .75; transform: scaleY(.92) } }
.ta-halo { animation: ta-halo 4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes ta-halo { 0%,100% { opacity: .25; transform: scale(.92) } 50% { opacity: .6; transform: scale(1.06) } }
@media (prefers-reduced-motion: reduce) { .ta-twinkle, .ta-flicker, .ta-halo { animation: none !important; } }
`;

export const starPoints = (cx, cy, R, r = R * 0.45) => Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2, rad = i % 2 ? r : R;
    return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
}).join(' ');

export const Present = ({ x, w, h, body, lid, ribbon }) => {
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

// The bare tree (needles, lights, star, snow); decorations are passed as children.
export const TreeBase = ({ label, children, ...svgProps }) => (
    <svg viewBox="0 0 400 560" className="w-full max-w-[520px] mx-auto" role="group" aria-label={label} {...svgProps}>
        <style>{TA_CSS}</style>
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
            <radialGradient id="ta-warm">
                <stop offset="0" stopColor="#fdba74" stopOpacity="0.85" />
                <stop offset="1" stopColor="#fdba74" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ta-ginger" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#d97706" />
                <stop offset="1" stopColor="#92400e" />
            </linearGradient>
            <pattern id="ta-glitter" width="5" height="5" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1.2" r=".55" fill="#fff" />
                <circle cx="3.6" cy="3.4" r=".4" fill="#fef3c7" />
            </pattern>
            <pattern id="ta-stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                <rect width="2.4" height="6" fill="#fff" fillOpacity=".85" />
            </pattern>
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

        <g aria-hidden="true">
            {SNOW_TIPS.map(([x, y], i) => (
                <ellipse key={i} cx={x} cy={y - 0.5} rx={i % 3 ? 3.2 : 4.4} ry="1.9" fill="#f8fbff" fillOpacity=".92" />
            ))}
            {GARLANDS.map((d, i) => (
                <g key={i}>
                    <path d={d} stroke="#fcd34d" strokeOpacity=".35" strokeWidth=".8" fill="none" />
                    <path d={d} stroke="#fbbf24" strokeWidth="3.4" strokeDasharray="0.1 5.2" strokeLinecap="round" fill="none" />
                    <path d={d} stroke="#fffbeb" strokeWidth="1.1" strokeDasharray="0.1 5.2" strokeLinecap="round" fill="none" transform="translate(-.6 -.6)" />
                </g>
            ))}
        </g>

        {/* fairy lights */}
        {STRANDS.map(([x0, y0, cx, cy, x1, y1], i) => (
            <path key={i} d={`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`} stroke="#fde68a" strokeOpacity="0.28" strokeWidth="0.9" fill="none" />
        ))}
        <g filter="url(#bulbGlow)" aria-hidden="true">
            {BULBS.map((b, i) => (
                <circle key={i} cx={b.x} cy={b.y} r="2.3" fill={b.c} className="tree-light" style={{ animationDelay: `${b.d}s` }} />
            ))}
        </g>

        {/* topper */}
        <g className="star-rays" style={{ transformOrigin: '200px 50px' }}>
            {Array.from({ length: 12 }, (_, i) => (
                <line key={i} x1="200" y1="50" x2={200 + 46 * Math.cos((i * Math.PI) / 6)} y2={50 + 46 * Math.sin((i * Math.PI) / 6)} stroke="#fde68a" strokeOpacity={i % 2 ? 0.25 : 0.5} strokeWidth="1" />
            ))}
        </g>
        <circle cx="200" cy="50" r="34" fill="url(#starGlow)" className="star-glow" />
        <circle cx="200" cy="50" r="29" fill="none" stroke="#fde68a" strokeWidth="1.2" className="ta-halo" />
        <polygon points={starPoints(200, 50, 22, 9.5)} fill="url(#gold)" stroke="#fef3c7" strokeWidth="1" />
        <polygon points={starPoints(200, 49, 10, 4.2)} fill="#fffbeb" fillOpacity=".8" />

        {/* glints around the tree */}
        <g fill="#fffbeb" aria-hidden="true" pointerEvents="none">
            {SPARKLES.map(([x, y, s], i) => (
                <path key={i} d={sparklePath(x, y, s)} className="ta-twinkle" style={{ animationDelay: `${(i * 0.53) % 3.4}s` }} />
            ))}
        </g>

        {/* snowy ground, presents and friends */}
        <path d="M14 548 C14 520 70 508 130 512 Q200 500 270 512 C330 508 386 520 386 548 Q200 562 14 548 Z" fill="url(#snowMound)" />
        <path d="M40 528 C80 514 130 516 170 512 M236 512 C280 515 330 514 362 528" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" fill="none" aria-hidden="true" />
        <g aria-hidden="true">
            <Present x={92} w={26} h={18} body="#6d28d9" lid="#8b5cf6" ribbon="#fde68a" />
            <Present x={262} w={22} h={15} body="#0f766e" lid="#14b8a6" ribbon="#fecaca" />
            {/* lantern */}
            <circle cx="326" cy="512" r="26" fill="url(#ta-warm)" className="ta-halo" />
            <path d="M320 492 a6 6 0 0 1 12 0" stroke="#78716c" strokeWidth="1.6" fill="none" />
            <path d="M315 497 L337 497 L333 492 L319 492 Z" fill="#292524" />
            <rect x="317" y="497" width="18" height="26" rx="2" fill="#fef3c7" fillOpacity=".18" stroke="#292524" strokeWidth="1.8" />
            <rect x="322.5" y="510" width="7" height="11" rx="1" fill="#fff7ed" />
            <path d="M326 501 Q330 506 326 510 Q322 506 326 501 Z" fill="#fb923c" className="ta-flicker" />
            <rect x="314" y="522" width="24" height="4" rx="1.5" fill="#292524" />
        </g>
        {children}
    </svg>
);

console.assert(halfWidthAt(300) > 0 && halfWidthAt(30) === 0, 'treeArt: halfWidthAt no longer matches the tree outline');
