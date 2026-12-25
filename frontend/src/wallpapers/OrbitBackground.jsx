const ORBITS = [
  { size: 34, duration: 70, start: 20, body: 10 },
  { size: 58, duration: 110, start: 300, body: 6 },
  { size: 86, duration: 160, start: 345, body: 14 },
  { size: 118, duration: 230, start: 320, body: 8 },
];

const STYLES = `
.orbit {
  --strength: 0.6;
  contain: strict;
}

[data-theme="dark"] .orbit {
  --strength: 0.38;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .orbit {
    --strength: 0.38;
  }
}

.orbit-system {
  position: absolute;
  left: 8%;
  bottom: 10%;
  width: max(100%, 40rem);
  opacity: var(--strength);
}

.orbit-ring {
  position: absolute;
  left: 0;
  top: 0;
  aspect-ratio: 1;
  border: 1px solid var(--accent);
  border-radius: 9999px;
  translate: -50% -50%;
  animation: orbit-turn linear infinite;
}

.orbit-body {
  position: absolute;
  left: 50%;
  top: 0;
  translate: -50% -50%;
  border-radius: 9999px;
  background: var(--highlight);
}

.orbit-core {
  position: absolute;
  width: 3rem;
  height: 3rem;
  translate: -50% -50%;
  border-radius: 9999px;
  background: var(--accent);
  animation: orbit-pulse 12s ease-in-out infinite alternate;
}

@keyframes orbit-turn {
  to { rotate: 360deg; }
}

@keyframes orbit-pulse {
  from { scale: 0.9; opacity: 0.6; }
  to { scale: 1.08; opacity: 1; }
}

.orbit[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .orbit * {
    animation: none !important;
  }
}
`;

export default function OrbitBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-orbit" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`orbit pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="orbit-system">
          <div className="orbit-core" />
          {ORBITS.map((orbit) => (
            <div
              key={orbit.size}
              className="orbit-ring"
              style={{
                width: `${orbit.size * 2}%`,
                rotate: `${orbit.start}deg`,
                animationDuration: `${orbit.duration}s`,
                animationDelay: `${(-orbit.start / 360) * orbit.duration}s`,
              }}
            >
              <span className="orbit-body" style={{ width: orbit.body, height: orbit.body }} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
