export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    ok: true,
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
    ts: new Date().toISOString(),
  });
}
