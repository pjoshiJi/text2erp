import { compileRule } from "./compiler";
import { buildMatchingOrder, createSalesOrder, decideApproval } from "./engine";
import { OrderInputSchema, WorkflowSchema } from "./schema";
import type { CompileResult, ErpState, OrderInput } from "./types";

type JsonRpcId = string | number | null;

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: Record<string, unknown>;
};

export type McpBackend = {
  getState: () => Promise<ErpState>;
  mutateState: <T>(fn: (state: ErpState) => T | Promise<T>) => Promise<T>;
  compile?: (text: string) => Promise<CompileResult> | CompileResult;
};

export const MCP_TOOLS = [
  {
    name: "list_workflow_rules",
    description: "List the business rules currently saved in Text2ERP, including whether each one is live.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "create_rule_from_text",
    description: "Compile a plain-English business rule, save it, and turn it on.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "The rule in plain English" },
        enable: { type: "boolean", description: "Turn the rule on after saving. Defaults to true." },
      },
      required: ["text"],
      additionalProperties: false,
    },
  },
  {
    name: "simulate_sales_order",
    description: "Create a sales order and run it through the live workflow engine.",
    inputSchema: {
      type: "object",
      properties: {
        customerId: { type: "string" },
        discountPct: { type: "number" },
        lines: {
          type: "array",
          items: {
            type: "object",
            properties: { productId: { type: "string" }, qty: { type: "number" } },
            required: ["productId", "qty"],
          },
        },
        matchingRuleId: {
          type: "string",
          description: "If set, ignore the other fields and fire a realistic order that matches this rule.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_inventory_status",
    description: "Show current stock on hand, reserved stock, and reorder points.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "list_pending_approvals",
    description: "List orders waiting for Finance, Ops, or Management sign-off.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "decide_approval",
    description: "Approve or reject a held order.",
    inputSchema: {
      type: "object",
      properties: {
        approvalId: { type: "string" },
        decision: { type: "string", enum: ["approve", "reject"] },
      },
      required: ["approvalId", "decision"],
      additionalProperties: false,
    },
  },
  {
    name: "get_execution_log",
    description: "Read the plain-English audit trail of rules that recently ran.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number" } },
      additionalProperties: false,
    },
  },
] as const;

export async function handleMcpRpcWithBackend(
  body: unknown,
  backend: McpBackend,
): Promise<{ status: number; payload: unknown }> {
  if (Array.isArray(body)) {
    const replies = [];
    for (const item of body.slice(0, 10)) {
      const reply = await handleOne(item, backend);
      if (reply) replies.push(reply);
    }
    return { status: 200, payload: replies };
  }
  const reply = await handleOne(body, backend);
  if (!reply) return { status: 202, payload: null };
  return { status: 200, payload: reply };
}

