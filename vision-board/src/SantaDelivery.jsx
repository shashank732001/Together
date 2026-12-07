import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isSantaFlying, XMAS_OPENED_KEY } from './shared';

export const GiftBox = ({ size = 96, className = '' }) => (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
        <defs>
            <linearGradient id="giftBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#e11d48" />
                <stop offset="1" stopColor="#9f1239" />
            </linearGradient>
            <linearGradient id="giftRibbon" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fde68a" />
                <stop offset="1" stopColor="#d97706" />
            </linearGradient>
        </defs>
        <path d="M50 30 C34 10 18 18 26 28 C30 33 42 32 50 30 Z" fill="url(#giftRibbon)" />
        <path d="M50 30 C66 10 82 18 74 28 C70 33 58 32 50 30 Z" fill="url(#giftRibbon)" />
        <rect x="18" y="44" width="64" height="48" rx="4" fill="url(#giftBody)" />
        <rect x="12" y="30" width="76" height="16" rx="4" fill="#f43f5e" />
        <rect x="44" y="30" width="12" height="62" fill="url(#giftRibbon)" />
        <rect x="18" y="46" width="64" height="3" fill="#000" opacity="0.18" />
        <circle cx="50" cy="30" r="5" fill="#fbbf24" />
    </svg>
);

// Gallop frames for one reindeer, each leg [shoulder/hip, knee/hock, hoof] in its own coordinates (body centre 0,0,
// facing right): 0 stretched out in flight, 1 forelegs folding, 2 gathered under the body, 3 forelegs reaching.
const GALLOP = [
    [[11, 2, 20, 8, 30, 9], [8, 3, 16, 10, 26, 13], [-15, 1, -25, 7, -35, 7], [-12, 2, -22, 10, -32, 12]],
    [[11, 2, 19, 10, 13, 17], [8, 3, 15, 12, 8, 18], [-15, 1, -22, 10, -30, 15], [-12, 2, -17, 11, -24, 18]],
    [[11, 2, 13, 11, 6, 17], [8, 3, 9, 12, 2, 18], [-15, 1, -8, 9, -12, 18], [-12, 2, -4, 10, -7, 19]],
    [[11, 2, 18, 11, 25, 18], [8, 3, 13, 12, 19, 20], [-15, 1, -16, 11, -24, 17], [-12, 2, -11, 12, -18, 19]],
];
// Upper legs (forearm, thigh) are drawn thicker than the slender cannons below them.
const legs = (pose, upper) => pose.map(([a, b, c, d, e, f]) => (upper ? `M${a} ${b}L${c} ${d}` : `M${c} ${d}L${e} ${f}`)).join('');
const DEER_BODY = 'M-17 -7C-9 -9.5 1 -9.5 8 -8.5C12 -10.5 17 -15 21 -20L18.5 -24.5L23 -21C27 -21.5 31 -20 34 -18.2C35.2 -17.4 34.6 -15.8 33 -15.8C30 -15.6 27 -15.4 24.5 -14.2C20 -10.5 16.5 -6 14.5 -1.5C14 3 12 7 7 7.5C2 8 -3 5.5 -8 3.5C-12 5 -16 6 -19 3.5C-22 1 -21.5 -4.5 -19 -6.5C-21 -7 -22.5 -8.5 -22 -9.8C-20.5 -9.8 -18.5 -8.2 -17 -7Z';
const DEER_ANTLERS = 'M22 -21C20 -27 16 -31 10 -33M19 -27L21 -32.5M15.5 -30.5L16.5 -35.5M24 -21C25 -28 22.5 -33 17.5 -36M23.6 -27.5L28 -31M21.5 -31.5L23.5 -37';
const DEER_RIM = 'M-17 -7C-9 -9.5 1 -9.5 8 -8.5C12 -10.5 17 -15 21 -20M23 -21C27 -21.5 31 -20 34 -18.2';

