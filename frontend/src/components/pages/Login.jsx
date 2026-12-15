import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, CircleAlert, Eye, EyeOff, Lock, Timer } from "lucide-react";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5001"}/api`;
const EASE = [0.22, 0.8, 0.28, 1];

const inputClass =
  "h-11 w-full rounded-md border border-control bg-surface px-3 text-[16px] text-fg outline-none transition-colors placeholder:text-fg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50 aria-[invalid=true]:border-danger sm:text-[15px]";

const highlights = [
  { icon: Lock, title: "End-to-end encrypted", body: "Only you and the people you talk to can read your messages." },
  { icon: Timer, title: "Disappearing messages", body: "Set a timer for any chat and let it clear itself." },
  { icon: EyeOff, title: "Zero tracking", body: "No ads, no analytics profile, no behavior tracking." },
];

const Login = () => {
  const reduce = useReducedMotion();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const loading = status === "loading";
  const success = status === "success";

  useEffect(() => {
    if (!success) return undefined;
    const timer = setTimeout(() => navigate("/chats"), 700);
    return () => clearTimeout(timer);
  }, [success, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
    if (name === "password" && passwordError) setPasswordError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || success) return;

    setError("");

    if (formData.password.length < 6) {
      setPasswordError("Use at least 6 characters.");
      document.getElementById("password")?.focus();
      return;
    }

    setStatus("loading");

    try {
      const res = await fetch(`${API_URL}/auth/signin`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          password: formData.password,
        }),
      });

      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (!res.ok) {
        setError(data.error || "Couldn't log you in. Check your details and try again.");
        setStatus("idle");
        return;
      }

      localStorage.setItem("token", data.token);
      setStatus("success");
    } catch (err) {
      console.error("Login error:", err);
      setError("Couldn't reach the server. Check your connection and try again.");
      setStatus("idle");
    }
  };

  const slide = (x) => ({
    initial: { opacity: 0, x: reduce ? 0 : x },
    animate: { opacity: 1, x: 0 },
    transition: { duration: 0.6, ease: EASE },
  });

  return (
    <div className="grid min-h-svh bg-bg text-fg lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between border-r border-line bg-surface p-12 lg:flex">
        <a href="/" className="flex w-fit items-center gap-2.5 rounded-md" aria-label="Eclipse Chat home">
          <img src="/favicon.svg" alt="" width="36" height="36" className="size-9" draggable={false} />
          <span className="text-[17px] font-semibold tracking-[-0.01em]">Eclipse</span>
        </a>

        <motion.div {...slide(-40)} className="max-w-md">
          <h2 className="text-balance text-[2.25rem] font-semibold leading-[1.1] tracking-tight">
            Pick up where you left off.
          </h2>
          <p className="mt-4 text-pretty text-lg leading-7 text-fg-muted">
            Your conversations are waiting, exactly as private as you left them.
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
              Welcome back
            </h1>
            <p className="mt-2 text-base text-fg-muted">Log in to continue to Eclipse.</p>

            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-lg bg-danger-soft px-3.5 py-3 text-body text-fg"
              >
                <CircleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-danger" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="mt-6 flex items-start gap-2.5 rounded-lg bg-selected px-3.5 py-3 text-body text-fg"
              >
                <Check size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                <span>Signed in. Taking you to your chats.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate={false} className="mt-6 space-y-5">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-label">
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  inputMode="email"
                  required
                  disabled={loading || success}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-label">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    disabled={loading || success}
                    aria-invalid={passwordError ? "true" : undefined}
                    aria-describedby={passwordError ? "password-error" : undefined}
                    className={`${inputClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-fg-muted transition-colors hover:text-fg"
                  >
                    {showPassword ? (
                      <EyeOff size={18} strokeWidth={1.5} />
                    ) : (
                      <Eye size={18} strokeWidth={1.5} />
                    )}
                  </button>
                </div>
                {passwordError && (
                  <p id="password-error" className="mt-1.5 flex items-start gap-1.5 text-caption text-danger">
                    <CircleAlert size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                    {passwordError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || success}
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-accent-solid text-[15px] font-medium text-on-accent transition-colors hover:bg-accent-solid-hover active:brightness-95 disabled:pointer-events-none disabled:opacity-60"
              >
                {loading ? "Logging in\u2026" : success ? "Signed in" : "Log in"}
              </button>
            </form>

            <p className="mt-6 text-center text-body text-fg-muted">
              Don&apos;t have an account?{" "}
              <Link
                to="/signup"
                className="rounded-sm font-medium text-accent-text underline-offset-4 hover:underline"
              >
                Create one
              </Link>
            </p>
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Login;