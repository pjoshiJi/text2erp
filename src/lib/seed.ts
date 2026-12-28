import { compileDeterministic } from "./compiler";
import { nid } from "./ids";
import type {
  Approval,
  Customer,
  ErpState,
  ExecutionLog,
  Invoice,
  Product,
  PurchaseOrder,
  Rule,
  SalesOrder,
} from "./types";

const SEED_TIME = "2026-12-20T09:30:00.000Z";

export function createSeedState(): ErpState {
  const customers: Customer[] = [
    { id: "cust_sharma", name: "Sharma Textiles", isNew: false, tier: "repeat", region: "Maharashtra", creditLimit: 800000, overdueBalance: 0 },
    { id: "cust_patel", name: "Patel Auto Parts", isNew: true, tier: "new", region: "Gujarat", creditLimit: 300000, overdueBalance: 0 },
    { id: "cust_mehta", name: "Mehta Electronics", isNew: false, tier: "repeat", region: "Delhi", creditLimit: 1200000, overdueBalance: 120000 },
    { id: "cust_iyer", name: "Iyer Pharma Distributors", isNew: false, tier: "repeat", region: "Tamil Nadu", creditLimit: 1500000, overdueBalance: 0 },
    { id: "cust_banerjee", name: "Banerjee Foods", isNew: true, tier: "new", region: "West Bengal", creditLimit: 250000, overdueBalance: 0 },
    { id: "cust_reddy", name: "Reddy Constructions", isNew: false, tier: "repeat", region: "Telangana", creditLimit: 2000000, overdueBalance: 350000 },
    { id: "cust_kapoor", name: "Kapoor Retail", isNew: false, tier: "repeat", region: "Punjab", creditLimit: 600000, overdueBalance: 0 },
    { id: "cust_nair", name: "Nair Logistics", isNew: true, tier: "new", region: "Kerala", creditLimit: 400000, overdueBalance: 465000 },
    { id: "cust_gupta", name: "Gupta Hardware", isNew: false, tier: "repeat", region: "Rajasthan", creditLimit: 500000, overdueBalance: 0 },
  ];

  const products: Product[] = [
    { id: "prod_yarn", sku: "CTN-YARN-40", name: "Cotton Yarn 40s", category: "Textiles", unitPrice: 420, costPrice: 280, stockOnHand: 180, stockReserved: 12, reorderPoint: 40 },
    { id: "prod_pipe", sku: "STL-PIPE-2", name: "Steel Pipe 2 inch", category: "Industrial", unitPrice: 1850, costPrice: 1320, stockOnHand: 90, stockReserved: 8, reorderPoint: 20 },
    { id: "prod_led", sku: "LED-PNL-18", name: "LED Panel 18W", category: "Electrical", unitPrice: 640, costPrice: 410, stockOnHand: 18, stockReserved: 4, reorderPoint: 25 },
    { id: "prod_rice", sku: "RICE-SONA", name: "Sona Masoori 25kg", category: "Foods", unitPrice: 1450, costPrice: 1180, stockOnHand: 90, stockReserved: 0, reorderPoint: 30 },
    { id: "prod_pvc", sku: "PVC-FIT-1", name: "PVC Fitting Kit", category: "Plumbing", unitPrice: 310, costPrice: 190, stockOnHand: 12, stockReserved: 2, reorderPoint: 20 },
    { id: "prod_wire", sku: "COP-WIRE", name: "Copper Wire 2.5mm", category: "Electrical", unitPrice: 2200, costPrice: 1680, stockOnHand: 80, stockReserved: 6, reorderPoint: 15 },
    { id: "prod_box", sku: "PKG-BOX-M", name: "Carton Box Medium", category: "Packaging", unitPrice: 28, costPrice: 16, stockOnHand: 420, stockReserved: 40, reorderPoint: 100 },
    { id: "prod_oil", sku: "HYD-OIL", name: "Hydraulic Oil 20L", category: "Industrial", unitPrice: 3100, costPrice: 2400, stockOnHand: 70, stockReserved: 0, reorderPoint: 10 },
    { id: "prod_helm", sku: "SAF-HLM", name: "Safety Helmet", category: "Safety", unitPrice: 390, costPrice: 240, stockOnHand: 8, stockReserved: 0, reorderPoint: 15 },
    { id: "prod_alu", sku: "ALU-SHT", name: "Aluminium Sheet 2mm", category: "Metals", unitPrice: 2750, costPrice: 2100, stockOnHand: 60, stockReserved: 5, reorderPoint: 12 },
  ];

  const orders: SalesOrder[] = [
    order("so_1001", "SO-1001", customers[0], [line(products[0], 80), line(products[6], 40)], 4, "CONFIRMED", null, [], "2026-12-12T08:10:00.000Z"),
    order("so_1002", "SO-1002", customers[2], [line(products[2], 20), line(products[5], 6)], 2, "CONFIRMED", null, [], "2026-12-13T10:22:00.000Z"),
    order("so_1003", "SO-1003", customers[3], [line(products[3], 30)], 0, "CONFIRMED", null, [], "2026-12-14T07:45:00.000Z"),
    order("so_1004", "SO-1004", customers[5], [line(products[1], 40), line(products[7], 8)], 5, "CONFIRMED", null, [], "2026-12-15T11:05:00.000Z"),
    order("so_1005", "SO-1005", customers[6], [line(products[8], 12), line(products[6], 60)], 3, "CONFIRMED", null, [], "2026-12-16T09:18:00.000Z"),
    order("so_1006", "SO-1006", customers[8], [line(products[4], 18), line(products[1], 6)], 0, "CONFIRMED", null, [], "2026-12-16T14:40:00.000Z"),
    order("so_1007", "SO-1007", customers[1], [line(products[5], 12), line(products[9], 8)], 0, "PENDING_APPROVAL", "Paused for Finance sign-off — new buyer order over ₹5L", ["rule_new_buyer"], "2026-12-18T06:12:00.000Z"),
    order("so_1008", "SO-1008", customers[4], [line(products[3], 40)], 18, "PENDING_APPROVAL", "Paused for Management sign-off — discount above 15%", ["rule_discount"], "2026-12-18T12:30:00.000Z"),
    order("so_1009", "SO-1009", customers[7], [line(products[2], 10)], 0, "BLOCKED", "Stopped — overdue balance is above the credit story for this buyer", ["rule_credit"], "2026-12-19T08:05:00.000Z"),
    order("so_1010", "SO-1010", customers[0], [line(products[0], 50)], 6, "CONFIRMED", null, [], "2026-12-19T15:20:00.000Z"),
    order("so_1011", "SO-1011", customers[2], [line(products[5], 4)], 1, "DRAFT", null, [], "2026-12-20T05:00:00.000Z"),
    order("so_1012", "SO-1012", customers[3], [line(products[9], 10), line(products[7], 4)], 2, "CONFIRMED", null, [], "2026-12-20T09:10:00.000Z"),
  ];

  // Fix the blocked order reason to plain language.
  orders[8].holdReason = "Stopped — overdue balance is higher than this buyer's credit limit";
  orders[6].total = 612400;
  orders[6].subtotal = 612400;
  orders[6].triggeredRuleNames = ["Sales check · over ₹5L · new buyer · needs sign-off"];
  orders[7].triggeredRuleNames = ["Sales check · needs sign-off"];

  const invoices: Invoice[] = [
    invoice("inv_01", "INV-2101", orders[0], "paid", "2026-12-26"),
    invoice("inv_02", "INV-2102", orders[1], "unpaid", "2026-12-30"),
    invoice("inv_03", "INV-2103", orders[2], "paid", "2026-12-28"),
    invoice("inv_04", "INV-2104", orders[3], "overdue", "2026-12-18"),
    invoice("inv_05", "INV-2105", orders[4], "unpaid", "2027-01-04"),
    invoice("inv_06", "INV-2106", orders[5], "paid", "2026-12-29"),
    invoice("inv_07", "INV-2107", orders[9], "unpaid", "2027-01-02"),
    invoice("inv_08", "INV-2108", orders[11], "overdue", "2026-12-22"),
  ];

  const purchaseOrders: PurchaseOrder[] = [
    {
      id: "po_01",
      number: "PO-3101",
      productId: products[2].id,
      sku: products[2].sku,
      productName: products[2].name,
      qty: 40,
      vendor: "BrightLite Electricals",
      status: "DRAFT",
      reason: "LED panels are below the 20-unit watch line",
      createdAt: "2026-12-19T10:00:00.000Z",
    },
    {
      id: "po_02",
      number: "PO-3102",
      productId: products[8].id,
      sku: products[8].sku,
      productName: products[8].name,
      qty: 50,
      vendor: "SafeGuard Supplies",
      status: "DRAFT",
      reason: "Helmets fell below the reorder point",
      createdAt: "2026-12-19T10:05:00.000Z",
    },
  ];

  const rules: Rule[] = [
    ruleFrom("rule_new_buyer", EXAMPLE_STARTERS[0], true),
    ruleFrom("rule_low_stock", EXAMPLE_STARTERS[1], true),
    ruleFrom("rule_discount", EXAMPLE_STARTERS[2], true),
    ruleFrom("rule_credit", EXAMPLE_STARTERS[3], true),
  ];

  const approvals: Approval[] = [
    {
      id: "appr_01",
      orderId: orders[6].id,
      orderNumber: orders[6].number,
      customerName: orders[6].customerName,
      amount: orders[6].total,
      department: "Finance",
      status: "pending",
      reason: "Paused for Finance sign-off — ₹6.1L order from a new buyer",
      createdAt: orders[6].createdAt,
      decidedAt: null,
    },
    {
      id: "appr_02",
      orderId: orders[7].id,
      orderNumber: orders[7].number,
      customerName: orders[7].customerName,
      amount: orders[7].total,
      department: "Management",
      status: "pending",
      reason: "Paused for Management sign-off — 18% discount on a foods order",
      createdAt: orders[7].createdAt,
      decidedAt: null,
    },
  ];

  const logs: ExecutionLog[] = [
    log(1, rules[0], orders[6], "Paused a ₹6.1L order from Patel Auto Parts for Finance sign-off because the buyer is new and the order is over ₹5L. Reserved copper wire and aluminium sheet for 48 hours.", ["Sales", "Inventory", "Approvals"]),
    log(2, rules[2], orders[7], "Paused Banerjee Foods because the 18% discount is above the 15% guardrail. Management needs to sign off before the order can move.", ["Sales", "Approvals"]),
    log(3, rules[3], orders[8], "Stopped a Nair Logistics order because their overdue balance is higher than the credit limit. Finance was alerted.", ["Sales", "Approvals"]),
    log(4, rules[1], null, "LED Panel 18W dropped to 18 units, so a draft purchase for 40 units was created and Ops was alerted.", ["Inventory", "Purchase"]),
    log(5, rules[1], null, "Safety Helmets are at 8 units, below the reorder point. A draft purchase for 50 units is waiting in Purchases.", ["Inventory", "Purchase"]),
  ];

  return {
    customers,
    products,
    orders,
    invoices,
    purchaseOrders,
    approvals,
    rules,
    logs,
    counters: { order: 1012, invoice: 2108, purchase: 3102, approval: 2, log: 5, rule: 4 },
  };
}

