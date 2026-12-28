import { z } from "zod";

export const DepartmentSchema = z.enum(["Finance", "Ops", "Management"]);
export const TriggerSchema = z.enum(["ORDER_CREATED", "STOCK_CHANGED", "INVOICE_OVERDUE"]);
export const OperatorSchema = z.enum(["gt", "lt", "gte", "lte", "eq", "neq"]);
export const ActionTypeSchema = z.enum([
  "HOLD_FOR_APPROVAL",
  "RESERVE_STOCK",
  "BLOCK_ORDER",
  "DRAFT_PURCHASE_ORDER",
  "LOCK_DISCOUNT",
  "SEND_ALERT",
]);

export const ConditionSchema = z.object({
  field: z.string().min(1).max(64),
  operator: OperatorSchema,
  value: z.union([z.number(), z.string(), z.boolean()]),
});

export const ActionSchema = z.object({
  type: ActionTypeSchema,
  department: DepartmentSchema.optional(),
  hours: z.number().positive().max(720).optional(),
  message: z.string().max(280).optional(),
  maxDiscountPct: z.number().min(0).max(100).optional(),
  qty: z.number().positive().max(10000).optional(),
});

export const WorkflowSchema = z.object({
  name: z.string().min(1).max(120),
  naturalLanguage: z.string().min(1).max(500),
  trigger: TriggerSchema,
  conditions: z.array(ConditionSchema).max(8),
  actions: z.array(ActionSchema).min(1).max(8),
});

export const CompileRequestSchema = z.object({
  text: z.string().trim().min(3).max(500),
});

export const OrderInputSchema = z.object({
  customerId: z.string().min(1).max(64),
  discountPct: z.number().min(0).max(60),
  lines: z
    .array(
      z.object({
        productId: z.string().min(1).max(64),
        qty: z.number().int().min(1).max(2000),
      }),
    )
    .min(1)
    .max(8),
});

export const RuleToggleSchema = z.object({
  enabled: z.boolean(),
});

export const ApprovalDecisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
});

export type WorkflowInput = z.infer<typeof WorkflowSchema>;