async function handleOne(body: unknown, backend: McpBackend): Promise<Record<string, unknown> | null> {
  const req = (body ?? {}) as JsonRpcRequest;
  const id = req.id ?? null;
  const method = req.method ?? "";
  if (req.jsonrpc && req.jsonrpc !== "2.0") {
    return error(id, -32600, "Expected JSON-RPC 2.0");
  }
  if (!method) return error(id, -32600, "Missing method");
  if (method.startsWith("notifications/")) return null;

  try {
    if (method === "initialize") {
      return result(id, {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "Text2ERP", version: "1.0.0" },
        instructions:
          "Text2ERP lets you list rules, create a rule from plain English, simulate a sales order, check stock, decide approvals, and read the audit log.",
      });
    }
    if (method === "ping") return result(id, {});
    if (method === "tools/list") return result(id, { tools: MCP_TOOLS });
    if (method === "tools/call") {
      const name = String(req.params?.name ?? "");
      const args = (req.params?.arguments ?? {}) as Record<string, unknown>;
      const output = await callTool(name, args, backend);
      return result(id, {
        content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      });
    }
    return error(id, -32601, `Unknown method ${method}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tool failed";
    return error(id, -32000, message);
  }
}

async function callTool(name: string, args: Record<string, unknown>, backend: McpBackend): Promise<unknown> {
  switch (name) {
    case "list_workflow_rules": {
      const state = await backend.getState();
      return {
        rules: state.rules.map((rule) => ({
          id: rule.id,
          name: rule.name,
          live: rule.enabled,
          text: rule.naturalLanguage,
          when: rule.trigger,
          checks: rule.conditions,
          actions: rule.actions,
        })),
      };
    }
    case "create_rule_from_text": {
      const text = String(args.text ?? "").trim();
      if (text.length < 3 || text.length > 500) throw new Error("Rule text must be 3 to 500 characters");
      const compiled = await (backend.compile ?? compileRule)(text);
      const workflow = WorkflowSchema.parse(compiled.workflow);
      const enable = args.enable !== false;
      const rule = await backend.mutateState((state) => {
        const existing = state.rules.find((item) => item.naturalLanguage === workflow.naturalLanguage);
        if (existing) {
          existing.enabled = enable;
          existing.conditions = workflow.conditions;
          existing.actions = workflow.actions;
          existing.trigger = workflow.trigger;
          existing.name = workflow.name;
          return existing;
        }
        state.counters.rule += 1;
        const saved = {
          ...workflow,
          id: `rule_${String(state.counters.rule).padStart(4, "0")}`,
          enabled: enable,
          createdAt: new Date().toISOString(),
        };
        state.rules.unshift(saved);
        return saved;
      });
      return { rule, source: compiled.source };
    }
    case "simulate_sales_order": {
      const matchingRuleId = typeof args.matchingRuleId === "string" ? args.matchingRuleId : "";
      const outcome = await backend.mutateState((state) => {
        let input: OrderInput;
        if (matchingRuleId) {
          const rule = state.rules.find((r) => r.id === matchingRuleId);
          if (!rule) throw new Error("Rule not found");
          input = buildMatchingOrder(state, rule);
        } else {
          input = OrderInputSchema.parse({
            customerId: args.customerId,
            discountPct: Number(args.discountPct ?? 0),
            lines: args.lines,
          });
        }
        return createSalesOrder(state, input);
      });
      return {
        message: outcome.message,
        order: outcome.order,
        traces: outcome.traces,
      };
    }
    case "get_inventory_status": {
      const state = await backend.getState();
      return {
        products: state.products.map((p) => ({
          sku: p.sku,
          name: p.name,
          onHand: p.stockOnHand,
          reserved: p.stockReserved,
          available: Math.max(0, p.stockOnHand - p.stockReserved),
          reorderPoint: p.reorderPoint,
          low: p.stockOnHand < p.reorderPoint,
        })),
      };
    }
    case "list_pending_approvals": {
      const state = await backend.getState();
      return { approvals: state.approvals.filter((a) => a.status === "pending") };
    }
    case "decide_approval": {
      const approvalId = String(args.approvalId ?? "");
      const decision = args.decision === "reject" ? "reject" : args.decision === "approve" ? "approve" : null;
      if (!approvalId || !decision) throw new Error("approvalId and decision are required");
      const outcome = await backend.mutateState((state) => decideApproval(state, approvalId, decision));
      return { message: outcome.message, order: outcome.order };
    }
    case "get_execution_log": {
      const limit = Math.min(40, Math.max(1, Number(args.limit ?? 12)));
      const state = await backend.getState();
      return { logs: state.logs.slice(0, limit) };
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

function result(id: JsonRpcId, value: unknown): Record<string, unknown> {
  return { jsonrpc: "2.0", id, result: value };
}

function error(id: JsonRpcId, code: number, message: string): Record<string, unknown> {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

export function mcpInfo() {
  return {
    name: "Text2ERP",
    transport: "streamable-http",
    protocol: "JSON-RPC 2.0",
    endpoint: "/api/mcp",
    methods: ["initialize", "tools/list", "tools/call", "ping"],
    tools: MCP_TOOLS.map((tool) => tool.name),
    docs: { openapi: "/api/openapi.json", llms: "/llms.txt" },
  };
}
