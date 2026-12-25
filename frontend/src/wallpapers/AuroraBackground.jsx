const BANDS = [
  { left: -4, width: 38, color: "var(--accent)", duration: 21, delay: -4 },
  { left: 24, width: 28, color: "var(--highlight)", duration: 27, delay: -15 },
  { left: 46, width: 42, color: "var(--accent)", duration: 33, delay: -9 },
  { left: 76, width: 30, color: "var(--highlight)", duration: 24, delay: -18 },
];

const STYLES = `
.aurora {
  --strength: 0.55;
  contain: strict;
}

[data-theme="dark"] .aurora {
  --strength: 0.35;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .aurora {
    --strength: 0.35;
  }
}

.aurora-band {
  position: absolute;
  top: -45%;
  height: 120%;
  opacity: var(--strength);
  transform-origin: top;
  animation: aurora-sway ease-in-out infinite alternate;
}

@keyframes aurora-sway {
  from { transform: translateX(-12%) skewX(-12deg) scaleY(0.85); }
  to { transform: translateX(12%) skewX(10deg) scaleY(1.1); }
}

.aurora[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .aurora * {
    animation: none !important;
  }
}
`;

export default function AuroraBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-aurora" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`aurora pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {BANDS.map((band) => (
          <div
            key={band.left}
            className="aurora-band"
            style={{
              left: `${band.left}%`,
              width: `${band.width}%`,
              background: `radial-gradient(closest-side, ${band.color}, transparent)`,
              animationDuration: `${band.duration}s`,
              animationDelay: `${band.delay}s`,
            }}
          />
        ))}
      </div>
    </>
  );
}
