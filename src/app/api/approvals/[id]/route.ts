import { NextResponse } from "next/server";
import { decideApproval } from "@/lib/engine";
import { ApprovalDecisionSchema } from "@/lib/schema";
import { mutateState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = ApprovalDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 });
  }
  try {
    const result = await mutateState((state) => decideApproval(state, id, parsed.data.decision));
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the approval";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
