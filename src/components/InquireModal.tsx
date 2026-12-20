"use client";

import { useEffect, useState } from "react";

export function InquireModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);

  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    const prevBody = body.style.overflow;
    const prevHtml = html.style.overflow;
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      body.style.overflow = prevBody;
      html.style.overflow = prevHtml;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/inquire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, note }),
      });
      const data = (await res.json()) as { ok?: boolean; ref?: string; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to send.");
      } else {
        setRefCode(data.ref || "INQ");
      }
    } catch {
      setError("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Inquire"
      onClick={onClose}
    >
      <header className="vw-top" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="vw-back" onClick={onClose} aria-label="Back to gallery">
          <span aria-hidden="true">←</span>
          <span className="vw-back-short">BACK</span>
          <span className="vw-back-long">BACK TO GALLERY</span>
        </button>
        <img className="chop-sm" src="/assets/ezpz-chop-ink.png" alt="EZPZ" />
        <button type="button" className="vw-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      <div className="vw-sheet" onClick={onClose}>
        <div className="vw-sheet-inner" onClick={(e) => e.stopPropagation()}>
          {refCode ? (
            <div className="order-done vw-done">
              <div className="lot-no">INQUIRY RECEIVED</div>
              <div className="order-ref">{refCode}</div>
              <button type="button" className="btn btn-sm" onClick={onClose}>
                <svg className="g"><use href="#ezpz-diamond" /></svg>
                BACK TO GALLERY
                <svg className="g"><use href="#ezpz-diamond" /></svg>
              </button>
            </div>
          ) : (
            <>
              <div className="vw-title-row">
                <h2 className="vw-title">inquire</h2>
              </div>
              <form className="order-form" onSubmit={handleSubmit}>
                <input
                  className="field"
                  type="text"
                  placeholder="NAME"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  className="field"
                  type="email"
                  placeholder="EMAIL"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <textarea
                  className="field field-area"
                  placeholder="LOT / EDITION / NOTE"
                  rows={4}
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                {error && <div className="form-err">{error}</div>}
                <button type="submit" className="btn btn-primary vw-order-btn" disabled={submitting}>
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                  {submitting ? "SENDING" : "SEND"}
                  <svg className="g"><use href="#ezpz-diamond" /></svg>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
