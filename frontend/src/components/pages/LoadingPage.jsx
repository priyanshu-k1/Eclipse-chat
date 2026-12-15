import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CircleAlert, Clock } from "lucide-react";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;
const MIN_SPLASH_MS = 900;
const EASE = [0.22, 0.8, 0.28, 1];

const primaryButton =
  "inline-flex h-11 items-center justify-center rounded-lg bg-accent-solid px-5 text-[15px] font-medium text-on-accent transition-colors hover:bg-accent-solid-hover active:brightness-95";

const secondaryButton =
  "inline-flex h-11 items-center justify-center rounded-lg bg-selected px-5 text-[15px] font-medium text-fg transition-colors hover:bg-[color-mix(in_oklab,var(--selected)_88%,var(--text)_12%)]";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const EclipseLoader = () => (
  <svg width="136" height="136" viewBox="0 0 24 24" className="text-accent" aria-hidden="true">
    <defs>
      <mask id="loader-mask">
        <rect width="24" height="24" fill="white" />
        <circle className="brand-loader-occluder" cx="12" cy="12" r="9" fill="black" />
      </mask>
    </defs>
    <circle cx="12" cy="12" r="9" fill="currentColor" mask="url(#loader-mask)" />
  </svg>
);

const NoticeModal = ({ notice, onLogin, onRetry, onExit }) => {
  const dialogRef = useRef(null);
  const expired = notice === "expired";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (notice && !dialog.open) dialog.showModal();
    if (!notice && dialog.open) dialog.close();
  }, [notice]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => e.preventDefault()}
      aria-labelledby="notice-title"
      aria-describedby="notice-message"
      className="modal modal-bottom bg-scrim! sm:modal-middle"
    >
      <div className="modal-box max-w-sm rounded-b-none! rounded-t-xl! border border-line bg-elevated! p-6 text-fg shadow-dialog sm:rounded-xl!">
        <span
          className={`grid size-10 place-items-center rounded-full ${
            expired ? "bg-selected text-fg" : "bg-danger-soft text-danger"
          }`}
        >
          {expired ? (
            <Clock size={20} strokeWidth={1.5} />
          ) : (
            <CircleAlert size={20} strokeWidth={1.5} />
          )}
        </span>

        <h3 id="notice-title" className="mt-4 text-title-2">
          {expired ? "Session expired" : "Can't reach Eclipse"}
        </h3>
        <p id="notice-message" className="mt-2 text-body text-fg-muted">
          {expired
            ? "For your security, you've been signed out. Log in again to continue."
            : "Check your connection and try again. You're still signed in on this device."}
        </p>

        <div className="modal-action mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {expired ? (
            <button type="button" onClick={onLogin} className={`${primaryButton} w-full sm:w-auto`}>
              Log in
            </button>
          ) : (
            <>
              <button type="button" onClick={onExit} className={`${secondaryButton} w-full sm:w-auto`}>
                Go to start
              </button>
              <button type="button" onClick={onRetry} className={`${primaryButton} w-full sm:w-auto`}>
                Try again
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
};

const LoadingPage = () => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [status, setStatus] = useState("Checking your session");
  const [notice, setNotice] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const run = async () => {
      setNotice(null);
      setStatus("Checking your session");

      const token = localStorage.getItem("token");

      if (!token) {
        await wait(MIN_SPLASH_MS);
        if (!cancelled) navigate("/welcome", { replace: true });
        return;
      }

      try {
        const [res] = await Promise.all([
          fetch(`${API_URL}/auth/verify`, {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            signal: controller.signal,
          }),
          wait(MIN_SPLASH_MS),
        ]);

        if (cancelled) return;

        if (res.ok) {
          setStatus("Opening your chats");
          await wait(2000);
          if (!cancelled) navigate("/chats", { replace: true });
          return;
        }

        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("token");
          setNotice("expired");
          return;
        }

        setNotice("error");
      } catch (err) {
        if (cancelled || err.name === "AbortError") return;
        console.error("Session check failed:", err);
        setNotice("error");
      }
    };

    run();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [navigate, attempt]);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-bg px-5 text-fg">
      <motion.div
        initial={{ opacity: 0, y: reduce ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="flex flex-col items-center"
      >
        <EclipseLoader />
        <p className="mt-6 text-2xl font-semibold tracking-[-0.01em]">Eclipse Chat</p>

        <div className="relative mt-2 h-5 w-64 text-center" role="status" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={status}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 text-caption text-fg-muted text-xl"
            >
              {status}
            </motion.p>
          </AnimatePresence>
        </div>
      </motion.div>

      <NoticeModal
        notice={notice}
        onLogin={() => navigate("/login", { replace: true })}
        onRetry={() => setAttempt((a) => a + 1)}
        onExit={() => navigate("/welcome", { replace: true })}
      />
    </div>
  );
};

export default LoadingPage;