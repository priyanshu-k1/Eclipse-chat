/* eslint-disable react-refresh/only-export-components */
import { useEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';

const STYLE_ID = 'protected-content-style';
const HOST_ID = 'protected-content-notice-host';
const NOTICE_DURATION = 4500;
const SNIP_WINDOW_MS = 1000;
const CAPTURE_CODES = ['Digit3', 'Digit4', 'Digit5', 'KeyS'];
const MODIFIER_KEYS = ['Meta', 'Shift', 'OS'];

const STYLE_RULES = `
.protected-content,
.protected-content * {
  -webkit-user-select: none !important;
  user-select: none !important;
  -webkit-touch-callout: none !important;
  -webkit-user-drag: none !important;
}
.protected-content ::selection {
  background: transparent !important;
}
.protected-content[data-concealed="true"] * {
  visibility: hidden !important;
}
@media print {
  .protected-content {
    display: none !important;
  }
}
`;

const ensureStyle = () => {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const element = document.createElement('style');
  element.id = STYLE_ID;
  element.textContent = STYLE_RULES;
  document.head.appendChild(element);
};

ensureStyle();

const noticeListeners = new Set();
let noticeOpen = false;
let noticeTimer = null;
let noticeRoot = null;

const emitNotice = () => noticeListeners.forEach((listener) => listener());

const subscribeNotice = (listener) => {
  noticeListeners.add(listener);
  return () => noticeListeners.delete(listener);
};

const getNoticeSnapshot = () => noticeOpen;
const getNoticeServerSnapshot = () => false;

const closeNotice = () => {
  clearTimeout(noticeTimer);
  if (!noticeOpen) return;
  noticeOpen = false;
  emitNotice();
};

const EclipseMark = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <defs>
      <mask id="protected-notice-mark-mask">
        <rect width="24" height="24" fill="white" />
        <circle cx="15.5" cy="9" r="8" fill="black" />
      </mask>
    </defs>
    <circle cx="11.5" cy="12.5" r="9" fill="currentColor" mask="url(#protected-notice-mark-mask)" />
  </svg>
);

