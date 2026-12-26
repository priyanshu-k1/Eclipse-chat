import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import ProtectedContent from "./ProtectedContent";

const EDGE = 12;
const GAP = 8;

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

const findScrollArea = (element) => {
  let node = element.parentElement;
  while (node && !/auto|scroll/.test(getComputedStyle(node).overflowY)) node = node.parentElement;
  return node;
};

const MessageContextMenu = ({ anchor, align, items, onSelect, onClose }) => {
  const backdropRef = useRef(null);
  const previewRef = useRef(null);
  const menuRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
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

    const handleKeyDown = (e) => {
      if (e.key === "Escape" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        close();
        previousFocus?.focus?.({ preventScroll: true });
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const options = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = (options.indexOf(document.activeElement) + step + options.length) % options.length;
      options[next].focus();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("wheel", close, { passive: true });
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("wheel", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, []);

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
        className="menu anim-menu fixed flex-col flex-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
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
    </div>,
    document.body
  );
};

export default MessageContextMenu;