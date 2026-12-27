import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Link2, Share2 } from "lucide-react";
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
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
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