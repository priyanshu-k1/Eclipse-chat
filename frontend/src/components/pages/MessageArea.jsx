/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useRef, useCallback, useMemo, useLayoutEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { io } from 'socket.io-client';
import { Send, ChevronLeft, Lock, MessageSquare, Paperclip, Reply, ShieldCheck, Smile, TriangleAlert, X } from 'lucide-react';
import MessageBubble from '../ui/MessageBubble';
import NotificationModal from '../ui/NotificationModal';
import AddFriendPopup from '../ui/AddFriendPopup';
import FileUpload from '../ui/FileUpload';
import ContactInfoPanel from '../ui/ContactInfoPanel.jsx';
import { MessageError, identityManager, messageManager, useDevice, attachDeviceEvents, onDeviceEvent } from '../../crypto/index.js';
import ProtectedContent, { onCaptureAttempt } from '../ui/ProtectedContent';
import EmojiTray from '../ui/EmojiTray';
import CaptainGuide from '../ui/CaptainGuide';
import Wallpaper from '../ui/Wallpaper';
import { convertTypedShortcode, findShortcodeQuery, replaceShortcodes, searchEmojis } from '../../utils/emoji.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
const API = `${API_URL}/api`;
const POLL_INTERVAL_MS = 5000;
const LEGACY_MESSAGE_EVENTS = ['new_message', 'message_received'];
const PERMISSION_EVENTS = ['download_permission_request', 'download_permission_response'];
const GROUP_GAP_MS = 5 * 60 * 1000;
const HISTORY_KEY = 'eclipseMessageArea';
const CAPTURE_COOLDOWN_MS = 30 * 1000;

const MOBILE_QUERY = '(max-width: 767.98px)';

const isMobileViewport = () => window.matchMedia(MOBILE_QUERY).matches;

const subscribeToViewport = (onChange) => {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

const GuideSlot = () => {
  const isMobile = useSyncExternalStore(subscribeToViewport, isMobileViewport);

  if (!isMobile) return <CaptainGuide />;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-0 bottom-[env(safe-area-inset-bottom,0px)] z-20 flex flex-col items-end justify-end p-4 *:pointer-events-auto">
      <CaptainGuide />
    </div>,
    document.body
  );
};

const pushChatHistoryEntry = () => {
  window.history.pushState({ ...window.history.state, [HISTORY_KEY]: true }, '');
};

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

const formatDayLabel = (timestamp) => {
  const date = new Date(timestamp);
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
};

const statusDotClass = (status) => {
  switch (status) {
    case 'online':
      return 'bg-accent';
    case 'idle':
    case 'away':
      return 'bg-warning';
    case 'offline':
    default:
      return 'bg-fg-subtle';
  }
};

const Avatar = ({ user, size = 'size-10' }) => (
  <div className="avatar">
    <div className={`${size} rounded-full bg-selected`}>
      {user?.avatar ? (
        <img src={user.avatar} alt={user.displayName || ''} />
      ) : (
        <span className="grid h-full w-full place-items-center text-label text-fg-muted">
          {(user?.displayName || '?').slice(0, 1).toUpperCase()}
        </span>
      )}
    </div>
  </div>
);
const AccountOverview = ({ currentUser, accountStats, onlineUsers, connections }) => (
  <div className="flex flex-1 items-center justify-center overflow-y-auto px-5 py-10">
    <div className="flex w-full max-w-xl flex-col items-center text-center">
      <ProtectedContent children={<Avatar user={currentUser} size="size-16" />} />
      <h1 className="mt-6 text-balance text-[clamp(1.5rem,4vw,2rem)] font-semibold leading-[1.15] tracking-[-0.02em]">
        Welcome back, {currentUser?.displayName || 'User'}
      </h1>
      <p className="mt-2 text-base text-fg-muted">Select a conversation to start messaging.</p>

      <div className="stats stats-vertical mt-8 w-full border border-line bg-surface sm:stats-horizontal">
        <div className="stat place-items-center">
          <div className="stat-title text-caption text-fg-muted">Member for</div>
          <div className="stat-value text-title-1 text-fg">
            {accountStats?.accountAge?.readable || '\u2014'}
          </div>
        </div>
        <div className="stat place-items-center">
          <div className="stat-title text-caption text-fg-muted">Connections</div>
          <div className="stat-value text-title-1 text-fg">{connections?.length || 0}</div>
        </div>
        <div className="stat place-items-center">
          <div className="stat-title text-caption text-fg-muted">Online now</div>
          <div className="stat-value text-title-1 text-fg">{onlineUsers?.length || 0}</div>
        </div>
      </div>
    </div>
  </div>
);

const MessageSkeleton = () => (
  <div className="thread-column flex flex-col gap-3" aria-hidden="true">
    <div className="skeleton h-10 w-2/3 self-start rounded-xl" />
    <div className="skeleton h-10 w-1/2 self-end rounded-xl" />
    <div className="skeleton h-16 w-3/5 self-start rounded-xl" />
  </div>
);

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
  Accept: 'application/json',
});

const getNotificationConfig = (responseData) => {
  switch (responseData?.type) {
    case 'orbit_denied':
      return { title: 'Orbit Request Denied', type: 'warning' };
    case 'message_limit_reached':
      return { title: 'Message Limit Reached', type: 'warning' };
    case 'recipient_not_ready':
      return { title: 'Secure Messaging Not Ready', type: 'warning' };
    case 'device_unreachable':
      return { title: 'Device Unreachable', type: 'warning' };
    case 'identity_changed':
      return { title: 'Security Keys Changed', type: 'warning' };
    case 'device_not_active':
      return { title: 'Device Not Approved', type: 'warning' };
    case 'user_not_found':
      return { title: 'User Not Found', type: 'error' };
    case 'validation_error':
      return { title: 'Validation Error', type: 'error' };
    case 'authorization_error':
      return { title: 'Authorization Error', type: 'error' };
    case 'error':
      return { title: 'Error', type: 'error' };
    case 'success':
      return { title: 'Success', type: 'info' };
    default:
      return { title: 'Notification', type: 'info' };
  }
};

