import { NextResponse } from "next/server";
import { buildMatchingOrder, createSalesOrder } from "@/lib/engine";
import { WorkflowSchema } from "@/lib/schema";
import { mutateState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  try {
    const result = await mutateState((state) => {
      const ruleId = typeof body?.ruleId === "string" ? body.ruleId : "";
      const rule = ruleId ? state.rules.find((r) => r.id === ruleId) : null;
      const workflow = rule ?? WorkflowSchema.parse(body?.workflow);
      const input = buildMatchingOrder(state, workflow);
      return createSalesOrder(state, input);
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not run a matching order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
