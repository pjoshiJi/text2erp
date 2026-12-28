import { formatINR } from "./format";
import { hoursFromNow, nid, nowIso } from "./ids";
import type {
  Approval,
  Condition,
  Customer,
  DryRunResult,
  EngineTrace,
  ErpState,
  ExecutionLog,
  ModuleBadge,
  MutationResult,
  OrderInput,
  Product,
  PurchaseOrder,
  Rule,
  SalesOrder,
  Workflow,
} from "./types";

export function dryRun(state: ErpState, workflow: Workflow): DryRunResult {
  if (workflow.trigger === "STOCK_CHANGED") {
    const matches = state.products
      .filter((product) => matchesProduct(workflow, product))
      .map((product) => ({
        id: product.id,
        label: `${product.sku} · ${product.name}`,
        detail: `${product.stockOnHand} on hand · reorder at ${product.reorderPoint}`,
        amount: product.stockOnHand * product.costPrice,
      }));
    return {
      matched: matches.length,
      total: state.products.length,
      protectedAmount: matches.reduce((sum, m) => sum + m.amount, 0),
      summary: `Matches ${matches.length} of ${state.products.length} products · ${formatINR(matches.reduce((sum, m) => sum + m.amount, 0))} of stock in view`,
      matches,
    };
  }

  if (workflow.trigger === "INVOICE_OVERDUE") {
    const overdue = state.invoices.filter((inv) => inv.status === "overdue");
    const matches = overdue
      .filter((inv) => {
        const customer = state.customers.find((c) => c.id === inv.customerId);
        return customer ? matchesInvoice(workflow, inv.amount, customer) : false;
      })
      .map((inv) => ({
        id: inv.id,
        label: `${inv.number} · ${inv.customerName}`,
        detail: `Overdue ${formatINR(inv.amount)} · due ${inv.dueDate}`,
        amount: inv.amount,
      }));
    const protectedAmount = matches.reduce((sum, m) => sum + m.amount, 0);
    return {
      matched: matches.length,
      total: state.invoices.length,
      protectedAmount,
      summary: `Matches ${matches.length} of ${state.invoices.length} invoices · ${formatINR(protectedAmount)} overdue`,
      matches,
    };
  }

  const liveOrders = state.orders.filter((o) => o.status !== "DRAFT");
  const matches = liveOrders
    .filter((order) => {
      const customer = state.customers.find((c) => c.id === order.customerId);
      return customer ? matchesOrder(workflow, order, customer) : false;
    })
    .map((order) => ({
      id: order.id,
      label: `${order.number} · ${order.customerName}`,
      detail: `${formatINR(order.total)} · ${order.discountPct}% discount · ${order.status === "PENDING_APPROVAL" ? "already paused" : order.status === "BLOCKED" ? "already stopped" : "confirmed"}`,
      amount: order.total,
    }));
  const protectedAmount = matches.reduce((sum, m) => sum + m.amount, 0);
  return {
    matched: matches.length,
    total: liveOrders.length,
    protectedAmount,
    summary: `Matches ${matches.length} of ${liveOrders.length} orders · ${formatINR(protectedAmount)} protected`,
    matches,
  };
}

export function createSalesOrder(state: ErpState, input: OrderInput): MutationResult {
  const customer = state.customers.find((c) => c.id === input.customerId);
  if (!customer) throw new Error("Unknown customer");
  const lines = input.lines.map((row) => {
    const product = state.products.find((p) => p.id === row.productId);
    if (!product) throw new Error("Unknown product");
    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      qty: row.qty,
      unitPrice: product.unitPrice,
      lineTotal: product.unitPrice * row.qty,
    };
  });
  state.counters.order += 1;
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const discountPct = clamp(input.discountPct, 0, 60);
  const total = Math.round(subtotal * (1 - discountPct / 100));
  const cost = lines.reduce((sum, l) => {
    const product = state.products.find((p) => p.id === l.productId)!;
    return sum + product.costPrice * l.qty;
  }, 0);
  const order: SalesOrder = {
    id: nid("so", state.counters.order),
    number: `SO-${state.counters.order}`,
    customerId: customer.id,
    customerName: customer.name,
    lines,
    subtotal,
    discountPct,
    total,
    marginPct: total === 0 ? 0 : Math.round(((total - cost) / total) * 1000) / 10,
    status: "CONFIRMED",
    holdReason: null,
    triggeredRuleIds: [],
    triggeredRuleNames: [],
    reservedUntil: null,
    createdAt: nowIso(),
  };
  state.orders.unshift(order);
  const traces = onOrderCreated(state, order, customer);
  const fresh = state.orders.find((o) => o.id === order.id)!;
  return {
    state,
    traces,
    order: fresh,
    message: describeOrderOutcome(fresh),
  };
}

