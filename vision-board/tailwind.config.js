import animate from 'tailwindcss-animate';
import plugin from 'tailwindcss/plugin';
import colors from 'tailwindcss/colors';

// `can-hover:` applies only on devices with a real mouse. Buttons that appear on hover there
// (can-hover:opacity-0 can-hover:group-hover:opacity-100) stay visible on phones and tablets.
const canHover = plugin(({ addVariant }) => {
    addVariant('can-hover', '@media (hover: hover) and (pointer: fine)');
});

// ---- Theme tokens -------------------------------------------------------------------------
// Components keep their existing classes (text-neutral-400, bg-indigo-500/10, text-white …).
// Those colours resolve through CSS variables: dark (default) keeps Tailwind's exact values,
// light swaps in a tuned cool-grey ramp and deeper accent tones so text stays ≥ 4.5:1.
// `html[data-theme="light"]` switches theme; `.theme-dark` pins a subtree to dark (e.g. the Christmas night scene).
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const ACCENTS = ['indigo', 'purple', 'cyan', 'amber', 'red'];
const rgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return `${n >> 16} ${(n >> 8) & 255} ${n & 255}`;
};
// neutral-950 is the page base and neutral-50/white the strongest text, so the light ramp runs the other way.
const LIGHT_NEUTRAL = {
    50: '#0b0d14', 100: '#12151f', 200: '#1c2030', 300: '#2c3142', 400: '#4b5163', 500: '#62677a',
    600: '#868b9d', 700: '#b4b8c6', 800: '#d6d9e3', 900: '#e9ebf2', 950: '#f6f7fb',
};
// Pale accent shades (used as text on dark glass) step to deep ones on light glass.
const LIGHT_ACCENT_STEP = { 50: 900, 100: 800, 200: 800, 300: 700, 400: 600, 500: 600, 600: 700, 700: 800, 800: 900, 900: 950, 950: 950 };

const tokenVars = (light) => {
    const vars = {};
    for (const s of SHADES) vars[`--c-neutral-${s}`] = rgb(light ? LIGHT_NEUTRAL[s] : colors.neutral[s]);
    for (const a of ACCENTS) for (const s of SHADES) vars[`--c-${a}-${s}`] = rgb(colors[a][light ? LIGHT_ACCENT_STEP[s] : s]);
    vars['--c-white'] = rgb(light ? '#0b0d14' : '#ffffff');
    vars['--c-black'] = rgb(light ? '#ffffff' : '#000000');
    vars['--c-accent'] = rgb(light ? '#4d7c0f' : '#ccff00'); // signature lime; lime-700 on light (5.3:1)
    vars['--c-space'] = rgb(light ? '#f4f5fa' : '#02040a');
    return vars;
};
const themeTokens = plugin(({ addBase }) => {
    addBase({
        ':root, .theme-dark': tokenVars(false),
        'html[data-theme="light"]': tokenVars(true),
        'html[data-theme="light"] .theme-dark': tokenVars(false),
    });
});
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
const scale = (family) => Object.fromEntries(SHADES.map((s) => [s, v(`${family}-${s}`)]));

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Geist', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                serif: ['"Instrument Serif"', 'ui-serif', 'Georgia', 'serif'],
            },
            colors: {
                neutral: scale('neutral'),
                ...Object.fromEntries(ACCENTS.map((a) => [a, scale(a)])),
                white: v('white'),
                black: v('black'),
                accent: v('accent'),
                space: v('space'),
            },
        },
    },
    plugins: [animate, canHover, themeTokens], // animate: the animate-in / fade-in / slide-in-from-* classes
}
