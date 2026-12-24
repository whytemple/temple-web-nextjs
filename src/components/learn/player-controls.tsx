"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { cn, formatClock } from "@/lib/format";
import { CONTROLS_IDLE_MS, SEEK_STEP_SEC, keyAction, nextSpeed, seekTarget, speedLabel } from "./player-rules";

// The player's own controls (docs/specs/course-content.md, section 7). They sit INSIDE the stage, so the watermark and the
// "Up next" card stay visible in full screen (the browser's own controls and full screen hid them). Play and pause, back
// and forward 10 s, seek, time, volume, speed, full screen of the whole stage, keys, 44px targets, labels for assistive
// tech, no download button. The controls fade after 3 s without activity while the video plays.

const button =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sun-400";

export function PlayerControls({
  videoRef,
  stageRef,
  title,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  title: string;
}) {
  const [paused, setPaused] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [rate, setRate] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [visible, setVisible] = useState(true);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wake = useCallback(() => {
    setVisible(true);
    if (idle.current) clearTimeout(idle.current);
    const video = videoRef.current;
    if (video && !video.paused && !video.ended) {
      idle.current = setTimeout(() => setVisible(false), CONTROLS_IDLE_MS);
    }
  }, [videoRef]);

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) void video.play().catch(() => {});
    else video.pause();
  }, [videoRef]);

  const jump = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = seekTarget(video.currentTime, delta, video.duration);
      setTime(video.currentTime);
    },
    [videoRef],
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (video) video.muted = !video.muted;
  }, [videoRef]);

  const toggleFullscreen = useCallback(() => {
    const stage = stageRef.current;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!stage) return;
    if (document.fullscreenElement) return void document.exitFullscreen().catch(() => {});
    if (stage.requestFullscreen) return void stage.requestFullscreen().catch(() => {});
    // iPhone Safari can only put a bare video in full screen: the watermark and the Up next card cannot come along there.
    video?.webkitEnterFullscreen?.();
  }, [stageRef, videoRef]);

  // Mirror the video's own state.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const sync = () => {
      setPaused(video.paused);
      setTime(video.currentTime);
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
      setMuted(video.muted);
      setVolume(video.volume);
      setRate(video.playbackRate);
    };
    const events = [
      "play",
      "pause",
      "ended",
      "timeupdate",
      "durationchange",
      "loadedmetadata",
      "volumechange",
      "ratechange",
    ];
    for (const name of events) video.addEventListener(name, sync);
    // The click or key that starts playing happens BEFORE the video plays, so the fade timer must also start on `play`.
    video.addEventListener("play", wake);
    sync();
    return () => {
      for (const name of events) video.removeEventListener(name, sync);
      video.removeEventListener("play", wake);
    };
  }, [videoRef, wake]);

  // Show the controls on any activity, and follow full screen.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onFullscreen = () => setFullscreen(document.fullscreenElement === stage);
    const events = ["pointermove", "pointerdown", "keydown", "focusin"];
    for (const name of events) stage.addEventListener(name, wake);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      for (const name of events) stage.removeEventListener(name, wake);
      document.removeEventListener("fullscreenchange", onFullscreen);
      if (idle.current) clearTimeout(idle.current);
    };
  }, [stageRef, wake]);

  // Keys. A button keeps Space and Enter for itself and a slider keeps the arrows, so nothing happens twice.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target instanceof HTMLInputElement) return;
      if (target instanceof HTMLButtonElement && (e.key === " " || e.key === "Enter")) return;
      const action = keyAction(e.key);
      if (!action) return;
      e.preventDefault();
      if (action === "toggle") toggle();
      else if (action === "back") jump(-SEEK_STEP_SEC);
      else if (action === "forward") jump(SEEK_STEP_SEC);
      else if (action === "mute") toggleMute();
      else toggleFullscreen();
    };
    stage.addEventListener("keydown", onKey);
    return () => stage.removeEventListener("keydown", onKey);
  }, [stageRef, toggle, jump, toggleMute, toggleFullscreen]);

  const shown = visible || paused;
  const clock = `${formatClock(Math.floor(time))} / ${formatClock(Math.floor(duration))}`;

  return (
    <>
      {/* A tap or click anywhere on the picture plays or pauses. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        data-testid="player-surface"
        onClick={toggle}
        className="absolute inset-0 z-[1] cursor-pointer"
      />
      {paused && (
        <span aria-hidden className="pointer-events-none absolute inset-0 z-[2] grid place-items-center">
          <span className="grid size-16 place-items-center rounded-full bg-black/55 sm:size-20">
            <Play className="size-8 fill-white text-white sm:size-10" />
          </span>
        </span>
      )}
      <div
        data-testid="player-controls"
        data-visible={shown ? "true" : "false"}
        className={cn(
          "absolute inset-x-0 bottom-0 z-[3] flex flex-col gap-1 bg-gradient-to-t from-black/80 to-transparent px-3 pt-8 pb-2 transition-opacity duration-200",
          shown ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        {/* Phones: the time sits above the seek bar. The row below has no room for it at 375px beside seven 44px
            buttons (it wrapped to two lines, or pushed full screen off the edge). From sm up it is in the row. */}
        <span className="self-end px-1 text-xs font-semibold whitespace-nowrap tabular-nums sm:hidden">{clock}</span>
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.floor(duration))}
          step={1}
          value={Math.min(Math.floor(time), Math.max(1, Math.floor(duration)))}
          onChange={(e) => {
            const video = videoRef.current;
            if (!video) return;
            video.currentTime = Number(e.target.value);
            setTime(video.currentTime);
          }}
          aria-label="Seek"
          aria-valuetext={clock}
          data-testid="player-seek"
          className="h-6 w-full cursor-pointer accent-sun-400"
        />
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            className={button}
            onClick={toggle}
            aria-label={paused ? `Play ${title}` : `Pause ${title}`}
            data-testid="player-play"
          >
            {paused ? (
              <Play className="size-5 fill-current" aria-hidden />
            ) : (
              <Pause className="size-5 fill-current" aria-hidden />
            )}
          </button>
          <button
            type="button"
            className={button}
            onClick={() => jump(-SEEK_STEP_SEC)}
            aria-label={`Back ${SEEK_STEP_SEC} seconds`}
            data-testid="player-back"
          >
            <RotateCcw className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className={button}
            onClick={() => jump(SEEK_STEP_SEC)}
            aria-label={`Forward ${SEEK_STEP_SEC} seconds`}
            data-testid="player-forward"
          >
            <RotateCw className="size-5" aria-hidden />
          </button>
          <span
            className="hidden px-1 text-sm font-semibold whitespace-nowrap tabular-nums sm:inline"
            data-testid="player-time"
          >
            {clock}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            className={button}
            onClick={toggleMute}
            aria-label={muted || volume === 0 ? "Unmute" : "Mute"}
            data-testid="player-mute"
          >
            {muted || volume === 0 ? (
              <VolumeX className="size-5" aria-hidden />
            ) : (
              <Volume2 className="size-5" aria-hidden />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              const video = videoRef.current;
              if (!video) return;
              video.volume = Number(e.target.value);
              video.muted = Number(e.target.value) === 0;
            }}
            aria-label="Volume"
            className="hidden h-6 w-20 cursor-pointer accent-sun-400 sm:block"
          />
          <button
            type="button"
            className={cn(button, "w-auto min-w-11 px-2 text-sm font-bold")}
            onClick={() => {
              const video = videoRef.current;
              if (video) video.playbackRate = nextSpeed(video.playbackRate);
            }}
            aria-label={`Playback speed ${speedLabel(rate)}. Press to change.`}
            data-testid="player-speed"
          >
            {speedLabel(rate)}
          </button>
          <button
            type="button"
            className={button}
            onClick={toggleFullscreen}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            data-testid="player-fullscreen"
          >
            {fullscreen ? <Minimize className="size-5" aria-hidden /> : <Maximize className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
    </>
  );
}
