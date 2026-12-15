import { useEffect, useId, useState } from "react";
import { useNavigate } from "react-router-dom";

const DURATION = 5;

export default function RedirectNotification() {
  const navigate = useNavigate();
  const [seconds, setSeconds] = useState(DURATION);
  const [shown, setShown] = useState(false);
  const maskId = useId();

  useEffect(() => {
    const frame = setTimeout(() => setShown(true), 50);
    return () => clearTimeout(frame);
  }, []);

  useEffect(() => {
    if (seconds === 0) {
      navigate("/welcome", { replace: true });
      return;
    }
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, navigate]);

  const occluderX = 32 - (seconds / DURATION) * 16.5;

  return (
    <div
      className={`fixed z-50 top-[calc(1rem+env(safe-area-inset-top,0px))] right-4 flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 rounded-full border border-line bg-elevated py-1.5 pr-1.5 pl-4 shadow-menu transition-[translate,opacity] duration-[260ms] ease-enter motion-reduce:translate-x-0 ${
        shown ? "translate-x-0 opacity-100" : "translate-x-[calc(100%+1rem)] opacity-0"
      }`}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="shrink-0 text-accent"
      >
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <circle
            cx={occluderX}
            cy="9"
            r="8"
            fill="black"
            className="transition-all duration-[260ms] ease-enter motion-reduce:transition-none"
          />
        </mask>
        <circle cx="11.5" cy="12.5" r="9" fill="currentColor" mask={`url(#${maskId})`} />
      </svg>

      <div role="status" className="min-w-0 flex-1">
        <p className="truncate text-label text-fg">Page not found</p>
        <p aria-hidden="true" className="truncate text-caption text-fg-muted">
          Redirecting in <span className="font-mono text-accent-text">{seconds}s</span>
        </p>
        <span className="sr-only">Redirecting to the welcome page in {DURATION} seconds</span>
      </div>

      <button
        type="button"
        onClick={() => navigate("/welcome", { replace: true })}
        className="h-9 shrink-0 cursor-pointer rounded-full bg-selected px-4 text-label text-fg transition-colors duration-[120ms] hover:text-accent-text pointer-coarse:h-11"
      >
        Go now
      </button>
    </div>
  );
}
