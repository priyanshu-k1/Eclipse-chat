import { useCallback, useEffect, useState } from "react";
import { Check, CircleAlert, Copy, KeyRound, Laptop, ShieldCheck, Smartphone } from "lucide-react";
import { deviceManager, onDeviceEvent } from "../../crypto/index.js";

const POLL_MS = 5000;

const iconFor = (name) => (/iphone|ipad|ios|android|phone|mobile/i.test(name || "") ? Smartphone : Laptop);

const lastActive = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return `Last active ${date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
};

const DevicesPanel = ({ isOpen }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [recovery, setRecovery] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await deviceManager.listDevices(localStorage.getItem("token")));
      setError("");
    } catch (err) {
      setError(err.message || "Couldn't load your devices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    let stopped = false;
    let timer;
    const tick = async () => {
      await load();
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [isOpen, load]);

  useEffect(() => (isOpen ? onDeviceEvent("devices", load) : undefined), [isOpen, load]);

  if (!isOpen) return null;

  const canSaveCode = Boolean(data?.canApprove && data.devices.some((d) => d.isCurrent && d.isPrimary));

  const token = () => localStorage.getItem("token");
  const promotable = data?.canApprove ? data.devices.find((d) => d.isCurrent && d.status === "active" && !d.isPrimary) : null;

  const act = async (id, work, done) => {
    setBusyId(id);
    setError("");
    try {
      await work();
      setNotice(done);
      setConfirmId(null);
      await load();
    } catch (err) {
      setError(err.message || "That didn't work. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const startRecovery = () => {
    setNotice("");
    setRecovery({ code: deviceManager.newRecoveryCode(), saved: false, busy: false, error: "", copied: false });
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(recovery.code);
      setRecovery((r) => ({ ...r, copied: true }));
      setTimeout(() => setRecovery((r) => r && { ...r, copied: false }), 2000);
    } catch {
      setRecovery((r) => ({ ...r, error: "Couldn't copy. Select the code and copy it manually." }));
    }
  };

  const saveRecovery = async () => {
    setRecovery((r) => ({ ...r, busy: true, error: "" }));
    try {
      await deviceManager.saveRecoveryCode(token(), recovery.code);
      setRecovery(null);
      setNotice("New recovery code saved. Your old code no longer works.");
    } catch (err) {
      setRecovery((r) => ({ ...r, busy: false, error: err.message || "Couldn't save the new code." }));
    }
  };

  const devices = data?.devices || [];
  const pending = devices.filter((d) => d.status === "pending");
  const linked = devices
    .filter((d) => d.status === "active")
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || Number(b.isPrimary) - Number(a.isPrimary));

  return (
    <div className="space-y-6 p-6">
      <p className="text-body text-fg-muted">
        Each device below holds its own encryption keys and can read your messages.
      </p>

      {notice && (
        <p role="status" className="rounded-lg bg-success-soft p-3 text-caption">
          {notice}
        </p>
      )}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-soft p-3 text-caption">
          {error}
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        [0, 1].map((i) => <div key={i} className="skeleton h-16" />)
      ) : (
        <>
          {pending.length > 0 && (
            <section aria-label="Devices waiting for approval" className="space-y-3">
              <h3 className="settings-title px-2 text-caption! font-medium! text-fg-muted">Waiting for approval</h3>
              {pending.map((device) => {
                const Icon = iconFor(device.name);
                return (
                  <div key={device.deviceId} className="rounded-xl border border-line bg-surface p-4">
                    <div className="flex items-center gap-3">
                      <Icon size={20} strokeWidth={1.5} className="shrink-0 text-fg-muted" aria-hidden="true" />
                      <p className="min-w-0 flex-1 truncate text-label">{device.name || "New device"}</p>
                    </div>
                    <p className="mt-3 text-caption text-fg-muted">
                      {data.canApprove
                        ? "Approve only if this code matches the one on the new device. If it doesn't, remove it."
                        : "Approve this from your primary device, or use your recovery code on the new device."}
                    </p>
                    <p className="mt-2 rounded-lg bg-selected p-3 text-center font-mono text-[18px] leading-7 tracking-widest" aria-label="Safety code">
                      {device.safety}
                    </p>
                    <div className="mt-3 flex gap-2">
                      {data.canApprove && (
                        <button
                          type="button"
                          className="flex-1 bg-accent rounded-2xl py-2 hover:bg-accent/80 disabled:bg-accent-muted disabled:text-fg-muted"
                          disabled={busyId === device.deviceId}
                          onClick={() => act(device.deviceId, () => deviceManager.approveDevice(token(), device), "Device approved.")}
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        className="flex-1 bg-danger rounded-2xl py-2 text-center hover:bg-danger/80 disabled:bg-danger-muted disabled:text-fg-muted"
                        disabled={busyId === device.deviceId}
                        onClick={() => act(device.deviceId, () => deviceManager.removeDevice(token(), device.deviceId), "Device removed.")}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          <section aria-label="Linked devices">
            <h3 className="settings-title px-2 text-caption! font-medium! text-fg-muted">Linked devices</h3>
            {linked.length === 0 ? (
              <p className="py-6 text-center text-fg-muted">No linked devices.</p>
            ) : (
              <ul className="settings-group">
                {linked.map((device) => {
                  const Icon = iconFor(device.name);
                  const removable = !device.isCurrent && !device.isPrimary;
                  return (
                    <li key={device.deviceId} className="settings-row">
                      <Icon size={20} strokeWidth={1.5} className="shrink-0 text-fg-muted" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="settings-row-title truncate">{device.name || "Unknown device"}</p>
                        <p className="settings-row-desc">
                          {[device.isPrimary && "Primary", device.isCurrent ? "This device" : lastActive(device.lastSeenAt)].filter(Boolean).join(" \u00b7 ") ||
                            "Linked"}
                        </p>
                      </div>
                      {removable &&
                        (confirmId === device.deviceId ? (
                          <span className="flex gap-1">
                            <button type="button" className="text-white hover:text-success mx-3.5" onClick={() => setConfirmId(null)}>
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="text-danger"
                              disabled={busyId === device.deviceId}
                              onClick={() => act(device.deviceId, () => deviceManager.removeDevice(token(), device.deviceId), "Device removed.")}
                            >
                              Remove
                            </button>
                          </span>
                        ) : (
                          <button type="button" className="text-danger  hover:text-danger/30" onClick={() => setConfirmId(device.deviceId)}>
                            Remove
                          </button>
                        ))}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {promotable && (
            <section aria-label="Primary device" className="rounded-xl border border-line bg-surface p-4">
              <p className="text-caption text-fg-muted">
                Make this your primary device. It will manage your recovery code, and your current primary becomes a
                normal linked device that can be removed.
              </p>
              <div className="mt-3 flex gap-2">
                {confirmId === "promote" && (
                  <button type="button" className="btn btn-ghost btn-sm flex-1" onClick={() => setConfirmId(null)}>
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  className="bg-accent p-1.5 rounded-2xl flex-1"
                  disabled={busyId === promotable.deviceId}
                  onClick={() => {
                    if (confirmId !== "promote") return setConfirmId("promote");
                    act(promotable.deviceId, () => deviceManager.promoteDevice(token(), promotable.deviceId), "This is now your primary device.");
                  }}
                >
                  {confirmId === "promote" ? "Confirm" : "Make primary"}
                </button>
              </div>
            </section>
          )}

          <section aria-label="Recovery code">
            <h3 className="settings-title px-2 text-caption! font-medium! text-fg-muted">Recovery code</h3>
            {recovery ? (
              <div className="rounded-xl border border-line bg-surface p-4">
                <p className="text-caption text-fg-muted">
                  Save this new code before continuing. Once you save it, your previous recovery code stops working.
                </p>
                <p className="mt-3 select-all break-all rounded-lg bg-selected p-3 text-center font-mono text-[16px] leading-7 tracking-wider">
                  {recovery.code}
                </p>
                <button type="button" className="btn btn-sm mt-2 w-full" onClick={copyCode}>
                  {recovery.copied ? <Check size={16} strokeWidth={1.5} aria-hidden="true" /> : <Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
                  {recovery.copied ? "Copied" : "Copy"}
                </button>
                <label className="mt-3 flex cursor-pointer items-start gap-3 text-body">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm mt-0.5"
                    checked={recovery.saved}
                    disabled={recovery.busy}
                    onChange={(e) => setRecovery((r) => ({ ...r, saved: e.target.checked }))}
                  />
                  <span>I've saved this code somewhere safe.</span>
                </label>
                {recovery.error && (
                  <p role="alert" className="mt-3 flex items-start gap-2 text-caption text-danger">
                    <CircleAlert size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {recovery.error}
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm flex-1" disabled={recovery.busy} onClick={() => setRecovery(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-sm flex-1" disabled={!recovery.saved || recovery.busy} onClick={saveRecovery}>
                    {recovery.busy ? "Saving\u2026" : "Save new code"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="settings-group">
                <div className="settings-row">
                  <KeyRound size={20} strokeWidth={1.5} className="shrink-0 text-fg-muted" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="settings-row-title">Recovery code</p>
                    <p className="settings-row-desc">
                      {canSaveCode
                        ? "Restores your keys if you lose all your devices."
                        : "Recovery codes are created on your primary device."}
                    </p>
                  </div>
                  {canSaveCode && (
                    <button type="button" className="btn btn-sm" onClick={startRecovery}>
                      New code
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          <p className="flex items-start gap-2 text-caption text-fg-subtle">
            <ShieldCheck size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden="true" />
            Logging out keeps this device's keys. Removing a device deletes its keys for good.
          </p>
        </>
      )}
    </div>
  );
};

export default DevicesPanel;