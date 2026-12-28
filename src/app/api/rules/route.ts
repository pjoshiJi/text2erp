import { NextResponse } from "next/server";
import { WorkflowSchema } from "@/lib/schema";
import { mutateState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const workflow = WorkflowSchema.safeParse(body?.workflow ?? body);
  if (!workflow.success) {
    return NextResponse.json({ error: "That rule could not be saved." }, { status: 400 });
  }
  const enabled = body?.enabled !== false;
  const rule = await mutateState((state) => {
    const existing = state.rules.find((item) => item.naturalLanguage === workflow.data.naturalLanguage);
    if (existing) {
      existing.enabled = enabled;
      existing.name = workflow.data.name;
      existing.trigger = workflow.data.trigger;
      existing.conditions = workflow.data.conditions;
      existing.actions = workflow.data.actions;
      return existing;
    }
    state.counters.rule += 1;
    const saved = {
      ...workflow.data,
      id: `rule_${String(state.counters.rule).padStart(4, "0")}`,
      enabled,
      createdAt: new Date().toISOString(),
    };
    state.rules.unshift(saved);
    return saved;
  });
  return NextResponse.json({ rule });
}
