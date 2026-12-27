/* eslint-disable react-hooks/set-state-in-effect */  
/* eslint-disable react-hooks/static-components */
import { memo, useState, useEffect, useRef, useId } from "react";
import { motion } from "framer-motion";
import {Check,CheckCheck,Bookmark,BookmarkMinus,Camera,Copy,Download,Clock,
  CircleAlert,Info,X,Image as ImageIcon,Video,Music,FileText,FileSpreadsheet,Presentation,FileArchive,
  File as FileIcon,Trash2,Reply,
} from "lucide-react";
import LazyImageLoader from "../ui/LazyImageLoader";
import MusicComponent from "./MusicComponent";
import VideoComponent from "./VideoComponent";
import DownloadRequestDialog from "../ui/DownloadRequestDialog";
import MessageContextMenu from "./MessageContextMenu";
import DeleteMessageDialog from "./DeleteMessageDialog";

const DELETED_TEXT = "This message was removed from space";
const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 10;
const SWIPE_TRIGGER = 56;
const SWIPE_LIMIT = 72;
const SWIPE_IGNORE = 'input, video, [role="slider"]';
const UNAVAILABLE_TEXT = "Original message unavailable";

const API_BASE =`${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;

const getFileIcon = (fileType) => {
  if (fileType?.startsWith("image/")) return ImageIcon;
  if (fileType?.startsWith("video/")) return Video;
  if (fileType?.startsWith("audio/")) return Music;
  if (fileType?.startsWith("application/pdf")) return FileText;
  if (fileType?.includes("word") || fileType?.includes("document")) return FileText;
  if (fileType?.includes("sheet") || fileType?.includes("excel")) return FileSpreadsheet;
  if (fileType?.includes("presentation") || fileType?.includes("powerpoint")) return Presentation;
  if (fileType?.includes("zip") || fileType?.includes("rar") || fileType?.includes("7z")) return FileArchive;
  return FileIcon;
};

const formatFileSize = (bytes) => {
  if (!bytes) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
};

const saveBlob = async (url, name) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch file");
  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 0);
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const describeTimeLeft = (ms) => {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return { label: `${s}s`, spoken: plural(s, "second") };
  const m = Math.floor(s / 60);
  if (m < 60) return { label: `${m}m`, spoken: plural(m, "minute") };
  const h = Math.floor(m / 60);
  if (h < 24) return { label: `${h}h`, spoken: plural(h, "hour") };
  const d = Math.floor(h / 24);
  return { label: `${d}d`, spoken: plural(d, "day") };
};

const OCCLUDER_X = [19, 14, 11, 9, 7.8];
const stepFor = (fraction) => {
  if (fraction > 0.875) return 0;
  if (fraction > 0.625) return 1;
  if (fraction > 0.375) return 2;
  if (fraction > 0.125) return 3;
  return 4;
};

const ExpiryGlyph = ({ step }) => {
  const maskId = `m${useId().replace(/:/g, "")}`;
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="expiry-glyph">
      <defs>
        <mask id={maskId}>
          <rect width="14" height="14" fill="white" />
          <circle cx={OCCLUDER_X[step]} cy="7" r="6" fill="black" />
        </mask>
      </defs>
      <circle cx="7" cy="7" r="6" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
};

const IconAction = ({ tip, wrapperClassName = "", children, ...props }) => (
  <div className={`tooltip tooltip-top ${wrapperClassName}`} data-tip={tip}>
    <button type="button" className="p-0.5 mx-1.5 hover:text-accent hover:scale-150 transition-all duration-300 ease-in-out " aria-label={tip} {...props}>
      {children}
    </button>
  </div>
);

const MessageBubble = ({
  message,
  isFromMe,
  formatTime,
  onSaveMessage,
  onCopyMessage,
  onPermissionChange,
  onDeleteMessage,
  onReact,
  onReply,
  onQuoteClick,
  replyAuthor,
  replyText,
  groupPosition = "single",
  peerName,
}) => {
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expiry, setExpiry] = useState(null);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [deleteScope, setDeleteScope] = useState(null);

  const pressTimerRef = useRef(null);
  const pressStartRef = useRef(null);
  const longPressedRef = useRef(false);
  const swipeRef = useRef(null);
  const swipeRowRef = useRef(null);
  const swipeHintRef = useRef(null);

  const totalTimeRef = useRef(null);
  const viewerRef = useRef(null);
  const viewerTitleId = useId();
  const copyTimerRef = useRef(null);

  const isSavedByMe = isFromMe ? message.isSavedBySender : message.isSavedByReceiver;
  const isSavedByOther = isFromMe ? message.isSavedByReceiver : message.isSavedBySender;
  const isSavedByBoth = message.isSavedBySender && message.isSavedByReceiver;

  const isMediaFile = message.messageType === "file";
  const isImage = isMediaFile && message.fileMetadata?.fileType?.startsWith("image/");
  const isAudio = isMediaFile && message.fileMetadata?.fileType?.startsWith("audio/");
  const isVideo = isMediaFile && message.fileMetadata?.fileType?.startsWith("video/");
  const isEndOfGroup = groupPosition === "single" || groupPosition === "last";

  const downloadStatus = message.downloadStatus;
  const hasPendingRequest = isFromMe && isMediaFile && downloadStatus === "pending";
  const requesterName =
    message.receiver?.displayName || message.receiver?.username || "The recipient";

  useEffect(() => {
    return () => {
      clearTimeout(copyTimerRef.current);
      clearTimeout(pressTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasPendingRequest) setRequestOpen(false);
  }, [hasPendingRequest]);

  useEffect(() => {
    setMenuAnchor(null);
    if (isSavedByBoth || message.deletedForEveryone) setDeleteScope(null);
  }, [isSavedByBoth, message.deletedForEveryone]);

  useEffect(() => {
    const dialog = viewerRef.current;
    if (!dialog) return;
    if (imageViewerOpen && !dialog.open) dialog.showModal();
    if (!imageViewerOpen && dialog.open) dialog.close();
  }, [imageViewerOpen]);

  useEffect(() => {
    totalTimeRef.current = null;
    if (!message.isSeen || !message.expiresAt || isSavedByBoth) {
      setExpiry(null);
      return;
    }

    const tick = () => {
      const left = new Date(message.expiresAt).getTime() - Date.now();
      if (left <= 0) {
        setExpiry(null);
        return;
      }
      if (totalTimeRef.current == null) totalTimeRef.current = left;
      const step = stepFor(left / totalTimeRef.current);
      const { label, spoken } = describeTimeLeft(left);
      setExpiry((prev) =>
        prev && prev.label === label && prev.step === step ? prev : { label, spoken, step }
      );
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [message.isSeen, message.expiresAt, isSavedByBoth]);

  const handleSaveClick = async () => {
    setIsActionLoading(true);
    try {
      await onSaveMessage(message.id);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleCopyClick = async () => {
    try {
      if (onCopyMessage) await onCopyMessage(message.content);
      else await navigator.clipboard.writeText(message.content);
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn("Copy failed:", err);
    }
  };

  const handleBubbleClick = () => {
    if (!isMediaFile && !message.deletedForEveryone) setShowActions((v) => !v);
  };

  const openMenu = (anchor) => {
    if (!message.isOptimistic && (canReact || menuItems.length)) setMenuAnchor(anchor);
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    cancelLongPress();
    openMenu(e.currentTarget);
  };

  const cancelLongPress = () => clearTimeout(pressTimerRef.current);

  const handlePointerDown = (e) => {
    longPressedRef.current = false;
    cancelLongPress();
    if (e.pointerType !== "touch") return;
    const { clientX, clientY, currentTarget } = e;
    pressStartRef.current = { x: clientX, y: clientY };
    pressTimerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      openMenu(currentTarget);
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e) => {
    const start = pressStartRef.current;
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_SLOP) {
      cancelLongPress();
    }
  };

  const handleClickCapture = (e) => {
    if (!longPressedRef.current) return;
    longPressedRef.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const moveSwipe = (offset) => {
    const row = swipeRowRef.current;
    const hint = swipeHintRef.current;
    if (!row || !hint) return;
    row.style.transition = offset ? "none" : "translate 180ms var(--ease-enter)";
    row.style.translate = offset ? `${offset}px` : "";
    hint.style.opacity = offset ? String(Math.min(offset / SWIPE_TRIGGER, 1)) : "";
  };

  const startSwipe = (e) => {
    swipeRef.current = null;
    if (!canReply || e.pointerType !== "touch" || !e.isPrimary || e.target.closest(SWIPE_IGNORE)) return;
    swipeRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false, offset: 0 };
  };

  const trackSwipe = (e) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;

    if (!swipe.active) {
      if (dx < -LONG_PRESS_SLOP || (Math.abs(dy) > LONG_PRESS_SLOP && Math.abs(dy) >= Math.abs(dx))) {
        swipeRef.current = null;
        return;
      }
      if (dx <= LONG_PRESS_SLOP || dx < Math.abs(dy) * 1.5) return;
      swipe.active = true;
      longPressedRef.current = true;
      cancelLongPress();
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    const offset = Math.max(0, Math.min(dx - LONG_PRESS_SLOP, SWIPE_LIMIT));
    if (offset >= SWIPE_TRIGGER && swipe.offset < SWIPE_TRIGGER) navigator.vibrate?.(10);
    swipe.offset = offset;
    moveSwipe(offset);
  };

  const endSwipe = (e) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.id !== e.pointerId) return;
    swipeRef.current = null;
    if (!swipe.active) return;
    moveSwipe(0);
    if (e.type === "pointerup" && swipe.offset >= SWIPE_TRIGGER) onReply(message.id);
  };

  const openImageViewer = (e) => {
    e.stopPropagation();
    setImageViewerOpen(true);
  };

  const handleDownload = async (e) => {
    e?.stopPropagation();
    setDownloadError("");
    const { fileUrl, fileName } = message.fileMetadata;
    try {
      if (isFromMe) {
        await saveBlob(fileUrl, fileName);
        return;
      }

      const response = await fetch(`${API_BASE}/messages/download/request/${message.id}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json",
        },
      });
      const data = await response.json();

      if (data.type === "auto_granted" || data.type === "already_granted") {
        await saveBlob(data.fileMetadata?.fileUrl || fileUrl, fileName);
      } else if (data.type === "permission_requested" || data.type === "already_pending") {
        onPermissionChange(message.id, "pending");
      } else if (data.type === "permission_denied") {
        onPermissionChange(message.id, "denied");
      } else if (!response.ok) {
        setDownloadError(data.message || "Couldn't request the file. Try again.");
      }
    } catch (error) {
      console.error("Download error:", error);
      setDownloadError("Couldn't download the file. Try again.");
    }
  };

  const respondToRequest = async (action) => {
    try {
      const response = await fetch(`${API_BASE}/messages/download/respond/${message.id}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requesterEclipseId: message.receiver.eclipseId,
          action,
        }),
      });
      const data = await response.json();
      if (!response.ok) return data.message || "Couldn't send your answer. Try again.";
      onPermissionChange(message.id, data.status);
      return null;
    } catch (error) {
      console.error("Permission response error:", error);
      return "Couldn't send your answer. Check your connection and try again.";
    }
  };

  const FileGlyph = getFileIcon(message.fileMetadata?.fileType);

  const savedLabel = isSavedByBoth
    ? "Saved by both"
    : isSavedByMe
    ? "Saved"
    : isSavedByOther
    ? "Saved by them"
    : null;

  const savedBorderClass = isSavedByBoth
    ? "border-fg"
    : savedLabel
    ? "border-accent"
    : "";

  if (message.messageType === "capture_notice") {
  return (
    <div className="flex w-full justify-center py-1" data-message-id={message.id}>
      <p className="flex items-center gap-2 text-center text-caption text-accent">
        <Camera size={14} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
        <span>
          {isFromMe ? "You" : peerName || "Your contact"} tried to capture this chat
          {" \u00b7 "}
          {formatTime(message.timestamp)}
        </span>
      </p>
    </div>
  );
}

  const renderDownloadButton = () => {
    if (downloadStatus === "pending") {
      return (
        <button type="button" className="flex flex-row gap-2 text-fg-muted" disabled>
          <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
          Waiting for permission
        </button>
      );
    }
    if (downloadStatus === "denied") {
      return (
        <span className="inline-flex items-center gap-2 px-1 text-caption text-danger">
          <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
          Download not allowed
        </span>
      );
    }
    return (
      <button type="button" className="flex flex-row gap-2.5 py-2.5 px-5 rounded-2xl bg-accent hover:bg-accent/80" onClick={handleDownload}>
        <Download size={16} strokeWidth={1.5} aria-hidden="true" />
        Download
      </button>
    );
  };

  const handleMenuSelect = (key) => {
    if (key === "reply") onReply(message.id);
    else if (key === "copy") handleCopyClick();
    else if (key === "save") handleSaveClick();
    else setDeleteScope(key === "delete-me" ? "me" : "everyone");
  };

  const canReply =
    Boolean(onReply) && !message.deletedForEveryone && !message.isOptimistic && !message.undecryptable;
  const hasTextActions = !isMediaFile && !message.isOptimistic && !message.deletedForEveryone;
  const showQuote = Boolean(message.replyTo) && !message.deletedForEveryone;

  const menuItems = [
    canReply && { key: "reply", label: "Reply", icon: Reply },
    !isMediaFile && !message.deletedForEveryone && { key: "copy", label: "Copy", icon: Copy },
    !isMediaFile && !message.deletedForEveryone && {
      key: "save",
      label: isSavedByMe ? "Unsave" : "Save",
      icon: isSavedByMe ? BookmarkMinus : Bookmark,
    },
    !isSavedByBoth && {
      key: "delete-me",
      label: "Delete for me",
      icon: Trash2,
      destructive: true,
      divider: canReply || (!isMediaFile && !message.deletedForEveryone),
    },
    isFromMe && !isSavedByBoth && !message.deletedForEveryone && {
      key: "delete-everyone",
      label: "Delete for everyone",
      icon: Trash2,
      destructive: true,
    },
  ].filter(Boolean);

  const canReact = Boolean(onReact) && !message.deletedForEveryone && !message.isOptimistic;
  const reactions = message.reactions || [];
  const myReaction = reactions.find((r) => r.isMine)?.emoji;
  const reactionGroups = [...new Set(reactions.map((r) => r.emoji))].map((emoji) => ({
    emoji,
    count: reactions.filter((r) => r.emoji === emoji).length,
    mine: emoji === myReaction,
  }));

  const showMeta = isEndOfGroup || expiry || savedLabel || message.isOptimistic;

  const renderDelivery = () => {
    if (!isFromMe) return null;
    if (message.isOptimistic) {
      return (
        <span className="inline-flex items-center">
          <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
          <span className="sr-only">Sending</span>
        </span>
      );
    }
    if (message.isSeen) {
      return (
        <span className="inline-flex items-center text-accent-text">
          <CheckCheck size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="sr-only">Read</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center">
        <Check size={16} strokeWidth={1.5} aria-hidden="true" />
        <span className="sr-only">Sent</span>
      </span>
    );
  };

  return (
    <>
      <div
        className={`group flex w-full flex-col ${isFromMe ? "items-end" : "items-start"} ${
          message.isOptimistic ? "opacity-70" : ""
        }`}
        data-message-id={message.id}
      >
        <div className="relative w-full">
          {canReply && (
            <span
              ref={swipeHintRef}
              className="pointer-events-none absolute left-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md bg-selected text-fg-muted opacity-0"
              aria-hidden="true"
            >
              <Reply size={16} strokeWidth={1.5} />
            </span>
          )}
        <div
          ref={swipeRowRef}
          className={`flex w-full items-center gap-1 [touch-action:pan-y_pinch-zoom] ${isFromMe ? "flex-row-reverse" : "flex-row"} ${reactionGroups.length ? "mb-3.5" : ""}`}
          onPointerDown={startSwipe}
          onPointerMove={trackSwipe}
          onPointerUp={endSwipe}
          onPointerCancel={endSwipe}
        >
          <div
            className={`bubble relative min-w-0 pointer-coarse:select-none [-webkit-touch-callout:none] ${isFromMe ? "bubble-out" : "bubble-in"} ${savedBorderClass}`}
            data-group={groupPosition}
            title={formatTime(message.timestamp)}
            onClick={handleBubbleClick}
            onClickCapture={handleClickCapture}
            onContextMenu={handleContextMenu}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={cancelLongPress}
            onPointerCancel={cancelLongPress}
            tabIndex={0}
          >
            {showQuote &&
              (replyText ? (
                <button
                  type="button"
                  className="reply-quote block w-full min-w-40 cursor-pointer text-left"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuoteClick(message.replyTo);
                  }}
                >
                  <span className="block truncate text-label text-fg">{replyAuthor}</span>
                  <span className="line-clamp-2">{replyText}</span>
                </button>
              ) : (
                <p className="reply-quote italic">{UNAVAILABLE_TEXT}</p>
              ))}

            {message.deletedForEveryone ? (
              <p className="text-message italic text-fg-muted">{DELETED_TEXT}</p>
            ) : isMediaFile ? (
              isImage ? (
                <button
                  type="button"
                  className="block max-w-full overflow-hidden rounded-sm"
                  onClick={openImageViewer}
                  aria-label={`Open image ${message.fileMetadata.fileName}`}
                >
                  <LazyImageLoader
                    src={message.fileMetadata.fileUrl}
                    alt={message.fileMetadata.fileName}
                    className="max-h-90 rounded-sm object-cover"
                  />
                </button>
              ) : isAudio ? (
                <MusicComponent
                  src={message.fileMetadata.fileUrl}
                  fileName={message.fileMetadata.fileName}
                  seed={String(message.id)}
                />
              ) : isVideo ? (
                <VideoComponent
                  key={message.fileMetadata.fileUrl}
                  src={message.fileMetadata.fileUrl}
                  fileName={message.fileMetadata.fileName}
                />
              ) : (
                <div className="flex items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-md bg-selected text-fg-muted">
                    <FileGlyph size={20} strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-label" title={message.fileMetadata.fileName}>
                      {message.fileMetadata.fileName}
                    </p>
                    <p className="text-caption text-fg-muted">
                      {formatFileSize(message.fileMetadata.fileSize)}
                    </p>
                  </div>
                </div>
              )
            ) : (
              <p className="text-message whitespace-pre-wrap">{message.content}</p>
            )}

            {reactionGroups.length > 0 && (
              <div
                data-reactions
                className={`absolute -bottom-3.5 z-10 flex h-6 overflow-hidden rounded-md border border-line bg-elevated text-body ${isFromMe ? "right-2" : "left-2"}`}
                onClick={(e) => e.stopPropagation()}
              >
                {reactionGroups.map(({ emoji, count, mine }) => (
                  <button
                    key={emoji}
                    type="button"
                    className={`flex items-center gap-1 px-1.5 leading-none ${mine ? "cursor-pointer bg-accent-soft" : ""}`}
                    onClick={mine ? () => onReact(message.id, null) : undefined}
                    disabled={!mine}
                    aria-label={mine ? `Remove your ${emoji} reaction` : `${peerName || "Your contact"} reacted ${emoji}`}
                  >
                    <span aria-hidden="true">{emoji}</span>
                    {count > 1 && <span className="text-micro text-fg-muted">{count}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {hasPendingRequest && (
            <motion.div
              className="tooltip tooltip-top shrink-0"
              data-tip="Download request"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            >
              <button
                type="button"
                className="btn btn-square btn-sm relative border-0 bg-accent-soft text-accent-text"
                aria-label={`${requesterName} wants to download this file. Review request`}
                aria-haspopup="dialog"
                onClick={() => setRequestOpen(true)}
              >
                <Info size={18} strokeWidth={1.5} aria-hidden="true" />
                <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-accent" aria-hidden="true" />
              </button>
            </motion.div>
          )}

          {(canReply || hasTextActions) && (
            <div
              className={`flex shrink-0 items-center transition-opacity duration-120 focus-within:opacity-100 group-hover:opacity-100 ${
                isFromMe ? "flex-row-reverse" : ""
              } ${showActions ? "opacity-100" : "opacity-0"}`}
            >
              {canReply && (
                <IconAction tip="Reply" wrapperClassName="pointer-coarse:hidden" onClick={() => onReply(message.id)}>
                  <Reply size={16} strokeWidth={1.5} aria-hidden="true" />
                </IconAction>
              )}
              {hasTextActions && (
                <>
                  <IconAction
                    tip={isSavedByMe ? "Unsave message" : "Save message"}
                    onClick={handleSaveClick}
                    disabled={isActionLoading}
                    aria-busy={isActionLoading}
                  >
                    {isSavedByMe ? (
                      <BookmarkMinus size={16} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Bookmark size={16} strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </IconAction>
                  <IconAction tip={copied ? "Copied" : "Copy message"} onClick={handleCopyClick}>
                    {copied ? (
                      <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Copy size={16} strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </IconAction>
                </>
              )}
            </div>
          )}
        </div>
        </div>

        {isMediaFile && !isFromMe && <div className="mt-1">{renderDownloadButton()}</div>}

        {downloadError && (
          <p role="alert" className="mt-1 flex items-center gap-2 text-caption text-danger">
            <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
            {downloadError}
          </p>
        )}

        {showMeta && (
          <div className="msg-meta">
            {isEndOfGroup && <span>{formatTime(message.timestamp)}</span>}

            {isEndOfGroup && renderDelivery()}

            {expiry && (
              <span className="expiry">
                <ExpiryGlyph step={expiry.step} />
                <span aria-hidden="true">{expiry.label}</span>
                <span className="sr-only">Disappears in {expiry.spoken}</span>
              </span>
            )}

            {savedLabel && (
              <span className="inline-flex items-center gap-1">
                <Bookmark size={12} strokeWidth={1.5} aria-hidden="true" />
                {savedLabel}
              </span>
            )}
          </div>
        )}
      </div>

      {menuAnchor && (
        <MessageContextMenu
          anchor={menuAnchor}
          align={isFromMe ? "end" : "start"}
          items={menuItems}
          onSelect={handleMenuSelect}
          onReact={canReact ? (emoji) => onReact(message.id, emoji) : undefined}
          myReaction={myReaction}
          onClose={() => setMenuAnchor(null)}
        />
      )}

      {deleteScope && (
        <DeleteMessageDialog
          scope={deleteScope}
          peerName={peerName}
          onConfirm={() => onDeleteMessage(message.id, deleteScope)}
          onClose={() => setDeleteScope(null)}
        />
      )}

      {hasPendingRequest && requestOpen && (
        <DownloadRequestDialog
          requesterName={requesterName}
          fileName={message.fileMetadata.fileName}
          onRespond={respondToRequest}
          onClose={() => setRequestOpen(false)}
        />
      )}

      {isImage && (
        <dialog
          ref={viewerRef}
          onClose={() => setImageViewerOpen(false)}
          aria-labelledby={viewerTitleId}
          className="modal bg-scrim!"
        >
          {imageViewerOpen && (
            <div className="modal-box flex max-h-dvh w-auto max-w-[96vw] flex-col items-center gap-3 border border-line bg-elevated! p-4 text-fg shadow-dialog">
              <div className="flex w-full items-center gap-2">
                <p id={viewerTitleId} className="min-w-0 flex-1 truncate text-accent-text text-center">
                  {message.fileMetadata.fileName}
                </p>
                
                <form method="dialog">
                  <button
                    type="submit"
                    className="text-danger hover:text-danger/80 hover:rotate-90 hover:scale-120 transition-all duration-300 ease-in-out"
                    aria-label="Close"
                    autoFocus
                  >
                    <X size={20} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </form>
              </div>
              <LazyImageLoader
                eager
                src={message.fileMetadata.fileUrl}
                alt={message.fileMetadata.fileName}
                className="min-w-60 rounded-md"
                imgClassName="h-auto max-h-[75dvh] w-auto max-w-[88vw] object-contain"
              />
              {downloadError && (
                <p role="alert" className="flex items-center gap-2 text-caption text-danger">
                  <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
                  {downloadError}
                </p>
              )}
              <div className="h-0.5 w-full bg-line" />
              {isFromMe ? (
                  <button type="button" className="flex flex-row gap-1  bg-accent py-2.5 px-10 rounded-2xl hover:bg-accent/80 " onClick={handleDownload}>
                    <Download size={16} strokeWidth={1.5} aria-hidden="true" />
                    Download
                  </button>
                ) : (
                  renderDownloadButton()
                )}
            </div>
          )}
          <form method="dialog" className="modal-backdrop">
            <button type="submit" aria-label="Close image viewer">
              close
            </button>
          </form>
        </dialog>
      )}
    </>
  );
};

export default memo(MessageBubble);