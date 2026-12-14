import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Check, CircleAlert, Copy, Download, KeyRound, ShieldCheck } from "lucide-react";
import { DeviceContext, DeviceError, deviceManager } from "../../crypto/index.js";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-accent-solid px-5 text-[15px] font-medium text-on-accent transition-colors hover:bg-accent-solid-hover active:brightness-95 disabled:pointer-events-none disabled:opacity-60";
const secondaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-selected px-5 text-[15px] font-medium text-fg transition-colors hover:bg-[color-mix(in_oklab,var(--selected)_88%,var(--text)_12%)] disabled:pointer-events-none disabled:opacity-60";
const inputClass =
  "h-11 w-full rounded-md border border-control bg-surface px-3 font-mono text-[16px] uppercase tracking-wider text-fg outline-none transition-colors placeholder:text-fg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50 aria-[invalid=true]:border-danger sm:text-[15px]";

const CHECKING = { name: "checking" };

const errorCopy = (error) => {
  if (error instanceof DeviceError) {
    if (error.type === "session_mismatch" || error.type === "bad_token") {
      return { message: error.message, canRetry: false };
    }
    return { message: error.message, canRetry: true };
  }
  if (error?.message === "crypto_worker_failed") {
    return {
      message: "Your browser couldn't start the encryption module. Update your browser or try a different one.",
      canRetry: true,
    };
  }
  if (error?.status === 401 || error?.status === 403) {
    return { message: "Your session is no longer valid. Please sign in again.", canRetry: false };
  }
  if (error?.status) {
    return { message: error.message || "Something went wrong on our side. Please try again.", canRetry: true };
  }
  return { message: "Couldn't reach Eclipse. Check your connection and try again.", canRetry: true };
};

const Shell = ({ icon: Icon = ShieldCheck, title, children }) => (
  <div className="flex min-h-svh flex-col items-center justify-center bg-bg px-5 py-10 text-fg">
    <div className="w-full max-w-md">
      <span className="grid size-10 place-items-center rounded-full bg-selected text-fg">
        <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-title-2">{title}</h1>
      {children}
    </div>
  </div>
);

const ErrorLine = ({ children }) => (
  <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg bg-danger-soft px-3.5 py-3 text-body text-fg">
    <CircleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
    <span>{children}</span>
  </div>
);

const Checking = () => (
  <Shell title="Securing this device">
    <p className="mt-2 flex items-center gap-3 text-body text-fg-muted" role="status" aria-live="polite">
      <span className="loading loading-spinner loading-sm" aria-hidden="true" />
      Setting up your encryption keys. This only takes a moment.
    </p>
  </Shell>
);

