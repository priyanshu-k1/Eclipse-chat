import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import captainFallback from "../../assets/captain.webp";
import ProtectedContent from "./ProtectedContent";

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

const MotionButton = motion.button;
const MotionImage = motion.img;

const blockContextMenu = (event) => event.preventDefault();

const GUIDE = [
  { title: "Find people", expression: "pointing", text: "To find someone, search for their Eclipse ID or name in the search box." },
  { title: "Orbit requests", expression: "welcome", text: "To send a message, the person must be in your orbit. Send an orbit request first." },
  { title: "Disappearing messages", expression: "timer", text: "Once a message has been seen, it is deleted after 5 minutes." },
  { title: "Saving messages", expression: "agree", text: "A message stays in the chat only if both of you choose to save it." },
  { title: "Shared files", expression: "thinking", text: "A shared file can be downloaded only when the sender allows it. Files stay on the server for 24 hours." },
  { title: "Screenshots", expression: "serious", text: "We block screenshots wherever we can. If we detect an attempt to bypass this, the other person is notified." },
  { title: "Linked devices", expression: "proud", text: "You can link up to 5 devices. Each device has its own unique encryption key." },
  { title: "Constant improvement", expression: "proud", text: "At Eclipse, we are constantly working to improve our systemss and add new features.", },
  {title:"An app build for the community", expression: "unity", text: "Eclipse is built by the community, for the community. We welcome contributions and feedback from our users. Any ideas let us know!", },
  { title: "Your feedback", expression: "agree", text: "We value your feedback. Please reach out to us with any suggestions or issues you encounter.", },
  {title:"Let's make Eclipse a home for everyone", expression: "community", text: "We are committed to creating a safe and inclusive environment for all users. Let's work together to make Eclipse a welcoming space for everyone.", },

];

const EXPRESSION_IMAGES = [...new Set(["welcome", ...GUIDE.map((item) => item.expression)].map(expressionImage))];

const BUBBLE = "bubble bubble-in anim-message text-message";

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CaptainGuide = () => {
  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(0);
  const [shown, setShown] = useState(0);
  const [typing, setTyping] = useState(false);
  const reduceMotion = useReducedMotion();
  const floating = !open && !reduceMotion;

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
      <MotionButton
        type="button"
        className={`fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 block size-16 select-none overflow-hidden rounded-full border border-line
          bg-surface p-0 transition-colors [-webkit-touch-callout:none] hover:border-control md:bottom-5 md:right-5`}
        style={{ position: "fixed", zIndex: 10 }}
        animate={{ y: floating ? [0, -6, 0] : 0 }}
        transition={floating ? { duration: 3.2, ease: "easeInOut", repeat: Infinity } : { duration: 0.2 }}
        aria-label="Talk to Captain Priyanshu"
        title="Captain Priyanshu"
        onClick={openGuide}
        onContextMenu={blockContextMenu}
      >
        <ProtectedContent children={<img src={expressionImage("welcome")} alt="" className="size-full object-cover object-top" draggable="false" />} />
      </MotionButton>

      <dialog
        ref={dialogRef}
        className="modal modal-bottom font-sans sm:modal-middle"
        aria-labelledby="captain-title"
        onClose={() => setOpen(false)}
      >
        <div className="modal-box flex h-[92dvh] max-h-[92dvh] w-full max-w-180! flex-col overflow-hidden rounded-t-xl border border-line bg-bg p-0 text-fg shadow-dialog sm:h-144 sm:max-h-[90dvh] sm:rounded-xl">
          <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
            <div className="min-w-0 flex-1">
              <h2 id="captain-title" className="text-title-3">Captain Priyanshu</h2>
              <p className="text-caption text-fg-muted">{open && busy ? "Typing…" : "Your guide to Eclipse"}</p>
            </div>
            <button type="button" className="text-fg-muted hover:text-danger/80 hover:rotate-90 transition-transform duration-150" aria-label="Close" onClick={closeGuide}>
              <X size={24} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <div ref={scrollRef} className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4" role="log" aria-live="polite">
              <div className="msg-group min-h-full justify-end" data-side="in">
                <p className={BUBBLE}>
                  <span className="sr-only">{INTRO}</span>
                  <span aria-hidden="true">
                    {INTRO.slice(0, typed)}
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

            <div
              className="relative order-first h-[45%] shrink-0 select-none border-b border-line bg-surface [-webkit-touch-callout:none] md:order-last md:h-auto md:w-60 md:border-b-0 md:border-l"
              onContextMenu={blockContextMenu}
            >
              {EXPRESSION_IMAGES.map((source) => (
                <MotionImage
                  key={source}
                  src={source}
                  alt=""
                  draggable="false"
                  className="absolute inset-x-0 bottom-0 h-[calc(100%-0.5rem)] w-full object-contain object-bottom md:h-full"
                  initial={false}
                  animate={{ opacity: source === expressionImage(expression) ? 1 : 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.35, ease: "easeInOut" }}
                />
              ))}
            </div>
          </div>

          <footer className="flex items-center gap-2 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <p className="mr-auto text-caption text-fg-muted">{shown} of {GUIDE.length}</p>
            {finished ? (
              <button type="button" className="border border--scrim p-2 rounded-2xl bg-elevated" onClick={restart}>Replay</button>
            ) : (
              <button type="button" className="border border--scrim p-2 rounded-2xl text-foreground" onClick={skip}>Show all</button>
            )}
            <button
              type="button"
              className="min-w-20 bg-accent rounded-2xl px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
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