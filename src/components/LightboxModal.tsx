"use client";

import { useEffect, useState } from "react";
import type { Lot } from "@/lib/lots";
import { PRINT_SIZES, formatPrice, type PrintSize } from "@/lib/pricing";
import { LotTitle } from "./LotTitle";

interface LightboxModalProps {
  lot: Lot;
  totalLots: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function LightboxModal({
  lot,
  totalLots,
  onClose,
  onPrev,
  onNext,
}: LightboxModalProps) {
  const [selectedSize, setSelectedSize] = useState<PrintSize>(PRINT_SIZES[0]);
  const [zoomed, setZoomed] = useState(false);
  const [pan, setPan] = useState({ x: 50, y: 50 });
  const [mode, setMode] = useState<"inspect" | "order" | "done">("inspect");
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
    setZoomed(false);
    setMode("inspect");
    setError(null);
    setOrderRef(null);
  }, [lot.id]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (mode === "inspect") {
        if (e.key === "ArrowLeft") onPrev();
        if (e.key === "ArrowRight") onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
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
          sizeId: selectedSize.id,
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

  const formattedPrice = formatPrice(selectedSize.priceUsd);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${lot.lotCode} ${lot.title}`}
      onClick={onClose}
    >
      <div className="lightbox" onClick={(e) => e.stopPropagation()}>
        <svg className="bracket b-tl"><use href="#ezpz-bracket" /></svg>
        <svg className="bracket b-tr"><use href="#ezpz-bracket" /></svg>
        <svg className="bracket b-bl"><use href="#ezpz-bracket" /></svg>
        <svg className="bracket b-br"><use href="#ezpz-bracket" /></svg>

        <div className="lb-top">
          <div className="lb-nav-group">
            <button
              type="button"
              className="icon-btn"
              aria-label="Previous lot"
              onClick={onPrev}
            >
              <svg width="16" height="16"><use href="#ezpz-prev" /></svg>
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Next lot"
              onClick={onNext}
            >
              <svg width="16" height="16"><use href="#ezpz-next" /></svg>
            </button>
            <span className="lb-counter">
              {String(lot.lot).padStart(2, "0")} / {String(totalLots).padStart(2, "0")}
            </span>
          </div>

          <div className="lb-nav-group">
            <button
              type="button"
              className={`icon-btn ${zoomed ? "is-hover" : ""}`}
              aria-label={zoomed ? "Reset zoom" : "Zoom artwork"}
              onClick={() => setZoomed((z) => !z)}
            >
              <svg width="16" height="16"><use href="#ezpz-loupe" /></svg>
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Close"
              onClick={onClose}
            >
              <svg width="16" height="16"><use href="#ezpz-close" /></svg>
            </button>
          </div>
        </div>

        <div className="lb-body">
          <div
            className={`lb-art ${zoomed ? "is-zoomed" : ""}`}
            onClick={() => setZoomed((z) => !z)}
            onMouseMove={(e) => {
              if (!zoomed) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setPan({ x, y });
            }}
          >
            <div className="lb-frame">
              <img
                src={lot.image}
                alt={lot.title}
                style={
                  zoomed
                    ? { transformOrigin: `${pan.x}% ${pan.y}%`, transform: "scale(1.75)" }
                    : undefined
                }
              />
            </div>
          </div>

          <div className="lb-side">
            <div className="lot-meta">
              <span className="lot-no">{lot.lotCode}</span>
              <h2 className="lb-title">
                <LotTitle lot={lot} />
              </h2>
            </div>

            {mode === "inspect" && (
              <>
                <div className="size-group" role="radiogroup" aria-label="Print size">
                  {PRINT_SIZES.map((sz) => {
                    const active = sz.id === selectedSize.id;
                    const price = formatPrice(sz.priceUsd);
                    return (
                      <button
                        key={sz.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`btn btn-size ${active ? "is-active" : ""}`}
                        onClick={() => setSelectedSize(sz)}
                      >
                        <svg className="g"><use href="#ezpz-diamond" /></svg>
                        <span>
                          {sz.label}
                          {price ? ` — ${price}` : ""}
                        </span>
                        <svg className="g"><use href="#ezpz-diamond" /></svg>
                      </button>
                    );
                  })}
                </div>

                {formattedPrice && <div className="lb-price">{formattedPrice}</div>}

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setMode("order")}
                >
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                  ORDER PRINT
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                </button>
              </>
            )}

            {mode === "order" && (
              <form className="order-form" onSubmit={handleOrderSubmit}>
                <div className="order-summary">
                  <span>{selectedSize.label}</span>
                  {formattedPrice && <span>{formattedPrice}</span>}
                </div>

                <input
                  className="field"
                  type="text"
                  placeholder="NAME"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <input
                  className="field"
                  type="email"
                  placeholder="EMAIL"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <input
                  className="field"
                  type="text"
                  placeholder="STREET ADDRESS"
                  required
                  value={form.line1}
                  onChange={(e) => setForm({ ...form, line1: e.target.value })}
                />
                <div className="field-row">
                  <input
                    className="field"
                    type="text"
                    placeholder="CITY"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                  <input
                    className="field"
                    type="text"
                    placeholder="STATE"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />
                </div>
                <div className="field-row">
                  <input
                    className="field"
                    type="text"
                    placeholder="POSTAL"
                    required
                    value={form.postalCode}
                    onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  />
                  <input
                    className="field"
                    type="text"
                    placeholder="COUNTRY (US)"
                    maxLength={2}
                    required
                    value={form.countryCode}
                    onChange={(e) =>
                      setForm({ ...form, countryCode: e.target.value.toUpperCase() })
                    }
                  />
                </div>

                {error && <div className="form-err">{error}</div>}

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setMode("inspect")}
                  >
                    <svg className="g"><use href="#ezpz-diamond" /></svg>
                    BACK
                    <svg className="g"><use href="#ezpz-diamond" /></svg>
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                  >
                    <svg className="g"><use href="#ezpz-diamond" /></svg>
                    {submitting ? "SENDING" : "CONFIRM"}
                    <svg className="g"><use href="#ezpz-diamond" /></svg>
                  </button>
                </div>
              </form>
            )}

            {mode === "done" && (
              <div className="order-done">
                <div className="lot-no">{orderMsg}</div>
                <div className="order-ref">{orderRef}</div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onClose}
                >
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                  CLOSE
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
