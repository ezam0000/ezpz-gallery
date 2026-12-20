import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim() : "";

    if (!name || !email || !email.includes("@") || !note) {
      return NextResponse.json({ ok: false, error: "Complete all fields." }, { status: 400 });
    }

    const ref = `INQ-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    return NextResponse.json({ ok: true, ref, message: "INQUIRY RECEIVED" }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to submit." }, { status: 500 });
  }
}
