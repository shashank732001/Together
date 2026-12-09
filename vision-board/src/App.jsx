import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, Suspense, lazy } from 'react';
import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, deleteDoc, onSnapshot, collection, addDoc, updateDoc, writeBatch, runTransaction, query, where, terminate, clearIndexedDbPersistence } from 'firebase/firestore';
import DayScene from './DayScene';
import { auth, db, appId, START_DATE, ACTIVITY_STORAGE_KEY, INACTIVITY_LIMIT_MS, isSantaFlying, isPreview, isTreeSeason } from './shared';

// Only downloaded in December, when the tree shows.
const DecorateTree = lazy(() => import('./DecorateTree'));
// Only downloaded while Santa is flying.
const SantaDelivery = lazy(() => import('./SantaDelivery'));

const Icon = ({ name, size = 16, className = "", style = {} }) => {
    const icons = {
        sparkles: <><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" /></>,
        moon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />,
        sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" /></>,
        check: <path d="M20 6 9 17l-5-5" />,
        plus: <path d="M5 12h14 M12 5v14" />,
        x: <path d="M18 6 6 18 M6 6l12 12" />,
        lock: <><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
        trash: <><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></>,
        film: <><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" /><line x1="7" y1="2" x2="7" y2="22" /><line x1="17" y1="2" x2="17" y2="22" /><line x1="2" y1="12" x2="22" y2="12" /><line x1="2" y1="7" x2="7" y2="7" /><line x1="2" y1="17" x2="7" y2="17" /><line x1="17" y1="17" x2="22" y2="17" /><line x1="17" y1="7" x2="22" y2="7" /></>,
        undo: <><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></>,
        dining: <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />,
        cooking: <><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" /><line x1="6" y1="17" x2="18" y2="17" /></>,
        indoors: <><path d="M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3" /><path d="M2 11v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" /><path d="M4 18v2" /><path d="M20 18v2" /><path d="M12 4v9" /></>,
        outdoors: <><path d="M10 10v.2A3 3 0 0 1 8.9 16v0H5v0h0a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z" /><path d="M7 16v6" /><path d="M13 19v3" /><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L14 3l-3 4.3" /></>,
        events: <><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" /><path d="M13 5v2" /><path d="M13 17v2" /><path d="M13 11v2" /></>,
        travel: <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21.5 4c0 0-2-.5-3.5 1.5L14.5 9 6.2 7.2c-.8-.2-1.6.2-2 .9L3 9.6l5.5 3.5L5 16.5l-3.2-.8-1.3 1.3 4.5 2 2 4.5 1.3-1.3-.8-3.2 3.4-3.5 3.5 5.5 1.5-1.2c.7-.4 1.1-1.2.9-2Z" />,
        deep_dives: <><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></>,
        culture: <><path d="M12 3 2 7l10 4 10-4-10-4Z" /><path d="M6 11v5" /><path d="M10 11v5" /><path d="M14 11v5" /><path d="M18 11v5" /><path d="M4 16h16" /><path d="M4 21h16" /></>,
        star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
        starFilled: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor" stroke="none" />,
        search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
        chevronDown: <path d="m6 9 6 6 6-6" />,
        printer: <><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></>,
        download: <><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 21h16" /></>,
        upload: <><path d="M12 21V9" /><path d="m7 14 5-5 5 5" /><path d="M4 3h16" /></>,
        logOut: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
    };

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size} height={size} viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={`lucide ${className}`} style={style}
        >
            {icons[name] || icons.sparkles}
        </svg>
    );
};

// The passcode lives in the "passcode" field of the artifacts/{appId}/public/data/config/access
// document in the Firebase console — change it there any time, no redeploy needed.

const CATEGORIES = [
    { id: 'dining', label: 'DINING', sub: 'Tasting the world, one table at a time.', iconName: 'dining' },
    { id: 'cooking', label: 'COOKING', sub: 'Creating warmth in our shared kitchen.', iconName: 'cooking' },
    { id: 'indoors', label: 'INDOORS', sub: 'Our private orbit, safe and sound.', iconName: 'indoors' },
    { id: 'outdoors', label: 'OUTDOORS', sub: 'Chasing horizons beneath the open sky.', iconName: 'outdoors' },
    { id: 'events', label: 'EVENTS', sub: 'Making memories in the glow of the crowd.', iconName: 'events' },
    { id: 'travel', label: 'TRAVEL', sub: 'Discovering new worlds, side by side.', iconName: 'travel' },
    { id: 'deep_dives', label: 'DEEP DIVES', sub: 'Growing together, mind and soul.', iconName: 'deep_dives' },
    { id: 'culture', label: 'CULTURE', sub: 'Finding beauty in the universe around us.', iconName: 'culture' }
];

// Decorations carry the year they were hung (see DecorateTree); only this year's are loaded.
const TREE_YEAR = new Date().getFullYear();

const BOARD_COLLECTIONS = { ank: 'ankItems', amy: 'amyItems' };

// "Who did it": items remember who added them (addedBy) and notes who wrote them (commentBy).
// Which Google account is which name is picked once in the app and stored in Firestore
// (config/people), so no account IDs live in the code.
const PEOPLE = ['Ank', 'Amy'];
const isPerson = (name) => PEOPLE.includes(name);

// Makes a clickable non-button element keyboard reachable: Tab to it, Enter or Space activates.
const pressable = (onActivate) => ({
    role: 'button', tabIndex: 0, onClick: onActivate,
    onKeyDown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onActivate(); } },
});

// Carries who added an item onto its new copy when it moves between lists.
const keepAuthor = (item) => (isPerson(item?.addedBy) ? { addedBy: item.addedBy } : {});

const formatDay = (timestamp, withYear) =>
    new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(withYear && { year: 'numeric' }) }).toUpperCase();

// Completed memories used to store only "SEP 27", which gets ambiguous after a year. Their
// createdAt timestamp has the year, so prefer it. The year is shown when it isn't this year,
// or always with alwaysYear (printed cards).
// Archived memories keep their original createdAt and record when they were completed in
// completedAt; older ones have only createdAt, which was the completion time back then.
const doneAt = (item) => item.completedAt ?? item.createdAt;
const memoryDate = (item, { alwaysYear = false } = {}) => {
    const at = doneAt(item);
    if (!Number.isFinite(at)) return item.date || '';
    const isThisYear = new Date(at).getFullYear() === new Date().getFullYear();
    return formatDay(at, alwaysYear || !isThisYear);
};

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const ARCHIVE_SOURCES = ['ank', 'amy', 'shared'];
const cleanString = (value, maxLength) => (typeof value === 'string' ? value.trim().slice(0, maxLength) : '');

// Rebuilds one memory from a backup file using only the fields an export writes, with the
// right types, so a hand-edited or corrupted file can't break the page or write odd data.
// Returns null for entries that aren't usable memories.
const sanitizeImportedMemory = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const text = cleanString(raw.text, 5000);
    if (!text) return null;
    return {
        // Keep the original ID only if it looks like a Firestore auto-ID; anything else (e.g. with
        // "/" in it) could point the write at a different place in the database.
        id: typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(raw.id) ? raw.id : null,
        data: {
            text,
            category: cleanString(raw.category, 100) || 'MEMORY',
            date: cleanString(raw.date, 40),
            source: ARCHIVE_SOURCES.includes(raw.source) ? raw.source : '',
            categoryId: CATEGORIES.some(c => c.id === raw.categoryId) ? raw.categoryId : '',
            addedBy: isPerson(raw.addedBy) ? raw.addedBy : '',
            commentBy: isPerson(raw.commentBy) ? raw.commentBy : '',
            comment: cleanString(raw.comment, 50000),
            rating: Number.isInteger(raw.rating) && raw.rating >= 0 && raw.rating <= 5 ? raw.rating : 0,
            createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : null,
            completedAt: Number.isFinite(raw.completedAt) ? raw.completedAt : null,
        },
    };
};

// The glow follows the mouse through CSS variables set straight on the element, so moving
// the mouse never re-renders the card (and everything inside it, like the tree).
const SpotlightCard = ({ children, className = "", spotlightColor = "rgba(255,255,255,0.08)" }) => {
    const handleMouseMove = (e) => {
        const el = e.currentTarget, rect = el.getBoundingClientRect();
        el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
        el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    };

    return (
        <div
            onMouseMove={handleMouseMove}
            className={`glass group/spot relative overflow-hidden ${className}`}
        >
            <div
                className="pointer-events-none absolute -inset-px opacity-0 group-hover/spot:opacity-100 transition-opacity duration-500 ease-in-out"
                style={{ background: `radial-gradient(500px circle at var(--spot-x, 0px) var(--spot-y, 0px), ${spotlightColor}, transparent 40%)` }}
            />
            <div className="glass-hl pointer-events-none absolute inset-0 rounded-[inherit]" />
            {children}
        </div>
    );
};

const DotSeparator = () => (
    <div className="w-1.5 h-1.5 bg-neutral-700/80 rotate-45 mx-1 sm:mx-2 shadow-[0_0_8px_rgba(255,255,255,0.1)]" style={{ clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' }} />
);

const TimeTogether = ({ startDate }) => {
    const [time, setTime] = useState({ days: '0', hours: '00', minutes: '00', seconds: '00' });
    const [isStarted, setIsStarted] = useState(false);

    useEffect(() => {
        const calculateTime = () => {
            const start = new Date(startDate).getTime();
            const now = new Date().getTime();
            const diff = now - start;

            if (diff < 0) { setIsStarted(false); return; }

            setIsStarted(true);
            setTime({
                days: Math.floor(diff / (1000 * 60 * 60 * 24)).toString(),
                hours: Math.floor((diff / (1000 * 60 * 60)) % 24).toString().padStart(2, '0'),
                minutes: Math.floor((diff / 1000 / 60) % 60).toString().padStart(2, '0'),
                seconds: Math.floor((diff / 1000) % 60).toString().padStart(2, '0')
            });
        };

        calculateTime();
        const timer = setInterval(calculateTime, 1000);
        return () => clearInterval(timer);
    }, [startDate]);

    if (!isStarted) return null;

    return (
        <SpotlightCard spotlightColor="rgb(var(--c-accent)/0.15)" className="inline-flex items-center rounded-full border border-accent/10 bg-neutral-950/60 shadow-2xl backdrop-blur-xl mb-8 md:mb-10 w-fit max-w-full p-1">
            <div className="flex items-center gap-1 sm:gap-2 px-2.5 sm:px-4 py-2 bg-accent/10 rounded-full shrink-0">
                <Icon name="sparkles" size={14} className="text-accent shrink-0" />
                <span className="text-[9px] sm:text-[11px] font-bold tracking-[0.1em] sm:tracking-[0.2em] text-accent uppercase whitespace-nowrap">TOGETHER FOR</span>
            </div>
            <div className="flex items-center px-2.5 sm:px-5 text-neutral-300 font-serif tracking-tight tabular-nums">
                <span className="font-bold text-white text-base sm:text-lg">{time.days}</span><span className="text-neutral-500 text-xs sm:text-sm ml-1 sm:ml-1.5 font-sans">d</span>
                <DotSeparator />
                <span className="font-bold text-white text-base sm:text-lg">{time.hours}</span><span className="text-neutral-500 text-xs sm:text-sm ml-1 sm:ml-1.5 font-sans">h</span>
                <DotSeparator />
                <span className="font-bold text-white text-base sm:text-lg">{time.minutes}</span><span className="text-neutral-500 text-xs sm:text-sm ml-1 sm:ml-1.5 font-sans">m</span>
                <DotSeparator />
                <span className="font-bold text-accent text-base sm:text-lg drop-shadow-[0_0_6px_rgb(var(--c-accent)/0.3)]">{time.seconds}</span><span className="text-accent/50 text-xs sm:text-sm ml-1 sm:ml-1.5 font-sans">s</span>
            </div>
        </SpotlightCard>
    );
};

const Input = ({ className, ...props }) => (
    <input
        className={`flex h-11 w-full rounded-xl border border-neutral-800 bg-neutral-950/50 px-3.5 py-2 text-sm text-neutral-200 ring-offset-neutral-950 placeholder:text-neutral-500 hover:border-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:border-accent/40 transition-all duration-200 ease-out ${className}`}
        {...props}
    />
);

// Grows with its content instead of scrolling text sideways like a single-line input.
const AutoTextarea = ({ className = '', value, ...props }) => {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
    }, [value]);
    return (
        <textarea
            ref={ref}
            value={value}
            rows={1}
            className={`resize-none overflow-hidden ${className}`}
            {...props}
        />
    );
};

