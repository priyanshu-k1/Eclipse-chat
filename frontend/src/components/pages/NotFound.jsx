import { useEffect, useId } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import RedirectNotification from "../ui/RedirectNotification";

const EASE = [0.22, 0.8, 0.28, 1];

const primaryButton =
  "inline-flex h-11 items-center justify-center rounded-lg bg-accent-solid px-5 text-[15px] font-medium text-on-accent transition-colors hover:bg-accent-solid-hover active:brightness-95";

const secondaryButton =
  "inline-flex h-11 items-center justify-center rounded-lg bg-selected px-5 text-[15px] font-medium text-fg transition-colors hover:bg-[color-mix(in_oklab,var(--selected)_88%,var(--text)_12%)]";

const EclipseMark = ({ reduce }) => {
  const id = `m${useId().replace(/:/g, "")}`;
  const finalX = 10.5;

  return (
    <svg
      width="72"
      height="72"
      viewBox="0 0 24 24"
      className="text-accent"
      aria-hidden="true"
    >
      <defs>
        <mask id={id}>
          <rect width="24" height="24" fill="white" />
          <motion.circle
            cy="12"
            r="9"
            fill="black"
            initial={{ cx: reduce ? finalX : 30 }}
            animate={{ cx: finalX }}
            transition={{ duration: 1.4, delay: 0.2, ease: [0.45, 0, 0.2, 1] }}
          />
        </mask>
      </defs>
      <circle cx="12" cy="12" r="9" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  );
};

const NotFound = () => {
  const reduce = useReducedMotion();
  const { pathname } = useLocation();

  useEffect(() => {
    const previous = document.title;
    document.title = "Page not found | Eclipse Chat";
    return () => {
      document.title = previous;
    };
  }, []);

  const rise = (delay) => ({
    initial: { opacity: 0, y: reduce ? 0 : 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay, ease: EASE },
  });

  return (
    <div className="flex min-h-svh flex-col bg-bg text-fg">
      <header className="mx-auto flex w-full max-w-6xl items-center px-4 py-5 sm:px-5">
        <Link to="/" className="flex items-center gap-2.5 rounded-md" aria-label="Eclipse Chat home">
          <img src="/favicon.svg" alt="" width="32" height="32" className="size-8" draggable={false} />
          <span className="text-[17px] font-semibold tracking-[-0.01em]">Eclipse</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-16">
        <div className="w-full max-w-md text-center">
          <div className="flex justify-center">
            <EclipseMark reduce={reduce} />
          </div>

          <motion.p {...rise(0.15)} className="mt-8 font-mono text-mono text-fg-subtle">
            Error 404
          </motion.p>

          <motion.h1
            {...rise(0.25)}
            className="mt-2 text-balance text-[clamp(1.875rem,5vw,2.5rem)] font-semibold leading-[1.1] tracking-tight"
          >
            Page not found
          </motion.h1>

          <motion.p
            {...rise(0.35)}
            className="mx-auto mt-4 max-w-sm text-pretty text-base text-fg-muted sm:text-lg sm:leading-7"
          >
            This page has vanished, or the link is wrong. Nothing was lost on your side.
          </motion.p>

          <motion.div
            {...rise(0.45)}
            className="mx-auto mt-6 max-w-full rounded-md bg-surface px-3 py-2 text-left"
          >
            <p className="text-micro text-fg-subtle">Requested path</p>
            <p className="break-all font-mono text-mono-block text-fg-muted">{pathname}</p>
          </motion.div>

          <motion.div
            {...rise(0.55)}
            className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"
          >
            <Link to="/" className={primaryButton}>
              Back to home
            </Link>
            <Link to="/signup" className={secondaryButton}>
              Get started
            </Link>
          </motion.div>
        </div>
      </main>
      <RedirectNotification />
    </div>
  );
};

export default NotFound;