import { memo, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Play, Pause, Volume2, VolumeX, Maximize, Minimize, CircleAlert } from "lucide-react";
import ProtectedContent from "./ProtectedContent";
import { claimPlayback, releasePlayback } from "../../utils/activeMedia";

const SPEEDS = [1, 1.5, 2];
const SEEK_STEP = 5;
const HIDE_DELAY = 2500;
const MIN_RATIO = 3 / 4;
const MAX_RATIO = 16 / 9;
const EASE = [0.2, 0, 0, 1];
const CONTROL_CLASS =
  "btn btn-ghost btn-circle btn-xs border-0 text-white shadow-none hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white";

const formatClock = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

const stopPropagation = (e) => e.stopPropagation();

const VideoComponent = ({ src, fileName = "Video" }) => {
  const videoRef = useRef(null);
  const stageRef = useRef(null);
  const trackRef = useRef(null);
  const draggingRef = useRef(false);
  const hideTimerRef = useRef(null);
  const pointerTypeRef = useRef("mouse");
  const reduceMotion = useReducedMotion();

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [ratio, setRatio] = useState(MAX_RATIO);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [hasKeyboardFocus, setHasKeyboardFocus] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasError, setHasError] = useState(false);

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const showControls = !isPlaying || isActive || hasKeyboardFocus;
  const canFullscreen = typeof document !== "undefined" && document.fullscreenEnabled;
  const source = src && !src.includes("#") ? `${src}#t=0.001` : src;

  const reveal = () => {
    setIsActive(true);
    clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!draggingRef.current) setIsActive(false);
    }, HIDE_DELAY);
  };

  useEffect(() => {
    if (!isPlaying) return;
    let frame;
    const tick = () => {
      const video = videoRef.current;
      if (video && !draggingRef.current) setCurrentTime(video.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = SPEEDS[speedIndex];
  }, [speedIndex]);

  useEffect(() => {
    const video = videoRef.current;
    const pause = () => video?.pause();
    const pauseWhenHidden = () => {
      if (document.visibilityState === "hidden") pause();
    };
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === stageRef.current);

    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", pauseWhenHidden);
    document.addEventListener("fullscreenchange", syncFullscreen);

    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      document.removeEventListener("fullscreenchange", syncFullscreen);
      clearTimeout(hideTimerRef.current);
      if (!video) return;
      video.pause();
      releasePlayback(video);
    };
  }, []);

  const syncDuration = () => {
    const video = videoRef.current;
    if (!video) return;
    if (Number.isFinite(video.duration)) {
      setDuration(video.duration);
      return;
    }
    const fix = () => {
      video.removeEventListener("timeupdate", fix);
      video.currentTime = 0;
      if (Number.isFinite(video.duration)) setDuration(video.duration);
    };
    video.addEventListener("timeupdate", fix);
    video.currentTime = 1e101;
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (video?.videoWidth && video.videoHeight) {
      setRatio(Math.min(MAX_RATIO, Math.max(MIN_RATIO, video.videoWidth / video.videoHeight)));
    }
    setIsReady(true);
    syncDuration();
  };

  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    try {
      setHasError(false);
      await video.play();
    } catch (err) {
      if (err?.name !== "AbortError") setHasError(true);
    }
  };

  const handleSurfaceClick = (e) => {
    e.stopPropagation();
    if (pointerTypeRef.current === "touch" && isPlaying && !isActive) {
      reveal();
      return;
    }
    reveal();
    togglePlay();
  };

  const handlePlay = () => {
    claimPlayback(videoRef.current);
    setIsPlaying(true);
    setHasStarted(true);
    reveal();
  };

  const handlePause = () => {
    setIsPlaying(false);
    setIsBuffering(false);
  };

  const handleEnded = () => {
    const video = videoRef.current;
    setIsPlaying(false);
    setHasStarted(false);
    setCurrentTime(0);
    if (!video) return;
    video.currentTime = 0;
    releasePlayback(video);
  };

  const seekTo = (seconds) => {
    const video = videoRef.current;
    if (!video || !duration) return;
    const next = Math.min(duration, Math.max(0, seconds));
    video.currentTime = next;
    setCurrentTime(next);
    setHasStarted(true);
  };

  const seekFromPointer = (e) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    seekTo(fraction * duration);
  };

  const handleSeekStart = (e) => {
    e.stopPropagation();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromPointer(e);
    reveal();
  };

  const handleSeekMove = (e) => {
    if (!draggingRef.current) return;
    seekFromPointer(e);
    reveal();
  };

  const handleSeekEnd = () => {
    draggingRef.current = false;
    reveal();
  };

  const handleSeekKey = (e) => {
    if (e.key === "ArrowRight") seekTo(currentTime + SEEK_STEP);
    else if (e.key === "ArrowLeft") seekTo(currentTime - SEEK_STEP);
    else if (e.key === "Home") seekTo(0);
    else if (e.key === "End") seekTo(duration);
    else return;
    e.preventDefault();
    reveal();
  };

  const cycleSpeed = (e) => {
    e.stopPropagation();
    setSpeedIndex((i) => (i + 1) % SPEEDS.length);
    reveal();
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
    reveal();
  };

  const toggleFullscreen = async (e) => {
    e.stopPropagation();
    try {
      if (document.fullscreenElement === stageRef.current) await document.exitFullscreen();
      else await stageRef.current?.requestFullscreen();
    } catch (err) {
      console.warn("Fullscreen failed:", err);
    }
    reveal();
  };

  return (
    <ProtectedContent className="w-72 max-w-full" notifyOnContextMenu={false}>
      <div
        ref={stageRef}
        className={`relative overflow-hidden bg-black text-white ${
          isFullscreen ? "h-full w-full" : "w-full rounded-md"
        }`}
        style={isFullscreen ? undefined : { aspectRatio: ratio }}
        onPointerDown={(e) => {
          pointerTypeRef.current = e.pointerType;
        }}
        onPointerMove={reveal}
        onPointerLeave={() => {
          if (!draggingRef.current) setIsActive(false);
        }}
        onFocus={(e) => setHasKeyboardFocus(e.target.matches(":focus-visible"))}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setHasKeyboardFocus(false);
        }}
        onClick={stopPropagation}
      >
        <video
          ref={videoRef}
          src={source}
          preload="metadata"
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload noremoteplayback noplaybackrate"
          className="size-full object-contain"
          aria-label={fileName}
          onClick={handleSurfaceClick}
          onLoadedMetadata={handleLoadedMetadata}
          onDurationChange={() => {
            const video = videoRef.current;
            if (video && Number.isFinite(video.duration)) setDuration(video.duration);
          }}
          onPlay={handlePlay}
          onPause={handlePause}
          onEnded={handleEnded}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onCanPlay={() => setIsBuffering(false)}
          onError={() => {
            setIsPlaying(false);
            setIsBuffering(false);
            setHasError(true);
          }}
        />

        {!isReady && !hasError && (
          <div className="skeleton pointer-events-none absolute inset-0 rounded-none opacity-20" aria-hidden="true" />
        )}

        {isBuffering && !hasError && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="loading loading-spinner loading-md" role="status" aria-label="Loading video" />
          </div>
        )}

        <AnimatePresence initial={false}>
          {!isPlaying && !hasError && (
            <motion.div
              key="center-play"
              className="pointer-events-none absolute inset-0 grid place-items-center"
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: reduceMotion ? 1 : 1.2 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                aria-label={`Play ${fileName}`}
                className="btn btn-circle pointer-events-auto size-12 border-0 bg-black/55 text-white backdrop-blur-sm hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-white"
              >
                <Play size={22} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {!hasError && (
          <motion.div
            className={`absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-2 pb-1.5 pt-6 ${
              showControls ? "" : "pointer-events-none"
            }`}
            initial={false}
            animate={{ opacity: showControls ? 1 : 0, y: showControls || reduceMotion ? 0 : 8 }}
            transition={{ duration: 0.18, ease: EASE }}
            onPointerDown={stopPropagation}
          >
            <div
              ref={trackRef}
              role="slider"
              tabIndex={0}
              aria-label={`Seek ${fileName}`}
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              aria-valuetext={`${formatClock(currentTime)} of ${formatClock(duration)}`}
              onPointerDown={handleSeekStart}
              onPointerMove={handleSeekMove}
              onPointerUp={handleSeekEnd}
              onPointerCancel={handleSeekEnd}
              onKeyDown={handleSeekKey}
              className="relative flex h-4 cursor-pointer touch-pan-y items-center rounded-sm focus-visible:outline-2 focus-visible:outline-white"
            >
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/30">
                <div className="h-full bg-accent" style={{ width: `${progress * 100}%` }} />
              </div>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
                style={{ left: `${progress * 100}%` }}
              />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                className={CONTROL_CLASS}
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                  reveal();
                }}
                aria-label={`${isPlaying ? "Pause" : "Play"} ${fileName}`}
              >
                {isPlaying ? (
                  <Pause size={14} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={14} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                )}
              </button>

              <span className="min-w-0 flex-1 truncate text-caption tabular-nums">
                {hasStarted ? `${formatClock(currentTime)} / ${formatClock(duration)}` : formatClock(duration)}
              </span>

              {hasStarted && (
                <button
                  type="button"
                  onClick={cycleSpeed}
                  aria-label={`Playback speed ${SPEEDS[speedIndex]}x. Change speed`}
                  className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-caption tabular-nums hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
                >
                  {SPEEDS[speedIndex]}x
                </button>
              )}

              <button
                type="button"
                className={CONTROL_CLASS}
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? (
                  <VolumeX size={16} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>

              {canFullscreen && (
                <button
                  type="button"
                  className={CONTROL_CLASS}
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
                >
                  {isFullscreen ? (
                    <Minimize size={16} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Maximize size={16} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </motion.div>
        )}

        {hasError && (
          <div className="absolute inset-0 grid place-items-center p-3">
            <p role="alert" className="flex items-center gap-2 text-caption">
              <CircleAlert size={16} strokeWidth={1.5} aria-hidden="true" />
              Can&apos;t play this video.
            </p>
          </div>
        )}
      </div>

      <p className="mt-1 truncate text-caption opacity-70 text-center" title={fileName}>
        {fileName}
      </p>
    </ProtectedContent>
  );
};

export default memo(VideoComponent);