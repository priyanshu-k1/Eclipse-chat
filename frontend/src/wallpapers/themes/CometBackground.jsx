const COMETS = [
  { top: 8, left: 72, length: 14, duration: 19, delay: -3 },
  { top: 34, left: 92, length: 9, duration: 27, delay: -16 },
  { top: 58, left: 64, length: 11, duration: 33, delay: -9 },
  { top: 4, left: 30, length: 7, duration: 41, delay: -30 },
];

const STYLES = `
.comet {
  --strength: 0.6;
  contain: strict;
}

[data-theme="dark"] .comet {
  --strength: 0.45;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .comet {
    --strength: 0.45;
  }
}

.comet-track {
  position: absolute;
  height: 2px;
  rotate: -32deg;
}

.comet-tail {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  opacity: var(--strength);
  background: linear-gradient(90deg, var(--highlight), var(--accent) 20%, transparent);
  animation: comet-fall linear infinite;
}

.comet-tail::before {
  content: "";
  position: absolute;
  left: -2px;
  top: -2px;
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: var(--highlight);
}

@keyframes comet-fall {
  0% { transform: translateX(8rem); opacity: 0; }
  12% { opacity: var(--strength); }
  45% { opacity: var(--strength); }
  60%, 100% { transform: translateX(-22rem); opacity: 0; }
}

.comet[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .comet * {
    animation: none !important;
  }
}
`;

export default function CometBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-comet" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`comet pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {COMETS.map((comet) => (
          <div
            key={`${comet.top}-${comet.left}`}
            className="comet-track"
            style={{ top: `${comet.top}%`, left: `${comet.left}%`, width: `${comet.length}rem` }}
          >
            <div
              className="comet-tail"
              style={{ animationDuration: `${comet.duration}s`, animationDelay: `${comet.delay}s` }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
