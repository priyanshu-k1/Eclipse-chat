import { useState } from "react";
import { Bug, Check, Lightbulb, MessageSquare, ShieldCheck } from "lucide-react";

const API_URL = `${import.meta.env.VITE_REPORT_API_URL || "http://localhost:5001"}/api`;
const REPORT_ENDPOINT = `${API_URL}/reports`;

const TYPES = [
  {
    id: "bug",
    label: "Bug",
    Icon: Bug,
    title: "What went wrong?",
    hint: "What did you do, what did you expect, and what happened instead?",
  },
  {
    id: "idea",
    label: "Idea",
    Icon: Lightbulb,
    title: "What would you like to see?",
    hint: "Describe the idea and the problem it would solve for you.",
  },
  {
    id: "other",
    label: "Other",
    Icon: MessageSquare,
    title: "What is on your mind?",
    hint: "Tell us as much as you like.",
  },
];

const LIMITS = { summary: 100, details: 1500 };
const MINIMUMS = { summary: 5, details: 20 };
const EMPTY_FORM = { type: "bug", summary: "", details: "", includeDevice: true };

const FIELD_CLASS =
  "w-full rounded-xl border border-fg-subtle/30 bg-transparent px-4 py-3 text-body text-fg placeholder:text-fg-subtle transition-colors hover:border-fg-subtle/60 focus:border-accent focus:outline-none aria-invalid:border-accent";
const PRIMARY_CLASS =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-fg px-6 text-label text-elevated transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

const getDeviceInfo = () => ({
  userAgent: navigator.userAgent,
  language: navigator.language,
  screen: `${window.innerWidth}x${window.innerHeight}`,
});

const getError = (name, value) => {
  const length = value.trim().length;
  if (length >= MINIMUMS[name]) return "";
  return `Add at least ${MINIMUMS[name]} characters.`;
};

const BugAndReportSection = ({ isOpen = true }) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState("idle");
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const activeType = TYPES.find(({ id }) => id === form.type);
  const sending = status === "sending";
  const errors = {
    summary: submitted ? getError("summary", form.summary) : "",
    details: submitted ? getError("details", form.details) : "",
  };

  const update = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    if (status === "failed") setStatus("idle");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (sending) return;
    setSubmitted(true);
    if (getError("summary", form.summary) || getError("details", form.details)) return;

    setStatus("sending");
    try {
      const response = await fetch(REPORT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: form.type,
          summary: form.summary.trim(),
          details: form.details.trim(),
          device: form.includeDevice ? getDeviceInfo() : null,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`Request failed with ${response.status}`);
      setForm(EMPTY_FORM);
      setSubmitted(false);
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  };

  if (status === "sent") {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col items-center px-6 py-16 text-center" role="status">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-accent/40 text-accent">
          <Check size={24} strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h3 className="mt-5 text-title-2 text-fg">Report sent</h3>
        <p className="mt-2 max-w-sm text-body text-fg-muted">Thank you for helping make Eclipse better.</p>
        <button type="button" onClick={() => setStatus("idle")} className={`${PRIMARY_CLASS} mt-8`}>
          Send another
        </button>
      </div>
    );
  }

  const renderMeta = (name) => (
    <div className="mt-1.5 flex justify-between gap-4 text-caption">
      <span id={`report-${name}-error`} className="text-accent" role="alert">
        {errors[name]}
      </span>
      <span className="shrink-0 tabular-nums text-fg-subtle">
        {form[name].length}/{LIMITS[name]}
      </span>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto w-full max-w-160 px-6 py-6">
      <h3 className="text-title-2 text-fg">Report a problem</h3>
      <p className="mt-1 text-body text-fg-muted">Found something broken or have an idea? Tell us.</p>

      <fieldset disabled={sending} className="mt-6 space-y-5">
        <div role="radiogroup" aria-label="Report type" className="grid grid-cols-3 gap-1 rounded-full border border-fg-subtle/20 p-1">
          {TYPES.map(({ id, label, Icon }) => (
            <label
              key={id}
              className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full text-label text-fg-muted transition-colors hover:text-fg has-checked:bg-fg-subtle/15 has-checked:text-fg has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="report-type"
                value={id}
                checked={form.type === id}
                onChange={() => update("type", id)}
                className="sr-only"
              />
              <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>

        <div>
          <label htmlFor="report-summary" className="mb-2 block text-label text-fg">
            Summary
          </label>
          <input
            id="report-summary"
            type="text"
            value={form.summary}
            maxLength={LIMITS.summary}
            onChange={(e) => update("summary", e.target.value)}
            placeholder="A short title"
            aria-invalid={Boolean(errors.summary)}
            aria-describedby="report-summary-error"
            className={FIELD_CLASS}
          />
          {renderMeta("summary")}
        </div>

        <div>
          <label htmlFor="report-details" className="mb-2 block text-label text-fg">
            {activeType.title}
          </label>
          <textarea
            id="report-details"
            rows={6}
            value={form.details}
            maxLength={LIMITS.details}
            onChange={(e) => update("details", e.target.value)}
            placeholder={activeType.hint}
            aria-invalid={Boolean(errors.details)}
            aria-describedby="report-details-error"
            className={`${FIELD_CLASS} resize-none`}
          />
          {renderMeta("details")}
        </div>

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={form.includeDevice}
            onChange={(e) => update("includeDevice", e.target.checked)}
            className="mt-1 h-4 w-4 accent-accent"
          />
          <span>
            <span className="block text-label text-fg">Include device details</span>
            <span className="block text-caption text-fg-muted">Browser, language and window size.</span>
          </span>
        </label>
      </fieldset>

      {status === "failed" && (
        <p role="alert" className="mt-5 rounded-xl border border-accent/40 px-4 py-3 text-caption text-fg">
          Your report was not sent. Check your connection and try again. Your text is still here.
        </p>
      )}

      <div className="mt-6 flex flex-col-reverse gap-4 border-t border-fg-subtle/20 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center justify-center gap-2 text-center text-caption text-fg-muted sm:justify-start sm:text-left">
          <ShieldCheck size={16} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden="true" />
          Your chats and keys are never attached.
        </p>
        <button type="submit" disabled={sending} className={PRIMARY_CLASS}>
          {sending ? "Sending..." : "Send report"}
        </button>
      </div>
    </form>
  );
};

export default BugAndReportSection;