import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getVoiceAvailability,
  subscribeVoiceAvailability,
  type VoiceAvailability,
} from "../../audio/voiceAvailability";

const TEST_VOICE = {
  voiceURI: "com.example.voice",
  name: "Test Voice",
  lang: "en-US",
  default: true,
  localService: true,
} as SpeechSynthesisVoice;

interface SynthFixture {
  setVoices: (voices: SpeechSynthesisVoice[]) => void;
  fireVoicesChanged: () => void;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
}

/** Installs a controllable speechSynthesis global. */
function stubSynth(
  initialVoices: SpeechSynthesisVoice[],
  options: { canWatch?: boolean; getVoices?: unknown } = {},
): SynthFixture {
  let voices = initialVoices;
  const listeners = new Set<() => void>();
  const addEventListener = vi.fn((event: string, listener: () => void) => {
    if (event === "voiceschanged") listeners.add(listener);
  });
  const removeEventListener = vi.fn((event: string, listener: () => void) => {
    if (event === "voiceschanged") listeners.delete(listener);
  });
  const synth: Record<string, unknown> = {
    getVoices: options.getVoices ?? vi.fn(() => voices),
  };
  if (options.canWatch !== false) {
    synth.addEventListener = addEventListener;
  }
  synth.removeEventListener = removeEventListener;
  vi.stubGlobal("speechSynthesis", synth);
  return {
    setVoices(next: SpeechSynthesisVoice[]) {
      voices = next;
    },
    fireVoicesChanged() {
      for (const listener of [...listeners]) listener();
    },
    addEventListener,
    removeEventListener,
  };
}

describe("voiceAvailability", () => {
  let unsubscribes: Array<() => void> = [];

  function subscribe(listener: (status: VoiceAvailability) => void): void {
    unsubscribes.push(subscribeVoiceAvailability(listener));
  }

  beforeEach(() => {
    unsubscribes = [];
  });

  afterEach(() => {
    for (const unsubscribe of unsubscribes) unsubscribe();
    unsubscribes = [];
    vi.unstubAllGlobals();
  });

  it("reports available immediately when voices are already present", () => {
    stubSynth([TEST_VOICE]);

    expect(getVoiceAvailability()).toBe("available");
  });

  it("stays pending on a transient empty read, then reports available when voices arrive (AC-9)", () => {
    const fixture = stubSynth([]);
    const listener = vi.fn<(status: VoiceAvailability) => void>();
    subscribe(listener);

    // The empty first read is not a verdict: engines populate voices
    // asynchronously, so nothing may be reported unavailable yet.
    expect(getVoiceAvailability()).toBe("pending");
    expect(listener).not.toHaveBeenCalled();

    fixture.setVoices([TEST_VOICE]);
    fixture.fireVoicesChanged();

    expect(getVoiceAvailability()).toBe("available");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith("available");
  });

  it("reports unavailable only once voiceschanged settles on an empty list, with no premature notice (AC-9)", () => {
    const fixture = stubSynth([]);
    const listener = vi.fn<(status: VoiceAvailability) => void>();
    subscribe(listener);

    expect(getVoiceAvailability()).toBe("pending");
    expect(listener).not.toHaveBeenCalled();

    fixture.fireVoicesChanged();

    expect(getVoiceAvailability()).toBe("unavailable");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith("unavailable");
  });

  it("reports unavailable immediately when synthesis is absent", () => {
    vi.stubGlobal("speechSynthesis", undefined);

    expect(getVoiceAvailability()).toBe("unavailable");
  });

  it("reports unavailable when getVoices is missing", () => {
    const synth: Record<string, unknown> = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("speechSynthesis", synth);

    expect(getVoiceAvailability()).toBe("unavailable");
  });

  it("reports unavailable without throwing when getVoices throws", () => {
    stubSynth([], {
      getVoices: vi.fn(() => {
        throw new Error("engine unavailable");
      }),
    });

    expect(() => getVoiceAvailability()).not.toThrow();
    expect(getVoiceAvailability()).toBe("unavailable");
  });

  it("decides immediately on an engine that cannot fire voiceschanged", () => {
    stubSynth([], { canWatch: false });

    expect(getVoiceAvailability()).toBe("unavailable");
  });

  it("keeps reporting live changes after settling", () => {
    const fixture = stubSynth([TEST_VOICE]);
    const listener = vi.fn<(status: VoiceAvailability) => void>();
    subscribe(listener);
    expect(getVoiceAvailability()).toBe("available");
    expect(listener).not.toHaveBeenCalled();

    fixture.setVoices([]);
    fixture.fireVoicesChanged();
    expect(listener).toHaveBeenLastCalledWith("unavailable");

    fixture.setVoices([TEST_VOICE]);
    fixture.fireVoicesChanged();
    expect(listener).toHaveBeenLastCalledWith("available");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("does not notify a listener after it unsubscribes, and detaches from the engine", () => {
    const fixture = stubSynth([]);
    const listener = vi.fn<(status: VoiceAvailability) => void>();
    subscribe(listener);
    unsubscribes.at(-1)?.();

    expect(fixture.removeEventListener).toHaveBeenCalledWith("voiceschanged", expect.any(Function));

    fixture.setVoices([TEST_VOICE]);
    fixture.fireVoicesChanged();

    expect(listener).not.toHaveBeenCalled();
  });

  it("only attaches to the engine once subscribed, not on a plain read", () => {
    const fixture = stubSynth([]);

    expect(getVoiceAvailability()).toBe("pending");
    expect(fixture.addEventListener).not.toHaveBeenCalled();

    subscribe(vi.fn());
    expect(fixture.addEventListener).toHaveBeenCalledWith("voiceschanged", expect.any(Function));
  });
});
