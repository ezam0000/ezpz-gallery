import { enquiryReceipt } from "@/lib/enquiryReceipt";
import { getLotById } from "@/lib/lots";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const json = (data: object, status = 200) => Response.json(data, { headers, status });
const fail = (status = 503) => json({ ok: false, error: "Unable to send. Please try again later." }, status);
const configured = () => Boolean(process.env.ENQUIRY_TO && process.env.ENQUIRY_FROM && process.env.RESEND_API_KEY);
const recent = new Map<string, number>();

export function GET() {
  return json({ available: configured() });
}

export async function POST(req: Request) {
  if (!configured()) return fail();
  if (req.headers.get("origin") !== new URL(req.url).origin) return fail(403);
  if (!req.headers.get("content-type")?.startsWith("application/json")) return fail(415);
  if (Number(req.headers.get("content-length")) > 12288) return fail(413);

  const raw = await req.text();
  if (raw.length > 12288) return fail(413);
  let data;
  try { data = JSON.parse(raw); } catch { return fail(400); }
  const clean = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const name = clean(data?.name);
  const email = clean(data?.email);
  const note = clean(data?.note);
  const lot = getLotById(clean(data?.lotId));
  if (!name || name.length > 120 || /[\r\n]/.test(name) ||
    !/^[a-z0-9_+.%\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/i.test(email) || email.length > 254 ||
    !note || note.length > 2000 || (data?.lotId && !lot) || data?.website) {
    return json({ ok: false, error: "Check your name, email and message." }, 400);
  }

  // Best-effort burst protection for this function instance. No persistent visitor logs.
  const now = Date.now();
  for (const [key, expiry] of recent) if (expiry <= now) recent.delete(key);
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  if (recent.has(ip) || recent.size >= 100) return fail(429);
  recent.set(ip, now + 15000);

  const ref = "EZ-" + crypto.randomUUID().slice(0, 8).toUpperCase();
  const title = lot ? lot.lotCode + " · " + lot.title : "General enquiry";
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        from: process.env.ENQUIRY_FROM,
        to: [process.env.ENQUIRY_TO],
        reply_to: email,
        subject: "EZPZ Gallery — " + title + " [" + ref + "]",
        text: [title, lot ? new URL("/?lot=" + lot.id, req.url).href : "", "", name, email, "", note].join("\n"),
      }),
    });
    if (!result.ok) {
      console.warn("Enquiry delivery declined", result.status);
      return fail();
    }
    if (!(await result.json()).id) return fail();
    // The gallery already has the enquiry. Never prompt the visitor to resubmit
    // a delivered enquiry when the separate receipt fails.
    let confirmationSent = false;
    try {
      const receipt = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.RESEND_API_KEY,
          "Content-Type": "application/json",
          "Idempotency-Key": "receipt-" + ref,
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          from: process.env.ENQUIRY_FROM,
          to: [email],
          ...enquiryReceipt(lot, ref),
        }),
      });
      confirmationSent = receipt.ok && Boolean((await receipt.json()).id);
      if (!confirmationSent) console.warn("Receipt declined", receipt.status, ref);
    } catch {
      console.warn("Receipt unavailable", ref);
    }
    return json({ ok: true, ref, confirmationSent });
  } catch { return fail(); }
}
