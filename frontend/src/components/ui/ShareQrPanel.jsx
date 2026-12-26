import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import { buildShareLink } from "../../utils/eclipseLink";

const ShareQrPanel = ({ isOpen, user }) => {
  const [copiedId, setCopiedId] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const eclipseId = user?.eclipseId || "";
  const shareUrl = eclipseId ? buildShareLink(eclipseId) : "";

  const handleCopyId = async () => {
    if (!eclipseId) return;
    try {
      await navigator.clipboard.writeText(eclipseId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch (error) {
      console.error("Copy ID failed:", error);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (error) {
      console.error("Copy link failed:", error);
    }
  };

  const handleShareWhatsApp = () => {
    if (!shareUrl) return;
    const message = `Hey! Add me on Eclipse Chat using my ID @${eclipseId}:\n${shareUrl}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="flex flex-col items-center p-6 text-center">
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        {shareUrl ? (
          <QRCodeSVG
            value={shareUrl}
            size={200}
            level="M"
            includeMargin={false}
          />
        ) : (
          <div className="grid h-50 w-50 place-items-center text-sm text-fg-muted">
            No Eclipse ID available
          </div>
        )}
      </div>

      <p className="mt-4 text-title-3 text-fg">{user?.displayName || "User"}</p>
      <p className="mt-0.5 font-mono text-mono text-fg-muted">
        {eclipseId ? `@${eclipseId}` : "No ID"}
      </p>
      <p className="mt-2 max-w-xs text-caption text-fg-muted">
        Friends can scan this QR code or open your link to add you directly in Eclipse.
      </p>

      <div className="mt-6 flex w-full max-w-xs flex-col gap-2">
        <button
          type="button"
          className="btn w-full rounded-xl bg-accent-solid text-on-accent hover:bg-accent-solid-hover"
          disabled={!shareUrl}
          onClick={handleShareWhatsApp}
        >
          <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
          Share on WhatsApp
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn rounded-xl border-0 bg-selected text-fg hover:brightness-110"
            disabled={!eclipseId}
            onClick={handleCopyId}
          >
            {copiedId ? (
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            {copiedId ? "Copied" : "Copy ID"}
          </button>

          <button
            type="button"
            className="btn rounded-xl border-0 bg-selected text-fg hover:brightness-110"
            disabled={!shareUrl}
            onClick={handleCopyLink}
          >
            {copiedLink ? (
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Link2 size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            {copiedLink ? "Copied" : "Copy link"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ShareQrPanel;