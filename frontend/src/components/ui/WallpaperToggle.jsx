import { useId } from 'react';
import { Check } from 'lucide-react';
import { WALLPAPERS } from '../../wallpapers/registry.js';
import { selectWallpaper, useWallpaper } from '../../wallpapers/wallpaperStore.js';

const Preview = ({ Component }) => (
  <span aria-hidden="true" className="relative block h-28 w-full overflow-hidden rounded-md border border-line bg-bg">
    {Component && (
      <span className="absolute left-0 top-0 isolate block h-[400%] w-[400%] origin-top-left scale-25">
        <Component animated={false} />
      </span>
    )}
  </span>
);

const WallpaperToggle = ({ className = '' }) => {
  const selected = useWallpaper().id;
  const name = useId();

  return (
    <div className={className}>
      <div role="radiogroup" aria-label="Wallpaper" className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-bg p-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3">
        {WALLPAPERS.map(({ id, label, Component }) => (
          <label
            key={id}
            className={`flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-md p-1 text-label transition-colors duration-120 has-focus-visible:outline-2 has-focus-visible:outline-focus ${
              selected === id ? 'bg-selected text-fg' : 'text-fg-muted hover:text-fg'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={selected === id}
              onChange={() => selectWallpaper(id)}
              className="sr-only"
            />
            <Preview Component={Component} />
            <span className="flex min-w-0 items-center justify-center gap-1">
              {selected === id && (
                <Check size={14} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-accent" />
              )}
              <span className="truncate">{label}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
};

export default WallpaperToggle;