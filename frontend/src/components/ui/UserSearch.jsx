/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Check, CircleAlert, Clock, ScanQrCode, Search, UserCheck, UserPlus, X } from "lucide-react";
import QrScannerModal from "./QrScannerModal";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;
const DEBOUNCE_MS = 300;
const EASE = [0.2, 0, 0, 1];
const ACTIONS = {
  friends: { icon: Check, label: "Already connected", disabled: true },
  pending_sent: { icon: Clock, label: "Request sent", disabled: true },
  pending_received: { icon: UserCheck, label: "This person sent you a request" },
  none: { icon: UserPlus, label: "Send connection request" },
};

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
  "Content-Type": "application/json",
});

const fetchRelation = async (id, signal) => {
  try {
    const res = await fetch(`${API_URL}/orbits/check-relationship/${id}`, { headers: authHeaders(), signal });
    return [id, res.ok ? (await res.json()).status : "none"];
  } catch {
    return [id, "none"];
  }
};

const ICON_BUTTON =
  "grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-fg-muted hover:bg-selected hover:text-fg";

const ResultAvatar = ({ user }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-selected text-label text-fg-muted">
      {user.avatar && !failed ? (
        <img src={user.avatar} alt="" className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        user.displayName?.charAt(0).toUpperCase()
      )}
    </span>
  );
};

