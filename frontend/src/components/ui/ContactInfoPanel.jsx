import { useCallback, useEffect, useRef, useState } from 'react';
import { Bookmark, CalendarDays, Check, CircleAlert, Copy, Laptop, Lock, ShieldCheck, Timer, TriangleAlert, X } from 'lucide-react';
import { identityManager } from '../../crypto/index.js';
import ProtectedContent from './ProtectedContent.jsx';

const MESSAGE_LIFETIME_MINUTES = 5;

const primaryButton =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent-solid px-4 text-[15px] font-medium text-on-accent transition-colors hover:bg-accent-solid-hover active:brightness-95 disabled:pointer-events-none disabled:opacity-60';
const secondaryButton =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-selected px-4 text-[15px] font-medium text-fg transition-colors hover:bg-[color-mix(in_oklab,var(--selected)_88%,var(--text)_12%)] disabled:pointer-events-none disabled:opacity-60';

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';

const Section = ({ title, children }) => (
  <section className="mt-6">
    <h3 className="settings-title px-2 pb-2 text-caption! font-medium! text-fg-muted">{title}</h3>
    {children}
  </section>
);

const Row = ({ icon: Icon, title, desc, trailing }) => (
  <div className="settings-row">
    <Icon size={20} strokeWidth={1.5} className="shrink-0 text-fg-muted" aria-hidden="true" />
    <div className="min-w-0 flex-1">
      <p className="settings-row-title">{title}</p>
      {desc && <p className="settings-row-desc">{desc}</p>}
    </div>
    {trailing}
  </div>
);

const CodeGrid = ({ code, label }) => (
  <p
    className="grid grid-cols-3 gap-x-4 gap-y-3 rounded-lg bg-selected p-4 text-center font-mono text-[17px] leading-6 tracking-wider text-fg"
    aria-label={label}
  >
    {code.split(' ').map((group, index) => (
      <span key={`${index}-${group}`}>{group}</span>
    ))}
  </p>
);

