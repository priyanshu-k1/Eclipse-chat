import { useId } from "react";

const DISCS = [
  { key: "high", position: "-top-12 -right-12 size-40 sm:size-48", opacity: 0.26, drift: 22, phase: 14 },
  { key: "low", position: "-bottom-10 -left-12 size-32 sm:size-40", opacity: 0.2, drift: 28, phase: 18 },
  { key: "small", position: "right-4 bottom-6 size-12 sm:right-12 sm:size-20", opacity: 0.16, drift: 18, phase: 11 },
];

const STYLES = `
.eclipse-wall-drift {
  animation: eclipse-wall-drift ease-in-out infinite alternate;
}
.eclipse-wall-phase {
  animation: eclipse-wall-phase ease-in-out infinite alternate;
}
@keyframes eclipse-wall-drift {
  from { transform: translate(0px, 0px); }
  to { transform: translate(-8px, 10px); }
}
@keyframes eclipse-wall-phase {
  from { transform: translate(-14px, 10px); }
  to { transform: translate(12px, -9px); }
}
@media (prefers-reduced-motion: reduce) {
  .eclipse-wall-drift,
  .eclipse-wall-phase {
    animation: none !important;
  }
}
`;

const ShareQRWallpaper = () => {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "");

  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden text-accent" aria-hidden="true">
      <style>{STYLES}</style>
      {DISCS.map(({ key, position, opacity, drift, phase }) => (
        <svg
          key={key}
          className={`eclipse-wall-drift absolute ${position}`}
          style={{ animationDuration: `${drift}s` }}
          viewBox="0 0 100 100"
          focusable="false"
        >
          <mask id={`${id}-${key}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <rect width="100" height="100" fill="white" />
            <circle
              className="eclipse-wall-phase"
              style={{ animationDuration: `${phase}s` }}
              cx="71"
              cy="32"
              r="45"
              fill="black"
            />
          </mask>
          <circle cx="50" cy="50" r="50" fill="currentColor" fillOpacity={opacity} mask={`url(#${id}-${key})`} />
        </svg>
      ))}
    </div>
  );
};

export default ShareQRWallpaper;