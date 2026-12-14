/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { io } from 'socket.io-client';
import { ArrowUp, ChevronLeft, MessageSquare, Paperclip, X } from 'lucide-react';

import MessageBubble from '../ui/MessageBubble.jsx';
import NotificationModal from '../ui/NotificationModal.jsx';
import AddFriendPopup from '../ui/AddFriendPopup.jsx';
import FileUpload from '../ui/FileUpload.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
const API = `${API_URL}/api`;
const POLL_INTERVAL_MS = 5000;
const NEW_MESSAGE_EVENTS = ['receive_message', 'new_message', 'message_received'];
const PERMISSION_EVENTS = ['download_permission_request', 'download_permission_response'];
const GROUP_GAP_MS = 5 * 60 * 1000;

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
      <Avatar user={currentUser} size="size-16" />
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

const MessageArea = ({ selectedUser, currentUser, onBack, onMessageSent }) => {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [userStatus, setUserStatus] = useState('offline');
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [accountStats, setAccountStats] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [connections, setConnections] = useState([]);
  const [isFileUploadOpen, setFileUploadOpen] = useState(false);
  const [socket, setSocket] = useState(null);

  const [relationshipStatus, setRelationshipStatus] = useState(null);
  const [showAddFriendPopup, setShowAddFriendPopup] = useState(false);
  const [isCheckingRelationship, setIsCheckingRelationship] = useState(false);

  const [notification, setNotification] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
  });

  const messagesContainerRef = useRef(null);
  const textareaRef = useRef(null);
  const messageExpirationTimeoutsRef = useRef(new Map());
  const stickToBottomRef = useRef(true);
  const messagesRef = useRef([]);
  const selectedUserRef = useRef(null);
  const fetchControllerRef = useRef(null);
  const seenSentRef = useRef(new Set());
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);

  const selectedId = selectedUser?.eclipseId;
  const selectedUserId = selectedUser?.id;
  const currentId = currentUser?.eclipseId;
  const currentName = currentUser?.displayName || currentUser?.username;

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
      }, timeUntilExpiration);
      timeouts.set(messageData.id, timeoutId);
    } else {
      timeouts.delete(messageData.id);
      setMessages((prev) => prev.filter((msg) => msg.id !== messageData.id));
    }
  }, []);

  const fetchConversation = useCallback(
    async ({ silent = false } = {}) => {
      const eclipseId = selectedUserRef.current?.eclipseId;
      if (!eclipseId) return;

      fetchControllerRef.current?.abort();
      const controller = new AbortController();
      fetchControllerRef.current = controller;

      try {
        const res = await fetch(`${API}/messages/conversation/${eclipseId}`, {
          headers: authHeaders(),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (res.ok) {
          const data = await res.json();
          if (controller.signal.aborted) return;
          const valid = (data.messages || []).filter((msg) => !isMessageExpired(msg));
          setMessages((prev) => mergeMessages(prev, valid));
          valid.forEach((msg) => {
            if (msg.expiresAt) setupMessageExpirationTimeout(msg);
          });
        } else if (!silent) {
          const errorData = await res.json();
          const config = getNotificationConfig(errorData);
          showNotification(config.title, errorData.message, config.type);
          setMessages([]);
        }
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (!silent) {
          console.error('Error fetching conversation:', error);
          showNotification('Network Error', 'Failed to load conversation', 'error');
          setMessages([]);
        }
      }
    },
    [setupMessageExpirationTimeout, showNotification]
  );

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
    if (!selectedUserId || !currentId) return;
    let cancelled = false;

    setRelationshipStatus(null);
    setShowAddFriendPopup(false);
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
        onBack();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedId, onBack]);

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
    load('/users/online-users', (data) => setOnlineUsers(data.onlineUsers || []), 'Failed to fetch online users');
    load('/users/connections', (data) => setConnections(data.connections || []), 'Failed to fetch connections');

    return () => {
      cancelled = true;
    };
  }, [currentId, showNotification]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !currentId) return;

    const s = io(API_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.emit('user_authenticated', { eclipseId: currentId, username: currentName });

    s.on('user_status_update', (data) => {
      if (data.eclipseId === selectedUserRef.current?.eclipseId) {
        setUserStatus(data.status);
      }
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
      setMessages((prev) => prev.map((msg) => (msg.id === messageId ? updated : msg)));
      if (updated.expiresAt) setupMessageExpirationTimeout(updated);
    });

    s.on('online_users_list', (list) => {
      const current = selectedUserRef.current;
      if (current) {
        const user = list.find((u) => u.eclipseId === current.eclipseId);
        setUserStatus(user ? user.status : 'offline');
      }
      setOnlineUsers(list);
    });

    s.on('user_typing', (data) => {
      if (data.eclipseId === selectedUserRef.current?.eclipseId) {
        setIsUserTyping(data.isTyping);
      }
    });

    const refetch = () => fetchConversation({ silent: true });
    [...NEW_MESSAGE_EVENTS, ...PERMISSION_EVENTS].forEach((event) => s.on(event, refetch));

    const pingInterval = setInterval(() => s.emit('ping'), 30000);

    setSocket(s);

    return () => {
      clearInterval(pingInterval);
      s.disconnect();
      setSocket(null);
    };
  }, [currentId, currentName, fetchConversation, setupMessageExpirationTimeout]);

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
    }, 30000);
    return () => clearInterval(cleanupInterval);
  }, []);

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
  }, [messages.length, lastMessageId, isUserTyping, isLoading]);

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
      const res = await fetch(`${API}/orbits/send-request`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiverId: selectedUser.id }),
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

          const config = getNotificationConfig(data);
          showNotification(config.title, data.message, config.type);
        } else {
          const errorData = await res.json();
          const config = getNotificationConfig(errorData);
          showNotification(config.title, errorData.message, config.type);
        }
      } catch (error) {
        console.error('Error updating message:', error);
        showNotification('Network Error', 'Failed to update message', 'error');
      }
    },
    [currentId, setupMessageExpirationTimeout, showNotification]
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
    const messageToSend = message.trim();
    const optimisticMessage = {
      id: `temp-${Date.now()}`,
      content: messageToSend,
      timestamp: new Date().toISOString(),
      sender: currentUser,
      recipient: selectedUser,
      isOptimistic: true,
    };

    stickToBottomRef.current = true;
    setMessages((prev) => [...prev, optimisticMessage]);
    setMessage('');
    stopTyping();

    try {
      const res = await fetch(`${API}/messages/send`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEclipseId: selectedUser.eclipseId,
          content: messageToSend,
        }),
      });

      const data = await res.json();
      setMessages((prev) => prev.filter((msg) => msg.id !== optimisticMessage.id));

      if (!res.ok) {
        console.error('Failed to send message:', data.message);
        const config = getNotificationConfig(data);
        showNotification(config.title, data.message, config.type);
        setMessage(messageToSend);
      } else {
        fetchConversation({ silent: true });
        if (onMessageSent) onMessageSent();
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages((prev) => prev.filter((msg) => msg.id !== optimisticMessage.id));
      setMessage(messageToSend);
      showNotification('Network Error', 'Failed to send message', 'error');
    } finally {
      setIsSending(false);
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      handleSendMessage(e);
    }
  };

  const handleInputChange = (e) => {
    setMessage(e.target.value);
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

  const timeline = useMemo(() => {
    return messages.map((msg, i) => {
      const prev = messages[i - 1];
      const next = messages[i + 1];
      const mine = msg.sender?.eclipseId;
      const joinsPrev =
        prev &&
        prev.sender?.eclipseId === mine &&
        sameDay(prev.timestamp, msg.timestamp) &&
        new Date(msg.timestamp) - new Date(prev.timestamp) < GROUP_GAP_MS;
      const joinsNext =
        next &&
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
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-bg text-fg">
        <AccountOverview
          currentUser={currentUser}
          accountStats={accountStats}
          onlineUsers={onlineUsers}
          connections={connections}
        />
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

  const canSend = message.trim() && !isSending && relationshipStatus === 'friends';

  const placeholder =
    relationshipStatus === 'none'
      ? `Send an orbit request to ${selectedUser.displayName} to start messaging...`
      : relationshipStatus === 'pending_sent'
      ? `Waiting for ${selectedUser.displayName} to accept your orbit request...`
      : relationshipStatus === 'pending_received'
      ? `${selectedUser.displayName} sent you an orbit request. Check your notifications.`
      : `Message ${selectedUser.displayName}`;

  return (
    <div
      className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-bg text-fg max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:z-10 max-md:h-dvh"
      onContextMenu={(e) => {
        e.preventDefault();
      }}
    >
      <div className="chat-header">
        <Avatar user={selectedUser} size="size-9" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-title-3">{selectedUser.displayName}</h3>
          <p className="flex items-center gap-1.5 text-caption text-fg-muted">
            <span className={`status ${statusDotClass(userStatus)}`} aria-hidden="true" />
            {getStatusText(userStatus)}
          </p>
        </div>
        <div className="tooltip tooltip-bottom" data-tip="Close conversation">
          <button
            type="button"
            className="btn btn-ghost btn-square btn-sm"
            onClick={onBack}
            aria-label="Close conversation"
          >
            <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" className="md:hidden" />
            <X size={20} strokeWidth={1.5} aria-hidden="true" className="hidden md:block" />
          </button>
        </div>
      </div>

      <div
        className="thread-scroll min-h-0 flex-1"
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
                    groupPosition={groupPosition}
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
        <form onSubmit={handleSendMessage} className="composer">
          <div className="tooltip tooltip-top" data-tip="Attach file">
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
            placeholder={placeholder}
            aria-label={`Message ${selectedUser.displayName}`}
            className="textarea textarea-ghost composer-field text-message h-9 min-h-9 flex-1 rounded-md px-2 py-1.5 leading-6 focus:outline-none focus:bg-transparent"
            rows="1"
          />
          <div className="tooltip tooltip-top" data-tip="Send message">
            <button
              type="submit"
              className={`btn btn-square btn-sm ${canSend ? 'btn-primary' : 'btn-ghost text-fg-subtle'}`}
              aria-label="Send message"
            >
              <ArrowUp size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </form>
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