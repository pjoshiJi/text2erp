export type OrderStatus = "CONFIRMED" | "PENDING_APPROVAL" | "BLOCKED" | "DRAFT";
export type InvoiceStatus = "paid" | "unpaid" | "overdue";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type Department = "Finance" | "Ops" | "Management";
export type TriggerType = "ORDER_CREATED" | "STOCK_CHANGED" | "INVOICE_OVERDUE";
export type ConditionOp = "gt" | "lt" | "gte" | "lte" | "eq" | "neq";
export type ActionType =
  | "HOLD_FOR_APPROVAL"
  | "RESERVE_STOCK"
  | "BLOCK_ORDER"
  | "DRAFT_PURCHASE_ORDER"
  | "LOCK_DISCOUNT"
  | "SEND_ALERT";
export type ModuleBadge = "Sales" | "Inventory" | "Approvals" | "Purchase";

export type Customer = {
  id: string;
  name: string;
  isNew: boolean;
  tier: "new" | "repeat";
  region: string;
  creditLimit: number;
  overdueBalance: number;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  category: string;
  unitPrice: number;
  costPrice: number;
  stockOnHand: number;
  stockReserved: number;
  reorderPoint: number;
};

export type OrderLine = {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
};

export type SalesOrder = {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  lines: OrderLine[];
  subtotal: number;
  discountPct: number;
  total: number;
  marginPct: number;
  status: OrderStatus;
  holdReason: string | null;
  triggeredRuleIds: string[];
  triggeredRuleNames: string[];
  reservedUntil: string | null;
  createdAt: string;
};

export type Invoice = {
  id: string;
  number: string;
  orderId: string;
  customerId: string;
  customerName: string;
  amount: number;
  status: InvoiceStatus;
  dueDate: string;
};

export type PurchaseOrder = {
  id: string;
  number: string;
  productId: string;
  sku: string;
  productName: string;
  qty: number;
  vendor: string;
  status: "DRAFT" | "SENT";
  reason: string;
  createdAt: string;
};

export type Approval = {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  amount: number;
  department: Department;
  status: ApprovalStatus;
  reason: string;
  createdAt: string;
  decidedAt: string | null;
};

export type Condition = {
  field: string;
  operator: ConditionOp;
  value: number | string | boolean;
};

export type Action = {
  type: ActionType;
  department?: Department;
  hours?: number;
  message?: string;
  maxDiscountPct?: number;
  qty?: number;
};

export type Workflow = {
  name: string;
  naturalLanguage: string;
  trigger: TriggerType;
  conditions: Condition[];
  actions: Action[];
};

export type Rule = Workflow & {
  id: string;
  enabled: boolean;
  createdAt: string;
};

export type ExecutionLog = {
  id: string;
  timestamp: string;
  ruleId: string | null;
  ruleName: string | null;
  orderId: string | null;
  sentence: string;
  modules: ModuleBadge[];
};

export type ErpState = {
  customers: Customer[];
  products: Product[];
  orders: SalesOrder[];
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  approvals: Approval[];
  rules: Rule[];
  logs: ExecutionLog[];
  counters: {
    order: number;
    invoice: number;
    purchase: number;
    approval: number;
    log: number;
    rule: number;
  };
};

export type CompileResult = {
  workflow: Workflow;
  source: "deterministic";
};

export type DryRunMatch = {
  id: string;
  label: string;
  detail: string;
  amount: number;
};

export type DryRunResult = {
  matched: number;
  total: number;
  protectedAmount: number;
  summary: string;
  matches: DryRunMatch[];
};

export type OrderInput = {
  customerId: string;
  lines: Array<{ productId: string; qty: number }>;
  discountPct: number;
};

export type EngineTrace = {
  ruleId: string;
  ruleName: string;
  nodeIds: string[];
};

export type MutationResult = {
  state: ErpState;
  traces: EngineTrace[];
  order?: SalesOrder;
  message: string;
};
