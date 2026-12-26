/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon, ImageOff } from 'lucide-react';
import ProtectedContent from './ProtectedContent';

const LazyImageLoader = ({
  src,
  alt = '',
  className = '',
  imgClassName = 'max-h-90 w-full object-cover',
  onClick,
  style,
  eager = false,
}) => {
  const [visible, setVisible] = useState(eager);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: '', value: 'loading' });
  const wrapperRef = useRef(null);

  const key = `${src}|${attempt}`;
  const status = result.key === key ? result.value : 'loading';

  useEffect(() => {
    if (visible) return;
    const el = wrapperRef.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  if (status === 'error') {
    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center gap-2 rounded-lg bg-hover p-4 text-center text-caption text-fg-muted ${className}`}
        style={{ minHeight: 120 }}
      >
        <ImageOff size={20} strokeWidth={1.5} aria-hidden="true" />
        <span>Couldn't load this image.</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden rounded-lg ${className}`}
      style={{ minHeight: status === 'loaded' ? undefined : 120 }}
    >
      {status !== 'loaded' && (
        <div className="skeleton absolute inset-0 grid place-items-center text-fg-subtle" aria-hidden="true">
          <ImageIcon size={20} strokeWidth={1.5} />
        </div>
      )}
      {visible && (
        <ProtectedContent
          notifyOnContextMenu={false}
          children={
            <img
              key={attempt}
              src={src}
              alt={alt}
              decoding="async"
              onLoad={() => setResult({ key, value: 'loaded' })}
              onError={() => setResult({ key, value: 'error' })}
              onClick={onClick}
              style={style}
              className={`block transition-opacity duration-(--dur-base) ${imgClassName} ${
                status === 'loaded' ? 'opacity-100' : 'opacity-0'
              }`}
            />
          }
        />
        
      )}
    </div>
  );
};

export default React.memo(LazyImageLoader);