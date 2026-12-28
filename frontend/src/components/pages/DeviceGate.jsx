import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Check, CircleAlert, Copy, Download } from "lucide-react";
import { DeviceContext, DeviceError, deviceManager, onDeviceEvent } from "../../crypto/index.js";

import ResetKeysForm from "../ui/ResetKeysForm";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;

const buttonBase =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-5 text-[0.9375rem] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40";
const primaryButton = `${buttonBase} bg-accent-solid text-on-accent hover:bg-accent-solid-hover active:bg-[color-mix(in_oklab,var(--accent-solid)_88%,black)]`;
const secondaryButton = `${buttonBase} bg-selected text-fg hover:bg-[color-mix(in_oklab,var(--selected)_90%,var(--text)_10%)] active:bg-[color-mix(in_oklab,var(--selected)_82%,var(--text)_18%)]`;
const ghostButton = `${buttonBase} text-fg-muted hover:bg-hover hover:text-fg active:bg-selected`;
const panelClass = "mt-6 overflow-hidden rounded-lg bg-surface";
const codeClass = "px-4 py-6 text-center font-mono text-fg tabular-nums";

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

const BrandMark = ({ size = 32, loading = false }) => {
  const maskId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 text-accent ${loading ? "brand-loader" : ""}`}
    >
      <mask id={maskId}>
        <rect width="24" height="24" fill="white" />
        <circle className={loading ? "brand-loader-occluder" : undefined} cx="15.5" cy="9" r="8" fill="black" />
      </mask>
      <circle cx="11.5" cy="12.5" r="9" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
};

const Enter = ({ className, children }) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduceMotion ? 0 : 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.18, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  );
};

const Shell = ({ mark = <BrandMark />, title, children }) => (
  <main className="flex min-h-dvh flex-col items-center overflow-y-auto bg-bg px-4 py-8 text-fg md:px-6">
    <Enter className="my-auto w-full max-w-md">
      {mark}
      <h1 className="mt-5 text-title-1">{title}</h1>
      {children}
    </Enter>
  </main>
);

const ErrorLine = ({ children }) => (
  <div role="alert" className="mt-4 flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2.5 text-body text-fg">
    <CircleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
    <span>{children}</span>
  </div>
);

const Checking = () => (
  <main className="flex min-h-dvh items-center justify-center bg-bg px-4 text-fg">
    <Enter className="flex max-w-xs flex-col items-center text-center">
      <BrandMark size={48} loading />
      <div role="status">
        <h1 className="mt-6 text-title-3">Securing this device</h1>
        <p className="mt-1 text-body text-fg-muted">Setting up your encryption keys. This only takes a moment.</p>
      </div>
    </Enter>
  </main>
);

const RecoveryCodeStep = ({ ctx, token, onDone, onLogout }) => {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copyError, setCopyError] = useState("");
  const codeGroups = ctx.recoveryCode.split(/(?<=-)/);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ctx.recoveryCode);
      setCopied(true);
      setCopyError("");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError("Couldn't copy. Select the code and copy it manually.");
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
    <Shell title="Save your recovery code">
      <p className="mt-2 text-body text-fg-muted">
        This code is the only way to restore your account's keys if you lose every device. Eclipse can't recover it for
        you.
      </p>

      <div className={panelClass}>
        <div role="group" aria-label="Recovery code">
          <p className={`${codeClass} select-all! text-[1.0625rem] leading-8 tracking-wider **:select-all!`}>
            <span className="inline-block max-w-[22ch]">
              {codeGroups.map((group, index) => (
                <span key={index} className={codeGroups.length > 1 ? "inline-block" : "break-all"}>
                  {group}
                </span>
              ))}
            </span>
          </p>
        </div>
        <div className="flex gap-1 border-t border-line p-1">
          <button type="button" onClick={copy} className={`${ghostButton} flex-1`}>
            {copied ? <Check size={16} strokeWidth={1.5} aria-hidden="true" /> : <Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
            <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          </button>
          <button type="button" onClick={download} className={`${ghostButton} flex-1`}>
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            Download
          </button>
        </div>
      </div>

      {copyError && <ErrorLine>{copyError}</ErrorLine>}

      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-body">
        <input
          type="checkbox"
          className="checkbox checkbox-sm rounded-sm border-control checked:border-accent-solid checked:bg-accent-solid checked:text-on-accent"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
          disabled={busy}
        />
        <span>I've saved this code somewhere safe.</span>
      </label>

      {error && <ErrorLine>{error}</ErrorLine>}

      <button type="button" onClick={submit} disabled={!saved || busy} className={`${primaryButton} mt-4 w-full`}>
        {busy ? "Finishing setup\u2026" : error ? "Try again" : "Continue"}
      </button>
      <button type="button" onClick={onLogout} disabled={busy} className={`${ghostButton} mt-2 w-full`}>
        Log out
      </button>
    </Shell>
  );
};

const AwaitingStep = ({ ctx, token, onReady, onRestart, onRecover, onReset, onLogout }) => {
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
        Open Eclipse on a device you're already signed in on, go to{" "}
        <strong className="font-medium text-fg">Account &rarr; Devices &amp; encryption</strong>, and check that it shows
        this code.
      </p>

      <div className={panelClass}>
        <div role="group" aria-label="Safety code">
          <p className={`${codeClass} px-2! text-[clamp(1rem,5vw,1.375rem)] leading-8 tracking-wider`}>{ctx.safety}</p>
        </div>
        <p className="flex items-center justify-center gap-2 border-t border-line px-4 py-3 text-caption text-fg-muted" role="status">
          <BrandMark size={16} loading />
          Waiting for approval&hellip;
        </p>
      </div>

      <p className="mt-3 text-caption text-fg-muted">
        Approve only if the codes match exactly. If they don't, don't approve, and log out here.
      </p>

      <div className="mt-6 flex flex-col gap-2">
        <button type="button" onClick={onRecover} className={`${secondaryButton} w-full`}>
          Use recovery code
        </button>
        <button type="button" onClick={onReset} className={`${ghostButton} w-full`}>
          Reset my encryption
        </button>
        <button type="button" onClick={onLogout} className={`${ghostButton} w-full`}>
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
    <Shell title="Use your recovery code">
      <p className="mt-2 text-body text-fg-muted">
        Enter the recovery code you saved when you set up Eclipse. This restores your keys on this device.
      </p>
      <form onSubmit={submit} className="mt-6">
        <label htmlFor="recovery-code" className="field-label">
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
          aria-describedby={error ? "recovery-code-error" : undefined}
          className="field h-11 select-text! font-mono text-[1rem] uppercase tracking-wider"
        />
        {error && (
          <p id="recovery-code-error" role="alert" className="field-error">
            <CircleAlert size={16} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        <button type="submit" disabled={busy || !code.trim()} className={`${primaryButton} mt-6 w-full`}>
          {busy ? "Restoring\u2026" : "Restore"}
        </button>
        <button type="button" onClick={onBack} disabled={busy} className={`${ghostButton} mt-2 w-full`}>
          Back
        </button>
      </form>
    </Shell>
  );
};

const PromoteStep = ({ ctx, token, onDone }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const promote = async () => {
    setBusy(true);
    setError("");
    try {
      await deviceManager.promoteDevice(token, ctx.deviceId);
      onDone({ ...ctx, isPrimary: true });
    } catch (err) {
      setError(errorCopy(err).message);
      setBusy(false);
    }
  };

  return (
    <Shell title="Make this your primary device?">
      <p className="mt-2 text-body text-fg-muted">
        Your keys are restored. The primary device manages your recovery code and can't be removed by your other
        devices. Your current primary becomes a normal linked device.
      </p>
      {error && <ErrorLine>{error}</ErrorLine>}
      <button type="button" onClick={promote} disabled={busy} className={`${primaryButton} mt-6 w-full`}>
        {busy ? "Updating\u2026" : "Make primary"}
      </button>
      <button type="button" onClick={() => onDone(ctx)} disabled={busy} className={`${ghostButton} mt-2 w-full`}>
        Not now
      </button>
    </Shell>
  );
};

const FailedStep = ({ error, onRetry, onLogout }) => {
  const { message, canRetry } = errorCopy(error);
  return (
    <Shell
      mark={<CircleAlert size={32} strokeWidth={1.5} className="text-danger" aria-hidden="true" />}
      title="Couldn't secure this device"
    >
      <p role="alert" className="mt-2 text-body text-fg-muted">
        {message}
      </p>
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

const RemovedStep = ({ onLogin }) => (
  <Shell title="This device was removed from your account">
    <p role="alert" className="mt-2 text-body text-fg-muted">
      Its encryption keys and chat history have been erased from this browser.
    </p>
    <button type="button" onClick={onLogin} className={`${primaryButton} mt-6 w-full`}>
      Log in
    </button>
  </Shell>
);

const DeviceGate = ({ children }) => {
  const navigate = useNavigate();
  const [token] = useState(() => localStorage.getItem("token"));
  const [view, setView] = useState(CHECKING);
  const [attempt, setAttempt] = useState(0);
  const deviceIdRef = useRef(null);
  const removingRef = useRef(false);

  useEffect(() => {
    deviceIdRef.current = view.ctx?.deviceId || null;
  }, [view]);

  useEffect(() => {
    if (!token) return undefined;
    return onDeviceEvent("removed", async ({ deviceId }) => {
      if (removingRef.current) return;
      if (deviceId && deviceIdRef.current && deviceId !== deviceIdRef.current) return;
      removingRef.current = true;
      try {
        await deviceManager.handleRemoved(token, deviceId || deviceIdRef.current);
        if (localStorage.getItem("token") === token) localStorage.removeItem("token");
        setView({ name: "removed" });
      } catch (error) {
        removingRef.current = false;
        setView({ name: "failed", error });
      }
    });
  }, [token]);

  const logout = async () => {
    await fetch(`${API_URL}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  const retry = useCallback(() => {
    setView(CHECKING);
    setAttempt((a) => a + 1);
  }, []);

  useEffect(() => {
    if (!token || view.name !== "ready") return undefined;
    return onDeviceEvent("devices", async () => {
      const pending = await deviceManager.needsApproval(token).catch(() => false);
      if (pending) retry();
    });
  }, [token, view.name, retry]);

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
        if (!cancelled && !removingRef.current) setView({ name: "failed", error });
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
          onReset={() => setView({ name: "reset", ctx: view.ctx })}
          onLogout={logout}
        />
      );
    case "reset":
      return (
        <Shell title="Reset your encryption">
          <ResetKeysForm mode="reset" onDone={retry} onCancel={() => setView({ name: "awaiting", ctx: view.ctx })} />
        </Shell>
      );
    case "recover":
      return (
        <RecoverStep
          ctx={view.ctx}
          token={token}
          onReady={(ctx) => setView({ name: "promote", ctx })}
          onBack={() => setView({ name: "awaiting", ctx: view.ctx })}
        />
      );
    case "promote":
      return <PromoteStep ctx={view.ctx} token={token} onDone={show} />;
    case "removed":
      return <RemovedStep onLogin={() => navigate("/login", { replace: true })} />;
    case "failed":
      return <FailedStep error={view.error} onRetry={retry} onLogout={logout} />;
    default:
      return <Checking />;
  }
};

export default DeviceGate;