export function decideApproval(
  state: ErpState,
  approvalId: string,
  decision: "approve" | "reject",
): MutationResult {
  const approval = state.approvals.find((a) => a.id === approvalId);
  if (!approval || approval.status !== "pending") throw new Error("Approval is not waiting");
  const order = state.orders.find((o) => o.id === approval.orderId);
  if (!order) throw new Error("Order missing");
  approval.status = decision === "approve" ? "approved" : "rejected";
  approval.decidedAt = nowIso();
  const traces: EngineTrace[] = [];

  if (decision === "approve") {
    order.status = "CONFIRMED";
    order.holdReason = null;
    for (const line of order.lines) {
      const product = state.products.find((p) => p.id === line.productId);
      if (!product) continue;
      product.stockReserved = Math.max(0, product.stockReserved - reservedQty(order, product.id));
      product.stockOnHand = Math.max(0, product.stockOnHand - line.qty);
    }
    order.reservedUntil = null;
    ensureInvoice(state, order);
    pushLog(state, {
      ruleId: order.triggeredRuleIds[0] ?? null,
      ruleName: order.triggeredRuleNames[0] ?? null,
      orderId: order.id,
      sentence: `${approval.department} approved ${order.number} for ${order.customerName}. The ${formatINR(order.total)} order is confirmed and reserved stock moved into the shipment.`,
      modules: ["Sales", "Inventory", "Approvals"],
    });
    traces.push(...onStockChanged(state, order.lines.map((l) => l.productId)));
  } else {
    order.status = "BLOCKED";
    order.holdReason = `Stopped after ${approval.department} declined sign-off`;
    for (const line of order.lines) {
      const product = state.products.find((p) => p.id === line.productId);
      if (!product) continue;
      product.stockReserved = Math.max(0, product.stockReserved - reservedQty(order, product.id));
    }
    order.reservedUntil = null;
    pushLog(state, {
      ruleId: order.triggeredRuleIds[0] ?? null,
      ruleName: order.triggeredRuleNames[0] ?? null,
      orderId: order.id,
      sentence: `${approval.department} declined ${order.number} for ${order.customerName}. The ${formatINR(order.total)} order was stopped and reserved stock was released.`,
      modules: ["Sales", "Inventory", "Approvals"],
    });
  }

  return {
    state,
    traces,
    order,
    message:
      decision === "approve"
        ? `${order.number} is confirmed.`
        : `${order.number} was stopped and stock was released.`,
  };
}

