const MOONS = [
  { left: 12, top: 62, size: 3, rest: -78 },
  { left: 29, top: 36, size: 4.5, rest: -46 },
  { left: 50, top: 24, size: 6.5, rest: -22 },
  { left: 71, top: 36, size: 4.5, rest: 46 },
  { left: 88, top: 62, size: 3, rest: 78 },
];

const STYLES = `
.moons {
  --strength: 0.5;
  contain: strict;
}

[data-theme="dark"] .moons {
  --strength: 0.4;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .moons {
    --strength: 0.4;
  }
}

.moons-body {
  position: absolute;
  translate: -50% -50%;
  aspect-ratio: 1;
  opacity: var(--strength);
  animation: moons-float 18s ease-in-out infinite alternate;
}

.moons-face,
.moons-shade {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
}

.moons-face {
  overflow: hidden;
  isolation: isolate;
  background: linear-gradient(35deg, var(--accent), var(--highlight));
}

.moons-shade {
  inset: -1px;
  background: var(--bg);
  transform: translateX(var(--rest));
  animation: moons-phase 56s linear infinite;
}

@keyframes moons-phase {
  from { transform: translateX(-105%); }
  to { transform: translateX(105%); }
}

@keyframes moons-float {
  from { transform: translateY(-0.4rem); }
  to { transform: translateY(0.4rem); }
}

.moons[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .moons * {
    animation: none !important;
  }
}
`;

export default function MoonPhaseBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-moons" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`moons pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {MOONS.map((moon, index) => (
          <div
            key={moon.left}
            className="moons-body"
            style={{
              left: `${moon.left}%`,
              top: `${moon.top}%`,
              width: `${moon.size}rem`,
              animationDelay: `${index * -3.5}s`,
            }}
          >
            <div className="moons-face">
              <div
                className="moons-shade"
                style={{ "--rest": `${moon.rest}%`, animationDelay: `${index * -11.2 - 6}s` }}
              />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
