import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, X } from "lucide-react";

const DownloadRequestDialog = ({ requesterName, fileName, onRespond, onClose }) => {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const respond = async (action) => {
    setBusy(true);
    setError("");
    const failure = await onRespond(action);
    if (failure) {
      setError(failure);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={titleId}
      className="modal modal-bottom bg-scrim! sm:modal-middle"
    >
      <div className="modal-box max-w-100 border border-line bg-elevated! p-6 text-fg shadow-dialog">
        <div className="flex items-start gap-3">
          <h2 id={titleId} className="min-w-0 flex-1 text-title-2">
            Allow download?
          </h2>
          <button
            type="button"
            className="text-danger hover:rotate-90 hover:scale-120 hover:text-danger/80 transition-all duration-300 ease-in-out rounded-full p-1"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
          >
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-body text-fg-muted wrap-anywhere">
         <span className="font-semibold text-accent">{requesterName}</span> wants to download {fileName}.
        </p>

        {error && (
          <p role="alert" className="mt-3 flex items-center gap-2 text-caption text-danger">
            <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="dialog-actions">
          <button type="button" className="bg-danger hover:bg-danger/80 rounded-2xl transition-colors duration-150 ease-in-out py-2.5 px-3.5" disabled={busy} onClick={() => respond("deny")} autoFocus>
            Deny
          </button>
          <button type="button" className="bg-accent hover:bg-accent/80 rounded-2xl transition-colors duration-150 ease-in-out py-2.5 px-3.5" disabled={busy} onClick={() => respond("grant")}>
            Allow
          </button>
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

export default DownloadRequestDialog;
