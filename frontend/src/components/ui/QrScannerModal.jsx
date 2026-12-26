import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Html5Qrcode } from "html5-qrcode";
import { CameraOff, X } from "lucide-react";
import { extractEclipseId } from "../../utils/eclipseLink";

const describeError = (error) => {
  const text = `${error?.name || ""} ${error?.message || error}`;
  if (!window.isSecureContext) return "The camera only works over HTTPS or on localhost.";
  if (text.includes("NotAllowedError")) return "Camera access is blocked. Allow it in your browser’s site settings, then try again.";
  if (text.includes("NotFoundError")) return "No camera was found on this device.";
  if (text.includes("NotReadableError")) return "The camera is in use by another app. Close it, then try again.";
  return "Couldn’t start the camera. Try again.";
};

const scanBox = (width, height) => {
  const size = Math.max(50, Math.floor(Math.min(width, height) * 0.7));
  return { width: size, height: size };
};

const ScannerDialog = ({ onClose, onScan }) => {
  const viewRef = useRef(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const callbacks = useRef({ onClose, onScan });
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("starting");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");

  useEffect(() => {
    callbacks.current = { onClose, onScan };
  }, [onClose, onScan]);

  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  useLayoutEffect(() => {
    const host = document.createElement("div");
    host.id = `qr-reader-${crypto.randomUUID?.() ?? Date.now()}`;
    host.className = "w-full";
    viewRef.current.append(host);

    const scanner = new Html5Qrcode(host.id);
    let cancelled = false;
    let handled = false;

    const handleDecode = (text) => {
      if (cancelled || handled) return;
      const id = extractEclipseId(text);
      if (!id) {
        setHint("That isn’t an Eclipse QR code.");
        return;
      }
      handled = true;
      const { onClose: close, onScan: scan } = callbacks.current;
      close?.();
      scan?.(id);
    };

    const started = Promise.resolve().then(() => {
      if (cancelled) return;
      return scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: scanBox }, handleDecode, () => {});
    });

    started.then(
      () => {
        if (!cancelled) setStatus("scanning");
      },
      (err) => {
        if (cancelled) return;
        console.error("QR scanner error:", err);
        setError(describeError(err));
        setStatus("error");
      }
    );

    return () => {
      cancelled = true;
      host.style.cssText = "position:fixed;left:-9999px;top:0;width:300px;";
      document.body.append(host);
      started
        .then(() => scanner.stop())
        .catch(() => {})
        .finally(() => host.remove());
    };
  }, [attempt]);

  const retry = () => {
    setError("");
    setHint("");
    setStatus("starting");
    setAttempt((value) => value + 1);
    closeRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose?.();
      return;
    }
    if (event.key !== "Tab") return;
    const buttons = [...dialogRef.current.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement);
    const next = (index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus();
  };

  return (
    <div
      className="scrim z-1200 flex items-end justify-center sm:items-center sm:p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-scanner-title"
        onKeyDown={handleKeyDown}
        className="dialog anim-dialog max-h-[90dvh] overflow-y-auto font-sans text-fg max-sm:w-full max-sm:rounded-b-none max-sm:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="qr-scanner-title" className="text-title-2">Scan to add to <span className="text-accent">orbit</span></h2>
          <button
            ref={closeRef}
            type="button"
            className="grid size-9 cursor-pointer place-items-center rounded-md text-fg-muted hover:bg-selected hover:text-fg pointer-coarse:size-11"
            onClick={onClose}
            aria-label="Close scanner"
          >
            <X size={20} strokeWidth={1.5} />
          </button>
        </div>

        <div className={error ? "hidden" : "relative min-h-64 overflow-hidden rounded-lg bg-black"}>
          <div ref={viewRef} />
          {status === "starting" && (
            <p role="status" className="absolute inset-0 grid animate-pulse place-items-center text-body text-white">
              Starting camera…
            </p>
          )}
        </div>

        {error && (
          <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg bg-bg p-6 text-center">
            <CameraOff size={24} strokeWidth={1.5} className="text-fg-muted" aria-hidden="true" />
            <p className="text-body text-fg-muted">{error}</p>
            <button type="button" className="btn border-0 bg-selected text-fg" onClick={retry}>
              Try again
            </button>
          </div>
        )}

        <p role="status" className="mt-3 text-center text-caption text-fg-muted">
          {hint || "Point your camera at someone’s Eclipse QR code."}
        </p>
      </div>
    </div>
  );
};

const QrScannerModal = ({ isOpen, onClose, onScan }) =>
  isOpen ? createPortal(<ScannerDialog onClose={onClose} onScan={onScan} />, document.body) : null;

export default QrScannerModal;