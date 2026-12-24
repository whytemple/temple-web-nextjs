"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Lock, RotateCw, Trash2, VideoOff } from "lucide-react";
import { usePassUi } from "@/components/pass/pass-ui-context";
import { Button, ButtonLink } from "@/components/ui/button";
import { getPlaybackAction, saveProgressAction } from "@/modules/catalog/actions";
import type { LessonView, PlaybackFailCode } from "@/modules/catalog/types";
import type { NavTarget } from "./lesson-nav";
import { PlayerControls } from "./player-controls";
import { playGate } from "./player-rules";
import { UpNext } from "./up-next";

/** An HTML5 video with the player's own controls (player-controls.tsx) inside the V5 navy stage. Real files only. */

const SAVE_EVERY_MS = 15_000; // position saves while playing (the server allows 10 a minute)
const SAVE_MIN_GAP_MS = 3_000; // pause / end / tab-hidden saves still keep this gap
const REFRESH_BEFORE_EXPIRY_MS = 60_000; // ask for a new link a minute before the old one dies
const COMPLETE_FRACTION = 0.9; // same threshold the server uses to mark a lesson complete
const WATERMARK_MOVE_MS = 25_000;
const WATERMARK_SPOTS = ["top-3 left-3", "top-3 right-3", "bottom-24 right-3", "bottom-24 left-3"];

type Playback = { url: string; expiresAt: string; resumeSec: number; watermarkId: string | null };
type State =
  | { kind: "loading" }
  | { kind: "ready"; playback: Playback }
  | { kind: "error"; code: PlaybackFailCode; retryAfterSec?: number };

/** A random id the browser keeps, so anonymous preview plays can be counted (no personal data). */
function anonymousId(): string | undefined {
  try {
    const key = "preview-anon-id";
    let id = window.localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return undefined; // storage blocked: the play still works, it is just not counted
  }
}

type Props = {
  lesson: LessonView;
  label: string;
  loggedIn: boolean;
  owned: boolean;
  /** Log in, then come back to this lesson. */
  loginHref: string;
  /** Log in, then come back to the next lesson (used by the "Up next" card). */
  nextLoginHref: string;
  /** Opens the checkout for this course. Absent when the course is not for sale (a draft): Buy is then disabled. */
  onBuy?: () => void;
  onCompleted: (lessonId: string) => void;
  /** The lesson after this one (null on the last lesson). */
  next: NavTarget;
  /** Go to the next lesson; `autoplay` is true when the countdown moved on, so the new lesson starts by itself. */
  onNext: (autoplay: boolean) => void;
  /** This lesson was opened by the "Up next" countdown: start playing when it loads (stays paused if the browser blocks it). */
  autoPlay: boolean;
  onWatchPreview: () => void;
};

const stage =
  "relative isolate aspect-video min-h-64 w-full overflow-hidden rounded-[22px] bg-brand-950 text-white shadow-glow sm:rounded-[28px]";

