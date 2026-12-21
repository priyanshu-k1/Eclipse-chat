import { useMemo } from 'react';
import { motion } from 'framer-motion';

const W = 960;
const H = 192;
const CX = 600;
const CY = 96;
const R = 58;
const MOON_R = R - 3;
const LINES = 22;
const STEP = 6;
const DURATION = 20;
const TIMES = [0, 0.22, 0.32, 0.5, 0.72, 0.82, 1];
const TEXT_X = 200;
const TITLE = 'Eclipse Chat';
const TAGLINE = 'End-to-end encrypted. Zero tracking.';

const CRATERS = [
  { x: -16, y: -14, r: 7 },
  { x: 17, y: 13, r: 10 },
  { x: 12, y: -24, r: 4 },
  { x: -24, y: 15, r: 5 },
  { x: -2, y: 26, r: 3 },
  { x: 28, y: -6, r: 3 },
];

const buildLines = (push) =>
  Array.from({ length: LINES }, (_, i) => {
    const y0 = 10 + (i * (H - 20)) / (LINES - 1);
    let d = '';
    for (let x = 0; x <= W; x += STEP) {
      const dx = x - CX;
      const dy = y0 - CY;
      const dist = Math.hypot(dx, dy);
      const edge = Math.max(dist - R, 0);
      const shift = (dy / (Math.abs(dy) + 10)) * push * Math.exp(-edge / 38);
      d += `${x === 0 ? 'M' : 'L'}${x} ${(y0 + shift).toFixed(2)} `;
    }
    return d.trim();
  });

const EclipseBanner = ({ className = '' }) => {
  const calm = useMemo(() => buildLines(22), []);
  const wide = useMemo(() => buildLines(36), []);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={`block h-full w-full ${className}`}
      role="img"
      aria-label={`${TITLE}. ${TAGLINE}`}
    >
      <rect width={W} height={H} className="fill-surface" />

      <g fill="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="stroke-control" opacity="0.5">
        {calm.map((d, i) => (
          <motion.path
            key={i}
            d={d}
            initial={{ d }}
            animate={{ d: [d, wide[i], wide[i], d, wide[i], wide[i], d] }}
            transition={{ duration: DURATION, times: TIMES, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
      </g>

      <circle cx={CX} cy={CY} r={R} className="fill-surface" />
      <circle cx={CX} cy={CY} r={R} className="fill-accent" />

      <motion.g
        initial={{ x: -26, y: 16 }}
        animate={{ x: [-26, 0, 0, 26, 0, 0, -26], y: [16, 0, 0, -16, 0, 0, 16] }}
        transition={{ duration: DURATION, times: TIMES, repeat: Infinity, ease: 'easeInOut' }}
      >
        <circle cx={CX} cy={CY} r={MOON_R} className="fill-surface" />
        {CRATERS.map((c) => (
          <circle key={`${c.x}-${c.y}`} cx={CX + c.x} cy={CY + c.y} r={c.r} className="fill-selected" opacity="0.7" />
        ))}
        <circle cx={CX} cy={CY} r={MOON_R} fill="none" strokeWidth="1" className="stroke-control" opacity="0.4" />
      </motion.g>

      <motion.g
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }}
      >
        <text
          x={TEXT_X}
          y="90"
          fontSize="44"
          fontWeight="600"
          strokeWidth="10"
          strokeLinejoin="round"
          paintOrder="stroke"
          style={{ letterSpacing: '-0.02em' }}
          className="fill-fg stroke-surface font-sans"
        >
          {TITLE}
        </text>
        <text
          x={TEXT_X + 2}
          y="118"
          fontSize="15"
          fontWeight="400"
          strokeWidth="8"
          strokeLinejoin="round"
          paintOrder="stroke"
          className="fill-fg-muted stroke-surface font-sans"
        >
          {TAGLINE}
        </text>
      </motion.g>
    </svg>
  );
};

export default EclipseBanner;