export function buildMatchingOrder(state: ErpState, workflow: Workflow): OrderInput {
  if (workflow.trigger === "STOCK_CHANGED") {
    const product =
      state.products.find((p) => matchesProduct(workflow, { ...p, stockOnHand: Math.max(0, p.reorderPoint - 1) })) ??
      [...state.products].sort((a, b) => a.stockOnHand - b.stockOnHand)[0];
    const customer = state.customers.find((c) => !c.isNew) ?? state.customers[0];
    const threshold = stockThreshold(workflow, product);
    const qty = Math.min(40, Math.max(1, product.stockOnHand - Math.max(0, threshold - 1)));
    return { customerId: customer.id, discountPct: 0, lines: [{ productId: product.id, qty: Math.max(1, qty) }] };
  }

  const wantsNew = workflow.conditions.some((c) => c.field === "customerIsNew" && c.value === true);
  const wantsRepeat = workflow.conditions.some((c) => c.field === "customerIsNew" && c.value === false);
  const region = workflow.conditions.find((c) => c.field === "customerRegion")?.value;
  const creditRisk = workflow.conditions.some((c) => c.field === "overdueExceedsCredit" && c.value === true);
  let customer =
    state.customers.find((c) => {
      if (wantsNew && !c.isNew) return false;
      if (wantsRepeat && c.isNew) return false;
      if (typeof region === "string" && c.region !== region) return false;
      if (creditRisk && c.overdueBalance <= c.creditLimit) return false;
      return true;
    }) ?? state.customers[0];

  if (creditRisk && customer.overdueBalance <= customer.creditLimit) {
    customer = state.customers.find((c) => c.overdueBalance > c.creditLimit) ?? customer;
  }

  const minTotal = orderTotalFloor(workflow);
  const discountCond = workflow.conditions.find((c) => c.field === "discountPct");
  const discountPct =
    discountCond && (discountCond.operator === "gt" || discountCond.operator === "gte")
      ? Math.min(40, Number(discountCond.value) + 3)
      : 0;

  const target = Math.max(minTotal, 75000);
  const catalog = [...state.products].sort((a, b) => b.unitPrice - a.unitPrice);
  const lines: OrderInput["lines"] = [];
  let remaining = target;
  for (const product of catalog) {
    if (remaining <= 0 || lines.length >= 8) break;
    const available = Math.max(0, product.stockOnHand - product.stockReserved);
    if (available < 1) continue;
    const unit = product.unitPrice * (1 - discountPct / 100);
    const qty = Math.min(available, Math.max(1, Math.ceil(remaining / Math.max(unit, 1))));
    lines.push({ productId: product.id, qty });
    remaining -= qty * unit;
  }
  if (lines.length === 0) {
    const fallback = catalog.find((p) => p.stockOnHand - p.stockReserved > 0) ?? catalog[0];
    lines.push({ productId: fallback.id, qty: 1 });
  }
  return {
    customerId: customer.id,
    discountPct,
    lines,
  };
}

function onOrderCreated(state: ErpState, order: SalesOrder, customer: Customer): EngineTrace[] {
  const traces: EngineTrace[] = [];
  const fired: Rule[] = [];
  for (const rule of state.rules.filter((r) => r.enabled && r.trigger === "ORDER_CREATED")) {
    if (!matchesOrder(rule, order, customer)) continue;
    fired.push(rule);
    traces.push({ ruleId: rule.id, ruleName: rule.name, nodeIds: traceIds(rule) });
    applyOrderActions(state, order, customer, rule);
  }

  if (order.status === "CONFIRMED") {
    for (const line of order.lines) {
      const product = state.products.find((p) => p.id === line.productId);
      if (product) product.stockOnHand = Math.max(0, product.stockOnHand - line.qty);
    }
    ensureInvoice(state, order);
    if (fired.length === 0) {
      pushLog(state, {
        ruleId: null,
        ruleName: null,
        orderId: order.id,
        sentence: `Confirmed ${order.number} for ${order.customerName} at ${formatINR(order.total)}. Stock was updated and no extra checks were needed.`,
        modules: ["Sales", "Inventory"],
      });
    }
  }

  traces.push(...onStockChanged(state, order.lines.map((l) => l.productId)));
  traces.push(...onInvoiceOverdue(state, customer));
  return traces;
}