// Inline editor for titles and notes. Mount it when editing starts: it copies the current text
// then, so it always starts from the latest saved version (including your partner's changes).
// Clicking away saves (so does Enter on single-line fields), Escape cancels, and single-line
// fields never save a blank value — the old text is kept instead. Notes can be cleared.
// Notes (multiline) also get Save / Cancel buttons: on iPhones, tapping outside a text box often
// doesn't leave it, and there's no Escape key.
const InlineEditor = ({ initialValue, onSave, onDone, multiline = false, as: Field = multiline ? AutoTextarea : 'input', ...props }) => {
    const [value, setValue] = useState(initialValue);
    const cancelled = useRef(false);
    const finished = useRef(false);

    // Every way of finishing (Enter, Escape, clicking away, the buttons) ends up here; only the first counts.
    const finish = (save) => {
        if (finished.current) return;
        finished.current = true;
        const text = value.trim();
        if (save && (text || multiline) && text !== initialValue) onSave(text);
        onDone();
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') { cancelled.current = true; finish(false); }
        else if (e.key === 'Enter' && !multiline) { e.preventDefault(); finish(true); }
    };

    const field = <Field autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={handleKeyDown} onBlur={() => finish(!cancelled.current)} enterKeyHint={multiline ? undefined : 'done'} {...props} />;
    if (!multiline) return field;

    // preventDefault on mousedown keeps the text box focused, so tapping a button doesn't first
    // count as "clicking away". Cancel also sets its flag on pointerdown, in case the browser moves
    // focus anyway; a touch that turns into a scroll (pointercancel) clears it again.
    const keepFocus = (e) => e.preventDefault();
    return (
        <div>
            {field}
            <div className="flex justify-end gap-2 mt-2">
                <button type="button" onPointerDown={() => { cancelled.current = true; }} onPointerCancel={() => { cancelled.current = false; }} onMouseDown={keepFocus} onClick={() => finish(false)} className="h-8 px-3 rounded-lg text-xs text-neutral-400 hover:text-white hover:bg-white/5 transition-colors">
                    Cancel
                </button>
                <button type="button" onMouseDown={keepFocus} onClick={() => finish(true)} className="h-8 px-3.5 rounded-lg text-xs font-medium bg-white/10 text-white hover:bg-white/20 transition-colors">
                    Save
                </button>
            </div>
        </div>
    );
};

// Tap a star to rate; tap the same star again to clear it. Stars get bigger tap targets on phones.
// The hover preview only follows a real mouse — after a tap on a touch screen it would stay stuck.
const StarRating = ({ value = 0, onChange, size = 12, emptyClassName = 'text-neutral-700' }) => {
    const [hover, setHover] = useState(0);
    return (
        <div className="flex items-center -mx-1.5 sm:-mx-0.5" role="group" aria-label="Rating">
            {[1, 2, 3, 4, 5].map(star => {
                const isFilled = (hover || value || 0) >= star;
                return (
                    <button
                        key={star} type="button"
                        aria-label={value === star ? `Clear the ${star}-star rating` : `Rate ${star} star${star > 1 ? 's' : ''}`}
                        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(star); }}
                        onPointerLeave={() => setHover(0)}
                        onClick={() => { setHover(0); onChange(value === star ? 0 : star); }}
                        className={`p-1.5 sm:p-0.5 transition-transform can-hover:hover:scale-110 ${isFilled ? 'text-accent drop-shadow-[0_0_4px_rgb(var(--c-accent)/0.4)]' : emptyClassName}`}
                    >
                        <Icon name={isFilled ? 'starFilled' : 'star'} size={size} className="max-sm:w-[18px] max-sm:h-[18px]" />
                    </button>
                );
            })}
        </div>
    );
};

// Small name bubble, in the colour of that person's orbit.
const PERSON_TAG_STYLES = {
    Ank: 'text-indigo-300 border-indigo-400/30 bg-indigo-400/10',
    Amy: 'text-amber-300 border-amber-400/30 bg-amber-400/10',
};
const PersonTag = ({ name, verb = 'Added' }) => (isPerson(name) ? (
    <span title={`${verb} by ${name}`} className={`inline-flex items-center align-middle ml-1.5 px-1.5 rounded-full border text-[9px] leading-4 font-semibold font-sans not-italic tracking-wide whitespace-nowrap ${PERSON_TAG_STYLES[name]}`}>
        <span className="sr-only">{verb.toLowerCase()} by </span>{name}
    </span>
) : null);

const Button = ({ className, variant = "default", size = "default", ...props }) => {
    const baseStyle = "press btn inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium tracking-[0.01em] ring-offset-neutral-950 transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
    const variants = {
        default: "btn-primary text-neutral-950 hover:brightness-95",
        outline: "border border-neutral-800 bg-neutral-950/50 hover:bg-neutral-800/80 hover:border-neutral-700 hover:text-white backdrop-blur-sm",
        ghost: "hover:bg-neutral-800/50 hover:text-white",
        icon: "p-0 rounded-xl"
    };
    const sizes = { default: "h-11 px-5 py-2", sm: "h-9 px-3.5 text-xs", icon: "h-9 w-9" };
    return <button className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
};

const THEME_KEY = 'mb_theme';

// Light/dark switch. index.html applies the saved (or system) theme before first paint.
const ThemeToggle = ({ className = '' }) => {
    const [light, setLight] = useState(() => document.documentElement.dataset.theme === 'light');
    const toggle = () => {
        const next = !light;
        setLight(next);
        if (next) document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
        try { localStorage.setItem(THEME_KEY, next ? 'light' : 'dark'); } catch { /* ignore storage errors */ }
    };
    const label = light ? 'Switch to dark theme' : 'Switch to light theme';
    return (
        <Button variant="outline" size="icon" onClick={toggle} aria-label={label} title={label} className={`shrink-0 text-neutral-400 hover:text-white border-white/10 rounded-full ${className}`}>
            <Icon name={light ? 'moon' : 'sun'} size={14} />
        </Button>
    );
};

const PersonalBoard = ({ title, subtitle, iconName, items, onAdd, onComplete, onDelete, onEdit, themeColor, glowColor, inputPlaceholder, className = "" }) => {
    const [inputValue, setInputValue] = useState('');
    const [editingId, setEditingId] = useState(null);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (inputValue.trim()) { onAdd(inputValue.trim()); setInputValue(''); }
    };

    return (
        <SpotlightCard spotlightColor={glowColor} className={`glow-border flex flex-col h-full bg-neutral-950/80 border border-neutral-800/60 rounded-3xl p-5 sm:p-6 md:p-8 surface backdrop-blur-md group ${className}`}>
            <div className="relative z-10 flex flex-col h-full">
                <div className="mb-6 md:mb-8">
                    <div className="flex items-center gap-2 mb-3 opacity-80">
                        <div className="p-1.5 rounded-md bg-neutral-900 border border-neutral-800/50">
                            <Icon name={iconName} size={14} style={{ color: themeColor }} className="animate-pulse" />
                        </div>
                        <span className="text-[10px] tracking-[0.24em] font-semibold text-neutral-400 uppercase">{subtitle}</span>
                    </div>
                    <h2 className="text-3xl font-serif text-white tracking-[-0.02em]">{title}</h2>
                </div>

                <form onSubmit={handleSubmit} className="relative mb-6 group/form">
                    <Input
                        value={inputValue} onChange={(e) => setInputValue(e.target.value)} placeholder={inputPlaceholder} aria-label={`Add a memory to ${title}`}
                        className="pr-12 bg-neutral-900/50 border-neutral-800/80 group-hover/form:border-neutral-700 focus-visible:border-transparent"
                    />
                    <button
                        type="submit" aria-label="Add" disabled={!inputValue.trim()}
                        style={{ backgroundColor: inputValue.trim() ? themeColor : undefined }}
                        className="absolute right-1 top-1 bottom-1 w-8 rounded-md flex items-center justify-center text-neutral-950 disabled:bg-neutral-800 disabled:text-neutral-600 transition-all hover:scale-105 active:scale-95"
                    >
                        <Icon name="plus" size={16} />
                    </button>
                </form>

                <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar min-h-[96px] lg:min-h-[250px]">
                    {items.map(item => (
                        <div key={item.id} className="group/item flex items-start gap-3 p-3.5 bg-neutral-900/40 hover:bg-neutral-800/50 border border-transparent hover:border-neutral-700/50 rounded-xl transition-all duration-300 relative card-enter">
                            {/* 32px tap area around the 20px circle; negative margins keep the layout as it was. */}
                            <button
                                onClick={() => onComplete(item)}
                                aria-label="Mark as done"
                                className="press group/done -mx-1.5 -mb-1.5 -mt-1 flex-shrink-0 w-8 h-8 flex items-center justify-center"
                            >
                                <span className="w-5 h-5 rounded-full border border-neutral-600 group-hover/done:border-transparent flex items-center justify-center transition-all relative overflow-hidden bg-neutral-950">
                                    <span className="absolute inset-0 opacity-0 group-hover/item:opacity-100 transition-opacity" style={{ backgroundColor: themeColor }} />
                                    <Icon name="check" size={12} className="opacity-0 [@media(hover:none)]:opacity-40 group-hover/item:opacity-100 relative z-10 text-neutral-950" />
                                </span>
                            </button>

                            {editingId === item.id ? (
                                <InlineEditor type="text" maxLength={500} initialValue={item.text} onSave={(text) => onEdit(item.id, text)} onDone={() => setEditingId(null)} className="flex-1 bg-transparent border-b border-neutral-500 text-sm text-neutral-200 outline-none pb-0.5 focus:border-white transition-colors" />
                            ) : (
                                <span {...pressable(() => setEditingId(item.id))} className="text-sm text-neutral-300 leading-relaxed pt-0.5 flex-1 cursor-text hover:text-white transition-colors transform group-hover/item:translate-x-1 duration-300" title="Click to edit">
                                    {item.text}<PersonTag name={item.addedBy} />
                                </span>
                            )}

                            <button onClick={() => onDelete(item.id)} aria-label="Delete" className="can-hover:opacity-0 can-hover:group-hover/item:opacity-100 focus-visible:opacity-100 p-2 sm:p-1.5 -my-0.5 text-neutral-500 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-all">
                                <Icon name="trash" size={14} />
                            </button>
                        </div>
                    ))}
                    {items.length === 0 && (
                        <div className="flex flex-col items-center gap-2 text-xs text-neutral-500 text-center mt-2 py-6 lg:mt-12 lg:py-10 border border-dashed border-neutral-800/60 rounded-2xl">
                            <Icon name={iconName} size={18} style={{ color: themeColor }} className="empty-float opacity-70" />
                            Quiet orbit. No pending memories.
                        </div>
                    )}
                </div>
            </div>
        </SpotlightCard>
    );
};

