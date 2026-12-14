import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, CircleAlert } from "lucide-react";

const SPEEDS = [1, 1.5, 2];
const BAR_COUNT = 32;
const SEEK_STEP = 5;
let activeAudio = null;

const formatClock = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};
const hashString = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const seededRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const buildBars = (key) => {
  const rand = seededRandom(hashString(key));
  const raw = Array.from({ length: BAR_COUNT }, () => rand());
  return raw.map((v, i) => 0.22 + (v * 0.6 + (raw[i - 1] ?? v) * 0.4) * 0.78);
};

const MusicComponent = ({ src, fileName = "Audio", seed }) => {
  const audioRef = useRef(null);
  const trackRef = useRef(null);
  const draggingRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [hasError, setHasError] = useState(false);

  const bars = useMemo(() => buildBars(String(seed ?? src ?? fileName)), [seed, src, fileName]);

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const hasStarted = isPlaying || currentTime > 0;
  useEffect(() => {
    if (!isPlaying) return;
    let frame;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && !draggingRef.current) setCurrentTime(audio.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = SPEEDS[speedIndex];
  }, [speedIndex]);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (!audio) return;
      audio.pause();
      if (activeAudio === audio) activeAudio = null;
    };
  }, []);

  const syncDuration = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration)) {
      setDuration(audio.duration);
      return;
    }
    const fix = () => {
      audio.removeEventListener("timeupdate", fix);
      audio.currentTime = 0;
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    audio.addEventListener("timeupdate", fix);
    audio.currentTime = 1e101;
  };

  const togglePlay = async (e) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    try {
      setHasError(false);
      await audio.play();
    } catch (err) {
      if (err?.name !== "AbortError") setHasError(true);
    }
  };

  const handlePlay = () => {
    const audio = audioRef.current;
    if (activeAudio && activeAudio !== audio) activeAudio.pause();
    activeAudio = audio;
    setIsPlaying(true);
  };

  const handleEnded = () => {
    const audio = audioRef.current;
    setIsPlaying(false);
    setCurrentTime(0);
    if (audio) audio.currentTime = 0;
    if (activeAudio === audio) activeAudio = null;
  };

  const cycleSpeed = (e) => {
    e.stopPropagation();
    setSpeedIndex((i) => (i + 1) % SPEEDS.length);
  };

  const seekTo = (seconds) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const next = Math.min(duration, Math.max(0, seconds));
    audio.currentTime = next;
    setCurrentTime(next);
  };

  const seekFromPointer = (e) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    seekTo(fraction * duration);
  };

  const handlePointerDown = (e) => {
    e.stopPropagation();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromPointer(e);
  };

  const handlePointerMove = (e) => {
    if (draggingRef.current) seekFromPointer(e);
  };

  const endDrag = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowRight") seekTo(currentTime + SEEK_STEP);
    else if (e.key === "ArrowLeft") seekTo(currentTime - SEEK_STEP);
    else if (e.key === "Home") seekTo(0);
    else if (e.key === "End") seekTo(duration);
    else return;
    e.preventDefault();
  };

  return (
    <div className="w-64 max-w-full">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={syncDuration}
        onDurationChange={() => {
          const audio = audioRef.current;
          if (audio && Number.isFinite(audio.duration)) setDuration(audio.duration);
        }}
        onPlay={handlePlay}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
        onError={() => {
          setIsPlaying(false);
          setHasError(true);
        }}
      />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          disabled={hasError}
          aria-label={`${isPlaying ? "Pause" : "Play"} ${fileName}`}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-current/15 transition-colors duration-120 hover:bg-current/25 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
        >
          {isPlaying ? (
            <Pause size={20} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={20} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-caption opacity-70" title={fileName}>
            {fileName}
          </p>

          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label={`Seek ${fileName}`}
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatClock(currentTime)} of ${formatClock(duration)}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-7 cursor-pointer touch-pan-y items-center gap-0.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {bars.map((height, i) => (
              <span
                key={i}
                aria-hidden="true"
                role="presentation"
                className={`w-full min-w-0.5 flex-1 rounded-full bg-current ${
                  (i + 0.5) / BAR_COUNT <= progress ? "opacity-100" : "opacity-35"
                }`}
                style={{ height: `${Math.round(height * 100)}%` }}
              />
            ))}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
              style={{ left: `${progress * 100}%` }}
            />
          </div>

          <p className="text-caption tabular-nums opacity-70">
            {formatClock(hasStarted ? currentTime : duration)}
          </p>
        </div>

        {hasStarted && (
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={`Playback speed ${SPEEDS[speedIndex]}x. Change speed`}
            className="shrink-0 rounded-full bg-current/15 px-2 py-0.5 text-caption tabular-nums hover:bg-current/25 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {SPEEDS[speedIndex]}x
          </button>
        )}
      </div>

      {hasError && (
        <p role="alert" className="mt-1 flex items-center gap-2 text-caption text-danger">
          <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
          Can&apos;t play this audio.
        </p>
      )}
    </div>
  );
};

export default memo(MusicComponent);