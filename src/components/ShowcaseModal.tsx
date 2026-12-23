"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lot } from "@/lib/lots";
import { LotTitle } from "./LotTitle";

interface ShowcaseModalProps {
  lots: Lot[];
  initialIndex?: number;
  onClose: () => void;
}

const DWELL_MS = 7500;
const FADE_MS = 900;
const IDLE_MS = 2500;

export function ShowcaseModal({
  lots,
  initialIndex = 0,
  onClose,
}: ShowcaseModalProps) {
  const total = lots.length;
  const [index, setIndex] = useState(initialIndex);
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const hoveringControlRef = useRef(false);

  const lot = lots[index];
  const outgoingLot = outgoingIndex !== null ? lots[outgoingIndex] : null;

  const scheduleHideControls = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      if (!hoveringControlRef.current) {
        setControlsVisible(false);
      }
    }, IDLE_MS);
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleHideControls();
  }, [scheduleHideControls]);

  const goNext = useCallback(() => {
    setIndex((curr) => {
      const next = (curr + 1) % total;
      setOutgoingIndex(curr);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      fadeTimerRef.current = window.setTimeout(() => {
        setOutgoingIndex(null);
        fadeTimerRef.current = null;
      }, FADE_MS + 40);
      return next;
    });
  }, [total]);

  const goPrev = useCallback(() => {
    setIndex((curr) => {
      const prev = (curr - 1 + total) % total;
      setOutgoingIndex(curr);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      fadeTimerRef.current = window.setTimeout(() => {
        setOutgoingIndex(null);
        fadeTimerRef.current = null;
      }, FADE_MS + 40);
      return prev;
    });
  }, [total]);

  const exitFullscreenSafe = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      /* ignore fullscreen API restrictions */
    }
  }, []);

  const handleClose = useCallback(() => {
    exitFullscreenSafe();
    onClose();
  }, [exitFullscreenSafe, onClose]);

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        void el.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      /* ignore fullscreen API restrictions */
    }
  }, []);

  // Lock page scroll while showcase is open
  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    const prevBody = body.style.overflow;
    const prevHtml = html.style.overflow;
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    scheduleHideControls();

    return () => {
      body.style.overflow = prevBody;
      html.style.overflow = prevHtml;
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
      exitFullscreenSafe();
    };
  }, [scheduleHideControls, exitFullscreenSafe]);

  // Track native fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Preload next 2 and previous 1 poster images for zero-flicker crossfade
  useEffect(() => {
    const toPreload = [
      lots[(index + 1) % total]?.image,
      lots[(index + 2) % total]?.image,
      lots[(index - 1 + total) % total]?.image,
    ];
    for (const src of toPreload) {
      if (!src) continue;
      const img = new window.Image();
      img.decoding = "async";
      img.src = src;
    }
  }, [index, lots, total]);

  // Continuous dwell timer
  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      goNext();
    }, DWELL_MS);
    return () => window.clearTimeout(id);
  }, [playing, index, goNext]);

  // Keyboard controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
        revealControls();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
        revealControls();
        return;
      }
      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
        revealControls();
        return;
      }
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
        revealControls();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleClose, goNext, goPrev, toggleFullscreen, revealControls]);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div
      ref={rootRef}
      className={"showcase " + (controlsVisible ? "is-ui-visible" : "is-ui-hidden")}
      role="dialog"
      aria-modal="true"
      aria-label="Showcase slideshow"
      style={{ backgroundColor: lot.showcaseBg }}
      onMouseMove={revealControls}
      data-showcase-lot={lot.lot}
      data-showcase-bg={lot.showcaseBg}
      data-showcase-playing={playing ? "true" : "false"}
    >
      <div className="showcase-vignette" aria-hidden="true" />

      {/* Top-right auto-hiding controls */}
      <div
        className="showcase-bar"
        onMouseEnter={() => {
          hoveringControlRef.current = true;
          setControlsVisible(true);
        }}
        onMouseLeave={() => {
          hoveringControlRef.current = false;
          scheduleHideControls();
        }}
      >
        <button
          type="button"
          className="showcase-ctrl"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause slideshow" : "Play slideshow"}
        >
          {playing ? "PAUSE" : "PLAY"}
        </button>
        <button
          type="button"
          className="showcase-ctrl"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        >
          {isFullscreen ? "EXIT FULL" : "FULLSCREEN"}
        </button>
        <button
          type="button"
          className="showcase-ctrl showcase-close"
          onClick={handleClose}
          aria-label="Exit showcase"
        >
          ×
        </button>
      </div>

      {/* Subtle prev / next edge controls */}
      <button
        type="button"
        className="showcase-arrow showcase-arrow-prev"
        aria-label="Previous artwork"
        onClick={() => {
          goPrev();
          revealControls();
        }}
        onMouseEnter={() => {
          hoveringControlRef.current = true;
          setControlsVisible(true);
        }}
        onMouseLeave={() => {
          hoveringControlRef.current = false;
          scheduleHideControls();
        }}
      >
        <span aria-hidden="true">←</span>
      </button>

      <button
        type="button"
        className="showcase-arrow showcase-arrow-next"
        aria-label="Next artwork"
        onClick={() => {
          goNext();
          revealControls();
        }}
        onMouseEnter={() => {
          hoveringControlRef.current = true;
          setControlsVisible(true);
        }}
        onMouseLeave={() => {
          hoveringControlRef.current = false;
          scheduleHideControls();
        }}
      >
        <span aria-hidden="true">→</span>
      </button>

      {/* Centered poster stage with calm 900ms crossfade */}
      <div className="showcase-stage">
        {outgoingLot && (
          <div key={"out-" + outgoingLot.id} className="showcase-slide is-outgoing" aria-hidden="true">
            <img
              src={outgoingLot.image}
              alt=""
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="showcase-img art-protect"
              style={{ WebkitTouchCallout: "none" }}
            />
          </div>
        )}
        <div key={"in-" + lot.id} className="showcase-slide is-incoming">
          <img
            src={lot.image}
            alt={lot.title}
            loading="eager"
            decoding="sync"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="showcase-img art-protect"
            style={{ WebkitTouchCallout: "none" }}
          />
        </div>
      </div>

      {/* Whisper-quiet museum footer: bare lowercase title + 01 / 27 */}
      <footer className="showcase-foot">
        <h2 className="showcase-title">
          <LotTitle lot={lot} />
        </h2>
        <span className="showcase-counter">
          {pad(lot.lot)} / {pad(total)}
        </span>
      </footer>
    </div>
  );
}