const RecoveryCodeStep = ({ ctx, token, onDone, onLogout }) => {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ctx.recoveryCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy. Select the code and copy it manually.");
    }
  };

  const download = () => {
    const text = `Eclipse Chat recovery code\n\n${ctx.recoveryCode}\n\nKeep this somewhere safe and private. It restores your encryption keys if you lose all your devices. Eclipse cannot recover it for you.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "eclipse-recovery-code.txt" });
    link.click();
    URL.revokeObjectURL(url);
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      onDone(await deviceManager.completeFirstDevice(token, ctx));
    } catch (err) {
      setError(errorCopy(err).message);
      setBusy(false);
    }
  };

  return (
    <Shell icon={KeyRound} title="Save your recovery code">
      <p className="mt-2 text-body text-fg-muted">
        Your messages are locked with keys that live only on your devices. If you lose them all, this code is the only
        way to get your account's keys back. Eclipse can't recover it for you.
      </p>

      <p
        className="mt-5 select-all break-all rounded-lg border border-line bg-surface p-4 text-center font-mono text-[17px] leading-7 tracking-wider text-fg"
        aria-label="Recovery code"
      >
        {ctx.recoveryCode}
      </p>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={copy} className={`${secondaryButton} flex-1`}>
          {copied ? <Check size={16} strokeWidth={1.5} aria-hidden="true" /> : <Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={download} className={`${secondaryButton} flex-1`}>
          <Download size={16} strokeWidth={1.5} aria-hidden="true" />
          Download
        </button>
      </div>

      <label className="mt-5 flex cursor-pointer items-start gap-3 text-body">
        <input
          type="checkbox"
          className="checkbox checkbox-sm mt-0.5"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
          disabled={busy}
        />
        <span>I've saved this code somewhere safe.</span>
      </label>

      {error && <ErrorLine>{error}</ErrorLine>}

      <button type="button" onClick={submit} disabled={!saved || busy} className={`${primaryButton} mt-5 w-full`}>
        {busy ? "Finishing setup\u2026" : error ? "Try again" : "Continue"}
      </button>
      <button type="button" onClick={onLogout} disabled={busy} className="mt-3 w-full text-body text-fg-muted hover:text-fg">
        Log out
      </button>
    </Shell>
  );
};

const AwaitingStep = ({ ctx, token, onReady, onRestart, onRecover, onLogout }) => {
  useEffect(() => {
    let stopped = false;
    let timer;

    const poll = async () => {
      try {
        const ready = await deviceManager.checkApproval(token, ctx);
        if (stopped) return;
        if (ready) {
          onReady(ready);
          return;
        }
      } catch (err) {
        if (stopped) return;
        if (err instanceof DeviceError && err.type === "device_removed") {
          onRestart();
          return;
        }
        // Network hiccup: keep waiting.
      }
      timer = setTimeout(poll, 3000);
    };
    timer = setTimeout(poll, 3000);

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [ctx, token, onReady, onRestart]);

  return (
    <Shell title="Approve this device">
      <p className="mt-2 text-body text-fg-muted">
        Open Eclipse on a device you're already signed in on, go to <strong className="font-medium text-fg">Account &rarr;
        Devices &amp; encryption</strong>, and check that it shows this code.
      </p>

      <p
        className="mt-5 rounded-lg border border-line bg-surface p-4 text-center font-mono text-[22px] leading-8 tracking-[0.12em] text-fg"
        aria-label="Safety code"
      >
        {ctx.safety}
      </p>
      <p className="mt-3 text-caption text-fg-muted">
        Only approve if the codes match exactly. If they don't, don't approve and sign out here.
      </p>

      <p className="mt-6 flex items-center gap-3 text-body text-fg-muted" role="status" aria-live="polite">
        <span className="loading loading-spinner loading-sm" aria-hidden="true" />
        Waiting for approval&hellip;
      </p>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={onRecover} className={`${secondaryButton} flex-1`}>
          Use recovery code
        </button>
        <button type="button" onClick={onLogout} className={`${secondaryButton} flex-1`}>
          Log out
        </button>
      </div>
    </Shell>
  );
};

const RecoverStep = ({ ctx, token, onReady, onBack }) => {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (busy || !code.trim()) return;
    setBusy(true);
    setError("");
    try {
      onReady(await deviceManager.recoverWithCode(token, ctx, code));
    } catch (err) {
      setError(
        err instanceof DeviceError && ["wrong_code", "no_backup", "backup_mismatch"].includes(err.type)
          ? err.message
          : errorCopy(err).message
      );
      setBusy(false);
    }
  };

  return (
    <Shell icon={KeyRound} title="Use your recovery code">
      <p className="mt-2 text-body text-fg-muted">
        Enter the recovery code you saved when you set up Eclipse. This restores your keys on this device.
      </p>
      <form onSubmit={submit} className="mt-5">
        <label htmlFor="recovery-code" className="mb-1.5 block text-label">
          Recovery code
        </label>
        <input
          id="recovery-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (error) setError("");
          }}
          placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={busy}
          aria-invalid={error ? "true" : undefined}
          className={inputClass}
        />
        {error && <ErrorLine>{error}</ErrorLine>}
        <button type="submit" disabled={busy || !code.trim()} className={`${primaryButton} mt-5 w-full`}>
          {busy ? "Restoring\u2026" : "Restore"}
        </button>
        <button type="button" onClick={onBack} disabled={busy} className="mt-3 w-full text-body text-fg-muted hover:text-fg">
          Back
        </button>
      </form>
    </Shell>
  );
};

const FailedStep = ({ error, onRetry, onLogout }) => {
  const { message, canRetry } = errorCopy(error);
  return (
    <Shell icon={CircleAlert} title="Couldn't secure this device">
      <p className="mt-2 text-body text-fg-muted">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onLogout} className={`${secondaryButton} w-full sm:w-auto`}>
          Log out
        </button>
        {canRetry && (
          <button type="button" onClick={onRetry} className={`${primaryButton} w-full sm:w-auto`}>
            Try again
          </button>
        )}
      </div>
    </Shell>
  );
};

/**
 * Wrap anything that needs working encryption. It makes sure this browser has an
 * approved device before rendering its children, and walks the user through
 * first-time setup, linking a new device, or recovery.
 */
const DeviceGate = ({ children }) => {
  const navigate = useNavigate();
  const [token] = useState(() => localStorage.getItem("token"));
  const [view, setView] = useState(CHECKING);
  const [attempt, setAttempt] = useState(0);

  const logout = async () => {
    try {
      await fetch(`${API_URL}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    } catch {
      // Best effort. The token is dropped locally either way.
    }
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  const retry = useCallback(() => {
    setView(CHECKING);
    setAttempt((a) => a + 1);
  }, []);

  const show = useCallback((ctx) => {
    if (ctx.phase === "ready") setView({ name: "ready", ctx });
    else if (ctx.phase === "first_device") setView({ name: "first", ctx });
    else setView({ name: "awaiting", ctx });
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    deviceManager
      .ensureDevice(token)
      .then((ctx) => {
        if (!cancelled) show(ctx);
      })
      .catch((error) => {
        if (!cancelled) setView({ name: "failed", error });
      });
    return () => {
      cancelled = true;
    };
  }, [token, attempt, show]);

  if (!token) return <Navigate to="/login" replace />;

  switch (view.name) {
    case "ready":
      return <DeviceContext.Provider value={view.ctx}>{children}</DeviceContext.Provider>;
    case "first":
      return <RecoveryCodeStep ctx={view.ctx} token={token} onDone={show} onLogout={logout} />;
    case "awaiting":
      return (
        <AwaitingStep
          ctx={view.ctx}
          token={token}
          onReady={show}
          onRestart={retry}
          onRecover={() => setView({ name: "recover", ctx: view.ctx })}
          onLogout={logout}
        />
      );
    case "recover":
      return (
        <RecoverStep ctx={view.ctx} token={token} onReady={show} onBack={() => setView({ name: "awaiting", ctx: view.ctx })} />
      );
    case "failed":
      return <FailedStep error={view.error} onRetry={retry} onLogout={logout} />;
    default:
      return <Checking />;
  }
};

export default DeviceGate;
