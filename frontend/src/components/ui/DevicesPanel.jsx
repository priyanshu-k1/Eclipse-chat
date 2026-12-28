import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, CircleAlert, Copy, KeyRound, Laptop, ShieldCheck, Smartphone } from "lucide-react";
import { deviceManager, onDeviceEvent } from "../../crypto/index.js";
import ResetKeysForm from "./ResetKeysForm";

const POLL_MS = 5000;

const buttonBase =
  "inline-flex h-9 min-w-0 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 text-label transition-colors duration-[var(--dur-fast)] ease-enter disabled:pointer-events-none disabled:opacity-40 [@media(pointer:coarse)]:h-11";

const primaryButton = `${buttonBase} bg-accent-solid text-on-accent hover:bg-accent-solid-hover active:bg-accent-solid-hover`;

const secondaryButton = `${buttonBase} bg-selected text-fg hover:bg-[color-mix(in_oklab,var(--selected)_90%,var(--text)_10%)]`;

const ghostButton = `${buttonBase} text-fg-muted hover:bg-selected hover:text-fg active:bg-selected active:text-fg`;

const outlineButton = `${buttonBase} border border-control text-fg hover:bg-selected active:bg-selected`;

const card = "rounded-lg border border-line bg-surface";

const isPhone = (name) => /iphone|ipad|ios|android|phone|mobile/i.test(name || "");

