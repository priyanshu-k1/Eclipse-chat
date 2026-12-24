import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleAlert } from "lucide-react";

const DeleteMessageDialog = ({ scope, peerName, onConfirm, onClose }) => {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");
  const forEveryone = scope === "everyone";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  const handleConfirm = async () => {
    setIsDeleting(true);
    setError("");
    const failure = await onConfirm();
    if (failure) {
      setError(failure);
      setIsDeleting(false);
      return;
    }
    dialogRef.current?.close();
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={titleId}
      className="modal modal-bottom bg-scrim! sm:modal-middle"
    >
      <div className="modal-box dialog border border-line bg-elevated! text-fg shadow-dialog">
        <h2 id={titleId} className="text-title-2">
          {forEveryone ? "Delete for everyone?" : "Delete for you?"}
        </h2>
        <p className="mt-2 text-body text-fg-muted">
          {forEveryone
            ? `This removes the message from the chat for you and ${peerName || "your contact"}. Copies already saved or captured aren't affected.`
            : `This removes the message from your chat. ${peerName || "Your contact"} will still see it.`}
        </p>
        {error && (
          <p role="alert" className="field-error">
            <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="bg-on-accent py-2 px-3.5 rounded-2xl" onClick={onClose} autoFocus>
            Cancel
          </button>
          <button type="button" className="rounded-2xl bg-danger px-3.5" onClick={handleConfirm} disabled={isDeleting}>
            {isDeleting ? "Deleting" : forEveryone ? "Delete for everyone" : "Delete for me"}
          </button>
        </div>
      </div>
    </dialog>,
    document.body
  );
};

export default DeleteMessageDialog;