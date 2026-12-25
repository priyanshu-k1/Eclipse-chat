const STYLES = `
.solar {
  --strength: 0.5;
  contain: strict;
}

[data-theme="dark"] .solar {
  --strength: 0.4;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .solar {
    --strength: 0.4;
  }
}

.solar-system {
  position: absolute;
  left: 50%;
  top: 34%;
  width: clamp(14rem, 55%, 26rem);
  aspect-ratio: 1;
  translate: -50% -50%;
}

.solar-rays,
.solar-corona,
.solar-rim,
.solar-disc {
  position: absolute;
  border-radius: 9999px;
}

.solar-rays {
  inset: -55%;
  opacity: calc(var(--strength) * 0.45);
  background: repeating-conic-gradient(from 0deg, var(--accent) 0deg, transparent 7deg, transparent 19deg, var(--accent) 24deg);
  mask-image: radial-gradient(circle closest-side, transparent 46%, black 52%, transparent 100%);
  animation: solar-turn 180s linear infinite;
}

.solar-corona {
  inset: -30%;
  opacity: var(--strength);
  background: radial-gradient(circle closest-side, var(--accent) 60%, transparent 100%);
  animation: solar-breathe 14s ease-in-out infinite alternate;
}

.solar-rim {
  inset: 0;
  background: var(--highlight);
  opacity: calc(var(--strength) * 1.6);
}

.solar-disc {
  inset: 0.8%;
  background: var(--bg);
  transform: translate(1.2%, -1%);
  animation: solar-cross 30s ease-in-out infinite alternate;
}

@keyframes solar-turn {
  to { rotate: 360deg; }
}

@keyframes solar-breathe {
  from { opacity: calc(var(--strength) * 0.6); transform: scale(0.97); }
  to { opacity: var(--strength); transform: scale(1.04); }
}

@keyframes solar-cross {
  from { transform: translate(-1.6%, 1.2%); }
  to { transform: translate(1.6%, -1.2%); }
}

.solar[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .solar * {
    animation: none !important;
  }
}
`;

export default function EclipseBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-solar" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`solar pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="solar-system">
          <div className="solar-rays" />
          <div className="solar-corona" />
          <div className="solar-rim" />
          <div className="solar-disc" />
        </div>
      </div>
    </>
  );
}
