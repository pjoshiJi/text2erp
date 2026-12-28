import { WorkflowSchema } from "./schema";
import type {
  Action,
  CompileResult,
  Condition,
  ConditionOp,
  Department,
  TriggerType,
  Workflow,
} from "./types";

const STATES = [
  "Andhra Pradesh",
  "Delhi",
  "Gujarat",
  "Karnataka",
  "Kerala",
  "Maharashtra",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "West Bengal",
  "Uttar Pradesh",
  "Haryana",
  "Madhya Pradesh",
];

const STATE_ALIASES: Record<string, string> = {
  mh: "Maharashtra",
  maharashtra: "Maharashtra",
  mumbai: "Maharashtra",
  pune: "Maharashtra",
  gj: "Gujarat",
  gujarat: "Gujarat",
  ahmedabad: "Gujarat",
  delhi: "Delhi",
  ncr: "Delhi",
  tn: "Tamil Nadu",
  "tamil nadu": "Tamil Nadu",
  chennai: "Tamil Nadu",
  ka: "Karnataka",
  karnataka: "Karnataka",
  bangalore: "Karnataka",
  bengaluru: "Karnataka",
  kl: "Kerala",
  kerala: "Kerala",
  kochi: "Kerala",
  ts: "Telangana",
  telangana: "Telangana",
  hyderabad: "Telangana",
  wb: "West Bengal",
  "west bengal": "West Bengal",
  kolkata: "West Bengal",
  pb: "Punjab",
  punjab: "Punjab",
  rj: "Rajasthan",
  rajasthan: "Rajasthan",
  jaipur: "Rajasthan",
  up: "Uttar Pradesh",
  "uttar pradesh": "Uttar Pradesh",
  hr: "Haryana",
  haryana: "Haryana",
  mp: "Madhya Pradesh",
  "madhya pradesh": "Madhya Pradesh",
  "andhra pradesh": "Andhra Pradesh",
  ap: "Andhra Pradesh",
};

export function compileDeterministic(text: string): Workflow {
  const naturalLanguage = text.trim().slice(0, 500);
  const raw = naturalLanguage.toLowerCase().replace(/₹/g, " rs ");
  const trigger = detectTrigger(raw);
  const conditions = detectConditions(raw, trigger);
  const actions = detectActions(raw, trigger, conditions);
  const workflow: Workflow = {
    name: makeName(trigger, conditions, actions),
    naturalLanguage,
    trigger,
    conditions,
    actions,
  };
  return WorkflowSchema.parse(workflow);
}

export function compileRule(text: string): CompileResult {
  return { workflow: compileDeterministic(text), source: "deterministic" };
}

function detectTrigger(text: string): TriggerType {
  if (/(invoice|bill).{0,24}(overdue|late|unpaid)|overdue invoice/.test(text)) {
    return "INVOICE_OVERDUE";
  }
  const salesCue = /(sales order|\border\b|customer|buyer|discount|lakh|crore|₹|credit)/.test(text);
  const stockSubject =
    /(sku|inventory|warehouse|reorder point|reorder level|stock on hand|on hand|units left)/.test(text) ||
    (/\bstock\b/.test(text) && !/(reserve stock|hold stock|stock for \d)/.test(text));
  if (stockSubject && /(below|under|less than|drops|falls|reorder)/.test(text) && !salesCue) {
    return "STOCK_CHANGED";
  }
  if (stockSubject && !salesCue) return "STOCK_CHANGED";
  return "ORDER_CREATED";
}

