const STYLES = `
.horizon {
  --strength: 0.3;
  contain: strict;
}

[data-theme="dark"] .horizon {
  --strength: 0.3;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .horizon {
    --strength: 0.3;
  }
}

.horizon-planet,
.horizon-air {
  position: absolute;
  left: 50%;
  width: max(190%, 70rem);
  aspect-ratio: 1;
  translate: -50% 0;
  border-radius: 9999px;
}

.horizon-planet {
  top: 72%;
  background: var(--bg);
  box-shadow:
    0 -2px 0 color-mix(in oklab, var(--highlight) calc(var(--strength) * 160%), transparent),
    0 -18px 60px color-mix(in oklab, var(--accent) calc(var(--strength) * 100%), transparent),
    inset 0 30px 90px color-mix(in oklab, var(--accent) calc(var(--strength) * 55%), transparent);
  animation: horizon-rise 40s ease-in-out infinite alternate;
}

.horizon-air {
  top: 66%;
  opacity: var(--strength);
  background: radial-gradient(circle closest-side, transparent 88%, color-mix(in oklab, var(--accent) 55%, transparent) 94%, transparent 100%);
  animation: horizon-breathe 16s ease-in-out infinite alternate;
}

.horizon-sun {
  position: absolute;
  left: 50%;
  top: 72%;
  width: min(70%, 34rem);
  height: 9rem;
  translate: -50% -50%;
  opacity: var(--strength);
  background: radial-gradient(closest-side, var(--highlight), transparent);
  animation: horizon-travel 52s ease-in-out infinite alternate;
}

@keyframes horizon-rise {
  from { transform: translateY(0); }
  to { transform: translateY(-1.5rem); }
}

@keyframes horizon-breathe {
  from { opacity: calc(var(--strength) * 0.5); }
  to { opacity: var(--strength); }
}

@keyframes horizon-travel {
  from { transform: translateX(-35%); }
  to { transform: translateX(35%); }
}

.horizon[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .horizon * {
    animation: none !important;
  }
}
`;

export default function HorizonBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-horizon" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`horizon pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="horizon-air" />
        <div className="horizon-sun" />
        <div className="horizon-planet" />
      </div>
    </>
  );
}
