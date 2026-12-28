import { NextResponse } from "next/server";
import { dryRun } from "@/lib/engine";
import { WorkflowSchema } from "@/lib/schema";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const workflow = WorkflowSchema.safeParse(body?.workflow ?? body);
  if (!workflow.success) {
    return NextResponse.json({ error: "Compile a rule before dry-running it." }, { status: 400 });
  }
  const state = await getState();
  return NextResponse.json(dryRun(state, workflow.data));
}
