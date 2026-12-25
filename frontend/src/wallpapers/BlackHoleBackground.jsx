const STYLES = `
.blackhole {
  --strength: 0.65;
  contain: strict;
}

[data-theme="dark"] .blackhole {
  --strength: 0.5;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .blackhole {
    --strength: 0.5;
  }
}

.blackhole-system {
  position: absolute;
  left: 50%;
  top: 38%;
  width: max(80%, 24rem);
  max-width: 44rem;
  aspect-ratio: 1;
  translate: -50% -50%;
  rotate: -14deg;
}

.blackhole-disk,
.blackhole-halo,
.blackhole-core {
  position: absolute;
  border-radius: 9999px;
}

.blackhole-disk {
  inset: 0;
  opacity: var(--strength);
  transform: scaleY(0.32);
}

.blackhole-swirl {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: repeating-conic-gradient(var(--accent) 0deg, transparent 40deg, var(--highlight) 75deg, var(--accent) 120deg);
  mask-image: radial-gradient(circle closest-side, transparent 30%, black 42%, transparent 100%);
  animation: blackhole-turn 26s linear infinite;
}

.blackhole-halo {
  inset: 32%;
  opacity: var(--strength);
  box-shadow: 0 0 0 3px var(--highlight), 0 0 40px 12px var(--accent);
  animation: blackhole-glow 9s ease-in-out infinite alternate;
}

.blackhole-core {
  inset: 33%;
  background: var(--bg);
}

.blackhole-front {
  mask-image: linear-gradient(transparent 42%, black 62%);
  transform: scaleY(0.32);
}

@keyframes blackhole-turn {
  to { rotate: 360deg; }
}

@keyframes blackhole-glow {
  from { opacity: calc(var(--strength) * 0.6); }
  to { opacity: var(--strength); }
}

.blackhole[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .blackhole * {
    animation: none !important;
  }
}
`;

export default function BlackHoleBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-blackhole" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`blackhole pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="blackhole-system">
          <div className="blackhole-disk">
            <div className="blackhole-swirl" />
          </div>
          <div className="blackhole-halo" />
          <div className="blackhole-core" />
          <div className="blackhole-disk blackhole-front">
            <div className="blackhole-swirl" />
          </div>
        </div>
      </div>
    </>
  );
}