// A pair running two abreast: the far one half a stride behind, a little higher and in shadow. Each deer's legs are
// four gallop frames, shown in turn by a stepped opacity animation (frame by frame, no tweening).
const ReindeerPair = ({ x, y, delay, lead }) => (
    <g className="sd-bob" style={{ '--d': delay }}>
        {[[x + 6, y - 4, 0.45, 2], [x, y, 1, 0]].map(([dx, dy, rim, shift], n) => (
            <g key={n} transform={`translate(${dx} ${dy})`} opacity={n ? 1 : 0.75}>
                {GALLOP.map((pose, k) => (
                    <g key={k} className={`sd-leg sd-l${k}`} style={{ '--k': (k + shift) % 4 }} stroke="url(#sdFill)" fill="none" strokeLinecap="round" strokeLinejoin="round">
                        <path d={legs(pose, 1)} strokeWidth="2.6" />
                        <path d={legs(pose)} strokeWidth="1.3" />
                    </g>
                ))}
                <path d={DEER_BODY} fill="url(#sdFill)" />
                <path d={DEER_ANTLERS} stroke="url(#sdFill)" strokeWidth="1.1" fill="none" strokeLinecap="round" />
                <path d={DEER_RIM} stroke="#ffd98e" strokeWidth=".75" fill="none" strokeLinecap="round" opacity={rim} />
            </g>
        ))}
        {lead && <>
            <circle className="sd-halo" cx={x + 34.2} cy={y - 17.2} r="4.5" fill="#ff5a4e" />
            <circle cx={x + 34.2} cy={y - 17.2} r="1.6" fill="#ff6b5e" />
        </>}
    </g>
);