export function RealPlayer({
  lesson,
  label,
  loggedIn,
  owned,
  loginHref,
  nextLoginHref,
  onBuy,
  onCompleted,
  next,
  onNext,
  autoPlay,
  onWatchPreview,
}: Props) {
  const gate = playGate({ loggedIn, owned, isPreview: lesson.isPreview });
  const locked = gate !== "play";
  const [state, setState] = useState<State>({ kind: "loading" });
  const [ended, setEnded] = useState(false);
  const pass = usePassUi(); // Phase 1B Pass screens: "Enroll to unlock" instead of "Buy to unlock"
  // True from the moment a link is set (and whenever playback stalls) until the first picture can play.
  const [buffering, setBuffering] = useState(true);
  const [spot, setSpot] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const alive = useRef(false);
  const requested = useRef(false);
  const pendingSeek = useRef(0);
  const resumePlaying = useRef(false);
  const retriedOnError = useRef(false);
  const lastSaved = useRef(0);
  const completedSent = useRef(false);

  const fetchPlayback = useCallback(async () => {
    return getPlaybackAction({ lessonId: lesson.id, anonymousId: loggedIn ? undefined : anonymousId() });
  }, [lesson.id, loggedIn]);

  // First link, once per lesson (the parent keys this component by lesson id; the ref stops React's dev double-run).
  useEffect(() => {
    alive.current = true;
    if (!locked && !requested.current) {
      requested.current = true;
      void fetchPlayback().then((res) => {
        if (!alive.current) return;
        if (res.ok) {
          pendingSeek.current = res.resumeSec;
          setState({ kind: "ready", playback: res });
        } else setState({ kind: "error", code: res.code, retryAfterSec: res.retryAfterSec });
      });
    }
    return () => {
      alive.current = false;
    };
  }, [locked, fetchPlayback]);

  /** A new link for the same lesson: keep the place and whether it was playing, swap the source. */
  const refresh = useCallback(async () => {
    const video = videoRef.current;
    const res = await fetchPlayback();
    if (!alive.current || !res.ok) return;
    pendingSeek.current = video?.currentTime ?? res.resumeSec;
    resumePlaying.current = video ? !video.paused && !video.ended : false;
    setState({ kind: "ready", playback: res });
  }, [fetchPlayback]);

  // Refresh a minute before the link expires.
  const expiresAt = state.kind === "ready" ? state.playback.expiresAt : null;
  useEffect(() => {
    if (!expiresAt) return;
    const wait = Math.max(5_000, Date.parse(expiresAt) - Date.now() - REFRESH_BEFORE_EXPIRY_MS);
    const id = setTimeout(() => void refresh(), wait);
    return () => clearTimeout(id);
  }, [expiresAt, refresh]);

  const save = useCallback(
    (force: boolean) => {
      const video = videoRef.current;
      if (!loggedIn || !video || !Number.isFinite(video.duration) || video.duration <= 0) return;
      const now = Date.now();
      if (now - lastSaved.current < (force ? SAVE_MIN_GAP_MS : SAVE_EVERY_MS)) return;
      lastSaved.current = now;
      void saveProgressAction({ lessonId: lesson.id, positionSec: Math.floor(video.currentTime) });
      if (!completedSent.current && video.currentTime / video.duration >= COMPLETE_FRACTION) {
        completedSent.current = true;
        onCompleted(lesson.id);
      }
    },
    [loggedIn, lesson.id, onCompleted],
  );

  // Save when the tab is hidden (the learner may not come back).
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && save(true);
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [save]);

  const watermarkId = state.kind === "ready" ? state.playback.watermarkId : null;
  useEffect(() => {
    if (!watermarkId) return;
    const id = setInterval(() => setSpot((s) => (s + 1) % WATERMARK_SPOTS.length), WATERMARK_MOVE_MS);
    return () => clearInterval(id);
  }, [watermarkId]);

  const retry = () => {
    setState({ kind: "loading" });
    void fetchPlayback().then((res) => {
      if (!alive.current) return;
      if (res.ok) {
        pendingSeek.current = res.resumeSec;
        setState({ kind: "ready", playback: res });
      } else setState({ kind: "error", code: res.code, retryAfterSec: res.retryAfterSec });
    });
  };

  if (gate === "login") {
    // Logged out on a paid lesson: log in first (a purchase needs an account). The login link comes back to this lesson.
    return (
      <div className={stage} data-testid="player-login">
        <Overlay icon={<Lock className="size-6" aria-hidden />} title="Log in to watch this lesson" label={label}>
          <p className="max-w-md text-sm text-white/75">This lesson is part of the full course.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href={loginHref} variant="sun">
              Log in
            </ButtonLink>
            <Button variant="light" onClick={onWatchPreview}>
              Watch a free preview
            </Button>
          </div>
        </Overlay>
      </div>
    );
  }

  if (locked || (state.kind === "error" && state.code === "not_entitled")) {
    return (
      <div className={stage} data-testid="player-locked">
        <Overlay icon={<Lock className="size-6" aria-hidden />} title={lesson.title} label={label}>
          <p className="max-w-md text-sm text-white/75">This lesson is part of the full course.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="sun" onClick={onBuy} disabled={!onBuy} data-testid="player-buy">
              {pass ? "Enroll to unlock" : "Buy to unlock"}
            </Button>
            <Button variant="light" onClick={onWatchPreview}>
              Watch a free preview
            </Button>
          </div>
        </Overlay>
      </div>
    );
  }

  if (state.kind === "error" && state.code === "not_found") {
    // The lesson was removed (or unpublished) after this page loaded.
    return (
      <div className={stage} data-testid="player-removed">
        <Overlay icon={<Trash2 className="size-6" aria-hidden />} title="This lesson was removed" label={label}>
          {next ? (
            <Button variant="sun" onClick={() => onNext(false)}>
              Next lesson →
            </Button>
          ) : (
            <p className="text-sm text-white/75">There are no more lessons after this one.</p>
          )}
        </Overlay>
      </div>
    );
  }

  if (state.kind === "error") {
    const code = state.code;
    return (
      <div className={stage} data-testid="player-error" data-code={code}>
        {code === "login_required" ? (
          <Overlay icon={<Lock className="size-6" aria-hidden />} title="Log in to watch this lesson" label={label}>
            <ButtonLink href={loginHref} variant="sun">
              Log in
            </ButtonLink>
          </Overlay>
        ) : code === "rate_limited" ? (
          <Overlay icon={<RotateCw className="size-6" aria-hidden />} title="Too many plays just now" label={label}>
            <p className="text-sm text-white/75">
              Try again in about {Math.max(1, Math.ceil((state.retryAfterSec ?? 60) / 60))} min.
            </p>
            <Button variant="light" onClick={retry}>
              Try again
            </Button>
          </Overlay>
        ) : (
          <Overlay
            icon={<VideoOff className="size-6" aria-hidden />}
            title="This video is unavailable right now"
            label={label}
          >
            <Button variant="light" onClick={retry}>
              Try again
            </Button>
          </Overlay>
        )}
      </div>
    );
  }

  if (state.kind === "loading") {
    return (
      <div className={stage} data-testid="player-loading" aria-busy="true">
        <div className="absolute inset-0 animate-pulse bg-brand-900/40 motion-reduce:animate-none" />
        <p className="absolute bottom-4 left-5 text-sm text-white/70">{label}</p>
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      className={`${stage} outline-none focus-visible:ring-4 focus-visible:ring-sun-400/70 [&:fullscreen]:aspect-auto [&:fullscreen]:rounded-none`}
      data-testid="real-player"
      tabIndex={0}
      role="group"
      aria-label={`${lesson.title}: video player. Space plays or pauses, arrow keys jump 10 seconds, M mutes, F is full screen.`}
    >
      <video
        ref={videoRef}
        src={state.playback.url}
        className="absolute inset-0 size-full bg-black object-contain"
        controlsList="nodownload"
        disablePictureInPicture
        playsInline
        preload="metadata"
        aria-label={lesson.title}
        onLoadStart={() => setBuffering(true)}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onPlaying={() => setBuffering(false)}
        onContextMenu={(e) => e.preventDefault()}
        onLoadedMetadata={(e) => {
          retriedOnError.current = false;
          const v = e.currentTarget;
          if (pendingSeek.current > 0 && pendingSeek.current < v.duration) v.currentTime = pendingSeek.current;
          pendingSeek.current = 0;
          if (resumePlaying.current || autoPlay) {
            resumePlaying.current = false;
            // A browser may refuse to start a video without a tap: then the lesson simply waits, paused.
            void v.play().catch(() => {});
          }
        }}
        onPlay={() => setEnded(false)}
        onTimeUpdate={() => save(false)}
        onPause={() => save(true)}
        onEnded={() => {
          setEnded(true);
          save(true);
        }}
        onError={() => {
          // An expired or broken link: get one new link and carry on from the same place (once, so no loop).
          if (retriedOnError.current) return setState({ kind: "error", code: "unavailable" });
          retriedOnError.current = true;
          void refresh();
        }}
      />
      {watermarkId && (
        <span
          aria-hidden
          data-testid="watermark"
          className={`pointer-events-none absolute z-10 font-mono text-xs tracking-wider text-white/30 select-none ${WATERMARK_SPOTS[spot]}`}
        >
          {watermarkId}
        </span>
      )}
      {buffering && !ended && (
        <div
          role="status"
          data-testid="player-buffering"
          className="pointer-events-none absolute inset-x-0 bottom-20 z-[4] flex justify-center"
        >
          <span className="flex items-center gap-2 rounded-full bg-black/60 px-4 py-2 text-sm font-semibold text-white">
            <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
            Loading video…
          </span>
        </div>
      )}
      {!ended && <PlayerControls videoRef={videoRef} stageRef={stageRef} title={lesson.title} />}
      {ended && (
        <UpNext
          next={next}
          loggedIn={loggedIn}
          loginHref={nextLoginHref}
          onBuy={onBuy}
          onPlayNow={() => onNext(true)}
          onReplay={() => {
            const v = videoRef.current;
            if (!v) return;
            v.currentTime = 0;
            void v.play().catch(() => {});
          }}
        />
      )}
    </div>
  );
}

function Overlay({
  icon,
  title,
  label,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
      <span aria-hidden className="grid size-14 place-items-center rounded-full bg-white/10">
        {icon}
      </span>
      <p className="text-xs font-bold tracking-[1.4px] text-sun-300 uppercase">{label}</p>
      <h2 className="font-display text-xl font-normal sm:text-2xl">{title}</h2>
      {children}
    </div>
  );
}
