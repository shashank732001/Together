import { useRef, useEffect } from 'react';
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
// Dark core of a tier; its hem arches up between the bough tips so no hard dark scallops show below them.
const tierPath = (t) => {
    const [top, base, w] = t;
    const [, c] = sideCurve(t);
    const n = Math.max(3, Math.round(w / 20)), step = (2 * w) / n;
    let d = `M200 ${top} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${200 + w} ${base}`;
    for (let k = 0; k < n; k++) {
        const x0 = 200 + w - k * step, x1 = x0 - step;
        d += ` Q${((x0 + x1) / 2).toFixed(1)} ${base - 8} ${x1.toFixed(1)} ${base}`;
    }
    return `${d} Q${(400 - c[0]).toFixed(1)} ${c[1].toFixed(1)} 200 ${top} Z`;
};
// Seeded random, so the branches come out the same on every load and on both pages.
const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const edgeAt = (pts, y) => {
    for (let i = 1; i < pts.length; i++) if (y <= pts[i][1]) return pts[i - 1][0] - 200 + ((pts[i][0] - pts[i - 1][0]) * (y - pts[i - 1][1])) / (pts[i][1] - pts[i - 1][1] || 1);
    return pts[pts.length - 1][0] - 200;
};
const f1 = (n) => n.toFixed(1);
// Each tier is a dense mass of small, soft, drooping boughs. A bough is an arched spine with short curved needles
// combed towards its tip: lighter on its upper side and towards the tip, darker underneath and deep inside, lit
// from the upper left. Behind them sits a scatter of dark needles for depth. Rows of boughs are drawn top to bottom
// (grouped into bands, one path per shade per band) so each lower row overlaps the one behind it.
const NEEDLE_SHADES = ['#0c3020', '#15452c', '#1f5c37', '#2d7544', '#468f52', '#6dab63'];
const BOUGH_FILL = '#123b2a';
const BOUGHS = [];
const ROWS_PER_BAND = 3;
const TIER_BANDS = (() => {
    const rnd = seeded(23);
    return TIERS.map((t, ti) => {
        const [top, base, w] = t, H = base - top, pts = TIER_EDGES[ti];
        // depth: dark needles scattered over the whole tier, darkest high up where the tier above shades it
        const back = NEEDLE_SHADES.map(() => []);
        for (let k = 0, n = Math.round((w * H) / 28); k < n; k++) {
            const v = Math.sqrt(rnd()), y = top + 4 + v * (H - 4), hw = Math.max(3, edgeAt(pts, y) - 2);
            const u = rnd() * 2 - 1, x = 200 + u * hw, len = 3 + rnd() * 3;
            const shade = Math.min(2, Math.floor(v * 2.2 - u * 0.4 + rnd() * 0.8));
            back[Math.max(0, shade)].push(`M${f1(x)} ${f1(y)}q${f1(u * len * 0.5)} ${f1(len * 0.4)} ${f1(u * len * 0.8 + (rnd() - 0.5) * 2)} ${f1(len)}`);
        }
        const nRows = Math.max(3, Math.round(H / 13));
        const bands = [{ fill: '', shades: back }];
        for (let r = 0; r < nRows; r++) {
            if (r % ROWS_PER_BAND === 0) bands.push({ fill: '', shades: NEEDLE_SHADES.map(() => []) });
            const band = bands[bands.length - 1];
            const y = top + H * (0.12 + (0.88 * (r + 1)) / nRows) - 4, hw = Math.max(5, edgeAt(pts, y));
            const nb = Math.max(2, Math.round((2 * hw) / 17) + 1), stagger = r % 2 ? 0.5 : 0;
            for (let k = 0; k < nb; k++) {
                const edge = k === 0 || k === nb - 1;
                const u = Math.max(-1, Math.min(1, -1 + (2 * (k + (edge ? 0 : stagger * (k < nb - 2 ? 1 : 0)))) / (nb - 1) + (edge ? 0 : (rnd() - 0.5) * 0.12)));
                const reach = 0.5 + 0.5 * Math.abs(u);
                const L = (11 + ti * 2 + rnd() * 5) * reach;
                let dx = u * 1.05 + (rnd() - 0.5) * 0.3, dy = 0.5 + rnd() * 0.3;
                const dl = Math.hypot(dx, dy);
                dx /= dl; dy /= dl;
                const T = [200 + u * (hw - 1.5), y + 2 + (1 - Math.abs(u)) * 3], B = [T[0] - dx * L, T[1] - dy * L];
                const spine = [B, [(B[0] + T[0]) / 2, (B[1] + T[1]) / 2 - L * 0.2], T];
                const at = (s) => quad(spine, s);
                const frame = (s) => {
                    const [a, b] = [at(Math.max(0, s - 0.02)), at(Math.min(1, s + 0.02))];
                    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
                    return tx > 0 ? [tx, ty, ty, -tx] : [tx, ty, -ty, tx]; // tangent, then the normal that points up
                };
                // soft body under the needles so no hard black gaps show between them
                const up = [], dn = [];
                for (let i = 0; i <= 6; i++) {
                    const s = i / 6, [px, py] = at(s), [, , nx, ny] = frame(s);
                    const wd = (1.8 + 2.6 * Math.sin(Math.PI * Math.min(1, s * 1.1))) * (0.85 + ti * 0.04);
                    up.push([px + nx * wd * 0.7, py + ny * wd * 0.7]);
                    dn.push([px - nx * wd, py - ny * wd]);
                }
                band.fill += `M${[...up, ...dn.reverse()].map(([a, b]) => `${f1(a)} ${f1(b)}`).join('L')}Z`;
                const steps = Math.round(L / 1.35);
                for (let i = 0; i <= steps; i++) {
                    const s = i / steps, [px, py] = at(s), [tx, ty, nx, ny] = frame(s);
                    for (const side of [1, -1]) {
                        if (rnd() < 0.12) continue;
                        const len = (2.8 + 2.8 * Math.sin(Math.PI * Math.min(1, 0.15 + s * 0.95))) * (0.75 + rnd() * 0.5) * (0.9 + ti * 0.03);
                        let ex = tx * 0.85 + nx * side * 0.7 + (rnd() - 0.5) * 0.4, ey = ty * 0.85 + ny * side * 0.7 + 0.3 + (rnd() - 0.5) * 0.4;
                        const el = Math.hypot(ex, ey);
                        ex = (ex / el) * len; ey = (ey / el) * len;
                        const light = 0.34 + (side > 0 ? 0.2 : -0.18) + 0.28 * s - 0.16 * u - 0.14 * (1 - Math.abs(u)) + 0.12 * (r / (nRows - 1)) + (rnd() - 0.5) * 0.3;
                        let shade = Math.min(NEEDLE_SHADES.length - 1, Math.max(0, Math.floor(light * NEEDLE_SHADES.length)));
                        if (shade === 5 && (i + (side > 0 ? 1 : 0)) % 3 === 0) shade = 4; // fewer harsh highlight needles
                        band.shades[shade].push(`M${f1(px)} ${f1(py)}q${f1(ex * 0.5)} ${f1(ey * 0.5 + len * 0.12)} ${f1(ex)} ${f1(ey + len * 0.16)}`);
                    }
                }
                BOUGHS.push({ ti, r, nRows, u, spine, L });
            }
        }
        return bands.map(({ fill, shades }) => ({ fill, shades: shades.map((d) => d.join('')) }));
    });
})();

