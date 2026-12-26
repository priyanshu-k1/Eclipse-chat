import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import { buildShareLink } from "../../utils/eclipseLink";
import ShareQRWallpaper from "../../wallpapers/ShareQRWallpaper";

const ECLIPSE_MARK = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><mask id="m"><rect width="24" height="24" fill="white"/><circle cx="15.5" cy="9" r="8" fill="black"/></mask><circle cx="11.5" cy="12.5" r="9" fill="#a96e5c" mask="url(#m)"/></svg>'
)}`;

const ShareQrPanel = ({ isOpen, user }) => {
  const [copied, setCopied] = useState(null);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!isOpen) return null;

  const eclipseId = user?.eclipseId || "";
  const shareUrl = eclipseId ? buildShareLink(eclipseId) : "";

  const copy = async (key, value) => {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch (error) {
      console.error("Copy failed:", error);
      setCopyFailed(true);
    }
  };

  const shareOnWhatsApp = () => {
    const message = `Hey! Add me on Eclipse Chat using my ID @${eclipseId}:\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="relative isolate min-h-full w-full overflow-hidden">
      <ShareQRWallpaper />
      <div className="mx-auto flex w-full max-w-xs flex-col items-center px-4 py-4 text-center font-sans">
        {shareUrl ? (
          <div className="w-full max-w-48 rounded-xl border border-line bg-lunar-surface p-3">
            <QRCodeSVG
              value={shareUrl}
              size={208}
              level="H"
              bgColor="#fffcf8"
              fgColor="#292321"
              imageSettings={{ src: ECLIPSE_MARK, width: 40, height: 40, excavate: true }}
              title={`QR code for @${eclipseId}`}
              className="h-auto w-full"
            />
          </div>
        ) : (
          <div className="grid aspect-square w-full max-w-48 place-items-center rounded-xl bg-bg p-4 text-body text-fg-muted">
            No Eclipse ID yet
          </div>
        )}

        <p className="mt-3 w-full truncate text-title-2 text-fg" title={user?.displayName}>
          {user?.displayName || "User"}
        </p>

        {eclipseId && (
          <button
            type="button"
            onClick={() => copy("id", eclipseId)}
            className="mt-1 flex min-h-8 max-w-full cursor-pointer items-center gap-2 rounded-md px-2 font-mono text-mono-block text-fg-muted hover:bg-selected hover:text-fg pointer-coarse:min-h-11"
            aria-label={`Copy your Eclipse ID, @${eclipseId}`}
          >
            <span className="truncate">@{eclipseId}</span>
            {copied === "id" ? (
              <Check size={16} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden="true" />
            ) : (
              <Copy size={16} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
            )}
          </button>
        )}

        <p className="mt-2 text-caption text-fg-muted">
          Friends can scan this code or open your link to add you on Eclipse.
        </p>

        <div className="mt-4 flex w-full flex-col gap-2">
          <button
            type="button"
            className="btn h-10 w-full pointer-coarse:h-11 rounded-md border-0 bg-accent-solid text-label text-on-accent shadow-none hover:bg-accent-solid-hover disabled:opacity-40"
            disabled={!shareUrl}
            onClick={shareOnWhatsApp}
          >
            <Share2 size={16} strokeWidth={1.5} aria-hidden="true" />
            Share on WhatsApp
          </button>
          <button
            type="button"
            className="btn h-10 w-full pointer-coarse:h-11 rounded-md border-0 bg-selected text-label text-fg shadow-none hover:brightness-110 disabled:opacity-40"
            disabled={!shareUrl}
            onClick={() => copy("link", shareUrl)}
          >
            {copied === "link" ? (
              <Check size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Link2 size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
            {copied === "link" ? "Link copied" : "Copy link"}
          </button>
        </div>

        <p role="status" className="sr-only">
          {copied === "id" ? "ID copied" : copied === "link" ? "Link copied" : ""}
        </p>
        {copyFailed && (
          <p role="alert" className="mt-3 text-caption text-danger">
            Couldn't copy. Check clipboard permission and try again.
          </p>
        )}
      </div>
    </div>
  );
};

export default ShareQrPanel;