// Santa crossing the night sky in silhouette, lit along the top edges by the moon: four reindeer two abreast, the lead
// one's nose glowing, reins to a classic scrolled sleigh with Santa and his sack. Faces right. The present drops from
// the sleigh floor at x≈60, y≈71 of the 300×100 drawing. All motion is CSS in the drawing itself, so it also runs where
// the sleigh is used small (the Christmas page), and stops under prefers-reduced-motion.
export const SantaSleigh = ({ width = 300 }) => (
    <svg width={width} height={width / 3} viewBox="0 0 300 100" aria-hidden="true" style={{ overflow: 'visible' }}>
        <defs>
            <linearGradient id="sdFill" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="88">
                <stop offset="0" stopColor="#34416b" />
                <stop offset="1" stopColor="#0c1224" />
            </linearGradient>
        </defs>
        <style>{`
            .sd-leg { opacity: 0; animation: sd-frame .52s steps(1, end) infinite; animation-delay: calc(var(--d) + var(--k) * .13s - .52s); }
            .sd-l0 { opacity: 1; }
            @keyframes sd-frame { 0% { opacity: 1 } 25%, 100% { opacity: 0 } }
            .sd-bob { animation: sd-bob .52s steps(1, end) infinite; animation-delay: var(--d); }
            @keyframes sd-bob { 0% { transform: translateY(-1.4px) } 25% { transform: translateY(-.3px) } 50% { transform: translateY(1px) } 75% { transform: translateY(0) } }
            .sd-halo { opacity: .25; animation: sd-glow 1.1s ease-in-out infinite alternate; }
            @keyframes sd-glow { to { opacity: .07 } }
            .sd-sleigh { transform-origin: 106px 58px; animation: sd-sway 1.56s ease-in-out infinite alternate; }
            .sd-reins { transform-origin: 249px 39px; animation: sd-sway 1.56s ease-in-out infinite alternate; }
            @keyframes sd-sway { from { transform: rotate(-1.1deg) translateY(-.4px) } to { transform: rotate(.9deg) translateY(.8px) } }
            .sd-dust { opacity: 0; transform-box: fill-box; transform-origin: center; animation: sd-dust 1.3s ease-out infinite; }
            @keyframes sd-dust { 0% { opacity: 0; transform: none } 12% { opacity: .9 } 100% { opacity: 0; transform: translate(-34px, 7px) scale(.35) } }
            @media (prefers-reduced-motion: reduce) { .sd-leg, .sd-bob, .sd-halo, .sd-sleigh, .sd-reins, .sd-dust { animation: none !important; } }
        `}</style>
        {[[14, 79, 1.2], [20, 82.5, .8], [9, 76.5, 1], [26, 80, .7], [16, 85, .9], [31, 83, 1.1]].map(([cx, cy, r], i) => (
            <circle key={i} className="sd-dust" cx={cx} cy={cy} r={r} fill="#fff4cf" style={{ animationDelay: `${(-i * 0.217).toFixed(3)}s` }} />
        ))}
        <g className="sd-reins" stroke="#ffd98e" strokeWidth=".6" fill="none" opacity=".6">
            <path d="M81 43C112 54 145 50 172 45M81 43C130 49 192 44 249 39" />
            <path d="M103 57C126 62 150 57 173 52M182 50C206 52 226 48 250 46" />
        </g>
        <ReindeerPair x={166} y={52} delay="-.2s" />
        <ReindeerPair x={242} y={47} delay="0s" lead />
        <g className="sd-sleigh" fill="url(#sdFill)">
            <path d="M20 57C17 47 21 39 30 38C32 34.5 36 33 38 35C40 33.5 43 35 41.5 37.5C47 40 48.5 50 47 57Z" />
            <path d="M47 57C45 48 47 41 53 38C56 36.5 57 35 56.8 32C56.6 29.5 58 27.5 61.5 27.3C64.5 27.2 66.5 28.5 66.8 30.5L68 31.6L67 32.4C69 34 71.5 36.5 71 40C73.5 44 75 50 75 57Z" />
            <path d="M56.5 29.5C56.5 24 60.5 21 65 23.5C66.5 24.5 67.3 26 67.5 28C64 27 60.5 26.6 56.5 29.5ZM58 23.2C54 21.5 50 22 47.5 24.5C50.5 23.8 54 24.5 57 26Z" />
            <circle cx="47.2" cy="24.8" r="1.9" />
            <path d="M62 39L68 45L79 43" stroke="url(#sdFill)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="79.6" cy="43" r="2.1" />
            <path d="M16 36C13 46 14 62 26 70L78 70C90 70 96 62 98 52C99 46 102 42 107 42C111 42 112 47 108 48C104 49 104 53 102 56C98 58 90 58 82 57L44 57C34 57 28 48 26 38C25 35 20 33 16 36Z" />
            <path d="M16 36C12 33 8 36 10 39C11 41 14 40 13 38M24 70L25 80M74 70L75 80M10 80C5 80 5 75 9 76M10 80L94 80C108 80 114 72 110 64C108 60 102 61 104 66" stroke="url(#sdFill)" strokeWidth="2" strokeLinecap="round" fill="none" />
            <g stroke="#ffd98e" strokeWidth=".75" fill="none" strokeLinecap="round">
                <path d="M10 39C8 36 12 33 16 36C20 33 25 35 26 38M44 57L82 57C90 58 98 58 102 56M98 52C99 46 102 42 107 42C111 42 112 47 108 48" opacity=".85" />
                <path d="M30 62C45 66 70 66 88 60" opacity=".35" />
                <path d="M10 80L94 80C108 80 114 72 110 64" opacity=".5" />
                <path d="M20 50C19 43 23 38.5 30 38C32 34.5 36 33 38 35M47 46C47 42 50 39.5 53 38C56 36.5 57 35 56.8 32M56.5 29.5C56.5 24 60.5 21 65 23.5C66.5 24.5 67.3 26 67.5 28M47.5 24.5C50 22 54 21.5 58 23.2M68 43.3L78.5 41.4" opacity=".7" />
            </g>
        </g>
    </svg>
);

