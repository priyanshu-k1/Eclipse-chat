const VEILS = [
  {
    name: "copper",
    color: "var(--accent)",
    path: "M-100 300 C 120 140, 300 440, 520 310 S 880 90, 1100 250 L 1100 330 C 900 230, 740 450, 520 430 S 140 310, -100 450 Z",
  },
  {
    name: "mist",
    color: "var(--surface)",
    path: "M-100 520 C 140 400, 320 660, 560 540 S 900 380, 1100 500 L 1100 660 C 880 560, 720 760, 500 700 S 120 580, -100 700 Z",
  },
  {
    name: "sand",
    color: "var(--highlight)",
    path: "M-100 780 C 100 660, 340 900, 570 780 S 900 590, 1100 720 L 1100 790 C 920 700, 760 900, 540 890 S 130 780, -100 900 Z",
  },
];

const STYLES = `
.nebula {
  --veil-copper: 0.07;
  --veil-mist: 0.9;
  --veil-sand: 0.1;
  --corona: 9%;
  --crescent: 0.22;
  contain: strict;
}

[data-theme="dark"] .nebula {
  --veil-copper: 0.1;
  --veil-mist: 0.75;
  --veil-sand: 0.055;
  --corona: 11%;
  --crescent: 0.2;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .nebula {
    --veil-copper: 0.1;
    --veil-mist: 0.75;
    --veil-sand: 0.055;
    --corona: 11%;
    --crescent: 0.2;
  }
}

.nebula-veil {
  position: absolute;
  inset: -20%;
  will-change: transform;
  animation: 44s ease-in-out infinite alternate;
}

.nebula-veil-copper {
  opacity: var(--veil-copper);
  animation-name: nebula-flow-copper;
}

.nebula-veil-mist {
  opacity: var(--veil-mist);
  animation-name: nebula-flow-mist;
  animation-duration: 61s;
  animation-delay: -23s;
}

.nebula-veil-sand {
  opacity: var(--veil-sand);
  animation-name: nebula-flow-sand;
  animation-duration: 53s;
  animation-delay: -37s;
}

.nebula-eclipse {
  position: absolute;
  top: 0;
  right: 0;
  width: max(58%, 22rem);
  max-width: 46rem;
  aspect-ratio: 1;
  transform: translate(26%, -34%);
}

.nebula-corona,
.nebula-disc,
.nebula-occluder {
  position: absolute;
  border-radius: 9999px;
}

.nebula-corona {
  inset: -35%;
  background: radial-gradient(
    circle closest-side,
    color-mix(in oklab, var(--accent) var(--corona), transparent) 55%,
    color-mix(in oklab, var(--highlight) calc(var(--corona) * 0.4), transparent) 72%,
    transparent 100%
  );
  will-change: transform, opacity;
  animation: nebula-pulse 17s ease-in-out infinite alternate;
}

.nebula-disc {
  inset: 0;
  opacity: var(--crescent);
  background: linear-gradient(35deg, var(--highlight), var(--accent) 45%, transparent 85%);
}

.nebula-occluder {
  inset: 0.5%;
  background: radial-gradient(circle closest-side, var(--bg) 97%, transparent 100%);
  transform: translate(3%, -2.5%);
  will-change: transform;
  animation: nebula-occlude 38s ease-in-out infinite alternate;
}

.nebula[data-animated="false"] :is(.nebula-veil, .nebula-corona, .nebula-occluder) {
  animation: none;
  will-change: auto;
}

@keyframes nebula-flow-copper {
  0% { transform: translate3d(-6%, -2%, 0) rotate(-7deg) scale(1, 0.85); }
  50% { transform: translate3d(1%, 4%, 0) rotate(-2deg) scale(1.08, 1.2); }
  100% { transform: translate3d(7%, 0, 0) rotate(4deg) scale(1, 0.95); }
}

@keyframes nebula-flow-mist {
  0% { transform: translate3d(7%, 3%, 0) rotate(5deg) scale(1.05, 1.15); }
  50% { transform: translate3d(0, -5%, 0) rotate(-1deg) scale(1, 0.85); }
  100% { transform: translate3d(-7%, 1%, 0) rotate(-6deg) scale(1.1, 1.1); }
}

@keyframes nebula-flow-sand {
  0% { transform: translate3d(5%, -3%, 0) rotate(-3deg) scale(1.08, 1); }
  50% { transform: translate3d(-4%, 1%, 0) rotate(3deg) scale(1, 1.25); }
  100% { transform: translate3d(-7%, -4%, 0) rotate(7deg) scale(1.1, 0.9); }
}

@keyframes nebula-pulse {
  from { opacity: 0.65; transform: scale(0.97); }
  to { opacity: 1; transform: scale(1.04); }
}

@keyframes nebula-occlude {
  from { transform: translate(2%, -1.5%); }
  to { transform: translate(8%, -6.5%); }
}

@media (prefers-reduced-motion: reduce) {
  .nebula :is(.nebula-veil, .nebula-corona, .nebula-occluder) {
    animation: none !important;
    will-change: auto;
  }
}
`;

function CresentmoonBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-veil" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`nebula pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {VEILS.map((veil) => (
          <div key={veil.name} className={`nebula-veil nebula-veil-${veil.name}`}>
            <svg
              width="100%"
              height="100%"
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              focusable="false"
              style={{ filter: "blur(28px)" }}
            >
              <path d={veil.path} style={{ fill: veil.color }} />
            </svg>
          </div>
        ))}
        <div className="nebula-eclipse">
          <div className="nebula-corona" />
          <div className="nebula-disc" />
          <div className="nebula-occluder" />
        </div>
      </div>
    </>
  );
}
export default CresentmoonBackground;