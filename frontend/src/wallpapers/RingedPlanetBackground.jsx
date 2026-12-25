const STYLES = `
.saturn {
  --strength: 0.7;
  contain: strict;
}

[data-theme="dark"] .saturn {
  --strength: 0.55;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .saturn {
    --strength: 0.55;
  }
}

.saturn-system {
  position: absolute;
  left: 68%;
  top: 34%;
  width: clamp(12rem, 46%, 22rem);
  aspect-ratio: 1;
  translate: -50% -50%;
  opacity: var(--strength);
  animation: saturn-float 20s ease-in-out infinite alternate;
}

.saturn-ring {
  fill: none;
  stroke: var(--highlight);
}

.saturn-moon {
  animation: saturn-orbit 36s linear infinite;
  transform-origin: 200px 200px;
}

@keyframes saturn-float {
  from { transform: translateY(-0.6rem); }
  to { transform: translateY(0.6rem); }
}

@keyframes saturn-orbit {
  to { transform: rotate(360deg); }
}

.saturn[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .saturn * {
    animation: none !important;
  }
}
`;

export default function RingedPlanetBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-saturn" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`saturn pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="saturn-system">
          <svg width="100%" height="100%" viewBox="0 0 400 400" overflow="visible" focusable="false">
            <g transform="rotate(-18 200 200)">
              <path className="saturn-ring" d="M 20 200 A 180 46 0 0 1 380 200" strokeWidth="14" opacity="0.5" />
              <circle cx="200" cy="200" r="92" style={{ fill: "var(--accent)" }} />
              <path d="M 120 154 Q 200 184 280 154" fill="none" strokeWidth="10" opacity="0.5" style={{ stroke: "var(--highlight)" }} />
              <path className="saturn-ring" d="M 380 200 A 180 46 0 0 1 20 200" strokeWidth="14" />
              <path className="saturn-ring" d="M 402 200 A 202 56 0 0 1 -2 200" strokeWidth="2" />
            </g>
            <circle className="saturn-moon" cx="200" cy="-10" r="9" style={{ fill: "var(--highlight)" }} />
          </svg>
        </div>
      </div>
    </>
  );
}
