/* eslint-disable no-useless-assignment */
/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useId, useRef } from "react";
import { X, Check, UserMinus, CircleAlert } from "lucide-react";

const API_BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;

const TABS = [
  { key: "requests", label: "Requests" },
  { key: "connections", label: "Connections" },
  { key: "declined", label: "Declined" },
];

const EMPTY_COPY = {
  requests: "No pending requests.",
  connections: "No connections yet.",
  declined: "No declined requests.",
};

/* Brand mark: a copper disc partly covered by a second disc (design.md 12.2). */
const BrandMark = ({ size = 32, className = "" }) => {
  const maskId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <circle cx="15.5" cy="9" r="8" fill="black" />
        </mask>
      </defs>
      <circle cx="11.5" cy="12.5" r="9" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
};

const getInitials = (displayName) => {
  if (!displayName) return "?";
  return displayName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .substring(0, 2);
};

const apiFetch = (path, method = "GET") => {
  const token = localStorage.getItem("token");
  return fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
};

const Person = ({ user, children }) => (
  <li className="flex min-h-16 items-center gap-3 rounded-md px-3 py-2 transition-colors duration-120 hover:bg-hover">
    <div className="avatar h-10 w-10 shrink-0">
      {user.avatar ? (
        <img src={user.avatar} alt="" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true">{getInitials(user.displayName)}</span>
      )}
    </div>
    <div className="min-w-0 flex-1">
      <p className="truncate text-label text-fg" title={user.displayName}>
        {user.displayName || "Unknown user"}
      </p>
      <p className="truncate text-caption text-fg-muted" title={`@${user.eclipseId}`}>
        @{user.eclipseId || "unknown"}
      </p>
    </div>
    {children}
  </li>
);

const SkeletonRows = () => (
  <ul className="flex flex-col" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <li key={i} className="flex min-h-16 items-center gap-3 px-3 py-2">
        <div className="skeleton h-10 w-10 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="skeleton h-3 w-32" />
          <div className="skeleton h-3 w-20" />
        </div>
      </li>
    ))}
  </ul>
);

const EmptyState = ({ text }) => (
  <div className="empty-state">
    <BrandMark size={32} className="text-accent opacity-60" />
    <p className="text-body text-fg-muted">{text}</p>
  </div>
);