const ContactInfoPanel = ({ user, session, statusText, statusDotClass, savedCount, onTrustChange, onClose }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState('');
  const [version, setVersion] = useState(0);
  const closeRef = useRef(null);
  const eclipseId = user.eclipseId;
  const name = user.displayName || user.username || 'this contact';

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let active = true;
    identityManager
      .contactInfo(session, eclipseId)
      .then((info) => {
        if (!active) return;
        setData(info);
        setError('');
        onTrustChange?.({ state: info.trust.state, verified: info.trust.verified });
      })
      .catch((err) => {
        if (active) setError(err?.message || "Couldn't load contact info.");
      });
    return () => {
      active = false;
    };
  }, [session, eclipseId, onTrustChange, version]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setError("Couldn't copy. Select the text and copy it manually.");
    }
  };

  const toggleVerified = async () => {
    setBusy(true);
    setError('');
    try {
      await identityManager.setVerified(session, eclipseId, !data.trust.verified);
      reload();
    } catch (err) {
      setError(err?.message || "Couldn't update verification.");
    } finally {
      setBusy(false);
    }
  };

  const acceptChange = async () => {
    setBusy(true);
    setError('');
    try {
      await identityManager.acceptChange(session, eclipseId);
      setShowCode(true);
      reload();
    } catch (err) {
      setError(err?.message || "Couldn't accept the new security code.");
    } finally {
      setBusy(false);
    }
  };

  const trust = data?.trust;
  const state = trust?.state;
  const connection = data?.connection;

  const connectionRow = connection
    ? connection.status === 'accepted'
      ? { title: 'Connected since', desc: formatDate(connection.since) }
      : {
          title: connection.initiatedByMe ? 'Orbit request sent' : 'Orbit request received',
          desc: formatDate(connection.since)
        }
    : null;

  return (
    <div
      className="fixed inset-0 z-30 flex justify-end bg-scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-info-title"
        className="flex h-full w-full flex-col overflow-hidden border-l border-line bg-bg text-fg shadow-dialog md:max-w-md"
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <button
            ref={closeRef}
            type="button"
            className="btn btn-ghost btn-square btn-sm"
            onClick={onClose}
            aria-label="Close contact info"
          >
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <h2 id="contact-info-title" className="text-title-3">
            Contact info
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-10 pt-6">
          <div className="flex flex-col items-center text-center">
            <div className="avatar">
              <ProtectedContent
                children={<div className="size-24 rounded-full bg-selected">
                  {user.avatar ? (
                    <img src={user.avatar} alt="" />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-title-1 text-fg-muted">
                      {(user.displayName || '?').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>}
              />
            </div>
            <h3 className="mt-4 max-w-full truncate text-title-2">{user.displayName}</h3>
            {user.username && <p className="max-w-full truncate text-body text-fg-muted">@{user.username}</p>}
            {statusText && (
              <p className="mt-2 flex items-center gap-1.5 text-caption text-fg-muted">
                <span className={`status ${statusDotClass}`} aria-hidden="true" />
                {statusText}
              </p>
            )}
            <button
              type="button"
              onClick={() => copy(eclipseId, 'id')}
              className="mt-3 inline-flex items-center gap-2 rounded-lg bg-selected px-3 py-1.5 font-mono text-mono text-fg-muted transition-colors hover:text-fg"
              aria-label={`Copy Eclipse ID ${eclipseId}`}
            >
              {eclipseId}
              {copied === 'id' ? (
                <Check size={14} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </div>

          {error && (
            <div role="alert" className="mt-6 flex items-start gap-2.5 rounded-lg bg-danger-soft px-3.5 py-3 text-body text-fg">
              <CircleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
              <span className="flex-1">{error}</span>
              {!data && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>
                  Try again
                </button>
              )}
            </div>
          )}

          {!data && !error && (
            <div className="mt-8 space-y-3" aria-busy="true">
              <div className="skeleton h-16" />
              <div className="skeleton h-16" />
              <div className="skeleton h-16" />
            </div>
          )}

          {data && (
            <>
              <Section title="Encryption">
                {state === 'changed' && (
                  <div role="alert" className="mb-3 rounded-xl border border-line bg-warning-soft p-4">
                    <p className="flex items-start gap-2 text-label">
                      <TriangleAlert size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
                      {name}&apos;s security code changed
                    </p>
                    <p className="mt-2 text-caption text-fg-muted">
                      This can happen when they reset their keys or lose all their devices. It could also mean someone is
                      trying to intercept your chat. Messages are paused until you accept the new code. Compare it with{' '}
                      {name} first if you can.
                    </p>
                    {data.pendingSafetyNumber && (
                      <div className="mt-3">
                        <p className="mb-2 text-caption text-fg-muted">New security code</p>
                        <CodeGrid code={data.pendingSafetyNumber} label="New security code" />
                      </div>
                    )}
                    <button type="button" onClick={acceptChange} disabled={busy} className={`${primaryButton} mt-3 w-full`}>
                      {busy ? 'Working\u2026' : 'Accept new security code'}
                    </button>
                  </div>
                )}

                {state === 'unavailable' ? (
                  <div className="settings-group">
                    <Row
                      icon={Lock}
                      title="Secure messaging isn't set up yet"
                      desc={`${name} needs to sign in to the updated Eclipse before you can message them.`}
                    />
                  </div>
                ) : (
                  <div className="settings-group">
                    <Row
                      icon={Lock}
                      title="End-to-end encrypted"
                      desc={`Messages are locked on your device and can only be opened by you and ${name}.`}
                    />
                    {state !== 'changed' && (
                      <Row
                        icon={state === 'verified' ? ShieldCheck : Lock}
                        title="Security code"
                        desc={state === 'verified' ? `Verified on ${formatDate(trust.verifiedAt)}` : 'Not verified yet'}
                        trailing={
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCode((v) => !v)}>
                            {showCode ? 'Hide' : 'View'}
                          </button>
                        }
                      />
                    )}
                  </div>
                )}

                {showCode && state !== 'changed' && state !== 'unavailable' && data.safetyNumber && (
                  <div className="mt-3 rounded-xl border border-line bg-surface p-4">
                    <CodeGrid code={data.safetyNumber} label="Security code" />
                    <p className="mt-3 text-caption text-fg-muted">
                      To check that your chat is secure, compare this code with the one on {name}&apos;s device. Read it
                      aloud, or share it another way you trust. If both codes match, nobody is in between.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" className={`${secondaryButton} flex-1`} onClick={() => copy(data.safetyNumber, 'code')}>
                        {copied === 'code' ? (
                          <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                          <Copy size={16} strokeWidth={1.5} aria-hidden="true" />
                        )}
                        {copied === 'code' ? 'Copied' : 'Copy'}
                      </button>
                      <button type="button" className={`${primaryButton} flex-1`} onClick={toggleVerified} disabled={busy}>
                        {trust.verified ? 'Remove verification' : 'Mark as verified'}
                      </button>
                    </div>
                  </div>
                )}

                {data.selfConflict && (
                  <p role="alert" className="mt-3 flex items-start gap-2 text-caption text-fg-muted">
                    <TriangleAlert size={14} strokeWidth={1.5} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
                    The security keys on your own account don&apos;t match this device, so codes can&apos;t be shown.
                  </p>
                )}
              </Section>

              <Section title="Details">
                <div className="settings-group">
                  {connectionRow && <Row icon={CalendarDays} title={connectionRow.title} desc={connectionRow.desc} />}
                  <Row
                    icon={Timer}
                    title="Disappearing messages"
                    desc={`${MESSAGE_LIFETIME_MINUTES} minutes after they're seen`}
                  />
                  <Row
                    icon={Bookmark}
                    title="Saved messages"
                    desc={savedCount === 1 ? '1 message in this chat' : `${savedCount || 0} messages in this chat`}
                  />
                  <Row
                    icon={Laptop}
                    title="Devices"
                    desc={`${name}: ${data.devices.theirs} \u00b7 You: ${data.devices.yours}`}
                  />
                  {trust?.firstSeenAt && (
                    <Row icon={Lock} title="Encryption started" desc={formatDate(trust.firstSeenAt)} />
                  )}
                </div>
              </Section>

              <p className="mt-6 px-2 text-caption text-fg-subtle">
                The first time you chat with someone, Eclipse trusts the keys it receives. Comparing the security code is
                what proves nobody tampered with them.
              </p>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};

export default ContactInfoPanel;
