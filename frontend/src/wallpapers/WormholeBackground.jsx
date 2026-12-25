const RINGS = [0, 1, 2, 3, 4, 5, 6, 7];

const STYLES = `
.wormhole {
  --strength: 0.6;
  contain: strict;
}

[data-theme="dark"] .wormhole {
  --strength: 0.5;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .wormhole {
    --strength: 0.5;
  }
}

.wormhole-origin {
  position: absolute;
  left: 50%;
  top: 44%;
  width: max(120%, 42rem);
  max-width: 70rem;
  aspect-ratio: 1;
  translate: -50% -50%;
}

.wormhole-ring {
  position: absolute;
  inset: 0;
  border: 2px dashed var(--accent);
  border-radius: 46% 54% 52% 48%;
  opacity: calc(var(--strength) * (1 - var(--step) * 0.08));
  transform: scale(calc(0.1 + var(--step) * 0.11)) rotate(calc(var(--step) * 23deg));
  animation: wormhole-pull 24s linear infinite;
  animation-delay: calc(var(--step) * -3s);
}

.wormhole-ring:nth-child(even) {
  border-color: var(--highlight);
}

@keyframes wormhole-pull {
  0% { transform: scale(1) rotate(0deg); opacity: 0; }
  15% { opacity: var(--strength); }
  100% { transform: scale(0.04) rotate(220deg); opacity: 0; }
}

.wormhole[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .wormhole * {
    animation: none !important;
  }
}
`;

export default function WormholeBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-wormhole" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`wormhole pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="wormhole-origin">
          {RINGS.map((step) => (
            <div key={step} className="wormhole-ring" style={{ "--step": step }} />
          ))}
        </div>
      </div>
    </>
  );
}
