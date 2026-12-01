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

const FlyingReindeer = ({ x, lead }) => (
    <g stroke="#6b4423" strokeWidth="2.5" strokeLinecap="round" fill="#8b5a2b">
        <ellipse cx={x} cy="52" rx="20" ry="8" stroke="none" />
        <path d={`M${x + 12} 48 L${x + 23} 35 L${x + 28} 38 L${x + 19} 53 Z`} stroke="none" />
        <ellipse cx={x + 30} cy="34" rx="7" ry="4.5" stroke="none" />
        <path d={`M${x + 25} 31 l-3 -10 M${x + 23.5} 26 l-5 -2 M${x + 29} 30 l2 -10 M${x + 30} 25 l5 -3`} fill="none" />
        <path d={`M${x + 12} 58 l9 7 M${x + 8} 59 l11 3 M${x - 13} 56 l-11 6 M${x - 9} 58 l-8 9`} fill="none" />
        <path d={`M${x - 19} 49 l-5 -4`} fill="none" />
        {lead && <circle cx={x + 37} cy="35" r="2.8" fill="#ef4444" stroke="none" className="glow-nose" />}
    </g>
);

// Faces right. The sleigh (where the gift drops from) sits at x≈80 of the 300-wide drawing.
export const SantaSleigh = ({ width = 300 }) => (
    <svg width={width} height={width / 3} viewBox="0 0 300 100" aria-hidden="true" style={{ overflow: 'visible' }}>
        <defs>
            <linearGradient id="sleighBody" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ef4444" />
                <stop offset="1" stopColor="#991b1b" />
            </linearGradient>
        </defs>
        <path d="M96 40 Q150 30 212 46" stroke="#fbbf24" strokeWidth="1.2" fill="none" />
        <path d="M212 46 L262 46" stroke="#fbbf24" strokeWidth="1.2" fill="none" />
        <FlyingReindeer x={210} />
        <FlyingReindeer x={262} lead />
        <circle cx="48" cy="34" r="14" fill="#a16207" />
        <path d="M40 22 Q48 16 56 22" stroke="#713f12" strokeWidth="2" fill="none" />
        <circle cx="76" cy="38" r="15" fill="#dc2626" />
        <circle cx="86" cy="24" r="7" fill="#f6c9a4" />
        <ellipse cx="88" cy="33" rx="7" ry="8" fill="#fff" />
        <path d="M78 20 Q85 4 99 12 L93 20 Z" fill="#dc2626" />
        <rect x="77" y="18" width="17" height="4" rx="2" fill="#fff" />
        <circle cx="99" cy="12" r="3" fill="#fff" />
        <path d="M26 46 L120 46 Q132 46 130 60 Q127 76 106 76 L46 76 Q26 76 26 58 Z" fill="url(#sleighBody)" />
        <path d="M26 50 L128 50" stroke="#fbbf24" strokeWidth="2" />
        <path d="M18 86 L126 86 Q142 86 140 72" stroke="#fbbf24" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M50 76 L50 86 M104 76 L104 86" stroke="#fbbf24" strokeWidth="2.5" />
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
const canFlyPaths = () => typeof CSS !== 'undefined' && CSS.supports?.('offset-path', "path('M0 0 L1 1')");

// Santa swoops in on a curve, hovers mid-screen to drop the present, then flies off the top-right.
// The present lands in a fixed spot (it stays put while scrolling) until she opens it.
export default function SantaDelivery() {
    const santaRef = useRef(null);
    const bobRef = useRef(null);
    const giftRef = useRef(null);
    const dropFrom = useRef(null);
    const [phase, setPhase] = useState('flying'); // flying → dropping → landed
    const [santaGone, setSantaGone] = useState(false);
    const [opened] = useState(wasOpened);
    const visible = isSantaFlying();
    const [santaW] = useState(() => Math.min(300, Math.round(window.innerWidth * 0.62)));

    useEffect(() => {
        if (!visible) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !canFlyPaths()) {
            setSantaGone(true);
            setPhase('landed');
            return;
        }
        const el = santaRef.current;
        const W = window.innerWidth, H = window.innerHeight;
        const cx = Math.round(W / 2), cy = Math.round(Math.min(H * 0.28, 260));
        // Horizontal tangent at the hover point so he arrives and leaves level.
        const pathIn = `path('M ${-santaW} ${Math.round(H * 0.08)} C ${Math.round(W * 0.1)} ${Math.round(H * 0.5)} ${Math.round(cx - W * 0.28)} ${cy} ${cx} ${cy}')`;
        const pathOut = `path('M ${cx} ${cy} C ${Math.round(cx + W * 0.25)} ${cy} ${Math.round(W * 0.82)} ${Math.round(-H * 0.02)} ${W + santaW + 240} -80')`;
        dropFrom.current = { x: cx - santaW * 0.23, y: cy + santaW * 0.08 };

        let alive = true;
        const anims = [];
        const run = (a) => { anims.push(a); return a.finished; };
        (async () => {
            try {
                el.style.offsetPath = pathIn;
                el.style.visibility = 'visible';
                await run(el.animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], { duration: 4200, easing: 'cubic-bezier(.25,.1,.3,1)', fill: 'forwards' }));
                if (!alive) return;
                setPhase('dropping');
                await run(bobRef.current.animate(
                    [{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)' }, { transform: 'translateY(2px)' }, { transform: 'translateY(-8px)' }, { transform: 'translateY(0)' }],
                    { duration: 2000, easing: 'ease-in-out' },
                ));
                if (!alive) return;
                el.style.offsetPath = pathOut;
                await run(el.animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], { duration: 3400, easing: 'cubic-bezier(.55,0,.75,.5)', fill: 'forwards' }));
                if (alive) setSantaGone(true);
            } catch { /* cancelled on unmount */ }
        })();
        return () => { alive = false; anims.forEach((a) => a.cancel()); };
    }, [visible, santaW]);

    // Drop the present from the sleigh to wherever it rests.
    useLayoutEffect(() => {
        if (phase !== 'dropping' || !giftRef.current || !dropFrom.current) return;
        const r = giftRef.current.getBoundingClientRect();
        const dx = dropFrom.current.x - (r.left + r.width / 2), dy = dropFrom.current.y - (r.top + r.height / 2);
        giftRef.current.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(.3) rotate(-30deg)`, opacity: 0 },
            { opacity: 1, offset: 0.08 },
            { transform: 'translate(0, 0) scale(1.06) rotate(8deg)', offset: 0.72 },
            { transform: 'translate(0, -18px) scale(1) rotate(-4deg)', offset: 0.86 },
            { transform: 'none', opacity: 1 },
        ], { duration: 1400, easing: 'cubic-bezier(.45,.05,.55,1)', fill: 'backwards' });
    }, [phase]);

    if (!visible) return null;
    const showGift = phase !== 'flying';

    return (
        <>
            <Snow />
            <style>{`
                @keyframes gift-wiggle { 0%,84%,100% { transform: rotate(0) } 88% { transform: rotate(-8deg) } 92% { transform: rotate(7deg) } 96% { transform: rotate(-3deg) } }
                @keyframes open-me { 0%,100% { opacity: .55; transform: translateY(0) } 50% { opacity: 1; transform: translateY(-3px) } }
                @keyframes gift-fade { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
                @keyframes glow-nose { 0%,100% { opacity: 1 } 50% { opacity: .4 } }
                @keyframes sparkle-trail { 0% { opacity: .9 } 100% { opacity: 0; transform: translateX(-40px) scale(.4) } }
                .glow-nose { animation: glow-nose 1s infinite; filter: drop-shadow(0 0 4px #ef4444); }
                .gift-wiggle { animation: gift-wiggle 3.6s ease-in-out infinite; }
                .open-me { animation: open-me 2.2s ease-in-out infinite; }
                .santa-trail { position:absolute; right:78%; top:62%; width:140px; height:2px; border-radius:2px;
                    background:linear-gradient(90deg,transparent,rgba(253,230,138,.9)); filter:blur(.5px); }
                .santa-trail i { position:absolute; width:3px; height:3px; border-radius:50%; background:#fde68a; box-shadow:0 0 6px #fde68a; animation: sparkle-trail 1.2s linear infinite; }
            `}</style>

            {!santaGone && (
                <div
                    ref={santaRef}
                    className="fixed left-0 top-0 z-[35] pointer-events-none"
                    style={{ visibility: 'hidden', offsetAnchor: 'center', offsetRotate: 'auto', willChange: 'transform, offset-distance' }}
                    aria-hidden="true"
                >
                    <div ref={bobRef} className="relative">
                        <div className="santa-trail">
                            {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ left: `${i * 26}px`, top: `${(i % 2) * 5 - 2}px`, animationDelay: `${i * 0.22}s` }} />)}
                        </div>
                        <SantaSleigh width={santaW} />
                    </div>
                </div>
            )}

            {showGift && (
                <div
                    className={`theme-dark fixed z-30 flex flex-col items-center ${opened ? 'bottom-5 right-5' : 'left-1/2 -translate-x-1/2 top-[62vh] -translate-y-1/2'}`}
                >
                    <button
                        ref={giftRef}
                        onClick={() => window.location.assign('/christmas' + window.location.search)}
                        aria-label="Open your Christmas present"
                        className="group relative rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70"
                    >
                        <div className="absolute inset-1 rounded-full bg-amber-300/30 blur-2xl group-hover:bg-amber-300/50 transition-colors" />
                        <div className="relative transition-transform duration-300 group-hover:scale-110">
                            <div className="gift-wiggle"><GiftBox size={opened ? 64 : 112} /></div>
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