// Snow settled on the top surface of some outer, lower boughs (the ones nothing hangs over). Each patch is a low,
// irregular cushion that is thickest mid-bough and thins out at both ends, feathered by short snowy needle strokes
// so its edge stays soft: blue-grey beneath, white where it faces the light from the upper left. Most boughs stay bare.
const SNOW_TONES = ['#aebfd6', '#dde6f2', '#f6f9fd'];
const TREE_SNOW = (() => {
    const rnd = seeded(7);
    const cushions = [], tones = SNOW_TONES.map(() => []), sparkles = [];
    BOUGHS.forEach(({ ti, r, nRows, u, spine, L }) => {
        // only fairly level boughs hold snow; nothing hangs over the bottom row, nor over the outer ends of the next
        const level = Math.abs(spine[2][0] - spine[0][0]) / L > 0.66;
        const exposed = r === nRows - 1 || (r === nRows - 2 && Math.abs(u) > 0.75);
        if (!level || !exposed || L < 9 || rnd() > 0.55) return;
        const s0 = 0.15 + rnd() * 0.15, s1 = 0.72 + rnd() * 0.18, peak = 1.6 + rnd() * 1.2 + ti * 0.12;
        const n = 8, pts = Array.from({ length: n + 1 }, (_, i) => quad(spine, s0 + ((s1 - s0) * i) / n));
        const top = Math.min(...pts.map((q) => q[1])), leftFirst = pts[0][0] < pts[n][0], out = leftFirst ? 1 : -1;
        const upper = [], lower = [];
        pts.forEach(([px, py], i) => {
            const env = Math.sin((Math.PI * i) / n) ** 0.7;
            // snow levels out a little: its top sits flatter than the drooping bough beneath it
            const y = py * 0.7 + top * 0.3 - 1.2 - peak * env * (0.7 + rnd() * 0.6);
            upper.push([px, y]);
            lower.push([px, py + 0.3 + env * 0.8]);
            // snowy needle tufts along the cushion, brighter on the side facing the light
            const k = Math.round(1 + env * 2);
            for (let j = 0; j < k; j++) {
                const x0 = px + (rnd() - 0.5) * 2.4, y0 = y + 0.6 + rnd() * (py - y) * 0.7, len = 1.6 + rnd() * 2.2;
                const lit = (leftFirst ? 1 - i / n : i / n) * 0.9 + (y0 - y) / -6 + 0.5 + (rnd() - 0.5) * 0.6;
                const tone = Math.min(2, Math.max(0, Math.floor(lit * 2.2)));
                tones[tone].push(`M${f1(x0)} ${f1(y0)}l${f1(out * len * 0.8)} ${f1(len * 0.45)}`);
            }
        });
        // lumpy outline: quadratic curves through the midpoints of the sampled points
        const smooth = (p) => p.slice(1, -1).map((q, i) => `Q${f1(q[0])} ${f1(q[1])} ${f1((q[0] + p[i + 2][0]) / 2)} ${f1((q[1] + p[i + 2][1]) / 2)}`).join('');
        const lo = [...lower].reverse();
        cushions.push(`M${f1(upper[0][0])} ${f1(upper[0][1])}${smooth(upper)}L${f1(upper[n][0])} ${f1(upper[n][1])}L${f1(lo[0][0])} ${f1(lo[0][1])}${smooth(lo)}Z`);
        if (rnd() < 0.45) {
            const q = upper[2 + Math.floor(rnd() * (n - 4))];
            sparkles.push([q[0], q[1] + 0.4, 1.3 + rnd() * 1.1]);
        }
    });
    return { cushions: cushions.join(''), tones: tones.map((d) => d.join('')), sparkles };
})();
const sparklePath = TREE_SNOW.sparkles.map(([x, y, s]) => `M${f1(x)} ${f1(y - s)}Q${f1(x)} ${f1(y)} ${f1(x + s)} ${f1(y)}Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y + s)}Q${f1(x)} ${f1(y)} ${f1(x - s)} ${f1(y)}Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y - s)}Z`).join('');
console.assert(
    TIER_BANDS.every((bands) => bands.every((row) => !row.fill.includes('NaN') && row.shades.every((d) => !d.includes('NaN'))))
        && !TREE_SNOW.cushions.includes('NaN') && TREE_SNOW.cushions.length > 0 && TREE_SNOW.tones.every((d) => !d.includes('NaN')) && !sparklePath.includes('NaN')
        && BOUGHS.every(({ spine }) => Math.abs(spine[2][0] - 200) <= halfWidthAt(Math.min(480, spine[2][1])) + 6),
    'treeArt: generated boughs or snow are broken',
);

