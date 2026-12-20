import { ChevronLeft } from "lucide-react";

const updated = "2026-12-20";

const intro = [
  "Eclipse Chat (“Eclipse”, “we”, “our”) is a private messaging service. This policy explains what we collect, what we cannot see, and how long we keep anything.",
  "By using the service you agree to this policy. If you do not agree, please do not use Eclipse Chat.",
];

const sections = [
  {
    title: "Our commitments",
    items: [
      ["No ads and no tracking.", "We do not sell your data, show targeted ads or use third-party analytics."],
      ["End-to-end encrypted.", "Messages are encrypted on your device and can only be decrypted on the devices of the people in the conversation. Eclipse cannot read them."],
      ["Ephemeral by default.", "Messages disappear 5 minutes after they are seen, unless the people in the conversation choose to save them."],
      ["Consent-driven.", "Saving a message or connecting with someone needs approval from both sides."],
    ],
  },
  {
    title: "What we collect",
    lead: "We collect only what is needed to run the service.",
    items: [
      ["Account information.", "Your username, display name, optional avatar, and a hashed password. We never store your password in readable form."],
      ["Device public keys.", "Each device you use creates its own keys. We store the public keys, one-time public keys and signatures that let other people start an encrypted session with your devices."],
      ["Encrypted key backup.", "If you create one, we store a copy of your account root key that is encrypted with your recovery code. We do not have the recovery code and cannot open the backup."],
      ["Encrypted messages and files.", "We relay ciphertext between devices. We cannot read the content, and file keys travel inside encrypted messages."],
      ["Delivery information.", "Which account and device a message is addressed to, when it was sent, and whether it was delivered. This is needed to route messages."],
      ["Connection data.", "Contact requests, accepted connections and consent choices."],
      ["Device details.", "A device name you choose, its platform and when it was last active, so you can review and remove your devices."],
    ],
    note: "We do not collect phone numbers, contact lists, location, or the content of your conversations.",
  },
  {
    title: "What we cannot see",
    items: [
      ["Message content.", "Text, attachments and the keys that protect them are not available to us."],
      ["Your chat history.", "History is stored on your devices, not on our servers."],
      ["Your recovery code.", "It is generated on your device and never sent to us."],
    ],
  },
  {
    title: "How we use information",
    items: [
      ["Run the service.", "Deliver messages, link devices and keep your account working."],
      ["Keep it safe.", "Prevent abuse and fraud, and enforce our Terms of Service."],
      ["Notify you.", "Tell you about connection requests, new messages and changes to your devices."],
    ],
  },
  {
    title: "Sharing",
    lead: "We do not sell, rent or trade your information. We share data only:",
    items: [
      ["With your consent.", "When you explicitly choose to save or share something."],
      ["With service providers.", "Providers that host our infrastructure and storage, bound by confidentiality obligations. They only handle ciphertext and the data listed above."],
      ["When the law requires it.", "In response to a valid legal request. Because of how Eclipse is built, we can only provide the data listed in “What we collect”, not message content."],
    ],
  },
  {
    title: "Retention and deletion",
    items: [
      ["Messages.", "Encrypted messages are removed from our servers once they have been delivered or have expired. On your devices, a message is deleted 5 minutes after it is seen unless it is saved."],
      ["Saved messages.", "Kept on the devices of the people who saved them until they delete them."],
      ["Keys and backups.", "Device keys are removed when you remove a device. Your key backup is removed when you delete it or your account."],
      ["Account data.", "Kept while your account is active. When you delete your account, your profile, connections, device keys and backups are permanently erased."],
    ],
  },
  {
    title: "Your choices and rights",
    lead: "Depending on where you live, you may have the right to:",
    items: [
      ["Access", "and download the personal data we hold about you."],
      ["Correct or delete", "your personal data."],
      ["Restrict or object", "to certain processing."],
      ["Withdraw consent", "at any time."],
    ],
    note: "You can review and remove your devices, and change privacy settings, in Settings at any time.",
  },
  {
    title: "Security",
    items: [
      ["Encryption.", "Messages are protected with end-to-end encryption. Every device has its own keys, and new devices are linked by comparing a safety code."],
      ["Passwords.", "Passwords are hashed before they are stored."],
      ["Limits.", "No system is completely secure. If you lose all your devices and your recovery code, we cannot restore your chat history or your key backup."],
    ],
  },
  {
    title: "Children",
    paragraph:
      "Eclipse is not directed to anyone under 16. If we learn that we hold personal data from a child under 16, we will delete it.",
  },
  {
    title: "International users",
    paragraph:
      "Your data may be processed and stored in countries other than your own. We use safeguards intended to protect it wherever it is handled.",
  },
  {
    title: "Changes to this policy",
    paragraph:
      "We may update this policy to reflect changes to the service or the law. The latest version is always available in the app, and we will tell you about material changes.",
  },
];

function Section({ index, section }) {
  return (
    <section aria-labelledby={`privacy-${index}`}>
      <h2 id={`privacy-${index}`} className="text-title-3 text-fg">
        <span className="font-mono text-mono text-fg-subtle me-3 tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>
        {section.title}
      </h2>
      {section.lead && (
        <p className="mt-3 text-body text-fg-muted">{section.lead}</p>
      )}
      {section.paragraph && (
        <p className="mt-3 text-body text-fg-muted">{section.paragraph}</p>
      )}
      {section.items && (
        <ul className="mt-3 space-y-2 ps-5 list-disc text-body text-fg-muted marker:text-fg-subtle">
          {section.items.map(([label, text]) => (
            <li key={label}>
              <strong className="font-medium text-fg">{label}</strong> {text}
            </li>
          ))}
        </ul>
      )}
      {section.note && (
        <p className="mt-3 text-body text-fg-muted">{section.note}</p>
      )}
    </section>
  );
}

const PrivacyPolicy = () => {
  return (
    <div className="h-dvh overflow-y-auto bg-bg text-fg select-text">
      <header className="sticky top-0 z-10 bg-bg border-b border-line pt-safe">
        <div className="mx-auto flex h-14 w-full max-w-[40rem] items-center gap-2 px-4 md:px-6">
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            aria-label="Go back"
            onClick={() => window.history.back()}
          >
            <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <span className="text-title-3 text-fg">Privacy Policy</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[40rem] px-4 py-8 pb-safe md:px-6 md:py-12">
        <h1 className="text-title-1 text-fg">Privacy Policy</h1>
        <p className="mt-2 font-mono text-mono text-fg-subtle">
          Last updated <time dateTime={updated}>{updated}</time>
        </p>

        <div className="mt-6 space-y-3">
          {intro.map((text) => (
            <p key={text} className="text-body text-fg-muted">
              {text}
            </p>
          ))}
        </div>

        <div className="mt-8 flex flex-col gap-8">
          {sections.map((section, index) => (
            <Section key={section.title} index={index} section={section} />
          ))}
        </div>
      </main>
    </div>
  );
};

export default PrivacyPolicy;
