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
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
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
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Inquire"
      onClick={onClose}
    >
      <div className="inquire-box" onClick={(e) => e.stopPropagation()}>
        <svg className="bracket b-tl"><use href="#ezpz-bracket" /></svg>
        <svg className="bracket b-tr"><use href="#ezpz-bracket" /></svg>
        <svg className="bracket b-bl"><use href="#ezpz-bracket" /></svg>
        <svg className="bracket b-br"><use href="#ezpz-bracket" /></svg>

        <div className="lb-top">
          <img className="chop-sm" src="/assets/ezpz-chop-ink.png" alt="EZPZ" />
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <svg width="16" height="16"><use href="#ezpz-close" /></svg>
          </button>
        </div>

        {refCode ? (
          <div className="order-done" style={{ padding: "24px 0 8px" }}>
            <div className="lot-no">INQUIRY RECEIVED</div>
            <div className="order-ref">{refCode}</div>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              <svg className="g"><use href="#ezpz-diamond" /></svg>
              CLOSE
              <svg className="g"><use href="#ezpz-diamond" /></svg>
            </button>
          </div>
        ) : (
          <form className="order-form" onSubmit={handleSubmit}>
            <input
              className="field"
              type="text"
              placeholder="NAME"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="field"
              type="email"
              placeholder="EMAIL"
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
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <svg className="g"><use href="#ezpz-diamond" /></svg>
              {submitting ? "SENDING" : "SEND"}
              <svg className="g"><use href="#ezpz-diamond" /></svg>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