// Wraps: the front half of a helix around the cone, seen from slightly above. Phase phi runs 0..PI from the left
// silhouette edge to the right one: x = 200 - r cos(phi) (r is the tree's half-width at that height, so both ends
// land on the edge with a vertical tangent, as if the string carries on behind), y drops linearly from yl to yr
// (the spiral) plus a sag that peaks at the front, where the ring is nearest the viewer. z = sin(phi) is "facing".
const WRAP_DROP = 15, WRAP_SAG = 9;
const wrapPts = (yc, inset, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
    const phi = (Math.PI * i) / n, y = yc - WRAP_DROP + 2 * WRAP_DROP * (i / n) + WRAP_SAG * Math.sin(phi);
    return [200 - Math.max(0, halfWidthAt(y) - inset) * Math.cos(phi), y, Math.sin(phi)];
});
const wrapPath = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join('');
// Same spiral direction for lights and gold, interleaved evenly down the tree.
const LIGHT_YS = Array.from({ length: 6 }, (_, i) => 116 + i * 67), GOLD_YS = LIGHT_YS.slice(0, 5).map((y) => y + 33.5);
const STRANDS = LIGHT_YS.map((yc) => wrapPts(yc, 1.5));
// Rainbow-mode colours (old-fashioned C9 bulbs); the default is a single warm white, set in CSS.
const BULB_COLORS = ['#ff6b5e', '#ffc94a', '#5fb7ff', '#6fdc8c', '#ff8fd6'];
// Bulbs sit at equal arc-length steps; ones near the edges turn away, so they are smaller (k scales their size).
const BULBS = STRANDS.flatMap((pts, s) => {
    const cum = [0];
    pts.forEach((p, i) => i && cum.push(cum[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])));
    const n = Math.round(cum[cum.length - 1] / 16);
    return Array.from({ length: n }, (_, j) => {
        const target = (cum[cum.length - 1] * (j + 0.5)) / n;
        let i = 1;
        while (i < cum.length - 1 && cum[i] < target) i++;
        const f = (target - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = pts[i - 1], b = pts[i];
        return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, k: 0.6 + 0.4 * (a[2] + (b[2] - a[2]) * f), d: ((s * 13 + j) * 0.41) % 3, c: BULB_COLORS[(s + j) % BULB_COLORS.length] };
    });
});

