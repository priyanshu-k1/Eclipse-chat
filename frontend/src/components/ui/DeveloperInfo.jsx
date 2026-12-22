import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Code, Copy } from "lucide-react";
import { FaGithub, FaLinkedin, FaInstagram } from "react-icons/fa6";
import DeveloperCover from "./DeveloperCover";
import logo from "../../assets/favicon.png";
import eclipseLogo from "../../assets/favicon.svg";

const PROFILE_PHOTO = "https://res.cloudinary.com/dpmflnpcd/image/upload/v1790437252/avanthione/pending_registrations/wrbmgledxxvv1wf9xctx.jpg";
const NAME = "Priyanshu Kumar";
const QUOTE = "Building today what I once thought impossible.";
const PORTFOLIO_URL = "https://priyanshu-portfolio-v2.vercel.app/";
const ECLIPSE_ID = "1R2UG0TT";
const COPIED_RESET_MS = 2000;
const ACTION_CLASS =
  "inline-flex h-10 items-center gap-2 rounded-full border border-fg-subtle/30 px-4 text-label text-fg transition-colors hover:border-accent hover:bg-fg-subtle/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg";

const LINKS = [
  {
    id: "github",
    label: "GitHub",
    handle: "priyanshu-k1",
    href: "https://github.com/priyanshu-k1",
    Icon: FaGithub,
    external: true,
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    handle: "priyanshu-kumar",
    href: "https://www.linkedin.com/in/priyanshu-kumar-97898424a/",
    Icon: FaLinkedin,
    external: true,
  },
  {
    id: "instagram",
    label: "Instagram",
    handle: "@why.not.priyanshuuuu",
    href: "https://www.instagram.com/why.not.priyanshuuuu/",
    Icon: FaInstagram,
    external: true,
  },
  {
    id: "leetcode",
    label: "LeetCode",
    handle: "priyanshu-k1",
    href: "https://leetcode.com/u/priyanshu-k1/",
    Icon: Code,
    external: true,
  },
];

const getInitials = (name) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .substring(0, 2);

const DeveloperInfo = ({ isOpen }) => {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef(null);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  if (!isOpen) return null;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(ECLIPSE_ID);
    } catch {
      return;
    }
    clearTimeout(resetTimer.current);
    setCopied(true);
    resetTimer.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
  };

  return (
    <div className="mx-auto w-full max-w-160 pb-8">
      <div className="h-32 w-full overflow-hidden sm:h-40">
        <DeveloperCover className="h-full w-full" />
      </div>

      <div className="px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4">
          <div className="avatar relative z-10 -mt-12 h-24 w-24 shrink-0 overflow-hidden border-4 border-elevated text-title-1">
            {PROFILE_PHOTO ? (
              <img
                src={PROFILE_PHOTO}
                alt={NAME}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                className="pointer-events-none h-full w-full select-none object-cover"
              />
            ) : (
              <span aria-hidden="true">{getInitials(NAME)}</span>
            )}
          </div>

          <div className="ml-auto flex flex-wrap justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={handleCopyId}
              title="Copy Eclipse ID"
              className={`${ACTION_CLASS} cursor-pointer`}
            >
              <img src={eclipseLogo} alt="" className="h-5 w-5 object-contain" />
              <span className="grid text-left" aria-live="polite">
                <span className={`col-start-1 row-start-1 ${copied ? "invisible" : ""}`}>{ECLIPSE_ID}</span>
                <span className={`col-start-1 row-start-1 ${copied ? "" : "invisible"}`}>Copied ID</span>
              </span>
              {copied ? (
                <Check size={16} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              ) : (
                <Copy size={16} strokeWidth={1.5} className="text-fg-subtle" aria-hidden="true" />
              )}
            </button>

            <a href={PORTFOLIO_URL} target="_blank" rel="noopener noreferrer" className={ACTION_CLASS}>
              <img src={logo} alt="" className="h-5 w-5 object-contain" />
              <span>Portfolio</span>
              <ArrowUpRight size={16} strokeWidth={1.5} className="text-fg-subtle" aria-hidden="true" />
            </a>
          </div>
        </div>

        <h3 className="mt-4 text-title-2 text-fg ">{NAME}</h3>
        <p className="mt-1 max-w-xl text-body text-fg-muted">{QUOTE}</p>

        <ul className="mt-6 divide-y divide-fg-subtle/20 overflow-hidden rounded-xl border border-fg-subtle/20">
          {LINKS.map(({ id, label, handle, href, Icon, external }) => (
            <li key={id}>
              <a
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className="flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-fg-subtle/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fg"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-fg-subtle/10">
                  <Icon size={20} className="text-fg-muted" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-label text-fg">{label}</span>
                  <span className="block truncate text-caption text-fg-muted">{handle}</span>
                </span>
                <span className="flex w-4 shrink-0 justify-center">
                  {external && (
                    <ArrowUpRight size={16} strokeWidth={1.5} className="text-fg-subtle" aria-hidden="true" />
                  )}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default DeveloperInfo;