function detectConditions(text: string, trigger: TriggerType): Condition[] {
  const conditions: Condition[] = [];

  const orderMoney = findAmountNear(text, ["order", "sale", "sales", "amount", "total", "worth", "value"]);
  const fallbackMoney = findAnyAmount(text);
  if (trigger === "ORDER_CREATED" && (orderMoney || (fallbackMoney && /(order|sale|lakh|₹|rs |inr)/.test(text) && !/(overdue|credit limit|stock|sku)/.test(text)))) {
    const money = orderMoney ?? fallbackMoney;
    if (money) conditions.push({ field: "orderTotal", operator: money.op, value: money.amount });
  }

  if (/(new customer|new buyer|first[- ]time|first order|brand[- ]new)/.test(text)) {
    conditions.push({ field: "customerIsNew", operator: "eq", value: true });
  } else if (/(repeat customer|existing customer|returning buyer|loyal)/.test(text)) {
    conditions.push({ field: "customerIsNew", operator: "eq", value: false });
  }

  const region = detectRegion(text);
  if (region) conditions.push({ field: "customerRegion", operator: "eq", value: region });

  const discount = findPercent(text, ["discount", "off"]);
  if (discount) conditions.push({ field: "discountPct", operator: discount.op, value: discount.amount });

  const margin = findPercent(text, ["margin", "markup"]);
  if (margin) conditions.push({ field: "marginPct", operator: margin.op, value: margin.amount });

  if (/(overdue).{0,48}(credit limit)|credit limit.{0,48}(overdue)|exceeds? (their |the )?credit/.test(text)) {
    conditions.push({ field: "overdueExceedsCredit", operator: "eq", value: true });
  } else {
    const overdue = /(overdue|outstanding)/.test(text) ? findAmountNear(text, ["overdue", "outstanding"]) : null;
    if (overdue) conditions.push({ field: "overdueBalance", operator: overdue.op, value: overdue.amount });
    const credit = /credit/.test(text) ? findAmountNear(text, ["credit limit", "credit"]) : null;
    if (credit && !overdue) conditions.push({ field: "creditLimit", operator: credit.op, value: credit.amount });
  }

  if (trigger === "STOCK_CHANGED" || /(stock|sku|inventory|units)/.test(text)) {
    if (/(reorder point|reorder level|below reorder)/.test(text)) {
      conditions.push({ field: "belowReorderPoint", operator: "eq", value: true });
    } else {
      const units = findUnits(text);
      if (units) conditions.push({ field: "stockOnHand", operator: units.op, value: units.amount });
    }
  }

  if (trigger === "INVOICE_OVERDUE") {
    conditions.push({ field: "invoiceOverdue", operator: "eq", value: true });
    const overdueMoney = findAmountNear(text, ["overdue", "invoice", "bill"]) ?? findAnyAmount(text);
    if (overdueMoney) {
      conditions.push({ field: "overdueBalance", operator: overdueMoney.op, value: overdueMoney.amount });
    }
  }

  if (conditions.length === 0) {
    if (trigger === "STOCK_CHANGED") {
      conditions.push({ field: "stockOnHand", operator: "lt", value: 20 });
    } else if (trigger === "INVOICE_OVERDUE") {
      conditions.push({ field: "invoiceOverdue", operator: "eq", value: true });
    } else {
      conditions.push({ field: "orderTotal", operator: "gt", value: 100000 });
    }
  }

  return dedupeConditions(conditions).slice(0, 8);
}

