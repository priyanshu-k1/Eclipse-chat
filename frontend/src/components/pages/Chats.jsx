/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable no-unused-vars */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { FileText, Image as ImageIcon, MailOpen, MessageSquare, Music, UserMinus, UserPlus, Video } from "lucide-react";
import UserMenuModal from "../ui/UserMenuModal";
import UserSearch from "../ui/UserSearch";
import ConnectionRequestsModal from "./ConnectionRequestsModal";
import MessageArea from "./MessageArea";
import DeviceLinkBanner from "../ui/DeviceLinkBanner";
import { messageManager, useDevice } from "../../crypto/index.js";
import ProtectedContent from "../ui/ProtectedContent.jsx";
import logo from "../../assets/favicon.svg"

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;
const EASE = [0.2, 0, 0, 1];
const TABS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "connections", label: "Orbit" },
];

const api = (path, { body, method = "GET" } = {}) =>
  fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

const formatTime = (timestamp) => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const minutes = (Date.now() - date) / 60000;
  if (minutes < 1) return "now";
  if (minutes < 60) return `${Math.floor(minutes)}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const ATTACHMENTS = [
  { prefix: "image/", label: "Photo", Icon: ImageIcon },
  { prefix: "video/", label: "Video", Icon: Video },
  { prefix: "audio/", label: "Audio", Icon: Music },
];
const DOCUMENT = { label: "Document", Icon: FileText };

const MessagePreview = ({ message }) => {
  if (!message) return "No messages yet";
  if (message.deletedForEveryone) return "Message deleted";
  const sender = message.isFromMe ? "You: " : "";
  if (message.messageType === "file") {
    const type = message.fileMetadata?.fileType || "";
    const { label, Icon } = ATTACHMENTS.find(({ prefix }) => type.startsWith(prefix)) || DOCUMENT;
    return (
      <>
        {sender}
        <Icon size={14} strokeWidth={1.5} aria-hidden="true" className="mr-1 inline-block align-[-2px]" />
        {label}
      </>
    );
  }
  return message.content ? `${sender}${message.content}` : "No messages yet";
};

const BrandMark = ({ size = 24, animated = false }) => (
 <img src={logo} alt="Eclipse" width={size} height={size} />
);

const Avatar = ({ person, size = "w-10" }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const name = person?.displayName || "User";
  return (
    <div className={`${size} aspect-square shrink-0 overflow-hidden rounded-full bg-selected grid place-items-center text-sm font-medium user-select-none`}>
      {person?.avatar && failedSrc !== person.avatar ? (
        <img src={person.avatar} alt="" 
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          className="h-full w-full object-cover select-none pointer-events-none"
          onError={() => setFailedSrc(person.avatar)}
        />
      ) : (
        <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
};

const IconButton = ({ label, count = 0, onClick, children }) => (
  <button
    type="button"
    className="btn btn-ghost btn-square relative text-muted"
    aria-label={count ? `${label}, ${count} pending` : label}
    title={label}
    onClick={onClick}
  >
    {children}
    {count > 0 && (
      <span className="absolute right-0.5 top-0 text-xs font-semibold text-copper-text">{count > 9 ? "9+" : count}</span>
    )}
  </button>
);

const ConversationRow = ({ conversation, selected, unread, onSelect, onMenu }) => {
  const { otherUser, lastMessage } = conversation;
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: EASE }}
    >
      <button
        type="button"
        aria-current={selected || undefined}
        className={`flex h-16 w-full items-center gap-3 rounded-md px-3 text-left transition-colors ${selected ? "bg-selected" : "hover:bg-hover"}`}
        onClick={() => onSelect(conversation)}
        onContextMenu={(event) => onMenu(event, conversation)}
      >
        <ProtectedContent notifyOnContextMenu={false} children={ <Avatar person={otherUser} />}/>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={`truncate text-sm ${unread ? "font-semibold" : "font-medium"}`}>
              {otherUser.displayName || "Unknown user"}
            </span>
            <span className={`shrink-0 text-xs ${selected ? "text-muted" : "text-subtle"}`}>
              {formatTime(lastMessage?.timestamp)}
            </span>
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-[13px] text-muted">
              <MessagePreview message={lastMessage} />
            </span>
            {unread && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-copper">
                <span className="sr-only">Unread</span>
              </span>
            )}
          </span>
        </span>
      </button>
    </motion.li>
  );
};

const Chats = () => {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [status, setStatus] = useState("loading");
  const [user, setUser] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [readStatus, setReadStatus] = useState({});
  const [selectedUser, setSelectedUser] = useState(null);
  const [tab, setTab] = useState("all");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuView, setMenuView] = useState("home");
  const [isRequestsOpen, setIsRequestsOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [menu, setMenu] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [removeError, setRemoveError] = useState("");
  const [connections, setConnections] = useState(null);
  const [connectionsError, setConnectionsError] = useState(false);
  const searchRef = useRef(null);
  const dialogRef = useRef(null);
  const device = useDevice();
  const deviceId = device?.deviceId;
  const session = useMemo(() => ({ token: localStorage.getItem("token"), deviceId }), [deviceId]);

  const fetchReadStatus = useCallback(async () => {
    try {
      const res = await api("/messages/read-status");
      if (res.ok) setReadStatus((await res.json()).readStatus || {});
    } catch (error) {
      console.error("Error fetching read status:", error);
    }
  }, []);

  const fetchConversations = useCallback(async () => {
    try {
      await messageManager.syncInbox(session).catch(() => 0);
      const res = await api("/messages/conversations");
      if (!res.ok) return [];
      const data = await res.json();
      const list = (data.conversations || [])
        .filter((item) => item?.user)
        .map(({ user: otherUser, lastMessage }) => ({
          id: `conv_${otherUser._id}`,
          otherUser,
          lastMessage: lastMessage
            ? { ...lastMessage, messageId: lastMessage._id || lastMessage.id }
            : null,
        }));
      const encrypted = list.filter((item) => item.lastMessage?.e2ee);
      const texts = await messageManager.previews(
        session,
        encrypted.map((item) => String(item.lastMessage.messageId))
      );
      encrypted.forEach((item) => {
        item.lastMessage.content = texts[String(item.lastMessage.messageId)] || "New message";
      });
      setConversations((previous) => (JSON.stringify(previous) === JSON.stringify(list) ? previous : list));
      return list;
    } catch (error) {
      console.error("Error fetching conversations:", error);
      return [];
    }
  }, [session]);

  const fetchPendingCount = useCallback(async () => {
    try {
      const res = await api("/users/pending");
      if (res.ok) setPendingCount((await res.json()).requests?.length || 0);
    } catch (error) {
      console.error("Error fetching pending requests:", error);
    }
  }, []);

  const fetchConnections = useCallback(async () => {
    setConnectionsError(false);
    try {
      const res = await api("/users/connections");
      if (!res.ok) throw new Error(`Connections failed: ${res.status}`);
      const data = await res.json();
      setConnections((data.connections || []).map((item) => item.user || item));
    } catch (error) {
      console.error("Error fetching connections:", error);
      setConnectionsError(true);
    }
  }, []);

  const handleLogout = useCallback(() => {
    api("/auth/logout", { method: "POST" }).catch(() => {});
    localStorage.removeItem("token");
    navigate("/login");
  }, [navigate]);

  const loadSession = useCallback(async () => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    setStatus("loading");
    try {
      const res = await api("/auth/verify");
      if (res.status === 401 || res.status === 403) {
        handleLogout();
        return;
      }
      if (!res.ok) throw new Error(`Verify failed: ${res.status}`);
      setUser((await res.json()).user);
      setStatus("ready");
      await Promise.all([fetchPendingCount(), fetchReadStatus(), fetchConversations()]);
      setConversationsLoading(false);
    } catch (error) {
      console.error("Verify error:", error);
      setStatus("error");
    }
  }, [navigate, handleLogout, fetchPendingCount, fetchReadStatus, fetchConversations]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (status !== "ready" || !user) return;
    const pendingId = sessionStorage.getItem("pendingAddEclipseId");
    if (!pendingId) return;
    sessionStorage.removeItem("pendingAddEclipseId");

    if (pendingId.toLowerCase() === user.eclipseId?.toLowerCase()) return;

    const openPendingUser = async () => {
      try {
        const res = await api(`/users/search?q=${encodeURIComponent(pendingId)}`);
        if (!res.ok) return;
        const users = (await res.json()).users || [];
        const exact = users.find((u) => u.eclipseId?.toLowerCase() === pendingId.toLowerCase());
        if (exact) {
          setSelectedUser(exact);
          fetchConversations();
        }
      } catch (error) {
        console.error("Pending add lookup error:", error);
      }
    };

    openPendingUser();
  }, [status, user, fetchConversations]);

  useEffect(() => {
    if (status !== "ready") return;
    const polling = setInterval(() => {
      fetchConversations();
      fetchReadStatus();
    }, 3000);
    return () => clearInterval(polling);
  }, [status, fetchConversations, fetchReadStatus]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (event) => event.key === "Escape" && close();
    document.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
    };
  }, [menu]);

  useEffect(() => {
    if (removing) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [removing]);

  const isUnread = useCallback(
    ({ id, lastMessage }) =>
      Boolean(lastMessage && !lastMessage.isFromMe && readStatus[id]?.lastSeenMessageId !== lastMessage.messageId),
    [readStatus]
  );

  const unread = useMemo(() => conversations.filter(isUnread), [conversations, isUnread]);
  const connectionRows = useMemo(
    () =>
      (connections || []).map(
        (person) =>
          conversations.find((item) => item.otherUser.eclipseId === person.eclipseId) || {
            id: `conn_${person.eclipseId}`,
            otherUser: person,
            lastMessage: null,
          }
      ),
    [connections, conversations]
  );
  const visible = tab === "connections" ? connectionRows : tab === "unread" ? unread : conversations;

  const updateReadStatus = useCallback(async (eclipseId, messageId) => {
    try {
      const res = await api("/messages/read-status", { method: "PUT", body: { eclipseId, messageId } });
      if (!res.ok) return;
      const { conversationId, ...entry } = (await res.json()).readStatus;
      setReadStatus((previous) => ({ ...previous, [conversationId]: entry }));
    } catch (error) {
      console.error("Error updating read status:", error);
    }
  }, []);

  const markAllAsRead = async () => {
    const updates = unread
      .map(({ otherUser, lastMessage }) => ({ eclipseId: otherUser.eclipseId, messageId: lastMessage.messageId }))
      .filter((update) => update.eclipseId && update.messageId);
    if (!updates.length) return;
    try {
      const res = await api("/messages/read-status/batch", { method: "PUT", body: { updates } });
      if (!res.ok) return;
      const data = await res.json();
      setReadStatus((previous) => ({ ...previous, ...data.readStatus }));
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const handleConversationSelect = ({ otherUser, lastMessage }) => {
    setSelectedUser(otherUser);
    if (lastMessage) updateReadStatus(otherUser.eclipseId, lastMessage.messageId);
  };

  const handleUserSelect = (person) => {
    setSelectedUser(person);
    fetchConversations();
  };

  const handleMessageSent = async (recipient) => {
    const list = await fetchConversations();
    const match = list.find((item) => item.otherUser.eclipseId === recipient?.eclipseId);
    if (match?.lastMessage) updateReadStatus(recipient.eclipseId, match.lastMessage.messageId);
  };

  const handleRowMenu = (event, conversation) => {
    event.preventDefault();
    setMenu({
      conversation,
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - 232)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - 112)),
    });
  };

  const handleRemoveConnection = async () => {
    const { eclipseId } = removing.otherUser;
    try {
      const res = await api("/users/remove-connection", { method: "DELETE", body: { eclipseId } });
      if (!res.ok) throw new Error(`Remove failed: ${res.status}`);
      setRemoving(null);
      if (selectedUser?.eclipseId === eclipseId) setSelectedUser(null);
      fetchConversations();
      if (connections) fetchConnections();
    } catch (error) {
      console.error("Error removing connection:", error);
      setRemoveError("Couldn’t remove this connection. Try again.");
    }
  };

  const handleDeleteAccount = async (password) => {
    try {
      const res = await api("/users/delete", { method: "DELETE", body: { password } });
      const data = await res.json();
      if (res.ok) handleLogout();
      return { success: res.ok, message: data.message };
    } catch (error) {
      console.error("Delete account error:", error);
      return { success: false, message: "Network error. Please try again." };
    }
  };

  if (status !== "ready") {
    return (
      <div className="grid h-dvh place-items-center bg-base-100 font-sans text-base-content">
        {status === "loading" ? (
          <div role="status">
            <BrandMark size={48} animated={!reduceMotion} />
            <span className="sr-only">Loading Eclipse</span>
          </div>
        ) : (
          <div className="space-y-4 px-6 text-center">
            <p role="alert" className="text-sm text-muted">Couldn’t reach the server. Check your connection.</p>
            <button type="button" className="btn btn-primary" onClick={loadSession}>Try again</button>
          </div>
        )}
      </div>
    );
  }

  const openRequests = () => setIsRequestsOpen(true);
  const openProfile = () => {
    setMenuView("home");
    setIsMenuOpen(true);
  };
  const reviewDevices = () => {
    setMenuView("devices");
    setIsMenuOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh overflow-hidden bg-base-100 font-sans text-base-content ">
        <nav aria-label="Main" className="hidden w-14 shrink-0 flex-col items-center gap-2 py-4 md:flex lg:w-16">
          <BrandMark size={28} />
          <button
            type="button"
            className="btn btn-square mt-4 border-0 bg-selected"
            aria-label="Chats"
            aria-current="page"
            onClick={() => setSelectedUser(null)}
          >
            <MessageSquare size={20} strokeWidth={1.5} />
          </button>
          <IconButton label="Connection requests" count={pendingCount} onClick={openRequests}>
            <UserPlus size={20} strokeWidth={1.5} />
          </IconButton>
          <button type="button" className="mt-auto rounded-full" aria-label="Your profile" onClick={openProfile}>
            <Avatar person={user} size="w-9" />
          </button>
        </nav>

        <aside className={`${selectedUser ? "hidden md:flex" : "flex"} w-full flex-col border-r border-line bg-surface md:w-75 lg:w-80`}>
          <DeviceLinkBanner onReview={reviewDevices} />
          <header className="flex items-center gap-3 px-4 pt-4">
            <button type="button" className="rounded-full md:hidden" aria-label="Your profile" onClick={openProfile}>
              <Avatar person={user} size="w-9" />
            </button>
            <h1 className="flex-1 text-2xl font-semibold tracking-tight">Chats</h1>
            <div className="md:hidden">
              <IconButton label="Connection requests" count={pendingCount} onClick={openRequests}>
                <UserPlus size={20} strokeWidth={1.5} />
              </IconButton>
            </div>
          </header>

          <div ref={searchRef} className="px-4 py-3">
            <UserSearch onUserSelect={handleUserSelect} />
          </div>

          <div className="flex gap-5 px-4" aria-label="Filter chats">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={tab === id}
                className={`relative py-2 text-[13px] font-medium ${tab === id ? "" : "text-muted"}`}
                onClick={() => {
                  setTab(id);
                  if (id === "connections") fetchConnections();
                }}
              >
                {label}
                {id === "unread" && unread.length > 0 && (
                  <span className="ml-1.5 font-semibold text-copper-text">{unread.length > 99 ? "99+" : unread.length}</span>
                )}
                {tab === id && <motion.span layoutId="tab-underline" className="absolute inset-x-0 bottom-0 h-0.5 bg-copper" />}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2" onScroll={() => setMenu(null)}>
            {tab === "connections" && connectionsError ? (
              <div className="space-y-3 py-16 text-center">
                <p role="alert" className="text-sm text-muted">Couldn’t load your orbit.</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={fetchConnections}>Try again</button>
              </div>
            ) : tab === "connections" && !connections ? (
              <p role="status" className="py-16 text-center text-sm text-muted">Loading your orbit…</p>
            ) : conversationsLoading ? (
              <motion.div
                role="status"
                aria-label="Loading chats"
                animate={reduceMotion ? { opacity: 0.6 } : { opacity: [0.5, 0.8, 0.5] }}
                transition={{ duration: 1.6, repeat: reduceMotion ? 0 : Infinity }}
              >
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex h-16 items-center gap-3 px-3">
                    <div className="h-10 w-10 rounded-full bg-hover" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/3 rounded bg-hover" />
                      <div className="h-3 w-2/3 rounded bg-hover" />
                    </div>
                  </div>
                ))}
              </motion.div>
            ) : tab !== "connections" && conversations.length === 0 ? (
              <div className="flex flex-col items-center gap-4 py-16">
                <span className="opacity-60"><BrandMark size={32} /></span>
                <p className="text-sm text-muted">No chats yet.</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => searchRef.current?.querySelector("input")?.focus()}>
                  Start a chat
                </button>
              </div>
            ) : visible.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted">
                {tab === "connections" ? "No connections yet." : "No unread chats."}
              </p>
            ) : (
              <ul className="space-y-0.5">
                <AnimatePresence initial={false}>
                  {visible.map((conversation) => (
                    <ConversationRow
                      key={conversation.id}
                      conversation={conversation}
                      selected={selectedUser?.eclipseId === conversation.otherUser.eclipseId}
                      unread={isUnread(conversation)}
                      onSelect={handleConversationSelect}
                      onMenu={handleRowMenu}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </aside>

        <main className={`${selectedUser ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
          <MessageArea
            selectedUser={selectedUser}
            currentUser={user}
            onBack={() => {
              setSelectedUser(null);
              fetchConversations();
            }}
            onMessageSent={handleMessageSent}
            onMessageReceived={fetchConversations}
            onMessageRead={updateReadStatus}
          />
        </main>
      </div>

      <AnimatePresence>
        {menu && (
          <motion.ul
            className="menu fixed z-50 w-56 rounded-xl border border-line bg-elevated p-1 font-sans text-base-content shadow-lg"
            style={{ top: menu.y, left: menu.x }}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
          >
            <li>
              <button type="button" autoFocus disabled={!unread.length} className="disabled:opacity-40" onClick={markAllAsRead}>
                <MailOpen size={16} strokeWidth={1.5} /> Mark all as read
              </button>
            </li>
            <li className="mt-1 border-t border-line pt-1">
              <button
                type="button"
                className="text-error"
                onClick={() => {
                  setRemoveError("");
                  setRemoving(menu.conversation);
                }}
              >
                <UserMinus size={16} strokeWidth={1.5} /> Remove  from orbit
              </button>
            </li>
          </motion.ul>
        )}
      </AnimatePresence>

      <dialog ref={dialogRef} className="modal modal-bottom font-sans sm:modal-middle" onClose={() => setRemoving(null)}>
        <div className="modal-box max-w-100 border border-line bg-elevated text-base-content">
          <h2 className="text-xl font-semibold">Remove from orbit?</h2>
          <p className="mt-2 text-sm text-muted">
            {removing?.otherUser.displayName || "This person"} will be removed from your orbit.
          </p>
          {removeError && <p role="alert" className="mt-3 text-[13px] text-error">{removeError}</p>}
          <div className="modal-action">
            <button type="button" autoFocus className="btn border-0 bg-selected" onClick={() => setRemoving(null)}>Cancel</button>
            <button type="button" className="btn btn-outline btn-error" onClick={handleRemoveConnection}>Remove</button>
          </div>
        </div>
      </dialog>

      <UserMenuModal
        isOpen={isMenuOpen}
        initialView={menuView}
        onClose={() => setIsMenuOpen(false)}
        user={user}
        onLogout={handleLogout}
        onDeleteAccount={handleDeleteAccount}
      />
      <ConnectionRequestsModal
        isOpen={isRequestsOpen}
        onClose={() => {
          setIsRequestsOpen(false);
          fetchPendingCount();
        }}
      />
    </MotionConfig>
  );
};

export default Chats;