import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { QRCodeCanvas } from "qrcode.react";
import NebulaBackground from "../../wallpapers/NebulaBackground";
import { cardSize, drawFace, loadCardAssets, readTheme } from "../../utils/idCardImage";

const STYLES = `
.idc { container: idpanel / inline-size; width: 100%; }
.idc-stage { width: min(100%, 20rem); aspect-ratio: 5 / 8; margin-inline: auto; perspective: 1100px; touch-action: pan-y; cursor: pointer; border-radius: 1.25rem; }
.idc-layer { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; }
.idc-face { position: absolute; inset: 0; isolation: isolate; overflow: hidden; container-type: inline-size; border: 1px solid var(--line); border-radius: 1.25rem; box-shadow: var(--sh-dialog); backface-visibility: hidden; -webkit-backface-visibility: hidden; transform: translateZ(1px); }
.idc-back { transform: rotateY(180deg) translateZ(1px); }
.idc-art { position: absolute; inset: 0; width: 100%; height: 100%; }

@container idpanel (min-width: 28rem) {
  .idc-stage { width: min(100%, 34rem, 76dvh); aspect-ratio: 8 / 5; }
}
`;

const SPRING = { stiffness: 180, damping: 18 };
const MAX_TILT = 12;

const EclipseIdCard = ({ name, eclipseId, joined, avatar, initials, shareUrl }) => {
  const rootRef = useRef(null);
  const frontRef = useRef(null);
  const backRef = useRef(null);
  const qrRef = useRef(null);
  const [flipped, setFlipped] = useState(false);
  const reduceMotion = useReducedMotion();
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const rotateX = useSpring(tiltX, SPRING);
  const rotateY = useSpring(tiltY, SPRING);

  useEffect(() => {
    const root = rootRef.current;
    const data = { name, eclipseId, joined, initials, shareUrl };
    let cancelled = false;
    let latest = 0;

    const paint = async () => {
      const run = (latest += 1);
      const theme = readTheme(root);
      const images = await loadCardAssets(avatar, theme);
      if (cancelled || run !== latest) return;
      const wide = root.querySelector(".idc-stage").offsetWidth > root.querySelector(".idc-stage").offsetHeight;
      const { w, h } = cardSize(wide);
      [["front", frontRef.current], ["back", backRef.current]].forEach(([side, canvas]) => {
        canvas.width = w * 2;
        canvas.height = h * 2;
        const ctx = canvas.getContext("2d");
        ctx.scale(2, 2);
        drawFace(ctx, side, { wide, theme, data, images, qr: qrRef.current });
      });
    };

    const resize = new ResizeObserver(paint);
    resize.observe(root);
    const themeChange = new MutationObserver(paint);
    themeChange.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", paint);

    return () => {
      cancelled = true;
      resize.disconnect();
      themeChange.disconnect();
      scheme.removeEventListener("change", paint);
    };
  }, [name, eclipseId, joined, avatar, initials, shareUrl]);

  const tilt = (event) => {
    if (reduceMotion) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    tiltY.set(x * 2 * MAX_TILT);
    tiltX.set(-y * 2 * MAX_TILT);
  };

  const settle = () => {
    tiltX.set(0);
    tiltY.set(0);
  };

  const flip = () => setFlipped((value) => !value);

  const onKeyDown = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    flip();
  };

  return (
    <div ref={rootRef} className="idc">
      <style href="eclipse-id-card-v3" precedence="default">
        {STYLES}
      </style>
      <div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={`ID card of ${name}${eclipseId ? `, @${eclipseId}` : ""}${joined ? `, joined ${joined}` : ""}. Flip card`}
        className="idc-stage"
        onClick={flip}
        onKeyDown={onKeyDown}
        onPointerMove={tilt}
        onPointerLeave={settle}
        onPointerUp={(event) => event.pointerType !== "mouse" && settle()}
        onPointerCancel={settle}
      >
        <motion.div
          className="idc-layer"
          animate={reduceMotion ? { y: 0 } : { y: [0, -8, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <motion.div className="idc-layer" style={{ rotateX, rotateY }}>
            <motion.div
              className="idc-layer"
              initial={false}
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 90, damping: 15 }}
            >
              <div className="idc-face">
                <NebulaBackground />
                <canvas ref={frontRef} className="idc-art absolute inset-0 h-full w-full" />
              </div>
              <div className="idc-face idc-back">
                <NebulaBackground />
                <canvas ref={backRef} className="idc-art absolute inset-0 h-full w-full" />
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
      {shareUrl && (
        <QRCodeCanvas ref={qrRef} value={shareUrl} size={640} level="H" bgColor="#fffcf8" fgColor="#292321" style={{ display: "none" }} />
      )}
    </div>
  );
};

export default EclipseIdCard;