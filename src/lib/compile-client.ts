import { compileWithByok, hasByokKey, readByok } from "./byok";
import { compileRule } from "./compiler";
import { isStaticErp } from "./runtime";
import type { CompileResult, Workflow } from "./types";

export async function compilePlainEnglish(text: string): Promise<CompileResult> {
  const settings = readByok();
  if (hasByokKey(settings)) {
    try {
      const workflow = await compileWithByok(text, settings);
      return { workflow, source: "deterministic" };
    } catch {
      // Fall through to the built-in compiler so a live demo never stalls.
    }
  }
  if (isStaticErp()) return compileRule(text);
  const response = await fetch("/api/compile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const data = (await response.json()) as { workflow?: Workflow; error?: string };
  if (!response.ok || !data.workflow) {
    throw new Error(data.error ?? "Could not read that rule");
  }
  return { workflow: data.workflow, source: "deterministic" };
}
