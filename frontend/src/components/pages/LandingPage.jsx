/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useId, useRef, useState } from "react";
import {AnimatePresence,motion,useMotionValueEvent,useReducedMotion,useScroll,useSpring,useTransform} from "framer-motion";
import {Check,CheckCheck,ChevronDown,EyeOff,Lock,Menu,Moon,Paperclip,Phone,Search,Send,Sun,Timer, Video,X,} from "lucide-react";
import logo from "../../assets/favicon.svg";
import DevTag from "../ui/DevTag";

const THEME_COLORS = { light: "#F5F1EC", dark: "#100F0F" };
const EASE = [0.2, 0, 0, 1];
const SCROLL_EASE = [0.22, 0.8, 0.28, 1];

const cx = (...parts) => parts.filter(Boolean).join(" ");

const buttonBase =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40";

const buttonSizes = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-3.5 text-sm",
  lg: "h-11 rounded-lg px-5 text-[15px]",
  icon: "size-9",
  iconSm: "size-8",
};

const buttonVariants = {
  primary:
    "bg-accent-solid text-on-accent hover:bg-accent-solid-hover active:brightness-95",
  secondary:
    "bg-selected text-fg hover:bg-[color-mix(in_oklab,var(--selected)_88%,var(--text)_12%)]",
  ghost: "bg-transparent text-fg-muted hover:bg-hover hover:text-fg active:bg-selected",
};

const Button = ({ as: Tag = "a", variant = "primary", size = "md", className, ...props }) => (
  <Tag
    className={cx(buttonBase, buttonSizes[size], buttonVariants[variant], className)}
    {...props}
  />
);

const systemTheme = () =>
  window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

const useTheme = () => {
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute("data-theme") || systemTheme()
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (!document.documentElement.hasAttribute("data-theme")) {
        setTheme(mq.matches ? "dark" : "light");
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("theme-transition");
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* storage unavailable */
    }
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute("content", THEME_COLORS[next]);
      m.removeAttribute("media");
    });
    setTheme(next);
    window.setTimeout(() => root.classList.remove("theme-transition"), 250);
  };

  return [theme, toggle];
};

const useSlideDistance = () => {
  const reduce = useReducedMotion();
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 768px)").matches);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => setWide(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (reduce) return 0;
  return wide ? 72 : 28;
};

const Reveal = ({ from = "left", delay = 0, as = "div", className = "", children }) => {
  const distance = useSlideDistance();
  const Tag = motion[as];
  return (
    <Tag
      initial={{ opacity: 0, x: from === "left" ? -distance : distance }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.2, margin: "0px 0px -60px 0px" }}
      transition={{ duration: 0.65, delay, ease: SCROLL_EASE }}
      className={className}
    >
      {children}
    </Tag>
  );
};

const LogoMark = ({ className = "size-9" }) => (
  <img
    src={logo}
    alt=""
    width="36"
    height="36"
    draggable={false}
    className={cx(className, "shrink-0 select-none object-contain")}
  />
);

const Logo = ({ size = "size-9" }) => (
  <a
    href="/"
    className="flex items-center gap-2.5 rounded-md text-fg"
    aria-label="Eclipse Chat home"
  >
    <LogoMark className={size} />
    <span className="text-[17px] font-semibold tracking-[-0.01em]">Eclipse</span>
  </a>
);

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "Security", href: "#verify" },
  { label: "Privacy", href: "#privacy" },
];

