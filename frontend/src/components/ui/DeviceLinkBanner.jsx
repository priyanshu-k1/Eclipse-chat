import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { deviceManager, onDeviceEvent } from "../../crypto/index.js";

const DeviceLinkBanner = ({ onReview }) => {
  const [pending, setPending] = useState([]);
  const [dismissed, setDismissed] = useState([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { devices } = await deviceManager.listDevices(localStorage.getItem("token"));
        if (active) setPending(devices.filter((d) => d.status === "pending" && !d.isCurrent).map((d) => d.deviceId));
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

  if (!pending.some((id) => !dismissed.includes(id))) return null;

  return (
    <div role="status" className="mx-4 mt-4 rounded-xl border border-line bg-elevated p-3">
      <p className="flex items-center gap-2 text-sm">
        <Smartphone size={18} strokeWidth={1.5} aria-hidden="true" />
        A new device wants to link
      </p>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDismissed(pending)}>
          Later
        </button>
        <button type="button" className="btn btn-sm border-0 bg-accent" onClick={onReview}>
          Review
        </button>
      </div>
    </div>
  );
};

export default DeviceLinkBanner;
