import React from 'react';

// Light-theme backdrop: a painted day sky (no photo to download) with a warm sun and slow clouds.
// The parent shows it only under html[data-theme="light"].

// A cloud is a few overlapping soft ellipses; the blur filter makes them read as vapour, not shapes.
const Cloud = ({ w, opacity }) => (
    <svg width={w} height={w * 0.42} viewBox="0 0 240 100" aria-hidden="true" style={{ opacity }}>
        <defs>
            <filter id="cloud-soft" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="6" /></filter>
            <linearGradient id="cloud-shade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e3eef9" />
            </linearGradient>
        </defs>
        <g filter="url(#cloud-soft)" fill="url(#cloud-shade)">
            <ellipse cx="70" cy="66" rx="58" ry="24" />
            <ellipse cx="112" cy="46" rx="44" ry="34" />
            <ellipse cx="160" cy="60" rx="52" ry="28" />
            <ellipse cx="196" cy="72" rx="34" ry="16" />
        </g>
    </svg>
);

const CLOUDS = [
    { top: '9%', w: 300, opacity: 0.9, duration: 150, delay: -40 },
    { top: '22%', w: 220, opacity: 0.75, duration: 190, delay: -120 },
    { top: '34%', w: 360, opacity: 0.6, duration: 230, delay: -10 },
    { top: '15%', w: 180, opacity: 0.7, duration: 170, delay: -95 },
];

export default function DayScene() {
    return (
        <div className="sky-day absolute inset-0" aria-hidden="true">
            {/* The sun: a bright core inside a wide warm bloom, upper right. */}
            <div className="absolute right-[6%] top-[5vh] w-[min(46vw,520px)] aspect-square -translate-y-1/4 translate-x-1/4 rounded-full sun-glow"
                style={{ background: 'radial-gradient(circle, rgba(255,247,222,0.95) 0 9%, rgba(255,226,160,0.55) 18%, rgba(255,214,150,0.18) 40%, rgba(255,214,150,0) 68%)' }} />
            {/* Warm haze where the sky meets the land. */}
            <div className="absolute inset-x-0 bottom-0 h-1/2" style={{ background: 'linear-gradient(180deg, rgba(253,240,220,0) 0%, rgba(253,236,210,0.55) 100%)' }} />
            {CLOUDS.map((c, i) => (
                <div key={i} className="cloud" style={{ top: c.top, animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s` }}>
                    <Cloud w={c.w} opacity={c.opacity} />
                </div>
            ))}
            {/* Daylight wash behind the headline keeps text crisp over the brightest part of the sky. */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_20%_22%,rgba(255,255,255,0.55),rgba(255,255,255,0)_70%)]" />
        </div>
    );
}