const UserSearch = ({ onUserSelect }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [relations, setRelations] = useState({});
  const [sending, setSending] = useState({});
  const [toast, setToast] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const term = query.trim().replace(/^@/, "");
  const expanded = open && term.length >= 2;

  const notify = useCallback((message, type = "success") => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    setActiveIndex(-1);
    setResults([]);
    if (term.length < 2) {
      setStatus("idle");
      return;
    }
    setStatus("loading");
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/users/search?q=${encodeURIComponent(term)}`, {
          headers: authHeaders(),
          signal,
        });
        if (!res.ok) throw new Error(`Search failed: ${res.status}`);
        const users = (await res.json()).users || [];
        setResults(users);
        setStatus("done");
        const entries = await Promise.all(users.map((user) => fetchRelation(user.id, signal)));
        if (!signal.aborted) setRelations((previous) => ({ ...previous, ...Object.fromEntries(entries) }));
      } catch (error) {
        if (signal.aborted) return;
        console.error("Search error:", error);
        setStatus("error");
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, []);

  useEffect(() => {
    if (!toast || toast.type === "error") return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const clearSearch = () => {
    setQuery("");
    setOpen(false);
    setRelations({});
  };

  const openChat = (user) => {
    clearSearch();
    onUserSelect?.(user);
  };

  const sendRequest = async (user) => {
    if (sending[user.id]) return;
    setSending((previous) => ({ ...previous, [user.id]: true }));
    try {
      const res = await fetch(`${API_URL}/orbits/request`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ receiverId: user.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setRelations((previous) => ({ ...previous, [user.id]: "pending_sent" }));
        notify(`Request sent to ${user.displayName}`);
      } else {
        notify(data.message || "Couldn’t send the request. Try again.", "error");
      }
    } catch (error) {
      console.error("Connection request error:", error);
      notify("Couldn’t send the request. Check your connection.", "error");
    } finally {
      setSending((previous) => ({ ...previous, [user.id]: false }));
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!expanded || !results.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, -1));
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      openChat(results[activeIndex]);
    }
  };

  useEffect(() => {
    document.getElementById(`search-result-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const handleQrScan = useCallback(
    async (scannedId) => {
      try {
        const res = await fetch(`${API_URL}/users/search?q=${encodeURIComponent(scannedId)}`, {
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error(`Search failed: ${res.status}`);
        const users = (await res.json()).users || [];
        const exact = users.find((u) => u.eclipseId?.toLowerCase() === scannedId.toLowerCase());
        if (!exact) {
          notify(`No user found for @${scannedId}`, "error");
          return;
        }
        setQuery("");
        setOpen(false);
        setRelations({});
        onUserSelect?.(exact);
      } catch (error) {
        console.error("QR lookup error:", error);
        notify("Couldn’t look up that Eclipse ID. Scan it again.", "error");
      }
    },
    [notify, onUserSelect]
  );

  const closeScanner = useCallback(() => setScannerOpen(false), []);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={containerRef} className="relative font-sans">
        <label className="search-field">
          <Search size={16} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={expanded}
            aria-controls="user-search-results"
            aria-activedescendant={activeIndex >= 0 ? `search-result-${activeIndex}` : undefined}
            aria-label="Search by Eclipse ID"
            placeholder="Search by Eclipse ID"
            className="text-message"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
          />
          {query && (
            <button
              type="button"
              className={ICON_BUTTON}
              aria-label="Clear search"
              onClick={() => {
                clearSearch();
                inputRef.current?.focus();
              }}
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label="Scan QR code"
            title="Scan QR code"
            onClick={() => {
              setOpen(false);
              setScannerOpen(true);
            }}
          >
            <ScanQrCode size={16} strokeWidth={1.5} />
          </button>
        </label>

        <AnimatePresence>
          {expanded && (
            <motion.div
              id="user-search-results"
              className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-lg border border-line bg-elevated p-1 shadow-menu"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              {status === "loading" && (
                <div role="status" aria-label="Searching" className="space-y-3 p-2">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="flex items-center gap-3">
                      <div className="size-10 shrink-0 animate-pulse rounded-full bg-selected" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-1/2 animate-pulse rounded-md bg-selected" />
                        <div className="h-3 w-1/3 animate-pulse rounded-md bg-selected" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {status === "error" && (
                <p role="alert" className="p-4 text-center text-body text-fg-muted">
                  Couldn’t search. Check your connection and try again.
                </p>
              )}
              {status === "done" && !results.length && (
                <p className="wrap-break-word p-4 text-center text-body text-fg-muted">No results for “{term}”.</p>
              )}
              {status === "done" && results.length > 0 && (
                <ul>
                  {results.map((user, index) => {
                    const relation = relations[user.id];
                    const action = ACTIONS[relation] || ACTIONS.none;
                    const Icon = action.icon;
                    const busy = sending[user.id] || !relation;
                    return (
                      <motion.li
                        key={user.id}
                        id={`search-result-${index}`}
                        className="relative flex items-center gap-2 rounded-md pr-2"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index, 5) * 0.03, duration: 0.16 }}
                        onMouseEnter={() => setActiveIndex(index)}
                      >
                        {activeIndex === index && (
                          <motion.span
                            layoutId="search-highlight"
                            className="absolute inset-0 rounded-md bg-selected"
                            transition={{ duration: 0.12, ease: EASE }}
                          />
                        )}
                        <button type="button" className="relative flex min-w-0 flex-1 items-center cursor-pointer gap-3 rounded-md p-2 text-left" onClick={() => openChat(user)}>
                          <ResultAvatar user={user} />
                          <span className="min-w-0">
                            <span className="block truncate text-label">{user.displayName}</span>
                            <span className="block truncate font-mono text-mono text-fg-muted">@{user.eclipseId}</span>
                            {user.username && <span className="block truncate text-micro text-fg-muted">{user.username}</span>}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-md text-fg-muted hover:bg-hover hover:text-fg disabled:cursor-default disabled:opacity-40 pointer-coarse:size-11"
                          title={action.label}
                          aria-label={`${action.label}: ${user.displayName}`}
                          disabled={busy || action.disabled}
                          onClick={() => sendRequest(user)}
                        >
                          <Icon size={16} strokeWidth={1.5} className={busy ? "animate-pulse" : undefined} />
                        </button>
                      </motion.li>
                    );
                  })}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 font-sans md:bottom-4">
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.id}
                role={toast.type === "error" ? "alert" : "status"}
                className="pointer-events-auto flex w-full max-w-90 items-center gap-3 rounded-lg bg-(--toast-bg) px-3 py-2 text-body text-(--toast-text) shadow-menu"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.18, ease: EASE }}
              >
                {toast.type === "error" ? (
                  <CircleAlert size={16} strokeWidth={1.5} className="shrink-0" />
                ) : (
                  <Check size={16} strokeWidth={1.5} className="shrink-0" />
                )}
                <span className="min-w-0 flex-1 wrap-break-word">{toast.message}</span>
                <button
                  type="button"
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md"
                  aria-label="Dismiss"
                  onClick={() => setToast(null)}
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>,
        document.body
      )}
      <QrScannerModal
        isOpen={scannerOpen}
        onClose={closeScanner}
        onScan={handleQrScan}
      />
    </MotionConfig>
  );
};

export default UserSearch;