// Gold bead garland: festoons across the front only. It follows the same spiral but stops well inside the
// silhouette (phase 0.22..0.78 of the front half), hangs in two soft swags between three pin points, and its ends
// tuck under a few needle tips, so it reads as draped on the branches rather than wrapped edge to edge.
const GARLAND_FROM = 0.22, GARLAND_TO = 0.78, SWAG = 6;
const garlandPts = (yc, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, phi = Math.PI * (GARLAND_FROM + (GARLAND_TO - GARLAND_FROM) * t);
    const y = yc - WRAP_DROP + 2 * WRAP_DROP * (phi / Math.PI) + WRAP_SAG * Math.sin(phi) + SWAG * Math.sin(Math.PI * ((2 * t) % 1 || (t ? 1 : 0)));
    return [200 - Math.max(0, halfWidthAt(y) - 4) * Math.cos(phi), y, Math.sin(phi)];
});
const GARLANDS = (() => {
    const rnd = seeded(41);
    return GOLD_YS.map((yc) => {
        const pts = garlandPts(yc), needles = [];
        pts.forEach(([x, y], i) => {
            const end = i < 4 || i > pts.length - 5; // tuck both ends in
            if (!end && (i % 4 || rnd() < 0.4)) return;
            const out = x < 200 ? -1 : 1;
            needles.push(`M${f1(x - out * 2.5)} ${f1(y - 3)}q${f1(out * 1.6)} ${f1(2.4)} ${f1(out * 4)} ${f1(4.6 + rnd())}`);
        });
        return { pts, d: wrapPath(pts), needles: needles.join('') };
    });
})();
console.assert(
    STRANDS.every((pts) => pts.every((p) => p.every(Number.isFinite))
        && [pts[0], pts[pts.length - 1]].every(([x, y]) => Math.abs(Math.abs(x - 200) - halfWidthAt(y)) <= 2.5))
        && GARLANDS.every(({ pts }) => pts.every(([x, y]) => Number.isFinite(x + y) && Math.abs(x - 200) < halfWidthAt(y) - 3))
        && BULBS.length > 20 && BULBS.every((b) => Number.isFinite(b.x + b.y + b.k)) && GARLANDS.every((g) => !g.d.includes('NaN') && !g.needles.includes('NaN')),
    'treeArt: light or garland wraps are broken',
);
// Snow resting on each scalloped branch tip.
export const SNOW_TIPS = TIERS.flatMap(([, base, w]) => {
    const n = Math.max(3, Math.round(w / 20)), step = (2 * w) / n;
    return Array.from({ length: n + 1 }, (_, k) => [200 + w - k * step, base]);
});

