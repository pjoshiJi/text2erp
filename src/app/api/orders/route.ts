import { NextResponse } from "next/server";
import { createSalesOrder } from "@/lib/engine";
import { OrderInputSchema } from "@/lib/schema";
import { mutateState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = OrderInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Pick a customer, at least one product, and a quantity." }, { status: 400 });
  }
  try {
    const result = await mutateState((state) => createSalesOrder(state, parsed.data));
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create the order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
