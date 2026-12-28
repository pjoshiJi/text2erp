import { NextResponse } from "next/server";
import { pingDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await pingDb();
    return NextResponse.json({ ok: true, service: "Text2ERP" });
  } catch {
    return NextResponse.json({ ok: false, service: "Text2ERP" }, { status: 500 });
  }
}
