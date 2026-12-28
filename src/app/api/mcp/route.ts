import { NextResponse } from "next/server";
import { handleMcpRpc, mcpInfo } from "@/lib/mcp";

export const dynamic = "force-dynamic";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: cors });
}

export async function GET() {
  return NextResponse.json(mcpInfo(), { headers: cors });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (body == null) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400, headers: cors },
    );
  }
  const handled = await handleMcpRpc(body);
  if (handled.payload == null) {
    return new NextResponse(null, { status: 202, headers: cors });
  }
  return NextResponse.json(handled.payload, { status: handled.status, headers: cors });
}
