const STARS = Array.from({ length: 28 }, (_, index) => ({
  id: index,
  left: (index * 61.8) % 100,
  top: Math.abs(Math.sin(index + 1) * 10000) % 100,
  duration: 6 + ((index * 5) % 9),
  delay: -((index * 11) % 15),
}));

const STYLES = `
.rocket {
  --strength: 0.75;
  contain: strict;
}

[data-theme="dark"] .rocket {
  --strength: 0.6;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .rocket {
    --strength: 0.6;
  }
}

.rocket-star {
  position: absolute;
  width: 2px;
  height: 14px;
  border-radius: 9999px;
  background: var(--highlight);
  opacity: calc(var(--strength) * 0.6);
  animation: rocket-rush linear infinite;
}

.rocket-ship {
  position: absolute;
  left: 72%;
  top: 36%;
  width: clamp(4rem, 14%, 7rem);
  translate: -50% -50%;
  rotate: 24deg;
  opacity: var(--strength);
}

.rocket-body {
  display: block;
  width: 100%;
  animation: rocket-hover 6s ease-in-out infinite alternate;
}

.rocket-flame {
  transform-origin: 40px 108px;
  animation: rocket-burn 0.6s ease-in-out infinite alternate;
}

@keyframes rocket-rush {
  from { top: -5%; }
  to { top: 105%; }
}

@keyframes rocket-hover {
  from { transform: translateY(-0.6rem); }
  to { transform: translateY(0.6rem); }
}

@keyframes rocket-burn {
  from { transform: scaleY(0.75); }
  to { transform: scaleY(1.15); }
}

.rocket[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .rocket * {
    animation: none !important;
  }
}
`;

export default function RocketBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-rocket" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`rocket pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {STARS.map((star) => (
          <span
            key={star.id}
            className="rocket-star"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              animationDuration: `${star.duration}s`,
              animationDelay: `${star.delay}s`,
            }}
          />
        ))}
        <div className="rocket-ship">
          <svg className="rocket-body" viewBox="0 0 80 160" focusable="false">
            <path className="rocket-flame" d="M 28 108 Q 40 170 52 108 Z" style={{ fill: "var(--highlight)" }} />
            <path d="M 22 74 L 4 112 L 24 102 Z M 58 74 L 76 112 L 56 102 Z" style={{ fill: "var(--highlight)" }} />
            <path d="M 40 4 C 64 28 64 70 56 108 L 24 108 C 16 70 16 28 40 4 Z" style={{ fill: "var(--accent)" }} />
            <circle cx="40" cy="50" r="10" strokeWidth="4" style={{ fill: "var(--bg)", stroke: "var(--highlight)" }} />
          </svg>
        </div>
      </div>
    </>
  );
}
