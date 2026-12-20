import { useEffect, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";

const BrandMark = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <defs>
      <mask id="legal-mark-mask">
        <rect width="24" height="24" fill="white" />
        <circle cx="15.5" cy="9" r="8" fill="black" />
      </mask>
    </defs>
    <circle cx="11.5" cy="12.5" r="9" fill="currentColor" mask="url(#legal-mark-mask)" />
  </svg>
);

const LegalDocument = ({ id, title, updated, intro, highlights, sections }) => {
  const scrollRef = useRef(null);
  const [active, setActive] = useState(`${id}-0`);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { root, rootMargin: "-10% 0px -75% 0px" }
    );
    sections.forEach((_, index) => {
      const element = document.getElementById(`${id}-${index}`);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [id, sections]);

  return (
    <div ref={scrollRef} className="h-dvh overflow-y-auto bg-bg text-fg select-text">
      <header className="sticky top-0 z-10 border-b border-line bg-bg pt-safe">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-3 px-4 md:px-6">
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            aria-label="Go back"
            onClick={() => window.history.back()}
          >
            <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <span className="text-accent">
            <BrandMark />
          </span>
          <span className="text-title-3 text-fg">{title}</span>
          <span className="ms-auto hidden font-mono text-mono text-fg-subtle sm:inline">
            Updated <time dateTime={updated}>{updated}</time>
          </span>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl gap-x-12 px-4 pb-safe md:px-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <nav
            aria-label="Contents"
            className="sticky top-[5.5rem] max-h-[calc(100dvh-7rem)] overflow-y-auto py-10"
          >
            <p className="mb-2 px-2.5 text-micro font-medium text-fg-subtle">On this page</p>
            <ul className="flex flex-col gap-0.5">
              {sections.map((section, index) => {
                const target = `${id}-${index}`;
                const current = active === target;
                return (
                  <li key={target}>
                    <a
                      href={`#${target}`}
                      aria-current={current ? "true" : undefined}
                      onClick={() => setActive(target)}
                      className={`flex items-baseline gap-2.5 rounded-[var(--radius-item)] px-2.5 py-1.5 text-caption transition-colors duration-[var(--dur-fast)] ${
                        current
                          ? "bg-selected text-fg"
                          : "text-fg-muted hover:bg-hover hover:text-fg"
                      }`}
                    >
                      <span className="font-mono text-mono tabular-nums text-fg-muted">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0">{section.title}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <main className="min-w-0 max-w-[42rem] py-10 md:py-12">
          <h1 className="text-title-1 text-fg">{title}</h1>
          <p className="mt-1 font-mono text-mono text-fg-subtle sm:hidden">
            Updated <time dateTime={updated}>{updated}</time>
          </p>

          <div className="mt-5 max-w-[36rem] space-y-3">
            {intro.map((text) => (
              <p key={text} className="text-body text-fg-muted">
                {text}
              </p>
            ))}
          </div>

          <div className="settings-group mt-8">
            {highlights.map(([label, text]) => (
              <div key={label} className="settings-row items-start">
                <div className="min-w-0">
                  <p className="settings-row-title">{label}</p>
                  <p className="settings-row-desc">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-10">
            {sections.map((section, index) => {
              const target = `${id}-${index}`;
              return (
                <section
                  key={target}
                  id={target}
                  aria-labelledby={`${target}-title`}
                  className="scroll-mt-20 border-t border-line pt-8"
                >
                  <p className="font-mono text-mono tabular-nums text-fg-subtle">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h2 id={`${target}-title`} className="mt-1 text-title-2 text-fg">
                    {section.title}
                  </h2>
                  {section.lead && (
                    <p className="mt-3 max-w-[36rem] text-body text-fg-muted">{section.lead}</p>
                  )}
                  {section.paragraph && (
                    <p className="mt-3 max-w-[36rem] text-body text-fg-muted">
                      {section.paragraph}
                    </p>
                  )}
                  {section.items && (
                    <dl className="mt-4 divide-y divide-line border-y border-line">
                      {section.items.map(([label, text]) => (
                        <div
                          key={label}
                          className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6"
                        >
                          <dt className="text-label text-fg">{label}</dt>
                          <dd className="text-body text-fg-muted">{text}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {section.note && <p className="banner mt-4">{section.note}</p>}
                </section>
              );
            })}
          </div>

          <footer className="mt-12 flex items-center justify-between gap-4 border-t border-line pt-6 text-caption text-fg-subtle">
            <span>Eclipse Chat</span>
            <span className="font-mono text-mono">
              Updated <time dateTime={updated}>{updated}</time>
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default LegalDocument;
