import { browserGetState, browserMutateState, browserResetState } from "./browser-store";
import { compilePlainEnglish } from "./compile-client";
import { dryRun, buildMatchingOrder, createSalesOrder, decideApproval } from "./engine";
import { handleMcpRpcWithBackend } from "./mcp-core";
import { isStaticErp } from "./runtime";
import { CompileRequestSchema, OrderInputSchema, WorkflowSchema } from "./schema";
import type {
  DryRunResult,
  ErpState,
  MutationResult,
  OrderInput,
  Rule,
  Workflow,
} from "./types";

export async function fetchState(): Promise<ErpState> {
  if (isStaticErp()) return browserGetState();
  const response = await fetch("/api/state");
  if (!response.ok) throw new Error("Could not load the books");
  return (await response.json()) as ErpState;
}

export async function compileText(text: string): Promise<Workflow> {
  const parsed = CompileRequestSchema.safeParse({ text });
  if (!parsed.success) throw new Error("Type a business rule in a sentence or two.");
  const compiled = await compilePlainEnglish(parsed.data.text);
  return compiled.workflow;
}

export async function saveRule(workflow: Workflow, enabled: boolean): Promise<Rule> {
  const valid = WorkflowSchema.parse(workflow);
  if (isStaticErp()) {
    return browserMutateState((state) => upsertRule(state, valid, enabled));
  }
  const response = await fetch("/api/rules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workflow: valid, enabled }),
  });
  const data = (await response.json()) as { rule?: Rule; error?: string };
  if (!response.ok || !data.rule) throw new Error(data.error ?? "Could not save");
  return data.rule;
}

export async function toggleRule(id: string, enabled: boolean): Promise<void> {
  if (isStaticErp()) {
    await browserMutateState((state) => {
      const found = state.rules.find((rule) => rule.id === id);
      if (!found) throw new Error("Rule not found");
      found.enabled = enabled;
    });
    return;
  }
  const response = await fetch(`/api/rules/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  if (!response.ok) throw new Error("Could not update the rule");
}

export async function deleteRule(id: string): Promise<void> {
  if (isStaticErp()) {
    await browserMutateState((state) => {
      state.rules = state.rules.filter((rule) => rule.id !== id);
    });
    return;
  }
  const response = await fetch(`/api/rules/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Could not delete the rule");
}

export async function runDryRun(workflow: Workflow): Promise<DryRunResult> {
  const valid = WorkflowSchema.parse(workflow);
  if (isStaticErp()) {
    const state = await browserGetState();
    return dryRun(state, valid);
  }
  const response = await fetch("/api/dry-run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workflow: valid }),
  });
  const data = (await response.json()) as DryRunResult & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Could not dry-run that rule");
  return data;
}

export async function placeOrder(input: OrderInput): Promise<MutationResult> {
  const valid = OrderInputSchema.parse(input);
  if (isStaticErp()) {
    return browserMutateState((state) => createSalesOrder(state, valid));
  }
  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(valid),
  });
  const data = (await response.json()) as MutationResult & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Could not place the order");
  return data;
}

export async function fireMatchingOrder(ruleId: string): Promise<MutationResult> {
  if (isStaticErp()) {
    return browserMutateState((state) => {
      const rule = state.rules.find((item) => item.id === ruleId);
      if (!rule) throw new Error("Rule not found");
      return createSalesOrder(state, buildMatchingOrder(state, rule));
    });
  }
  const response = await fetch("/api/magic-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ruleId }),
  });
  const data = (await response.json()) as MutationResult & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Could not run the order");
  return data;
}

export async function decideApprovalRequest(
  id: string,
  decision: "approve" | "reject",
): Promise<MutationResult> {
  if (isStaticErp()) {
    return browserMutateState((state) => decideApproval(state, id, decision));
  }
  const response = await fetch(`/api/approvals/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision }),
  });
  const data = (await response.json()) as MutationResult & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Could not update sign-off");
  return data;
}

export async function resetDemoData(): Promise<ErpState> {
  if (isStaticErp()) return browserResetState();
  const response = await fetch("/api/reset", { method: "POST" });
  const data = (await response.json()) as { state?: ErpState };
  if (!response.ok || !data.state) throw new Error("Could not reset demo data");
  return data.state;
}

export async function mcpRpc(body: unknown): Promise<unknown> {
  if (isStaticErp()) {
    const handled = await handleMcpRpcWithBackend(body, {
      getState: browserGetState,
      mutateState: browserMutateState,
      compile: async (text) => {
        const workflow = await compileText(text);
        return { workflow, source: "deterministic" };
      },
    });
    return handled.payload;
  }
  const response = await fetch("/api/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
}

function upsertRule(state: ErpState, workflow: Workflow, enabled: boolean): Rule {
  const existing = state.rules.find((item) => item.naturalLanguage === workflow.naturalLanguage);
  if (existing) {
    existing.enabled = enabled;
    existing.name = workflow.name;
    existing.trigger = workflow.trigger;
    existing.conditions = workflow.conditions;
    existing.actions = workflow.actions;
    return existing;
  }
  state.counters.rule += 1;
  const saved: Rule = {
    ...workflow,
    id: `rule_${String(state.counters.rule).padStart(4, "0")}`,
    enabled,
    createdAt: new Date().toISOString(),
  };
  state.rules.unshift(saved);
  return saved;
}
