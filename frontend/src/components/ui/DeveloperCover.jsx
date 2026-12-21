import { useEffect, useState } from "react";

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setReduced(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
};

const LINES = ["Think deeply.", "Build deliberately.", "Ship relentlessly."];

const DeveloperCover = ({ className = "" }) => {
  const reduced = usePrefersReducedMotion();

  return (
    <svg
      viewBox="0 0 640 160"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={LINES.join(" ")}
      className={`text-fg ${className}`}
    >
      <rect width="640" height="160" fill="var(--selected)" />
      <line x1="138" y1="24" x2="138" y2="100" stroke="var(--line)" strokeWidth="1" />

      <g fontFamily="'IBM Plex Mono', ui-monospace, monospace" fontSize="17">
        {LINES.map((line, i) => (
          <g key={line}>
            <text x="126" y={44 + i * 24} textAnchor="end" fill="var(--accent)" fontSize="11" opacity="0.7">
              {i + 1}
            </text>
            <text x="150" y={44 + i * 24} fill="currentColor" fontWeight="500">
              {line}
              {i === LINES.length - 1 && (
                <tspan dx="4" fill="var(--accent)">
                  _
                  {!reduced && (
                    <animate
                      attributeName="opacity"
                      values="1;0"
                      calcMode="discrete"
                      dur="1.1s"
                      repeatCount="indefinite"
                    />
                  )}
                </tspan>
              )}
            </text>
          </g>
        ))}
      </g>

      <g fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M426 44 L398 72 L426 100" />
        <path d="M506 44 L534 72 L506 100" />
      </g>

      <circle cx="466" cy="72" r="27" fill="var(--accent)" />
      <circle cx="476" cy="66" r="26" fill="var(--selected)">
        {!reduced && (
          <animate attributeName="cx" values="476;470;476" dur="12s" repeatCount="indefinite" />
        )}
      </circle>
    </svg>
  );
};

export default DeveloperCover;