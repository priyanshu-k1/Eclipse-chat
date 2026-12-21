import { ArrowUpRight, Briefcase, Camera, Code, Phone } from "lucide-react";
import DeveloperCover from "./DeveloperCover";
import logo from "../../assets/favicon.png";

const PROFILE_PHOTO = "https://res.cloudinary.com/dpmflnpcd/image/upload/v1790437252/avanthione/pending_registrations/wrbmgledxxvv1wf9xctx.jpg";
const NAME = "Priyanshu Kumar";
const QUOTE = "Building today what I once thought impossible.";
const PORTFOLIO_URL = "https://priyanshu-portfolio-v2.vercel.app/";

const LINKS = [
  {
    id: "linkedin",
    label: "LinkedIn",
    handle: "priyanshu-kumar",
    href: "https://www.linkedin.com/in/priyanshu-kumar-97898424a/",
    Icon: Briefcase,
    external: true,
  },
  {
    id: "instagram",
    label: "Instagram",
    handle: "@why.not.priyanshuuuu",
    href: "https://www.instagram.com/why.not.priyanshuuuu/",
    Icon: Camera,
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
  {
    id: "phone",
    label: "Phone",
    handle: "+91 93027 71737",
    href: "tel:+919302771737",
    Icon: Phone,
    external: false,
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
  if (!isOpen) return null;

  return (
    <div className="mx-auto w-full max-w-160 pb-8">
      <div className="h-32 w-full overflow-hidden sm:h-40">
        <DeveloperCover className="h-full w-full" />
      </div>

      <div className="px-6">
        <div className="flex items-end justify-between gap-4">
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
              <span aria-hidden="true" >{getInitials(NAME)}</span>
            )}
          </div>
          
          {/* <div
            className=" mt-3 inline-flex items-center gap-2 rounded-3xl border p-2  hover:border-accent"
            >
            

          </div> */}

          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className=" mt-3 inline-flex items-center gap-2 rounded-3xl border p-2  hover:border-accent"
          >
            <img src={logo} alt="" className="h-5 w-5 object-contain" />
            <span>Portfolio</span>
          </a>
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
                  <Icon size={20} strokeWidth={1.5} className="text-fg-muted" aria-hidden="true" />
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