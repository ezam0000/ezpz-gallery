"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Lot } from "@/lib/lots";

interface CameraArViewerProps {
  lot: Lot;
  onClose: () => void;
}

const MIN_SCALE = 0.3;
const MAX_SCALE = 3;
const SLIDER_MIN = 0;
const SLIDER_MAX = 1000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const scaleToSlider = (s: number) =>
  Math.round(((Math.log(s) - Math.log(MIN_SCALE)) / (Math.log(MAX_SCALE) - Math.log(MIN_SCALE))) * SLIDER_MAX);
const sliderToScale = (v: number) =>
  Math.exp(Math.log(MIN_SCALE) + (v / SLIDER_MAX) * (Math.log(MAX_SCALE) - Math.log(MIN_SCALE)));

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

/**
 * 100% in-browser live rear-camera AR: the framed print floats over the camera feed.
 * One finger drags, two fingers pinch to scale, the hairline slider scales one-handed,
 * double-tap re-centres. No file downloads, no Quick Look, no native AR handoff.
 */
export function CameraArViewer({ lot, onClose }: CameraArViewerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef(0);

  const [status, setStatus] = useState<"starting" | "live" | "error">("starting");
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    startX: number;
    startY: number;
    startPos: { x: number; y: number };
    startDist: number;
    startScale: number;
    startMid: { x: number; y: number };
  } | null>(null);
  const lastTap = useRef(0);
  const live = useRef({ pos, scale });
  live.current = { pos, scale };

  const aspect = lot.aspectRatio || lot.width / lot.height || 0.7;

  const resetPlacement = useCallback(() => {
    setPos({ x: 0, y: 0 });
    setScale(1);
  }, []);

  // ── Camera lifecycle ──
  const startCamera = useCallback(async () => {
    const session = ++sessionRef.current;
    setStatus("starting");
    stopStream(streamRef.current);
    streamRef.current = null;

    const md = navigator.mediaDevices;
    if (!md?.getUserMedia) {
      setStatus("error");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await md.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
        if (session === sessionRef.current) setStatus("error");
        return;
      }
      try {
        stream = await md.getUserMedia({ video: true, audio: false });
      } catch {
        if (session === sessionRef.current) setStatus("error");
        return;
      }
    }

    // Closed (or restarted) while the permission prompt was open: release immediately.
    if (session !== sessionRef.current) {
      stopStream(stream);
      return;
    }
    streamRef.current = stream;

    const video = videoRef.current;
    if (!video) {
      stopStream(stream);
      streamRef.current = null;
      return;
    }
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    video.muted = true;
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      /* autoplay attribute + muted normally covers this; ignore benign aborts */
    }
    if (session === sessionRef.current) setStatus("live");
  }, []);

  const teardown = useCallback(() => {
    sessionRef.current++;
    stopStream(streamRef.current);
    streamRef.current = null;
    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {}
      video.srcObject = null;
    }
  }, []);

  useEffect(() => {
    void startCamera();
    const onHide = () => {
      // Leaving the page (tab switch / navigation) must release the camera.
      if (document.visibilityState === "hidden") teardown();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", teardown);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", teardown);
      teardown();
    };
  }, [startCamera, teardown]);

  const close = useCallback(() => {
    teardown();
    onClose();
  }, [teardown, onClose]);

  // Escape closes only the camera session (capture phase, before the viewer's own handler).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close]);

  // Track viewport size for sizing the print.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Placement gestures ──
  const snapshot = (e: React.PointerEvent) => {
    const pts = [...pointers.current.values()];
    const g = {
      startX: e.clientX,
      startY: e.clientY,
      startPos: { ...live.current.pos },
      startDist: 0,
      startScale: live.current.scale,
      startMid: { x: 0, y: 0 },
    };
    if (pts.length >= 2) {
      const [a, b] = pts;
      g.startDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      g.startMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      g.startX = g.startMid.x;
      g.startY = g.startMid.y;
    }
    gesture.current = g;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-cam-ui]")) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 1) {
      const now = performance.now();
      if (now - lastTap.current < 320) {
        resetPlacement();
        lastTap.current = 0;
      } else {
        lastTap.current = now;
      }
    }
    snapshot(e);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      setScale(clamp(g.startScale * (dist / (g.startDist || dist)), MIN_SCALE, MAX_SCALE));
      setPos({ x: g.startPos.x + (mid.x - g.startX), y: g.startPos.y + (mid.y - g.startY) });
    } else {
      setPos({ x: g.startPos.x + (e.clientX - g.startX), y: g.startPos.y + (e.clientY - g.startY) });
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = null;
    } else {
      // Re-anchor the remaining finger so the print doesn't jump.
      const [p] = [...pointers.current.values()];
      gesture.current = {
        startX: p.x,
        startY: p.y,
        startPos: { ...live.current.pos },
        startDist: 0,
        startScale: live.current.scale,
        startMid: { x: 0, y: 0 },
      };
    }
  };

  // Desktop: mouse wheel / trackpad pinch scales.
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    setScale((s) => clamp(s * Math.exp(-e.deltaY * 0.0015), MIN_SCALE, MAX_SCALE));
  };

  // Base print size at scale 1: fits comfortably in the camera view.
  const maxW = size.w * 0.62;
  const maxH = size.h * 0.56;
  let baseW = maxW;
  let baseH = baseW / aspect;
  if (baseH > maxH) {
    baseH = maxH;
    baseW = baseH * aspect;
  }
  const framePad = Math.max(4, Math.round(Math.min(baseW, baseH) * 0.035));

  const printStyle: CSSProperties = {
    width: `${baseW + framePad * 2}px`,
    height: `${baseH + framePad * 2}px`,
    padding: `${framePad}px`,
    transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
  };

  return (
    <div
      ref={rootRef}
      className="cam-ar"
      role="dialog"
      aria-modal="true"
      aria-label={`${lot.title} on your wall`}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      <video
        ref={videoRef}
        className="cam-ar-video"
        autoPlay
        playsInline
        muted
        disablePictureInPicture
        aria-hidden="true"
      />

      {status !== "error" && size.w > 0 && (
        <div
          className="cam-ar-print"
          style={printStyle}
          data-scale={scale.toFixed(3)}
          data-x={pos.x.toFixed(1)}
          data-y={pos.y.toFixed(1)}
        >
          <img
            src={lot.image}
            alt={lot.title}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="art-protect"
            style={{ WebkitTouchCallout: "none", pointerEvents: "none" }}
          />
        </div>
      )}

      {status === "error" && (
        <div className="cam-ar-error" data-cam-ui>
          <p className="cam-ar-error-msg">Camera access required</p>
          <button type="button" className="btn btn-primary cam-ar-retry" onClick={() => void startCamera()}>
            TRY AGAIN
          </button>
        </div>
      )}

      {/* Minimal top bar: translucent dark glass ← and × */}
      <div className="cam-ar-top" data-cam-ui>
        <button type="button" className="cam-ar-glass" onClick={close} aria-label="Back">
          <span aria-hidden="true">←</span>
        </button>
        <button type="button" className="cam-ar-glass" onClick={close} aria-label="Close">
          ×
        </button>
      </div>

      {status !== "error" && (
        <div className="cam-ar-dock" data-cam-ui>
          <div className="cam-ar-scale">
            <button
              type="button"
              className="cam-ar-step"
              aria-label="Smaller"
              onClick={() => setScale((s) => clamp(s / 1.12, MIN_SCALE, MAX_SCALE))}
            >
              −
            </button>
            <input
              type="range"
              className="cam-ar-slider"
              min={SLIDER_MIN}
              max={SLIDER_MAX}
              step={1}
              value={scaleToSlider(scale)}
              aria-label="Scale"
              onChange={(e) => setScale(sliderToScale(Number(e.target.value)))}
            />
            <button
              type="button"
              className="cam-ar-step"
              aria-label="Larger"
              onClick={() => setScale((s) => clamp(s * 1.12, MIN_SCALE, MAX_SCALE))}
            >
              ＋
            </button>
          </div>
          <button type="button" className="cam-ar-reset" onClick={resetPlacement}>
            RESET
          </button>
        </div>
      )}
    </div>
  );
}