function detectActions(text: string, trigger: TriggerType, conditions: Condition[]): Action[] {
  const actions: Action[] = [];
  const department = detectDepartment(text);

  if (/(block|stop|reject|do not confirm|don't confirm|freeze the order)/.test(text)) {
    actions.push({ type: "BLOCK_ORDER" });
  }
  if (/(hold|pause|approval|sign[- ]off|approve|finance review|waiting for)/.test(text)) {
    actions.push({ type: "HOLD_FOR_APPROVAL", department: department === "Ops" ? "Finance" : department });
  }
  if (/(reserve|reservation|hold stock|keep stock)/.test(text)) {
    actions.push({ type: "RESERVE_STOCK", hours: findHours(text) ?? 48 });
  }
  if (/(purchase order|vendor po|auto[- ]?draft|restock|reorder from vendor|buy more|procure)/.test(text)) {
    actions.push({ type: "DRAFT_PURCHASE_ORDER", qty: findPoQty(text) ?? 40 });
  }
  if (/(lock.{0,12}discount|cap.{0,12}discount|limit.{0,8}discount|discount.{0,16}(lock|cap)|no more than \d+\s*% discount)/.test(text)) {
    const pct = findPercent(text, ["discount", "lock", "cap"]);
    actions.push({ type: "LOCK_DISCOUNT", maxDiscountPct: pct?.amount ?? 10 });
  }
  if (/(alert|notify|ping|tell|inform|message)/.test(text)) {
    actions.push({
      type: "SEND_ALERT",
      department,
      message: `Please review: ${text.slice(0, 140)}`,
    });
  }

  if (actions.length === 0) {
    if (trigger === "STOCK_CHANGED") {
      actions.push({ type: "DRAFT_PURCHASE_ORDER", qty: 40 });
      actions.push({ type: "SEND_ALERT", department: "Ops", message: "Stock needs a restock." });
    } else if (conditions.some((c) => c.field === "discountPct")) {
      actions.push({ type: "LOCK_DISCOUNT", maxDiscountPct: 10 });
      actions.push({ type: "HOLD_FOR_APPROVAL", department: "Management" });
    } else {
      actions.push({ type: "HOLD_FOR_APPROVAL", department: "Finance" });
      actions.push({ type: "SEND_ALERT", department: "Finance", message: "A sales order needs a look." });
    }
  }

  return dedupeActions(actions).slice(0, 8);
}

function detectDepartment(text: string): Department {
  if (/(management|director|owner|md\b)/.test(text)) return "Management";
  if (/(ops|operations|warehouse|inventory team)/.test(text)) return "Ops";
  return "Finance";
}

function detectRegion(text: string): string | null {
  for (const state of STATES) {
    if (text.includes(state.toLowerCase())) return state;
  }
  for (const [alias, state] of Object.entries(STATE_ALIASES)) {
    const re = new RegExp(`\\b${alias.replace(" ", "\\s+")}\\b`);
    if (re.test(text)) return state;
  }
  return null;
}

function findAmountNear(text: string, hints: string[]): { amount: number; op: ConditionOp } | null {
  for (const hint of hints) {
    const index = text.indexOf(hint);
    if (index < 0) continue;
    const window = text.slice(Math.max(0, index - 24), Math.min(text.length, index + hint.length + 36));
    const found = findAnyAmount(window);
    if (found) return found;
  }
  return null;
}

function findAnyAmount(text: string): { amount: number; op: ConditionOp } | null {
  const patterns: Array<{ re: RegExp; scale: number }> = [
    { re: /(\d+(?:\.\d+)?)\s*(crores?|cr)\b/g, scale: 10000000 },
    { re: /(\d+(?:\.\d+)?)\s*(lakhs?|lacs?)\b/g, scale: 100000 },
    { re: /(?:rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*l\b/g, scale: 100000 },
    { re: /(\d+(?:\.\d+)?)\s*(k|thousand)\b/g, scale: 1000 },
    { re: /(?:rs\.?|inr)\s*(\d{1,3}(?:,\d{2})+(?:,\d{3})?|\d{4,})/g, scale: 1 },
    { re: /\b(\d{1,3}(?:,\d{2}){1,3})\b/g, scale: 1 },
    { re: /\b(\d{5,})\b/g, scale: 1 },
  ];
  for (const { re, scale } of patterns) {
    re.lastIndex = 0;
    const match = re.exec(text);
    if (!match) continue;
    const n = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    const amount = Math.round(n * scale);
    if (amount < 100 && scale === 1) continue;
    return { amount, op: detectOp(text, match.index) };
  }
  return null;
}

function findPercent(text: string, hints: string[]): { amount: number; op: ConditionOp } | null {
  if (!hints.some((h) => text.includes(h))) return null;
  const match = text.match(/(\d+(?:\.\d+)?)\s*(%|percent)/);
  if (!match) return null;
  return { amount: Number(match[1]), op: detectOp(text, match.index ?? 0) };
}

function findUnits(text: string): { amount: number; op: ConditionOp } | null {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(units?|pcs|pieces|qty|quantity)/);
  if (match) return { amount: Number(match[1]), op: detectOp(text, match.index ?? 0) };
  const below = text.match(/(?:below|under|less than|<)\s*(\d+)/);
  if (below && /(stock|sku|inventory|units)/.test(text)) {
    return { amount: Number(below[1]), op: "lt" };
  }
  return null;
}

function findHours(text: string): number | null {
  const match = text.match(/(\d+)\s*(hours?|hrs?|h)\b/);
  if (match) return Number(match[1]);
  const days = text.match(/(\d+)\s*days?\b/);
  if (days) return Number(days[1]) * 24;
  return null;
}

function findPoQty(text: string): number | null {
  const match = text.match(/(?:for|of)\s*(\d+)\s*(units?|pcs)?/);
  if (match) return Number(match[1]);
  return null;
}

function detectOp(text: string, index: number): ConditionOp {
  const slice = text.slice(Math.max(0, index - 28), index + 8);
  if (/(>=|at least|or more|minimum|no less)/.test(slice) || />=/.test(text)) return "gte";
  if (/(<=|at most|or less|maximum|no more)/.test(slice) || /<=/.test(text)) return "lte";
  if (/(under|below|less than|drops? below|falls? below|<)/.test(slice) || /</.test(slice)) return "lt";
  if (/(over|above|more than|greater than|exceed|>)/.test(slice) || />/.test(slice)) return "gt";
  if (/(under|below|less than|drops|falls)/.test(text)) return "lt";
  return "gt";
}

function makeName(trigger: TriggerType, conditions: Condition[], actions: Action[]): string {
  const bits: string[] = [];
  if (trigger === "STOCK_CHANGED") bits.push("Stock watch");
  else if (trigger === "INVOICE_OVERDUE") bits.push("Overdue invoice");
  else bits.push("Sales check");
  const total = conditions.find((c) => c.field === "orderTotal");
  if (total) bits.push(`over ${formatShort(Number(total.value))}`);
  if (conditions.some((c) => c.field === "customerIsNew" && c.value === true)) bits.push("new buyer");
  if (actions.some((a) => a.type === "HOLD_FOR_APPROVAL")) bits.push("needs sign-off");
  if (actions.some((a) => a.type === "DRAFT_PURCHASE_ORDER")) bits.push("auto restock");
  return bits.join(" · ").slice(0, 120);
}

function formatShort(amount: number): string {
  if (amount >= 100000) return `₹${amount / 100000}L`;
  return `₹${amount}`;
}

function dedupeConditions(conditions: Condition[]): Condition[] {
  const seen = new Set<string>();
  return conditions.filter((c) => {
    const key = `${c.field}:${c.operator}:${String(c.value)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function dedupeActions(actions: Action[]): Action[] {
  const seen = new Set<string>();
  return actions.filter((a) => {
    if (seen.has(a.type)) return false;
    seen.add(a.type);
    return true;
  });
}

export const EXAMPLE_RULES = [
  {
    id: "sales",
    label: "Big order from a new buyer",
    text: "If a sales order is over ₹5L from a new customer, hold it for Finance approval and reserve stock for 48 hours",
  },
  {
    id: "inventory",
    label: "Low stock restock",
    text: "If any SKU drops below 20 units, auto-draft a vendor PO and alert Ops",
  },
  {
    id: "discount",
    label: "Discount guardrail",
    text: "If discount is above 15%, lock the discount and hold for Management approval",
  },
  {
    id: "credit",
    label: "Credit risk stop",
    text: "If a customer's overdue balance is above their credit limit, block the order and alert Finance",
  },
  {
    id: "restock",
    label: "Reorder point refill",
    text: "If stock on hand falls below the reorder point, draft a purchase order for 50 units and alert Ops",
  },
] as const;
