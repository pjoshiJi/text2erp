import type {
  Action,
  Condition,
  Department,
  OrderStatus,
  TriggerType,
} from "./types";

export function formatINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 10000000) {
    const cr = abs / 10000000;
    return `${sign}₹${trimNum(cr)}Cr`;
  }
  if (abs >= 100000) {
    const lakh = abs / 100000;
    return `${sign}₹${trimNum(lakh)}L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${Math.round(abs).toLocaleString("en-IN")}`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatINRFull(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function trimNum(n: number): string {
  return n.toFixed(n >= 10 ? 1 : 2).replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1");
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function humanStatus(status: OrderStatus): string {
  switch (status) {
    case "CONFIRMED":
      return "Confirmed";
    case "PENDING_APPROVAL":
      return "Paused for sign-off";
    case "BLOCKED":
      return "Stopped";
    case "DRAFT":
      return "Draft";
  }
}

export function humanTrigger(trigger: TriggerType): string {
  switch (trigger) {
    case "ORDER_CREATED":
      return "When a sales order comes in";
    case "STOCK_CHANGED":
      return "When stock levels change";
    case "INVOICE_OVERDUE":
      return "When an invoice goes overdue";
  }
}

export function humanCondition(condition: Condition): string {
  const op = humanOp(condition.operator);
  const field = condition.field;
  const value = condition.value;
  switch (field) {
    case "orderTotal":
      return `Order total is ${op} ${formatINR(Number(value))}`;
    case "discountPct":
      return `Discount is ${op} ${value}%`;
    case "marginPct":
      return `Margin is ${op} ${value}%`;
    case "customerIsNew":
      return value === true || value === "true" ? "Buyer is new" : "Buyer is a repeat customer";
    case "customerRegion":
      return `Buyer is from ${value}`;
    case "overdueBalance":
      return `Overdue balance is ${op} ${formatINR(Number(value))}`;
    case "creditLimit":
      return `Credit limit is ${op} ${formatINR(Number(value))}`;
    case "overdueExceedsCredit":
      return "Overdue balance is above the credit limit";
    case "stockOnHand":
      return `Stock on hand is ${op} ${value} units`;
    case "belowReorderPoint":
      return "Stock is below the reorder point";
    case "invoiceOverdue":
      return "Invoice is overdue";
    default:
      return `${field} ${op} ${String(value)}`;
  }
}

export function humanAction(action: Action): string {
  switch (action.type) {
    case "HOLD_FOR_APPROVAL":
      return `Pause for ${action.department ?? "Finance"} sign-off`;
    case "RESERVE_STOCK":
      return `Reserve stock for ${action.hours ?? 48} hours`;
    case "BLOCK_ORDER":
      return "Stop the order";
    case "DRAFT_PURCHASE_ORDER":
      return action.qty
        ? `Draft a vendor purchase for ${action.qty} units`
        : "Draft a vendor purchase";
    case "LOCK_DISCOUNT":
      return `Lock discount at ${action.maxDiscountPct ?? 10}%`;
    case "SEND_ALERT":
      return `Alert ${action.department ?? "Ops"}`;
  }
}

export function humanDepartment(department: Department): string {
  return department;
}

function humanOp(op: Condition["operator"]): string {
  switch (op) {
    case "gt":
      return "over";
    case "gte":
      return "at least";
    case "lt":
      return "under";
    case "lte":
      return "at most";
    case "eq":
      return "equal to";
    case "neq":
      return "not";
  }
}

export function availableStock(onHand: number, reserved: number): number {
  return Math.max(0, onHand - reserved);
}
