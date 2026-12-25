const STREAKS = Array.from({ length: 48 }, (_, index) => ({
  id: index,
  angle: (index * 137.5) % 360,
  rest: 60 + ((index * 83) % 260),
  duration: 5 + ((index * 7) % 6),
  delay: -((index * 13) % 11),
}));

const STYLES = `
.warp {
  --strength: 0.65;
  contain: strict;
}

[data-theme="dark"] .warp {
  --strength: 0.55;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .warp {
    --strength: 0.55;
  }
}

.warp-ray {
  position: absolute;
  left: 50%;
  top: 45%;
  width: max(75%, 36rem);
  height: 2px;
  transform-origin: left center;
}

.warp-streak {
  display: block;
  width: 18%;
  height: 100%;
  border-radius: 9999px;
  opacity: var(--strength);
  background: linear-gradient(90deg, transparent, var(--accent) 60%, var(--highlight));
  animation: warp-fly cubic-bezier(0.5, 0, 1, 0.6) infinite;
}

.warp[data-animated="false"] .warp-streak {
  transform: translateX(var(--rest));
}

@media (prefers-reduced-motion: reduce) {
  .warp .warp-streak {
    transform: translateX(var(--rest));
  }
}

@keyframes warp-fly {
  0% { transform: translateX(20%) scaleX(0.2); opacity: 0; }
  30% { opacity: var(--strength); }
  100% { transform: translateX(560%) scaleX(1.4); opacity: 0; }
}

.warp[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .warp * {
    animation: none !important;
  }
}
`;

export default function WarpBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-warp" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`warp pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {STREAKS.map((streak) => (
          <div key={streak.id} className="warp-ray" style={{ rotate: `${streak.angle}deg` }}>
            <span
              className="warp-streak"
              style={{
                "--rest": `${streak.rest}%`,
                animationDuration: `${streak.duration}s`,
                animationDelay: `${streak.delay}s`,
              }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
