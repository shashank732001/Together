import { FacetStar } from './treeArt';

// Catalog of things you can hang on the home tree, and how each one is drawn (SVG, viewBox 400x560).
// Deep, glassy tones read as real ornaments; bright pastels read as plastic.
export const BAUBLE_COLORS = ['#b3122e', '#c8901c', '#1f4fa8', '#6b2fa0', '#0f7a66', '#d9708f', '#d7dde6'];
export const NOTE_COLORS = ['#fef08a', '#fbcfe8', '#bfdbfe'];
const HEART_COLORS = ['#e11d48', '#fb7185', '#f9a8d4', '#fcd34d', '#c084fc'];
const GIFT_COLORS = ['#e11d48', '#2563eb', '#059669', '#7c3aed', '#f59e0b'];
// `colors` = the kind takes a user-picked colour (stored as d.color); kinds without it ignore d.color.
export const KINDS = [
    { kind: 'bauble', label: 'Glass bauble', colors: BAUBLE_COLORS },
    { kind: 'glitter', label: 'Glitter bauble', colors: BAUBLE_COLORS },
    { kind: 'stripe', label: 'Striped bauble', colors: BAUBLE_COLORS },
    { kind: 'star', label: 'Gold star' },
    { kind: 'bell', label: 'Brass bell' },
    { kind: 'candy', label: 'Candy cane' },
    { kind: 'bow', label: 'Velvet bow' },
    { kind: 'heart', label: 'Heart', colors: HEART_COLORS },
    { kind: 'snowflake', label: 'Snowflake' },
    { kind: 'gingerbread', label: 'Gingerbread' },
    { kind: 'gift', label: 'Mini present', colors: GIFT_COLORS },
    { kind: 'mistletoe', label: 'Mistletoe' },
    { kind: 'snowman', label: 'Snowman' },
];
// Notes are hung from their own box, not the picker, but still need a label.
export const LABELS = { ...Object.fromEntries(KINDS.map((k) => [k.kind, k.label])), note: 'Love note' };

const hanger = (x, y, top) => <line x1={x} y1={y - 15} x2={x} y2={top} stroke="#e8c065" strokeOpacity=".55" strokeWidth=".6" />;
// Glass ornament: gold cap and loop, the colour, a glass highlight, warm light bouncing in from the tree, a soft shadow.
const ball = (x, y, color, overlay) => (<>
    {hanger(x, y, y - 10.5)}
    <ellipse cx={x + 1.5} cy={y + 2.5} rx="9" ry="9" fill="#000" opacity=".25" />
    <circle cx={x} cy={y} r="9" fill={color} />
    {overlay}
    <circle cx={x} cy={y} r="9" fill="url(#bounce)" />
    <circle cx={x} cy={y} r="9" fill="url(#shine)" />
    <ellipse cx={x - 3.2} cy={y - 3.6} rx="2.2" ry="1.3" fill="#fff" opacity=".85" transform={`rotate(-35 ${x - 3.2} ${y - 3.6})`} />
    <rect x={x - 2.6} y={y - 11.6} width="5.2" height="3.4" rx=".8" fill="url(#gold)" />
    <circle cx={x} cy={y - 12.6} r="1.3" fill="none" stroke="#c9a14a" strokeWidth=".6" />
</>);

