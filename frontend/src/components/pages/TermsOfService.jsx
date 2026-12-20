import LegalDocument from "../ui/LegalDocument";

const intro = [
  "Eclipse Chat (“Eclipse”, “we”, “our”) is a private messaging service. This policy explains what we collect, what we cannot see, and how long we keep anything.",
  "By using the service you agree to this policy. If you do not agree, please do not use Eclipse Chat.",
];

const highlights = [
  ["No ads, no tracking", "We do not sell your data or use third-party analytics or advertising."],
  ["End-to-end encrypted", "Messages are encrypted on your device. Only the people in the conversation can read them, not Eclipse."],
  ["Ephemeral by default", "Messages disappear 5 minutes after they are seen, unless they are saved."],
  ["Consent-driven", "Saving a message or connecting with someone needs approval from both sides."],
];

const sections = [
  {
    title: "What we collect",
    lead: "We collect only what is needed to run the service.",
    items: [
      ["Account information", "Your username, display name, optional avatar, and a hashed password. We never store your password in readable form."],
      ["Device public keys", "Each device creates its own keys. We store the public keys, one-time public keys and signatures that let others start an encrypted session with your devices."],
      ["Encrypted key backup", "If you create one, we store a copy of your account root key encrypted with your recovery code. We do not have the code and cannot open the backup."],
      ["Encrypted content", "We relay ciphertext between devices. We cannot read messages or files, and file keys travel inside encrypted messages."],
      ["Delivery information", "Which account and device a message is addressed to, when it was sent and whether it was delivered. This is needed to route messages."],
      ["Connection data", "Contact requests, accepted connections and consent choices."],
      ["Device details", "A device name you choose, its platform and when it was last active, so you can review and remove your devices."],
    ],
    note: "We do not collect phone numbers, contact lists, location or the content of your conversations.",
  },
  {
    title: "What we cannot see",
    items: [
      ["Message content", "Text, attachments and the keys that protect them are not available to us."],
      ["Chat history", "History is stored on your devices, not on our servers."],
      ["Recovery code", "It is generated on your device and never sent to us."],
    ],
  },
  {
    title: "How we use information",
    items: [
      ["Run the service", "Deliver messages, link devices and keep your account working."],
      ["Keep it safe", "Prevent abuse and fraud, and enforce our Terms of Service."],
      ["Notify you", "Tell you about connection requests, new messages and changes to your devices."],
    ],
  },
  {
    title: "Sharing",
    lead: "We do not sell, rent or trade your information. We share data only in these cases.",
    items: [
      ["With your consent", "When you explicitly choose to save or share something."],
      ["Service providers", "Providers that host our infrastructure and storage, bound by confidentiality obligations. They handle only ciphertext and the data listed above."],
      ["Legal requests", "In response to a valid legal request. We can only provide the data listed under “What we collect”, never message content."],
    ],
  },
  {
    title: "Retention and deletion",
    items: [
      ["Messages", "Encrypted messages are removed from our servers once delivered or expired. On your devices, a message is deleted 5 minutes after it is seen unless it is saved."],
      ["Saved messages", "Kept on the devices of the people who saved them until they delete them."],
      ["Keys and backups", "Device keys are removed when you remove a device. Your key backup is removed when you delete it or your account."],
      ["Account data", "Kept while your account is active. When you delete your account, your profile, connections, device keys and backups are permanently erased."],
    ],
  },
  {
    title: "Your rights",
    lead: "Depending on where you live, you may have the following rights. You can also manage your devices and privacy settings in Settings at any time.",
    items: [
      ["Access", "Request and download the personal data we hold about you."],
      ["Correction", "Ask us to correct inaccurate personal data."],
      ["Deletion", "Ask us to delete your personal data."],
      ["Restriction", "Restrict or object to certain processing."],
      ["Withdrawal", "Withdraw your consent at any time."],
    ],
  },
  {
    title: "Security",
    items: [
      ["Encryption", "Messages use end-to-end encryption. Every device has its own keys, and new devices are linked by comparing a safety code."],
      ["Passwords", "Passwords are hashed before they are stored."],
      ["Limits", "No system is completely secure. If you lose all your devices and your recovery code, we cannot restore your chat history or key backup."],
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

const PrivacyPolicy = () => (
  <LegalDocument
    id="privacy"
    title="Privacy Policy"
    updated="2026-12-20"
    intro={intro}
    highlights={highlights}
    sections={sections}
  />
);

export default PrivacyPolicy;