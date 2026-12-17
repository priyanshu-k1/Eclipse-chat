import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';

import { EMOJI_CATEGORIES, searchEmojis } from '../../utils/emoji.js';

const EmojiTray = ({ onSelect, onClose }) => {
  const [categoryId, setCategoryId] = useState(EMOJI_CATEGORIES[0].id);
  const [query, setQuery] = useState('');
  const trayRef = useRef(null);
  const searchRef = useRef(null);
  const gridRef = useRef(null);

  const category = EMOJI_CATEGORIES.find((item) => item.id === categoryId);
  const results = useMemo(() => searchEmojis(query), [query]);
  const visible = query.trim()
    ? results
    : category.emojis.map(({ char, names }) => ({ char, name: names[0] }));

  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) searchRef.current?.focus();
  }, []);

  useEffect(() => {
    gridRef.current?.scrollTo({ top: 0 });
  }, [categoryId, query]);

  useEffect(() => {
    const handlePointerDown = (e) => {
      if (trayRef.current?.contains(e.target) || e.target.closest('[data-emoji-toggle]')) return;
      onClose(false);
    };
    const handleEscape = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleEscape, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape, true);
    };
  }, [onClose]);

  return (
    <div
      ref={trayRef}
      role="dialog"
      aria-label="Emoji"
      className="anim-menu absolute bottom-full right-0 z-30 mb-2 block w-88 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-elevated p-2 shadow-menu"
    >
      <label className="search-field">
        <Search size={16} strokeWidth={1.5} aria-hidden="true" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (visible[0] && query.trim()) onSelect(visible[0].char);
          }}
          placeholder="Search emoji"
          aria-label="Search emoji"
          className="text-base md:text-body"
        />
      </label>

      <div className="mt-2 flex w-full flex-nowrap" role="tablist">
        {EMOJI_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={!query.trim() && item.id === categoryId}
            aria-label={item.label}
            title={item.label}
            className="h-9 flex-1 cursor-pointer border-b-2 border-transparent px-0 text-lg leading-none text-fg-muted hover:text-fg aria-selected:border-accent aria-selected:text-fg"
            onClick={() => {
              setCategoryId(item.id);
              setQuery('');
            }}
          >
            {item.icon}
          </button>
        ))}
      </div>

      <div ref={gridRef} className="mt-1 block h-52 w-full flex-none overflow-y-auto">
        {visible.length ? (
          <div
            className="grid w-full"
            style={{ gridTemplateColumns: 'repeat(8, minmax(0, 1fr))' }}
          >
            {visible.map(({ char, name }) => (
              <button
                key={char}
                type="button"
                className="grid aspect-square cursor-pointer place-items-center rounded-md text-2xl leading-none hover:bg-selected focus-visible:bg-selected"
                onClick={() => onSelect(char)}
                aria-label={name.replace(/_/g, ' ')}
                title={`:${name}:`}
              >
                {char}
              </button>
            ))}
          </div>
        ) : (
          <p className="px-2 py-6 text-center text-body text-fg-muted">No results for “{query.trim()}”.</p>
        )}
      </div>
    </div>
  );
};

export default EmojiTray;