export const Shape = ({ d }) => {
    const { x, y, color } = d;
    switch (d.kind) {
        case 'candy': {
            const hook = `M${x + 3} ${y + 11} V${y - 3} a5 5 0 0 0 -10 0`;
            return (<>
                <path d={hook} stroke="#fff" strokeWidth="3.6" fill="none" strokeLinecap="round" />
                <path d={hook} stroke="#c81e2b" strokeWidth="3.6" strokeDasharray="2.6 2.6" fill="none" />
                <path d={hook} stroke="#fff" strokeOpacity=".55" strokeWidth=".8" fill="none" transform="translate(-.8 -.4)" />
            </>);
        }
        case 'bow':
            return (<>
                <path d={`M${x - 1} ${y + 1} L${x - 6} ${y + 12} M${x + 1} ${y + 1} L${x + 6} ${y + 12}`} stroke="#8e1219" strokeWidth="2.6" strokeLinecap="round" />
                <path d={`M${x} ${y} L${x - 11} ${y - 7} Q${x - 13} ${y} ${x - 11} ${y + 7} Z M${x} ${y} L${x + 11} ${y - 7} Q${x + 13} ${y} ${x + 11} ${y + 7} Z`} fill="#a4161f" />
                <path d={`M${x} ${y} L${x - 10} ${y - 5} Q${x - 11} ${y - 1} ${x - 9} ${y + 1} Z M${x} ${y} L${x + 10} ${y - 5} Q${x + 11} ${y - 1} ${x + 9} ${y + 1} Z`} fill="#d63a3f" opacity=".7" />
                <circle cx={x} cy={y} r="3" fill="#c0262d" />
            </>);
        case 'bell':
            return (<>
                <path d={`M${x - 8.5} ${y + 6} Q${x - 7} ${y - 9} ${x} ${y - 9} Q${x + 7} ${y - 9} ${x + 8.5} ${y + 6} Z`} fill="url(#gold)" />
                <path d={`M${x - 8.5} ${y + 6} Q${x} ${y + 8.5} ${x + 8.5} ${y + 6}`} stroke="#6b4210" strokeWidth="1.2" fill="none" />
                <path d={`M${x - 4.5} ${y - 4} Q${x - 5.5} ${y + 1} ${x - 6} ${y + 4}`} stroke="#fff6d8" strokeOpacity=".8" strokeWidth="1.1" fill="none" strokeLinecap="round" />
                <circle cx={x} cy={y + 8.2} r="2.2" fill="#6b4210" />
                <path d={`M${x - 4} ${y - 9} L${x} ${y - 12} L${x + 4} ${y - 9}`} stroke="#dc2626" strokeWidth="2" fill="none" strokeLinecap="round" />
            </>);
        case 'star':
            return (<>
                {hanger(x, y, y - 9)}
                <FacetStar cx={x} cy={y} R={10} />
            </>);
        case 'note':
            return (
                <g transform={`rotate(${(Math.round(x * 7) % 17) - 8} ${x} ${y})`}>
                    <line x1={x} y1={y - 15} x2={x} y2={y - 8} stroke="#fde68a" strokeOpacity=".8" strokeWidth=".8" />
                    <rect x={x - 11} y={y - 8} width="22" height="18" rx="1.5" fill={color} />
                    <path d={`M${x} ${y + 5.5} C${x - 7} ${y + 0.5} ${x - 5} ${y - 4.5} ${x} ${y - 1.5} C${x + 5} ${y - 4.5} ${x + 7} ${y + 0.5} ${x} ${y + 5.5} Z`} fill="#e11d48" />
                </g>
            );
        case 'glitter':
            return ball(x, y, color, <circle cx={x} cy={y} r="9" fill="url(#ta-glitter)" fillOpacity=".7" />);
        case 'stripe':
            return ball(x, y, color, <circle cx={x} cy={y} r="9" fill="url(#ta-stripes)" fillOpacity=".55" />);
        case 'heart': {
            const h = `M${x} ${y + 9} C${x - 13} ${y} ${x - 9} ${y - 10} ${x} ${y - 4} C${x + 9} ${y - 10} ${x + 13} ${y} ${x} ${y + 9} Z`;
            return (<>
                {hanger(x, y, y - 4)}
                <path d={h} fill={color} />
                <path d={h} fill="url(#shine)" />
            </>);
        }
        case 'snowflake':
            return (
                <g stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" fill="none">
                    {[0, 60, 120, 180, 240, 300].map((a) => (
                        <path key={a} d={`M${x} ${y} V${y - 10} M${x - 3} ${y - 8} L${x} ${y - 5.5} L${x + 3} ${y - 8}`} transform={`rotate(${a} ${x} ${y})`} />
                    ))}
                    <circle cx={x} cy={y} r="1.8" fill="#fff" stroke="none" />
                </g>
            );
        case 'gingerbread':
            return (<>
                <path d={`M${x - 3} ${y - 4} L${x - 11} ${y} L${x - 9} ${y + 3} L${x - 4} ${y + 1} L${x - 7} ${y + 12} L${x - 3} ${y + 13} L${x} ${y + 6} L${x + 3} ${y + 13} L${x + 7} ${y + 12} L${x + 4} ${y + 1} L${x + 9} ${y + 3} L${x + 11} ${y} L${x + 3} ${y - 4} Z`} fill="url(#ta-ginger)" strokeLinejoin="round" stroke="#92400e" strokeWidth="1.2" />
                <circle cx={x} cy={y - 8} r="5.5" fill="url(#ta-ginger)" />
                <circle cx={x - 2} cy={y - 9} r=".9" fill="#fff" /><circle cx={x + 2} cy={y - 9} r=".9" fill="#fff" />
                <path d={`M${x - 2} ${y - 6.5} Q${x} ${y - 5} ${x + 2} ${y - 6.5}`} stroke="#fff" strokeWidth=".8" fill="none" strokeLinecap="round" />
                <circle cx={x} cy={y} r="1.1" fill="#f87171" /><circle cx={x} cy={y + 3.5} r="1.1" fill="#4ade80" />
                <path d={`M${x - 9.5} ${y + 0.5} l1 1.5 l1 -1.5 M${x + 7.5} ${y + 0.5} l1 1.5 l1 -1.5`} stroke="#fff" strokeWidth=".7" fill="none" />
            </>);
        case 'gift':
            return (<>
                {hanger(x, y, y - 9)}
                <rect x={x - 8} y={y - 5} width="16" height="13" rx="1.5" fill={color} />
                <rect x={x - 8} y={y - 5} width="16" height="13" rx="1.5" fill="url(#boxShade)" />
                <rect x={x - 9} y={y - 7} width="18" height="4" rx="1" fill={color} style={{ filter: 'brightness(1.15)' }} />
                <rect x={x - 1.4} y={y - 7} width="2.8" height="15" fill="url(#gold)" />
                <ellipse cx={x - 3.5} cy={y - 8.5} rx="3.6" ry="2" fill="#fcd34d" transform={`rotate(-25 ${x - 3.5} ${y - 8.5})`} />
                <ellipse cx={x + 3.5} cy={y - 8.5} rx="3.6" ry="2" fill="#fcd34d" transform={`rotate(25 ${x + 3.5} ${y - 8.5})`} />
            </>);
        case 'mistletoe':
            return (<>
                <path d={`M${x} ${y - 6} L${x - 9} ${y + 7} M${x} ${y - 6} L${x + 9} ${y + 7}`} stroke="#3f6212" strokeWidth="1.2" />
                <ellipse cx={x - 7} cy={y + 2} rx="7" ry="3.2" fill="#4d7c0f" transform={`rotate(35 ${x - 7} ${y + 2})`} />
                <ellipse cx={x + 7} cy={y + 2} rx="7" ry="3.2" fill="#65a30d" transform={`rotate(-35 ${x + 7} ${y + 2})`} />
                <circle cx={x - 2} cy={y - 3} r="2.2" fill="#f8fafc" /><circle cx={x + 2.2} cy={y - 2.5} r="2.2" fill="#f1f5f9" /><circle cx={x} cy={y - 0.5} r="2.2" fill="#fff" />
                <path d={`M${x} ${y - 6} L${x - 6} ${y - 11} L${x - 5} ${y - 5} Z M${x} ${y - 6} L${x + 6} ${y - 11} L${x + 5} ${y - 5} Z`} fill="#dc2626" />
                <circle cx={x} cy={y - 6.5} r="1.8" fill="#b91c1c" />
            </>);
        case 'snowman':
            return (<>
                <circle cx={x} cy={y + 6} r="7.5" fill="#f8fafc" />
                <circle cx={x} cy={y - 4} r="5.5" fill="#fff" />
                <path d={`M${x - 6} ${y + 0.5} Q${x} ${y + 3} ${x + 6} ${y + 0.5} L${x + 6} ${y + 6} L${x + 3.5} ${y + 6} L${x + 3.5} ${y + 2}`} fill="#dc2626" />
                <rect x={x - 4.5} y={y - 15} width="9" height="6" rx="1" fill="#1f2937" />
                <rect x={x - 7} y={y - 9.5} width="14" height="2" rx="1" fill="#1f2937" />
                <circle cx={x - 2} cy={y - 5} r=".9" fill="#1f2937" /><circle cx={x + 2} cy={y - 5} r=".9" fill="#1f2937" />
                <path d={`M${x} ${y - 3.5} L${x + 5} ${y - 2.6} L${x} ${y - 2}`} fill="#f97316" />
                <circle cx={x} cy={y + 5} r=".9" fill="#1f2937" /><circle cx={x} cy={y + 8.5} r=".9" fill="#1f2937" />
            </>);
        default: // bauble (also any unknown kind)
            return ball(x, y, color);
    }
};


if (import.meta.env.DEV) {
    // Self-check: every catalog kind (and an unknown one) draws without throwing.
    for (const { kind } of [...KINDS, { kind: 'mystery' }]) {
        try { Shape({ d: { kind, x: 200, y: 300, color: '#fff' } }); } catch (e) { console.assert(false, `Shape failed for ${kind}`, e); }
    }
}
