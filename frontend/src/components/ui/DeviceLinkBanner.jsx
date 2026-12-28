import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { deviceManager, onDeviceEvent } from "../../crypto/index.js";

const buttonBase =
  "inline-flex h-9 min-w-0 cursor-pointer items-center justify-center rounded-md px-3.5 text-label transition-colors duration-[var(--dur-fast)] ease-enter [@media(pointer:coarse)]:h-11";

const secondaryButton = `${buttonBase} text-fg-muted hover:bg-selected hover:text-fg active:bg-selected active:text-fg`;

const primaryButton = `${buttonBase} bg-accent-solid text-on-accent hover:bg-accent-solid-hover active:bg-accent-solid-hover`;

const DeviceLinkBanner = ({ onReview }) => {
  const [pending, setPending] = useState([]);
  const [dismissed, setDismissed] = useState([]);
  const [handover, setHandover] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { devices } = await deviceManager.listDevices(localStorage.getItem("token"));
        if (!active) return;
        setPending(devices.filter((d) => d.status === "pending" && !d.isCurrent).map((d) => d.deviceId));
        setHandover(devices.some((d) => d.isCurrent && d.handover));
      } catch (error) {
        console.error("Error checking for new devices:", error);
      }
    };
    load();
    const off = onDeviceEvent("devices", load);
    return () => {
      active = false;
      off();
    };
  }, []);

  const items = handover ? [...pending, "handover"] : pending;
  if (!items.some((id) => !dismissed.includes(id))) return null;

  let title = "A new device wants to link";
  if (pending.length > 1) title = `${pending.length} new devices want to link`;
  if (handover) title = "Make this your primary device?";

  const description = handover
    ? "Review the request before you accept."
    : "Compare the safety code before you approve.";

  return (
    <div className="@container mx-3 mt-3 shrink-0 sm:mx-4 sm:mt-4">
      <div
        role="status"
        className="anim-menu flex flex-col gap-3 rounded-lg border border-line bg-elevated p-3 @md:flex-row @md:items-center @md:justify-between @md:gap-4"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent-soft text-accent-text">
            <Smartphone size={20} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-label text-fg">{title}</p>
            <p className="text-caption text-fg-muted">{description}</p>
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 @md:flex">
          <button type="button" className={secondaryButton} onClick={() => setDismissed(items)}>
            Later
          </button>
          <button type="button" className={primaryButton} onClick={onReview}>
            Review
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeviceLinkBanner;