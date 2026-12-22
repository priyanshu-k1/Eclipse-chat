import { useEffect, useId, useState } from "react";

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

const HEADLINE = "Private by design.";
const SUN = { x: 458, y: 76, r: 42 };
const MOON = { x: 455, y: 78.5, r: 41 };
const EASE = "0.22 1 0.36 1";

const DeveloperCover = ({ className = "" }) => {
  const reduced = usePrefersReducedMotion();
  const haloId = useId();

  return (
    <svg
      viewBox="0 0 640 160"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={HEADLINE}
      className={`text-fg ${className}`}
    >
      <defs>
        <radialGradient id={haloId}>
          <stop offset="0.38" stopColor="var(--accent)" stopOpacity="0.38" />
          <stop offset="0.55" stopColor="var(--accent)" stopOpacity="0.1" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="640" height="160" fill="var(--selected)" />

      <circle cx={SUN.x} cy={SUN.y} r="108" fill={`url(#${haloId})`}>
        {!reduced && (
          <animate
            attributeName="opacity"
            values="0.2;1"
            dur="1.8s"
            calcMode="spline"
            keyTimes="0;1"
            keySplines={EASE}
          />
        )}
      </circle>
      <circle cx={SUN.x} cy={SUN.y} r={SUN.r} fill="var(--accent)" />
      <circle cx={MOON.x} cy={MOON.y} r={MOON.r} fill="var(--selected)">
        {!reduced && (
          <animate
            attributeName="cx"
            values={`${MOON.x - 34};${MOON.x}`}
            dur="1.8s"
            calcMode="spline"
            keyTimes="0;1"
            keySplines={EASE}
          />
        )}
      </circle>

      <text
        x="132"
        y="72"
        fill="currentColor"
        fontFamily="'DM Sans', system-ui, sans-serif"
        fontSize="25"
        fontWeight="500"
        letterSpacing="-0.4"
      >
        {HEADLINE}
      </text>
    </svg>
  );
};

export default DeveloperCover;