function ProtectionNotice() {
  const open = useSyncExternalStore(subscribeNotice, getNoticeSnapshot, getNoticeServerSnapshot);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') closeNotice();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="scrim z-9999999 grid place-items-center p-4 backdrop-blur-3xl"
      onClick={closeNotice}
    >
      <div
        role="alert"
        className="dialog anim-dialog text-center"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex justify-center text-accent">
          <EclipseMark size={32} />
        </div>
        <h2 className="text-title-2 text-fg">For your eyes only</h2>
        <p className="mt-2 text-body text-fg-muted">
          No screenshots, no saving. Capture attempts may be shared with your contact.
        </p>
        <p className="mx-auto mt-4 max-w-72 text-body text-fg">
          What is shared in private stays private.
        </p>
        <div className="dialog-actions justify-center">
          <button type="button" className="btn rounded-2xl bg-accent" onClick={closeNotice} autoFocus>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

const ensureNoticeHost = () => {
  if (noticeRoot || typeof document === 'undefined') return;
  let element = document.getElementById(HOST_ID);
  if (!element) {
    element = document.createElement('div');
    element.id = HOST_ID;
    document.body.appendChild(element);
  }
  noticeRoot = createRoot(element);
  noticeRoot.render(<ProtectionNotice />);
};

const showNotice = () => {
  ensureNoticeHost();
  noticeOpen = true;
  emitNotice();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(closeNotice, NOTICE_DURATION);
};

const listeners = new Set();
let away = false;
let timed = false;
let timer = null;
let snapshot = false;
let snipArmed = false;
let snipTimer = null;

const captureListeners = new Set();
const reportCapture = () => captureListeners.forEach((listener) => listener());

const disarmSnip = () => {
  clearTimeout(snipTimer);
  snipArmed = false;
};

const armSnip = () => {
  disarmSnip();
  snipArmed = true;
  snipTimer = setTimeout(disarmSnip, SNIP_WINDOW_MS);
};

const publish = () => {
  const next = away || timed;
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
};

const setAway = (value) => {
  away = value;
  publish();
};

const holdTemporarily = (duration) => {
  timed = true;
  publish();
  clearTimeout(timer);
  timer = setTimeout(() => {
    timed = false;
    publish();
  }, duration);
};

const clearClipboard = () => {
  navigator.clipboard?.writeText(' ').catch(() => undefined);
};

const handleBlur = () => {
  if (snipArmed) {
    disarmSnip();
    reportCapture();
  }
  setAway(true);
};
const handleFocus = () => setAway(document.visibilityState === 'hidden');
const handleVisibility = () =>
  setAway(document.visibilityState === 'hidden' || !document.hasFocus());

const handleBeforePrint = () => {
  holdTemporarily(4000);
  showNotice();
  reportCapture();
};

const handleKeyDown = (event) => {
  const key = event.key;
  const lower = typeof key === 'string' ? key.toLowerCase() : '';
  if (!MODIFIER_KEYS.includes(key)) disarmSnip();
  if (key === 'PrintScreen') {
    holdTemporarily(2500);
    clearClipboard();
    showNotice();
    reportCapture();
    return;
  }
  if (event.metaKey && event.shiftKey) {
    holdTemporarily(2500);
    showNotice();
    if (CAPTURE_CODES.includes(event.code)) reportCapture();
    else if (MODIFIER_KEYS.includes(key)) armSnip();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && (lower === 'p' || lower === 's')) {
    event.preventDefault();
    holdTemporarily(2500);
    showNotice();
    reportCapture();
  }
};

const handleKeyUp = (event) => {
  if (event.key === 'PrintScreen') {
    holdTemporarily(2500);
    clearClipboard();
    showNotice();
    reportCapture();
  }
};

const install = () => {
  away = document.visibilityState === 'hidden' || !document.hasFocus();
  snapshot = away || timed;
  window.addEventListener('blur', handleBlur);
  window.addEventListener('focus', handleFocus);
  window.addEventListener('pagehide', handleBlur);
  window.addEventListener('pageshow', handleVisibility);
  window.addEventListener('beforeprint', handleBeforePrint);
  document.addEventListener('visibilitychange', handleVisibility);
  document.addEventListener('keydown', handleKeyDown, true);
  document.addEventListener('keyup', handleKeyUp, true);
};

const uninstall = () => {
  window.removeEventListener('blur', handleBlur);
  window.removeEventListener('focus', handleFocus);
  window.removeEventListener('pagehide', handleBlur);
  window.removeEventListener('pageshow', handleVisibility);
  window.removeEventListener('beforeprint', handleBeforePrint);
  document.removeEventListener('visibilitychange', handleVisibility);
  document.removeEventListener('keydown', handleKeyDown, true);
  document.removeEventListener('keyup', handleKeyUp, true);
  clearTimeout(timer);
  disarmSnip();
  timed = false;
  away = false;
  snapshot = false;
};

const subscribe = (listener) => {
  ensureStyle();
  listeners.add(listener);
  if (listeners.size === 1) install();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) uninstall();
  };
};

const getSnapshot = () => snapshot;
const getServerSnapshot = () => false;

export const onCaptureAttempt = (listener) => {
  captureListeners.add(listener);
  const release = subscribe(() => {});
  return () => {
    captureListeners.delete(listener);
    release();
  };
};

const ProtectedContent = ({ children, className = '', style, containerRef, notifyOnContextMenu = true, ...rest }) => {
  const concealed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const block = (event) => {
    event.preventDefault();
    showNotice();
  };
  const blockContextMenu = (event) => {
    event.preventDefault();
    if (notifyOnContextMenu) showNotice();
  };

  return (
    <div
      {...rest}
      ref={containerRef}
      className={`protected-content ${className}`}
      style={style}
      data-concealed={concealed}
      draggable={false}
      onContextMenu={blockContextMenu}
      onDragStart={block}
      onDrop={block}
      onCopy={block}
      onCut={block}
    >
      {children}
    </div>
  );
};

export default ProtectedContent;