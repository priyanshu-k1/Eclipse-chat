import { useEffect, useRef } from "react";
import { Check, CircleAlert, Info, TriangleAlert } from "lucide-react";

const VARIANTS = {
  success: { icon: Check, tone: "bg-selected text-fg" },
  info: { icon: Info, tone: "bg-selected text-fg" },
  warning: { icon: TriangleAlert, tone: "bg-warning-soft text-warning" },
  error: { icon: CircleAlert, tone: "bg-danger-soft text-danger" },
};

const NotificationModal = ({ isOpen, onClose, title, message, type = "info" }) => {
  const dialogRef = useRef(null);
  const { icon: Icon, tone } = VARIANTS[type] || VARIANTS.info;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="notification-title"
      aria-describedby="notification-message"
      className="modal modal-bottom bg-scrim! sm:modal-middle"
    >
      <div className="modal-box max-w-sm rounded-b-none! rounded-t-xl! border border-line bg-elevated! p-6 text-fg shadow-dialog sm:rounded-xl!">
        <span className={`grid size-10 place-items-center rounded-full ${tone}`}>
          <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h3 id="notification-title" className="mt-4 text-title-2">
          {title}
        </h3>
        <p id="notification-message" className="mt-2 text-body text-fg-muted">
          {message}
        </p>
        <div className="modal-action mt-6">
          <form method="dialog" className="w-full sm:w-auto">
            <button type="submit" className="btn bg-accent rounded-3xl w-full sm:w-auto">
              Got it
            </button>
          </form>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit" aria-label="Close">
          close
        </button>
      </form>
    </dialog>
  );
};

export default NotificationModal;