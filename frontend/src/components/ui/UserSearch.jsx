/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Check, CircleAlert, Clock, Search, UserCheck, UserPlus, X } from "lucide-react";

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

const ResultAvatar = ({ user }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className="avatar avatar-placeholder">
      <div className="w-10 rounded-full bg-selected">
        {user.avatar && !failed ? (
          <img src={user.avatar} alt="" onError={() => setFailed(true)} />
        ) : (
          <span className="text-sm font-medium">{user.displayName?.charAt(0).toUpperCase()}</span>
        )}
      </div>
    </div>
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
  const containerRef = useRef(null);
  const term = query.trim();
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
        notify("Couldn’t search. Try again.", "error");
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, notify]);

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

  return (
    <MotionConfig reducedMotion="user">
      <div ref={containerRef} className="relative font-sans">
        <label className="input w-full rounded-xl border-line bg-base-100 focus-within:border-copper ">
          <Search size={16} strokeWidth={1.5} className="text-muted" />
          <input
            type="text"
            role="combobox"
            aria-expanded={expanded}
            aria-controls="user-search-results"
            aria-activedescendant={activeIndex >= 0 ? `search-result-${activeIndex}` : undefined}
            aria-label="Search by Eclipse ID"
            placeholder="Search by Eclipse ID"
            className ="focus:outline-none focus:ring-0"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
          />
          <AnimatePresence>
            {query && (
              <motion.button
                type="button"
                className="btn btn-ghost btn-xs btn-square rounded-lg"
                aria-label="Clear search"
                onClick={clearSearch}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
              >
                <X size={14} strokeWidth={1.5} />
              </motion.button>
            )}
          </AnimatePresence>
        </label>

        <AnimatePresence>
          {expanded && (
            <motion.div
              id="user-search-results"
              className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-line bg-elevated p-1.5 shadow-lg"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              {status === "loading" && (
                <div role="status" aria-label="Searching" className="space-y-3 p-2">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="flex items-center gap-3">
                      <div className="skeleton h-10 w-10 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <div className="skeleton h-3 w-1/2 rounded-md" />
                        <div className="skeleton h-3 w-1/3 rounded-md" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {status === "error" && <p className="p-4 text-center text-sm text-muted">Search didn’t load.</p>}
              {status === "done" && !results.length && (
                <p className="wrap-break-word p-4 text-center text-sm text-muted">No results for “{term}”.</p>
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
                        className="relative flex items-center gap-2 rounded-xl pr-2"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index, 5) * 0.03, duration: 0.16 }}
                        onMouseEnter={() => setActiveIndex(index)}
                      >
                        {activeIndex === index && (
                          <motion.span
                            layoutId="search-highlight"
                            className="absolute inset-0 rounded-xl bg-selected"
                            transition={{ duration: 0.12, ease: EASE }}
                          />
                        )}
                        <button type="button" className="relative flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left" onClick={() => openChat(user)}>
                          <ResultAvatar user={user} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{user.displayName}</span>
                            <span className="block truncate font-mono text-xs text-muted">@{user.eclipseId}</span>
                            {user.username && <span className="block truncate text-xs text-muted">{user.username}</span>}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-square relative rounded-xl"
                          title={action.label}
                          aria-label={`${action.label}: ${user.displayName}`}
                          disabled={busy || action.disabled}
                          onClick={() => sendRequest(user)}
                        >
                          {busy ? <span className="loading loading-dots loading-xs" /> : <Icon size={16} strokeWidth={1.5} />}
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
        <div className="toast toast-center toast-bottom pointer-events-none bottom-20 z-50 min-h-0 w-full max-w-sm font-sans shadow-none md:bottom-0">
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.id}
                role={toast.type === "error" ? "alert" : "status"}
                className="alert pointer-events-auto flex rounded-xl border-0 bg-base-content text-sm text-base-100 shadow-lg"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.18, ease: EASE }}
              >
                {toast.type === "error" ? <CircleAlert size={16} /> : <Check size={16} />}
                <span className="flex-1 whitespace-normal">{toast.message}</span>
                <button type="button" className="btn btn-ghost btn-xs btn-square rounded-lg" aria-label="Dismiss" onClick={() => setToast(null)}>
                  <X size={14} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>,
        document.body
      )}
    </MotionConfig>
  );
};

export default UserSearch;