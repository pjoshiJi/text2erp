"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Boxes,
  ClipboardList,
  Factory,
  PlugZap,
  RotateCcw,
  ScrollText,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import {
  compileText,
  decideApprovalRequest,
  deleteRule as deleteRuleRequest,
  fetchState,
  fireMatchingOrder,
  placeOrder,
  resetDemoData,
  runDryRun,
  saveRule as saveRuleRequest,
  toggleRule as toggleRuleRequest,
} from "@/lib/client-api";
import { hasByokKey, readByok } from "@/lib/byok";
import { EXAMPLE_RULES } from "@/lib/compiler";
import { availableStock, formatINR, formatINRFull, formatTime, humanStatus } from "@/lib/format";
import type {
  DryRunResult,
  ErpState,
  MutationResult,
  Rule,
  Workflow,
} from "@/lib/types";
import { AnimatedNumber } from "./AnimatedNumber";
import { ByokModal } from "./ByokModal";
import { McpModal } from "./McpModal";
import { Tour } from "./Tour";
import { WorkflowCanvas } from "./WorkflowCanvas";

type Tab = "studio" | "sales" | "stock" | "approvals" | "purchases" | "activity";

const TABS: Array<{ id: Tab; label: string; icon: typeof Sparkles }> = [
  { id: "studio", label: "Studio", icon: Sparkles },
  { id: "sales", label: "Sales", icon: ShoppingBag },
  { id: "stock", label: "Stock", icon: Boxes },
  { id: "approvals", label: "Sign-off", icon: ClipboardList },
  { id: "purchases", label: "Purchases", icon: Factory },
  { id: "activity", label: "Activity", icon: ScrollText },
];