const lastActive = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return `Last active ${date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
};

const SectionTitle = ({ children }) => <h3 className="mb-2 px-1 text-caption font-medium text-fg-muted">{children}</h3>;

const DeviceIcon = ({ name }) => (
  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-selected text-fg-muted">
    {isPhone(name) ? (
      <Smartphone size={20} strokeWidth={1.5} aria-hidden="true" />
    ) : (
      <Laptop size={20} strokeWidth={1.5} aria-hidden="true" />
    )}
  </span>
);

const Tag = ({ children }) => (
  <span className="shrink-0 rounded-sm bg-accent-soft px-1.5 py-0.5 text-micro font-medium text-accent-text">{children}</span>
);

const DevicesPanel = ({ isOpen }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [recovery, setRecovery] = useState(null);
  const [handover, setHandover] = useState(null);
  const [replacing, setReplacing] = useState(false);
  const [openId, setOpenId] = useState(null);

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

  const incoming = data?.devices.find((d) => d.isCurrent && d.handover);

  const sendHandover = (device) =>
    act(
      device.deviceId,
      async () => {
        await deviceManager.handoverPrimary(token(), device, handover.password);
        setHandover(null);
      },
      `Now open Devices on ${device.name || "that device"} and accept within 10 minutes.`
    );

  const toggleDevice = (id) => {
    setOpenId((current) => (current === id ? null : id));
    setConfirmId(null);
    setHandover(null);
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
    <div className="@container mx-auto w-full max-w-2xl space-y-6 p-4 sm:p-6">
      <p className="text-body text-fg-muted">
        Each device below holds its own encryption keys and can read your messages.
      </p>

      {notice && (
        <p role="status" className="flex items-start gap-2 rounded-md bg-hover p-3 text-caption text-fg">
          <Check size={16} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden="true" />
          {notice}
        </p>
      )}
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-danger-soft p-3 text-caption text-fg">
          <CircleAlert size={16} strokeWidth={1.5} className="shrink-0 text-danger" aria-hidden="true" />
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" className={ghostButton} onClick={load}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
      ) : (
        <>
          {incoming && (
            <section aria-label="Primary device request" className={`${card} flex flex-col gap-3 p-4 @md:flex-row @md:items-center`}>
              <p className="min-w-0 flex-1 text-caption text-fg-muted">
                Your primary device wants to make this device primary. Accept only if you started this.
              </p>
              <button
                type="button"
                className={primaryButton}
                disabled={busyId === incoming.deviceId}
                onClick={() => act(incoming.deviceId, () => deviceManager.acceptHandover(token()), "This is now your primary device.")}
              >
                Accept
              </button>
            </section>
          )}

          {pending.length > 0 && (
            <section aria-label="Devices waiting for approval" className="space-y-3">
              <SectionTitle>Waiting for approval</SectionTitle>
              {pending.map((device) => (
                <div key={device.deviceId} className={`${card} p-4`}>
                  <div className="flex items-center gap-3">
                    <DeviceIcon name={device.name} />
                    <p className="min-w-0 flex-1 truncate text-label text-fg">{device.name || "New device"}</p>
                  </div>
                  <p className="mt-3 text-caption text-fg-muted">
                    {data.canApprove
                      ? "Approve only if this code matches the one on the new device. If it doesn't, remove it."
                      : "Approve this from your primary device, or use your recovery code on the new device."}
                  </p>
                  <p
                    className="mt-3 wrap-break-word rounded-md bg-bg p-4 text-center font-mono text-base leading-7 tracking-wider text-fg @sm:text-lg @sm:tracking-widest"
                    aria-label={`Safety code ${device.safety}`}
                  >
                    {device.safety}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 @md:flex @md:justify-end">
                    <button
                      type="button"
                      className={`${outlineButton} ${data.canApprove ? "" : "col-span-2"}`}
                      disabled={busyId === device.deviceId}
                      onClick={() => act(device.deviceId, () => deviceManager.removeDevice(token(), device.deviceId), "Device removed.")}
                    >
                      Remove
                    </button>
                    {data.canApprove && (
                      <button
                        type="button"
                        className={primaryButton}
                        disabled={busyId === device.deviceId}
                        onClick={() => act(device.deviceId, () => deviceManager.approveDevice(token(), device), "Device approved.")}
                      >
                        Approve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          )}

          <section aria-label="Linked devices">
            <SectionTitle>Linked devices</SectionTitle>
            {linked.length === 0 ? (
              <p className={`${card} py-8 text-center text-body text-fg-muted`}>No linked devices.</p>
            ) : (
              <ul className={`${card} divide-y divide-line overflow-hidden`}>
                {linked.map((device) => {
                  const removable = !device.isCurrent && !device.isPrimary;
                  const open = removable && openId === device.deviceId;
                  const shortId = String(device.deviceId).slice(0, 8);
                  const status = device.isCurrent ? "This device" : lastActive(device.lastSeenAt) || "Linked";
                  const summary = (
                    <>
                      <DeviceIcon name={device.name} />
                      <span className="block min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-label text-fg">{device.name || "Unknown device"}</span>
                          {device.isPrimary && <Tag>Primary</Tag>}
                        </span>
                        <span className="block text-caption text-fg-muted">{status}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={device.deviceId}>
                      {removable ? (
                        <button
                          type="button"
                          className="flex min-h-16 w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors duration-(--dur-fast) ease-enter hover:bg-hover focus-visible:-outline-offset-2"
                          aria-expanded={open}
                          onClick={() => toggleDevice(device.deviceId)}
                        >
                          {summary}
                          <ChevronDown
                            size={16}
                            strokeWidth={1.5}
                            className={`shrink-0 text-fg-subtle transition-transform duration-(--dur-base) ease-enter ${open ? "rotate-180" : ""}`}
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <div className="flex min-h-16 items-center gap-3 px-3 py-2.5">{summary}</div>
                      )}
                      {open && (
                        <div className="anim-menu px-3 pb-3">
                          <p className="mb-3 text-caption text-fg-muted">
                            Device ID <span className="font-mono text-mono">{shortId}</span>
                          </p>
                          {confirmId === device.deviceId ? (
                            <>
                              <p className="mb-3 text-caption text-fg">Remove this device? Its keys will be deleted for good.</p>
                              <div className="grid grid-cols-2 gap-2 @md:flex @md:justify-end">
                                <button type="button" className={ghostButton} onClick={() => setConfirmId(null)}>
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  className={outlineButton}
                                  disabled={busyId === device.deviceId}
                                  onClick={() => act(device.deviceId, () => deviceManager.removeDevice(token(), device.deviceId), "Device removed.")}
                                >
                                  Remove
                                </button>
                              </div>
                            </>
                          ) : canSaveCode && handover?.id === device.deviceId ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (handover.password && busyId !== device.deviceId) sendHandover(device);
                              }}
                            >
                              <label className="field-label" htmlFor={`handover-${device.deviceId}`}>
                                Account password
                              </label>
                              <input
                                id={`handover-${device.deviceId}`}
                                type="password"
                                autoComplete="current-password"
                                className="field select-text! max-md:text-base"
                                value={handover.password}
                                onChange={(e) => setHandover({ id: device.deviceId, password: e.target.value })}
                              />
                              <div className="mt-3 grid grid-cols-2 gap-2 @md:flex @md:justify-end">
                                <button type="button" className={ghostButton} onClick={() => setHandover(null)}>
                                  Cancel
                                </button>
                                <button type="submit" className={primaryButton} disabled={!handover.password || busyId === device.deviceId}>
                                  Continue
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="grid auto-cols-fr grid-flow-col gap-2 @md:flex @md:justify-end">
                              {canSaveCode && (
                                <button type="button" className={secondaryButton} onClick={() => setHandover({ id: device.deviceId, password: "" })}>
                                  Make primary
                                </button>
                              )}
                              <button type="button" className={outlineButton} onClick={() => setConfirmId(device.deviceId)}>
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {promotable && !incoming && (
            <section aria-label="Primary device" className={`${card} flex flex-col gap-3 p-4`}>
              <p className="text-caption text-fg-muted">
                Make this your primary device. It will manage your recovery code, and your current primary becomes a
                normal linked device that can be removed.
              </p>
              <div className="flex justify-end gap-2">
                {confirmId === "promote" && (
                  <button type="button" className={ghostButton} onClick={() => setConfirmId(null)}>
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  className={confirmId === "promote" ? primaryButton : secondaryButton}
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
            <SectionTitle>Recovery code</SectionTitle>
            {recovery ? (
              <div className={`${card} p-4`}>
                <p className="text-caption text-fg-muted">
                  Save this new code before continuing. Once you save it, your previous recovery code stops working.
                </p>
                <p className="mt-3 select-all! break-all rounded-md bg-bg p-4 text-center font-mono text-base leading-7 tracking-wider text-fg">
                  {recovery.code}
                </p>
                <button type="button" className={`${secondaryButton} mt-2 w-full`} onClick={copyCode}>
                  {recovery.copied ? <Check size={16} strokeWidth={1.5} aria-hidden="true" /> : <Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
                  {recovery.copied ? "Copied" : "Copy"}
                </button>
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-body text-fg">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 cursor-pointer accent-accent-solid"
                    checked={recovery.saved}
                    disabled={recovery.busy}
                    onChange={(e) => setRecovery((r) => ({ ...r, saved: e.target.checked }))}
                  />
                  <span>I've saved this code somewhere safe.</span>
                </label>
                {recovery.error && (
                  <p role="alert" className="mt-3 flex items-start gap-2 text-caption text-danger">
                    <CircleAlert size={16} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
                    {recovery.error}
                  </p>
                )}
                <div className="mt-4 flex justify-end gap-2">
                  <button type="button" className={ghostButton} disabled={recovery.busy} onClick={() => setRecovery(null)}>
                    Cancel
                  </button>
                  <button type="button" className={primaryButton} disabled={!recovery.saved || recovery.busy} onClick={saveRecovery}>
                    {recovery.busy ? "Saving\u2026" : "Save new code"}
                  </button>
                </div>
              </div>
            ) : (
              <div className={`${card} flex flex-col gap-3 p-4 @md:flex-row @md:items-center`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-selected text-fg-muted">
                    <KeyRound size={20} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <p className="min-w-0 text-caption text-fg-muted">
                    {canSaveCode
                      ? "Restores your keys if you lose all your devices."
                      : "Recovery codes are created on your primary device."}
                  </p>
                </div>
                {canSaveCode && (
                  <button type="button" className={secondaryButton} onClick={startRecovery}>
                    New code
                  </button>
                )}
              </div>
            )}
          </section>

          {canSaveCode && (
            <section aria-label="Security keys">
              <SectionTitle>Security keys</SectionTitle>
              <div className={`${card} p-4`}>
                <div className="flex flex-col gap-3 @md:flex-row @md:items-center">
                  <p className="min-w-0 flex-1 text-caption text-fg-muted">
                    Lost a device, or had one stolen? Replace your security keys.
                  </p>
                  {!replacing && (
                    <button type="button" className={outlineButton} onClick={() => setReplacing(true)}>
                      Replace keys
                    </button>
                  )}
                </div>
                {replacing && (
                  <ResetKeysForm
                    mode="rotate"
                    devices={linked.filter((d) => !d.isCurrent)}
                    onCancel={() => setReplacing(false)}
                    onDone={() => {
                      setReplacing(false);
                      setNotice("Security keys replaced. Approve your other devices when they appear here.");
                      load();
                    }}
                  />
                )}
              </div>
            </section>
          )}

          <p className="flex items-start gap-2 text-caption text-fg-subtle">
            <ShieldCheck size={16} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
            Logging out keeps this device's keys. Removing a device deletes its keys for good.
          </p>
        </>
      )}
    </div>
  );
};

export default DevicesPanel;