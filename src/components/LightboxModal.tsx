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
        <div className="vw-main">
          <div className="vw-art" onClick={onClose}>
            <img src={lot.image} alt={lot.title} onClick={(e) => e.stopPropagation()} />
          </div>

          <div className="vw-dock" onClick={(e) => e.stopPropagation()}>
            <div className="vw-title-row">
              <span className="vw-lot">{lot.lotCode}</span>
              <span className="vw-dot" aria-hidden="true">·</span>
              <h2 className="vw-title">
                <LotTitle lot={lot} />
              </h2>
            </div>

            <div className="vw-sizes" role="radiogroup" aria-label="Print size">
              {PRINT_SIZES.map((sz) => {
                const active = sz.id === selectedSize.id;
                const price = formatPrice(sz.priceUsd);
                return (
                  <button
                    key={sz.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`vw-pill ${active ? "is-active" : ""}`}
                    onClick={() => setSelectedSize(sz)}
                  >
                    <span>{sz.label}</span>
                    {price && <span className="vw-pill-price">{price}</span>}
                  </button>
                );
              })}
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
                  <div className="order-summary">
                    <span>{selectedSize.label}</span>
                    {formattedPrice && <span>{formattedPrice}</span>}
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
