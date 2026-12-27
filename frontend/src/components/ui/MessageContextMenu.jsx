import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { createPortal } from "react-dom";
import ProtectedContent from "./ProtectedContent";
import EmojiTray from "./EmojiTray";

const EDGE = 12;
const GAP = 8;
const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢"];

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

const findScrollArea = (element) => {
  let node = element.parentElement;
  while (node && !/auto|scroll/.test(getComputedStyle(node).overflowY)) node = node.parentElement;
  return node;
};

const MessageContextMenu = ({ anchor, align, items, onSelect, onClose, onReact, myReaction }) => {
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false);
  const backdropRef = useRef(null);
  const previewRef = useRef(null);
  const menuRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
    pickingRef.current = picking;
  });

  useLayoutEffect(() => {
    const preview = previewRef.current;
    const menu = menuRef.current;
    const rect = anchor.getBoundingClientRect();
    const area = (findScrollArea(anchor) ?? anchor.parentElement).getBoundingClientRect();
    const { offsetWidth, offsetHeight } = menu;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;

    Object.assign(backdropRef.current.style, {
      top: `${area.top}px`,
      left: `${area.left}px`,
      width: `${area.width}px`,
      height: `${area.height}px`,
    });

    const room = viewportHeight - offsetHeight - GAP - EDGE * 2;
    const height = Math.min(rect.height, room);
    const top = clamp(rect.top, EDGE, viewportHeight - EDGE - offsetHeight - GAP - height);
    const left = align === "end" ? rect.right - offsetWidth : rect.left;

    const copy = anchor.cloneNode(true);
    copy.removeAttribute("title");
    copy.removeAttribute("tabindex");
    Object.assign(copy.style, { width: `${rect.width}px`, maxWidth: "none", margin: "0" });
    if (rect.height > room) {
      Object.assign(copy.style, {
        maxHeight: `${room}px`,
        overflow: "hidden",
        maskImage: "linear-gradient(black 80%, transparent)",
      });
    }
    preview.replaceChildren(copy);

    Object.assign(preview.style, {
      top: `${rect.top}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
    });
    menu.style.left = `${clamp(left, EDGE, viewportWidth - offsetWidth - EDGE)}px`;
    menu.style.top = `${top + height + GAP}px`;
    menu.querySelector('[role="menuitem"]')?.focus({ preventScroll: true });

    const frame = requestAnimationFrame(() => {
      preview.style.translate = `0 ${top - rect.top}px`;
    });
    return () => cancelAnimationFrame(frame);
  }, [anchor, align]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const close = () => onCloseRef.current();
    // The emoji tray scrolls, and its search opens the keyboard, so neither should close it.
    const dismiss = () => {
      if (!pickingRef.current) close();
    };

    const handleKeyDown = (e) => {
      if (pickingRef.current && e.key !== "Escape") return;
      if (e.key === "Escape" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        close();
        previousFocus?.focus?.({ preventScroll: true });
        return;
      }
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const options = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
      const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      const next = (options.indexOf(document.activeElement) + step + options.length) % options.length;
      options[next].focus();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("wheel", dismiss, { passive: true });
    window.addEventListener("resize", dismiss);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("wheel", dismiss);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("blur", close);
    };
  }, []);

  const react = (emoji) => {
    onClose();
    onReact(emoji === myReaction ? null : emoji);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 touch-none select-none"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        ref={backdropRef}
        className="absolute bg-scrim backdrop-blur-md transition-opacity duration-200 starting:opacity-0"
        aria-hidden="true"
      />
      <ProtectedContent
        containerRef={previewRef}
        className="pointer-events-none absolute transition-[translate] duration-200 ease-out"
        aria-hidden="true"
        inert
      />
      <div
        ref={menuRef}
        role="menu"
        aria-label="Message actions"
        className={`anim-menu fixed flex-col gap-2 ${align === "end" ? "items-end" : "items-start"} ${picking ? "hidden" : "flex"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {onReact && (
          <div role="group" aria-label="React" className="flex gap-1 rounded-lg border border-line bg-elevated p-1 shadow-menu">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-label={emoji === myReaction ? `Remove ${emoji} reaction` : `React with ${emoji}`}
                className={`grid size-11 cursor-pointer place-items-center rounded-md text-2xl leading-none hover:bg-selected focus-visible:bg-selected ${emoji === myReaction ? "bg-accent-soft" : ""}`}
                onClick={() => react(emoji)}
              >
                {emoji}
              </button>
            ))}
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              aria-label="More emoji"
              className="grid size-11 cursor-pointer place-items-center rounded-md text-fg-muted hover:bg-selected focus-visible:bg-selected"
              onClick={() => setPicking(true)}
            >
              <Plus size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        )}
        {items.length > 0 && (
        <div role="none" className="menu flex-col flex-nowrap">
        {items.map(({ key, label, icon: Icon, destructive, divider }) => (
          <div key={key} role="none" className="w-full">
            {divider && <div className="menu-divider" role="separator" />}
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="menu-item"
              data-destructive={destructive || undefined}
              onClick={() => {
                onClose();
                onSelect(key);
              }}
            >
              <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
              {label}
            </button>
          </div>
        ))}
        </div>
        )}
      </div>
      {picking && (
        <div className="fixed inset-x-0 bottom-[env(safe-area-inset-bottom,0px)] mx-auto w-88 max-w-[calc(100vw-2rem)]">
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            {/* Outside taps are handled by the overlay, so only Escape closes from here. */}
            <EmojiTray onSelect={react} onClose={(fromEscape) => fromEscape && onClose()} />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};

export default MessageContextMenu;