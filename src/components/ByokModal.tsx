"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { KeyRound, X } from "lucide-react";
import {
  DEFAULT_BYOK_BASE_URL,
  DEFAULT_BYOK_MODEL,
  clearByok,
  emptyByok,
  readByok,
  saveByok,
  type ByokSettings,
} from "@/lib/byok";

export function ByokModal({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [form, setForm] = useState<ByokSettings>(emptyByok());

  useEffect(() => {
    if (open) setForm(readByok());
  }, [open]);

  function save() {
    saveByok(form);
    onChanged();
    onClose();
  }

  function clear() {
    clearByok();
    setForm(emptyByok());
    onChanged();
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
            aria-labelledby="byok-title"
            className="w-full max-w-md rounded-2xl border border-line bg-card p-5 shadow-[0_24px_60px_rgba(24,24,27,0.16)]"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-accent">
                  <KeyRound size={16} /> Optional
                </p>
                <h2 id="byok-title" className="mt-1 text-xl font-semibold">
                  AI Key (BYOK)
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  The studio already compiles rules with no key. If you add your own OpenAI-compatible key, compiling tries that endpoint from this browser first, then falls back to the built-in compiler.
                </p>
              </div>
              <button type="button" onClick={onClose} className="rounded-full border border-line p-2" aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <label className="mt-4 block text-xs text-muted">
              API key
              <input
                type="password"
                value={form.apiKey}
                onChange={(event) => setForm({ ...form, apiKey: event.target.value })}
                placeholder="Paste your key"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3 font-mono text-sm text-ink"
                autoComplete="off"
              />
            </label>
            <label className="mt-3 block text-xs text-muted">
              Base URL
              <input
                value={form.baseUrl}
                onChange={(event) => setForm({ ...form, baseUrl: event.target.value })}
                placeholder={DEFAULT_BYOK_BASE_URL}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3 font-mono text-sm text-ink"
              />
            </label>
            <p className="mt-1 text-[11px] leading-5 text-muted">
              Works with OpenAI-compatible endpoints such as Groq, OpenRouter, Together, or a custom URL.
            </p>
            <label className="mt-3 block text-xs text-muted">
              Model
              <input
                value={form.model}
                onChange={(event) => setForm({ ...form, model: event.target.value })}
                placeholder={DEFAULT_BYOK_MODEL}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3 font-mono text-sm text-ink"
              />
            </label>

            <p className="mt-4 rounded-xl bg-paper px-3 py-2 text-xs leading-5 text-muted">
              Stored only in your browser. The host never receives this key.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={save} className="rounded-full bg-ink px-4 py-2 text-sm text-white">
                Save key
              </button>
              <button type="button" onClick={clear} className="rounded-full border border-line px-4 py-2 text-sm">
                Clear key
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
