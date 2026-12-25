const spiral = (arms, perArm) => {
  let state = 97;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: arms * perArm }, (_, index) => {
    const reach = (Math.floor(index / arms) + 1) / perArm;
    const angle = ((index % arms) / arms) * Math.PI * 2 + reach * 4.2 + (next() - 0.5) * 0.55;
    const radius = 40 + reach * 440 + (next() - 0.5) * 46;
    return {
      id: index,
      x: 500 + Math.cos(angle) * radius,
      y: 500 + Math.sin(angle) * radius,
      size: 2.4 + next() * 4.4 * (1.2 - reach),
      color: reach < 0.35 ? "var(--highlight)" : "var(--accent)",
    };
  });
};

const STARS = spiral(3, 90);

const STYLES = `
.galaxy {
  --strength: 0.85;
  contain: strict;
}

[data-theme="dark"] .galaxy {
  --strength: 0.7;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .galaxy {
    --strength: 0.7;
  }
}

.galaxy-plane {
  position: absolute;
  left: 58%;
  top: 46%;
  width: max(120%, 36rem);
  aspect-ratio: 1;
  opacity: var(--strength);
  transform: translate(-50%, -50%) rotate(-24deg) scaleY(0.56);
}

.galaxy-spin,
.galaxy-core {
  position: absolute;
  inset: 0;
}

.galaxy-spin {
  animation: galaxy-turn 240s linear infinite;
}

.galaxy-core {
  inset: 32%;
  border-radius: 9999px;
  opacity: 0.55;
  background: radial-gradient(circle closest-side, var(--highlight), color-mix(in oklab, var(--accent) 35%, transparent) 45%, transparent);
  animation: galaxy-glow 12s ease-in-out infinite alternate;
}

@keyframes galaxy-turn {
  to { rotate: 360deg; }
}

@keyframes galaxy-glow {
  from { opacity: 0.35; }
  to { opacity: 0.65; }
}

.galaxy[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .galaxy * {
    animation: none !important;
  }
}
`;

export default function GalaxyBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-galaxy" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`galaxy pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="galaxy-plane">
          <div className="galaxy-core" />
          <div className="galaxy-spin">
            <svg width="100%" height="100%" viewBox="0 0 1000 1000" focusable="false">
              {STARS.map((star) => (
                <circle key={star.id} cx={star.x} cy={star.y} r={star.size} style={{ fill: star.color }} />
              ))}
            </svg>
          </div>
        </div>
      </div>
    </>
  );
}
