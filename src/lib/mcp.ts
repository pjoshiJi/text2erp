import { handleMcpRpcWithBackend, mcpInfo } from "./mcp-core";
import { getState, mutateState } from "./store";

export { mcpInfo };

export async function handleMcpRpc(body: unknown): Promise<{ status: number; payload: unknown }> {
  return handleMcpRpcWithBackend(body, { getState, mutateState });
}
