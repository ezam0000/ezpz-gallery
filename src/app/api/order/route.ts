export function POST() {
  return Response.json(
    { ok: false, error: "Print orders are closed." },
    { status: 410, headers: { "Cache-Control": "no-store" } }
  );
}
