"use client";

import { useEffect, useRef, useState } from "react";

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function TimelapsePlayer({ project }: { project: "liberty" | "changeover" }) {
  const poster = project === "liberty" ? "/assets/timelapse-poster.jpg" : "/posters/changeover.jpg";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    // Metadata may have arrived before hydration on a cached visit.
    const video = videoRef.current;
    if (video && Number.isFinite(video.duration) && video.duration > 0) {
      setDuration(video.duration);
    }
  }, [project]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  const seekFromClientX = (clientX: number) => {
    const rail = railRef.current;
    const v = videoRef.current;
    if (!rail || !v || !duration) return;
    const rect = rail.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    v.currentTime = pct * duration;
    setCurrentTime(pct * duration);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => seekFromClientX(e.clientX);
    const onUp = () => setDragging(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  });

  const handleFullscreen = () => {
    const target = screenRef.current || videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    } else if (videoRef.current && "webkitEnterFullscreen" in videoRef.current) {
      (videoRef.current as HTMLVideoElement & { webkitEnterFullscreen: () => void }).webkitEnterFullscreen();
    }
  };

  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div className="player">
      <svg className="bracket b-tl"><use href="#ezpz-bracket" /></svg>
      <svg className="bracket b-tr"><use href="#ezpz-bracket" /></svg>
      <svg className="bracket b-bl"><use href="#ezpz-bracket" /></svg>
      <svg className="bracket b-br"><use href="#ezpz-bracket" /></svg>

      <div ref={screenRef} className="screen" onClick={togglePlay}>
        <div className="screen-bg" style={{ backgroundImage: "url(" + poster + ")" }} />
        <video
          ref={videoRef}
          className="screen-vid"
          src={"/" + project + "-timelapse.mp4"}
          aria-label={project === "liberty" ? "Liberty timelapse" : "Changeover drawing reconstruction"}
          poster={poster}
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => {
            if (!dragging) setCurrentTime(e.currentTarget.currentTime);
          }}
        />
        {!playing && (
          <button
            type="button"
            className="play"
            aria-label="Play timelapse"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
          >
            <svg width="30" height="30" style={{ color: "#F4F6F9", marginLeft: "4px" }}>
              <use href="#ezpz-play" />
            </svg>
          </button>
        )}
      </div>

      <div className="transport">
        <button
          className="icon-btn"
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={togglePlay}
        >
          <svg width="16" height="16">
            <use href={playing ? "#ezpz-pause" : "#ezpz-play"} />
          </svg>
        </button>

        <div
          className="scrub"
          role="slider"
          aria-label="Seek timelapse"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onPointerDown={(e) => {
            setDragging(true);
            seekFromClientX(e.clientX);
          }}
        >
          <div ref={railRef} className="rail">
            <div className="fill" style={{ width: `${pct}%` }} />
            <div className="thumb" style={{ left: `${pct}%` }} />
          </div>
        </div>

        <span className="timecode">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        <button
          className="icon-btn"
          type="button"
          aria-label="Fullscreen"
          onClick={handleFullscreen}
        >
          <svg width="16" height="16">
            <use href="#ezpz-fullscreen" />
          </svg>
        </button>
      </div>
    </div>
  );
}
