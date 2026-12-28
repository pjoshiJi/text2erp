import { NextResponse } from "next/server";
import { compileRule } from "@/lib/compiler";
import { CompileRequestSchema, WorkflowSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = CompileRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Type a business rule in a sentence or two." }, { status: 400 });
  }
  const compiled = compileRule(parsed.data.text);
  const workflow = WorkflowSchema.parse(compiled.workflow);
  return NextResponse.json({ workflow, source: compiled.source });
}
