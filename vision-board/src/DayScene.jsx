import React, { useMemo } from 'react';

// Light-theme backdrop: a real daytime photo of the Alps with leaves riding the wind.
// The parent shows it only under html[data-theme="light"].
// Photo: "Green valley, hills, and snow-capped mountains under a blue sky" by Georgi Kalaydzhiev
// on Unsplash (Unsplash License) — https://unsplash.com/photos/eVvu0PIDrJI

const LEAF_COLORS = ['#8a9a3b', '#b5892e', '#a65a2a', '#c2a14a', '#6b7f2e', '#9b4a24'];
const randomLeaf = () => ({
    top: (Math.random() * 65 + 8).toFixed(1),
    size: Math.round(10 + Math.random() * 9),
    color: LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)],
    duration: (11 + Math.random() * 10).toFixed(1),
    delay: (-Math.random() * 21).toFixed(1), // negative: already mid-flight on load
    dy: Math.round(Math.random() * 160 - 80),
    spin: (1.1 + Math.random() * 1.4).toFixed(1),
});

export default function DayScene() {
    const leaves = useMemo(() => Array.from({ length: 12 }, randomLeaf), []);
    return (
        <div className="day-scene absolute inset-0 bg-[#9cc6ea] bg-cover bg-[center_35%]" style={{ backgroundImage: 'url(/day-alps.jpg)' }}>
            <style>{`
                @keyframes leaf-fly {
                    0% { transform: translate(-6vw, 0) rotate(0deg); }
                    25% { transform: translate(24vw, calc(var(--dy) * -0.6)) rotate(130deg); }
                    50% { transform: translate(52vw, var(--dy)) rotate(280deg); }
                    75% { transform: translate(80vw, calc(var(--dy) * 0.3)) rotate(420deg); }
                    100% { transform: translate(108vw, calc(var(--dy) * 1.4)) rotate(560deg); }
                }
                .day-leaf { animation: leaf-fly linear infinite; }
                @keyframes leaf-tumble { from { transform: rotate3d(1, 0.4, 0, 0deg); } to { transform: rotate3d(1, 0.4, 0, 360deg); } }
                .day-leaf-tumble { animation: leaf-tumble linear infinite; filter: drop-shadow(0 2px 2px rgba(40,50,30,.25)); }
                @media (prefers-reduced-motion: reduce) { .day-leaf, .day-leaf-tumble { animation: none !important; } .day-leaf { display: none; } }
            `}</style>

            {/* Daylight haze: a top wash plus a glow behind the headline (wider on phones) keeps text readable over trees. */}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.62)_0%,rgba(255,255,255,0.35)_30%,rgba(255,255,255,0.08)_55%,rgba(255,255,255,0)_70%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_130%_56%_at_30%_32%,rgba(255,255,255,0.85),rgba(255,255,255,0.55)_45%,rgba(255,255,255,0)_78%)] md:bg-[radial-gradient(ellipse_60%_62%_at_22%_38%,rgba(255,255,255,0.85),rgba(255,255,255,0.55)_45%,rgba(255,255,255,0)_78%)]" />

            {leaves.map((l, i) => (
                <div key={i} className="day-leaf absolute left-0" style={{ top: `${l.top}%`, '--dy': `${l.dy}px`, animationDuration: `${l.duration}s`, animationDelay: `${l.delay}s` }}>
                    <svg className="day-leaf-tumble" width={l.size} height={l.size} viewBox="0 0 24 24" style={{ animationDuration: `${l.spin}s` }} aria-hidden="true">
                        <path d="M12 1.5 C6.5 5 4.5 11 6.5 18.5 L7.2 22 L8 18.8 C15.5 17.5 19.5 11 12 1.5 Z" fill={l.color} />
                        <path d="M7.5 21 Q10 12 11.8 3.5 M9.4 13 L13.6 10.5 M8.6 16.4 L12.6 14.6" stroke="rgba(0,0,0,0.2)" strokeWidth="0.8" fill="none" />
                    </svg>
                </div>
            ))}
        </div>
    );
}
