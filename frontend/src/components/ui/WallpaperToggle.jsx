import { useId } from 'react';
import { Check } from 'lucide-react';
import { WALLPAPERS } from '../../utils/registry.js';
import { selectWallpaper, useWallpaper } from '../../utils/wallpaperStore.js';
import { AnimatedIcon, StillIcon } from './WallpaperIcons';

const KINDS = {
  animated: { Icon: AnimatedIcon, title: 'Moving background', tone: 'text-accent' },
  still: { Icon: StillIcon, title: 'Still background', tone: 'text-fg-muted' },
};

const Tile = ({ label, Component, kind, checked }) => (
  <span
    className={`relative isolate block aspect-3/4 w-full overflow-hidden rounded-xl border border-line bg-bg transition-shadow duration-120 ${
      checked ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : 'group-hover:ring-1 group-hover:ring-line'
    }`}
  >
    {Component && (
      <span aria-hidden="true" className="absolute left-0 top-0 isolate block h-[400%] w-[400%] origin-top-left scale-25">
        <Component animated={false} />
      </span>
    )}
    {kind && (
      <span aria-hidden="true" className={`absolute left-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-bg/80 backdrop-blur-sm ${kind.tone}`}>
        <kind.Icon size={14} />
      </span>
    )}
    {checked && (
      <span aria-hidden="true" className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-accent text-bg">
        <Check size={14} strokeWidth={2} />
      </span>
    )}
    <span className="absolute inset-x-0 bottom-0 block truncate bg-bg/80 px-2 py-1.5 text-center text-label text-fg backdrop-blur-sm">
      {label}
      {kind && <span className="sr-only">, {kind.title}</span>}
    </span>
  </span>
);

const WallpaperToggle = ({ className = '' }) => {
  const selected = useWallpaper().id;
  const name = useId();
  return (
    <div className={`flex h-full min-h-0 flex-col gap-3 ${className}`}>
      <header className="flex shrink-0 flex-col gap-1.5 px-1.5">
        <p className="text-base font-medium leading-normal text-fg">
          Give your chats their own atmosphere.
        </p>
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
          {Object.entries(KINDS).map(([key, { Icon, title, tone }]) => (
            <li key={key} className="flex items-center gap-1.5">
              <Icon size={14} className={tone} />
              {title}
            </li>
          ))}
        </ul>
      </header>
      <div
        role="radiogroup"
        aria-label="Wallpaper"
        className="grid min-h-0 flex-1 auto-rows-max content-start grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-1.5 sm:grid-cols-3"
      >
        {WALLPAPERS.map(({ id, label, animated, Component }) => (
          <label
            key={id}
            className="group relative block min-w-0 cursor-pointer rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={selected === id}
              onChange={() => selectWallpaper(id)}
              className="sr-only"
            />
            <Tile
              label={label}
              Component={Component}
              kind={Component ? KINDS[animated ? 'animated' : 'still'] : null}
              checked={selected === id}
            />
          </label>
        ))}
      </div>
    </div>
  );
};

export default WallpaperToggle;