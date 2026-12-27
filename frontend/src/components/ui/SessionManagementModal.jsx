/* eslint-disable react-hooks/immutability */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Laptop, Smartphone } from "lucide-react";

const API_BASE = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;
const SessionManagementModal = ({isOpen}) => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [confirmId, setConfirmId] = useState(null);
    useEffect(() => {
        if (isOpen) {
            fetchSessions();
        }
    }, [isOpen]);
    const fetchSessions = async () => {
        setLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${API_BASE}/users/sessions`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to fetch sessions');
            }

            const data = await response.json();
            setSessions(data.sessions || []);
        } catch (err) {
            setError(err.message);
            console.error('Error fetching sessions:', err);
        } finally {
            setLoading(false);
        }
    };
   const terminateSession = async (sessionId) => {
    if (!sessionId) {
        setError('Invalid session ID');
        return;
    }

    try {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }

        const response = await fetch(`${API_BASE}/users/sessions/${sessionId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'Failed to terminate session');
        }
        
        setSessions(prev => prev.filter(session => session.id !== sessionId));
        setNotice('Session terminated');

    } catch (err) {
        setError(err.message);
        console.error('Error terminating session:', err);
    }
};
    const terminateAllOtherSessions = async () => {
            try {
                const token = localStorage.getItem('token');
                if (!token) {
                    throw new Error('No authentication token found');
                }

                const response = await fetch(`${API_BASE}/users/sessions/others/all`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Failed to terminate other sessions');
                }
                setSessions(prev => prev.filter(session => session.isCurrent));
                setNotice('All other sessions terminated');

            } catch (err) {
                setError(err.message);
                console.error('Error terminating other sessions:', err);
            }
    };

  if (!isOpen) return null;

  const sorted = [...new Map(sessions.map((s) => [s.id, s])).values()].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
  const formatDate = (value) => new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="space-y-4 p-6">
      <p className="text-body text-fg-muted">Devices currently signed in to your Eclipse account.</p>
      {notice && <p role="status" className="rounded-lg bg-success-soft p-3 text-caption">{notice}</p>}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-soft p-3 text-caption">
          {error}
          <button type="button" className="btn btn-ghost btn-sm" onClick={fetchSessions}>Try again</button>
        </div>
      )}
      {confirmId && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-caption">
          If this ends a device's last session, the device is unlinked and its keys and messages are erased when it next signs in.
        </p>
      )}
      {loading ? (
        [0, 1].map((i) => <div key={i} className="skeleton h-16" />)
      ) : sorted.length === 0 ? (
        !error && <p className="py-10 text-center text-fg-muted">No active sessions.</p>
      ) : (
        <ul className="settings-group">
          <AnimatePresence initial={false}>
            {sorted.map((session) => {
              const Icon = /phone|mobile|android|ipad|tablet/i.test(`${session.device} ${session.os}`) ? Smartphone : Laptop;
              return (
                <motion.li key={session.id} exit={{ opacity: 0, height: 0 }} className="settings-row">
                  <Icon size={20} strokeWidth={1.5} className="shrink-0 text-fg-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="settings-row-title truncate capitalize">{session.device || "Unknown device"}</p>
                    <p className="settings-row-desc">{session.browser || "Unknown browser"} on {session.os || "unknown OS"}</p>
                    <p className="font-mono text-mono text-fg-subtle">Started {formatDate(session.createdAt)}</p>
                  </div>
                  {session.isCurrent ? (
                    <span className="text-caption text-accent-text">This device</span>
                  ) : (
                    <span className="flex gap-1">
                      {confirmId === session.id && (
                        <button type="button" className="text-white hover:text-success mx-3.5" onClick={() => setConfirmId(null)}>Cancel</button>
                      )}
                      <button
                        type="button"
                        className="text-danger bg-danger/20 p-1.5 rounded-full hover:bg-danger/30 "
                        onClick={() => {
                          if (confirmId !== session.id) return setConfirmId(session.id);
                          setConfirmId(null);
                          terminateSession(session.id);
                        }}
                      >
                        {confirmId === session.id ? "Confirm" : "Terminate"}
                      </button>
                    </span>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
      {sorted.some((s) => !s.isCurrent) && (
        <div className="space-y-2">
          <button
            type="button"
            className="bg-danger p-1.5 rounded-full w-full hover:bg-danger/80 text-white"
            onClick={() => {
              if (confirmId !== "all") return setConfirmId("all");
              setConfirmId(null);
              terminateAllOtherSessions();
            }}
          >
            {confirmId === "all" ? "Confirm to terminate all other sessions" : "Terminate all other sessions"}
          </button>
          {confirmId === "all" && (
            <button type="button" className="bg-success p-1.5 rounded-full  w-full hover:bg-success/80" onClick={() => setConfirmId(null)}>Cancel</button>
          )}
        </div>
      )}
    </div>
  );
};

export default SessionManagementModal;