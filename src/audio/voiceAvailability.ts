/**
 * Live TTS voice availability for the parent guide and Settings status.
 *
 * This mirrors the settled-voice semantics `RoundNarrator` already uses for
 * its caption fallback: many engines populate `getVoices()` asynchronously,
 * so an empty first read is "unknown", not "no voice". The status is:
 *
 * - `available` — the settled voice list is non-empty;
 * - `unavailable` — there is no synthesis engine, `getVoices` is missing or
 *   throws, the engine cannot fire `voiceschanged` and its list is empty, or
 *   `voiceschanged` settled on an empty list;
 * - `pending` — the list is empty so far but the engine can still fire
 *   `voiceschanged`, so no verdict is honest yet (NFR-1: no false
 *   "unavailable" flash while voices are still loading).
 *
 * Subscribers are notified on every later change, including voices arriving
 * after an empty read, without a reload.
 */
export type VoiceAvailability = "pending" | "available" | "unavailable";

/** Listener invoked with the new status whenever voice availability changes. */
export type VoiceAvailabilityListener = (status: VoiceAvailability) => void;

/** The browser's speech engine, when there is one. */
function speechSynthesisOrUndefined(): SpeechSynthesis | undefined {
  if (typeof window === "undefined") return undefined;
  return window.speechSynthesis as SpeechSynthesis | undefined;
}

/**
 * The engine's current voices, or null when it cannot be asked at all
 * (missing or throwing `getVoices`). A null here is a settled `unavailable`,
 * per the spec's edge cases — there is no list to wait on.
 */
function readVoices(synth: SpeechSynthesis): SpeechSynthesisVoice[] | null {
  if (typeof synth.getVoices !== "function") return null;
  try {
    return synth.getVoices() ?? [];
  } catch {
    return null;
  }
}

/** Whether the engine can still deliver a later voice list. */
function canWatch(synth: SpeechSynthesis): boolean {
  return typeof synth.addEventListener === "function";
}

const listeners = new Set<VoiceAvailabilityListener>();

/** Last status reported to subscribers, so only flips notify. */
let currentStatus: VoiceAvailability | null = null;

/** The engine `voicesSettled` refers to; a different engine resets it. */
let trackedSynth: SpeechSynthesis | undefined;

/** True once the tracked engine has fired voiceschanged at least once. */
let voicesSettled = false;

/** The engine the voiceschanged handler is attached to, if any. */
let listenedSynth: SpeechSynthesis | undefined;

/** Forgets the previous engine's settled verdict when the engine changes. */
function syncSynth(synth: SpeechSynthesis | undefined): void {
  if (synth !== trackedSynth) {
    trackedSynth = synth;
    voicesSettled = false;
  }
}

function computeStatus(): VoiceAvailability {
  const synth = speechSynthesisOrUndefined();
  syncSynth(synth);
  if (synth === undefined) return "unavailable";
  const voices = readVoices(synth);
  if (voices === null) return "unavailable";
  if (voices.length > 0) return "available";
  if (voicesSettled) return "unavailable";
  return canWatch(synth) ? "pending" : "unavailable";
}

/** Recomputes the status and notifies subscribers only when it flipped. */
function refreshStatus(): VoiceAvailability {
  const status = computeStatus();
  if (status !== currentStatus) {
    currentStatus = status;
    for (const listener of [...listeners]) listener(status);
  }
  return status;
}

/** Captures the settled voice list; live flips keep flowing afterwards. */
const handleVoicesChanged = (): void => {
  voicesSettled = true;
  refreshStatus();
};

function detachFromEngine(): void {
  if (listenedSynth === undefined) return;
  try {
    listenedSynth.removeEventListener?.("voiceschanged", handleVoicesChanged);
  } catch {
    // A refusing engine must not break teardown; the subscription is gone
    // from our side either way.
  }
  listenedSynth = undefined;
}

function attachToEngine(): void {
  const synth = speechSynthesisOrUndefined();
  syncSynth(synth);
  if (listenedSynth === synth) return;
  detachFromEngine();
  if (synth === undefined || !canWatch(synth)) return;
  try {
    synth.addEventListener("voiceschanged", handleVoicesChanged);
    listenedSynth = synth;
  } catch {
    // An engine that refuses the listener simply cannot deliver live
    // updates; reads still settle as unavailable when its list is empty.
  }
}

/**
 * The current voice availability. Subscribing is not required for a correct
 * snapshot — it only attaches the live `voiceschanged` listener.
 */
export function getVoiceAvailability(): VoiceAvailability {
  return refreshStatus();
}

/**
 * Subscribes to live voice-availability changes (for example voices arriving
 * after an empty first read). The listener is not called for the status that
 * already holds — read {@link getVoiceAvailability} for the current value —
 * only when it later flips. The returned function unsubscribes, and detaches
 * from the engine once the last listener is gone.
 */
export function subscribeVoiceAvailability(listener: VoiceAvailabilityListener): () => void {
  listeners.add(listener);
  attachToEngine();
  // Baseline silently: a new subscriber reads the current status itself and
  // must not be told the unchanged status as if it were a change.
  currentStatus = computeStatus();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) detachFromEngine();
  };
}