const isMessageExpired = (messageData) => {
  if (!messageData.expiresAt) return false;
  return new Date() >= new Date(messageData.expiresAt);
};

const formatTime = (timestamp) => {
  const date = new Date(timestamp);
  const diffInHours = (new Date() - date) / (1000 * 60 * 60);
  if (diffInHours < 24) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffInHours < 168) {
    return `${Math.floor(diffInHours / 24)}d ago`;
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const formatExpirationTime = (expiresAt) => {
  const timeLeft = new Date(expiresAt).getTime() - Date.now();
  if (timeLeft <= 0) return 'Expired';
  const hours = Math.floor(timeLeft / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
};

const describeQuoted = (msg) => {
  if (!msg || msg.deletedForEveryone || msg.undecryptable) return null;
  if (msg.messageType !== 'file') return msg.content || null;
  const type = msg.fileMetadata?.fileType || '';
  if (type.startsWith('image/')) return 'Photo';
  if (type.startsWith('video/')) return 'Video';
  if (type.startsWith('audio/')) return 'Audio';
  return msg.fileMetadata?.fileName || 'File';
};

const getStatusText = (status) => {
  switch (status) {
    case 'online':
      return 'Online';
    case 'idle':
      return 'Idle';
    case 'away':
      return 'Away';
    default:
      return 'Offline';
  }
};

const createOptimisticMessage = (content, sender, recipient, replyTo) => ({
  id: `temp-${Date.now()}`,
  content,
  timestamp: new Date().toISOString(),
  sender,
  recipient,
  isOptimistic: true,
  ...(replyTo ? { replyTo } : {}),
});

const mergeMessages = (prev, incoming) => {
  const pending = prev.filter((m) => m.isOptimistic);
  const next = pending.length ? [...incoming, ...pending] : incoming;
  const prevById = new Map(prev.map((m) => [m.id, m]));
  let changed = prev.length !== next.length;
  const merged = next.map((m, i) => {
    const old = prevById.get(m.id);
    const reuse = old !== undefined && JSON.stringify(old) === JSON.stringify(m);
    if (!reuse || prev[i] !== old) changed = true;
    return reuse ? old : m;
  });
  return changed ? merged : prev;
};

const MessageArea = ({ selectedUser, currentUser, onBack, onMessageSent, onMessageReceived }) => {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [presence, setPresence] = useState({});
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [accountStats, setAccountStats] = useState(null);
  const [connections, setConnections] = useState([]);
  const [isFileUploadOpen, setFileUploadOpen] = useState(false);
  const [socket, setSocket] = useState(null);
  const [panelFor, setPanelFor] = useState(null);
  const [trust, setTrust] = useState({ state: 'unknown', verified: false });

  const [relationshipStatus, setRelationshipStatus] = useState(null);
  const [showAddFriendPopup, setShowAddFriendPopup] = useState(false);
  const [isCheckingRelationship, setIsCheckingRelationship] = useState(false);

  const [notification, setNotification] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
  });

  const [isEmojiOpen, setEmojiOpen] = useState(false);
  const [shortcode, setShortcode] = useState(null);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [reply, setReply] = useState(null);

  const rootRef = useRef(null);
  const deliveredRef = useRef(new Set());
  const messagesContainerRef = useRef(null);
  const caretRef = useRef(null);
  const textareaRef = useRef(null);
  const messageExpirationTimeoutsRef = useRef(new Map());
  const stickToBottomRef = useRef(true);
  const messagesRef = useRef([]);
  const selectedUserRef = useRef(null);
  const fetchControllerRef = useRef(null);
  const seenSentRef = useRef(new Set());
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const handlersRef = useRef({});
  const historyEntryRef = useRef(false);
  const captureSentRef = useRef(new Map());

  const selectedId = selectedUser?.eclipseId;
  const selectedUserId = selectedUser?.id || selectedUser?._id;
  const currentId = currentUser?.eclipseId;
  const currentName = currentUser?.displayName || currentUser?.username;
  const [deviceTick, setDeviceTick] = useState(0);
  const device = useDevice();
  const deviceId = device?.deviceId;
  const session = useMemo(() => ({ token: localStorage.getItem('token'), deviceId }), [deviceId]);
  const panelOpen = panelFor !== null && panelFor === selectedId;
  const openPanel = useCallback(() => setPanelFor(selectedId), [selectedId]);
  const closePanel = useCallback(() => setPanelFor(null), []);
  const userStatus = (selectedId && presence[selectedId]) || 'offline';
  const onlineUsers = useMemo(() => Object.keys(presence), [presence]);
  const suggestions = useMemo(() => (shortcode ? searchEmojis(shortcode.query, 6) : []), [shortcode]);
  const replyingId = reply && reply.peer === selectedId ? reply.id : null;
  const messagesById = useMemo(() => new Map(messages.map((msg) => [String(msg.id), msg])), [messages]);

  const startReply = useCallback(
    (messageId) => {
      setReply({ id: String(messageId), peer: selectedId });
      textareaRef.current?.focus({ preventScroll: true });
    },
    [selectedId]
  );

  const cancelReply = useCallback(() => {
    setReply(null);
    textareaRef.current?.focus({ preventScroll: true });
  }, []);

  const jumpToMessage = useCallback((messageId) => {
    const thread = messagesContainerRef.current;
    const target = thread?.querySelector(`[data-message-id="${CSS.escape(messageId)}"]`);
    if (!target) return;
    const area = thread.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    thread.scrollTo({
      top: thread.scrollTop + box.top - area.top - (area.height - box.height) / 2,
      behavior: calm ? 'auto' : 'smooth',
    });
    target.animate(
      [{ backgroundColor: 'var(--accent-soft)' }, { backgroundColor: 'var(--accent-soft)', offset: 0.6 }, { backgroundColor: 'transparent' }],
      { duration: 1400 }
    );
  }, []);

  useEffect(() => {
    setEmojiOpen(false);
    setShortcode(null);
    setReply(null);
  }, [selectedId]);

  useLayoutEffect(() => {
    if (caretRef.current === null) return;
    textareaRef.current?.setSelectionRange(caretRef.current, caretRef.current);
    caretRef.current = null;
  }, [message]);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const root = rootRef.current;
    if (!selectedId || !viewport || !root) return undefined;
    const mobile = window.matchMedia(MOBILE_QUERY);

    const reset = () => {
      root.style.top = '';
      root.style.height = '';
    };

    const sync = () => {
      if (!mobile.matches || viewport.scale > 1.01) {
        reset();
        return;
      }
      root.style.top = `${viewport.offsetTop}px`;
      root.style.height = `${viewport.height}px`;
      const thread = messagesContainerRef.current;
      if (thread && stickToBottomRef.current) thread.scrollTop = thread.scrollHeight;
    };

    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    mobile.addEventListener('change', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
      mobile.removeEventListener('change', sync);
      reset();
    };
  }, [selectedId]);

  const closeEmojiTray = useCallback((restoreFocus) => {
    setEmojiOpen(false);
    if (restoreFocus) textareaRef.current?.focus();
  }, []);

  useEffect(
    () =>
      onDeviceEvent('contact', ({ eclipseId }) => {
        if (eclipseId === selectedUserRef.current?.eclipseId) return;
        messageManager.refreshContact(session, eclipseId).catch(() => {});
      }),
    [session]
  );

  useEffect(
    () =>
      onDeviceEvent('devices', () => {
        if (currentId) messageManager.refreshContact(session, currentId).catch(() => {});
      }),
    [session, currentId]
  );

  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    setTrust({ state: 'unknown', verified: false });
    const apply = (result) => {
      if (active) setTrust({ state: result.state, verified: result.verified });
    };
    const refresh = async () => {
      await messageManager.refreshContact(session, selectedId).catch(() => {});
      await identityManager.check(session, selectedId).then(apply).catch(() => {});
    };
    identityManager.status(session, selectedId).then(apply).catch(() => {});
    refresh();
    const off = onDeviceEvent('contact', ({ eclipseId }) => {
      if (eclipseId !== selectedId) return;
      refresh().then(() => {
        if (active) setDeviceTick((tick) => tick + 1);
      });
    });
    return () => {
      active = false;
      off();
    };
  }, [selectedId, session]);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const showNotification = useCallback((title, text, type = 'info') => {
    setNotification({ isOpen: true, title, message: text, type });
  }, []);

  const closeNotification = useCallback(() => {
    setNotification((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const setupMessageExpirationTimeout = useCallback((messageData) => {
    if (!messageData.expiresAt || !messageData.isSeen) return;

    const timeouts = messageExpirationTimeoutsRef.current;
    const existing = timeouts.get(messageData.id);
    if (existing) clearTimeout(existing);

    const timeUntilExpiration = new Date(messageData.expiresAt).getTime() - Date.now();

    if (timeUntilExpiration > 0) {
      const timeoutId = setTimeout(() => {
        setMessages((prev) => prev.filter((msg) => msg.id !== messageData.id));
        timeouts.delete(messageData.id);
        messageManager.deleteLocal(session, [messageData.id]).catch(() => {});
      }, timeUntilExpiration);
      timeouts.set(messageData.id, timeoutId);
    } else {
      timeouts.delete(messageData.id);
      setMessages((prev) => prev.filter((msg) => msg.id !== messageData.id));
      messageManager.deleteLocal(session, [messageData.id]).catch(() => {});
    }
  }, [session]);

  const fetchConversation = useCallback(
    async ({ silent = false } = {}) => {
      const eclipseId = selectedUserRef.current?.eclipseId;
      if (!eclipseId) return;

      fetchControllerRef.current?.abort();
      const controller = new AbortController();
      fetchControllerRef.current = controller;

      try {
        const loaded = await messageManager.loadConversation(session, eclipseId);
        if (controller.signal.aborted) return;
        const valid = loaded.filter((msg) => !isMessageExpired(msg));
        setMessages((prev) => {
          const delivered = deliveredRef.current;
          const current = prev.some((msg) => delivered.has(msg.id))
            ? prev.filter((msg) => !delivered.has(msg.id))
            : prev;
          return mergeMessages(current, valid);
        });
        valid.forEach((msg) => {
          if (msg.expiresAt) setupMessageExpirationTimeout(msg);
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (!silent) {
          if (error?.status) {
            const config = getNotificationConfig(error);
            showNotification(config.title, error.message, config.type);
          } else {
            console.error('Error fetching conversation:', error);
            showNotification('Network Error', 'Failed to load conversation', 'error');
          }
          setMessages([]);
        }
      }
    },
    [session, setupMessageExpirationTimeout, showNotification]
  );

  const applyDeletion = useCallback(
    (messageId, scope) => {
      const timeouts = messageExpirationTimeoutsRef.current;
      clearTimeout(timeouts.get(messageId));
      timeouts.delete(messageId);
      setMessages((prev) =>
        scope === 'everyone'
          ? prev.map((msg) =>
              msg.id === messageId
                ? {
                    ...msg,
                    deletedForEveryone: true,
                    content: '',
                    messageType: 'text',
                    fileMetadata: null,
                    downloadStatus: null,
                    isSavedBySender: false,
                    isSavedByReceiver: false,
                    reactions: [],
                  }
                : msg
            )
          : prev.filter((msg) => msg.id !== messageId)
      );
      messageManager.deleteLocal(session, [messageId]).catch(() => {});
    },
    [session]
  );

  const handleDeleteMessage = useCallback(
    async (messageId, scope) => {
      try {
        const res = await fetch(`${API}/messages/${messageId}?scope=${scope}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          return data.message || "Couldn't delete the message. Try again.";
        }
        applyDeletion(messageId, scope);
        fetchConversation({ silent: true });
        return null;
      } catch (error) {
        console.error('Error deleting message:', error);
        return "Couldn't delete the message. Check your connection and try again.";
      }
    },
    [applyDeletion, fetchConversation]
  );

  const handleReact = useCallback(
    async (messageId, emoji) => {
      const recipientEclipseId = selectedUserRef.current?.eclipseId;
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId) return msg;
          const others = (msg.reactions || []).filter((r) => !r.isMine);
          const mine = emoji ? [{ eclipseId: currentId, emoji, isMine: true }] : [];
          return { ...msg, reactions: [...others, ...mine] };
        })
      );
      try {
        await messageManager.setReaction(session, { messageId, recipientEclipseId, emoji });
      } catch (error) {
        console.error('Error reacting to message:', error);
        showNotification("Couldn't react", error.message || 'Try again.', 'error');
      }
      fetchConversation({ silent: true });
    },
    [session, currentId, fetchConversation, showNotification]
  );

  useEffect(() => {
    handlersRef.current = {
      session,
      currentName,
      fetchConversation,
      applyDeletion,
      setupMessageExpirationTimeout,
      onMessageReceived,
      onBack,
      panelOpen,
      closePanel,
      isFileUploadOpen,
      closeFileUpload: () => setFileUploadOpen(false),
      isEmojiOpen,
      closeEmoji: () => setEmojiOpen(false),
    };
  });

  useEffect(() => {
    if (!selectedId || relationshipStatus !== 'friends' || trust.state === 'changed') return undefined;

    return onCaptureAttempt(async () => {
      if (!messagesRef.current.some((msg) => msg.messageType !== 'capture_notice')) return;
      const sentAt = captureSentRef.current;
      if (Date.now() - (sentAt.get(selectedId) || 0) < CAPTURE_COOLDOWN_MS) return;
      sentAt.set(selectedId, Date.now());

      try {
        await messageManager.sendCaptureNotice(session, { recipientEclipseId: selectedId });
        fetchConversation({ silent: true });
      } catch (error) {
        sentAt.delete(selectedId);
        console.warn('Capture notice not sent:', error);
      }
    });
  }, [selectedId, relationshipStatus, trust.state, session, fetchConversation]);

  const markMessageAsSeen = useCallback(
    (messageId) => {
      if (!messageId || !socket || !selectedId || !currentId) return;
      if (seenSentRef.current.has(messageId)) return;
      seenSentRef.current.add(messageId);
      socket.emit('message_seen', {
        messageId,
        roomId: [currentId, selectedId].sort().join('_'),
        receiverId: currentId,
      });
    },
    [socket, selectedId, currentId]
  );

  useEffect(() => {
    setRelationshipStatus(null);
    setShowAddFriendPopup(false);
    setIsCheckingRelationship(false);

    if (!selectedUserId || !currentId) return;
    let cancelled = false;

    setIsCheckingRelationship(true);

    (async () => {
      try {
        const res = await fetch(`${API}/orbits/check-relationship/${selectedUserId}`, {
          headers: authHeaders(),
        });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          if (cancelled) return;
          setRelationshipStatus(data.status);
          setShowAddFriendPopup(data.status === 'none');
        } else {
          const errorData = await res.json();
          console.error('Error checking relationship status:', errorData.message);
          setRelationshipStatus('none');
          setShowAddFriendPopup(true);
        }
      } catch (error) {
        if (cancelled) return;
        console.error('Error checking relationship status:', error);
        setRelationshipStatus('none');
        setShowAddFriendPopup(true);
      } finally {
        if (!cancelled) setIsCheckingRelationship(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedUserId, currentId]);

  useEffect(() => {
    if (!selectedId) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (document.querySelector('dialog[open]')) return;
        if (replyingId) {
          cancelReply();
          return;
        }
        onBack();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedId, onBack, replyingId, cancelReply]);

  useEffect(() => {
    if (selectedId) {
      if (isMobileViewport() && !historyEntryRef.current) {
        pushChatHistoryEntry();
        historyEntryRef.current = true;
      }
    } else if (historyEntryRef.current) {
      historyEntryRef.current = false;
      window.history.back();
    }
  }, [selectedId]);

  useEffect(() => {
    const handlePopState = () => {
      if (!historyEntryRef.current) return;
      const handlers = handlersRef.current;
      if (handlers.panelOpen) {
        handlers.closePanel();
        pushChatHistoryEntry();
        return;
      }
      if (handlers.isFileUploadOpen) {
        handlers.closeFileUpload();
        pushChatHistoryEntry();
        return;
      }
      if (handlers.isEmojiOpen) {
        handlers.closeEmoji();
        pushChatHistoryEntry();
        return;
      }
      historyEntryRef.current = false;
      handlers.onBack();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!currentId) return;
    let cancelled = false;

    const load = async (path, onData, networkMessage) => {
      try {
        const res = await fetch(`${API}${path}`, { headers: authHeaders() });
        if (cancelled) return;
        if (res.ok) {
          onData(await res.json());
        } else {
          const errorData = await res.json();
          const config = getNotificationConfig(errorData);
          showNotification(config.title, errorData.message, config.type);
        }
      } catch (error) {
        if (cancelled) return;
        console.error(networkMessage, error);
        showNotification('Network Error', networkMessage, 'error');
      }
    };

    load('/users/account-stats', (data) => setAccountStats(data.accountStats), 'Failed to fetch account statistics');
    load('/users/connections', (data) => setConnections(data.connections || []), 'Failed to fetch connections');

    return () => {
      cancelled = true;
    };
  }, [currentId, showNotification]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !currentId) return undefined;

    const s = io(API_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.on('connect', () => {
      s.emit('user_authenticated', { eclipseId: currentId, username: handlersRef.current.currentName });
      const current = selectedUserRef.current;
      if (current?.eclipseId) {
        s.emit('join_room', [currentId, current.eclipseId].sort().join('_'));
        s.emit('check_user_status', { eclipseId: current.eclipseId });
      }
    });

    s.on('disconnect', () => {
      setPresence({});
    });

    s.on('user_status_update', ({ eclipseId, status }) => {
      if (!eclipseId) return;
      setPresence((prev) => {
        if (!status || status === 'offline') {
          if (!(eclipseId in prev)) return prev;
          const next = { ...prev };
          delete next[eclipseId];
          return next;
        }
        if (prev[eclipseId] === status) return prev;
        return { ...prev, [eclipseId]: status };
      });
    });

    s.on('online_users_list', (list) => {
      const next = {};
      (list || []).forEach((u) => {
        if (u?.eclipseId && u.status && u.status !== 'offline') next[u.eclipseId] = u.status;
      });
      setPresence(next);
    });

    s.on('message_seen_update', ({ messageId, seenAt, expiresAt }) => {
      const target = messagesRef.current.find((msg) => msg.id === messageId);
      if (!target) return;
      const updated = {
        ...target,
        isSeen: true,
        seenAt,
        expiresAt: expiresAt || target.expiresAt,
      };
      messageManager
        .applyMeta(handlersRef.current.session, messageId, {
          isSeen: true,
          seenAt: seenAt ? new Date(seenAt).toISOString() : null,
          ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
        })
        .catch(() => {});
      setMessages((prev) => prev.map((msg) => (msg.id === messageId ? updated : msg)));
      if (updated.expiresAt) handlersRef.current.setupMessageExpirationTimeout(updated);
    });

    s.on('user_typing', (data) => {
      if (data.eclipseId === selectedUserRef.current?.eclipseId) {
        setIsUserTyping(data.isTyping);
      }
    });

    const refetch = () => handlersRef.current.fetchConversation({ silent: true });
    s.on('receive_message', async (payload) => {
      try {
        const fresh = await messageManager.ingest(handlersRef.current.session, payload);
        if (fresh && handlersRef.current.onMessageReceived) handlersRef.current.onMessageReceived();
      } catch (error) {
        console.error('Error handling incoming message:', error);
      }
      refetch();
    });
    s.on('message_deleted', ({ messageId, scope }) => {
      if (messageId) handlersRef.current.applyDeletion(messageId, scope);
    });
    [...LEGACY_MESSAGE_EVENTS, ...PERMISSION_EVENTS, 'message_reaction'].forEach((event) => s.on(event, refetch));

    const detachDeviceEvents = attachDeviceEvents(s);

    const pingInterval = setInterval(() => s.emit('ping'), 30000);

    setSocket(s);

    return () => {
      clearInterval(pingInterval);
      detachDeviceEvents();
      s.disconnect();
      setSocket(null);
      setPresence({});
    };
  }, [currentId]);

  useEffect(() => {
    if (!socket || !selectedId) return;
    socket.emit('check_user_status', { eclipseId: selectedId });
    if (currentId) {
      socket.emit('join_room', [currentId, selectedId].sort().join('_'));
    }
  }, [socket, selectedId, currentId]);

  useEffect(() => {
    const cleanupInterval = setInterval(() => {
      setMessages((prev) => {
        const next = prev.filter((msg) => !isMessageExpired(msg));
        return next.length === prev.length ? prev : next;
      });
      messageManager.purgeExpired(session).catch(() => {});
    }, 30000);
    return () => clearInterval(cleanupInterval);
  }, [session]);

  useEffect(() => {
    if (!selectedId || messages.length === 0 || !currentId) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const messageId = entry.target.dataset.messageId;
          const target = messagesRef.current.find((msg) => msg.id === messageId);
          if (target && target.sender.eclipseId !== currentId && !target.isSeen) {
            markMessageAsSeen(messageId);
          }
        });
      },
      { root: messagesContainerRef.current, threshold: 0.5 }
    );

    document.querySelectorAll('[data-message-id]').forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [messages, selectedId, currentId, markMessageAsSeen]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const timeouts = messageExpirationTimeoutsRef.current;

    stickToBottomRef.current = true;
    seenSentRef.current.clear();
    setIsUserTyping(false);
    setIsLoading(true);
    fetchConversation().finally(() => {
      if (active) setIsLoading(false);
    });

    return () => {
      active = false;
      fetchControllerRef.current?.abort();
      timeouts.forEach((timeoutId) => clearTimeout(timeoutId));
      timeouts.clear();
    };
  }, [selectedId, fetchConversation]);

  useEffect(() => {
    if (!selectedId) return;
    const tick = () => {
      if (document.visibilityState === 'visible') fetchConversation({ silent: true });
    };
    const interval = setInterval(tick, POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [selectedId, fetchConversation]);

  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el || isLoading) return;
    if (stickToBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight });
    }
  }, [messages.length, lastMessageId, isUserTyping, isLoading, replyingId]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [message, selectedId]);

  useEffect(() => () => clearTimeout(typingTimerRef.current), []);

  const handleMessagesScroll = useCallback(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  const handleSendFriendRequest = async () => {
    if (!selectedUser || !currentUser) return;

    try {
      const res = await fetch(`${API}/orbits/request`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiverId: selectedUserId }),
      });
      const data = await res.json();

      if (res.ok) {
        setRelationshipStatus('pending_sent');
        setShowAddFriendPopup(false);
        showNotification('Request Sent', `Orbit request sent to ${selectedUser.displayName}`, 'success');
      } else {
        const config = getNotificationConfig(data);
        showNotification(config.title, data.message, config.type);
      }
    } catch (error) {
      console.error('Error sending friend request:', error);
      showNotification('Network Error', 'Failed to send orbit request', 'error');
    }
  };

  const handleSaveMessage = useCallback(
    async (messageId) => {
      try {
        const target = messagesRef.current.find((msg) => msg.id === messageId);
        const isFromMe = target?.sender?.eclipseId === currentId;
        const isSavedByMe = isFromMe ? target?.isSavedBySender : target?.isSavedByReceiver;
        const endpoint = isSavedByMe ? 'unsave' : 'save';

        const res = await fetch(`${API}/messages/${endpoint}/${messageId}`, {
          method: 'PATCH',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        });

        if (res.ok) {
          const data = await res.json();
          messageManager
            .applyMeta(session, messageId, {
              isSavedBySender: data.isSavedBySender,
              isSavedByReceiver: data.isSavedByReceiver,
              expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
            })
            .catch(() => {});
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === messageId
                ? {
                    ...msg,
                    isSavedBySender: data.isSavedBySender,
                    isSavedByReceiver: data.isSavedByReceiver,
                    expiresAt: data.expiresAt,
                  }
                : msg
            )
          );

          if (data.isSavedBySender && data.isSavedByReceiver) {
            const timeouts = messageExpirationTimeoutsRef.current;
            const timeoutId = timeouts.get(messageId);
            if (timeoutId) {
              clearTimeout(timeoutId);
              timeouts.delete(messageId);
            }
          } else if (data.expiresAt) {
            setupMessageExpirationTimeout({
              id: messageId,
              expiresAt: data.expiresAt,
              isSeen: target?.isSeen,
            });
          }
        } else {
          const errorData = await res.json();
          console.error('Error updating message:', errorData.message);
        }
      } catch (error) {
        console.error('Error updating message:', error);
      }
    },
    [currentId, session, setupMessageExpirationTimeout]
  );

  const handlePermissionChange = useCallback((messageId, downloadStatus) => {
    setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, downloadStatus } : msg)));
  }, []);

  const stopTyping = () => {
    clearTimeout(typingTimerRef.current);
    if (isTypingRef.current && socket && selectedId) {
      socket.emit('typing_stop', { recipientEclipseId: selectedId });
    }
    isTypingRef.current = false;
  };

  const handleSendMessage = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (!message.trim() || isSending || !selectedUser) return;

    if (relationshipStatus === 'none') {
      showNotification('Orbit Required', 'You need to establish an orbit connection to send messages', 'warning');
      return;
    }

    setIsSending(true);
    const messageToSend = replaceShortcodes(message.trim());
    const pendingReply = replyingId ? reply : null;
    const optimisticMessage = createOptimisticMessage(messageToSend, currentUser, selectedUser, pendingReply?.id);

    stickToBottomRef.current = true;
    setMessages((prev) => [...prev, optimisticMessage]);
    setMessage('');
    setShortcode(null);
    setEmojiOpen(false);
    setReply(null);
    stopTyping();

    try {
      await messageManager.sendText(session, {
        recipientEclipseId: selectedUser.eclipseId,
        text: messageToSend,
        replyTo: pendingReply?.id,
      });
      deliveredRef.current.add(optimisticMessage.id);
      fetchConversation({ silent: true });
      if (onMessageSent) onMessageSent();
    } catch (error) {
      setMessages((prev) => prev.filter((msg) => msg.id !== optimisticMessage.id));
      setMessage(messageToSend);
      setReply((current) => current || pendingReply);
      if (error?.status || error instanceof MessageError) {
        const config = getNotificationConfig(error);
        showNotification(config.title, error.message, config.type);
        if (error.type === 'identity_changed') {
          identityManager
            .check(session, selectedUser.eclipseId)
            .then((result) => setTrust({ state: result.state, verified: result.verified }))
            .catch(() => {});
        }
      } else {
        console.error('Error sending message:', error);
        showNotification('Network Error', 'Failed to send message', 'error');
      }
    } finally {
      setIsSending(false);
      if (window.matchMedia('(pointer: fine)').matches) {
        requestAnimationFrame(() => textareaRef.current?.focus({ preventScroll: true }));
      }
    }
  };

  const notifyTyping = () => {
    if (!socket || !selectedId) return;

    socket.emit('user_activity');

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('typing_start', { recipientEclipseId: selectedId });
    }

    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit('typing_stop', { recipientEclipseId: selectedId });
    }, 1000);
  };

  const syncShortcode = (value, caret) => {
    const next = findShortcodeQuery(value, caret);
    if (next?.query !== shortcode?.query || next?.start !== shortcode?.start) setActiveSuggestion(0);
    setShortcode(next);
  };

  const replaceRange = (start, end, text) => {
    caretRef.current = start + text.length;
    setMessage(message.slice(0, start) + text + message.slice(end));
    setShortcode(null);
    notifyTyping();
  };

  const insertEmoji = (char) => {
    const el = textareaRef.current;
    replaceRange(el?.selectionStart ?? message.length, el?.selectionEnd ?? message.length, char);
  };

  const applySuggestion = (suggestion) => {
    if (!shortcode || !suggestion) return;
    replaceRange(shortcode.start, shortcode.end, suggestion.char);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;

    if (suggestions.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActiveSuggestion((index) => (index + step + suggestions.length) % suggestions.length);
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
        e.preventDefault();
        applySuggestion(suggestions[activeSuggestion]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShortcode(null);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      handleSendMessage(e);
    }
  };

  const handleInputChange = (e) => {
    const { value, selectionStart } = e.target;
    const converted = value.length > message.length ? convertTypedShortcode(value, selectionStart) : null;

    if (converted) {
      caretRef.current = converted.caret;
      setMessage(converted.value);
      setShortcode(null);
    } else {
      setMessage(value);
      syncShortcode(value, selectionStart);
    }

    notifyTyping();
  };

  const timeline = useMemo(() => {
    return messages.map((msg, i) => {
      const prev = messages[i - 1];
      const next = messages[i + 1];
      const mine = msg.sender?.eclipseId;
      const isNotice = msg.messageType === 'capture_notice';
      const joinsPrev =
        !isNotice &&
        prev &&
        prev.messageType !== 'capture_notice' &&
        prev.sender?.eclipseId === mine &&
        sameDay(prev.timestamp, msg.timestamp) &&
        new Date(msg.timestamp) - new Date(prev.timestamp) < GROUP_GAP_MS;
      const joinsNext =
        !isNotice &&
        next &&
        next.messageType !== 'capture_notice' &&
        next.sender?.eclipseId === mine &&
        sameDay(next.timestamp, msg.timestamp) &&
        new Date(next.timestamp) - new Date(msg.timestamp) < GROUP_GAP_MS;

      let groupPosition = 'single';
      if (joinsPrev && joinsNext) groupPosition = 'middle';
      else if (joinsPrev) groupPosition = 'last';
      else if (joinsNext) groupPosition = 'first';

      return {
        msg,
        groupPosition,
        startsGroup: !joinsPrev,
        dayLabel: !prev || !sameDay(prev.timestamp, msg.timestamp) ? formatDayLabel(msg.timestamp) : null,
      };
    });
  }, [messages]);

  if (!selectedUser) {
    return (
      <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col bg-bg text-fg">
        <AccountOverview
          currentUser={currentUser}
          accountStats={accountStats}
          onlineUsers={onlineUsers}
          connections={connections}
        />
        <GuideSlot />
        <NotificationModal
          isOpen={notification.isOpen}
          onClose={closeNotification}
          title={notification.title}
          message={notification.message}
          type={notification.type}
        />
      </div>
    );
  }

  const canSend = message.trim() && !isSending && relationshipStatus === 'friends' && trust.state !== 'changed';
  const savedCount = messages.filter((msg) => msg.isSavedBySender || msg.isSavedByReceiver).length;
  const lockLabel =
    trust.state === 'changed'
      ? 'Security code changed'
      : trust.state === 'verified'
      ? 'End-to-end encrypted and verified'
      : 'End-to-end encrypted';
  const LockIcon = trust.state === 'changed' ? TriangleAlert : trust.state === 'verified' ? ShieldCheck : Lock;

  const authorOf = (msg) => (msg?.sender?.eclipseId === currentId ? 'You' : selectedUser.displayName);
  const replyTarget = replyingId ? messagesById.get(replyingId) : null;

  const placeholder =
    trust.state === 'changed'
      ? 'Review the new security code to keep messaging.'
      : relationshipStatus === 'none'
      ? `Send an orbit request to ${selectedUser.displayName} to start messaging...`
      : relationshipStatus === 'pending_sent'
      ? `Waiting for ${selectedUser.displayName} to accept your orbit request...`
      : relationshipStatus === 'pending_received'
      ? `${selectedUser.displayName} sent you an orbit request. Check your notifications.`
      : `Message ${selectedUser.displayName}`;

  return (
    <div
      ref={rootRef}
      className="relative isolate flex h-full min-h-0 min-w-0 flex-1 flex-col bg-bg text-fg max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:z-10 max-md:h-dvh"
      onContextMenu={(e) => {
        e.preventDefault();
      }}
    >
      <Wallpaper />
      <div className="chat-header shrink-0">
        <button
          type="button"
          className="shrink-0 cursor-pointer rounded-full"
          onClick={openPanel}
          aria-label={`Open contact info for ${selectedUser.displayName}`}
        >
          <ProtectedContent
            children={<Avatar user={selectedUser} size="size-9" />}
          />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1">
            <h3 className="min-w-0 text-title-3">
              <button type="button" className="block max-w-full cursor-pointer truncate rounded-sm text-left" onClick={openPanel}>
                {selectedUser.displayName}
              </button>
            </h3>
            <button
              type="button"
              className={`group flex shrink-0 cursor-pointer items-center rounded-md p-1 transition-colors ${
                trust.state === 'changed'
                  ? 'text-warning hover:bg-warning-soft'
                  : 'text-fg-muted hover:bg-accent-soft hover:text-accent-text focus-visible:bg-accent-soft focus-visible:text-accent-text'
              }`}
              onClick={openPanel}
              aria-label={`${lockLabel}. Open security details`}
            >
              <LockIcon size={14} strokeWidth={1.5} aria-hidden="true" />
              <span
                className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-200 ease-enter group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr]"
                aria-hidden="true"
              >
                <span className="overflow-hidden whitespace-nowrap">
                  <span className="pl-1.5 pr-0.5 text-caption">{lockLabel}</span>
                </span>
              </span>
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-caption text-fg-muted">
            <span className={`status ${statusDotClass(userStatus)}`} aria-hidden="true" />
            {getStatusText(userStatus)}
          </p>
        </div>
        <div className="tooltip tooltip-bottom" data-tip="Close conversation">
          <button
            type="button"
            className="text-fg-muted hover:text-accent focus-visible:text-fg rounded-full p-1 transition-all hover:rotate-90  duration-150"
            onClick={onBack}
            aria-label="Close conversation"
          >
            <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" className="md:hidden" />
            <X size={20} strokeWidth={1.5} aria-hidden="true" className="hidden md:block" />
          </button>
        </div>
      </div>

      {trust.state === 'changed' && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-line bg-warning-soft px-4 py-2.5 text-caption text-fg"
        >
          <span className="flex min-w-0 items-center gap-2">
            <TriangleAlert size={16} strokeWidth={1.5} className="shrink-0 text-warning" aria-hidden="true" />
            <span className="truncate">Your security code with {selectedUser.displayName} changed.</span>
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={openPanel}>
            Review
          </button>
        </div>
      )}

      <div
        className="thread-scroll relative min-h-0 flex-1 overflow-x-hidden overscroll-contain"
        ref={messagesContainerRef}
        onScroll={handleMessagesScroll}
        aria-busy={isLoading}
      >
        {isLoading ? (
          <MessageSkeleton />
        ) : messages.length === 0 ? (
          <div className="empty-state h-full">
            <MessageSquare size={32} strokeWidth={1.5} className="text-fg-subtle" aria-hidden="true" />
            <h3 className="text-title-3 text-fg">No messages yet</h3>
            <p className="max-w-xs text-body">Say hello to {selectedUser.displayName}.</p>
          </div>
        ) : (
          <div className="thread-column flex flex-col" role="log" aria-live="polite">
            {timeline.map(({ msg, groupPosition, startsGroup, dayLabel }, index) => (
              <React.Fragment key={msg.id}>
                {dayLabel && <p className="date-separator">{dayLabel}</p>}
                <div className={index === 0 || dayLabel ? '' : startsGroup ? 'mt-3' : 'mt-0.5'}>
                  <MessageBubble
                    message={msg}
                    isFromMe={msg.sender?.eclipseId === currentId}
                    formatTime={formatTime}
                    formatExpirationTime={formatExpirationTime}
                    onSaveMessage={handleSaveMessage}
                    onPermissionChange={handlePermissionChange}
                    onDeleteMessage={handleDeleteMessage}
                    onReact={handleReact}
                    onReply={startReply}
                    onQuoteClick={jumpToMessage}
                    replyAuthor={msg.replyTo ? authorOf(messagesById.get(msg.replyTo)) : undefined}
                    replyText={msg.replyTo ? describeQuoted(messagesById.get(msg.replyTo)) : undefined}
                    groupPosition={groupPosition}
                    peerName={selectedUser.displayName}
                  />
                </div>
              </React.Fragment>
            ))}

            {isUserTyping && (
              <div className="mt-3 flex items-center gap-2">
                <div className="bubble bubble-in flex items-center">
                  <span className="loading loading-dots loading-sm text-fg-subtle" aria-hidden="true" />
                </div>
                <span className="text-caption text-fg-subtle">{selectedUser.displayName} is typing</span>
              </div>
            )}
          </div>
        )}
      </div>

      {showAddFriendPopup && !isCheckingRelationship && relationshipStatus === 'none' && (
        <AddFriendPopup
          onAccept={handleSendFriendRequest}
          onClose={() => setShowAddFriendPopup(false)}
          username={selectedUser.displayName}
          customMessage={`Ready to create an orbit with ${selectedUser.displayName}?`}
          isVisible={true}
        />
      )}

      <div className="composer-wrap shrink-0">
        <div className="relative mx-auto w-full max-w-190">
          {isEmojiOpen && <EmojiTray onSelect={insertEmoji} onClose={closeEmojiTray} />}

          {suggestions.length > 0 && (
            <ul
              id="emoji-suggestions"
              role="listbox"
              aria-label="Emoji suggestions"
              className="menu anim-menu absolute bottom-full left-0 z-30 mb-2 w-64 max-w-full flex-nowrap"
            >
              {suggestions.map((suggestion, index) => (
                <li
                  key={suggestion.char}
                  id={`emoji-suggestion-${index}`}
                  role="option"
                  aria-selected={index === activeSuggestion}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    className={`menu-item ${index === activeSuggestion ? 'bg-selected' : ''}`}
                    onPointerDown={(e) => e.preventDefault()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applySuggestion(suggestion)}
                  >
                    <span className="text-lg leading-none" aria-hidden="true">{suggestion.char}</span>
                    <span className="truncate">:{suggestion.name}:</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {replyingId && (
            <div className="anim-menu mb-2 flex items-center gap-2 rounded-lg border border-line bg-surface py-2 pl-3 pr-2">
              <Reply size={16} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden="true" />
              <div className="reply-quote mb-0 min-w-0 flex-1" role="status">
                {describeQuoted(replyTarget) ? (
                  <>
                    <span className="block truncate text-label text-fg">Replying to {authorOf(replyTarget)}</span>
                    <span className="line-clamp-2 wrap-anywhere">{describeQuoted(replyTarget)}</span>
                  </>
                ) : (
                  <span className="italic">Original message unavailable</span>
                )}
              </div>
              <button type="button" className="btn btn-ghost btn-square btn-sm" onClick={cancelReply} aria-label="Cancel reply">
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          )}

          <form onSubmit={handleSendMessage} className="composer">
            <div className="pointer-fine:tooltip pointer-fine:tooltip-top" data-tip="Attach file">
              <button
                className="btn btn-ghost btn-square btn-sm"
                type="button"
                onClick={() => setFileUploadOpen(true)}
                aria-label="Attach file"
              >
                <Paperclip size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <textarea
              ref={textareaRef}
              value={message}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onSelect={(e) => syncShortcode(e.target.value, e.target.selectionStart)}
              onBlur={() => setShortcode(null)}
              aria-autocomplete="list"
              aria-controls={suggestions.length ? 'emoji-suggestions' : undefined}
              aria-activedescendant={suggestions.length ? `emoji-suggestion-${activeSuggestion}` : undefined}
              placeholder={placeholder}
              aria-label={`Message ${selectedUser.displayName}`}
              className="textarea textarea-ghost composer-field text-message h-9 min-h-9 flex-1 rounded-md px-2 py-1.5 leading-6 focus:outline-none focus:bg-transparent"
              rows="1"
            />
            <div className="pointer-fine:tooltip pointer-fine:tooltip-top" data-tip="Emoji">
              <button
                type="button"
                data-emoji-toggle
                className={`btn btn-ghost btn-square btn-sm ${isEmojiOpen ? 'bg-selected text-fg' : ''}`}
                onClick={() => {
                  setShortcode(null);
                  setEmojiOpen((open) => !open);
                }}
                aria-label="Emoji"
                aria-haspopup="dialog"
                aria-expanded={isEmojiOpen}
              >
                <Smile size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <div className="pointer-fine:tooltip pointer-fine:tooltip-top" data-tip="Send message">
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                className={`btn  btn-sm ${canSend ? 'btn-primary' : 'btn-ghost text-fg-subtle'}`}
                aria-label="Send message">
                <Send size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      </div>

      <FileUpload
        isOpen={isFileUploadOpen}
        onClose={() => setFileUploadOpen(false)}
        recipientEclipseId={selectedId}
        onFilesSent={() => {
          fetchConversation({ silent: true });
          setFileUploadOpen(false);
        }}
      />
      {panelOpen && (
        <ContactInfoPanel
          key={`${selectedId}:${deviceTick}`}
          user={selectedUser}
          session={session}
          statusText={getStatusText(userStatus)}
          statusDotClass={statusDotClass(userStatus)}
          savedCount={savedCount}
          onTrustChange={setTrust}
          onClose={closePanel}
        />
      )}
      <NotificationModal
        isOpen={notification.isOpen}
        onClose={closeNotification}
        title={notification.title}
        message={notification.message}
        type={notification.type}
      />
    </div>
  );
};

export default MessageArea;