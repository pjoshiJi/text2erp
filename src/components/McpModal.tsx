"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, PlugZap, X } from "lucide-react";
import { mcpRpc } from "@/lib/client-api";
import { isStaticErp, publicAsset } from "@/lib/runtime";

type ToolInfo = { name: string; description?: string };

export function McpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const staticMode = isStaticErp();
  const endpoint = staticMode ? `${origin}${publicAsset("/")}` : `${origin}/api/mcp`;
  const [tab, setTab] = useState<"mcp" | "openapi" | "curl">("mcp");
  const [copied, setCopied] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [latency, setLatency] = useState<number | null>(null);
  const [tools, setTools] = useState<ToolInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const snippets = useMemo(() => {
    const mcp = `{
  "mcpServers": {
    "text2erp": {
      "url": "${endpoint}"
    }
  }
}`;
    const openapi = staticMode
      ? `GET ${origin}${publicAsset("/openapi.json")}
GET ${origin}${publicAsset("/llms.txt")}`
      : `GET ${origin}/api/openapi.json
GET ${origin}/llms.txt
GET ${origin}/api/mcp`;
    const curl = staticMode
      ? `// GitHub Pages runs MCP JSON-RPC in the browser.
// Use Test Live MCP Connection to call tools/list and tools/call.`
      : `curl -s ${endpoint} \\
  -H 'Content-Type: application/json' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;
    return { mcp, openapi, curl };
  }, [endpoint, origin, staticMode]);

  async function copy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(label);
    window.setTimeout(() => setCopied(null), 1400);
  }

  async function testLive() {
    setTesting(true);
    setError(null);
    const started = performance.now();
    try {
      const listed = (await mcpRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" })) as {
        result?: { tools?: ToolInfo[] };
        error?: { message?: string };
      };
      if (listed.error) throw new Error(listed.error.message ?? "MCP did not answer");
      const called = (await mcpRpc({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "list_workflow_rules", arguments: {} },
      })) as { error?: { message?: string } };
      if (called.error) throw new Error(called.error.message ?? "MCP tool call failed");
      setTools(listed.result?.tools ?? []);
      setLatency(Math.round(performance.now() - started));
    } catch (err) {
      setTools(null);
      setLatency(null);
      setError(err instanceof Error ? err.message : "Could not reach MCP");
    } finally {
      setTesting(false);
    }
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#18181b]/30 p-3 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-labelledby="mcp-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-card p-5 shadow-[0_24px_60px_rgba(24,24,27,0.16)]"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-accent">
                  <PlugZap size={16} /> Live agent connection
                </p>
                <h2 id="mcp-title" className="mt-1 text-xl font-semibold">
                  Connect AI Agent (MCP)
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  {staticMode
                    ? "This static build runs MCP JSON-RPC in the browser. Test the connection to list tools and call a live tool."
                    : "Point any MCP client at this studio. Agents can list rules, create a rule from plain English, simulate an order, and decide approvals."}
                </p>
              </div>
              <button type="button" onClick={onClose} className="rounded-full border border-line p-2" aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-line bg-paper p-3">
              <p className="text-xs text-muted">Live endpoint</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="flex-1 truncate font-mono text-xs text-ink">{endpoint || "/api/mcp"}</code>
                <button
                  type="button"
                  onClick={() => copy("endpoint", endpoint)}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-xs"
                >
                  {copied === "endpoint" ? <Check size={12} /> : <Copy size={12} />}
                  Copy
                </button>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              {(
                [
                  ["mcp", "MCP JSON"],
                  ["openapi", "OpenAPI / REST"],
                  ["curl", "cURL"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`rounded-full px-3 py-1.5 text-xs ${tab === id ? "bg-ink text-white" : "border border-line bg-white"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative mt-3">
              <pre className="overflow-x-auto rounded-xl border border-line bg-[#18181b] p-3 font-mono text-[11px] leading-5 text-[#f7f5f0]">
                {snippets[tab]}
              </pre>
              <button
                type="button"
                onClick={() => copy(tab, snippets[tab])}
                className="absolute right-2 top-2 rounded-full bg-white/10 px-2 py-1 text-[11px] text-white"
              >
                {copied === tab ? "Copied" : "Copy"}
              </button>
            </div>

            <button
              type="button"
              onClick={testLive}
              disabled={testing}
              className="mt-4 inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-white disabled:opacity-60"
            >
              {testing ? "Testing connection…" : "Test Live MCP Connection"}
            </button>

            {latency != null && tools ? (
              <div className="mt-4 rounded-xl border border-emerald/30 bg-emerald-soft p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-emerald">Connected · tools listed live</p>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-emerald">{latency} ms</span>
                </div>
                <ul className="mt-2 space-y-1">
                  {tools.map((tool) => (
                    <li key={tool.name} className="font-mono text-xs text-ink">
                      {tool.name}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {error ? <p className="mt-3 text-sm text-accent">{error}</p> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
