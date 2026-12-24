import { NextRequest, NextResponse } from "next/server";
import { clearAdminSessionCookie, verifyCsrf } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (!verifyCsrf(req)) {
    return NextResponse.json({ error: "CSRF validation failed." }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  clearAdminSessionCookie(res);
  return res;
}
