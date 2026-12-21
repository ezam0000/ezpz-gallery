"use client";

import { useEffect, useRef, useState, type CSSProperties, type TouchEvent as ReactTouchEvent } from "react";
import type { Lot } from "@/lib/lots";
import { LotTitle } from "./LotTitle";
import { ArWallViewer } from "./ArWallViewer";
import { CameraArViewer } from "./CameraArViewer";

export type ViewerTab = "art" | "wall" | "ar";

interface LightboxModalProps {
  lot: Lot;
  totalLots: number;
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
  lot,
  totalLots,
  initialView = "art",
  onClose,
  onPrev,
  onNext,
}: LightboxModalProps) {
  const [mode, setMode] = useState<"inspect" | "order" | "done">("inspect");
  const [view, setView] = useState<ViewerTab>(initialView);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderRef, setOrderRef] = useState<string | null>(null);
  const [orderMsg, setOrderMsg] = useState<string>("REQUEST RECEIVED");
  const [finish, setFinish] = useState<"unframed" | "framed">("unframed");

  // ── Mobile-first gestures (ART + WALL only; AR keeps its own drag / pinch) ──
  const swipeEnabled = mode === "inspect" && view !== "ar" && !cameraOpen;
  const [drag, setDrag] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [anim, setAnim] = useState<"none" | "snap" | "exit" | "enter">("none");
  const [hintVisible, setHintVisible] = useState(false);
  const gesture = useRef<{
    id: number;
    x0: number;
    y0: number;
    t0: number;
    axis: "h" | "v" | null;
    lastX: number;
    lastT: number;
    vx: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const enterDir = useRef<0 | 1 | -1>(0);

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  };
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const dismissHint = () => {
    setHintVisible(false);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      /* storage unavailable */
    }
  };

  // One-time gesture hint on the very first focused-viewer visit.
  useEffect(() => {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After a swipe navigates, slide the incoming artwork in from the opposite edge.
  useEffect(() => {
    const dir = enterDir.current;
    if (!dir) return;
    enterDir.current = 0;
    const w = window.innerWidth;
    setAnim("none");
    setDrag({ x: dir * w * 0.6, y: 0 });
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setAnim("enter");
        setDrag({ x: 0, y: 0 });
        busy.current = false;
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [lot.id]);

  const snapBack = () => {
    setAnim("snap");
    setDrag({ x: 0, y: 0 });
  };

  const commitSwipe = (dir: 1 | -1) => {
    // dir = 1 → next (content leaves to the left), dir = -1 → previous
    busy.current = true;
    setAnim("exit");
    setDrag({ x: -dir * window.innerWidth, y: 0 });
    later(() => {
      enterDir.current = dir;
      if (dir === 1) onNext();
      else onPrev();
      // Safety: if the lot did not change for any reason, reset.
      later(() => {
        if (busy.current && enterDir.current) {
          enterDir.current = 0;
          busy.current = false;
          setAnim("none");
          setDrag({ x: 0, y: 0 });
        }
      }, 400);
    }, 200);
  };

  const onTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (hintVisible) dismissHint();
    if (!swipeEnabled || busy.current || e.touches.length !== 1) {
      gesture.current = null;
      return;
    }
    const t = e.touches[0];
    const now = performance.now();
    gesture.current = {
      id: t.identifier,
      x0: t.clientX,
      y0: t.clientY,
      t0: now,
      axis: null,
      lastX: t.clientX,
      lastT: now,
      vx: 0,
      moved: false,
    };
    setAnim("none");
  };

  const onTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || !swipeEnabled) return;
    if (e.touches.length !== 1) {
      // A second finger (pinch) cancels the swipe.
      gesture.current = null;
      snapBack();
      return;
    }
    const t = e.touches[0];
    const dx = t.clientX - g.x0;
    const dy = t.clientY - g.y0;
    if (!g.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.axis = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
      g.moved = true;
      suppressClick.current = true;
    }
    const now = performance.now();
    if (g.axis === "h") {
      const dt = now - g.lastT;
      if (dt > 0) g.vx = (t.clientX - g.lastX) / dt;
      g.lastX = t.clientX;
      g.lastT = now;
      setDrag({ x: dx, y: 0 });
    } else if (dy > 0) {
      setDrag({ x: 0, y: dy });
    } else {
      setDrag({ x: 0, y: 0 });
    }
  };

  const onTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.moved) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 350);
    }
    if (!g.axis || !swipeEnabled) {
      snapBack();
      return;
    }
    const t = e.changedTouches[0];
    const dx = t ? t.clientX - g.x0 : drag.x;
    const dy = t ? t.clientY - g.y0 : drag.y;
    const elapsed = Math.max(1, performance.now() - g.t0);
    if (g.axis === "h") {
      const v = Math.abs(g.vx) > 0.01 ? g.vx : dx / elapsed;
      const flick = Math.abs(v) > 0.35 && Math.abs(dx) > 18 && Math.sign(v) === Math.sign(dx);
      if (Math.abs(dx) >= 55 || flick) commitSwipe(dx < 0 ? 1 : -1);
      else snapBack();
    } else {
      if (dy >= 80) {
        busy.current = true;
        setAnim("exit");
        setDrag({ x: 0, y: window.innerHeight });
        later(() => onClose(), 220);
      } else snapBack();
    }
  };

  const onTouchCancel = () => {
    gesture.current = null;
    snapBack();
  };

  const stageClickCapture = (e: React.MouseEvent) => {
    if (suppressClick.current) {
      e.stopPropagation();
      e.preventDefault();
      suppressClick.current = false;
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
        if (cameraOpen) return; // the camera session handles its own Escape
        if (mode === "order") setMode("inspect");
        else onClose();
        return;
      }
      if (mode === "inspect") {
        if (e.key === "ArrowLeft") onPrev();
        if (e.key === "ArrowRight") onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, cameraOpen, onClose, onPrev, onNext]);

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

  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <div
      className="viewer"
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
            className={`vw-art ${swipeEnabled ? "is-swipeable" : ""}`}
            onClick={onClose}
            onClickCapture={stageClickCapture}
            onPointerDown={() => {
              if (hintVisible) dismissHint();
            }}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchCancel}
            data-swipe-stage="true"
          >
            <div
              className={`vw-swipe is-${anim}`}
              style={
                swipeEnabled || anim !== "none"
                  ? {
                      transform: `translate3d(${drag.x}px, ${drag.y}px, 0) scale(${1 - Math.min(0.06, drag.y / 2400)})`,
                      opacity: 1 - Math.min(0.55, Math.abs(drag.x) / 900 + drag.y / 700),
                    }
                  : undefined
              }
            >
            {view === "art" ? (
              <img
                src={lot.image}
                alt={lot.title}
                onClick={(e) => e.stopPropagation()}
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="art-protect"
                style={{ WebkitTouchCallout: "none" }}
              />
            ) : view === "wall" ? (
              <div className="vw-room-wrap" onClick={(e) => e.stopPropagation()}>
                <div className="vw-room">
                  <img className="vw-room-bg" src="/wall-scale-room.jpg" alt={`${lot.title} on a wall beside a standard door`} />
                  <div className="vw-frame" style={wallOverlayStyle(lot)}>
                    <img
                      src={lot.image}
                      alt={`${lot.title} shown to scale on the wall`}
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="art-protect"
                      style={{ WebkitTouchCallout: "none" }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <ArWallViewer lot={lot} />
            )}
            </div>

            {swipeEnabled && (
              <>
                <button
                  type="button"
                  className="vw-edge vw-edge-prev"
                  aria-label="Previous lot"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrev();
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
                    onNext();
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
                {(["art", "wall", "ar"] as ViewerTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={view === tab}
                    className={`vw-switch-item ${view === tab ? "is-active" : ""}`}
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
