"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, Square } from "lucide-react";
import {
  DEMO_VOICE_MS,
  DEMO_VOICE_RULE,
  getSpeechRecognition,
  prefersReducedMotion,
  syntheticVoiceLevel,
  transcriptFromEvent,
  wordsUpTo,
  type SpeechRecognitionLike,
} from "@/lib/speech";
import { SiriOrb } from "./SiriOrb";

type Mode = "idle" | "listening" | "demo";

export function VoiceToRule({
  text,
  setText,
  onCompile,
  busy,
}: {
  text: string;
  setText: (value: string) => void;
  onCompile: (value?: string) => Promise<void>;
  busy: string | null;
}) {
  const [mode, setMode] = useState<Mode>("idle");
  const [level, setLevel] = useState(0.12);
  const [hint, setHint] = useState("Listening… speak your rule");
  const [reducedMotion, setReducedMotion] = useState(false);

  const modeRef = useRef<Mode>("idle");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const demoTimerRef = useRef<number>(0);
  const silenceTimerRef = useRef<number>(0);
  const spokenRef = useRef("");
  const finishingRef = useRef(false);
  const onCompileRef = useRef(onCompile);
  const setTextRef = useRef(setText);
  onCompileRef.current = onCompile;
  setTextRef.current = setText;

  useEffect(() => {
    setReducedMotion(prefersReducedMotion());
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (demoTimerRef.current) window.clearTimeout(demoTimerRef.current);
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        try {
          recognition.abort();
        } catch {
          // Recognition may already have ended.
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (audioRef.current) {
        void audioRef.current.close().catch(() => undefined);
        audioRef.current = null;
      }
    };
  }, []);

  function setModeSafe(next: Mode) {
    modeRef.current = next;
    setMode(next);
  }

  function stopTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    analyserRef.current = null;
    if (audioRef.current) {
      void audioRef.current.close().catch(() => undefined);
      audioRef.current = null;
    }
  }

  function stopTimers() {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    if (demoTimerRef.current) window.clearTimeout(demoTimerRef.current);
    if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
    rafRef.current = 0;
    demoTimerRef.current = 0;
    silenceTimerRef.current = 0;
  }

  function stopRecognition() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      try {
        recognition.stop();
      } catch {
        // Recognition may already have ended.
      }
    }
  }

  function stopAll(compile: boolean) {
    stopTimers();
    stopRecognition();
    stopTracks();
    const spoken = spokenRef.current.trim();
    finishingRef.current = false;
    spokenRef.current = "";
    setLevel(0.12);
    setModeSafe("idle");
    if (compile && spoken.length >= 3) void onCompileRef.current(spoken);
  }

  function finishAndCompile() {
    if (finishingRef.current || modeRef.current === "idle") return;
    finishingRef.current = true;
    stopAll(true);
  }

  function armSilenceTimer() {
    if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = window.setTimeout(() => {
      if (spokenRef.current.trim().length >= 3) finishAndCompile();
    }, 1400);
  }

  function pulseFromAnalyser() {
    const analyser = analyserRef.current;
    if (!analyser || modeRef.current !== "listening") return;
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) {
      const centered = (data[i] - 128) / 128;
      sum += centered * centered;
    }
    const rms = Math.sqrt(sum / data.length);
    const next = Math.min(1, Math.max(0.1, rms * 4.2));
    setLevel((current) => current * 0.62 + next * 0.38);
    rafRef.current = window.requestAnimationFrame(pulseFromAnalyser);
  }

  async function attachMicrophone(): Promise<boolean> {
    if (!navigator.mediaDevices?.getUserMedia) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return true;
      const audio = new AudioCtx();
      audioRef.current = audio;
      if (audio.state === "suspended") await audio.resume();
      const source = audio.createMediaStreamSource(stream);
      const analyser = audio.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyserRef.current = analyser;
      rafRef.current = window.requestAnimationFrame(pulseFromAnalyser);
      return true;
    } catch {
      stopTracks();
      return false;
    }
  }

  function startDemo(reason?: string) {
    stopRecognition();
    stopTracks();
    stopTimers();
    finishingRef.current = false;
    spokenRef.current = "";
    setTextRef.current("");
    setHint(reason ?? "Demo voice · speaking a sample rule");
    setModeSafe("demo");
    const started = performance.now();

    const tick = () => {
      if (modeRef.current !== "demo") return;
      const elapsed = performance.now() - started;
      const progress = Math.min(1, elapsed / DEMO_VOICE_MS);
      const spoken = wordsUpTo(DEMO_VOICE_RULE, progress);
      spokenRef.current = spoken;
      setTextRef.current(spoken);
      setLevel(syntheticVoiceLevel(elapsed));
      if (progress >= 1) {
        spokenRef.current = DEMO_VOICE_RULE;
        setTextRef.current(DEMO_VOICE_RULE);
        demoTimerRef.current = window.setTimeout(() => finishAndCompile(), 180);
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }

  async function startListening() {
    if (busy === "compile" || modeRef.current !== "idle") return;
    finishingRef.current = false;
    spokenRef.current = "";
    setTextRef.current("");
    setHint("Listening… speak your rule");
    setModeSafe("listening");

    const Recognition = getSpeechRecognition();
    const micOk = await attachMicrophone();
    if ((modeRef.current as Mode) !== "listening") return;

    if (!Recognition || !micOk) {
      startDemo(
        !Recognition
          ? "Demo voice · this browser has no speech recognition"
          : "Demo voice · microphone permission was denied",
      );
      return;
    }

    try {
      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-IN";
      recognition.onresult = (event) => {
        const { text: spoken } = transcriptFromEvent(event);
        if (!spoken) return;
        spokenRef.current = spoken;
        setTextRef.current(spoken);
        armSilenceTimer();
      };
      recognition.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          startDemo("Demo voice · microphone permission was denied");
          return;
        }
        if (event.error === "no-speech" && spokenRef.current.trim().length < 3) {
          setHint("No speech heard. Try again, or use Demo Voice.");
        }
      };
      recognition.onend = () => {
        if (modeRef.current !== "listening") return;
        if (spokenRef.current.trim().length >= 3) finishAndCompile();
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      startDemo("Demo voice · speech recognition could not start");
    }
  }

  const listening = mode !== "idle";

  return (
    <div className={`rule-bar-shell ${listening ? "is-listening" : ""}`}>
      {!listening ? (
        <div className="mb-2 flex justify-end sm:hidden">
          <button
            type="button"
            disabled={busy === "compile"}
            onClick={() => void startListening()}
            className="voice-new-pill inline-flex h-7 items-center rounded-full bg-accent px-2.5 font-semibold tracking-[0.08em] text-white disabled:opacity-50"
            aria-label="New voice command. Speak a business rule"
          >
            NEW · Voice
          </button>
        </div>
      ) : null}
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={(event) => {
          event.preventDefault();
          void onCompile();
        }}
      >
        <div className="relative min-w-0 flex-1">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="If a sales order is over ₹5L from a new customer, hold it for Finance approval…"
            className="h-12 w-full rounded-xl border border-line bg-paper py-2 pl-3 pr-12 text-sm outline-none focus:border-ink"
            aria-label="Business rule in plain English"
          />
          <button
            type="button"
            aria-label={listening ? "Stop voice input" : "Speak a business rule"}
            aria-pressed={listening}
            disabled={busy === "compile"}
            onClick={() => {
              if (listening) stopAll(false);
              else void startListening();
            }}
            className={`voice-mic absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border transition ${
              listening
                ? "border-accent bg-accent text-white shadow-[0_0_0_4px_rgba(217,72,30,0.16)]"
                : "border-line bg-white text-ink hover:border-ink"
            } disabled:opacity-50`}
          >
            {listening ? <Square size={13} fill="currentColor" /> : <Mic size={16} />}
          </button>
        </div>
        {!listening ? (
          <button
            type="button"
            disabled={busy === "compile"}
            onClick={() => void startListening()}
            className="voice-new-pill hidden h-8 shrink-0 items-center rounded-full bg-accent px-2.5 font-semibold tracking-[0.08em] text-white disabled:opacity-50 sm:inline-flex"
            aria-label="New voice command. Speak a business rule"
          >
            NEW · Voice
          </button>
        ) : null}
        <button
          type="submit"
          disabled={busy === "compile"}
          className="h-12 rounded-xl bg-accent px-5 text-sm font-medium text-white disabled:opacity-60"
        >
          {busy === "compile" ? "Reading…" : "Build the flow"}
        </button>
      </form>

      <AnimatePresence>
        {listening ? (
          <motion.div
            className="voice-listen-panel mt-3 overflow-hidden rounded-2xl border border-line bg-paper"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
            role="status"
            aria-live="polite"
          >
            <div className="flex flex-col items-center gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-5">
              <SiriOrb level={level} reducedMotion={reducedMotion} size={148} />
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <p className="text-sm font-medium text-ink">{hint}</p>
                <p className="mt-1 min-h-10 text-sm leading-6 text-muted">
                  {text.trim() || "Words appear in the rule bar as you speak. The flow builds when you pause."}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    onClick={() => startDemo("Demo voice · speaking a sample rule")}
                    className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium hover:border-ink"
                  >
                    Try Demo Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => stopAll(false)}
                    className="rounded-full border border-line px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
