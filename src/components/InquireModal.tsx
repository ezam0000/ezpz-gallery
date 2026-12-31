"use client";

import { useEffect, useState } from "react";
import type { Lot } from "@/lib/lots";

export function InquireModal({ lot, onClose }: { lot?: Lot; onClose: () => void }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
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

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/inquire", { cache: "no-store", signal: controller.signal })
      .then(async response => setReady(response.ok && (await response.json()).available === true))
      .catch(() => { if (!controller.signal.aborted) setReady(false); });
    return () => controller.abort();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const website = new FormData(e.currentTarget as HTMLFormElement).get("website");
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/inquire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, note, website, lotId: lot?.id }),
      });
      const data = (await res.json()) as { ok?: boolean; ref?: string; confirmationSent?: boolean; error?: string };
      if (!res.ok || !data.ok || !data.ref) {
        setError(data.error || "Unable to send.");
      } else {
        setConfirmationSent(data.confirmationSent === true);
        setRefCode(data.ref);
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
      aria-label="Enquire"
      onClick={onClose}
    >
      <header className="vw-top" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="vw-back" onClick={onClose} aria-label={lot ? "Back to artwork" : "Back to gallery"}>
          <span aria-hidden="true">←</span>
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
              <div className="lot-no">ENQUIRY SENT</div>
              <div className="order-ref">{refCode}</div>
              {!confirmationSent && <p role="status">We received your enquiry. Please keep this reference as we couldn’t send a confirmation email.</p>}
              <button type="button" className="btn btn-sm" onClick={onClose}>
                {lot ? "BACK TO ART" : "BACK TO GALLERY"}
              </button>
            </div>
          ) : (
            <>
              <div className="vw-title-row">
                {lot && <span className="vw-lot">{lot.lotCode}</span>}
                <h2 className="vw-title">{lot?.title ?? "enquire"}</h2>
              </div>
              {!ready ? (
                <p role="status" className="enquiry-status">
                  {ready === null ? "Loading…" : "Enquiries are temporarily on hold."}
                </p>
              ) : (
              <form className="order-form" onSubmit={handleSubmit}>
                <input hidden name="website" tabIndex={-1} autoComplete="off" />
                <input
                  className="field"
                  type="text"
                  aria-label="Name" maxLength={120} placeholder="NAME"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  className="field"
                  type="email"
                  aria-label="Email" maxLength={254} placeholder="EMAIL"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <textarea
                  className="field field-area"
                  aria-label="Message" maxLength={2000} placeholder="MESSAGE"
                  rows={4}
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                {error && <div role="alert" className="form-err">{error}</div>}
                <button type="submit" className="btn btn-primary vw-order-btn" disabled={submitting}>
                  {submitting ? "SENDING" : "SEND"}
                </button>
              </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
