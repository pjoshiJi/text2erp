export const DEMO_VOICE_RULE =
  "If a Karnataka order is over ₹4L from a new buyer, hold it for Finance approval and reserve stock for 24 hours";

export const DEMO_VOICE_MS = 3500;

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0: { transcript: string };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechRecognitionErrorLike = {
  error: string;
};

export type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function transcriptFromEvent(event: SpeechRecognitionEventLike): { text: string; isFinal: boolean } {
  let text = "";
  let isFinal = true;
  for (let i = 0; i < event.results.length; i += 1) {
    const result = event.results[i];
    text += result[0]?.transcript ?? "";
    if (!result.isFinal) isFinal = false;
  }
  return { text: text.trim(), isFinal };
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function syntheticVoiceLevel(elapsedMs: number): number {
  const t = elapsedMs / 1000;
  const syllable = 0.28 + 0.52 * Math.abs(Math.sin(t * 9.4));
  const phrase = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.15));
  const breath = Math.sin(t * 1.35) > -0.78 ? 1 : 0.18;
  return Math.min(1, syllable * phrase * breath);
}

export function wordsUpTo(sentence: string, progress: number): string {
  const words = sentence.split(/\s+/).filter(Boolean);
  if (progress >= 1) return sentence;
  const count = Math.max(1, Math.ceil(words.length * Math.max(0, progress)));
  return words.slice(0, count).join(" ");
}