// ta- classes and the off-screen pause; tree-light / star-glow keyframes (and the reduced-motion rule for them) live in DecorateTree's style block.
const TA_CSS = `
.ta-flicker { animation: ta-flicker 2.2s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes ta-flicker { 0%,100% { opacity: .85; transform: scaleY(1) } 35% { opacity: 1; transform: scaleY(1.12) } 70% { opacity: .75; transform: scaleY(.92) } }
.ta-halo { animation: ta-halo 4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.tree-light { color: #ffcb74; }
.tree-body { transform-origin: 200px 528px; }
.tree-snow { transform-box: view-box; }
@keyframes ta-halo { 0%,100% { opacity: .25; transform: scale(.92) } 50% { opacity: .6; transform: scale(1.06) } }
.ta-wave { transform-box: fill-box; transform-origin: 0% 100%; animation: ta-wave 1.4s ease-in-out infinite; }
@keyframes ta-wave { 0%,100% { transform: rotate(-12deg) } 50% { transform: rotate(18deg) } }
.ta-nose { animation: ta-nose 1.2s infinite; }
@keyframes ta-nose { 0%,100% { opacity: 1 } 50% { opacity: .45 } }
.tree-svg { contain: layout paint; }
.tree-paused * { animation-play-state: paused !important; }
@media (prefers-reduced-motion: reduce) { .ta-flicker, .ta-halo, .ta-wave, .ta-nose { animation: none !important; } }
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

// A bevelled metal star: each point split into a lit and a shaded facet.
export const FacetStar = ({ cx, cy, R, r = R * 0.42, light = '#fff0b8', dark = '#b7791f' }) => {
    const pts = starPoints(cx, cy, R, r).split(' ');
    return (
        <g>
            {pts.map((p, i) => <polygon key={i} points={`${cx},${cy} ${p} ${pts[(i + 1) % pts.length]}`} fill={i % 2 ? dark : light} />)}
            <polygon points={starPoints(cx, cy, R, r)} fill="none" stroke="#7a4b0c" strokeOpacity=".35" strokeWidth=".6" />
        </g>
    );
};

// The tree (needles, lights, star) plus the snowy ground with presents and friends. Decorations come in as
// children and live inside .tree-body, so shaking the tree moves them with it; `ground` items stay put.
export const TreeBase = ({ label, children, ground, ref, ...svgProps }) => {
    const elRef = useRef(null);
    // Pause every animation while the tree is scrolled out of view.
    useEffect(() => {
        const el = elRef.current;
        if (!el || !('IntersectionObserver' in window)) return;
        const io = new IntersectionObserver(([e]) => el.classList.toggle('tree-paused', !e.isIntersecting));
        io.observe(el);
        return () => io.disconnect();
    }, []);
    const setRef = (el) => {
        elRef.current = el;
        if (typeof ref === 'function') ref(el); else if (ref) ref.current = el;
    };
    return (
    <svg ref={setRef} viewBox="0 0 400 560" className="tree-svg w-full max-w-[520px] mx-auto" role="group" aria-label={label} {...svgProps}>
        <style>{TA_CSS}</style>
        <defs>
            <radialGradient id="treeGlow" cx="0.5" cy="0.55" r="0.5">
                <stop offset="0" stopColor="#ffd48a" stopOpacity="0.2" />
                <stop offset="1" stopColor="#ffd48a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="starGlow">
                <stop offset="0" stopColor="#ffe7a8" stopOpacity="0.9" />
                <stop offset="0.35" stopColor="#ffd27a" stopOpacity="0.35" />
                <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
            </radialGradient>
            {/* Glass: a hot specular spot top left, clear middle, darker rim, warm bounce light from the tree at the bottom right. */}
            <radialGradient id="shine" cx="0.34" cy="0.3" r="0.78">
                <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                <stop offset="0.12" stopColor="#fff" stopOpacity="0.35" />
                <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.82" stopColor="#000" stopOpacity="0.28" />
                <stop offset="1" stopColor="#000" stopOpacity="0.6" />
            </radialGradient>
            <radialGradient id="bounce" cx="0.7" cy="0.78" r="0.35">
                <stop offset="0" stopColor="#ffd48a" stopOpacity="0.55" />
                <stop offset="1" stopColor="#ffd48a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff3c4" />
                <stop offset="0.4" stopColor="#d4a23a" />
                <stop offset="0.7" stopColor="#8a5a12" />
                <stop offset="1" stopColor="#e8c065" />
            </linearGradient>
            <linearGradient id="boxShade" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
                <stop offset="1" stopColor="#000" stopOpacity="0.35" />
            </linearGradient>
            <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#4a2e18" />
                <stop offset="1" stopColor="#1f1209" />
            </linearGradient>
            <linearGradient id="snowMound" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f8fbff" />
                <stop offset="1" stopColor="#aebfdc" />
            </linearGradient>
            <radialGradient id="ta-warm">
                <stop offset="0" stopColor="#fdba74" stopOpacity="0.85" />
                <stop offset="1" stopColor="#fdba74" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ta-ginger" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#c9782b" />
                <stop offset="1" stopColor="#7c3f12" />
            </linearGradient>
            <pattern id="ta-glitter" width="4" height="4" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1.2" r=".45" fill="#fff" />
                <circle cx="3" cy="3" r=".35" fill="#fef3c7" />
            </pattern>
            <pattern id="ta-stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                <rect width="2.2" height="6" fill="#fff" fillOpacity=".8" />
            </pattern>
        </defs>

        <ellipse cx="200" cy="300" rx="230" ry="260" fill="url(#treeGlow)" />

        <g className="tree-body">
            <rect x="188" y="470" width="24" height="50" rx="2" fill="url(#bark)" />

            {/* tiers, back to front: a dark core, then each row of boughs (soft body, needles from shadow to light) */}
            {TIERS.map((t, i) => ({ t, rows: TIER_BANDS[i] })).reverse().map(({ t, rows }, i) => (
                <g key={i} strokeLinecap="round" fill="none">
                    <path d={tierPath(t)} fill="#082417" stroke="#123b2a" strokeOpacity=".55" strokeWidth="3" strokeLinejoin="round" />
                    {rows.map((row, r) => (
                        <g key={r}>
                            {row.fill && <path d={row.fill} fill={BOUGH_FILL} />}
                            {row.shades.map((d, k) => <path key={k} d={d} stroke={NEEDLE_SHADES[k]} strokeWidth="1.5" />)}
                        </g>
                    ))}
                </g>
            ))}
            <g className="tree-snow" aria-hidden="true">
                <path d={TREE_SNOW.cushions} fill="#c3d1e4" />
                {TREE_SNOW.tones.map((d, k) => <path key={k} d={d} stroke={SNOW_TONES[k]} strokeWidth="1.7" strokeLinecap="round" fill="none" />)}
                <path d={sparklePath} fill="#fff" />
            </g>

            <g aria-hidden="true">
                {GARLANDS.map(({ d, needles }, i) => (
                    <g key={i}>
                        <path d={d} stroke="#031a0f" strokeOpacity=".4" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(0 1.4)" />
                        <path d={d} stroke="#c08a1c" strokeWidth="3.3" strokeDasharray="0.1 4.4" strokeLinecap="round" fill="none" />
                        <path d={d} stroke="#fff3c4" strokeWidth="1.1" strokeDasharray="0.1 4.4" strokeLinecap="round" fill="none" transform="translate(-.5 -.5)" />
                        <path d={needles} stroke="#2d7544" strokeWidth="1.3" strokeLinecap="round" fill="none" />
                    </g>
                ))}
            </g>

            {/* fairy lights on a dark green wire: a soft halo, a coloured glow and a white-hot centre */}
            {STRANDS.map((pts, i) => (
                <path key={i} d={wrapPath(pts)} stroke="#03130b" strokeOpacity=".7" strokeWidth=".9" strokeLinejoin="round" fill="none" />
            ))}
            <g aria-hidden="true">
                {BULBS.map((b, i) => (
                    <g key={i} className="tree-light" style={{ animationDelay: `${b.d}s`, '--c': b.c }}>
                        <circle cx={b.x} cy={b.y} r={f1(8 * b.k)} fill="currentColor" opacity={(0.13 * b.k).toFixed(2)} />
                        <circle cx={b.x} cy={b.y} r={f1(3.6 * b.k)} fill="currentColor" opacity={(0.55 * b.k).toFixed(2)} />
                        <circle cx={b.x} cy={b.y} r={f1(1.7 * b.k)} fill="#fffdf2" />
                    </g>
                ))}
            </g>

            {/* topper */}
            <circle cx="200" cy="50" r="40" fill="url(#starGlow)" className="star-glow" />
            <FacetStar cx={200} cy={50} R={22} />

            {children}
        </g>

        {/* snowy ground, presents and friends */}
        <g>
            <path d="M14 548 C14 520 70 508 130 512 Q200 500 270 512 C330 508 386 520 386 548 Q200 562 14 548 Z" fill="url(#snowMound)" />
            <path d="M40 528 C80 514 130 516 170 512 M236 512 C280 515 330 514 362 528" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" fill="none" aria-hidden="true" />
            <g aria-hidden="true">
                <Present x={92} w={26} h={18} body="#6d28d9" lid="#8b5cf6" ribbon="#fde68a" />
                <Present x={262} w={22} h={15} body="#0f766e" lid="#14b8a6" ribbon="#fecaca" />
                {/* lantern (shifted left to leave room for the reindeer) */}
                <g transform="translate(-26 0)">
                    <circle cx="326" cy="512" r="26" fill="url(#ta-warm)" className="ta-halo" />
                    <path d="M320 492 a6 6 0 0 1 12 0" stroke="#78716c" strokeWidth="1.6" fill="none" />
                    <path d="M315 497 L337 497 L333 492 L319 492 Z" fill="#292524" />
                    <rect x="317" y="497" width="18" height="26" rx="2" fill="#fef3c7" fillOpacity=".18" stroke="#292524" strokeWidth="1.8" />
                    <rect x="322.5" y="510" width="7" height="11" rx="1" fill="#fff7ed" />
                    <path d="M326 501 Q330 506 326 510 Q322 506 326 501 Z" fill="#fb923c" className="ta-flicker" />
                    <rect x="314" y="522" width="24" height="4" rx="1.5" fill="#292524" />
                </g>
                <Elf x={46} y={530} s={1} wave />
                <Elf x={74} y={533} s={0.85} flip tunic="#b91c1c" hat="#15803d" />
                <StandingReindeer x={352} y={533} s={0.95} flip />
            </g>
            {ground}
        </g>
    </svg>
    );
};

console.assert(halfWidthAt(300) > 0 && halfWidthAt(30) === 0, 'treeArt: halfWidthAt no longer matches the tree outline');

// ---------- Characters (flat illustrations, feet at local 0,0); moved here from Christmas.jsx so both trees share them ----------
export const Elf = ({ x, y, s = 1, flip, tunic = '#15803d', hat = '#dc2626', wave }) => (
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
            <g className="ta-wave">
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

export const StandingReindeer = ({ x, y, s = 1, flip }) => (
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
        <circle cx="36.5" cy="-59" r="2.6" fill="#ef4444" className="ta-nose" />
        <circle cx="26" cy="-63" r="1.3" fill="#1f2937" />
    </g>
);
