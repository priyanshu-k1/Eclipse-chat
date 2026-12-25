import { useEffect, useRef } from 'react';
import { Bookmark, CheckCheck, ChevronLeft, Paperclip, Send, Smile } from 'lucide-react';

const SAMPLE = [
  { id: 1, mine: false, group: 'first', text: 'Did you see the sky tonight?' },
  { id: 2, mine: false, group: 'last', text: 'The moon is huge.', time: '21:04' },
  { id: 3, mine: true, group: 'single', text: 'Just stepped outside. It really is.', time: '21:05' },
  { id: 4, mine: false, group: 'single', text: 'Send me a photo if you get one.', time: '21:06' },
  { id: 5, mine: true, group: 'single', text: 'My camera will not do it justice, but I will try.', time: '21:07', saved: true },
];

const WallpaperPreview = ({ wallpaper, isCurrent, onApply, onCancel,onExit }) => {
  const { label, animated, Component } = wallpaper;
  const applyRef = useRef(null);

  useEffect(() => {
    applyRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onCancel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);

  return (
    <section aria-label={`${label} wallpaper preview`} className="anim-dialog flex h-full min-h-0 flex-col gap-3">
      <div aria-hidden="true" className="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-bg contain-[paint]">
        {Component && (
          <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <Component animated={animated} />
          </div>
        )}

        <div className="chat-header shrink-0">
          <ChevronLeft size={20} strokeWidth={1.5} className="shrink-0 text-fg-muted" />
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-selected text-label text-fg-muted">P</span>
          <span className="min-w-0">
            <span className="block truncate text-title-3">Priyanshu</span>
            <span className="block text-caption text-fg-muted">Sample chat</span>
          </span>
        </div>

        <div className="thread-scroll">
          <div className="thread-column flex flex-col">
            <p className="date-separator">Today</p>
            {SAMPLE.map(({ id, mine, group, text, time, saved }) => (
              <div key={id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'} ${group === 'last' ? 'mt-0.5' : 'mt-3'}`}>
                <div className={`bubble ${mine ? 'bubble-out' : 'bubble-in'} ${saved ? 'border-accent' : ''}`} data-group={group}>
                  <p className="text-message">{text}</p>
                </div>
                {time && (
                  <div className="msg-meta">
                    <span>{time}</span>
                    {mine && <CheckCheck size={16} strokeWidth={1.5} className="text-accent-text" />}
                    {saved && (
                      <span className="inline-flex items-center gap-1">
                        <Bookmark size={12} strokeWidth={1.5} />
                        Saved
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="composer-wrap shrink-0">
          <div className="composer items-center! text-fg-subtle">
            <Paperclip size={18} strokeWidth={1.5} className="mx-1.5 shrink-0" />
            <span className="text-message min-w-0 flex-1 truncate py-1.5">Message Nova</span>
            <Smile size={18} strokeWidth={1.5} className="mx-1.5 shrink-0" />
            <Send size={18} strokeWidth={1.5} className="mx-1.5 shrink-0" />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-label text-fg">{label}</p>
        <button type="button" className="border px-4 py-2 rounded-2xl hover:border-danger/80 transition-all duration-150 ease-in-out" onClick={onCancel}>
          Cancel
        </button>
        <button ref={applyRef} type="button" className="px-4 py-2 rounded-2xl hover:border-success/80 border" onClick={()=>{
          onApply();
          onExit();

        }} disabled={isCurrent}>
          {isCurrent ? 'In use' : 'Apply wallpaper'}
        </button>
      </div>
    </section>
  );
};

export default WallpaperPreview;
