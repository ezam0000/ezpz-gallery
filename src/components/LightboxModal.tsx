"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { Lot } from "@/lib/lots";
import { LotTitle } from "./LotTitle";
import { ArWallViewer } from "./ArWallViewer";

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

function fmtIn(n: number): string {
  return String(Math.round(n));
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderRef, setOrderRef] = useState<string | null>(null);
  const [orderMsg, setOrderMsg] = useState<string>("REQUEST RECEIVED");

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
  }, [mode, onClose, onPrev, onNext]);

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
  const aspect = lot.aspectRatio || lot.width / lot.height;
  const size = wallPrintSize(aspect);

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
          <span className="vw-back-short">BACK</span>
          <span className="vw-back-long">BACK TO GALLERY</span>
        </button>

        <div className="vw-nav">
          <button type="button" className="vw-arrow" aria-label="Previous lot" onClick={onPrev}>
            ‹
          </button>
          <span className="vw-counter">
            {pad(lot.lot)} / {pad(totalLots)}
          </span>
          <button type="button" className="vw-arrow" aria-label="Next lot" onClick={onNext}>
            ›
          </button>
        </div>

        <button type="button" className="vw-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      {mode === "inspect" ? (
        <div className={`vw-main ${view === "wall" ? "is-wall" : ""} ${view === "ar" ? "is-ar" : ""}`}>
          <div className="vw-art" onClick={onClose}>
            {view === "art" ? (
              <img src={lot.image} alt={lot.title} onClick={(e) => e.stopPropagation()} />
            ) : view === "wall" ? (
              <figure className="vw-room-wrap" onClick={(e) => e.stopPropagation()}>
                <div className="vw-room">
                  <img className="vw-room-bg" src="/wall-scale-room.jpg" alt="Gallery wall beside a standard 80 inch door" />
                  <div className="vw-frame" style={wallOverlayStyle(lot)}>
                    <img src={lot.image} alt={`${lot.title} shown to scale on the wall`} />
                  </div>
                </div>
                <figcaption className="vw-scale">
                  SCALE · {fmtIn(size.w)}×{fmtIn(size.h)}" PRINT BESIDE 80" DOOR
                </figcaption>
              </figure>
            ) : (
              <ArWallViewer lot={lot} widthIn={size.w} heightIn={size.h} />
            )}
          </div>

          <div className="vw-dock" onClick={(e) => e.stopPropagation()}>
            <div className="vw-title-row">
              <span className="vw-lot">{lot.lotCode}</span>
              <span className="vw-dot" aria-hidden="true">·</span>
              <h2 className="vw-title">
                <LotTitle lot={lot} />
              </h2>
            </div>

            <div className="vw-toggle" role="tablist" aria-label="View">
              <button
                type="button"
                role="tab"
                aria-selected={view === "art"}
                className={`vw-seg ${view === "art" ? "is-active" : ""}`}
                onClick={() => setView("art")}
              >
                ART
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "wall"}
                className={`vw-seg ${view === "wall" ? "is-active" : ""}`}
                onClick={() => setView("wall")}
              >
                ON WALL
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "ar"}
                className={`vw-seg ${view === "ar" ? "is-active" : ""}`}
                onClick={() => setView("ar")}
              >
                AR
              </button>
            </div>

            <button type="button" className="btn btn-primary vw-order-btn" onClick={() => setMode("order")}>
              <svg className="g"><use href="#ezpz-diamond" /></svg>
              ORDER PRINT
              <svg className="g"><use href="#ezpz-diamond" /></svg>
            </button>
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
                  <span className="vw-lot">{lot.lotCode}</span>
                  <span className="vw-dot" aria-hidden="true">·</span>
                  <h2 className="vw-title">
                    <LotTitle lot={lot} />
                  </h2>
                </div>

                <form className="order-form" onSubmit={handleOrderSubmit}>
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
                    <svg className="g"><use href="#ezpz-diamond" /></svg>
                    {submitting ? "SENDING" : "CONFIRM"}
                    <svg className="g"><use href="#ezpz-diamond" /></svg>
                  </button>
                </form>
              </>
            ) : (
              <div className="order-done vw-done">
                <div className="lot-no">{orderMsg}</div>
                <div className="order-ref">{orderRef}</div>
                <button type="button" className="btn btn-sm" onClick={onClose}>
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                  BACK TO GALLERY
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
