// Draws the BlackBoard robot in chalk on the sign-in blackboard, stroke by stroke, then waving among drifting idea pebbles.

/** Same rough edge as the chalk lines of public/login-background.svg, so the mascot looks drawn on that board. */
const CHALK_FILTER_ID = "mascot-chalk-edge";

const PEBBLES = [
  { cx: 22, cy: 70, r: 5, color: "var(--chalk-yellow)", delay: "0s" },
  { cx: 214, cy: 56, r: 4, color: "var(--chalk-blue)", delay: "1.2s" },
  { cx: 30, cy: 150, r: 4, color: "var(--chalk-green)", delay: "2.1s" },
  { cx: 222, cy: 138, r: 5, color: "var(--chalk-purple)", delay: "0.6s" },
  { cx: 196, cy: 20, r: 3.5, color: "var(--chalk-red)", delay: "1.7s" },
];

export function ChalkMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 220" aria-hidden className={className}>
      <defs>
        <filter id={CHALK_FILTER_ID} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
        </filter>
      </defs>

      {PEBBLES.map((pebble) => (
        <circle
          key={`${pebble.cx}-${pebble.cy}`}
          className="mascot-drift"
          style={{ animationDelay: pebble.delay }}
          cx={pebble.cx}
          cy={pebble.cy}
          r={pebble.r}
          fill={pebble.color}
        />
      ))}

      <path
        className="chalk-draw"
        pathLength={1}
        d="M58 204 q62 -8 124 0"
        fill="none"
        stroke="var(--chalk)"
        strokeOpacity="0.35"
        strokeWidth="3"
        strokeLinecap="round"
        filter={`url(#${CHALK_FILTER_ID})`}
      />

      <g className="mascot-float">
        <g
          className="chalk-draw"
          fill="none"
          stroke="var(--chalk)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${CHALK_FILTER_ID})`}
        >
          <line pathLength={1} x1="120" y1="40" x2="120" y2="22" />
          <rect pathLength={1} x="70" y="40" width="100" height="72" rx="26" fill="var(--chalk)" fillOpacity="0.06" />
          <rect pathLength={1} x="83" y="53" width="74" height="46" rx="16" />
          <path pathLength={1} d="M106 86 q14 10 28 0" />
          <rect pathLength={1} x="58" y="62" width="12" height="26" rx="6" />
          <rect pathLength={1} x="170" y="62" width="12" height="26" rx="6" />
          <rect pathLength={1} x="86" y="116" width="68" height="60" rx="20" fill="var(--chalk)" fillOpacity="0.06" />
          <rect pathLength={1} x="102" y="128" width="36" height="22" rx="7" />
          <path pathLength={1} d="M88 132 q-18 10 -22 30" />
          <line pathLength={1} x1="104" y1="176" x2="104" y2="196" />
          <line pathLength={1} x1="136" y1="176" x2="136" y2="196" />
        </g>

        <g className="chalk-fill-in">
          <circle cx="120" cy="17" r="6" fill="var(--chalk-yellow)" />
          <circle cx="106" cy="74" r="5" fill="var(--chalk)" />
          <circle cx="134" cy="74" r="5" fill="var(--chalk)" />
          <circle cx="94" cy="88" r="4" fill="var(--chalk-red)" fillOpacity="0.55" />
          <circle cx="146" cy="88" r="4" fill="var(--chalk-red)" fillOpacity="0.55" />
          <circle cx="112" cy="139" r="3.5" fill="var(--chalk-green)" />
          <circle cx="128" cy="139" r="3.5" fill="var(--chalk-yellow)" />
        </g>

        <g className="mascot-wave">
          <path
            className="chalk-draw"
            pathLength={1}
            d="M152 132 q22 -6 30 -32"
            fill="none"
            stroke="var(--chalk)"
            strokeWidth="3.5"
            strokeLinecap="round"
            filter={`url(#${CHALK_FILTER_ID})`}
          />
          <rect
            className="chalk-fill-in"
            x="176"
            y="84"
            width="9"
            height="20"
            rx="2.5"
            fill="var(--chalk-yellow)"
            transform="rotate(20 180 94)"
          />
        </g>
      </g>
    </svg>
  );
}