// Depth-layered snowfall on a canvas. Most flakes are far away (small, dim, slow); a few near ones
// are large, soft and out of focus. All drift with a slowly shifting wind and sway as they fall.
export const Snow = () => {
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
            const dpr = 1; // soft blurry flakes look the same at 1x; 2x would draw 4x the pixels every frame
            w = window.innerWidth; h = window.innerHeight;
            canvas.width = w * dpr; canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const target = Math.min(240, Math.round((w * h) / 6500));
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
    // In front of the content: behind frosted-glass cards, every snow frame would force each card to re-blur.
    return <canvas ref={ref} className="fixed inset-0 w-full h-full pointer-events-none z-[45]" aria-hidden="true" />;
};

const wasOpened = () => { try { return localStorage.getItem(XMAS_OPENED_KEY) === '1'; } catch { return false; } };

// A flight seen from the ground. Santa appears small, high and hazy in the distance on the left, glides in on a long,
// gentle descending curve, gathering speed and growing as he comes nearer, levels off over the middle (nearest) where
// the present drops, then climbs away to the top right, shrinking and fading into the distance. He keeps one heading
// (right) the whole way: the drawing is a side view, so it is never mirrored. Keyframed position/scale, joined by a
// smooth Hermite spline, sampled into transform/opacity keyframes so phones run it on the compositor.
export const flightPlan = (W, H, santaW) => {
    const far = santaW * 0.2; // more than half the far-away sleigh's width: starts and ends fully off-screen
    const top = H * 0.07, D = Math.min(H * 0.2, W * 0.3); // how far he descends: shallow on a narrow phone
    // [time 0..1, x, y, scale]
    const K = [
        [0, -far, top, 0.3],
        [0.27, W * 0.21, top + D * 0.45, 0.55],
        [0.5, W * 0.5, top + D, 1], // over the middle, nearest and level: the drop
        [0.73, W * 0.79, top + D * 0.5, 0.62],
        [1, W + far, top - D * 0.3, 0.28],
    ];
    // Horizontal speed at each key relative to the plain spline: eases in from the distance, eases off over the
    // drop, pulls away again, then settles as he recedes (sums kept near 2x the segment's mean: no mid-segment surges).
    const pace = [0.45, 1.2, 0.72, 1.1, 0.95];
    // Velocity at each key: central difference, zero on any axis where the key is a turning point (no overshoot).
    const V = K.map((k, i) => {
        const a = K[Math.max(i - 1, 0)], b = K[Math.min(i + 1, K.length - 1)];
        return [1, 2, 3].map((j) => ((k[j] - a[j]) * (b[j] - k[j]) <= 0 && i > 0 && i < K.length - 1 ? 0 : (b[j] - a[j]) / (b[0] - a[0])) * (j === 1 ? pace[i] : 1));
    });
    const at = (t) => {
        let i = 0;
        while (i < K.length - 2 && t > K[i + 1][0]) i++;
        const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
        return [1, 2, 3].map((j, n) => (2 * u3 - 3 * u2 + 1) * K[i][j] + (u3 - 2 * u2 + u) * h * V[i][n] + (-2 * u3 + 3 * u2) * K[i + 1][j] + (u3 - u2) * h * V[i + 1][n]);
    };
    const N = 120, pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
    const avg = (a, i, r) => { let s = 0, n = 0; for (let j = i - r; j <= i + r; j++) if (j >= 0 && j <= N) { s += a[j]; n++; } return s / n; };
    // Bank: the nose follows the path a little ahead of where he is (so the roll leads the curve), eased, at most 10°.
    const head = pts.map((_, i) => { const a = pts[Math.min(i + 2, N - 1)], b = pts[Math.min(i + 4, N)]; return (Math.atan2(b[1] - a[1], Math.max(b[0] - a[0], 1)) * 180) / Math.PI; });
    const tilt = head.map((_, i) => 9 * Math.tanh((avg(head, i, 10) * 0.45 + Math.sin((i / N) * Math.PI * 3) * 1.2) / 9));
    const frames = pts.map(([x, y, s], i) => {
        const u = i / N;
        // Haze: far away he is fainter; fades in at the start and out at the end.
        const opacity = Math.min(1, u / 0.05, (1 - u) / 0.14) * (0.45 + 0.55 * Math.min(1, (s - 0.28) / 0.5));
        return { offset: u, opacity: +Math.max(0, opacity).toFixed(3), transform: `translate(${(x - santaW / 2).toFixed(1)}px, ${(y - santaW / 6).toFixed(1)}px) rotate(${tilt[i].toFixed(2)}deg) scale(${s.toFixed(3)})` };
    });
    // Where a point of the 300x100 drawing is on screen at time u.
    const spot = (u, px, py) => {
        const [x, y, s] = at(u), r = (tilt[Math.round(u * N)] * Math.PI) / 180;
        const ox = ((px - 150) / 300) * santaW * s, oy = ((py - 50) / 100) * (santaW / 3) * s;
        return { x: x + ox * Math.cos(r) - oy * Math.sin(r), y: y + ox * Math.sin(r) + oy * Math.cos(r), scale: s };
    };
    const dropAt = K[2][0];
    // The sleigh sits at x≈60 of the drawing, its floor at y≈71: release from there.
    const drop = { ...spot(dropAt, 60, 71), vx: 1 };
    // Stardust shed from the back of the sleigh as he passes.
    const trail = Array.from({ length: 34 }, (_, i) => { const u = 0.06 + (0.84 * i) / 33; return { u, ...spot(u, 22 + (i % 3) * 6, 64 + (i % 4) * 3) }; });
    return { frames, duration: 7000, dropAt, drop, trail };
};

