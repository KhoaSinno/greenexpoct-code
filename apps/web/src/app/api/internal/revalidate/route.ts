import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { clearLocalL1Cache } from "@greenexpo/db/redis";

export async function POST(req: NextRequest) {
  const expected = process.env.REVALIDATE_SECRET?.trim();
  const provided = req.headers.get("x-revalidate-secret")?.trim();

  if (!expected || !provided || provided !== expected) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  clearLocalL1Cache("ctge:");

  const body = (await req.json().catch(() => ({}))) as { paths?: string[] };
  const paths = Array.isArray(body.paths) && body.paths.length > 0 ? body.paths : ["/"];

  for (const p of paths) {
    if (typeof p === "string" && p.startsWith("/")) {
      revalidatePath(p);
    }
  }

  return NextResponse.json({ ok: true, revalidated: paths });
}