const CategorySlot = ({ category, item, onAdd, onComplete, onEdit, onDelete }) => {
    const [isEditingNew, setIsEditingNew] = useState(false);
    const [newInputValue, setNewInputValue] = useState('');
    const [isEditingExisting, setIsEditingExisting] = useState(false);

    const handleAddNew = (e) => {
        e.preventDefault();
        if (newInputValue.trim()) { onAdd(category.id, newInputValue.trim()); setNewInputValue(''); setIsEditingNew(false); }
    };

    if (item) {
        return (
            <SpotlightCard spotlightColor="rgba(192, 132, 252, 0.15)" className="relative group bg-neutral-900/60 border border-purple-500/20 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between transition-all hover:border-purple-500/40 min-h-[96px] sm:min-h-[140px] card-enter">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                        <Icon name={category.iconName} size={14} className="text-purple-400" />
                        <span className="text-[10px] tracking-[0.18em] font-semibold text-neutral-300 uppercase">{category.label}</span>
                    </div>
                    <div className="w-1.5 h-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--c-accent)/0.5)] animate-pulse" />
                </div>

                {isEditingExisting ? (
                    <div className="mt-auto mb-2 relative z-20">
                        <InlineEditor as={Input} maxLength={500} initialValue={item.text} onSave={(text) => onEdit(category.id, text)} onDone={() => setIsEditingExisting(false)} className="h-8 text-xs bg-neutral-950 border-neutral-700/80 focus-visible:ring-purple-500 w-full" />
                    </div>
                ) : (
                    <>
                        <p {...pressable(() => setIsEditingExisting(true))} className="text-sm text-white font-medium leading-relaxed cursor-text relative z-10 hover:text-purple-200 transition-colors" title="Click to edit">
                            {item.text}<PersonTag name={item.addedBy} />
                        </p>
                        {/* Mouse: floats over the card on hover. Touch: its own row under the text, always visible. */}
                        <div className="flex justify-end gap-1.5 mt-3 z-20 can-hover:mt-0 can-hover:absolute can-hover:bottom-3 can-hover:right-3 can-hover:opacity-0 can-hover:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" aria-label={`Delete from ${category.label.toLowerCase()}`} className="h-8 w-8 sm:h-7 sm:w-7 text-neutral-400 hover:text-red-400 hover:bg-red-400/10 bg-neutral-900/80 backdrop-blur-md" onClick={() => onDelete(category.id)}>
                                <Icon name="trash" size={14} />
                            </Button>
                            <Button variant="outline" size="icon" aria-label="Mark as done" className="h-8 w-8 sm:h-7 sm:w-7 border-accent/30 text-accent hover:bg-accent hover:text-neutral-950 bg-neutral-900/80 backdrop-blur-md" onClick={() => onComplete(category.id, item)}>
                                <Icon name="check" size={14} />
                            </Button>
                        </div>
                    </>
                )}
            </SpotlightCard>
        );
    }

    return (
        <div {...(isEditingNew ? {} : { ...pressable(() => setIsEditingNew(true)), 'aria-label': `Add to ${category.label.toLowerCase()}` })} className={`bg-neutral-950/30 border border-dashed border-neutral-800 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between transition-all hover:border-neutral-600 hover:bg-neutral-900/50 min-h-[96px] sm:min-h-[140px] ${isEditingNew ? '' : 'cursor-pointer group'}`}>
            <div className="flex items-center gap-2 mb-2">
                <Icon name={category.iconName} size={14} className="text-neutral-500" />
                <span className="text-[10px] tracking-[0.18em] font-semibold text-neutral-400 uppercase">{category.label}</span>
            </div>

            {isEditingNew ? (
                <form onSubmit={handleAddNew} className="mt-auto relative z-20">
                    <Input autoFocus maxLength={500} value={newInputValue} onChange={(e) => setNewInputValue(e.target.value)} onBlur={() => !newInputValue && setIsEditingNew(false)} onKeyDown={(e) => { if (e.key === 'Escape') { setNewInputValue(''); setIsEditingNew(false); } }} placeholder="Draft a memory..." aria-label={`Draft a memory for ${category.label.toLowerCase()}`} className="h-8 text-xs bg-neutral-900/80 focus-visible:ring-neutral-600" />
                </form>
            ) : (
                <div className="mt-auto flex items-end justify-between gap-2 relative z-10">
                    <div>
                        <p className="text-[11px] text-neutral-500 sm:mb-2 group-hover:text-neutral-300 transition-colors">Add to orbit...</p>
                        {/* The tagline is dropped on phones, where slots sit two per row. */}
                        <p className="hidden sm:block text-[10px] text-neutral-400 font-serif italic leading-snug">{category.sub}</p>
                    </div>
                    <div className="w-6 h-6 shrink-0 rounded-full bg-neutral-900/80 group-hover:bg-neutral-800 flex items-center justify-center text-neutral-500 group-hover:text-purple-400 transition-colors">
                        <Icon name="plus" size={12} />
                    </div>
                </div>
            )}
        </div>
    );
};

