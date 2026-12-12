import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { UserPlus, X } from "lucide-react";

const AddFriendPopup = ({ onAccept, onClose, isVisible = true, username = "User", avatar, customMessage }) => {
  const [action, setAction] = useState(null);
  const [wasVisible, setWasVisible] = useState(isVisible);
  const [failedAvatar, setFailedAvatar] = useState(null);

  if (wasVisible !== isVisible) {
    setWasVisible(isVisible);
    if (isVisible) setAction(null);
  }

  const handleExitComplete = () => {
    if (action === "accept") onAccept?.();
    if (action === "close") onClose?.();
  };

  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence onExitComplete={handleExitComplete}>
        {isVisible && !action && (
          <motion.div
            role="dialog"
            aria-label={`Add ${username} as friend`}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-[1200] mx-auto max-w-xs md:left-[23.25rem] lg:left-[25rem] rounded-xl border border-control bg-elevated p-5 text-center text-fg shadow-dialog"
          >
            <div className="relative mx-auto h-18 w-18">
              <div className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-selected text-title-1">
                {avatar && failedAvatar !== avatar ? (
                  <img src={avatar} alt="" className="h-full w-full object-cover" onError={() => setFailedAvatar(avatar)} />
                ) : (
                  <span aria-hidden="true">{username.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full border-2 border-elevated bg-accent-solid text-on-accent">
                <UserPlus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              </span>
            </div>

            <p className="mt-3 truncate text-title-3" title={username}>{username}</p>
            <p className="mt-1 text-caption text-fg-muted">{customMessage || "Add to your friends to keep in touch."}</p>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setAction("close")} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-selected text-label text-fg hover:brightness-110">
                <X className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Not now
              </button>
              <button type="button" onClick={() => setAction("accept")} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-accent-solid text-label text-on-accent hover:bg-accent-solid-hover">
                <UserPlus className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Add friend
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body
  );
};

export default AddFriendPopup;