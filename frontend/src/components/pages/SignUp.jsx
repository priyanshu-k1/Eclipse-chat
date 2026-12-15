import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  Lock,
  Timer,
} from "lucide-react";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;
const EASE = [0.22, 0.8, 0.28, 1];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
  "h-11 w-full rounded-md border border-control bg-surface px-3 text-[16px] text-fg outline-none transition-colors placeholder:text-fg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50 aria-[invalid=true]:border-danger sm:text-[15px]";

const primaryButton =
  "inline-flex h-11 items-center justify-center rounded-lg bg-accent-solid px-5 text-[15px] font-medium text-on-accent transition-colors hover:bg-accent-solid-hover active:brightness-95 disabled:pointer-events-none disabled:opacity-60";

const highlights = [
  { icon: Lock, title: "End-to-end encrypted", body: "Only you and the people you talk to can read your messages." },
  { icon: Timer, title: "Disappearing messages", body: "Set a timer for any chat and let it clear itself." },
  { icon: EyeOff, title: "Zero tracking", body: "No ads, no analytics profile, no behavior tracking." },
];

const Field = ({ id, label, error, hint, trailing, className = "", ...inputProps }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-label">
      {label}
    </label>
    <div className="relative">
      <input
        id={id}
        name={id}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${inputClass} ${trailing ? "pr-11" : ""} ${className}`}
        {...inputProps}
      />
      {trailing}
    </div>
    {error ? (
      <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-caption text-danger">
        <CircleAlert size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" />
        {error}
      </p>
    ) : (
      hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-caption text-fg-muted">
          {hint}
        </p>
      )
    )}
  </div>
);

const PasswordField = ({ id, label, error, hint, ...props }) => {
  const [show, setShow] = useState(false);
  return (
    <Field
      id={id}
      label={label}
      error={error}
      hint={hint}
      type={show ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-fg-muted transition-colors hover:text-fg"
        >
          {show ? <EyeOff size={18} strokeWidth={1.5} /> : <Eye size={18} strokeWidth={1.5} />}
        </button>
      }
      {...props}
    />
  );
};

const FeedbackModal = ({ modal, onClose, onContinue }) => {
  const dialogRef = useRef(null);
  const isSuccess = modal.type === "success";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modal.open && !dialog.open) dialog.showModal();
    if (!modal.open && dialog.open) dialog.close();
  }, [modal.open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="feedback-title"
      aria-describedby="feedback-message"
      className="modal modal-bottom bg-scrim! sm:modal-middle"
    >
      <div className="modal-box max-w-sm rounded-b-none! rounded-t-xl! border border-line bg-elevated! p-6 text-fg shadow-dialog sm:rounded-xl!">
        <span
          className={`grid size-10 place-items-center rounded-full ${
            isSuccess ? "bg-selected text-fg" : "bg-danger-soft text-danger"
          }`}
        >
          {isSuccess ? (
            <Check size={20} strokeWidth={1.5} />
          ) : (
            <CircleAlert size={20} strokeWidth={1.5} />
          )}
        </span>
        <h3 id="feedback-title" className="mt-4 text-title-2">
          {modal.title}
        </h3>
        <p id="feedback-message" className="mt-2 text-body text-fg-muted">
          {modal.message}
        </p>

        <div className="modal-action mt-6">
          {isSuccess ? (
            <button type="button" onClick={onContinue} className={`${primaryButton} w-full sm:w-auto`}>
              Continue
            </button>
          ) : (
            <form method="dialog" className="w-full sm:w-auto">
              <button type="submit" className={`${primaryButton} w-full`}>
                Try again
              </button>
            </form>
          )}
        </div>
      </div>

      {!isSuccess && (
        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label="Close">
            close
          </button>
        </form>
      )}
    </dialog>
  );
};

const SignUp = () => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [modal, setModal] = useState({ open: false, type: "error", title: "", message: "" });

  useEffect(() => {
    if (!redirecting) return undefined;
    const timer = setTimeout(() => navigate("/chats"), 1800);
    return () => clearTimeout(timer);
  }, [redirecting, navigate]);

  const showModal = (type, title, message) => setModal({ open: true, type, title, message });
  const closeModal = () => setModal((m) => ({ ...m, open: false }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
    if (name === "password" && errors.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
    }
  };

  const validate = () => {
    const next = {};
    const username = formData.username.trim();
    const email = formData.email.trim();

    if (!username) next.username = "Choose a username.";
    else if (username.length < 3) next.username = "Use at least 3 characters.";

    if (!email) next.email = "Enter your email address.";
    else if (!EMAIL_PATTERN.test(email)) next.email = "Enter a valid email address.";

    if (!formData.password) next.password = "Create a password.";
    else if (formData.password.length < 6) next.password = "Use at least 6 characters.";

    if (!formData.confirmPassword) next.confirmPassword = "Confirm your password.";
    else if (formData.password !== formData.confirmPassword) {
      next.confirmPassword = "Passwords don't match.";
    }

    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading || redirecting) return;

    const found = validate();
    setErrors(found);
    const firstInvalid = ["username", "email", "password", "confirmPassword"].find((k) => found[k]);
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch(`${API_URL}/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          username: formData.username.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        }),
      });

      const isJson = (res.headers.get("content-type") || "").includes("application/json");
      const data = isJson ? await res.json() : null;

      if (!data) {
        showModal(
          "error",
          "Unexpected response",
          "The server sent a response we couldn't read. Please try again in a moment."
        );
        return;
      }

      if (!res.ok) {
        const message =
          data.error ||
          (res.status >= 500
            ? "Something went wrong on our side. Please try again later."
            : data.message || "We couldn't create your account. Check your details and try again.");
        showModal("error", "Couldn't create account", message);
        return;
      }

      localStorage.setItem("token", data.token);
      setFormData({ username: "", email: "", password: "", confirmPassword: "" });
      setRedirecting(true);
      showModal(
        "success",
        "Account created",
        data.message || "Your account is ready. Taking you to your chats."
      );
    } catch (err) {
      console.error("Signup error:", err);
      showModal(
        "error",
        "Connection problem",
        "Couldn't reach the server. Check your connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const slide = (x) => ({
    initial: { opacity: 0, x: reduce ? 0 : x },
    animate: { opacity: 1, x: 0 },
    transition: { duration: 0.6, ease: EASE },
  });

  const locked = isLoading || redirecting;

  return (
    <div className="grid min-h-svh bg-bg text-fg lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between border-r border-line bg-surface p-12 lg:flex">
        <a href="/" className="flex w-fit items-center gap-2.5 rounded-md" aria-label="Eclipse Chat home">
          <img src="/favicon.svg" alt="" width="36" height="36" className="size-9" draggable={false} />
          <span className="text-[17px] font-semibold tracking-[-0.01em]">Eclipse</span>
        </a>

        <motion.div {...slide(-40)} className="max-w-md">
          <h2 className="text-balance text-[2.25rem] font-semibold leading-[1.1] tracking-tight">
            Create a space that&apos;s only yours.
          </h2>
          <p className="mt-4 text-pretty text-lg leading-7 text-fg-muted">
            Set up your account in a minute. No phone number lookups, no tracking, no ads.
          </p>
          <ul className="mt-10 space-y-5">
            {highlights.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3.5">
                <Icon size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-fg" />
                <div>
                  <p className="text-label">{title}</p>
                  <p className="text-caption text-fg-muted">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </motion.div>

        <p className="text-caption text-fg-subtle">&copy; {new Date().getFullYear()} Eclipse Chat</p>
      </aside>

      <main className="flex min-w-0 flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <a
            href="/welcome"
            className="inline-flex items-center gap-1.5 rounded-md text-body text-fg-muted transition-colors hover:text-fg"
          >
            <ArrowLeft size={16} strokeWidth={1.5} />
            Back to home
          </a>
          <a href="/" className="flex items-center gap-2 lg:hidden" aria-label="Eclipse Chat home">
            <img src="/favicon.svg" alt="" width="28" height="28" className="size-7" draggable={false} />
            <span className="text-[15px] font-semibold tracking-[-0.01em]">Eclipse</span>
          </a>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <motion.div {...slide(40)} className="w-full max-w-sm">
            <h1 className="text-[clamp(1.75rem,3vw,2rem)] font-semibold leading-[1.15] tracking-[-0.02em]">
              Create your account
            </h1>
            <p className="mt-2 text-base text-fg-muted">Start messaging privately in a minute.</p>

            <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
              <Field
                id="username"
                label="Username"
                type="text"
                value={formData.username}
                onChange={handleChange}
                placeholder="Choose a username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                disabled={locked}
                error={errors.username}
              />
              <Field
                id="email"
                label="Email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="email"
                disabled={locked}
                error={errors.email}
              />
              <PasswordField
                id="password"
                label="Password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Create a password"
                autoComplete="new-password"
                disabled={locked}
                error={errors.password}
                hint="Use at least 6 characters."
              />
              <PasswordField
                id="confirmPassword"
                label="Confirm password"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                disabled={locked}
                error={errors.confirmPassword}
              />

              <button type="submit" disabled={locked} className={`${primaryButton} w-full`}>
                {isLoading ? "Creating account\u2026" : "Create account"}
              </button>
            </form>

            <p className="mt-6 text-center text-body text-fg-muted">
              Already have an account?{" "}
              <Link
                to="/login"
                className="rounded-sm font-medium text-accent-text underline-offset-4 hover:underline"
              >
                Log in
              </Link>
            </p>
          </motion.div>
        </div>
      </main>

      <FeedbackModal modal={modal} onClose={closeModal} onContinue={() => navigate("/chats")} />
    </div>
  );
};

export default SignUp;