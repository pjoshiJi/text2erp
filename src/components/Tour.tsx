"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const STEPS = [
  {
    title: "Type or speak any business rule",
    body: "Write it, or tap the mic and say it out loud. The studio turns that sentence into a live flow.",
  },
  {
    title: "See the flow",
    body: "When this happens → Check this → Do this automatically. Zoom, pan, and tap a saved rule to inspect it.",
  },
  {
    title: "Dry-run before you go live",
    body: "Preview which past orders or products would match, and how much value the rule would catch.",
  },
  {
    title: "Watch a matching order run",
    body: "One click fires a realistic order. Stock, sign-off, and the audit trail update beside the canvas.",
  },
];

const KEY = "text2erp-tour-dismissed";

export function Tour() {
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    if (window.localStorage.getItem(KEY) === "1") return;
    setStep(0);
  }, []);

  function dismiss() {
    window.localStorage.setItem(KEY, "1");
    setStep(null);
  }

  return (
    <AnimatePresence>
      {step != null ? (
        <motion.div
          className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-line bg-card p-4 shadow-[0_16px_40px_rgba(24,24,27,0.12)] sm:left-auto"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 12, opacity: 0 }}
        >
          <p className="font-mono text-[11px] text-muted">
            {step + 1} / {STEPS.length}
          </p>
          <h3 className="mt-1 text-base font-semibold">{STEPS[step].title}</h3>
          <p className="mt-2 text-sm leading-6 text-muted">{STEPS[step].body}</p>
          <div className="mt-4 flex items-center justify-between">
            <button type="button" onClick={dismiss} className="text-sm text-muted">
              Skip
            </button>
            <button
              type="button"
              onClick={() => (step === STEPS.length - 1 ? dismiss() : setStep(step + 1))}
              className="rounded-full bg-ink px-4 py-2 text-sm text-white"
            >
              {step === STEPS.length - 1 ? "Start using it" : "Next"}
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