const EXAMPLE_STARTERS = [
  "If a sales order is over ₹5L from a new customer, hold it for Finance approval and reserve stock for 48 hours",
  "If any SKU drops below 20 units, auto-draft a vendor PO and alert Ops",
  "If discount is above 15%, lock the discount and hold for Management approval",
  "If a customer's overdue balance is above their credit limit, block the order and alert Finance",
];

function ruleFrom(id: string, text: string, enabled: boolean): Rule {
  const workflow = compileDeterministic(text);
  return { ...workflow, id, enabled, createdAt: SEED_TIME };
}

function line(product: Product, qty: number) {
  return {
    productId: product.id,
    sku: product.sku,
    name: product.name,
    qty,
    unitPrice: product.unitPrice,
    lineTotal: product.unitPrice * qty,
  };
}

function order(
  id: string,
  number: string,
  customer: Customer,
  lines: SalesOrder["lines"],
  discountPct: number,
  status: SalesOrder["status"],
  holdReason: string | null,
  triggeredRuleIds: string[],
  createdAt: string,
): SalesOrder {
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const total = Math.round(subtotal * (1 - discountPct / 100));
  const cost = lines.reduce((sum, l) => {
    return sum + l.qty * (l.unitPrice * 0.68);
  }, 0);
  const marginPct = total === 0 ? 0 : Math.round(((total - cost) / total) * 1000) / 10;
  return {
    id,
    number,
    customerId: customer.id,
    customerName: customer.name,
    lines,
    subtotal,
    discountPct,
    total,
    marginPct,
    status,
    holdReason,
    triggeredRuleIds,
    triggeredRuleNames: [],
    reservedUntil: status === "PENDING_APPROVAL" ? "2026-12-22T06:12:00.000Z" : null,
    createdAt,
  };
}

function invoice(id: string, number: string, orderRow: SalesOrder, status: Invoice["status"], dueDate: string): Invoice {
  return {
    id,
    number,
    orderId: orderRow.id,
    customerId: orderRow.customerId,
    customerName: orderRow.customerName,
    amount: orderRow.total,
    status,
    dueDate,
  };
}

function log(
  n: number,
  rule: Rule,
  orderRow: SalesOrder | null,
  sentence: string,
  modules: ExecutionLog["modules"],
): ExecutionLog {
  return {
    id: nid("log", n),
    timestamp: orderRow?.createdAt ?? SEED_TIME,
    ruleId: rule.id,
    ruleName: rule.name,
    orderId: orderRow?.id ?? null,
    sentence,
    modules,
  };
}
