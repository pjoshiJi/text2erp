import { NextResponse } from "next/server";
import { RuleToggleSchema } from "@/lib/schema";
import { mutateState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = RuleToggleSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Send enabled true or false." }, { status: 400 });
  const rule = await mutateState((state) => {
    const found = state.rules.find((r) => r.id === id);
    if (!found) throw new Error("Rule not found");
    found.enabled = parsed.data.enabled;
    return found;
  }).catch(() => null);
  if (!rule) return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  return NextResponse.json({ rule });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const ok = await mutateState((state) => {
    const before = state.rules.length;
    state.rules = state.rules.filter((r) => r.id !== id);
    return state.rules.length < before;
  });
  if (!ok) return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
