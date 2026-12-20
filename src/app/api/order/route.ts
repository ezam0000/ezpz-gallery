import { NextRequest, NextResponse } from "next/server";
import { getLotById } from "@/lib/lots";
import { getPrintSize } from "@/lib/pricing";
import { submitPodOrder } from "@/lib/pod";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const lotId = typeof body.lotId === "string" ? body.lotId : "";
    const sizeId = typeof body.sizeId === "string" ? body.sizeId : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const line1 = typeof body.line1 === "string" ? body.line1.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";
    const state = typeof body.state === "string" ? body.state.trim() : "";
    const postalCode = typeof body.postalCode === "string" ? body.postalCode.trim() : "";
    const countryCode = typeof body.countryCode === "string" ? body.countryCode.trim() || "US" : "US";

    const lot = getLotById(lotId);
    const size = getPrintSize(sizeId || "18x24");

    if (!lot || !size) {
      return NextResponse.json({ ok: false, error: "Invalid lot or size." }, { status: 400 });
    }
    if (!name || !email || !email.includes("@") || !line1 || !city || !postalCode) {
      return NextResponse.json({ ok: false, error: "Complete all required shipping fields." }, { status: 400 });
    }

    const originUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      req.headers.get("origin") ||
      `https://${req.headers.get("host") || "ezpz-gallery.vercel.app"}`;

    const result = await submitPodOrder({
      lot,
      size,
      shipping: { name, email, line1, city, state, postalCode, countryCode },
      originUrl,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
