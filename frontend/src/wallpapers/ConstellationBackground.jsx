const GROUPS = [
  { name: "a", points: [[90, 170], [190, 110], [270, 190], [380, 150], [430, 260]] },
  { name: "b", points: [[640, 90], [720, 210], [850, 180], [910, 300], [790, 340], [720, 210]] },
  { name: "c", points: [[130, 620], [240, 560], [300, 690], [190, 760], [130, 620]] },
  { name: "d", points: [[560, 740], [660, 650], [760, 760], [890, 690], [940, 840]] },
  { name: "e", points: [[420, 430], [520, 390], [580, 500]] },
];

const STYLES = `
.constellation {
  --strength: 0.65;
  contain: strict;
}

[data-theme="dark"] .constellation {
  --strength: 0.4;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .constellation {
    --strength: 0.4;
  }
}

.constellation-group {
  opacity: var(--strength);
  animation: constellation-glow 22s ease-in-out infinite;
}

.constellation-b { animation-delay: -5s; }
.constellation-c { animation-delay: -10s; }
.constellation-d { animation-delay: -15s; }
.constellation-e { animation-delay: -19s; }

.constellation-sky {
  animation: constellation-drift 64s ease-in-out infinite alternate;
}

@keyframes constellation-glow {
  0%, 100% { opacity: calc(var(--strength) * 0.3); }
  50% { opacity: var(--strength); }
}

@keyframes constellation-drift {
  from { transform: translate3d(-1.5%, -1%, 0); }
  to { transform: translate3d(1.5%, 1%, 0); }
}

.constellation[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .constellation * {
    animation: none !important;
  }
}
`;

export default function ConstellationBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-constellation" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`constellation pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <svg className="constellation-sky" width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
          {GROUPS.map((group) => (
            <g key={group.name} className={`constellation-group constellation-${group.name}`}>
              <polyline
                points={group.points.join(" ")}
                fill="none"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
                style={{ stroke: "var(--accent)" }}
              />
              {group.points.map(([x, y], index) => (
                <circle key={index} cx={x} cy={y} r="4" style={{ fill: "var(--highlight)" }} />
              ))}
            </g>
          ))}
        </svg>
      </div>
    </>
  );
}
