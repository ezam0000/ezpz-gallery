"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import type { Lot } from "@/lib/lots";
import { LotTitle } from "./LotTitle";
import { ArWallViewer } from "./ArWallViewer";
import { CameraArViewer } from "./CameraArViewer";

export type ViewerTab = "art" | "wall" | "ar";

interface LightboxModalProps {
  lots: Lot[];
  activeIndex: number;
  initialView?: ViewerTab;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

/*
 * Wall-scale mapping for /wall-scale-room.jpg (1600×1100, orthographic front elevation).
 * Visible wall: x −84" … +84" (168" wide); z −4" … +111.5" (115.5" tall). 1" = 9.5238 px.
 */
const HINT_KEY = "ezpz_gesture_hint_v1";
const SLIDE_GAP = 16;
const SLIDE_TRANSITION = "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)";
const PULL_SNAP_TRANSITION =
  "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms cubic-bezier(0.22, 1, 0.36, 1)";
const PULL_CLOSE_TRANSITION =
  "transform 220ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms cubic-bezier(0.4, 0, 0.2, 1)";
const REST_TRANSFORM = `translate3d(calc(-100% - ${SLIDE_GAP}px), 0, 0)`;

const WALL = {
  leftIn: -84,
  widthIn: 168,
  topIn: 111.5,
  heightIn: 115.5,
  posterCenterXIn: 24,
  eyeLevelIn: 58,
};

export function wallPrintSize(aspect: number): { w: number; h: number } {
  if (aspect < 0.9) {
    let w = 24;
    let h = 24 / aspect;
    if (h > 36) {
      h = 36;
      w = 36 * aspect;
    }
    return { w, h };
  }
  if (aspect <= 1.7) return { w: 36, h: 36 / aspect };
  return { w: 56, h: 56 / aspect };
}

function wallOverlayStyle(lot: Lot): CSSProperties {
  const aspect = lot.aspectRatio || lot.width / lot.height;
  const { w, h } = wallPrintSize(aspect);
  const left = ((WALL.posterCenterXIn - w / 2 - WALL.leftIn) / WALL.widthIn) * 100;
  const top = ((WALL.topIn - (WALL.eyeLevelIn + h / 2)) / WALL.heightIn) * 100;
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${(w / WALL.widthIn) * 100}%`,
    height: `${(h / WALL.heightIn) * 100}%`,
  };
}

export function LightboxModal({
  lots,
  activeIndex,
  initialView = "art",
  onClose,
  onPrev,
  onNext,
}: LightboxModalProps) {
  const totalLots = lots.length;
  const idxAt = (offset: number) => (activeIndex + offset + totalLots * 2) % totalLots;
  const lot = lots[activeIndex];
  const prevLot = lots[idxAt(-1)];
  const nextLot = lots[idxAt(1)];
  const prev2Lot = lots[idxAt(-2)];
  const next2Lot = lots[idxAt(2)];

  const [mode, setMode] = useState<"inspect" | "order" | "done">("inspect");
  const [view, setView] = useState<ViewerTab>(() => {
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches && initialView === "ar") {
      return "art";
    }
    return initialView;
  });
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : false
  );
  const [isDraggingMouse, setIsDraggingMouse] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderRef, setOrderRef] = useState<string | null>(null);
  const [orderMsg, setOrderMsg] = useState<string>("REQUEST RECEIVED");
  const [finish, setFinish] = useState<"unframed" | "framed">("unframed");

  // ── Physical 3-slide carousel (ART + WALL only; AR keeps native 3D drag/pinch) ──
  const swipeEnabled = mode === "inspect" && view !== "ar" && !cameraOpen;
  const [hintVisible, setHintVisible] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const pullRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const gestureRef = useRef<{
    x0: number;
    y0: number;
    t0: number;
    axis: "h" | "v" | null;
    lastX: number;
    lastY: number;
    lastT: number;
    vx: number;
    vy: number;
    dx: number;
    dy: number;
    stageWidth: number;
    step: number;
    moved: boolean;
  } | null>(null);

  const isAnimatingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const cleanupAnimRef = useRef<(() => void) | null>(null);

  const clearPendingAnim = useCallback(() => {
    if (cleanupAnimRef.current) {
      cleanupAnimRef.current();
      cleanupAnimRef.current = null;
    }
  }, []);

  useEffect(() => () => clearPendingAnim(), [clearPendingAnim]);

  const dismissHint = useCallback(() => {
    setHintVisible(false);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Keep AR off on desktop (>= 1024px), including on viewport resize from mobile to desktop.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      const desktop = mq.matches;
      setIsDesktop(desktop);
      if (desktop) {
        setView((curr) => (curr === "ar" ? "art" : curr));
        setCameraOpen(false);
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // One-time gesture hint on the very first focused-viewer visit (touch/mobile devices only).
  useEffect(() => {
    const isTouchDevice =
      window.matchMedia("(pointer: coarse)").matches ||
      (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0);
    if (!isTouchDevice) return;
    let seen = false;
    try {
      seen = window.localStorage.getItem(HINT_KEY) === "1";
    } catch {
      seen = true;
    }
    if (seen) return;
    setHintVisible(true);
    const id = window.setTimeout(() => {
      setHintVisible(false);
      try {
        window.localStorage.setItem(HINT_KEY, "1");
      } catch {
        /* storage unavailable */
      }
    }, 3200);
    return () => window.clearTimeout(id);
  }, []);

  // Preload adjacent poster images (prev, next, prev2, next2) + wall room so incoming slides are decoded before touch.
  useEffect(() => {
    const urls = [
      prevLot.image,
      nextLot.image,
      prev2Lot.image,
      next2Lot.image,
      "/wall-scale-room.jpg",
    ];
    const imgs = urls.map((src) => {
      const img = new window.Image();
      img.decoding = "sync";
      img.src = src;
      return img;
    });
    return () => {
      void imgs;
    };
  }, [prevLot.image, nextLot.image, prev2Lot.image, next2Lot.image]);

  // CRITICAL ZERO-GLITCH COMMIT:
  // Synchronously reset the track transform back to center in the exact same layout pass
  // that React commits the new [prev, current, next] slides — before the browser paints.
  useLayoutEffect(() => {
    clearPendingAnim();
    isAnimatingRef.current = false;
    const track = trackRef.current;
    if (track) {
      track.style.transition = "none";
      track.style.transform = REST_TRANSFORM;
    }
    const pull = pullRef.current;
    if (pull) {
      pull.style.transition = "none";
      pull.style.transform = "";
      pull.style.opacity = "";
    }
  }, [activeIndex, view, clearPendingAnim]);

  const snapTrackToCenter = useCallback(
    (step: number) => {
      const track = trackRef.current;
      if (!track) return;
      clearPendingAnim();
      isAnimatingRef.current = true;
      track.style.transition = SLIDE_TRANSITION;
      track.style.transform = `translate3d(${-step}px, 0, 0)`;

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        track.removeEventListener("transitionend", onEnd);
        window.clearTimeout(timer);
        cleanupAnimRef.current = null;
        track.style.transition = "none";
        track.style.transform = REST_TRANSFORM;
        isAnimatingRef.current = false;
      };
      const onEnd = (ev: TransitionEvent) => {
        if (ev.target === track && ev.propertyName === "transform") finish();
      };
      track.addEventListener("transitionend", onEnd);
      const timer = window.setTimeout(finish, 310);
      cleanupAnimRef.current = () => {
        done = true;
        track.removeEventListener("transitionend", onEnd);
        window.clearTimeout(timer);
      };
    },
    [clearPendingAnim]
  );

  const snapPullToCenter = useCallback(() => {
    const pull = pullRef.current;
    if (!pull) return;
    clearPendingAnim();
    isAnimatingRef.current = true;
    pull.style.transition = PULL_SNAP_TRANSITION;
    pull.style.transform = "translate3d(0, 0, 0) scale(1)";
    pull.style.opacity = "1";

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pull.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      cleanupAnimRef.current = null;
      pull.style.transition = "none";
      pull.style.transform = "";
      pull.style.opacity = "";
      isAnimatingRef.current = false;
    };
    const onEnd = (ev: TransitionEvent) => {
      if (ev.target === pull && ev.propertyName === "transform") finish();
    };
    pull.addEventListener("transitionend", onEnd);
    const timer = window.setTimeout(finish, 310);
    cleanupAnimRef.current = () => {
      done = true;
      pull.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
    };
  }, [clearPendingAnim]);

  const animateToSlide = useCallback(
    (dir: 1 | -1, fromDrag = false, currentDx = 0) => {
      if (isAnimatingRef.current) return;
      const track = trackRef.current;
      const stage = stageRef.current;
      if (!swipeEnabled || !track || !stage) {
        if (dir === 1) onNext();
        else onPrev();
        return;
      }

      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reducedMotion) {
        if (dir === 1) onNext();
        else onPrev();
        return;
      }

      const stageWidth = stage.clientWidth || window.innerWidth;
      const step = stageWidth + SLIDE_GAP;
      const targetX = dir === 1 ? -2 * step : 0;
      const currentX = fromDrag ? -step + currentDx : -step;

      // If already dragged all the way to the neighbor's resting position, commit immediately.
      if (Math.abs(targetX - currentX) < 1) {
        if (dir === 1) onNext();
        else onPrev();
        return;
      }

      clearPendingAnim();
      isAnimatingRef.current = true;

      if (!fromDrag) {
        track.style.transition = "none";
        track.style.transform = `translate3d(${-step}px, 0, 0)`;
        // Force style flush so the browser transitions cleanly from -step to targetX.
        void track.offsetWidth;
      }

      track.style.transition = SLIDE_TRANSITION;
      track.style.transform = `translate3d(${targetX}px, 0, 0)`;

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        track.removeEventListener("transitionend", onEnd);
        window.clearTimeout(timer);
        cleanupAnimRef.current = null;
        if (dir === 1) onNext();
        else onPrev();
      };
      const onEnd = (ev: TransitionEvent) => {
        if (ev.target === track && ev.propertyName === "transform") finish();
      };
      track.addEventListener("transitionend", onEnd);
      const timer = window.setTimeout(finish, 310);
      cleanupAnimRef.current = () => {
        done = true;
        track.removeEventListener("transitionend", onEnd);
        window.clearTimeout(timer);
      };
    },
    [swipeEnabled, onNext, onPrev, clearPendingAnim]
  );

  const animatePullClose = useCallback(() => {
    const pull = pullRef.current;
    if (!pull) {
      onClose();
      return;
    }
    clearPendingAnim();
    isAnimatingRef.current = true;
    pull.style.transition = PULL_CLOSE_TRANSITION;
    pull.style.transform = `translate3d(0, ${window.innerHeight}px, 0) scale(0.92)`;
    pull.style.opacity = "0";

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pull.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      cleanupAnimRef.current = null;
      onClose();
    };
    const onEnd = (ev: TransitionEvent) => {
      if (ev.target === pull && ev.propertyName === "transform") finish();
    };
    pull.addEventListener("transitionend", onEnd);
    const timer = window.setTimeout(finish, 250);
    cleanupAnimRef.current = () => {
      done = true;
      pull.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
    };
  }, [onClose, clearPendingAnim]);

  const onTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (hintVisible) dismissHint();
    if (!swipeEnabled || isAnimatingRef.current || e.touches.length !== 1) {
      gestureRef.current = null;
      return;
    }
    const t = e.touches[0];
    const now = performance.now();
    const stageWidth = stageRef.current?.clientWidth || window.innerWidth;
    const step = stageWidth + SLIDE_GAP;

    gestureRef.current = {
      x0: t.clientX,
      y0: t.clientY,
      t0: now,
      axis: null,
      lastX: t.clientX,
      lastY: t.clientY,
      lastT: now,
      vx: 0,
      vy: 0,
      dx: 0,
      dy: 0,
      stageWidth,
      step,
      moved: false,
    };

    if (trackRef.current) {
      trackRef.current.style.transition = "none";
    }
    if (pullRef.current) {
      pullRef.current.style.transition = "none";
    }
  };

  const onTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || !swipeEnabled) return;
    if (e.touches.length !== 1) {
      // Multi-touch pinch cancels swipe cleanly.
      gestureRef.current = null;
      if (g.axis === "h") snapTrackToCenter(g.step);
      else if (g.axis === "v") snapPullToCenter();
      return;
    }

    const t = e.touches[0];
    const rawDx = t.clientX - g.x0;
    const rawDy = t.clientY - g.y0;

    if (!g.axis) {
      if (Math.abs(rawDx) < 8 && Math.abs(rawDy) < 8) return;
      g.axis = Math.abs(rawDx) >= Math.abs(rawDy) ? "h" : "v";
      g.moved = true;
      suppressClickRef.current = true;
    }

    const now = performance.now();
    const dt = now - g.lastT;
    if (dt >= 4) {
      const instVx = (t.clientX - g.lastX) / dt;
      const instVy = (t.clientY - g.lastY) / dt;
      g.vx = g.vx === 0 ? instVx : g.vx * 0.35 + instVx * 0.65;
      g.vy = g.vy === 0 ? instVy : g.vy * 0.35 + instVy * 0.65;
      g.lastX = t.clientX;
      g.lastY = t.clientY;
      g.lastT = now;
    }

    if (g.axis === "h") {
      // Direct DOM update — zero React re-renders during drag.
      const clampedDx = Math.max(-g.step, Math.min(g.step, rawDx));
      g.dx = clampedDx;
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-g.step + clampedDx}px, 0, 0)`;
      }
    } else if (rawDy > 0) {
      g.dy = rawDy;
      if (pullRef.current) {
        const scale = 1 - Math.min(0.08, rawDy / 2000);
        const opacity = 1 - Math.min(0.55, rawDy / 650);
        pullRef.current.style.transform = `translate3d(0, ${rawDy}px, 0) scale(${scale})`;
        pullRef.current.style.opacity = String(opacity);
      }
    } else {
      g.dy = 0;
      if (pullRef.current) {
        pullRef.current.style.transform = "translate3d(0, 0, 0) scale(1)";
        pullRef.current.style.opacity = "1";
      }
    }
  };

  const onTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    gestureRef.current = null;
    if (!g) return;

    if (g.moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 350);
    }

    if (!g.axis || !swipeEnabled) return;

    const t = e.changedTouches[0];
    const elapsed = Math.max(1, performance.now() - g.t0);

    if (g.axis === "h") {
      const rawDx = t ? t.clientX - g.x0 : g.dx;
      const dx = Math.max(-g.step, Math.min(g.step, rawDx));
      const velocity = Math.abs(g.vx) > 0.01 ? g.vx : dx / elapsed;
      const passedDistance = Math.abs(dx) > g.stageWidth * 0.2;
      const passedFlick =
        Math.abs(velocity) > 0.4 && Math.abs(dx) > 16 && Math.sign(velocity) === Math.sign(dx);

      if (passedDistance || passedFlick) {
        animateToSlide(dx < 0 ? 1 : -1, true, dx);
      } else {
        snapTrackToCenter(g.step);
      }
    } else {
      const dy = t ? Math.max(0, t.clientY - g.y0) : g.dy;
      const vy = Math.abs(g.vy) > 0.01 ? g.vy : dy / elapsed;
      if (dy >= 80 || (vy > 0.45 && dy > 28)) {
        animatePullClose();
      } else if (dy > 0) {
        snapPullToCenter();
      } else if (pullRef.current) {
        pullRef.current.style.transform = "";
        pullRef.current.style.opacity = "";
      }
    }
  };

  const onTouchCancel = () => {
    const g = gestureRef.current;
    gestureRef.current = null;
    if (!g) return;
    if (g.axis === "h") snapTrackToCenter(g.step);
    else if (g.axis === "v") snapPullToCenter();
  };

  // Desktop mouse drag on the physical 3-slide carousel
  const onStageMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !swipeEnabled || isAnimatingRef.current) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, model-viewer")) return;

    const stageWidth = stageRef.current?.clientWidth || window.innerWidth;
    const step = stageWidth + SLIDE_GAP;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const t0 = performance.now();
    let lastX = x0;
    let lastT = t0;
    let vx = 0;
    let dx = 0;
    let dragging = false;

    const onMove = (ev: MouseEvent) => {
      const rawDx = ev.clientX - x0;
      const rawDy = ev.clientY - y0;
      if (!dragging) {
        if (Math.abs(rawDx) < 6 && Math.abs(rawDy) < 6) return;
        if (Math.abs(rawDy) > Math.abs(rawDx)) {
          cleanup();
          return;
        }
        dragging = true;
        setIsDraggingMouse(true);
        suppressClickRef.current = true;
        if (trackRef.current) trackRef.current.style.transition = "none";
      }
      const now = performance.now();
      const dt = now - lastT;
      if (dt >= 4) {
        const instVx = (ev.clientX - lastX) / dt;
        vx = vx === 0 ? instVx : vx * 0.35 + instVx * 0.65;
        lastX = ev.clientX;
        lastT = now;
      }
      dx = Math.max(-step, Math.min(step, rawDx));
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-step + dx}px, 0, 0)`;
      }
    };

    const cleanup = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("blur", onUp);
      setIsDraggingMouse(false);
    };

    const onUp = () => {
      cleanup();
      if (!dragging) return;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 250);
      const elapsed = Math.max(1, performance.now() - t0);
      const velocity = Math.abs(vx) > 0.01 ? vx : dx / elapsed;
      const passedDistance = Math.abs(dx) > stageWidth * 0.16;
      const passedFlick =
        Math.abs(velocity) > 0.38 && Math.abs(dx) > 18 && Math.sign(velocity) === Math.sign(dx);
      if (passedDistance || passedFlick) {
        animateToSlide(dx < 0 ? 1 : -1, true, dx);
      } else {
        snapTrackToCenter(step);
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("blur", onUp);
  };

  // Desktop trackpad horizontal two-finger swipe
  const wheelCooldownRef = useRef(0);
  const onStageWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!swipeEnabled || isAnimatingRef.current) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;
    if (Math.abs(e.deltaX) < 24) return;
    const now = performance.now();
    if (now - wheelCooldownRef.current < 420) return;
    wheelCooldownRef.current = now;
    animateToSlide(e.deltaX > 0 ? 1 : -1);
  };

  const stageClickCapture = (e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.stopPropagation();
      e.preventDefault();
      suppressClickRef.current = false;
    }
  };

  const [form, setForm] = useState({
    name: "",
    email: "",
    line1: "",
    city: "",
    state: "",
    postalCode: "",
    countryCode: "US",
  });

  useEffect(() => {
    setMode("inspect");
    setError(null);
    setOrderRef(null);
    setCameraOpen(false);
    setFinish("unframed");
  }, [lot.id]);

  // Lock page scroll while the viewer is open; restore on close.
  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    const prevBody = body.style.overflow;
    const prevHtml = html.style.overflow;
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    return () => {
      body.style.overflow = prevBody;
      html.style.overflow = prevHtml;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (cameraOpen) return;
        if (mode === "order") setMode("inspect");
        else onClose();
        return;
      }
      if (mode === "inspect") {
        if (e.key === "ArrowLeft") animateToSlide(-1);
        if (e.key === "ArrowRight") animateToSlide(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, cameraOpen, onClose, animateToSlide]);

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lotId: lot.id,
          finish,
          ...form,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        orderRef?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to submit order.");
      } else {
        setOrderRef(data.orderRef || "EZPZ");
        setOrderMsg(data.message || "REQUEST RECEIVED");
        setMode("done");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const slides: { slot: "prev" | "current" | "next"; item: Lot }[] = [
    { slot: "prev", item: prevLot },
    { slot: "current", item: lot },
    { slot: "next", item: nextLot },
  ];

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div
      className="viewer"
      data-print={lot.id}
      style={{ backgroundColor: lot.showcaseBg }}
      role="dialog"
      aria-modal="true"
      aria-label={`${lot.lotCode} ${lot.title}`}
      onClick={onClose}
    >
      {/* Pinned top bar — never scrolls out of view */}
      <header className="vw-top" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="vw-back" onClick={onClose} aria-label="Back to gallery">
          <span aria-hidden="true">←</span>
        </button>

        <div className="vw-nav">
          <span className="vw-counter">
            {pad(lot.lot)} / {pad(totalLots)}
          </span>
        </div>

        <button type="button" className="vw-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      {mode === "inspect" ? (
        <div className={`vw-main ${view === "wall" ? "is-wall" : ""} ${view === "ar" ? "is-ar" : ""}`}>
          <div
            ref={stageRef}
            className={`vw-art ${swipeEnabled ? "is-swipeable" : ""} ${isDraggingMouse ? "is-dragging" : ""}`}
            onClick={onClose}
            onClickCapture={stageClickCapture}
            onMouseDown={onStageMouseDown}
            onWheel={onStageWheel}
            onPointerDown={() => {
              if (hintVisible) dismissHint();
            }}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchCancel}
            data-swipe-stage="true"
          >
            {view === "ar" ? (
              <ArWallViewer lot={lot} />
            ) : (
              <div ref={pullRef} className="vw-pull">
                <div ref={trackRef} className="vw-track" data-swipe-track="true">
                  {slides.map(({ slot, item }) => (
                    <div
                      key={totalLots >= 3 ? item.id : `${slot}-${item.id}`}
                      className={`vw-slide ${view === "wall" ? "is-wall" : ""}`}
                      data-slide-slot={slot}
                      data-slide-lot={item.lot}
                    >
                      {view === "art" ? (
                        <img
                          src={item.image}
                          alt={item.title}
                          loading="eager"
                          decoding="sync"
                          onClick={(e) => e.stopPropagation()}
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          className="art-protect"
                          style={{ WebkitTouchCallout: "none" }}
                        />
                      ) : (
                        <div className="vw-room-wrap" onClick={(e) => e.stopPropagation()}>
                          <div className="vw-room">
                            <img
                              className="vw-room-bg"
                              src="/wall-scale-room.jpg"
                              alt={`${item.title} on a wall beside a standard door`}
                              loading="eager"
                              decoding="sync"
                              draggable={false}
                            />
                            <div className="vw-frame" style={wallOverlayStyle(item)}>
                              <img
                                src={item.image}
                                alt={`${item.title} shown to scale on the wall`}
                                loading="eager"
                                decoding="sync"
                                draggable={false}
                                onContextMenu={(e) => e.preventDefault()}
                                className="art-protect"
                                style={{ WebkitTouchCallout: "none" }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {swipeEnabled && (
              <>
                <button
                  type="button"
                  className="vw-edge vw-edge-prev"
                  aria-label="Previous lot"
                  onClick={(e) => {
                    e.stopPropagation();
                    animateToSlide(-1);
                  }}
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  className="vw-edge vw-edge-next"
                  aria-label="Next lot"
                  onClick={(e) => {
                    e.stopPropagation();
                    animateToSlide(1);
                  }}
                >
                  <span aria-hidden="true">›</span>
                </button>
              </>
            )}

            {hintVisible && view !== "ar" && (
              <div className="vw-hint" aria-hidden="true">
                <div className="vw-hint-track">
                  <span className="vw-hint-chev vw-hint-chev-l">‹</span>
                  <span className="vw-hint-rail" />
                  <span className="vw-hint-dot" />
                  <span className="vw-hint-chev vw-hint-chev-r">›</span>
                </div>
                <div className="vw-hint-main">SWIPE FOR NEXT</div>
                <div className="vw-hint-sub">PULL DOWN TO CLOSE</div>
              </div>
            )}
          </div>

          <div className="vw-dock" onClick={(e) => e.stopPropagation()}>
            <div className="vw-meta">
              <h2 className="vw-title">
                <LotTitle lot={lot} />
              </h2>

              <div className="vw-switch" role="tablist" aria-label="View">
                {((isDesktop ? ["art", "wall"] : ["art", "wall", "ar"]) as ViewerTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={view === tab}
                    className={`vw-switch-item ${tab === "ar" ? "vw-switch-item-ar" : ""} ${view === tab ? "is-active" : ""}`}
                    onClick={() => setView(tab)}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {view !== "ar" ? (
              <button type="button" className="btn btn-primary vw-action" onClick={() => setMode("order")}>
                ORDER PRINT
              </button>
            ) : (
              <button type="button" className="btn btn-primary vw-action" onClick={() => setCameraOpen(true)}>
                PLACE ON WALL
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="vw-sheet" onClick={onClose}>
          <div className="vw-sheet-inner" onClick={(e) => e.stopPropagation()}>
            {mode === "order" ? (
              <>
                <button type="button" className="vw-back vw-back-art" onClick={() => setMode("inspect")}>
                  <span aria-hidden="true">←</span> BACK TO ART
                </button>

                <div className="vw-title-row">
                  <h2 className="vw-title">
                    <LotTitle lot={lot} />
                  </h2>
                </div>

                <form className="order-form" onSubmit={handleOrderSubmit}>
                  <div className="order-finish" role="radiogroup" aria-label="Finish">
                    {(["unframed", "framed"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        role="radio"
                        aria-checked={finish === f}
                        className={`order-finish-item ${finish === f ? "is-active" : ""}`}
                        onClick={() => setFinish(f)}
                      >
                        {f.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <input
                    className="field"
                    type="text"
                    placeholder="NAME"
                    autoComplete="name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  <input
                    className="field"
                    type="email"
                    placeholder="EMAIL"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                  <input
                    className="field"
                    type="text"
                    placeholder="STREET ADDRESS"
                    autoComplete="street-address"
                    required
                    value={form.line1}
                    onChange={(e) => setForm({ ...form, line1: e.target.value })}
                  />
                  <div className="field-row">
                    <input
                      className="field"
                      type="text"
                      placeholder="CITY"
                      autoComplete="address-level2"
                      required
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                    <input
                      className="field"
                      type="text"
                      placeholder="STATE"
                      autoComplete="address-level1"
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                    />
                  </div>
                  <div className="field-row">
                    <input
                      className="field"
                      type="text"
                      placeholder="POSTAL"
                      autoComplete="postal-code"
                      required
                      value={form.postalCode}
                      onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                    />
                    <input
                      className="field"
                      type="text"
                      placeholder="COUNTRY (US)"
                      autoComplete="country"
                      maxLength={2}
                      required
                      value={form.countryCode}
                      onChange={(e) => setForm({ ...form, countryCode: e.target.value.toUpperCase() })}
                    />
                  </div>

                  {error && <div className="form-err">{error}</div>}

                  <button type="submit" className="btn btn-primary vw-order-btn" disabled={submitting}>
                    {submitting ? "SENDING" : "CONFIRM"}
                  </button>
                </form>
              </>
            ) : (
              <div className="order-done vw-done">
                <div className="lot-no">{orderMsg}</div>
                <div className="order-ref">{orderRef}</div>
                <button type="button" className="btn btn-sm" onClick={onClose}>
                  BACK TO GALLERY
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {cameraOpen && <CameraArViewer lot={lot} onClose={() => setCameraOpen(false)} />}
    </div>
  );
}
