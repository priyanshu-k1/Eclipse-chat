const DEBRIS = Array.from({ length: 70 }, (_, index) => {
  const angle = index * 2.39996;
  const radius = 150 + ((index * 97) % 320);
  return {
    id: index,
    x: 500 + Math.cos(angle) * radius,
    y: 500 + Math.sin(angle) * radius,
    size: 2 + ((index * 31) % 6),
  };
});

const STYLES = `
.supernova {
  --strength: 0.65;
  contain: strict;
}

[data-theme="dark"] .supernova {
  --strength: 0.5;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .supernova {
    --strength: 0.5;
  }
}

.supernova-origin {
  position: absolute;
  left: 30%;
  top: 32%;
  width: max(80%, 24rem);
  max-width: 42rem;
  aspect-ratio: 1;
  translate: -50% -50%;
}

.supernova-shell,
.supernova-flash,
.supernova-debris {
  position: absolute;
  inset: 0;
}

.supernova-shell {
  border-radius: 9999px;
  opacity: calc(var(--strength) * 0.7);
  background: radial-gradient(circle closest-side, transparent 45%, var(--accent) 68%, var(--highlight) 74%, transparent 90%);
  animation: supernova-expand 18s ease-out infinite;
}

.supernova-flash {
  inset: 30%;
  border-radius: 9999px;
  opacity: var(--strength);
  background: radial-gradient(circle closest-side, var(--highlight) 8%, color-mix(in oklab, var(--accent) 50%, transparent) 40%, transparent);
  animation: supernova-pulse 6s ease-in-out infinite alternate;
}

.supernova-debris {
  opacity: var(--strength);
  animation: supernova-scatter 18s ease-out infinite;
}

@keyframes supernova-expand {
  0% { transform: scale(0.2); opacity: 0; }
  20% { opacity: var(--strength); }
  100% { transform: scale(1.5); opacity: 0; }
}

@keyframes supernova-scatter {
  0% { transform: scale(0.3) rotate(0deg); opacity: 0; }
  20% { opacity: var(--strength); }
  100% { transform: scale(1.3) rotate(14deg); opacity: 0; }
}

@keyframes supernova-pulse {
  from { transform: scale(0.85); }
  to { transform: scale(1.15); }
}

.supernova[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .supernova * {
    animation: none !important;
  }
}
`;

export default function SupernovaBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-supernova" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`supernova pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="supernova-origin">
          <div className="supernova-shell" />
          <svg className="supernova-debris" width="100%" height="100%" viewBox="0 0 1000 1000" focusable="false">
            {DEBRIS.map((bit) => (
              <circle key={bit.id} cx={bit.x} cy={bit.y} r={bit.size} style={{ fill: "var(--highlight)" }} />
            ))}
          </svg>
          <div className="supernova-flash" />
        </div>
      </div>
    </>
  );
}
