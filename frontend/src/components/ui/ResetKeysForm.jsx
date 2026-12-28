import { useState } from "react";
import { deviceManager } from "../../crypto/index.js";

const ResetKeysForm = ({ mode, devices = [], onDone, onCancel }) => {
  const [code] = useState(() => deviceManager.newRecoveryCode());
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const [removeIds, setRemoveIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = (id) =>
    setRemoveIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await deviceManager.replaceKeys(localStorage.getItem("token"), {
        mode,
        password,
        recoveryCode: code,
        removeDeviceIds: removeIds
      });
      onDone();
    } catch (err) {
      setError(err.message || "That didn't work. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 space-y-3 text-left">
      <p className="text-caption text-fg-muted">
        {mode === "reset"
          ? "All your other devices will be removed and their chat history erased. Your contacts will see a security code warning."
          : "Select any lost or stolen device to remove it. Other devices keep their history but need approval again. Your contacts will see a security code warning."}
      </p>
      {devices.map((device) => (
        <label key={device.deviceId} className="flex cursor-pointer items-center gap-3 text-body">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={removeIds.includes(device.deviceId)}
            disabled={busy}
            onChange={() => toggle(device.deviceId)}
          />
          <span>Remove {device.name || "Unknown device"}</span>
        </label>
      ))}
      <p className="text-caption text-fg-muted">Your new recovery code. The old one will stop working.</p>
      <p className="select-all break-all rounded-lg bg-selected p-3 text-center font-mono tracking-wider">{code}</p>
      <label className="flex cursor-pointer items-center gap-3 text-body">
        <input type="checkbox" className="checkbox checkbox-sm" checked={saved} disabled={busy} onChange={(e) => setSaved(e.target.checked)} />
        <span>I've saved this code somewhere safe.</span>
      </label>
      <input
        type="password"
        autoComplete="current-password"
        aria-label="Account password"
        placeholder="Account password"
        className="input w-full"
        value={password}
        disabled={busy}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" className="btn btn-ghost btn-sm flex-1" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn btn-sm flex-1 border-0 bg-accent" disabled={!saved || !password || busy} onClick={submit}>
          {busy ? "Working\u2026" : mode === "reset" ? "Reset encryption" : "Replace keys"}
        </button>
      </div>
    </div>
  );
};

export default ResetKeysForm;
