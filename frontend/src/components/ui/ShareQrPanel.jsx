import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Link2, MessageCircle, Share2 } from "lucide-react";
import EclipseIdCard from "./EclipseIdCard";
import { buildShareLink } from "../../utils/eclipseLink";
import { createIdCardImage } from "../../utils/idCardImage";
import ShareQRWallpaper from "../../wallpapers/ShareQRWallpaper";

const BUTTON = "btn h-10 w-full pointer-coarse:h-11 rounded-md border-0 text-label shadow-none disabled:opacity-40";
const SECONDARY = `${BUTTON} bg-selected text-fg hover:brightness-110`;

const getInitials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] || "")
    .join("")
    .toUpperCase();

const getJoinedAt = (user) => {
  if (user?.createdAt) return user.createdAt;
  const id = user?.id || user?._id;
  return /^[a-f\d]{24}$/i.test(id || "") ? parseInt(id.slice(0, 8), 16) * 1000 : null;
};

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const download = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const ShareQrPanel = ({ isOpen, user }) => {
  const [copied, setCopied] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!isOpen) return null;

  const eclipseId = user?.eclipseId || "";
  const shareUrl = eclipseId ? buildShareLink(eclipseId) : "";
  const data = {
    name: user?.displayName || "User",
    eclipseId,
    shareUrl,
    joined: formatDate(getJoinedAt(user)),
    avatar: user?.avatar || "",
    initials: getInitials(user?.displayName || "User"),
  };

  const copy = async (key, value) => {
    setError("");
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch (copyError) {
      console.error("Copy failed:", copyError);
      setError("Couldn't copy. Check clipboard permission and try again.");
    }
  };

  const shareOnWhatsApp = () => {
    const welcomeUrl = `${new URL(shareUrl).origin}/welcome`;
    const message = `Hey! Add me on Eclipse Chat using my ID @${eclipseId}:\n${shareUrl}\n\nNew to Eclipse? ${welcomeUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  const exportCard = async (share) => {
    setError("");
    setBusy(true);
    try {
      const element = rootRef.current;
      const wide = element.querySelector(".idc-stage").offsetWidth > element.querySelector(".idc-stage").offsetHeight;
      const blob = await createIdCardImage({ data, qr: element.querySelector(".idc > canvas"), wide, element });
      const fileName = `eclipse-id-${eclipseId}.png`;
      const file = new File([blob], fileName, { type: "image/png" });
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "My Eclipse ID card" });
        } catch (shareError) {
          if (shareError.name === "NotAllowedError") download(blob, fileName);
          else if (shareError.name !== "AbortError") throw shareError;
        }
      } else {
        download(blob, fileName);
      }
    } catch (exportError) {
      console.error("Card export failed:", exportError);
      setError("Couldn't create the card image. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={rootRef} className="relative isolate min-h-full w-full overflow-hidden">
      <ShareQRWallpaper />
      <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-4 text-center font-sans">
        <EclipseIdCard {...data} shareUrl={shareUrl} />

        <p className="mt-4 text-caption text-fg-muted">
          <span className="pointer-coarse:hidden">Click</span>
          <span className="hidden pointer-coarse:inline">Tap</span> the card to flip it
        </p>

        <div className="mt-3 grid w-full max-w-sm grid-cols-2 gap-2">
          <button type="button" className={SECONDARY} disabled={!shareUrl} onClick={() => copy("id", eclipseId)}>
            {copied === "id" ? <Check size={16} strokeWidth={1.5} aria-hidden="true" /> : <Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
            {copied === "id" ? "ID copied" : "Copy ID"}
          </button>
          <button type="button" className={SECONDARY} disabled={!shareUrl} onClick={() => copy("link", shareUrl)}>
            {copied === "link" ? <Check size={16} strokeWidth={1.5} aria-hidden="true" /> : <Link2 size={16} strokeWidth={1.5} aria-hidden="true" />}
            {copied === "link" ? "Link copied" : "Copy link"}
          </button>
          <button type="button" className={SECONDARY} disabled={!shareUrl || busy} onClick={() => exportCard(true)}>
            <Share2 size={16} strokeWidth={1.5} aria-hidden="true" />
            Share card
          </button>
          <button type="button" className={SECONDARY} disabled={!shareUrl || busy} onClick={() => exportCard(false)}>
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            Download card
          </button>
          <button
            type="button"
            className={`${BUTTON} col-span-2 bg-accent-solid text-on-accent hover:bg-accent-solid-hover`}
            disabled={!shareUrl}
            onClick={shareOnWhatsApp}
          >
            <MessageCircle size={16} strokeWidth={1.5} aria-hidden="true" />
            Share on WhatsApp
          </button>
        </div>

        <p role="status" className="sr-only">
          {copied === "id" ? "ID copied" : copied === "link" ? "Link copied" : ""}
        </p>
        {error && (
          <p role="alert" className="mt-3 text-caption text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
};

export default ShareQrPanel;