export function App() {
  const [state, setState] = useState<ErpState | null>(null);
  const [tab, setTab] = useState<Tab>("studio");
  const [text, setText] = useState("");
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [activeRuleId, setActiveRuleId] = useState<string | null>(null);
  const [dry, setDry] = useState<DryRunResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pulseIds, setPulseIds] = useState<string[]>([]);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [byokOpen, setByokOpen] = useState(false);
  const [byokOn, setByokOn] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState(10);
  const [discountPct, setDiscountPct] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const refresh = useCallback(async () => {
    const data = await fetchState();
    setState(data);
    setCustomerId((current) => current || data.customers[0]?.id || "");
    setProductId((current) => current || data.products[0]?.id || "");
  }, []);

  useEffect(() => {
    setByokOn(hasByokKey(readByok()));
    void refresh();
    const id = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const kpis = useMemo(() => {
    if (!state) return null;
    const openOrders = state.orders.filter((o) => o.status !== "DRAFT").length;
    const held = state.orders.filter((o) => o.status === "PENDING_APPROVAL").length;
    const reserved = state.products.reduce((sum, p) => sum + p.stockReserved, 0);
    const pending = state.approvals.filter((a) => a.status === "pending").length;
    return { openOrders, held, reserved, pending };
  }, [state]);

  async function compile(nextText = text) {
    setBusy("compile");
    setNotice(null);
    try {
      const compiled = await compileText(nextText);
      setText(nextText);
      setWorkflow(compiled);
      setActiveRuleId(null);
      setDry(null);
      setJsonOpen(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not read that rule");
    } finally {
      setBusy(null);
    }
  }

  async function saveRule(enable: boolean) {
    if (!workflow) return;
    setBusy("save");
    try {
      const rule = await saveRuleRequest(workflow, enable);
      setActiveRuleId(rule.id);
      await refresh();
      setNotice(enable ? "Rule is live across the company." : "Rule saved and paused.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save");
    } finally {
      setBusy(null);
    }
  }

  async function toggleRule(rule: Rule) {
    await toggleRuleRequest(rule.id, !rule.enabled);
    await refresh();
  }

  async function deleteRule(rule: Rule) {
    await deleteRuleRequest(rule.id);
    if (activeRuleId === rule.id) {
      setActiveRuleId(null);
      setWorkflow(null);
    }
    await refresh();
  }

  async function runDry() {
    if (!workflow) return;
    setBusy("dry");
    try {
      const data = await runDryRun(workflow);
      setDry(data);
      setExpanded(true);
    } finally {
      setBusy(null);
    }
  }

  async function playTrace(result: MutationResult) {
    setState(result.state);
    const ids = result.traces[0]?.nodeIds ?? [];
    setPulseIds([]);
    for (let i = 0; i < ids.length; i += 1) {
      await wait(220);
      setPulseIds(ids.slice(0, i + 1));
    }
    setNotice(result.message);
    window.setTimeout(() => setPulseIds([]), 2400);
  }

  async function magicOrder() {
    if (!workflow && !activeRuleId) return;
    setBusy("magic");
    try {
      let ruleId = activeRuleId;
      if (workflow) {
        const existing = state?.rules.find((rule) => rule.naturalLanguage === workflow.naturalLanguage);
        if (existing) {
          ruleId = existing.id;
          if (!existing.enabled) {
            await toggleRuleRequest(existing.id, true);
          }
        } else {
          const saved = await saveRuleRequest(workflow, true);
          ruleId = saved.id;
        }
        setActiveRuleId(ruleId);
      }
      if (!ruleId) throw new Error("Could not run the order");
      const data = await fireMatchingOrder(ruleId);
      await playTrace(data);
      setTab("studio");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not run the order");
    } finally {
      setBusy(null);
    }
  }

  async function submitOrder() {
    setBusy("order");
    try {
      const data = await placeOrder({
        customerId,
        discountPct,
        lines: [{ productId, qty }],
      });
      await playTrace(data);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not place the order");
    } finally {
      setBusy(null);
    }
  }

  async function decide(id: string, decision: "approve" | "reject") {
    setBusy(id);
    try {
      const data = await decideApprovalRequest(id, decision);
      setState(data.state);
      setNotice(data.message);
    } finally {
      setBusy(null);
    }
  }

  async function resetDemo() {
    setBusy("reset");
    const next = await resetDemoData();
    setState(next);
    setWorkflow(null);
    setActiveRuleId(null);
    setDry(null);
    setNotice("Sample company data is back to the opening scene.");
    setBusy(null);
  }

  function inspect(rule: Rule) {
    setWorkflow(rule);
    setText(rule.naturalLanguage);
    setActiveRuleId(rule.id);
    setDry(null);
    setTab("studio");
  }

  if (!state || !kpis) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper text-sm text-muted">
        Opening the books…
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 py-3">
          <div className="mr-auto">
            <p className="text-lg font-semibold tracking-tight">Text2ERP</p>
            <p className="text-xs text-muted">Type a rule. Watch the company follow it.</p>
          </div>
          <button
            type="button"
            onClick={() => setByokOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-white px-3 text-xs font-medium"
          >
            AI Key (BYOK){byokOn ? " · On" : ""}
          </button>
          <button
            type="button"
            onClick={() => setMcpOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-white px-3 text-xs font-medium"
          >
            <PlugZap size={14} />
            Connect AI Agent (MCP)
          </button>
          <button
            type="button"
            onClick={() => void resetDemo()}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-white px-3 text-xs font-medium"
          >
            <RotateCcw size={14} />
            Reset Demo Data
          </button>
        </div>
        <nav className="mx-auto flex max-w-[1280px] gap-1 overflow-x-auto px-3 pb-2">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm"
              >
                {active ? (
                  <motion.span
                    layoutId="tab-pill"
                    className="absolute inset-0 rounded-full bg-ink"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                ) : null}
                <span className={`relative z-10 inline-flex items-center gap-1.5 ${active ? "text-white" : "text-muted"}`}>
                  <Icon size={14} />
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-5">
        <section className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Open orders" value={kpis.openOrders} />
          <Kpi label="Waiting on sign-off" value={kpis.held} />
          <Kpi label="Units reserved" value={kpis.reserved} />
          <Kpi label="Approvals in queue" value={kpis.pending} />
        </section>

        {notice ? (
          <p className="mb-4 rounded-xl border border-line bg-white px-3 py-2 text-sm">{notice}</p>
        ) : null}

        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {tab === "studio" ? (
              <Studio
                text={text}
                setText={setText}
                workflow={workflow}
                compile={compile}
                busy={busy}
                dry={dry}
                runDry={runDry}
                saveRule={saveRule}
                magicOrder={magicOrder}
                pulseIds={pulseIds}
                jsonOpen={jsonOpen}
                setJsonOpen={setJsonOpen}
                rules={state.rules}
                inspect={inspect}
                toggleRule={toggleRule}
                deleteRule={deleteRule}
                expanded={expanded}
                setExpanded={setExpanded}
                drawerOpen={drawerOpen}
                setDrawerOpen={setDrawerOpen}
                state={state}
                customerId={customerId}
                setCustomerId={setCustomerId}
                productId={productId}
                setProductId={setProductId}
                qty={qty}
                setQty={setQty}
                discountPct={discountPct}
                setDiscountPct={setDiscountPct}
                submitOrder={submitOrder}
              />
            ) : null}
            {tab === "sales" ? <Sales state={state} /> : null}
            {tab === "stock" ? <Stock state={state} /> : null}
            {tab === "approvals" ? <Approvals state={state} decide={decide} busy={busy} /> : null}
            {tab === "purchases" ? <Purchases state={state} /> : null}
            {tab === "activity" ? <Activity state={state} /> : null}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="mx-auto max-w-[1280px] px-4 pb-8 text-xs text-muted">
        Sample company data for a live walkthrough. Reset anytime before you present.
      </footer>
      <McpModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
      <ByokModal
        open={byokOpen}
        onClose={() => setByokOpen(false)}
        onChanged={() => setByokOn(hasByokKey(readByok()))}
      />
      <Tour />
    </div>
  );
}

function Studio(props: {
  text: string;
  setText: (v: string) => void;
  workflow: Workflow | null;
  compile: (text?: string) => Promise<void>;
  busy: string | null;
  dry: DryRunResult | null;
  runDry: () => Promise<void>;
  saveRule: (enable: boolean) => Promise<void>;
  magicOrder: () => Promise<void>;
  pulseIds: string[];
  jsonOpen: boolean;
  setJsonOpen: (v: boolean) => void;
  rules: Rule[];
  inspect: (rule: Rule) => void;
  toggleRule: (rule: Rule) => Promise<void>;
  deleteRule: (rule: Rule) => Promise<void>;
  expanded: boolean;
  setExpanded: (v: boolean) => void;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
  state: ErpState;
  customerId: string;
  setCustomerId: (v: string) => void;
  productId: string;
  setProductId: (v: string) => void;
  qty: number;
  setQty: (v: number) => void;
  discountPct: number;
  setDiscountPct: (v: number) => void;
  submitOrder: () => Promise<void>;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgba(24,24,27,0.04)]">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Type any business rule</h1>
          <p className="mt-1 text-sm text-muted">When this happens → Check this → Do this automatically.</p>
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              void props.compile();
            }}
          >
            <input
              value={props.text}
              onChange={(event) => props.setText(event.target.value)}
              placeholder="If a sales order is over ₹5L from a new customer, hold it for Finance approval…"
              className="h-12 flex-1 rounded-xl border border-line bg-paper px-3 text-sm outline-none focus:border-ink"
            />
            <button
              type="submit"
              disabled={props.busy === "compile"}
              className="h-12 rounded-xl bg-accent px-5 text-sm font-medium text-white disabled:opacity-60"
            >
              {props.busy === "compile" ? "Reading…" : "Build the flow"}
            </button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLE_RULES.map((example) => (
              <button
                key={example.id}
                type="button"
                onClick={() => void props.compile(example.text)}
                className="rounded-full border border-line bg-paper px-3 py-1.5 text-left text-xs hover:border-ink"
              >
                {example.label}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-base font-semibold">Live workflow</h2>
            <button
              type="button"
              onClick={() => void props.runDry()}
              disabled={!props.workflow || props.busy === "dry"}
              className="rounded-full border border-line px-3 py-1.5 text-xs disabled:opacity-50"
            >
              Dry-Run
            </button>
            <button
              type="button"
              onClick={() => void props.saveRule(true)}
              disabled={!props.workflow}
              className="rounded-full bg-ink px-3 py-1.5 text-xs text-white disabled:opacity-50"
            >
              Turn on
            </button>
            <button
              type="button"
              onClick={() => void props.magicOrder()}
              disabled={!props.workflow || props.busy === "magic"}
              className="rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              Test with a matching order
            </button>
          </div>
          <WorkflowCanvas workflow={props.workflow} pulseIds={props.pulseIds} />
          {props.workflow ? (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => props.setJsonOpen(!props.jsonOpen)}
                className="text-xs text-muted underline-offset-2 hover:underline"
              >
                {props.jsonOpen ? "Hide Developer JSON" : "Developer JSON"}
              </button>
              {props.jsonOpen ? (
                <pre className="mt-2 overflow-x-auto rounded-xl bg-[#18181b] p-3 font-mono text-[11px] leading-5 text-[#f7f5f0]">
                  {JSON.stringify(props.workflow, null, 2)}
                </pre>
              ) : null}
            </div>
          ) : null}
          {props.dry ? (
            <div className="mt-4 rounded-xl border border-line bg-paper p-3">
              <p className="text-sm font-medium">{props.dry.summary}</p>
              <button type="button" className="mt-1 text-xs text-muted" onClick={() => props.setExpanded(!props.expanded)}>
                {props.expanded ? "Hide matches" : "Show matches"}
              </button>
              {props.expanded ? (
                <ul className="mt-2 space-y-2">
                  {props.dry.matches.map((match) => (
                    <li key={match.id} className="rounded-lg bg-white px-3 py-2 text-sm">
                      <p className="font-medium">{match.label}</p>
                      <p className="font-mono text-xs text-muted">{match.detail}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="text-base font-semibold">Saved rules</h2>
          <ul className="mt-3 space-y-2">
            {props.rules.map((rule) => (
              <li key={rule.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-start gap-2">
                  <button type="button" onClick={() => props.inspect(rule)} className="mr-auto text-left">
                    <p className="text-sm font-medium">{rule.name}</p>
                    <p className="mt-1 text-xs leading-5 text-muted">{rule.naturalLanguage}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void props.toggleRule(rule)}
                    className={`rounded-full px-2.5 py-1 text-[11px] ${rule.enabled ? "bg-emerald-soft text-emerald" : "bg-paper text-muted"}`}
                  >
                    {rule.enabled ? "Live" : "Paused"}
                  </button>
                  <button type="button" onClick={() => void props.deleteRule(rule)} className="text-[11px] text-muted">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-line bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Try a live order</h2>
            <button type="button" className="text-xs text-muted xl:hidden" onClick={() => props.setDrawerOpen(!props.drawerOpen)}>
              {props.drawerOpen ? "Hide" : "Show"}
            </button>
          </div>
          {props.drawerOpen ? (
            <form
              className="mt-3 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void props.submitOrder();
              }}
            >
              <label className="block text-xs text-muted">
                Customer
                <select
                  value={props.customerId}
                  onChange={(event) => props.setCustomerId(event.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-2 text-sm text-ink"
                >
                  {props.state.customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} · {customer.isNew ? "new" : "repeat"} · {customer.region}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-muted">
                Product
                <select
                  value={props.productId}
                  onChange={(event) => props.setProductId(event.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-2 text-sm text-ink"
                >
                  {props.state.products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.sku} · {product.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs text-muted">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={props.qty}
                    onChange={(event) => props.setQty(Number(event.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-2 font-mono text-sm"
                  />
                </label>
                <label className="block text-xs text-muted">
                  Discount %
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={props.discountPct}
                    onChange={(event) => props.setDiscountPct(Number(event.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-2 font-mono text-sm"
                  />
                </label>
              </div>
              <button type="submit" className="h-10 w-full rounded-xl bg-ink text-sm text-white">
                Place order
              </button>
            </form>
          ) : null}
        </section>
        <LiveSide state={props.state} />
      </aside>
    </div>
  );
}

function LiveSide({ state }: { state: ErpState }) {
  const pending = state.approvals.filter((a) => a.status === "pending").slice(0, 3);
  const low = state.products.filter((p) => p.stockOnHand < p.reorderPoint).slice(0, 3);
  return (
    <>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h3 className="text-sm font-semibold">Waiting on sign-off</h3>
        <ul className="mt-2 space-y-2">
          {pending.length === 0 ? <li className="text-xs text-muted">Nothing waiting.</li> : null}
          {pending.map((item) => (
            <li key={item.id} className="rounded-lg bg-amber-soft px-3 py-2 text-xs leading-5 text-amber">
              {item.reason}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h3 className="text-sm font-semibold">Stock to watch</h3>
        <ul className="mt-2 space-y-2">
          {low.map((product) => (
            <li key={product.id} className="flex justify-between text-xs">
              <span className="font-mono">{product.sku}</span>
              <span>
                {product.stockOnHand} on hand · {product.stockReserved} reserved
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h3 className="text-sm font-semibold">Latest activity</h3>
        <ul className="mt-2 space-y-2">
          {state.logs.slice(0, 4).map((log) => (
            <li key={log.id} className="text-xs leading-5 text-muted">
              {log.sentence}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Sales({ state }: { state: ErpState }) {
  return (
    <div className="space-y-4">
      <Card title="Customers">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="pb-2">Customer</th>
                <th>Tier</th>
                <th>Region</th>
                <th>Credit limit</th>
                <th>Overdue</th>
              </tr>
            </thead>
            <tbody>
              {state.customers.map((customer) => (
                <tr key={customer.id} className="border-t border-line">
                  <td className="py-2">{customer.name}</td>
                  <td>{customer.isNew ? "New buyer" : "Repeat"}</td>
                  <td>{customer.region}</td>
                  <td className="font-mono">{formatINRFull(customer.creditLimit)}</td>
                  <td className="font-mono">{formatINRFull(customer.overdueBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Sales orders">
        <ul className="space-y-2">
          {state.orders.map((order) => (
            <li key={order.id} className="rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-sm">{order.number}</p>
                <p className="text-sm">{order.customerName}</p>
                <StatusPill status={order.status} />
                <p className="ml-auto font-mono text-sm">{formatINR(order.total)}</p>
              </div>
              <p className="mt-1 text-xs text-muted">
                {order.lines.map((line) => `${line.qty} × ${line.sku}`).join(" · ")} · {order.discountPct}% off
              </p>
              {order.holdReason ? <p className="mt-2 text-xs text-amber">{order.holdReason}</p> : null}
              {order.triggeredRuleNames.length ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {order.triggeredRuleNames.map((name) => (
                    <span key={name} className="rounded-full bg-paper px-2 py-0.5 text-[11px]">
                      {name}
                    </span>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Invoices">
        <ul className="space-y-2">
          {state.invoices.map((invoice) => (
            <li key={invoice.id} className="flex flex-wrap justify-between gap-2 border-t border-line py-2 text-sm first:border-0">
              <span className="font-mono">{invoice.number}</span>
              <span>{invoice.customerName}</span>
              <span className="font-mono">{formatINR(invoice.amount)}</span>
              <span className={invoice.status === "overdue" ? "text-accent" : invoice.status === "paid" ? "text-emerald" : "text-amber"}>
                {invoice.status === "paid" ? "Paid" : invoice.status === "overdue" ? "Overdue" : "Unpaid"}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Stock({ state }: { state: ErpState }) {
  return (
    <Card title="Inventory">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs text-muted">
            <tr>
              <th className="pb-2">SKU</th>
              <th>Product</th>
              <th>Price</th>
              <th>On hand</th>
              <th>Reserved</th>
              <th>Available</th>
              <th>Reorder</th>
            </tr>
          </thead>
          <tbody>
            {state.products.map((product) => (
              <tr key={product.id} className="border-t border-line">
                <td className="py-2 font-mono text-xs">{product.sku}</td>
                <td>{product.name}</td>
                <td className="font-mono">{formatINRFull(product.unitPrice)}</td>
                <td className="font-mono">
                  <AnimatedNumber value={product.stockOnHand} />
                </td>
                <td className="font-mono">
                  <AnimatedNumber value={product.stockReserved} />
                </td>
                <td className="font-mono">{availableStock(product.stockOnHand, product.stockReserved)}</td>
                <td className={product.stockOnHand < product.reorderPoint ? "text-accent" : ""}>{product.reorderPoint}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Approvals({
  state,
  decide,
  busy,
}: {
  state: ErpState;
  decide: (id: string, decision: "approve" | "reject") => Promise<void>;
  busy: string | null;
}) {
  return (
    <Card title="Sign-off queue">
      <ul className="space-y-3">
        {state.approvals.map((item) => (
          <li key={item.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-sm">{item.orderNumber}</p>
              <p className="text-sm">{item.customerName}</p>
              <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[11px] text-amber">{item.department}</span>
              <p className="ml-auto font-mono text-sm">{formatINR(item.amount)}</p>
            </div>
            <p className="mt-2 text-sm leading-6">{item.reason}</p>
            {item.status === "pending" ? (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={busy === item.id}
                  onClick={() => void decide(item.id, "approve")}
                  className="rounded-full bg-emerald px-3 py-1.5 text-xs text-white"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busy === item.id}
                  onClick={() => void decide(item.id, "reject")}
                  className="rounded-full border border-line px-3 py-1.5 text-xs"
                >
                  Reject
                </button>
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted">{item.status === "approved" ? "Approved" : "Rejected"}</p>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Purchases({ state }: { state: ErpState }) {
  return (
    <Card title="Purchase orders">
      <ul className="space-y-2">
        {state.purchaseOrders.map((po) => (
          <li key={po.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="font-mono">{po.number}</span>
              <span>{po.productName}</span>
              <span className="font-mono">{po.sku}</span>
              <span className="ml-auto">{po.qty} units</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              {po.vendor} · {po.status === "DRAFT" ? "Draft" : "Sent"} · {po.reason}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Activity({ state }: { state: ErpState }) {
  return (
    <Card title="What happened, in plain English">
      <ul className="space-y-3">
        {state.logs.map((log) => (
          <li key={log.id} className="rounded-xl border border-line p-3">
            <p className="text-sm leading-6">{log.sentence}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-muted">{formatTime(log.timestamp)}</span>
              {log.modules.map((mod) => (
                <span key={mod} className="rounded-full bg-paper px-2 py-0.5 text-[11px]">
                  {mod}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">
        <AnimatedNumber value={value} />
      </p>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function StatusPill({ status }: { status: ErpState["orders"][number]["status"] }) {
  const tone =
    status === "CONFIRMED"
      ? "bg-emerald-soft text-emerald"
      : status === "PENDING_APPROVAL"
        ? "bg-amber-soft text-amber"
        : status === "BLOCKED"
          ? "bg-accent-soft text-accent"
          : "bg-paper text-muted";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] ${tone}`}>{humanStatus(status)}</span>;
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