const ConnectionRequestsModal = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState("requests");
  const [pendingRequests, setPendingRequests] = useState([]);
  const [connections, setConnections] = useState([]);
  const [deniedRequests, setDeniedRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState({});
  const [confirmRemove, setConfirmRemove] = useState(null);

  const titleId = useId();
  const closeRef = useRef(null);
  const cancelRef = useRef(null);
  const tabRefs = useRef({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [pending, conns, denied] = await Promise.all([
        apiFetch("/users/pending"),
        apiFetch("/users/connections"),
        apiFetch("/orbits/get-denied-list"),
      ]);

      if (!pending.ok || !conns.ok || !denied.ok) {
        setLoadError(true);
      }
      if (pending.ok) setPendingRequests((await pending.json()).requests || []);
      if (conns.ok) setConnections((await conns.json()).connections || []);
      if (denied.ok) setDeniedRequests((await denied.json()).requests || []);
    } catch (error) {
      console.error("Error loading connections:", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActionError("");
      loadAll();
    }
  }, [isOpen, loadAll]);

  // Focus the close button on open; Escape closes the confirmation first, then the modal.
  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (confirmRemove) setConfirmRemove(null);
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, confirmRemove, onClose]);

  useEffect(() => {
    if (confirmRemove) cancelRef.current?.focus();
  }, [confirmRemove]);

  const handleRequestAction = async (requestId, action) => {
    setActionError("");
    setActionLoading((prev) => ({ ...prev, [requestId]: action }));
    try {
      const response = await apiFetch(`/orbits/${requestId}/${action}`, "PUT");
      if (!response.ok) throw new Error(`Failed to ${action} request`);

      const request = pendingRequests.find((req) => req.id === requestId);
      if (request) {
        setPendingRequests((prev) => prev.filter((req) => req.id !== requestId));
        if (action === "accept") {
          setConnections((prev) => [
            ...prev,
            { id: request.id, user: request.sender, status: "connected" },
          ]);
        } else if (action === "deny") {
          setDeniedRequests((prev) => [...prev, { ...request, status: "denied" }]);
        }
      }
    } catch (error) {
      console.error(error);
      setActionError(
        `Couldn't ${action === "accept" ? "accept" : "decline"} the request. Check your connection and try again.`
      );
    } finally {
      setActionLoading((prev) => ({ ...prev, [requestId]: false }));
    }
  };

  const handleRemoveConnection = async (user) => {
    const userId = user.id;
    setConfirmRemove(null);
    setActionError("");
    setActionLoading((prev) => ({ ...prev, [userId]: "remove" }));
    try {
      const response = await apiFetch(`/orbits/remove-connection/${userId}`, "DELETE");
      if (!response.ok) throw new Error("Failed to remove connection");
      setConnections((prev) => prev.filter((conn) => conn.user.id !== userId));
    } catch (error) {
      console.error(error);
      setActionError(`Couldn't remove ${user.displayName || "this connection"}. Try again.`);
    } finally {
      setActionLoading((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const counts = {
    requests: pendingRequests.length,
    connections: connections.length,
    declined: deniedRequests.length,
  };

  const onTabKeyDown = (e) => {
    const index = TABS.findIndex((t) => t.key === activeTab);
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else return;
    e.preventDefault();
    const key = TABS[next].key;
    setActiveTab(key);
    tabRefs.current[key]?.focus();
  };

  const renderRequests = () => (
    <ul className="flex flex-col">
      {pendingRequests.map((request) => {
        const sender = request?.sender || {};
        const busy = actionLoading[request.id];
        return (
          <Person key={request.id} user={sender}>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleRequestAction(request.id, "deny")}
                disabled={!!busy}
                aria-busy={busy === "deny"}
                aria-label={`Decline request from ${sender.displayName || "unknown user"}`}
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">Decline</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleRequestAction(request.id, "accept")}
                disabled={!!busy}
                aria-busy={busy === "accept"}
                aria-label={`Accept request from ${sender.displayName || "unknown user"}`}
              >
                <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">Accept</span>
              </button>
            </div>
          </Person>
        );
      })}
    </ul>
  );

  const renderConnections = () => (
    <ul className="flex flex-col">
      {connections.map((connection) => {
        const user = connection.user || {};
        const busy = actionLoading[user.id];
        return (
          <Person key={user.id} user={user}>
            <button
              type="button"
              className="btn btn-ghost btn-sm shrink-0"
              onClick={() => setConfirmRemove(user)}
              disabled={!!busy}
              aria-busy={busy === "remove"}
              aria-label={`Remove ${user.displayName || "connection"}`}
            >
              <UserMinus size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">Remove</span>
            </button>
          </Person>
        );
      })}
    </ul>
  );

  const renderDeclined = () => (
    <ul className="flex flex-col">
      {deniedRequests.map((request) => (
        <Person key={request.id} user={request?.sender || {}}>
          <span className="shrink-0 text-caption text-fg-muted">Declined</span>
        </Person>
      ))}
    </ul>
  );

  const renderTabContent = () => {
    if (loading) return <SkeletonRows />;
    if (counts[activeTab] === 0) return <EmptyState text={EMPTY_COPY[activeTab]} />;
    if (activeTab === "requests") return renderRequests();
    if (activeTab === "connections") return renderConnections();
    return renderDeclined();
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="modal modal-open modal-bottom !bg-scrim sm:modal-middle"
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="modal-box anim-dialog flex max-h-[90dvh] w-full max-w-[35rem] flex-col overflow-hidden rounded-b-none rounded-t-xl border border-line bg-elevated p-0 text-fg shadow-dialog sm:rounded-xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div className="min-w-0">
              <h2 id={titleId} className="text-title-2 text-fg">
                Connections
              </h2>
              <p className="text-body text-fg-muted">Manage who can message you.</p>
            </div>
            <button
              ref={closeRef}
              type="button"
              className="btn btn-ghost btn-icon btn-sm -mr-2 -mt-1 shrink-0"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Connection lists"
            className="tabs mt-4 border-b border-line px-6"
            onKeyDown={onTabKeyDown}
          >
            {TABS.map(({ key, label }) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => (tabRefs.current[key] = el)}
                  type="button"
                  role="tab"
                  id={`tab-${key}`}
                  aria-selected={selected}
                  aria-controls={`panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className="tab inline-flex items-center gap-1.5"
                  onClick={() => setActiveTab(key)}
                >
                  <span>{label}</span>
                  {counts[key] > 0 && (
                    <span className="text-micro font-semibold tabular-nums text-accent-text">
                      {counts[key]}
                      <span className="sr-only"> {key === "requests" ? "pending" : "total"}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Content */}
          <div
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
            className="flex min-h-[20rem] flex-1 flex-col overflow-y-auto p-3 pb-safe"
          >
            {actionError && (
              <div role="alert" className="banner mb-2 !bg-danger-soft !text-fg">
                <CircleAlert size={16} strokeWidth={1.5} className="shrink-0 text-danger" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            )}
            {loadError && !loading && (
              <div role="alert" className="banner mb-2 !bg-danger-soft !text-fg">
                <CircleAlert size={16} strokeWidth={1.5} className="shrink-0 text-danger" aria-hidden="true" />
                <span>Couldn't load everything.</span>
                <button
                  type="button"
                  className="link ml-auto shrink-0 no-underline"
                  onClick={loadAll}
                >
                  Retry
                </button>
              </div>
            )}
            {renderTabContent()}
          </div>
        </div>
      </div>

      {/* Remove confirmation (design.md 7.5: focus lands on the safer action) */}
      {confirmRemove && (
        <div
          className="modal modal-open !z-[1100] !bg-scrim"
          onMouseDown={(e) => e.target === e.currentTarget && setConfirmRemove(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`${titleId}-confirm`}
            className="modal-box anim-dialog w-full max-w-[25rem] rounded-xl border border-line bg-elevated p-6 text-fg shadow-dialog"
          >
            <h3 id={`${titleId}-confirm`} className="text-title-2 text-fg">
              Remove {confirmRemove.displayName || "this connection"}?
            </h3>
            <p className="mt-2 text-body text-fg-muted">
              You'll no longer be connected. To message each other again, you'll need to send a new request.
            </p>
            <div className="dialog-actions">
              <button
                ref={cancelRef}
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmRemove(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-destructive"
                onClick={() => handleRemoveConnection(confirmRemove)}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ConnectionRequestsModal;