const MovieItem = ({ movie, onToggle, onDelete, onEdit, onUpdate }) => {
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [isEditingComment, setIsEditingComment] = useState(false);
    const [toggleConfirm, setToggleConfirm] = useState(false);

    const handleToggleClick = () => {
        if (movie.watched && ((movie.rating && movie.rating > 0) || (movie.comment && movie.comment.trim() !== ''))) {
            if (toggleConfirm) {
                onToggle(movie);
            } else {
                setToggleConfirm(true);
                setTimeout(() => setToggleConfirm(false), 3000);
            }
        } else {
            onToggle(movie);
        }
    };

    return (
        <div className={`flex flex-col gap-1.5 p-3.5 rounded-xl border transition-all duration-300 group card-enter ${movie.watched ? 'bg-neutral-900/20 border-neutral-800/40' : 'lift bg-neutral-900/60 border-neutral-800 hover:border-indigo-500/30 hover:shadow-[0_8px_24px_-12px_rgba(99,102,241,0.25)]'}`}>
            <div className="flex items-center gap-3 relative">
                <button onClick={handleToggleClick} aria-label={movie.watched ? "Mark as not watched" : "Mark as watched"} className="press group/chk -m-1.5 flex-shrink-0 w-8 h-8 flex items-center justify-center">
                    <span className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${movie.watched ? (toggleConfirm ? 'bg-red-500 border-red-500 text-[#fff]' : 'bg-indigo-400 border-indigo-400 text-neutral-950 shadow-[0_2px_8px_-2px_rgba(129,140,248,0.4)]') : 'border-neutral-600 text-transparent [@media(hover:none)]:text-neutral-600 group-hover/chk:border-indigo-400 group-hover/chk:text-indigo-400/50'}`}>
                        <Icon name="check" size={12} className="currentColor" />
                    </span>
                </button>
                {toggleConfirm && movie.watched && (
                    <span className="absolute -top-6 left-0 text-[10px] font-bold text-red-400 bg-neutral-900 px-2 py-1 rounded shadow-lg border border-red-500/20 whitespace-nowrap z-20 animate-in fade-in slide-in-from-bottom-2">TAP AGAIN: CLEARS RATING & NOTE</span>
                )}

                {isEditingTitle ? (
                    <InlineEditor type="text" maxLength={500} initialValue={movie.title} onSave={(title) => onEdit(movie.id, title)} onDone={() => setIsEditingTitle(false)} className="flex-1 bg-transparent border-b border-indigo-400 text-sm text-white outline-none pb-0.5" />
                ) : (
                    <span {...pressable(() => setIsEditingTitle(true))} className={`text-sm leading-tight flex-1 cursor-text transition-all ${movie.watched ? 'text-neutral-600 line-through' : 'text-neutral-200 hover:text-white'}`} title="Click to edit">
                        {movie.title}<PersonTag name={movie.addedBy} />
                    </span>
                )}

                <Button variant="ghost" size="icon" aria-label="Delete movie" className="h-8 w-8 sm:h-7 sm:w-7 can-hover:opacity-0 can-hover:group-hover:opacity-100 focus-visible:opacity-100 text-neutral-500 hover:text-red-400 hover:bg-red-400/10" onClick={() => onDelete(movie.id)}>
                    <Icon name="trash" size={14} />
                </Button>
            </div>

            {movie.watched && (
                <div className="pl-8 pr-8 mt-1 mb-1 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex flex-col gap-2 bg-neutral-950/40 rounded-lg p-3 border border-neutral-800/50">
                        <StarRating value={movie.rating} onChange={(rating) => onUpdate(movie.id, { rating })} size={14} />
                        {isEditingComment ? (
                            <div className="mt-1">
                                <InlineEditor multiline maxLength={2000} initialValue={movie.comment || ''} onSave={(comment) => onUpdate(movie.id, { comment })} onDone={() => setIsEditingComment(false)} placeholder="What did you think?" className="w-full bg-transparent border-b border-indigo-400/50 text-xs text-indigo-300 outline-none pb-1 font-serif italic leading-relaxed" />
                            </div>
                        ) : (
                            <p {...pressable(() => setIsEditingComment(true))} className={`text-xs mt-0.5 py-1 cursor-text transition-colors font-serif italic whitespace-pre-wrap break-words ${movie.comment ? 'text-indigo-300 hover:text-indigo-200' : 'text-neutral-500 hover:text-neutral-300'}`}>
                                {movie.comment || "Add a review..."}{movie.comment && <PersonTag name={movie.commentBy} verb="Written" />}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const ArchivedItem = ({ item, onRestore, onUpdate, onPrint }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [restoreConfirm, setRestoreConfirm] = useState(false);

    const handleRestoreClick = () => {
        if ((item.rating && item.rating > 0) || (item.comment && item.comment.trim() !== '')) {
            if (restoreConfirm) {
                onRestore(item);
            } else {
                setRestoreConfirm(true);
                setTimeout(() => setRestoreConfirm(false), 3000);
            }
        } else {
            onRestore(item);
        }
    };

    return (
        <div className="glass lift flex flex-col gap-3 p-4 bg-neutral-900/30 hover:bg-neutral-900/60 border border-neutral-800/50 hover:border-neutral-700/60 rounded-2xl transition-all duration-300 group card-enter">
            <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                    <div className="mt-0.5 w-5 h-5 rounded-full bg-neutral-800/50 border border-neutral-700 flex items-center justify-center flex-shrink-0 ">
                        <Icon name="check" size={10} className="text-neutral-400" />
                    </div>
                    <span className="text-sm font-medium text-neutral-300 leading-snug group-hover:text-white transition-colors">{item.text}<PersonTag name={item.addedBy} /></span>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 sm:h-7 sm:w-7 can-hover:opacity-0 can-hover:group-hover:opacity-100 focus-visible:opacity-100 transition-all bg-neutral-950/50 text-neutral-500 hover:text-white hover:bg-white/10"
                        onClick={() => onPrint(item)}
                        title="Print this memory"
                        aria-label="Print this memory"
                    >
                        <Icon name="printer" size={12} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={`h-8 sm:h-7 can-hover:opacity-0 can-hover:group-hover:opacity-100 focus-visible:opacity-100 transition-all bg-neutral-950/50 flex items-center gap-1 px-2 ${restoreConfirm ? 'text-red-400 hover:bg-red-400/20' : 'text-neutral-500 hover:text-white hover:bg-white/10'}`}
                        onClick={handleRestoreClick}
                        title="Restore to board"
                        aria-label={restoreConfirm ? "Tap again to restore (clears rating and note)" : "Restore to board"}
                    >
                        <Icon name="undo" size={12} />
                        {restoreConfirm && <span className="text-[10px] font-bold uppercase tracking-wider">Tap again: clears rating & note</span>}
                    </Button>
                    <span className="text-[10px] font-sans tabular-nums font-medium text-neutral-500 bg-neutral-950/80 px-2.5 py-1 rounded-md border border-neutral-800/80 whitespace-nowrap tracking-tight">{memoryDate(item)}</span>
                </div>
            </div>

            <div className="pl-8">
                <div className="mb-1 sm:mb-2">
                    <StarRating value={item.rating} onChange={(rating) => onUpdate(item.id, { rating })} emptyClassName="text-neutral-700 can-hover:hover:text-neutral-500" />
                </div>
                {isEditing ? (
                    <InlineEditor multiline maxLength={2000} initialValue={item.comment || ''} onSave={(comment) => onUpdate(item.id, { comment })} onDone={() => setIsEditing(false)} placeholder="Write a memory..." className="w-full bg-transparent border-b border-neutral-500 text-sm text-neutral-200 outline-none pb-1 font-serif italic leading-relaxed focus:border-white" />
                ) : (
                    <p {...pressable(() => setIsEditing(true))} className={`text-sm py-1 cursor-text transition-colors font-serif italic whitespace-pre-wrap break-words ${item.comment ? 'text-neutral-400 hover:text-neutral-200' : 'text-neutral-500 hover:text-neutral-300'}`}>
                        {item.comment || "Add a memory or note..."}{item.comment && <PersonTag name={item.commentBy} verb="Written" />}
                    </p>
                )}
            </div>
        </div>
    );
};

// For the few places we build raw HTML strings (the print window): makes memory text show as
// text instead of being run as markup.
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Always mounted off-screen; content updates from `item` and gets captured to a PNG on demand.
// A light, print-friendly design on purpose — the dark UI card would waste ink on a B&W printer.
const PrintCard = ({ item, cardRef }) => (
    <div style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}>
        <div
            ref={cardRef}
            style={{
                width: '640px',
                padding: '56px 48px',
                background: '#faf7f0',
                color: '#1a1a1a',
                fontFamily: "'Outfit', sans-serif",
                border: '2px solid #1a1a1a',
                boxSizing: 'border-box',
                position: 'relative',
            }}
        >
            {item && (
                <>
                    <div style={{ position: 'absolute', inset: '14px', border: '1px solid #c9c2b3', pointerEvents: 'none' }} />
                    <div style={{ position: 'relative', textAlign: 'center' }}>
                        <div style={{ fontSize: '11px', letterSpacing: '3px', fontWeight: 700, color: '#6b6252' }}>
                            {(item.category || 'MEMORY').toUpperCase()}
                        </div>
                        <div style={{ fontSize: '22px', color: '#c9a227', margin: '18px 0' }}>
                            {'★'.repeat(item.rating || 0)}{'☆'.repeat(5 - (item.rating || 0))}
                        </div>
                        <div style={{ fontFamily: "'Playfair Display', serif", fontStyle: 'italic', fontSize: '26px', lineHeight: 1.5, margin: 0 }}>
                            “{item.text}”
                        </div>
                        {item.comment && (
                            <div style={{ fontFamily: "'Playfair Display', serif", fontStyle: 'italic', fontSize: '17px', lineHeight: 1.6, color: '#4a4438', borderTop: '1px solid #c9c2b3', paddingTop: '22px', marginTop: '28px', whiteSpace: 'pre-wrap' }}>
                                {item.comment}
                            </div>
                        )}
                        <div style={{ marginTop: '36px', fontSize: '10px', letterSpacing: '2px', color: '#8a8270' }}>
                            {memoryDate(item, { alwaysYear: true })} &nbsp;·&nbsp; ANK &amp; AMY
                        </div>
                    </div>
                </>
            )}
        </div>
    </div>
);

const METEOR_COUNT = 6;

// The bright head is the right end of the streak and it travels along its own length (rotate, then translateX +),
// so it always moves head-first, in any direction, like real meteors. Starts anywhere on screen.
const randomMeteor = () => ({
    top: (Math.random() * 90).toFixed(1),
    left: (Math.random() * 100).toFixed(1),
    angle: (Math.random() * 360).toFixed(1),
    length: Math.round(120 + Math.random() * 110),
    dist: Math.round(420 + Math.random() * 380),
    duration: (16 + Math.random() * 16).toFixed(1),
    delay: (Math.random() * 20).toFixed(1),
});
console.assert(Array.from({ length: 200 }, randomMeteor).every(m => m.angle >= 0 && m.angle <= 360 && m.top >= 0 && m.left <= 100), 'meteor ranges');

const CosmicBackground = () => {
    const meteors = useMemo(() => Array.from({ length: METEOR_COUNT }, randomMeteor), []);

    return (
        <div className="fixed inset-0 z-0 pointer-events-none bg-gradient-to-b from-[color:var(--sky-1)] via-[color:var(--sky-2)] to-[color:var(--sky-3)] overflow-hidden">
            {/* Deep space aurora drift */}
            <div className="absolute -inset-10 bg-aurora opacity-60" />

            {/* Base static stars to prevent empty sky */}
            <div className="bg-star-layer bg-layer-base opacity-40" />

            {/* 3 distinct star layers for depth and asynchronous twinkling */}
            <div className="bg-star-layer bg-layer-1" />
            <div className="bg-star-layer bg-layer-2" />
            <div className="bg-star-layer bg-layer-3" />

            {/* The Meteor Shower (Perseids) — random start point, angle and timing each load */}
            <div className="meteor-shower">
                {meteors.map((m, i) => (
                    <div
                        key={i}
                        className="meteor"
                        style={{
                            top: `${m.top}%`,
                            left: `${m.left}%`,
                            width: `${m.length}px`,
                            '--angle': `${m.angle}deg`,
                            '--dist': `${m.dist}px`,
                            animation: `meteor-fall ${m.duration}s infinite ${m.delay}s`,
                        }}
                    />
                ))}
            </div>

            <DayScene />
        </div>
    );
};

// Shared frame for the screens shown before the board: sign-in, no-access and passcode.
// icon="logo" (the default) shows the app icon; any other name shows that line icon.
const GateCard = ({ title, subtitle, icon = 'logo', children }) => (
    <div className="min-h-dvh w-full flex items-center justify-center relative z-10 px-6">
        <SpotlightCard spotlightColor="rgb(var(--c-accent)/0.1)" className="w-full max-w-sm bg-neutral-950/80 border border-neutral-800/80 rounded-3xl p-8 md:p-10 surface backdrop-blur-xl">
            <div className="relative z-10 flex flex-col items-center text-center">
                {icon === 'logo' ? (
                    <img src="/favicon.svg" alt="" width="64" height="64" className="w-16 h-16 rounded-2xl mb-6 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.6)]" />
                ) : (
                    <div className="p-3 rounded-2xl bg-neutral-900 border border-neutral-800/50 mb-6">
                        <Icon name={icon} size={22} className="text-accent" />
                    </div>
                )}
                <h1 className="text-2xl font-serif text-white tracking-[-0.02em] mb-2">{title}</h1>
                <p className="text-xs text-neutral-500 mb-8 leading-relaxed">{subtitle}</p>
                {children}
            </div>
        </SpotlightCard>
    </div>
);

const SIGN_IN_ERRORS = {
    'auth/popup-blocked': 'Please allow pop-ups for this site, then try again.',
    'auth/unauthorized-domain': "This web address isn't on Firebase's authorized domains list yet.",
    'auth/network-request-failed': 'No connection — check your internet and try again.',
};

const SignInScreen = () => {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const handleSignIn = async () => {
        setError('');
        setBusy(true);
        try {
            await signInWithPopup(auth, new GoogleAuthProvider());
        } catch (e) {
            // Closing the popup yourself isn't an error worth showing.
            if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
                setError(SIGN_IN_ERRORS[e.code] || 'Sign-in failed — please try again.');
            }
        } finally {
            setBusy(false);
        }
    };

    return (
        <GateCard title="A Private Universe" subtitle="Sign in to step inside.">
            <Button onClick={handleSignIn} disabled={busy} className="w-full">
                {busy ? 'Opening Google…' : 'Continue with Google'}
            </Button>
            {error && <p className="text-[11px] text-red-400 mt-4">{error}</p>}
        </GateCard>
    );
};

const AccessDenied = ({ email, onSignOut }) => (
    <GateCard icon="lock" title="Not on the guest list" subtitle={`${email || 'This account'} doesn't have access to this universe.`}>
        <Button variant="outline" onClick={onSignOut} className="w-full gap-2 text-neutral-300">
            <Icon name="logOut" size={14} /> Use a different account
        </Button>
    </GateCard>
);

// Shown once per account, right after the passcode: which of you is this?
const NamePicker = ({ people, uid, onPick }) => {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const takenByOther = (name) => Object.entries(people).some(([id, n]) => n === name && id !== uid);

    const pick = async (name) => {
        setBusy(true);
        setError('');
        try {
            if (!(await onPick(name))) setError(`${name} was just picked on the other account.`);
        } catch {
            setError("Couldn't save that — check your connection and try again.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <GateCard icon="sparkles" title="Which one are you?" subtitle="Pick once. Your name shows as a little bubble on what you add and the notes you write.">
            <div className="w-full grid grid-cols-2 gap-3">
                {PEOPLE.map(name => (
                    <Button key={name} variant="outline" disabled={busy || takenByOther(name)} onClick={() => pick(name)} className={`h-12 text-sm ${name === 'Ank' ? 'border-indigo-400/30 text-indigo-200 hover:bg-indigo-400/10' : 'border-amber-400/30 text-amber-200 hover:bg-amber-400/10'}`}>
                        {takenByOther(name) ? `${name} (taken)` : `I'm ${name}`}
                    </Button>
                ))}
            </div>
            {error && <p className="text-[11px] text-red-400 mt-4">{error}</p>}
        </GateCard>
    );
};

const LockScreen = ({ passcode, loadError, onUnlock }) => {
    const [code, setCode] = useState('');
    const [error, setError] = useState(false);
    const loading = passcode === null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (loading) return;
        if (code.trim().toLowerCase() === String(passcode).trim().toLowerCase()) {
            onUnlock();
        } else {
            setError(true);
            setCode('');
            setTimeout(() => setError(false), 2000);
        }
    };

    return (
        <GateCard title="A Private Universe" subtitle="Enter the code only we know.">
            <form onSubmit={handleSubmit} className="w-full">
                <Input
                    type="password"
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={loadError ? "Couldn't load" : loading ? "Loading…" : "Enter code"}
                    aria-label="Passcode"
                    disabled={loading}
                    className={`text-center tracking-[0.3em] bg-neutral-900/50 mb-4 ${error ? 'border-red-500/60' : 'border-neutral-800/80'}`}
                />
                <Button type="submit" disabled={!code.trim() || loading} className="w-full">
                    Enter
                </Button>
                {error && <p role="alert" className="text-[11px] text-red-400 mt-4">That's not it — try again.</p>}
                {loadError && <p role="alert" className="text-[11px] text-red-400 mt-4">Couldn't reach the database — check your connection and reload the page.</p>}
            </form>
        </GateCard>
    );
};

export default function MemoryBook() {
    const [unlocked, setUnlocked] = useState(() => {
        try {
            const last = Number(localStorage.getItem(ACTIVITY_STORAGE_KEY) || 0);
            return Date.now() - last < INACTIVITY_LIMIT_MS;
        } catch { return false; }
    });
    const [passcode, setPasscode] = useState(null);
    const [user, setUser] = useState(null);
    const [authReady, setAuthReady] = useState(false);
    const [accessDenied, setAccessDenied] = useState(false);
    const [ankItems, setAnkItems] = useState([]);
    const [amyItems, setAmyItems] = useState([]);
    const [sharedItems, setSharedItems] = useState({});
    const [movies, setMovies] = useState([]);
    const [archivedItems, setArchivedItems] = useState([]);
    const [ideaVault, setIdeaVault] = useState([]);
    const [treeDecorations, setTreeDecorations] = useState([]);
    const showTree = isTreeSeason() || isPreview();

    const [isVaultOpen, setIsVaultOpen] = useState(false);
    const vaultCloseRef = useRef(null);
    const [sharedMenuFor, setSharedMenuFor] = useState(null); // vault idea whose category list is open
    const [movieInput, setMovieInput] = useState('');

    const [archiveSearch, setArchiveSearch] = useState('');
    const [archiveRating, setArchiveRating] = useState(0);
    const [archiveMonth, setArchiveMonth] = useState('all');

    const [printItem, setPrintItem] = useState(null);
    const printCardRef = useRef(null);

    const [backupStatus, setBackupStatus] = useState('');
    const fileInputRef = useRef(null);

    const [passcodeError, setPasscodeError] = useState(false);
    const [people, setPeople] = useState(null); // { [uid]: 'Ank' | 'Amy' }, null until loaded
    const [toast, setToast] = useState(null);
    const toastTimer = useRef(null);
    const liveUndo = useRef(null); // the Undo currently on offer, so a second one can chain onto it

    const getColRef = (colName) => collection(db, 'artifacts', appId, 'public', 'data', colName);
    const docRef = (colName, id) => doc(db, 'artifacts', appId, 'public', 'data', colName, id);

    // `action` adds a button to the message, e.g. { label: 'Undo', onClick }.
    // A second Undo while the first is still up replaces it, so its button undoes both.
    const showToast = (text, tone = 'error', action = null) => {
        clearTimeout(toastTimer.current);
        const earlier = liveUndo.current;
        if (action && earlier) {
            const own = action.onClick;
            action = { ...action, onClick: () => { earlier(); own(); } };
            text += ' Undo brings back all recent ones.';
        }
        liveUndo.current = action ? action.onClick : null;
        setToast({ text, tone, action });
        toastTimer.current = setTimeout(() => { liveUndo.current = null; setToast(null); }, action ? 7000 : 5000);
    };
    useEffect(() => () => clearTimeout(toastTimer.current), []);

    // Runs a database write and says so if it fails, instead of failing silently. Also catches
    // errors Firestore throws straight away, before anything is sent (like an invalid value).
    const run = async (action) => {
        try { await action(); }
        catch (err) {
            console.error(err);
            showToast("Couldn't save that — check your connection and try again.");
        }
    };

    const handleLoadError = (err) => {
        console.error(err);
        showToast("Couldn't load everything — try reloading the page.");
    };

    // Deleting is instant, so offer an Undo for a few seconds — an easy slip on a phone.
    // `restore` puts it back; by default the same document is written again with its old data.
    const deleteWithUndo = (colName, item, restore = (id, data) => run(() => setDoc(docRef(colName, id), data))) => {
        if (!item) return;
        const { id, ...data } = item;
        const pending = deleteDoc(docRef(colName, id));
        showToast('Deleted.', 'notice', { label: 'Undo', onClick: () => restore(id, data) });
        return run(() => pending);
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (u) => {
            // Devices that used the old automatic anonymous sign-in still have that session saved.
            // Drop it so everyone goes through Google sign-in.
            if (u?.isAnonymous) { signOut(auth); return; }
            setUser(u);
            setAccessDenied(false);
            setAuthReady(true);
        });
        return () => unsubscribe();
    }, []);

    const markActive = () => {
        try { localStorage.setItem(ACTIVITY_STORAGE_KEY, String(Date.now())); } catch { /* ignore storage errors */ }
    };

    const handleUnlock = () => {
        markActive();
        setUnlocked(true);
    };

    const handleSignOut = async () => {
        try { localStorage.removeItem(ACTIVITY_STORAGE_KEY); } catch { /* ignore storage errors */ }
        setUnlocked(false);
        setPasscode(null);
        setPeople(null);
        await signOut(auth);
        // Wipe the offline copy of the data too, then reload so a fresh db instance is created.
        try {
            await terminate(db);
            await clearIndexedDbPersistence(db);
        } catch (err) { console.error('Could not clear the local cache:', err); }
        window.location.reload();
    };

    // Fetch the shared passcode from Firestore so it can be changed without a redeploy.
    useEffect(() => {
        if (!user) return;
        const configRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'access');
        const unsub = onSnapshot(configRef, (snap) => {
            setPasscodeError(false);
            if (snap.exists()) {
                setPasscode(snap.data().passcode ?? '');
            } else if (!snap.metadata.fromCache) {
                // Never invent a default passcode: a missing document shows the load error instead.
                console.error('config/access is missing');
                setPasscodeError(true);
            }
        }, (err) => {
            // The security rules only let our two accounts read anything, so this means
            // someone signed in with a Google account that isn't ours.
            if (err.code === 'permission-denied') setAccessDenied(true);
            else { console.error('Could not load passcode:', err); setPasscodeError(true); }
        });
        return () => unsub();
    }, [user]);

    // Which account is Ank and which is Amy (picked once per account in NamePicker).
    useEffect(() => {
        if (!user || accessDenied) return;
        return onSnapshot(docRef('config', 'people'), (snap) => setPeople(snap.exists() ? snap.data() : {}), (err) => {
            if (err.code !== 'permission-denied') { console.error('Could not load names:', err); setPeople({}); }
        });
    }, [user, accessDenied]);

    // While unlocked, track activity and auto re-lock after INACTIVITY_LIMIT_MS of idle time.
    // Activity is checked (and written) at most every 5 s; if the saved time is already past the
    // limit (e.g. the laptop slept, or the tab was hidden), lock instead of refreshing it.
    useEffect(() => {
        if (!unlocked) return;
        markActive();
        let lastCheck = Date.now();
        const check = () => {
            lastCheck = Date.now();
            let idle = false;
            try { idle = Date.now() - Number(localStorage.getItem(ACTIVITY_STORAGE_KEY) || 0) >= INACTIVITY_LIMIT_MS; } catch { /* ignore storage errors */ }
            if (idle) setUnlocked(false); else markActive();
        };
        const onActivity = () => { if (Date.now() - lastCheck >= 5000) check(); };
        const onVisible = () => { if (document.visibilityState === 'visible') check(); };
        const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
        events.forEach(ev => window.addEventListener(ev, onActivity, { passive: true }));
        document.addEventListener('visibilitychange', onVisible);
        const interval = setInterval(() => {
            // A storage error here must not stop the lock from firing, so treat it as expired.
            let idle = true;
            try { idle = Date.now() - Number(localStorage.getItem(ACTIVITY_STORAGE_KEY) || 0) >= INACTIVITY_LIMIT_MS; } catch { /* ignore storage errors */ }
            if (idle) setUnlocked(false);
        }, 15000);
        return () => {
            events.forEach(ev => window.removeEventListener(ev, onActivity));
            document.removeEventListener('visibilitychange', onVisible);
            clearInterval(interval);
        };
    }, [unlocked]);

    // Dream Vault drawer: Escape closes it, and the page behind doesn't scroll while it's open
    // (on phones, swiping inside the drawer would otherwise scroll the board underneath).
    useEffect(() => {
        if (!isVaultOpen) return;
        setSharedMenuFor(null);
        const onKeyDown = (e) => { if (e.key === 'Escape') setIsVaultOpen(false); };
        window.addEventListener('keydown', onKeyDown);
        const opener = document.activeElement;
        vaultCloseRef.current?.focus();
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
            opener?.focus?.();
        };
    }, [isVaultOpen]);

    useEffect(() => {
        if (!user || !unlocked || accessDenied) return;
        const unsubAnk = onSnapshot(getColRef('ankItems'), snap => setAnkItems(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))), handleLoadError);
        const unsubAmy = onSnapshot(getColRef('amyItems'), snap => setAmyItems(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))), handleLoadError);
        const unsubMovies = onSnapshot(getColRef('movies'), snap => {
            const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            items.sort((a, b) => a.watched === b.watched ? (b.createdAt || 0) - (a.createdAt || 0) : a.watched ? 1 : -1);
            setMovies(items);
        }, handleLoadError);
        const unsubShared = onSnapshot(getColRef('sharedItems'), snap => {
            const items = {}; snap.docs.forEach(doc => { items[doc.id] = { id: doc.id, ...doc.data() }; });
            setSharedItems(items);
        }, handleLoadError);
        const unsubArchive = onSnapshot(getColRef('archivedItems'), snap => setArchivedItems(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => (doneAt(b) || 0) - (doneAt(a) || 0))), handleLoadError);
        const unsubVault = onSnapshot(getColRef('ideaVault'), snap => setIdeaVault(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))), handleLoadError);
        const unsubTree = showTree
            ? onSnapshot(query(getColRef('treeDecorations'), where('year', '==', TREE_YEAR)), snap => setTreeDecorations(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))), handleLoadError)
            : () => {};
        return () => { unsubAnk(); unsubAmy(); unsubMovies(); unsubShared(); unsubArchive(); unsubVault(); unsubTree(); };
    }, [user, unlocked, accessDenied, showTree]);

    const myName = isPerson(people?.[user?.uid]) ? people[user.uid] : null;
    const byMe = () => (myName ? { addedBy: myName } : {});
    // Saving a note records who wrote it; clearing the note clears that too.
    const withNoteAuthor = (updates) => ('comment' in updates ? { ...updates, commentBy: updates.comment ? (myName || '') : '' } : updates);

    // Saves which of you this account is. A transaction, so you can't both grab the same name.
    // Resolves to false if the other account took it first.
    const claimName = (name) => runTransaction(db, async (tx) => {
        const peopleRef = docRef('config', 'people');
        const current = (await tx.get(peopleRef)).data() || {};
        if (Object.entries(current).some(([uid, n]) => n === name && uid !== user.uid)) return false;
        tx.set(peopleRef, { ...current, [user.uid]: name });
        return true;
    });

    // Takes several decorations off the tree in one batch, with one Undo that puts them all back.
    const removeDecorations = (items) => {
        if (!items.length) return;
        const batch = writeBatch(db);
        items.forEach(({ id }) => batch.delete(docRef('treeDecorations', id)));
        const pending = batch.commit();
        showToast(items.length === 1 ? 'Taken off the tree.' : `${items.length} decorations taken off.`, 'notice', {
            label: 'Undo',
            onClick: () => run(() => {
                const undo = writeBatch(db);
                items.forEach(({ id, ...data }) => undo.set(docRef('treeDecorations', id), data));
                return undo.commit();
            }),
        });
        return run(() => pending);
    };

    const handleAddPersonal = (board, text) =>
        run(() => addDoc(getColRef(BOARD_COLLECTIONS[board]), { text, ...byMe(), date: new Date().toISOString(), createdAt: Date.now() }));

    // Moving between lists is always one batch: removing from one place and adding to the other
    // happen together, so a dropped connection can't lose the item or leave it in both.
    const moveItem = (fromRef, toColName, data) => run(() => {
        const batch = writeBatch(db);
        batch.set(doc(getColRef(toColName)), data);
        batch.delete(fromRef);
        return batch.commit();
    });

    // Keeps the memory's original createdAt (so restoring brings back its true date) and stamps completedAt.
    const archiveItem = (fromRef, fields) => {
        const now = Date.now();
        return moveItem(fromRef, 'archivedItems', { ...fields, date: formatDay(now, true), createdAt: Number.isFinite(fields.createdAt) ? fields.createdAt : now, completedAt: now });
    };

    const handleCompletePersonal = (board, item) =>
        archiveItem(docRef(BOARD_COLLECTIONS[board], item.id), { text: item.text, createdAt: item.createdAt, ...keepAuthor(item), category: board === 'ank' ? "Ank's Orbit" : "Amy's Orbit", source: board });

    const handleCompleteShared = (categoryId, item) => {
        const category = CATEGORIES.find(c => c.id === categoryId);
        return archiveItem(docRef('sharedItems', categoryId), { text: item.text, createdAt: item.createdAt, ...keepAuthor(item), category: category ? category.label : 'SHARED', categoryId, source: 'shared' });
    };

    // Fills a shared slot inside a transaction, so if you both fill the same slot at the same
    // moment, nobody's entry gets overwritten. If the slot is taken by then, the text goes to the
    // Dream Vault instead — unless it came from the vault, where it just stays. `moveFrom` (the
    // vault idea or archived memory being moved) is removed in the same step. `author` is { addedBy }.
    const placeInSharedSlot = (categoryId, text, { moveFrom = null, fromVault = false, createdAt = Date.now(), author = {} } = {}) => run(async () => {
        const outcome = await runTransaction(db, async (tx) => {
            const slotRef = docRef('sharedItems', categoryId);
            const taken = (await tx.get(slotRef)).exists();
            if (taken && fromVault) return 'kept';
            if (taken) tx.set(doc(getColRef('ideaVault')), { text, ...author, createdAt: Date.now() });
            else tx.set(slotRef, { text, ...author, date: new Date().toISOString(), createdAt });
            if (moveFrom) tx.delete(moveFrom);
            return taken ? 'vault' : 'slot';
        });
        if (outcome === 'vault') showToast('That slot was already filled, so this went to the Dream Vault instead.', 'notice');
        if (outcome === 'kept') showToast('That slot was just filled — the idea is still in the Dream Vault.', 'notice');
    });

    const handleRestore = (item) => {
        const archivedRef = docRef('archivedItems', item.id);
        if (item.source === 'ank' || item.source === 'amy') {
            return moveItem(archivedRef, BOARD_COLLECTIONS[item.source], { text: item.text, ...keepAuthor(item), date: new Date().toISOString(), createdAt: item.createdAt || Date.now() });
        }
        // Newer memories remember their category's id; older ones only have its display name.
        const category = CATEGORIES.find(c => c.id === item.categoryId) || CATEGORIES.find(c => c.label === item.category);
        if (item.source === 'shared' && category) {
            return placeInSharedSlot(category.id, item.text, { moveFrom: archivedRef, createdAt: item.createdAt || Date.now(), author: keepAuthor(item) });
        }
        // Can't tell where it came from (e.g. an imported memory): keep it safe in the Dream Vault
        // rather than deleting it.
        showToast("Couldn't tell which board this came from, so it went to the Dream Vault.", 'notice');
        return moveItem(archivedRef, 'ideaVault', { text: item.text, ...keepAuthor(item), createdAt: Date.now() });
    };

    const handlePrint = async (item) => {
        const printWin = window.open('', '_blank', 'width=680,height=880');
        if (!printWin) { alert('Please allow pop-ups to print this memory.'); return; }
        printWin.document.write('<title>Preparing your memory card…</title><body style="font-family:sans-serif;padding:40px;color:#888">Preparing your memory card…</body>');

        setPrintItem(item);
        // Let the hidden card re-render with this item, paint, and load its fonts before capturing.
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        try { await document.fonts.ready; } catch { /* fonts API unavailable, proceed anyway */ }

        try {
            const { toPng } = await import('html-to-image'); // only needed when printing
            const dataUrl = await toPng(printCardRef.current, { pixelRatio: 3, backgroundColor: '#faf7f0' });
            printWin.document.open();
            printWin.document.write(`
                <html><head><title>${escapeHtml((item.text || 'Memory').slice(0, 60))}</title>
                <style>
                    @page { size: auto; margin: 10mm; }
                    html, body { margin: 0; padding: 0; height: 100%; background: #fff; }
                    body { display: flex; align-items: center; justify-content: center; }
                    img { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; }
                </style>
                </head><body>
                    <img src="${dataUrl}" onload="window.focus(); window.print();" />
                </body></html>
            `);
            printWin.document.close();
        } catch {
            printWin.document.body.innerHTML = '<p style="font-family:sans-serif;padding:40px;color:#c00">Could not generate the print image. Please try again.</p>';
        } finally {
            setPrintItem(null);
        }
    };

    const handleExportBackup = () => {
        const payload = {
            app: 'ank-and-amy-memory-book',
            kind: 'constellations-backup',
            version: 1,
            exportedAt: new Date().toISOString(),
            items: archivedItems.map(({ id, text, category, categoryId, date, source, comment, rating, createdAt, completedAt, addedBy, commentBy }) => ({
                id, text, category, categoryId: categoryId || '', date, source, comment: comment || '', rating: rating || 0, createdAt: createdAt || null, completedAt: completedAt || null,
                addedBy: addedBy || '', commentBy: commentBy || '',
            })),
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `constellations-backup-${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleImportFile = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !user) return;
        const unreadable = "Could not read that file — make sure it's a backup exported from this site.";
        let items;
        try {
            if (file.size > MAX_IMPORT_BYTES) throw new Error('File too large');
            const payload = JSON.parse(await file.text());
            items = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload) ? payload : null;
        } catch { items = null; }
        if (!items) {
            setBackupStatus(unreadable);
            setTimeout(() => setBackupStatus(''), 5000);
            return;
        }

        const existingIds = new Set(archivedItems.map(i => i.id));
        let imported = 0, skipped = 0, invalid = 0;
        try {
            for (const raw of items) {
                const memory = sanitizeImportedMemory(raw);
                if (!memory) { invalid++; continue; }
                if (memory.id && existingIds.has(memory.id)) { skipped++; continue; }
                if (memory.id) await setDoc(docRef('archivedItems', memory.id), memory.data);
                else await addDoc(getColRef('archivedItems'), memory.data);
                if (memory.id) existingIds.add(memory.id);
                imported++;
            }
            const notes = [skipped && `skipped ${skipped} already here`, invalid && `ignored ${invalid} unreadable`].filter(Boolean);
            setBackupStatus(imported === 0 && skipped === 0
                ? unreadable
                : `Restored ${imported} memor${imported === 1 ? 'y' : 'ies'}${notes.length ? `, ${notes.join(', ')}` : ''}.`);
        } catch {
            setBackupStatus(`Restored ${imported} before something went wrong — import the same file again to finish (ones already here are skipped).`);
        }
        setTimeout(() => setBackupStatus(''), 5000);
    };

    const getMonthYear = (timestamp) => timestamp ? new Date(timestamp).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Unknown Date';
    const availableMonths = [...new Set(archivedItems.map(item => getMonthYear(doneAt(item))))];
    const filteredArchive = archivedItems.filter(item => {
        const searchMatch = !archiveSearch || String(item.text || '').toLowerCase().includes(archiveSearch.toLowerCase()) || (typeof item.comment === 'string' && item.comment.toLowerCase().includes(archiveSearch.toLowerCase()));
        const ratingMatch = archiveRating === 0 || (archiveRating === -1 && !item.rating) || (archiveRating > 0 && item.rating === archiveRating);
        const monthMatch = archiveMonth === 'all' || getMonthYear(doneAt(item)) === archiveMonth;
        return searchMatch && ratingMatch && monthMatch;
    });
    const groupedArchive = filteredArchive.reduce((acc, item) => {
        const key = item.category || 'MEMORY'; // same fallback the cards use
        if (!acc[key]) acc[key] = [];
        acc[key].push(item);
        return acc;
    }, {});

    // Whichever screen stands between the visitor and the board, or null once they're through.
    // Christmas (Dec 24 – Jan 6, or ?preview) is a snowy night: dark only. Her saved choice is kept for after.
    const christmas = isSantaFlying();
    useLayoutEffect(() => { if (christmas) delete document.documentElement.dataset.theme; }, [christmas]);

    const gate = !authReady ? <div className="min-h-dvh" />
        : !user ? <SignInScreen />
        : accessDenied ? <AccessDenied email={user.email} onSignOut={handleSignOut} />
        : !unlocked ? <LockScreen passcode={passcode} loadError={passcodeError} onUnlock={handleUnlock} />
        : people === null ? <div className="min-h-dvh" />
        : !myName ? <NamePicker people={people} uid={user.uid} onPick={claimName} />
        : null;

    return (
        <div className="min-h-dvh w-full bg-neutral-950 text-neutral-200 text-left overflow-x-hidden relative selection:bg-purple-500/30 selection:text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
            <style>{`
        .font-serif { font-family: 'Playfair Display', serif !important; }
        .font-sans { font-family: 'Outfit', sans-serif !important; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgb(var(--c-neutral-800)); border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgb(var(--c-neutral-700)); }

        /* iOS Safari auto-zooms the whole page when a focused input's font-size is under 16px.
           Force 16px on mobile only so tapping any field doesn't leave the page zoomed in. */
        @media (max-width: 767px) {
          input, select, textarea { font-size: 16px !important; }
        }

        /* Aceternity Style Background Animations */

        /* Real atmospheric twinkling is erratic, not a smooth sine wave */
        @keyframes twinkle-1 {
          0%, 100% { opacity: 0.2; }
          22% { opacity: 0.7; }
          45% { opacity: 0.1; }
          68% { opacity: 0.8; }
          85% { opacity: 0.3; }
        }
        @keyframes twinkle-2 {
          0%, 100% { opacity: 0.1; }
          33% { opacity: 0.9; }
          66% { opacity: 0.2; }
        }
        @keyframes twinkle-3 {
          0%, 100% { opacity: 0.6; }
          40% { opacity: 0.1; }
          80% { opacity: 0.8; }
        }
        
        /* A meteor flashes in, streaks head-first while slowing a little, and burns out before it stops. */
        @keyframes meteor-fall {
          0% { opacity: 0; transform: rotate(var(--angle)) translateX(0) scaleX(0.3); }
          1.2% { opacity: 1; }
          4% { opacity: 0.9; transform: rotate(var(--angle)) translateX(calc(var(--dist) * 0.7)) scaleX(1); }
          6.5% { opacity: 0; transform: rotate(var(--angle)) translateX(var(--dist)) scaleX(0.6); }
          100% { opacity: 0; transform: rotate(var(--angle)) translateX(var(--dist)) scaleX(0.6); }
        }

        @keyframes drift {
          0% { transform: translateY(0px) translateX(0px) rotate(0deg); }
          50% { transform: translateY(-20px) translateX(10px) rotate(2deg); }
          100% { transform: translateY(0px) translateX(0px) rotate(0deg); }
        }
        @keyframes card-enter {
          from { opacity: 0; transform: translateY(10px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .card-enter {
          animation: card-enter 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
        }

        /* Micro-interactions: a little squish when pressed, a gentle lift on hover. */
        .press:active { transform: scale(0.94); }
        @media (hover: hover) and (pointer: fine) {
          .lift:hover { transform: translateY(-2px); }
        }

        /* Gradient hairline that lights up around the big cards on hover (opacity only). */
        .glow-border::before {
          content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none;
          border-radius: inherit; padding: 1px;
          background: linear-gradient(135deg, rgb(var(--c-purple-400) / 0.7), rgb(var(--c-cyan-400) / 0.3) 35%, transparent 55%, rgb(var(--c-amber-300) / 0.6));
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor; mask-composite: exclude;
          opacity: 0; transition: opacity 0.6s ease;
        }
        .glow-border:hover::before, .glow-border:focus-within::before { opacity: 1; }

        @keyframes hero-shimmer { to { background-position: 200% center; } }
        .hero-shimmer { background-size: 200% auto; animation: hero-shimmer 9s linear infinite; }

        @keyframes empty-float { 50% { transform: translateY(-4px); } }
        .empty-float { animation: empty-float 4s ease-in-out infinite; }

        /* December string of lights hanging under the nav. */
        .garland {
          position: absolute; left: 0; right: 0; top: 100%; height: 12px; pointer-events: none;
          display: flex; justify-content: space-around; overflow: hidden;
          border-top: 1px solid rgb(var(--c-neutral-700) / 0.5);
        }
        .garland span {
          width: 5px; height: 8px; margin-top: 1px; border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%;
          background: var(--bulb); box-shadow: 0 0 6px 1px var(--bulb);
          animation: bulb 2.4s ease-in-out infinite;
        }
        .garland span:nth-child(even) { margin-top: 3px; animation-delay: -1.2s; }
        .garland span:nth-child(4n+1) { --bulb: #fbbf24; }
        .garland span:nth-child(4n+2) { --bulb: #f87171; animation-duration: 3.1s; }
        .garland span:nth-child(4n+3) { --bulb: #34d399; }
        .garland span:nth-child(4n) { --bulb: #a78bfa; animation-duration: 2.8s; }
        @keyframes bulb { 50% { opacity: 0.45; } }
        @media (max-width: 640px) { .garland span:nth-child(3n) { display: none; } }

        /* Phones set to "Reduce motion": keep the sky still (also easier on the battery). */
        @media (prefers-reduced-motion: reduce) {
          .bg-aurora, .bg-star-layer, .card-enter, .animate-in, .animate-pulse, .hero-shimmer, .empty-float, .garland span { animation: none !important; }
          .press:active, .lift:hover { transform: none; }
          .meteor-shower { display: none; }
        }

        html:not([data-theme="light"]) .glass { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }

        .bg-aurora {
          background-image: 
            radial-gradient(ellipse 70% 60% at 80% 0%, rgba(139, 92, 246, 0.15) 0%, transparent 70%),
            radial-gradient(ellipse 70% 60% at 20% 100%, rgba(45, 212, 191, 0.1) 0%, transparent 70%),
            radial-gradient(ellipse 60% 60% at 50% 50%, rgba(251, 191, 36, 0.04) 0%, transparent 70%),
            radial-gradient(ellipse 120% 90% at 50% 40%, transparent 55%, rgba(0, 0, 0, 0.35) 100%);
          animation: drift 20s ease-in-out infinite;
        }

        .bg-star-layer {
          position: absolute;
          inset: 0;
          background-repeat: repeat;
        }

        .bg-layer-base {
          background-image: 
            radial-gradient(1px 1px at 25% 25%, rgba(255,255,255,0.4), transparent),
            radial-gradient(1px 1px at 75% 75%, rgba(255,255,255,0.4), transparent),
            radial-gradient(1.5px 1.5px at 50% 10%, rgba(255,255,255,0.3), transparent),
            radial-gradient(1.5px 1.5px at 10% 90%, rgba(255,255,255,0.3), transparent);
          background-size: 200px 200px;
        }

        .bg-layer-1 {
          background-image: 
            radial-gradient(1px 1px at 10% 10%, rgba(255,255,255,0.8), transparent),
            radial-gradient(1px 1px at 30% 40%, rgba(255,255,255,0.8), transparent),
            radial-gradient(1px 1px at 80% 70%, rgba(255,255,255,0.8), transparent);
          background-size: 150px 150px;
          animation: twinkle-1 23s infinite ease-in-out;
        }
        
        .bg-layer-2 {
          background-image: 
            radial-gradient(1.5px 1.5px at 20% 80%, rgba(255,255,255,0.9), transparent),
            radial-gradient(1.5px 1.5px at 70% 30%, rgba(255,255,255,0.9), transparent);
          background-size: 250px 250px;
          animation: twinkle-2 31s infinite ease-in-out;
        }
        
        .bg-layer-3 {
          background-image: 
            radial-gradient(2px 2px at 50% 50%, #fff, transparent),
            radial-gradient(2px 2px at 85% 15%, #fff, transparent);
          background-size: 400px 400px;
          animation: twinkle-3 37s infinite ease-in-out;
        }

        .meteor-shower {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }

        /* Tail fades from nothing to a warm-white head; scaling from the head end makes the tail stretch out behind it. */
        .meteor {
          position: absolute;
          height: 1.5px;
          border-radius: 1px;
          background: linear-gradient(90deg, rgba(186, 230, 253, 0) 0%, rgba(186, 230, 253, 0.25) 55%, rgba(255, 250, 235, 0.95) 100%);
          transform-origin: 100% 50%;
          opacity: 0;
          animation-timing-function: cubic-bezier(0.25, 0.6, 0.35, 1);
          will-change: transform, opacity;
        }
        .meteor::after {
          content: '';
          position: absolute;
          right: -1px;
          top: -1px;
          width: 3.5px;
          height: 3.5px;
          background: #fffaf0;
          border-radius: 50%;
          box-shadow: 0 0 6px 2px rgba(255, 244, 214, 0.55);
        }

        /* Light theme = daytime: the night layers step aside for the day scene. */
        .day-scene { display: none; }
        html[data-theme="light"] .day-scene { display: block; }
        html[data-theme="light"] .bg-aurora, html[data-theme="light"] .bg-star-layer, html[data-theme="light"] .meteor-shower { display: none; }
      `}</style>

            {/* Dynamic Cosmic Background */}
            <CosmicBackground />

            {/* Hidden template captured to an image when printing a memory */}
            <PrintCard item={printItem} cardRef={printCardRef} />

            {gate && !christmas && <ThemeToggle className="fixed top-4 right-4 z-50 bg-neutral-950/60 backdrop-blur-xl" />}
            {gate || (
            <>
            {/* Top Navigation */}
            <nav inert={isVaultOpen} className="border-b border-white/5 bg-space/50 backdrop-blur-2xl sticky top-0 z-40">
                {showTree && (
                    <div className="garland" aria-hidden="true">
                        {Array.from({ length: 36 }, (_, i) => <span key={i} />)}
                    </div>
                )}
                <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <img src="/favicon.svg" alt="" width="28" height="28" className="w-7 h-7 shrink-0 rounded-lg shadow-[0_2px_10px_-2px_rgb(0_0_0/0.4)]" />
                        <span className="text-[10px] sm:text-[11px] leading-snug font-bold tracking-[0.15em] sm:tracking-[0.2em] text-neutral-300">{"ANK & AMY'S MEMORY BOOK"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setIsVaultOpen(true)} aria-label="Open Dream Vault" className="gap-2 text-neutral-300 border-white/10 rounded-full px-3 min-[380px]:px-4 shrink-0">
                            <Icon name="sparkles" size={12} className="text-purple-400" />
                            {/* Narrow phones: icon + count only, so the title keeps its room. */}
                            <span className="max-[379px]:sr-only">Dream Vault</span>
                            {ideaVault.length > 0 && <span className="bg-white/10 text-white px-1.5 py-0.5 rounded text-[10px] leading-none ml-1">{ideaVault.length}</span>}
                        </Button>
                        {!christmas && <ThemeToggle />}
                        <Button variant="outline" size="icon" onClick={handleSignOut} className="shrink-0 text-neutral-400 border-white/10 rounded-full" title={`Sign out${user?.email ? ` (${user.email})` : ''}`} aria-label="Sign out">
                            <Icon name="logOut" size={14} />
                        </Button>
                    </div>
                </div>
            </nav>

            {christmas && <Suspense fallback={null}><SantaDelivery /></Suspense>}

            <main inert={isVaultOpen} className="max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-10 lg:py-16 relative z-10 space-y-14 lg:space-y-24">

                {/* Hero Section */}
                <section className="flex flex-col max-w-4xl card-enter">
                    <TimeTogether startDate={START_DATE} />
                    <h1 className="text-[2.6rem] sm:text-5xl md:text-7xl font-serif tracking-[-0.03em] text-white leading-[1.08] mb-6 md:mb-8">
                        Two people, <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-cyan-400 to-indigo-400 hero-shimmer">one unfolding universe.</span>
                    </h1>
                    <p className="text-base sm:text-lg md:text-xl text-neutral-400 font-serif italic leading-relaxed border-l-[3px] border-purple-500/30 pl-4 sm:pl-6 py-1">
                        The sun dreams of tomorrow. The moon remembers yesterday.<br />Together, we build today.
                    </p>
                </section>

                {showTree && (
                    <section className="card-enter">
                        <SpotlightCard className="p-6 sm:p-10" spotlightColor="rgba(253, 230, 138, 0.08)">
                            <Suspense fallback={<div className="min-h-[560px]" aria-hidden="true" />}>
                                <DecorateTree
                                    items={treeDecorations}
                                    myName={myName}
                                    Tag={PersonTag}
                                    onAdd={(data) => run(() => addDoc(getColRef('treeDecorations'), { ...data, ...byMe(), createdAt: Date.now() }))}
                                    onRemove={removeDecorations}
                                    onMove={(id, pos) => run(() => updateDoc(docRef('treeDecorations', id), pos))}
                                />
                            </Suspense>
                        </SpotlightCard>
                    </section>
                )}

                {/* 3-Column Board Layout */}
                <section className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr_1fr] gap-6 lg:gap-8 items-stretch">

                    <PersonalBoard
                        className="order-2 lg:order-1"
                        title="Ank's Orbit" subtitle="GUIDED BY HER LIGHT" iconName="moon"
                        themeColor="rgb(var(--c-indigo-300))" glowColor="rgba(165, 180, 252, 0.12)"
                        inputPlaceholder="What's our next memory?"
                        items={ankItems}
                        onAdd={(text) => handleAddPersonal('ank', text)}
                        onComplete={(item) => handleCompletePersonal('ank', item)}
                        onDelete={(itemId) => deleteWithUndo('ankItems', ankItems.find(i => i.id === itemId))}
                        onEdit={(itemId, text) => run(() => updateDoc(docRef('ankItems', itemId), { text }))}
                    />

                    <SpotlightCard spotlightColor="rgba(45, 212, 191, 0.1)" className="glow-border order-1 lg:order-2 bg-neutral-950/80 border border-neutral-800/80 rounded-3xl p-4 sm:p-8 lg:p-10 flex flex-col relative shadow-2xl backdrop-blur-xl">
                        <div className="relative z-10 flex flex-col h-full">
                            <div className="mb-5 sm:mb-8 mt-2 sm:mt-0 text-center">
                                <h2 className="text-3xl lg:text-4xl font-serif text-white tracking-[-0.02em]">Where our orbits meet.</h2>
                                <span className="text-[10px] tracking-[0.24em] font-semibold text-cyan-400/80 uppercase mt-3 block">THE CENTER OF GRAVITY</span>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 flex-1">
                                {CATEGORIES.map((category) => (
                                    <CategorySlot
                                        key={category.id} category={category} item={sharedItems[category.id]}
                                        onAdd={(id, text) => placeInSharedSlot(id, text, { author: byMe() })}
                                        onComplete={handleCompleteShared}
                                        onDelete={(id) => deleteWithUndo('sharedItems', sharedItems[id], (slotId, data) => placeInSharedSlot(slotId, data.text, { createdAt: data.createdAt, author: keepAuthor(data) }))}
                                        onEdit={(id, text) => run(() => updateDoc(docRef('sharedItems', id), { text }))}
                                    />
                                ))}
                            </div>
                        </div>
                    </SpotlightCard>

                    <PersonalBoard
                        className="order-3 lg:order-3"
                        title="Amy's Orbit" subtitle="ANCHORED BY HIS GRAVITY" iconName="sun"
                        themeColor="rgb(var(--c-amber-300))" glowColor="rgba(251, 191, 36, 0.1)"
                        inputPlaceholder="What's our next memory?"
                        items={amyItems}
                        onAdd={(text) => handleAddPersonal('amy', text)}
                        onComplete={(item) => handleCompletePersonal('amy', item)}
                        onDelete={(itemId) => deleteWithUndo('amyItems', amyItems.find(i => i.id === itemId))}
                        onEdit={(itemId, text) => run(() => updateDoc(docRef('amyItems', itemId), { text }))}
                    />
                </section>

                {/* Movies Vault */}
                <SpotlightCard spotlightColor="rgba(99, 102, 241, 0.1)" className="glow-border bg-neutral-950/60 border border-neutral-800/80 rounded-3xl p-5 sm:p-6 lg:p-10 backdrop-blur-md">
                    <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between mb-6 md:mb-10 gap-5 md:gap-6">
                        <div>
                            <div className="flex items-center gap-2 mb-3">
                                <div className="p-1.5 rounded-md bg-indigo-500/10 border border-indigo-500/20">
                                    <Icon name="film" size={14} className="text-indigo-400" />
                                </div>
                                <span className="text-[10px] tracking-[0.24em] font-semibold text-indigo-300 uppercase">SHARED WATCHLIST</span>
                            </div>
                            <h2 className="text-4xl font-serif text-white tracking-[-0.02em]">Movies Vault</h2>
                        </div>

                        <form onSubmit={(e) => { e.preventDefault(); if (movieInput.trim()) { run(() => addDoc(getColRef('movies'), { title: movieInput.trim(), ...byMe(), watched: false, createdAt: Date.now() })); setMovieInput(''); } }} className="flex gap-2 w-full md:w-auto relative group">
                            <Input value={movieInput} maxLength={500} onChange={(e) => setMovieInput(e.target.value)} placeholder="Add a movie..." aria-label="Add a movie" className="md:w-[300px] bg-neutral-900/80 border-neutral-800 focus-visible:ring-indigo-500" />
                            <button type="submit" aria-label="Add movie" disabled={!movieInput.trim()} className="h-10 px-4 rounded-lg flex items-center justify-center bg-indigo-500 text-[#fff] hover:bg-indigo-400 disabled:opacity-50 disabled:pointer-events-none transition-all shadow-[0_4px_14px_-4px_rgba(99,102,241,0.45)] active:scale-[0.98]">
                                <Icon name="plus" size={16} />
                            </button>
                        </form>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:max-h-[500px] md:overflow-y-auto custom-scrollbar md:pr-2 pb-4 md:pt-7 md:-mt-7">
                        {movies.map(movie => (
                            <MovieItem
                                key={movie.id} movie={movie}
                                onToggle={(m) => run(() => updateDoc(docRef('movies', m.id), m.watched ? { watched: false, rating: null, comment: '', commentBy: '' } : { watched: true }))}
                                onDelete={(id) => deleteWithUndo('movies', movies.find(m => m.id === id))}
                                onEdit={(id, title) => run(() => updateDoc(docRef('movies', id), { title }))}
                                onUpdate={(id, updates) => run(() => updateDoc(docRef('movies', id), withNoteAuthor(updates)))}
                            />
                        ))}
                        {movies.length === 0 && (
                            <div className="col-span-full flex flex-col items-center gap-3 text-sm text-neutral-500 italic text-center py-12 border border-dashed border-neutral-800/60 rounded-2xl">
                                <Icon name="film" size={22} className="text-indigo-400/70 empty-float" />
                                The cinematic universe is empty.
                            </div>
                        )}
                    </div>
                </SpotlightCard>

                {/* Hall of Fame */}
                <section className="bg-transparent relative">
                    <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 md:mb-8 gap-5 md:gap-6 md:pb-6">
                        <div>
                            <div className="flex items-center gap-2 mb-3">
                                <div className="p-1.5 rounded-md bg-amber-400/10 border border-amber-400/20">
                                    <Icon name="star" size={14} className="text-amber-300" />
                                </div>
                                <span className="text-[10px] tracking-[0.24em] font-semibold text-amber-300 uppercase">HALL OF FAME</span>
                            </div>
                            <h2 className="text-4xl lg:text-5xl font-serif text-white tracking-[-0.02em]">
                                Our Constellations.
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <input ref={fileInputRef} type="file" accept=".txt,.json,application/json,text/plain" onChange={handleImportFile} className="hidden" />
                            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="gap-2 text-neutral-300 border-white/10 rounded-full px-4">
                                <Icon name="upload" size={12} /> Import Backup
                            </Button>
                            <Button variant="outline" size="sm" onClick={handleExportBackup} className="gap-2 text-neutral-300 border-white/10 rounded-full px-4">
                                <Icon name="download" size={12} /> Export Backup
                            </Button>
                            <div className="px-5 py-2.5 rounded-full border border-white/10 bg-neutral-900/50 backdrop-blur-md flex items-center gap-2 shadow-xl">
                                <Icon name="star" size={14} className="text-accent" />
                                <span className="text-xs font-semibold tabular-nums tracking-[0.12em] text-neutral-200">{archivedItems.length} {archivedItems.length === 1 ? 'STAR' : 'STARS'}</span>
                            </div>
                        </div>
                    </div>

                    {backupStatus && (
                        <p className="text-xs text-neutral-400 -mt-4 mb-8">{backupStatus}</p>
                    )}

                    {archivedItems.length > 0 && (
                        <div className="glass flex flex-col md:flex-row gap-3 md:gap-4 mb-8 md:mb-12 p-4 md:p-5 bg-neutral-900/40 backdrop-blur-xl rounded-2xl border border-white/5 surface">
                            <div className="relative flex-1">
                                <Icon name="search" size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" />
                                <Input type="text" placeholder="Search memories..." aria-label="Search memories" value={archiveSearch} onChange={(e) => setArchiveSearch(e.target.value)} className="pl-11 bg-neutral-950/80 border-neutral-800/80 h-11" />
                            </div>
                            <div className="flex gap-4 w-full md:w-auto">
                                <div className="relative flex-1 md:w-[160px]">
                                    <select aria-label="Filter by rating" value={archiveRating} onChange={(e) => setArchiveRating(Number(e.target.value))} className="w-full h-11 px-4 bg-neutral-950/80 border border-neutral-800/80 rounded-lg text-sm text-neutral-200 appearance-none focus:outline-none focus:ring-1 focus:ring-neutral-700 transition-all cursor-pointer">
                                        <option value={0}>All Ratings</option><option value={5}>5 Stars</option><option value={4}>4 Stars</option><option value={3}>3 Stars</option><option value={2}>2 Stars</option><option value={1}>1 Star</option><option value={-1}>Unrated</option>
                                    </select>
                                    <Icon name="chevronDown" size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
                                </div>
                                <div className="relative flex-1 md:w-[180px]">
                                    <select aria-label="Filter by month" value={archiveMonth} onChange={(e) => setArchiveMonth(e.target.value)} className="w-full h-11 px-4 bg-neutral-950/80 border border-neutral-800/80 rounded-lg text-sm text-neutral-200 appearance-none focus:outline-none focus:ring-1 focus:ring-neutral-700 transition-all cursor-pointer">
                                        <option value="all">All Time</option>
                                        {availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
                                    </select>
                                    <Icon name="chevronDown" size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8 md:gap-y-10">
                        {Object.keys(groupedArchive).length === 0 ? (
                            <div className="glass col-span-full flex flex-col items-center gap-3 text-center py-20 text-neutral-500 border border-dashed border-neutral-800/60 rounded-3xl bg-neutral-900/20 backdrop-blur-sm">
                                <Icon name={archivedItems.length === 0 ? 'sparkles' : 'search'} size={22} className="text-accent/70 empty-float" />
                                {archivedItems.length === 0 ? "The sky is waiting for its first star." : "No memories found matching your search."}
                            </div>
                        ) : (
                            Object.entries(groupedArchive).map(([categoryName, items]) => (
                                <div key={categoryName} className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                                    <div className="flex items-center gap-4 mb-6">
                                        <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-neutral-700 to-transparent" />
                                        <h4 className="text-[10px] font-bold tracking-[0.2em] text-neutral-400 uppercase">{categoryName}</h4>
                                        <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-neutral-700 to-transparent" />
                                    </div>
                                    <div className="space-y-4">
                                        {items.map(item => (
                                            <ArchivedItem
                                                key={item.id} item={item}
                                                onRestore={handleRestore}
                                                onUpdate={(id, updates) => run(() => updateDoc(docRef('archivedItems', id), withNoteAuthor(updates)))}
                                                onPrint={handlePrint}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>
            </main>

            {/* Idea Vault Modal */}
            {isVaultOpen && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div className="absolute inset-0 bg-neutral-950/60 backdrop-blur-sm transition-opacity" onClick={() => setIsVaultOpen(false)} />
                    <div role="dialog" aria-modal="true" aria-labelledby="dream-vault-title" className="w-full max-w-md h-full bg-neutral-950/95 border-l border-white/10 relative flex flex-col shadow-2xl animate-in slide-in-from-right duration-300">
                        <div className="p-6 sm:p-8 border-b border-white/5 flex items-center justify-between bg-gradient-to-b from-purple-500/5 to-transparent">
                            <div>
                                <h3 id="dream-vault-title" className="text-2xl font-serif text-white tracking-[-0.02em] mb-1">Dream Vault</h3>
                                <p className="text-xs tracking-wide text-purple-300/70 uppercase font-bold">Future Memories & Ideas</p>
                            </div>
                            <Button ref={vaultCloseRef} variant="ghost" size="icon" onClick={() => setIsVaultOpen(false)} aria-label="Close Dream Vault" className="h-10 w-10 text-neutral-400 rounded-full hover:bg-white/10"><Icon name="x" size={20} /></Button>
                        </div>

                        <div className="p-6 sm:p-8 flex-1 overflow-y-auto overscroll-contain custom-scrollbar">
                            <form onSubmit={(e) => { e.preventDefault(); const val = e.target.elements.idea.value.trim(); if (val) { run(() => addDoc(getColRef('ideaVault'), { text: val, ...byMe(), createdAt: Date.now() })); e.target.reset(); } }} className="mb-8 flex gap-3">
                                <Input name="idea" maxLength={500} placeholder="Drop a new idea..." aria-label="New idea" className="bg-neutral-900/50 border-neutral-800" />
                                <button type="submit" aria-label="Add idea" className="h-10 px-4 shrink-0 rounded-lg flex items-center justify-center bg-purple-500 text-[#fff] hover:bg-purple-400 transition-all shadow-[0_4px_14px_-4px_rgba(168,85,247,0.45)] active:scale-[0.98]">
                                    <Icon name="plus" size={16} />
                                </button>
                            </form>

                            <div className="space-y-4">
                                {ideaVault.map(item => (
                                    <SpotlightCard key={item.id} spotlightColor="rgba(255,255,255,0.05)" className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 group card-enter">
                                        <p className="text-sm text-neutral-200 mb-5 leading-relaxed">{item.text}<PersonTag name={item.addedBy} /></p>
                                        <div className="flex flex-wrap gap-2">
                                            <Button variant="outline" size="sm" onClick={() => moveItem(docRef('ideaVault', item.id), 'ankItems', { text: item.text, ...keepAuthor(item), date: new Date().toISOString(), createdAt: Date.now() })} className="h-8 text-xs bg-neutral-950/50 gap-2 border-indigo-500/20 hover:border-indigo-500/50 hover:text-indigo-300 rounded-lg"><Icon name="moon" size={12} /> Ank</Button>
                                            <Button variant="outline" size="sm" onClick={() => moveItem(docRef('ideaVault', item.id), 'amyItems', { text: item.text, ...keepAuthor(item), date: new Date().toISOString(), createdAt: Date.now() })} className="h-8 text-xs bg-neutral-950/50 gap-2 border-amber-500/20 hover:border-amber-500/50 hover:text-amber-300 rounded-lg"><Icon name="sun" size={12} /> Amy</Button>
                                            <Button variant="outline" size="sm" onClick={() => setSharedMenuFor(sharedMenuFor === item.id ? null : item.id)} aria-expanded={sharedMenuFor === item.id} className="h-8 text-xs border-cyan-400/30 text-cyan-400 bg-cyan-400/5 gap-2 rounded-lg hover:bg-cyan-400/10">
                                                <Icon name="sparkles" size={12} /> Shared
                                                <Icon name="chevronDown" size={12} className={`transition-transform ${sharedMenuFor === item.id ? 'rotate-180' : ''}`} />
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => deleteWithUndo('ideaVault', item)} aria-label="Delete idea" className="h-8 w-8 ml-auto text-neutral-500 hover:text-red-400 hover:bg-red-400/10">
                                                <Icon name="trash" size={14} />
                                            </Button>
                                        </div>
                                        {/* Opens on tap (hover menus don't work on phones) and expands inside the card. */}
                                        {sharedMenuFor === item.id && (
                                            <div className="grid grid-cols-2 gap-1.5 mt-3 animate-in fade-in slide-in-from-top-1 duration-200">
                                                {CATEGORIES.map(cat => {
                                                    const isFull = !!sharedItems[cat.id];
                                                    return (
                                                        <button key={cat.id} disabled={isFull} onClick={() => { setSharedMenuFor(null); placeInSharedSlot(cat.id, item.text, { moveFrom: docRef('ideaVault', item.id), fromVault: true, author: keepAuthor(item) }); }} className="text-left px-3 py-2.5 text-[11px] tracking-wide text-neutral-300 bg-neutral-950/50 border border-neutral-800 hover:border-cyan-400/40 hover:text-white rounded-lg disabled:opacity-30 flex justify-between items-center gap-2 transition-colors">
                                                            {cat.label} {isFull && <Icon name="lock" size={12} className="shrink-0" />}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </SpotlightCard>
                                ))}
                                {ideaVault.length === 0 && <div className="text-center text-neutral-400 text-xs py-12 border border-dashed border-neutral-800/50 rounded-2xl bg-neutral-900/20">The vault is empty.</div>}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Save errors and notices, e.g. "that slot was just filled" */}
            {toast && (
                <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] w-max max-w-[calc(100%-2rem)] flex items-center gap-3 px-4 py-2.5 rounded-2xl border text-xs leading-relaxed text-center shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 ${toast.tone === 'error' ? 'bg-red-950/80 border-red-500/30 text-red-200' : 'bg-neutral-900/90 border-white/10 text-neutral-200'}`}>
                    <span>{toast.text}</span>
                    {toast.action && (
                        <button type="button" onClick={() => { const { onClick } = toast.action; clearTimeout(toastTimer.current); liveUndo.current = null; setToast(null); onClick(); }} className="h-8 px-3 -my-1 -mr-1.5 rounded-lg text-xs font-semibold text-accent hover:bg-white/10 transition-colors">
                            {toast.action.label}
                        </button>
                    )}
                </div>
            )}
            </>
            )}
            {/* Always mounted so screen readers reliably announce each toast message. */}
            <div role="status" aria-live="polite" className="sr-only">{toast?.text}</div>
        </div>
    );
}