function applyOrderActions(state: ErpState, order: SalesOrder, customer: Customer, rule: Rule): void {
  const modules = new Set<ModuleBadge>(["Sales"]);
  const bits: string[] = [];
  order.triggeredRuleIds.push(rule.id);
  order.triggeredRuleNames.push(rule.name);

  for (const action of rule.actions) {
    if (action.type === "LOCK_DISCOUNT") {
      const cap = action.maxDiscountPct ?? 10;
      if (order.discountPct > cap) {
        order.discountPct = cap;
        order.total = Math.round(order.subtotal * (1 - cap / 100));
        bits.push(`discount locked at ${cap}%`);
        modules.add("Sales");
      }
    }
    if (action.type === "BLOCK_ORDER") {
      order.status = "BLOCKED";
      order.holdReason = `Stopped — ${plainWhy(rule, order, customer)}`;
      bits.push("order stopped");
    }
    if (action.type === "HOLD_FOR_APPROVAL" && order.status !== "BLOCKED") {
      order.status = "PENDING_APPROVAL";
      const dept = action.department ?? "Finance";
      order.holdReason = `Paused for ${dept} sign-off — ${plainWhy(rule, order, customer)}`;
      createApproval(state, order, dept, order.holdReason);
      bits.push(`paused for ${dept} sign-off`);
      modules.add("Approvals");
    }
    if (action.type === "RESERVE_STOCK" && order.status !== "BLOCKED") {
      for (const line of order.lines) {
        const product = state.products.find((p) => p.id === line.productId);
        if (!product) continue;
        const room = Math.max(0, product.stockOnHand - product.stockReserved);
        product.stockReserved += Math.min(line.qty, room);
      }
      order.reservedUntil = hoursFromNow(action.hours ?? 48);
      bits.push(`stock reserved for ${action.hours ?? 48} hours`);
      modules.add("Inventory");
    }
    if (action.type === "DRAFT_PURCHASE_ORDER") {
      for (const line of order.lines) {
        draftPo(state, line.productId, action.qty ?? 40, `Restock after ${order.number}`);
      }
      bits.push("draft purchase created");
      modules.add("Purchase");
    }
    if (action.type === "SEND_ALERT") {
      bits.push(`${action.department ?? "Ops"} alerted`);
      modules.add("Approvals");
    }
  }

  if (order.status === "PENDING_APPROVAL" && !rule.actions.some((a) => a.type === "RESERVE_STOCK")) {
    // Keep the order paused even if the rule only asked for sign-off.
  }

  const outcome =
    order.status === "BLOCKED"
      ? `Stopped ${order.number} for ${order.customerName}`
      : order.status === "PENDING_APPROVAL"
        ? `Paused ${order.number} for ${order.customerName}`
        : `Updated ${order.number} for ${order.customerName}`;
  pushLog(state, {
    ruleId: rule.id,
    ruleName: rule.name,
    orderId: order.id,
    sentence: `${outcome} (${formatINR(order.total)}). ${capitalize(bits.join(", "))}. Why: ${plainWhy(rule, order, customer)}.`,
    modules: [...modules],
  });
}

function onStockChanged(state: ErpState, productIds: string[]): EngineTrace[] {
  const traces: EngineTrace[] = [];
  const unique = [...new Set(productIds)];
  for (const rule of state.rules.filter((r) => r.enabled && r.trigger === "STOCK_CHANGED")) {
    for (const productId of unique) {
      const product = state.products.find((p) => p.id === productId);
      if (!product || !matchesProduct(rule, product)) continue;
      traces.push({ ruleId: rule.id, ruleName: rule.name, nodeIds: traceIds(rule) });
      const modules = new Set<ModuleBadge>(["Inventory"]);
      const bits: string[] = [`${product.name} is at ${product.stockOnHand} units`];
      for (const action of rule.actions) {
        if (action.type === "DRAFT_PURCHASE_ORDER") {
          draftPo(state, product.id, action.qty ?? 40, `${product.sku} dropped to ${product.stockOnHand} units`);
          bits.push("a vendor purchase was drafted");
          modules.add("Purchase");
        }
        if (action.type === "SEND_ALERT") {
          bits.push(`${action.department ?? "Ops"} was alerted`);
          modules.add("Approvals");
        }
      }
      pushLog(state, {
        ruleId: rule.id,
        ruleName: rule.name,
        orderId: null,
        sentence: `${bits[0]}, so ${bits.slice(1).join(" and ") || "the stock rule ran"}.`,
        modules: [...modules],
      });
    }
  }
  return traces;
}