const Nav = () => {
  const [theme, toggle] = useTheme();
  const [open, setOpen] = useState(false);


  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={cx("sticky top-0 z-30  transition-colors duration-200 bg-transparent backdrop-blur-[2px] will-change-auto")}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-5">
        <div className="flex items-center gap-8">
          <Logo />
          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((l) => (
              <Button key={l.href} href={l.href} variant="ghost" size="sm">
                {l.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            as="button"
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {theme === "dark" ? (
              <Sun size={18} strokeWidth={1.5} />
            ) : (
              <Moon size={18} strokeWidth={1.5} />
            )}
          </Button>
          <Button href="/login" variant="ghost" className="hidden sm:inline-flex">
            Sign in
          </Button>
          <Button href="/signup">Get started</Button>
          <Button
            as="button"
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            {open ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
          </Button>
        </div>
      </nav>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="overflow-hidden bg-bg md:hidden"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-4 pt-1 sm:px-5">
              {navLinks.map((l) => (
                <Button
                  key={l.href}
                  href={l.href}
                  variant="ghost"
                  size="lg"
                  className="justify-start"
                  onClick={() => setOpen(false)}
                >
                  {l.label}
                </Button>
              ))}
              <Button href="/login" variant="secondary" size="lg" className="mt-2 sm:hidden">
                Sign in
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

const Avatar = ({ name, size = "size-10" }) => {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  return (
    <span
      className={cx(
        "grid shrink-0 select-none place-items-center rounded-full bg-selected text-[13px] font-medium leading-none text-fg-muted",
        size
      )}
    >
      {initials}
    </span>
  );
};

const ExpiryGlyph = ({ step = 0 }) => {
  const id = `m${useId().replace(/:/g, "")}`;
  const xs = [19, 14, 11, 9, 7.8];
  return (
    <svg
      className="expiry-glyph"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      aria-hidden="true"
    >
      <defs>
        <mask id={id}>
          <rect width="14" height="14" fill="white" />
          <circle cx={xs[step]} cy="7" r="6" fill="black" />
        </mask>
      </defs>
      <circle cx="7" cy="7" r="6" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  );
};

const chats = [
  { name: "Maya Rao", preview: "Got it. See you at Gate 3.", time: "10:43", active: true },
  { name: "Product team", preview: "Arjun: Release notes are ready", time: "10:12", unread: 3 },
  { name: "Sana Iqbal", preview: "Voice message (0:24)", time: "9:30" },
  { name: "Dad", preview: "Call me when you're free", time: "Yesterday", unread: 1 },
  { name: "Ishaan Verma", preview: "Thanks!", time: "Tue" },
  { name: "Weekend plans", preview: "Priya: Saturday works for me", time: "Mon" },
];

const thread = [
  { side: "in", text: "Just landed. Can you send the locker code?", time: "10:42" },
  { side: "out", text: "Sending it now. It disappears after an hour.", time: "10:42" },
  { side: "out", text: "Locker 214, code 7391", time: "10:43", timer: "1h" },
  { side: "in", text: "Got it. See you at Gate 3.", time: "10:43" },
];

const MESSAGE_THRESHOLDS = [0.5, 0.62, 0.74, 0.86];

const MessageBubble = ({ message }) => (
  <motion.div
    layout="position"
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: 4 }}
    transition={{ duration: 0.24, ease: EASE }}
    className="msg-group"
    data-side={message.side}
  >
    <div
      className={cx("bubble text-message", message.side === "out" ? "bubble-out" : "bubble-in")}
      data-group="single"
    >
      <p>{message.text}</p>
    </div>
    <span className="msg-meta">
      {message.timer && (
        <span className="expiry">
          <ExpiryGlyph step={0} />
          {message.timer}
        </span>
      )}
      {message.time}
      {message.side === "out" && <CheckCheck size={14} strokeWidth={1.5} aria-label="Delivered" />}
    </span>
  </motion.div>
);

const AppPreview = ({ count }) => (
  <div className="grid h-[min(34rem,calc(100svh-8rem))] min-h-96 overflow-hidden rounded-xl border border-line bg-surface shadow-dialog md:grid-cols-[19rem_minmax(0,1fr)]">
    <aside className="hidden flex-col border-r border-line bg-surface md:flex">
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <p className="text-title-2">Chats</p>
        <LogoMark className="size-6" />
      </div>
      <div className="px-3 pb-2">
        <div className="search-field">
          <Search size={15} strokeWidth={1.5} />
          <span className="text-body text-fg-subtle">Search</span>
        </div>
      </div>
      <ul className="flex-1 space-y-0.5 overflow-hidden px-2 py-1">
        {chats.map((c) => (
          <li
            key={c.name}
            className="chat-row"
            aria-current={c.active ? "true" : undefined}
            data-unread={c.unread ? "true" : undefined}
          >
            <Avatar name={c.name} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="chat-row-name">{c.name}</p>
                <span className="chat-row-time">{c.time}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="chat-row-preview">{c.preview}</p>
                {c.unread && (
                  <span className="unread-count" aria-label={`${c.unread} unread messages`}>
                    {c.unread}
                  </span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </aside>

    <div className="flex min-w-0 flex-col bg-bg">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <Avatar name="Maya Rao" size="size-8" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-title-3">Maya Rao</p>
          <p className="flex items-center gap-1.5 text-caption text-fg-muted">
            <Lock size={12} strokeWidth={1.5} />
            End-to-end encrypted
          </p>
        </div>
        <div className="flex items-center text-fg-muted">
          <span className="hidden size-8 place-items-center sm:grid" aria-hidden="true">
            <Video size={17} strokeWidth={1.5} />
          </span>
          <span className="hidden size-8 place-items-center sm:grid" aria-hidden="true">
            <Phone size={16} strokeWidth={1.5} />
          </span>
          <span className="grid size-8 place-items-center" aria-hidden="true">
            <Search size={16} strokeWidth={1.5} />
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden px-4 py-4 sm:px-5">
        <p className="system-message">
          Messages in this chat are end-to-end encrypted. Only you and Maya can read them.
        </p>
        <p className="date-separator">Today</p>
        <AnimatePresence initial={false}>
          {thread.slice(0, count).map((m) => (
            <MessageBubble key={m.text} message={m} />
          ))}
        </AnimatePresence>
      </div>

      <div className="shrink-0 p-3">
        <div className="composer">
          <span className="grid size-9 place-items-center text-fg-muted" aria-hidden="true">
            <Paperclip size={17} strokeWidth={1.5} />
          </span>
          <span className="composer-field flex items-center text-fg-subtle">Message</span>
          <span
            className="grid size-9 place-items-center rounded-md bg-accent-solid text-on-accent"
            aria-hidden="true"
          >
            <Send size={16} strokeWidth={1.5} />
          </span>
        </div>
      </div>
    </div>
  </div>
);

const Hero = () => {
  const reduce = useReducedMotion();
  const distance = useSlideDistance();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const opacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.92]);
  const y = useTransform(scrollYProgress, [0, 1], [0, -70]);
  const hintOpacity = useTransform(scrollYProgress, [0, 0.12], [1, 0]);

  const rise = (delay) => ({
    initial: { opacity: 0, y: reduce ? 0 : 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, delay, ease: SCROLL_EASE },
  });

  return (
    <section ref={ref} className="relative flex min-h-[calc(100svh-4rem)] items-center">
      <motion.div
        style={reduce ? undefined : { opacity, scale, y }}
        className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-5"
      >
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-balance font-semibold">
            <motion.span
              className="block text-[clamp(2.5rem,8vw,4.5rem)] leading-[1.05] tracking-tight [word-spacing:0.06em]"
              initial={{ opacity: 0, x: -distance }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, ease: SCROLL_EASE }}
            >
              Your words. Your world.
            </motion.span>
            <motion.span
              className="mt-3 block text-[clamp(1.5rem,5vw,3rem)] leading-[1.1] tracking-[-0.02em] [word-spacing:0.06em] text-fg-muted"
              initial={{ opacity: 0, x: distance }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.12, ease: SCROLL_EASE }}
            >
              A space of your own.
            </motion.span>
          </h1>
          <motion.p
            {...rise(0.3)}
            className="mx-auto mt-6 max-w-xl text-pretty text-base text-fg-muted sm:text-lg sm:leading-7"
          >
            Eclipse Chat is a private messenger for everyday conversations: end-to-end encrypted,
            with disappearing messages and no tracking.
          </motion.p>
          <motion.div {...rise(0.4)} className="mt-8 flex flex-wrap justify-center gap-3 sm:mt-9">
            <Button href="/login" size="lg">
              Let&apos;s get started
            </Button>
          </motion.div>
        </div>
      </motion.div>

      <motion.div
        style={reduce ? undefined : { opacity: hintOpacity }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: 0.6 }}
        className="pointer-events-none absolute inset-x-0 bottom-6 flex flex-col items-center gap-1 text-fg-subtle"
        aria-hidden="true"
      >
        <span className="text-micro">Scroll</span>
        <ChevronDown size={16} strokeWidth={1.5} />
      </motion.div>
    </section>
  );
};

const PreviewStage = () => {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const [count, setCount] = useState(reduce ? thread.length : 0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 });

  const scale = useTransform(progress, [0, 0.45], [0.8, 1]);
  const rotateX = useTransform(progress, [0, 0.45], [22, 0]);
  const y = useTransform(progress, [0, 0.45], [60, 0]);
  const opacity = useTransform(progress, [0, 0.2], [0.15, 1]);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (reduce) return;
    const next = MESSAGE_THRESHOLDS.filter((t) => v >= t).length;
    setCount((prev) => (prev === next ? prev : next));
  });

  useEffect(() => {
    if (reduce) setCount(thread.length);
  }, [reduce]);

  if (reduce) {
    return (
      <section className="px-4 pb-20 sm:px-5">
        <div className="mx-auto max-w-6xl">
          <AppPreview count={thread.length} />
        </div>
      </section>
    );
  }

  return (
    <section ref={ref} className="relative h-[230vh]">
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center px-4 sm:px-5">
        <motion.div
          style={{
            scale,
            rotateX,
            y,
            opacity,
            transformPerspective: 1400,
            transformOrigin: "50% 100%",
          }}
          className="mx-auto w-full max-w-6xl will-change-transform"
        >
          <AppPreview count={count} />
        </motion.div>
      </div>
    </section>
  );
};

