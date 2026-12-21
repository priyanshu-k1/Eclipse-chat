import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import captainFallback from "../../assets/captain.svg";

const INTRO = "Hi, I am Captain Priyanshu. I am here to guide you in this space.";

const expressionFiles = import.meta.glob("../../assets/captain-*.{png,webp,jpg}", {
  eager: true,
  import: "default",
});

const expressionImage = (name) => {
  const match = Object.entries(expressionFiles).find(([path]) => {
    const file = path.split("/").pop().replace(/\.[^.]+$/, "");
    return file === `captain-${name}`;
  });
  return match ? match[1] : captainFallback;
};

const GUIDE = [
  { title: "Find people", expression: "pointing", text: "To find someone, search for their Eclipse ID or name in the search box." },
  { title: "Orbit requests", expression: "welcome", text: "To send a message, the person must be in your orbit. Send an orbit request first." },
  { title: "Disappearing messages", expression: "timer", text: "Once a message has been seen, it is deleted after 5 minutes." },
  { title: "Saving messages", expression: "agree", text: "A message stays in the chat only if both of you choose to save it." },
  { title: "Shared files", expression: "thinking", text: "A shared file can be downloaded only when the sender allows it. Files stay on the server for 24 hours." },
  { title: "Screenshots", expression: "serious", text: "We block screenshots wherever we can. If we detect an attempt to bypass this, the other person is notified." },
  { title: "Linked devices", expression: "proud", text: "You can link up to 5 devices. Each device has its own unique encryption key." },
];

const BUBBLE = "bubble bubble-in anim-message text-message";

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CaptainGuide = () => {
  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(0);
  const [shown, setShown] = useState(0);
  const [typing, setTyping] = useState(false);

  const introDone = typed >= INTRO.length;
  const finished = introDone && shown >= GUIDE.length;
  const busy = !introDone || typing;
  const expression = shown > 0 ? GUIDE[shown - 1].expression : "welcome";

  const restart = () => {
    setTyped(prefersReducedMotion() ? INTRO.length : 0);
    setShown(0);
    setTyping(false);
  };

  const skip = () => {
    setTyped(INTRO.length);
    setShown(GUIDE.length);
    setTyping(false);
  };

  const next = () => {
    if (!busy) setTyping(true);
  };

  const openGuide = () => {
    restart();
    setOpen(true);
    dialogRef.current?.showModal();
  };

  const closeGuide = () => dialogRef.current?.close();

  useEffect(() => {
    if (!open || introDone) return undefined;
    const timer = setTimeout(() => setTyped((count) => count + 1), 24);
    return () => clearTimeout(timer);
  }, [open, typed, introDone]);

  useEffect(() => {
    if (!open || !typing) return undefined;
    const timer = setTimeout(() => {
      setTyping(false);
      setShown((count) => count + 1);
    }, 600);
    return () => clearTimeout(timer);
  }, [open, typing]);

  useEffect(() => {
    const box = scrollRef.current;
    box?.scrollTo({ top: box.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [shown, typing]);

  return (
    <>
      <button
        type="button"
        className="hidden overflow-hidden rounded-full border border-line bg-surface p-0 transition-colors hover:border-control md:block"
        style={{ position: "fixed", right: 20, bottom: 20, zIndex: 10, width: 48, height: 48 }}
        aria-label="Talk to Captain Priyanshu"
        title="Captain Priyanshu"
        onClick={openGuide}
      >
        <img src={expressionImage("welcome")} alt="" className="size-full object-cover object-top" draggable="false" />
      </button>

      <dialog
        ref={dialogRef}
        className="modal modal-bottom font-sans sm:modal-middle"
        aria-labelledby="captain-title"
        onClose={() => setOpen(false)}
      >
        <div className="modal-box flex h-[36rem] max-h-[90dvh] w-full max-w-[45rem]! flex-col overflow-hidden rounded-t-xl border border-line bg-bg p-0 text-fg shadow-dialog sm:rounded-xl">
          <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
            <img
              src={expressionImage(expression)}
              alt=""
              draggable="false"
              className="size-10 shrink-0 rounded-full bg-selected object-cover object-top md:hidden"
            />
            <div className="min-w-0 flex-1">
              <h2 id="captain-title" className="text-title-3">Captain Priyanshu</h2>
              <p className="text-caption text-fg-muted">{open && busy ? "Typing…" : "Your guide to Eclipse"}</p>
            </div>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Close" onClick={closeGuide}>
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </header>

          <div className="flex min-h-0 flex-1">
            <div ref={scrollRef} className="min-w-0 flex-1 overflow-y-auto p-4" role="log" aria-live="polite">
              <div className="msg-group min-h-full justify-end" data-side="in">
                <p className={BUBBLE}>
                  <span className="sr-only">{INTRO}</span>
                  <span aria-hidden="true">
                    {INTRO.slice(0, typed)}
                    {/* keeps the bubble at its final size while the text types in */}
                    <span className="invisible">{INTRO.slice(typed)}</span>
                  </span>
                </p>

                {GUIDE.slice(0, shown).map((item) => (
                  <div key={item.title} className={BUBBLE} data-group="middle">
                    <h3 className="text-label">{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                ))}

                {typing && (
                  <div className={`${BUBBLE} flex h-10 items-center`} data-group="last" aria-hidden="true">
                    <span className="loading loading-dots loading-sm text-fg-subtle" />
                  </div>
                )}
              </div>
            </div>

            <div className="hidden w-60 shrink-0 items-end border-l border-line bg-surface md:flex">
              <img
                key={expression}
                src={expressionImage(expression)}
                alt=""
                draggable="false"
                className="anim-message max-h-full w-full object-contain object-bottom"
              />
            </div>
          </div>

          <footer className="flex items-center gap-2 border-t border-line bg-surface px-4 py-3">
            <p className="mr-auto text-caption text-fg-muted">{shown} of {GUIDE.length}</p>
            {finished ? (
              <button type="button" className="btn btn-ghost" onClick={restart}>Replay</button>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={skip}>Show all</button>
            )}
            {/* one button element, so keyboard focus stays put between messages */}
            <button
              type="button"
              className="btn btn-primary min-w-20"
              aria-disabled={!finished && busy}
              onClick={finished ? closeGuide : next}
            >
              {finished ? "Got it" : "Next"}
            </button>
          </footer>
        </div>

        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label="Close guide">Close</button>
        </form>
      </dialog>
    </>
  );
};

export default CaptainGuide;