function onInvoiceOverdue(state: ErpState, customer: Customer): EngineTrace[] {
  const traces: EngineTrace[] = [];
  const overdue = state.invoices.filter((inv) => inv.customerId === customer.id && inv.status === "overdue");
  if (overdue.length === 0) return traces;
  for (const rule of state.rules.filter((r) => r.enabled && r.trigger === "INVOICE_OVERDUE")) {
    const amount = overdue.reduce((sum, inv) => sum + inv.amount, 0);
    if (!matchesInvoice(rule, amount, customer)) continue;
    traces.push({ ruleId: rule.id, ruleName: rule.name, nodeIds: traceIds(rule) });
    pushLog(state, {
      ruleId: rule.id,
      ruleName: rule.name,
      orderId: null,
      sentence: `${customer.name} still has ${formatINR(amount)} overdue, so the invoice rule ran and Finance was asked to review.`,
      modules: ["Sales", "Approvals"],
    });
  }
  return traces;
}

export function matchesOrder(workflow: Workflow, order: SalesOrder, customer: Customer): boolean {
  return workflow.conditions.every((condition) => evalOrderCondition(condition, order, customer));
}

export function matchesProduct(workflow: Workflow, product: Product): boolean {
  return workflow.conditions.every((condition) => evalProductCondition(condition, product));
}

function matchesInvoice(workflow: Workflow, amount: number, customer: Customer): boolean {
  return workflow.conditions.every((condition) => {
    if (condition.field === "invoiceOverdue") return true;
    if (condition.field === "overdueBalance") return compare(customer.overdueBalance || amount, condition);
    if (condition.field === "creditLimit") return compare(customer.creditLimit, condition);
    if (condition.field === "overdueExceedsCredit") return customer.overdueBalance > customer.creditLimit;
    if (condition.field === "customerIsNew") return customer.isNew === Boolean(condition.value);
    if (condition.field === "customerRegion") return customer.region === condition.value;
    return true;
  });
}

function evalOrderCondition(condition: Condition, order: SalesOrder, customer: Customer): boolean {
  switch (condition.field) {
    case "orderTotal":
      return compare(order.total, condition);
    case "discountPct":
      return compare(order.discountPct, condition);
    case "marginPct":
      return compare(order.marginPct, condition);
    case "customerIsNew":
      return customer.isNew === Boolean(condition.value);
    case "customerRegion":
      return customer.region === String(condition.value);
    case "overdueBalance":
      return compare(customer.overdueBalance, condition);
    case "creditLimit":
      return compare(customer.creditLimit, condition);
    case "overdueExceedsCredit":
      return customer.overdueBalance > customer.creditLimit;
    default:
      return true;
  }
}

function evalProductCondition(condition: Condition, product: Product): boolean {
  switch (condition.field) {
    case "stockOnHand":
      return compare(product.stockOnHand, condition);
    case "belowReorderPoint":
      return product.stockOnHand < product.reorderPoint;
    default:
      return true;
  }
}

function compare(left: number, condition: Condition): boolean {
  const right = Number(condition.value);
  switch (condition.operator) {
    case "gt":
      return left > right;
    case "gte":
      return left >= right;
    case "lt":
      return left < right;
    case "lte":
      return left <= right;
    case "eq":
      return left === right;
    case "neq":
      return left !== right;
  }
}

function createApproval(state: ErpState, order: SalesOrder, department: Approval["department"], reason: string): void {
  const existing = state.approvals.find((a) => a.orderId === order.id && a.status === "pending");
  if (existing) return;
  state.counters.approval += 1;
  state.approvals.unshift({
    id: nid("appr", state.counters.approval),
    orderId: order.id,
    orderNumber: order.number,
    customerName: order.customerName,
    amount: order.total,
    department,
    status: "pending",
    reason,
    createdAt: nowIso(),
    decidedAt: null,
  });
}

