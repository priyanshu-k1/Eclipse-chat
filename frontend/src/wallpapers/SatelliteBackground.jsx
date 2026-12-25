const STYLES = `
.satellite {
  --strength: 0.75;
  contain: strict;
}

[data-theme="dark"] .satellite {
  --strength: 0.55;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .satellite {
    --strength: 0.55;
  }
}

.satellite-planet {
  position: absolute;
  left: -30%;
  bottom: -28%;
  width: max(90%, 26rem);
  aspect-ratio: 1;
  border-radius: 9999px;
  background: radial-gradient(circle at 68% 30%, color-mix(in oklab, var(--accent) 45%, var(--bg)), var(--bg) 62%);
  box-shadow: 0 0 0 1px var(--accent), 0 0 48px color-mix(in oklab, var(--accent) 35%, transparent);
  opacity: var(--strength);
}

.satellite-path {
  position: absolute;
  left: 0;
  top: 22%;
  width: 100%;
  opacity: var(--strength);
  animation: satellite-pass 48s linear infinite;
  animation-delay: -20s;
}

.satellite-craft {
  display: block;
  width: 7rem;
  rotate: -12deg;
  animation: satellite-tilt 8s ease-in-out infinite alternate;
}

.satellite-signal {
  animation: satellite-blink 3s ease-in-out infinite alternate;
}

@keyframes satellite-pass {
  from { transform: translate(-8rem, 6rem); }
  to { transform: translate(100%, -4rem); }
}

@keyframes satellite-tilt {
  from { rotate: -16deg; }
  to { rotate: -4deg; }
}

@keyframes satellite-blink {
  from { opacity: 0.2; }
  to { opacity: 1; }
}

.satellite[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .satellite * {
    animation: none !important;
  }
}
`;

export default function SatelliteBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-satellite" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`satellite pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="satellite-planet" />
        <div className="satellite-path">
          <svg className="satellite-craft" viewBox="0 0 120 60" focusable="false">
            <g style={{ fill: "var(--accent)" }}>
              <rect x="2" y="20" width="38" height="20" rx="2" />
              <rect x="80" y="20" width="38" height="20" rx="2" />
              <rect x="40" y="28" width="40" height="4" />
              <rect x="48" y="16" width="24" height="28" rx="6" />
            </g>
            <path d="M 60 16 L 60 7" strokeWidth="2" style={{ stroke: "var(--highlight)" }} />
            <circle className="satellite-signal" cx="60" cy="5" r="4" style={{ fill: "var(--highlight)" }} />
          </svg>
        </div>
      </div>
    </>
  );
}
