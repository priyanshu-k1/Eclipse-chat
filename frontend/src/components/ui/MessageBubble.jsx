/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/static-components */
import { memo, useState, useEffect, useRef, useId } from "react";
import {
  Check,
  CheckCheck,
  Bookmark,
  BookmarkMinus,
  Copy,
  Download,
  Clock,
  CircleAlert,
  X,
  Image as ImageIcon,
  Video,
  Music,
  FileText,
  FileSpreadsheet,
  Presentation,
  FileArchive,
  File as FileIcon,
} from "lucide-react";
import LazyImageLoader from "../ui/LazyImageLoader";

const API_BASE = "http://localhost:5001/api";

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

const IconAction = ({ tip, children, ...props }) => (
  <div className="tooltip tooltip-top" data-tip={tip}>
    <button type="button" className="btn btn-ghost btn-square btn-sm" aria-label={tip} {...props}>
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
  currentUser,
  socket,
  groupPosition = "single",
}) => {
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expiry, setExpiry] = useState(null);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [downloadPermissionStatus, setDownloadPermissionStatus] = useState(null);
  const [downloadError, setDownloadError] = useState("");
  const [showPermissionRequest, setShowPermissionRequest] = useState(false);
  const [pendingRequester, setPendingRequester] = useState(null);

  const totalTimeRef = useRef(null);
  const viewerRef = useRef(null);
  const viewerTitleId = useId();
  const copyTimerRef = useRef(null);

  const isSavedByMe = isFromMe ? message.isSavedBySender : message.isSavedByReceiver;
  const isSavedByOther = isFromMe ? message.isSavedByReceiver : message.isSavedBySender;
  const isSavedByBoth = message.isSavedBySender && message.isSavedByReceiver;

  const isMediaFile = message.messageType === "file";
  const isImage = isMediaFile && message.fileMetadata?.fileType?.startsWith("image/");
  const isEndOfGroup = groupPosition === "single" || groupPosition === "last";

  useEffect(() => {
    return () => clearTimeout(copyTimerRef.current);
  }, []);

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

  useEffect(() => {
    if (!socket || !isMediaFile) return;

    const sameMessage = (id) => String(message.id).trim() === String(id).trim();

    const handlePermissionRequest = (data) => {
      if (sameMessage(data.messageId)) {
        setPendingRequester(data.requester);
        setShowPermissionRequest(true);
      }
    };

    const handlePermissionResponse = (data) => {
      if (sameMessage(data.messageId)) {
        setDownloadPermissionStatus(data.status);
        setShowPermissionRequest(false);
      }
    };

    socket.on("download_permission_request", handlePermissionRequest);
    socket.on("download_permission_response", handlePermissionResponse);
    return () => {
      socket.off("download_permission_request", handlePermissionRequest);
      socket.off("download_permission_response", handlePermissionResponse);
    };
  }, [socket, isMediaFile, message.id]);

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
    if (!isMediaFile) setShowActions((v) => !v);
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

      const existingPermission = message.fileMetadata?.downloadPermissions?.find(
        (p) => p.userId === currentUser._id
      );
      if (existingPermission?.status === "granted") {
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

      if (!response.ok) {
        setDownloadError(data.message || "Couldn't request the file. Try again.");
        return;
      }
      if (data.type === "auto_granted" || data.type === "already_granted") {
        await saveBlob(data.fileMetadata?.fileUrl || fileUrl, fileName);
      } else if (data.type === "permission_requested") {
        setDownloadPermissionStatus("pending");
      }
    } catch (error) {
      console.error("Download error:", error);
      setDownloadError("Couldn't download the file. Try again.");
    }
  };

  const handlePermissionResponse = async (action) => {
    try {
      const response = await fetch(`${API_BASE}/messages/download/respond/${message.id}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requesterEclipseId: pendingRequester.eclipseId,
          action,
        }),
      });
      if (response.ok) {
        setShowPermissionRequest(false);
        setPendingRequester(null);
      }
    } catch (error) {
      console.error("Permission response error:", error);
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

  const renderDownloadButton = () => {
    if (downloadPermissionStatus === "pending") {
      return (
        <button type="button" className="btn btn-ghost btn-sm" disabled>
          <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
          Waiting for permission
        </button>
      );
    }
    if (downloadPermissionStatus === "denied") {
      return (
        <span className="inline-flex items-center gap-2 px-1 text-caption text-danger">
          <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
          Download not allowed
        </span>
      );
    }
    return (
      <button type="button" className="btn btn-ghost btn-sm" onClick={handleDownload}>
        <Download size={16} strokeWidth={1.5} aria-hidden="true" />
        Download
      </button>
    );
  };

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
        <div className={`flex w-full items-center gap-1 ${isFromMe ? "flex-row-reverse" : "flex-row"}`}>
          <div
            className={`bubble min-w-0 ${isFromMe ? "bubble-out" : "bubble-in"}`}
            data-group={groupPosition}
            title={formatTime(message.timestamp)}
            onClick={handleBubbleClick}
          >
            {isMediaFile ? (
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
          </div>

          {!isMediaFile && !message.isOptimistic && (
            <div
              className={`flex shrink-0 items-center transition-opacity duration-120 focus-within:opacity-100 group-hover:opacity-100 ${
                showActions ? "opacity-100" : "opacity-0"
              }`}
            >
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
            </div>
          )}
        </div>

        {isFromMe && showPermissionRequest && pendingRequester && (
          <div role="alert" className="alert alert-soft mt-2 max-w-full flex-wrap gap-3 px-3 py-2 text-caption">
            <span className="min-w-0 text-fg">
              {pendingRequester.displayName || pendingRequester.username} wants to download this file.
            </span>
            <div className="flex shrink-0 gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => handlePermissionResponse("deny")}>
                Deny
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handlePermissionResponse("grant")}
              >
                Allow
              </button>
            </div>
          </div>
        )}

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
                <p id={viewerTitleId} className="min-w-0 flex-1 truncate text-label">
                  {message.fileMetadata.fileName}
                </p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownload}>
                  <Download size={16} strokeWidth={1.5} aria-hidden="true" />
                  Download
                </button>
                <form method="dialog">
                  <button
                    type="submit"
                    className="btn btn-ghost btn-square btn-sm"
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