function draftPo(state: ErpState, productId: string, qty: number, reason: string): void {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return;
  const open = state.purchaseOrders.find((po) => po.productId === productId && po.status === "DRAFT");
  if (open) return;
  state.counters.purchase += 1;
  const po: PurchaseOrder = {
    id: nid("po", state.counters.purchase),
    number: `PO-${state.counters.purchase}`,
    productId: product.id,
    sku: product.sku,
    productName: product.name,
    qty,
    vendor: vendorFor(product.category),
    status: "DRAFT",
    reason,
    createdAt: nowIso(),
  };
  state.purchaseOrders.unshift(po);
}

function ensureInvoice(state: ErpState, order: SalesOrder): void {
  if (state.invoices.some((inv) => inv.orderId === order.id)) return;
  state.counters.invoice += 1;
  state.invoices.unshift({
    id: nid("inv", state.counters.invoice),
    number: `INV-${state.counters.invoice}`,
    orderId: order.id,
    customerId: order.customerId,
    customerName: order.customerName,
    amount: order.total,
    status: "unpaid",
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });
}

function pushLog(
  state: ErpState,
  entry: Omit<ExecutionLog, "id" | "timestamp">,
): void {
  state.counters.log += 1;
  state.logs.unshift({
    id: nid("log", state.counters.log),
    timestamp: nowIso(),
    ...entry,
  });
  state.logs = state.logs.slice(0, 80);
}

function reservedQty(order: SalesOrder, productId: string): number {
  if (!order.reservedUntil && order.status !== "PENDING_APPROVAL") return 0;
  return order.lines.filter((l) => l.productId === productId).reduce((sum, l) => sum + l.qty, 0);
}

function traceIds(rule: Rule): string[] {
  return [
    "trigger",
    ...rule.conditions.map((_, i) => `cond-${i}`),
    ...rule.actions.map((_, i) => `act-${i}`),
  ];
}

function plainWhy(rule: Rule, order: SalesOrder, customer: Customer): string {
  const parts: string[] = [];
  if (customer.isNew && rule.conditions.some((c) => c.field === "customerIsNew")) parts.push("a new buyer");
  if (rule.conditions.some((c) => c.field === "orderTotal")) parts.push(`${formatINR(order.total)} order`);
  if (rule.conditions.some((c) => c.field === "discountPct")) parts.push(`${order.discountPct}% discount`);
  if (rule.conditions.some((c) => c.field === "overdueExceedsCredit")) parts.push("overdue balance above the credit limit");
  return parts.join(" · ") || rule.naturalLanguage.slice(0, 80);
}

function describeOrderOutcome(order: SalesOrder): string {
  if (order.status === "PENDING_APPROVAL") return order.holdReason ?? "Order paused for sign-off";
  if (order.status === "BLOCKED") return order.holdReason ?? "Order stopped";
  return `${order.number} confirmed for ${formatINR(order.total)}`;
}

function orderTotalFloor(workflow: Workflow): number {
  const cond = workflow.conditions.find((c) => c.field === "orderTotal");
  if (!cond) return 120000;
  const value = Number(cond.value);
  if (cond.operator === "gt" || cond.operator === "gte") return value + 25000;
  if (cond.operator === "lt") return Math.max(10000, value - 10000);
  return value;
}

function stockThreshold(workflow: Workflow, product: Product): number {
  const cond = workflow.conditions.find((c) => c.field === "stockOnHand");
  if (cond) return Number(cond.value);
  if (workflow.conditions.some((c) => c.field === "belowReorderPoint")) return product.reorderPoint;
  return 20;
}

function vendorFor(category: string): string {
  const map: Record<string, string> = {
    Textiles: "Surat Yarn Mills",
    Industrial: "Deccan Industrial Supply",
    Electrical: "BrightLite Electricals",
    Foods: "Hooghly Grain Co",
    Plumbing: "FlowRight Fittings",
    Packaging: "Packwell Cartons",
    Safety: "SafeGuard Supplies",
    Metals: "Jamshed Metal Traders",
  };
  return map[category] ?? "National Trade Supply";
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function capitalize(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
