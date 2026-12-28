import { WorkflowSchema } from "./schema";
import type { Workflow } from "./types";

export type ByokSettings = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

export const BYOK_STORAGE_KEY = "text2erp-byok";
export const DEFAULT_BYOK_BASE_URL = "https://api.openai.com/v1";
export const DEFAULT_BYOK_MODEL = "gpt-4o-mini";

export function emptyByok(): ByokSettings {
  return { apiKey: "", baseUrl: DEFAULT_BYOK_BASE_URL, model: DEFAULT_BYOK_MODEL };
}

export function readByok(): ByokSettings {
  if (typeof window === "undefined") return emptyByok();
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return emptyByok();
    const parsed = JSON.parse(raw) as Partial<ByokSettings>;
    return {
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      baseUrl: typeof parsed.baseUrl === "string" && parsed.baseUrl.trim() ? parsed.baseUrl.trim() : DEFAULT_BYOK_BASE_URL,
      model: typeof parsed.model === "string" && parsed.model.trim() ? parsed.model.trim() : DEFAULT_BYOK_MODEL,
    };
  } catch {
    return emptyByok();
  }
}

export function saveByok(settings: ByokSettings): void {
  window.localStorage.setItem(
    BYOK_STORAGE_KEY,
    JSON.stringify({
      apiKey: settings.apiKey.trim(),
      baseUrl: settings.baseUrl.trim() || DEFAULT_BYOK_BASE_URL,
      model: settings.model.trim() || DEFAULT_BYOK_MODEL,
    }),
  );
}

export function clearByok(): void {
  window.localStorage.removeItem(BYOK_STORAGE_KEY);
}

export function hasByokKey(settings = readByok()): boolean {
  return settings.apiKey.trim().length > 0;
}

export async function compileWithByok(text: string, settings: ByokSettings): Promise<Workflow> {
  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.apiKey.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: settings.model.trim() || DEFAULT_BYOK_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Compile a business rule into JSON with keys name, naturalLanguage, trigger (ORDER_CREATED|STOCK_CHANGED|INVOICE_OVERDUE), conditions[{field,operator,value}], actions[{type,department,hours,message,maxDiscountPct,qty}]. Fields: orderTotal, discountPct, marginPct, customerIsNew, customerRegion, overdueBalance, creditLimit, overdueExceedsCredit, stockOnHand, belowReorderPoint, invoiceOverdue. Operators: gt, lt, gte, lte, eq, neq. Actions: HOLD_FOR_APPROVAL, RESERVE_STOCK, BLOCK_ORDER, DRAFT_PURCHASE_ORDER, LOCK_DISCOUNT, SEND_ALERT. Departments: Finance, Ops, Management. Amounts in rupees as numbers.",
          },
          { role: "user", content: text.slice(0, 500) },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("The saved key could not compile that rule.");
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty compiler response");
    const parsed = JSON.parse(content) as Record<string, unknown>;
    parsed.naturalLanguage = text.trim().slice(0, 500);
    return WorkflowSchema.parse(parsed);
  } finally {
    window.clearTimeout(timer);
  }
}

function normalizeBaseUrl(value: string): string {
  const trimmed = (value || DEFAULT_BYOK_BASE_URL).trim().replace(/\/$/, "");
  const url = new URL(trimmed);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Base URL must start with http or https");
  }
  return trimmed;
}