const statement =
  "Your conversations belong to you. Not us. No tracking, no unwanted eyes, no strings attached. Just private communication, on your terms.";

const Word = ({ word, range, progress }) => {
  const opacity = useTransform(progress, range, [0.18, 1]);
  return (
    <motion.span style={{ opacity }} className="mr-[0.25em] inline-block">
      {word}
    </motion.span>
  );
};

const Statement = () => {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = statement.split(" ");

  return (
    <section className="border-t border-line">
      <div className="mx-auto max-w-4xl px-4 py-24 sm:px-5 sm:py-40">
        <p
          ref={ref}
          className="text-balance text-[clamp(1.75rem,5vw,3.25rem)] font-semibold leading-[1.12] tracking-[-0.02em]"
        >
          {words.map((word, i) => {
            const start = i / words.length;
            const end = Math.min(1, start + 1.6 / words.length);
            return reduce ? (
              <span key={`${word}-${i}`} className="mr-[0.25em] inline-block">
                {word}
              </span>
            ) : (
              <Word
                key={`${word}-${i}`}
                word={word}
                range={[start, end]}
                progress={scrollYProgress}
              />
            );
          })}
        </p>
      </div>
    </section>
  );
};

const features = [
  {
    icon: Lock,
    title: "End-to-end encryption",
    body: "Messages, calls and files are encrypted on your device and opened only on your contact's. We hold no keys.",
  },
  {
    icon: Timer,
    title: "Disappearing messages",
    body: "Set a timer for any chat. Messages are removed from both devices when it runs out.",
  },
  {
    icon: EyeOff,
    title: "Zero tracking",
    body: "No ads, no analytics SDKs and no profile built from how you use the app.",
  },
 
];

