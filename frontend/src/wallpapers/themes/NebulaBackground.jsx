import { useId } from "react";

const LAYERS = [
  {
    name: "copper",
    color: "var(--accent)",
    clouds: [
      { cx: 690, cy: 190, rx: 390, ry: 230, rotate: -24, alpha: 1 },
      { cx: 830, cy: 340, rx: 250, ry: 170, rotate: 32, alpha: 0.7 },
      { cx: 520, cy: 90, rx: 280, ry: 120, rotate: -8, alpha: 0.55 },
    ],
  },
  {
    name: "sand",
    color: "var(--highlight)",
    clouds: [
      { cx: 230, cy: 790, rx: 380, ry: 220, rotate: 18, alpha: 1 },
      { cx: 130, cy: 620, rx: 220, ry: 190, rotate: -36, alpha: 0.65 },
      { cx: 450, cy: 900, rx: 300, ry: 130, rotate: 6, alpha: 0.5 },
    ],
  },
  {
    name: "mist",
    color: "var(--surface)",
    clouds: [
      { cx: 420, cy: 450, rx: 430, ry: 210, rotate: -32, alpha: 1 },
      { cx: 660, cy: 640, rx: 320, ry: 180, rotate: 22, alpha: 0.75 },
      { cx: 260, cy: 270, rx: 250, ry: 160, rotate: 40, alpha: 0.6 },
    ],
  },
];

const STYLES = `
.nebula {
  --nebula-copper: 0.006;
  --nebula-sand: 0.009;
  --nebula-mist: 0.8;
  contain: strict;
}

[data-theme="dark"] .nebula {
  --nebula-copper: 0.13;
  --nebula-sand: 0.08;
  --nebula-mist: 0.7;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .nebula {
    --nebula-copper: 0.13;
    --nebula-sand: 0.08;
    --nebula-mist: 0.7;
  }
}

.nebula-layer {
  position: absolute;
  inset: -15%;
  will-change: transform, opacity;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  animation-direction: alternate;
}

.nebula-copper {
  --peak: var(--nebula-copper);
  opacity: var(--peak);
  animation-name: nebula-drift-copper, nebula-breathe;
  animation-duration: 46s, 19s;
}

.nebula-sand {
  --peak: var(--nebula-sand);
  opacity: var(--peak);
  animation-name: nebula-drift-sand, nebula-breathe;
  animation-duration: 58s, 27s;
  animation-delay: -21s, -11s;
}

.nebula-mist {
  --peak: var(--nebula-mist);
  opacity: var(--peak);
  animation-name: nebula-drift-mist, nebula-breathe;
  animation-duration: 72s, 33s;
  animation-delay: -34s, -7s;
}

.nebula[data-animated="false"] .nebula-layer {
  animation: none;
  will-change: auto;
}

@keyframes nebula-breathe {
  from { opacity: calc(var(--peak) * 0.65); }
  to { opacity: var(--peak); }
}

@keyframes nebula-drift-copper {
  from { transform: translate3d(-3%, -1%, 0) rotate(-2deg) scale(1); }
  to { transform: translate3d(4%, 3%, 0) rotate(3deg) scale(1.08); }
}

@keyframes nebula-drift-sand {
  from { transform: translate3d(3%, 2%, 0) rotate(2deg) scale(1.06); }
  to { transform: translate3d(-3%, -4%, 0) rotate(-3deg) scale(1); }
}

@keyframes nebula-drift-mist {
  from { transform: translate3d(-4%, 3%, 0) rotate(3deg) scale(1.02); }
  to { transform: translate3d(3%, -2%, 0) rotate(-2deg) scale(1.1); }
}

@media (prefers-reduced-motion: reduce) {
  .nebula .nebula-layer {
    animation: none !important;
    will-change: auto;
  }
}
`;

export default function NebulaBackground({ animated = true, className = "" }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <>
      <style href="eclipse-nebula" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`nebula pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        {LAYERS.map((layer) => {
          const gradientId = `nebula-${layer.name}-${id}`;

          return (
            <div key={layer.name} className={`nebula-layer nebula-${layer.name}`}>
              <svg
                width="100%"
                height="100%"
                viewBox="0 0 1000 1000"
                preserveAspectRatio="xMidYMid slice"
                focusable="false"
              >
                <defs>
                  <radialGradient id={gradientId}>
                    <stop offset="0%" style={{ stopColor: layer.color }} stopOpacity="1" />
                    <stop offset="35%" style={{ stopColor: layer.color }} stopOpacity="0.62" />
                    <stop offset="70%" style={{ stopColor: layer.color }} stopOpacity="0.18" />
                    <stop offset="100%" style={{ stopColor: layer.color }} stopOpacity="0" />
                  </radialGradient>
                </defs>
                {layer.clouds.map((cloud) => (
                  <ellipse
                    key={`${cloud.cx}-${cloud.cy}`}
                    cx={cloud.cx}
                    cy={cloud.cy}
                    rx={cloud.rx}
                    ry={cloud.ry}
                    transform={`rotate(${cloud.rotate} ${cloud.cx} ${cloud.cy})`}
                    fill={`url(#${gradientId})`}
                    opacity={cloud.alpha}
                  />
                ))}
              </svg>
            </div>
          );
        })}
      </div>
    </>
  );
}
