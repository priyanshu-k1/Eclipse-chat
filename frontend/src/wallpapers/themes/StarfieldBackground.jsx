const scatter = (count, seed) => {
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => ({ x: next() * 100, y: next() * 100, size: 0.6 + next() * 0.6 }));
};

const LAYERS = [
  { name: "far", radius: 0.8, color: "var(--text)", stars: scatter(90, 11) },
  { name: "mid", radius: 1.3, color: "var(--highlight)", stars: scatter(40, 29) },
  { name: "near", radius: 2, color: "var(--accent)", stars: scatter(14, 47) },
];

const STYLES = `
.starfield {
  --strength: 0.55;
  contain: strict;
}

[data-theme="dark"] .starfield {
  --strength: 0.65;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .starfield {
    --strength: 0.65;
  }
}

.starfield-layer {
  position: absolute;
  inset: -6%;
  opacity: var(--strength);
  animation: starfield-drift 48s ease-in-out infinite alternate, starfield-pulse 9s ease-in-out infinite alternate;
}

.starfield-mid {
  animation-duration: 36s, 13s;
  animation-delay: -12s, -4s;
}

.starfield-near {
  animation-duration: 27s, 11s;
  animation-delay: -20s, -8s;
}

@keyframes starfield-drift {
  from { transform: translate3d(-2%, 1.5%, 0); }
  to { transform: translate3d(2%, -1.5%, 0); }
}

@keyframes starfield-pulse {
  from { opacity: calc(var(--strength) * 0.45); }
  to { opacity: var(--strength); }
}

.starfield[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .starfield * {
    animation: none !important;
  }
}
`;

export default function StarfieldBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-starfield" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`starfield pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {LAYERS.map((layer) => (
          <svg key={layer.name} className={`starfield-layer starfield-${layer.name}`} width="112%" height="112%">
            {layer.stars.map((star) => (
              <circle
                key={`${star.x}-${star.y}`}
                cx={`${star.x}%`}
                cy={`${star.y}%`}
                r={layer.radius * star.size}
                style={{ fill: layer.color }}
              />
            ))}
          </svg>
        ))}
      </div>
    </>
  );
}