const SectionHeader = ({ title, body }) => (
  <div className="max-w-2xl">
    <h2 className="text-balance text-[clamp(1.75rem,4.5vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.02em]">
      {title}
    </h2>
    {body && (
      <p className="mt-4 text-pretty text-base text-fg-muted sm:text-lg sm:leading-7">{body}</p>
    )}
  </div>
);

const Features = () => (
  <section id="features" className="scroll-mt-16 border-t border-line">
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-5 sm:py-24">
      <Reveal from="left">
        <SectionHeader
          title="Privacy that doesn't ask you to do anything."
          body="Every protection is on by default, so your conversations are safe from the first message."
        />
      </Reveal>
      <div className="mt-10 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:mt-14 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, body }, i) => (
          <div key={title} className="overflow-hidden bg-bg">
            <Reveal
              from={i % 2 === 0 ? "left" : "right"}
              delay={(i % 3) * 0.07}
              className="h-full p-6 sm:p-7"
            >
              <Icon size={20} strokeWidth={1.5} className="text-fg" />
              <h3 className="mt-5 text-title-3">{title}</h3>
              <p className="mt-2 text-body text-fg-muted">{body}</p>
            </Reveal>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const safetyNumber = ["48291", "03716", "55820", "19347", "60285", "77413"];

const verifyPoints = [
  "Every chat has its own safety number",
  "You're alerted if a contact's key changes",
  "Verify in person or over a call",
];

const Verify = () => (
  <section id="security" className="scroll-mt-16 border-t border-line">
    <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-5 sm:py-24 lg:grid-cols-2 lg:gap-14">
      <Reveal from="left" className="order-2 lg:order-1">
        <div className="rounded-lg border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name="Maya Rao" size="size-9" />
              <div className="min-w-0">
                <p className="truncate text-label">Maya Rao</p>
                <p className="text-caption text-fg-muted">Safety number</p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-caption font-medium text-fg">
              <Check size={14} strokeWidth={1.5} />
              Verified
            </span>
          </div>
          <div className="safety-number mt-5">
            {safetyNumber.map((group, i) => (
              <motion.span
                key={group}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true, amount: 0.8 }}
                transition={{ duration: 0.4, delay: 0.35 + i * 0.07 }}
              >
                {group}
              </motion.span>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal from="right" delay={0.08} className="order-1 lg:order-2">
        <SectionHeader
          title="Check that no one is in the middle."
          body="Compare your safety number with your contact. If the numbers match, the conversation is private from end to end."
        />
        <ul className="mt-8 space-y-3">
          {verifyPoints.map((p) => (
            <li key={p} className="flex items-start gap-3 text-fg-muted">
              <Check size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-fg" />
              {p}
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  </section>
);

const ledger = [
  { item: "Message content", status: "never" },
  { item: "Your contacts", status: "never" },
  { item: "Your location", status: "never" },
  { item: "Advertising identifiers", status: "never" },
  { item: "Usage analytics", status: "never" },
  { item: "Username", status: "needed" },
  { item: "Delivery time of a message", status: "needed" },
];

const Ledger = () => (
  <section id="privacy" className="scroll-mt-16 border-t border-line bg-surface">
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-5 sm:py-24 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
      <Reveal from="left">
        <SectionHeader
          title="What we collect, and what we never will."
          body="We keep the minimum needed to deliver your messages. Everything else stays with you."
        />
      </Reveal>
      <ul className="divide-y divide-line self-start overflow-hidden rounded-lg border border-line bg-bg">
        {ledger.map(({ item, status }, i) => (
          <Reveal
            key={item}
            as="li"
            from="right"
            delay={i * 0.06}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3.5 sm:px-5"
          >
            <span className="text-label">{item}</span>
            {status === "never" ? (
              <span className="flex items-center gap-1.5 text-body text-fg-muted">
                <X size={15} strokeWidth={1.5} className="text-fg-subtle" />
                Never collected
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-body text-fg-muted">
                <Check size={15} strokeWidth={1.5} className="text-fg" />
                Needed to deliver
              </span>
            )}
          </Reveal>
        ))}
      </ul>
    </div>
  </section>
);

const footerColumns = [
  { title: "Product", links: ["Features", "Security"] },
  { title: "Legal", links: ["Privacy policy", "Terms of service"] },
];

const Footer = () => (
  <footer className="border-t border-line">
    <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 sm:px-5 sm:py-14 md:grid-cols-[1.5fr_repeat(3,1fr)]">
      <Reveal from="left" className="col-span-2 md:col-span-1">
        <Logo />
        <p className="mt-4 max-w-xs text-body text-fg-muted">
          Private messaging with end-to-end encryption, disappearing messages and zero tracking.
        </p>
      </Reveal>
      {footerColumns.map((col, i) => (
        <Reveal key={col.title} from="right" delay={i * 0.08}>
          <p className="text-label">{col.title}</p>
          <ul className="mt-4 space-y-2.5">
            {col.links.map((l) => (
              <li key={l}>
                <a href={`#${l.toLowerCase().replace(/\s+/g, '-')}`} className="text-body text-fg-muted transition-colors hover:text-fg">
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </Reveal>
      ))}
    </div>
    <div className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-6 text-center sm:flex-row sm:justify-between sm:px-5 sm:text-left">
        <p className="text-body text-fg-subtle">
          &copy; {new Date().getFullYear()} Eclipse Chat. All rights reserved.
        </p>
        <DevTag />
      </div>
    </div>
  </footer>
);


const LandingPage = () => {
  const reduce = useReducedMotion();

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = reduce ? "auto" : "smooth";
    return () => {
      root.style.scrollBehavior = previous;
    };
  }, [reduce]);
  return (
    <div className="min-h-screen overflow-x-clip bg-bg text-fg">
      <Nav />
      <main>
        <Hero />
        <PreviewStage />
        <Statement />
        <Features />
        <Verify />
        <Ledger />
      </main>
      <Footer />
    </div>
  );
};

export default LandingPage;