// One spark of stardust: glows in, then drifts and fades. Only transform and opacity animate, so it stays cheap.
const sparkle = (box, x, y, size, { delay = 0, dx = 0, dy = 24, dur = 2000 } = {}) => {
    const el = document.createElement('span');
    el.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px;border-radius:50%;opacity:0;background:radial-gradient(circle,#fff6d0 0 25%,rgba(255,196,100,.7) 50%,transparent 72%)`;
    box.appendChild(el);
    const to = (px, py, k) => `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${k})`;
    el.animate([
        { opacity: 0, transform: to(x, y, 0.3) },
        { opacity: 1, transform: to(x + dx * 0.1, y + dy * 0.1, 1), offset: 0.12 },
        { opacity: 0.7, transform: to(x + dx * 0.5, y + dy * 0.5, 0.7), offset: 0.5 },
        { opacity: 0, transform: to(x + dx, y + dy, 0.15) },
    ], { duration: dur, delay, easing: 'cubic-bezier(.25,.6,.35,1)', fill: 'backwards' }).finished.then(() => el.remove(), () => el.remove());
};
{
    const p = flightPlan(375, 812, 188), q = flightPlan(1440, 900, 380);
    console.assert([...p.trail, ...q.trail].every((t) => Number.isFinite(t.x) && Number.isFinite(t.y) && t.scale > 0), 'santa trail');
    const xs = (f) => f.frames.map((k) => +k.transform.match(/translate\(([^p]+)/)[1]);
    const ok = (f) => f.frames.length === 121 && xs(f).every((x, i, a) => !i || x > a[i - 1]) // always moving right && !f.frames.some((k) => k.transform.includes('NaN')) && f.drop.x > 0 && f.drop.y > 0
        && f.frames.every((k) => [...k.transform.matchAll(/scale\(([^,)]+)/g)].every((m) => +m[1] > 0)) // never mirrored
        && f.frames.every((k) => Math.abs(+k.transform.match(/rotate\(([^d]+)/)[1]) <= 10);
    console.assert(ok(p) && ok(q) && p.frames[0].opacity === 0 && q.drop.vx === 1, 'santa flight plan');
}

// Santa flies through the sky, drops the present as he passes over the middle and climbs away; it lands in a fixed spot until she opens it.
export default function SantaDelivery() {
    const santaRef = useRef(null);
    const giftRef = useRef(null);
    const dropFrom = useRef(null);
    const dustRef = useRef(null);
    const ringRef = useRef(null);
    const [phase, setPhase] = useState('flying'); // flying → dropping → landed
    const [santaGone, setSantaGone] = useState(false);
    const [opened] = useState(wasOpened);
    const [scrolled, setScrolled] = useState(false); // she's scrolled or waited: move the present out of the way
    const visible = isSantaFlying();
    // Full size (only when nearest, over the middle): half a phone's width, 380px on a laptop.
    const [santaW] = useState(() => Math.round(Math.min(380, Math.max(170, window.innerWidth * 0.5))));

    useEffect(() => {
        if (!visible) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setSantaGone(true);
            setPhase('landed');
            return;
        }
        const el = santaRef.current;
        const { frames, duration, dropAt, drop, trail } = flightPlan(window.innerWidth, window.innerHeight, santaW);
        dropFrom.current = drop;
        let anim, sway;
        // A short pause first, so he isn't halfway across before a phone has finished drawing the page.
        const start = setTimeout(() => {
            el.style.visibility = 'visible';
            anim = el.animate(frames, { duration, easing: 'linear', fill: 'both' }); // the speed profile is in the keyframes
            // The whole team rides the air a little, pivoting near the lead reindeer (the sleigh's own lag is in the drawing).
            sway = el.firstElementChild.animate([
                { transform: 'translateY(0) rotate(-.6deg)' },
                { transform: 'translateY(1.5px) rotate(.5deg)' },
            ], { duration: 1300, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
            anim.finished.then(() => setSantaGone(true), () => {});
            // Timed from when the animation really starts, so the present leaves the sleigh even if a phone was slow to begin.
            anim.ready.then(() => {
                dropTimer = setTimeout(() => setPhase('dropping'), duration * dropAt);
                // Stardust left behind in the sky: each spark appears as the sleigh passes, then drifts down and fades.
                trail.forEach((p, i) => {
                    const r = ((i * 37) % 11) / 11;
                    sparkle(dustRef.current, p.x, p.y, 7 + 12 * p.scale, { delay: duration * p.u, dx: -12 - 22 * r, dy: 16 + 28 * (1 - r), dur: 1700 + 1000 * r });
                });
            }, () => {});
        }, 800);
        let dropTimer;
        const dust = dustRef.current;
        return () => { clearTimeout(start); clearTimeout(dropTimer); anim?.cancel(); sway?.cancel(); dust?.replaceChildren(); };
    }, [visible, santaW]);

    // Drop the present from the sleigh: it keeps a little of his forward momentum, falls under gravity with a
    // tumble, grows as it comes towards us, then lands with a squash and a small bounce.
    useLayoutEffect(() => {
        if (phase !== 'dropping' || !giftRef.current || !dropFrom.current) return;
        const r = giftRef.current.getBoundingClientRect(), d = dropFrom.current;
        // A little burst of sparks where the present leaves the sleigh, and a soft glow ring as it lands.
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            sparkle(dustRef.current, d.x, d.y, 5 + 6 * d.scale, { dx: Math.cos(a) * 30, dy: Math.sin(a) * 30 + 16, dur: 1100 });
        }
        ringRef.current?.animate([
            { opacity: 0.8, transform: 'scale(.4)' },
            { opacity: 0, transform: 'scale(1.9)' },
        ], { duration: 900, delay: 1140, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' });
        const dx = d.x - (r.left + r.width / 2), dy = d.y - (r.top + r.height / 2);
        const s0 = Math.min(0.7, Math.max(0.25, (santaW * d.scale * 0.18) / r.width)), fall = 0.7;
        const frames = Array.from({ length: 15 }, (_, i) => {
            const u = i / 14, x = dx * (1 - u) ** 2 + Math.sin(u * Math.PI * 2) * 6 * (1 - u), y = dy * (1 - u * u);
            return { offset: u * fall, opacity: Math.min(1, u * 5), transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(-25 * d.vx * (1 - u) + 8 * u).toFixed(1)}deg) scale(${(s0 + (1 - s0) * u).toFixed(3)})` };
        });
        giftRef.current.animate([
            ...frames,
            { offset: 0.76, transform: 'translate(0, 4px) rotate(4deg) scale(1.12, .86)' },
            { offset: 0.87, transform: 'translate(0, -14px) rotate(-3deg) scale(.97, 1.04)', easing: 'ease-in' },
            { offset: 0.95, transform: 'translate(0, 1px) scale(1.03, .97)' },
            { transform: 'none', opacity: 1 },
        ], { duration: 1500, fill: 'backwards' });
    }, [phase, santaW]);

    useEffect(() => {
        if (phase === 'flying') return;
        const dock = () => setScrolled(true);
        const onScroll = () => { if (window.scrollY > 120) dock(); };
        const t = setTimeout(dock, 12000);
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => { clearTimeout(t); window.removeEventListener('scroll', onScroll); };
    }, [phase === 'flying']);

    if (!visible) return null;
    const showGift = phase !== 'flying';
    const docked = opened || scrolled;

    return (
        <>
            <Snow />
            <style>{`
                @keyframes gift-wiggle { 0%,84%,100% { transform: rotate(0) } 88% { transform: rotate(-8deg) } 92% { transform: rotate(7deg) } 96% { transform: rotate(-3deg) } }
                @keyframes open-me { 0%,100% { opacity: .55; transform: translateY(0) } 50% { opacity: 1; transform: translateY(-3px) } }
                @keyframes gift-fade { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
                .gift-wiggle { animation: gift-wiggle 3.6s ease-in-out infinite; }
                .open-me { animation: open-me 2.2s ease-in-out infinite; }
            `}</style>

            <div ref={dustRef} className="fixed inset-0 z-[34] pointer-events-none overflow-hidden" aria-hidden="true" />

            {!santaGone && (
                <div
                    ref={santaRef}
                    className="fixed left-0 top-0 z-[35] pointer-events-none"
                    style={{ visibility: 'hidden', willChange: 'transform' }}
                    aria-hidden="true"
                >
                    <div style={{ transformOrigin: '88% 40%' }}>
                        <SantaSleigh width={santaW} />
                    </div>
                </div>
            )}

            {showGift && (
                <div
                    className={`theme-dark fixed z-30 flex flex-col items-center transition-all duration-700 ease-in-out ${docked ? 'left-[calc(100%-1.25rem)] top-[calc(100%-1.25rem)] -translate-x-full -translate-y-full' : 'left-1/2 top-[62vh] -translate-x-1/2 -translate-y-1/2'}`}
                >
                    <button
                        ref={giftRef}
                        onClick={() => window.location.assign('/christmas' + window.location.search)}
                        aria-label="Open your Christmas present"
                        className="group relative rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70"
                    >
                        <div className="absolute inset-1 rounded-full bg-amber-300/30 blur-2xl group-hover:bg-amber-300/50 transition-colors" />
                        <span ref={ringRef} className="absolute inset-0 rounded-full border-2 border-amber-200/70 opacity-0 pointer-events-none" aria-hidden="true" />
                        <div className="relative transition-transform duration-300 group-hover:scale-110">
                            <div className="gift-wiggle"><GiftBox size={docked ? 64 : 112} /></div>
                        </div>
                    </button>
                    <span
                        className="mt-2 px-3 py-1 rounded-full bg-[#02040a]/60 backdrop-blur-md border border-amber-200/15 text-amber-100 font-serif italic tracking-wide text-sm whitespace-nowrap"
                        style={{ animation: 'gift-fade .8s ease 1.3s both' }}
                    >
                        <span className="open-me inline-block">{opened ? 'open again' : 'open me, open me…'}</span>
                    </span>
                </div>
            )}
        </>
    );
}
