import { purgeExpired } from "@/lib/cases";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return new Response("Forbidden", { status: 403 });
  }
  const purged = await purgeExpired();
  return Response.json({ purged, ts: new Date().toISOString() });
}
