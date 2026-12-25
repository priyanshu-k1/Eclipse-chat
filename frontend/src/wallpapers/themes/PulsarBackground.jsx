const RINGS = [0, 1, 2, 3];

const STYLES = `
.pulsar {
  --strength: 0.55;
  contain: strict;
}

[data-theme="dark"] .pulsar {
  --strength: 0.45;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .pulsar {
    --strength: 0.45;
  }
}

.pulsar-origin {
  position: absolute;
  left: 76%;
  top: 30%;
  width: max(130%, 40rem);
  aspect-ratio: 1;
  translate: -50% -50%;
}

.pulsar-ring,
.pulsar-beam,
.pulsar-core {
  position: absolute;
  border-radius: 9999px;
}

.pulsar-ring {
  inset: 0;
  border: 2px solid var(--accent);
  opacity: calc(var(--strength) * (1 - var(--step) * 0.22));
  transform: scale(calc(0.2 + var(--step) * 0.24));
  animation: pulsar-wave 16s linear infinite;
  animation-delay: calc(var(--step) * -4s);
}

.pulsar-beam {
  inset: 0;
  opacity: calc(var(--strength) * 0.4);
  background: conic-gradient(from 40deg, var(--highlight), transparent 14deg, transparent 180deg, var(--highlight) 180deg, transparent 194deg);
  mask-image: radial-gradient(circle closest-side, black, transparent);
  animation: pulsar-sweep 48s linear infinite;
}

.pulsar-core {
  left: 50%;
  top: 50%;
  width: 14px;
  height: 14px;
  translate: -50% -50%;
  background: var(--highlight);
  box-shadow: 0 0 28px 8px color-mix(in oklab, var(--accent) 45%, transparent);
  animation: pulsar-beat 4s ease-in-out infinite alternate;
}

@keyframes pulsar-wave {
  0% { transform: scale(0.02); opacity: 0; }
  10% { opacity: var(--strength); }
  100% { transform: scale(1); opacity: 0; }
}

@keyframes pulsar-sweep {
  to { rotate: 360deg; }
}

@keyframes pulsar-beat {
  from { scale: 0.85; opacity: 0.6; }
  to { scale: 1.15; opacity: 1; }
}

.pulsar[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .pulsar * {
    animation: none !important;
  }
}
`;

export default function PulsarBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-pulsar" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`pulsar pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="pulsar-origin">
          <div className="pulsar-beam" />
          {RINGS.map((step) => (
            <div key={step} className="pulsar-ring" style={{ "--step": step }} />
          ))}
          <div className="pulsar-core" />
        </div>
      </div>
    </>
  );
}
