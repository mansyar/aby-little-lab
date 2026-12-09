import { SettingsPanel } from "../../components/SettingsPanel";
import { ROW_HIT_WIDTH, ROW_PITCH } from "../../components/settings/primitives";
import { PROFILE_AVATAR_TEXTURES } from "../../game/profileLogic";
import type { InstallTracker } from "../../utils/pwaInstall";
import { addProfile, getActiveProfile, getProfiles, getSettings } from "../../utils/storage";
import type { MockGameObject, MockScene } from "./SettingsPanel.support";
import {
  configOf,
  createFakeInstallTracker,
  createScene,
  engineHits,
  findImagesByTexture,
  findLastTextByLabel,
  findTextByLabel,
  findTextStartingWith,
  getRectangles,
  hitRectFor,
  listenerCount,
  triggerPointerdown,
} from "./SettingsPanel.support";

const { mockAudio } = vi.hoisted(() => ({
  mockAudio: {
    pauseBGM: vi.fn(),
    playBGM: vi.fn(),
    playCorrect: vi.fn(),
    setBGMEnabled: vi.fn(),
    setSFXEnabled: vi.fn(),
  },
}));

vi.mock("../../audio/AudioManager", () => ({
  AudioManager: {
    getInstance: () => mockAudio,
  },
}));

/**
 * The seam's browser effects are replaced with spies: this file may not open a
 * real picker, write a real download or reload a real page. `backupFilename`
 * stays real — it is pure, and the result line has to name the file the same
 * way the app does. The pure format module is untouched.
 */
vi.mock("../../utils/backupFile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/backupFile")>();
  return {
    ...actual,
    downloadBackup: vi.fn(),
    downloadText: vi.fn(),
    pickBackupFile: vi.fn(),
    reloadApp: vi.fn(),
    saveDiagnostics: vi.fn(),
  };
});

/**
 * `applyImport` writes the whole save, so each case decides its own verdict:
 * a real merge, or a refusal it wants to see on the result line.
 */
vi.mock("../../utils/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/storage")>();
  return { ...actual, applyImport: vi.fn() };
});

vi.mock("phaser", () => {
  class Rectangle {
    static Contains = vi.fn();

    constructor(
      readonly x: number,
      readonly y: number,
      readonly width: number,
      readonly height: number,
    ) {}
  }

  return {
    default: { Geom: { Rectangle } },
    Geom: { Rectangle },
  };
});

describe("SettingsPanel creation and display", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("creates a semi-transparent black backdrop covering the scene", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(scene.add.rectangle).toHaveBeenCalledWith(512, 384, 1024, 768, 0x000000, 0.6);
  });

  it("creates a centered cream panel with a dark outline", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(scene.add.rectangle).toHaveBeenCalledWith(
      512,
      384,
      expect.any(Number),
      expect.any(Number),
      0xfff8e7,
    );
    const panel = scene.add.rectangle.mock.results[1]?.value as MockGameObject;
    expect(panel.setStrokeStyle).toHaveBeenCalledWith(4, 0x2d3748);
  });

  it("displays a Settings title", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(scene.add.text).toHaveBeenCalledWith(
      512,
      expect.any(Number),
      "Settings",
      expect.objectContaining({ color: "#2d3748" }),
    );
  });

  it.each([
    [{ bgmEnabled: true, sfxEnabled: true }, "BGM: ON", "SFX: ON", "#68d391"],
    [{ bgmEnabled: false, sfxEnabled: false }, "BGM: OFF", "SFX: OFF", "#a0aec0"],
  ])("reflects stored toggle state %o", (settings, bgmLabel, sfxLabel, color) => {
    localStorage.setItem("abby-little-lab:v1", JSON.stringify({ stickers: {}, settings }));
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      bgmLabel,
      expect.objectContaining({ color }),
    );
    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      sfxLabel,
      expect.objectContaining({ color }),
    );
  });

  it("gives every toggle label the row pitch band", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    const toggleObjects = scene.add.text.mock.results
      .map((result) => result.value as MockGameObject)
      .filter(
        (_object, index) =>
          scene.add.text.mock.calls[index]?.[2] === "BGM: ON" ||
          scene.add.text.mock.calls[index]?.[2] === "BGM: OFF" ||
          scene.add.text.mock.calls[index]?.[2] === "SFX: ON" ||
          scene.add.text.mock.calls[index]?.[2] === "SFX: OFF" ||
          scene.add.text.mock.calls[index]?.[2] === "Adaptive: ON" ||
          scene.add.text.mock.calls[index]?.[2] === "Adaptive: OFF",
      );
    expect(toggleObjects).toHaveLength(3);
    for (const toggle of toggleObjects) {
      expect(toggle.setInteractive).toHaveBeenCalledWith(
        expect.objectContaining({
          hitArea: expect.objectContaining({
            height: expect.any(Number),
            width: expect.any(Number),
          }),
        }),
      );
      const config = toggle.setInteractive.mock.calls[0]?.[0] as {
        hitArea: { height: number; width: number };
      };
      // The row's pitch is its band: eight rows in a 760px panel cannot each be
      // 64px tall without overlapping a neighbour (the documented exception).
      expect(config.hitArea.width).toBe(ROW_HIT_WIDTH);
      expect(config.hitArea.height).toBe(ROW_PITCH);
    }
  });

  it("renders an Adaptive toggle defaulting to ON", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      "Adaptive: ON",
      expect.objectContaining({ color: "#68d391" }),
    );
  });
});

describe("SettingsPanel row geometry", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  /** The nine main-panel rows, top to bottom, with the install row visible. */
  const ROW_LABELS = [
    "BGM: ON",
    "SFX: ON",
    "Adaptive: ON",
    "Profiles",
    "Progress",
    "Reset Progress",
    "Install App",
    "Voice: Default (device)",
    "Pace: Gentle",
  ];

  it("gives every row one band, so neighbours abut and never overlap", () => {
    const scene = createScene();
    new SettingsPanel(scene as never, createFakeInstallTracker("installable"));

    const rects = ROW_LABELS.map((label) => hitRectFor(scene, label));

    for (let index = 1; index < rects.length; index += 1) {
      const gap = rects[index].top - rects[index - 1].bottom;
      expect(gap).toBeGreaterThanOrEqual(0); // no overlap: the lower row cannot steal the tap
      expect(gap).toBeLessThanOrEqual(1); // and no dead seam between them either
    }

    // One band height for the whole stack: the pitch is the band.
    const heights = rects.map((rect) => rect.bottom - rect.top);
    expect(new Set(heights).size).toBe(1);
  });

  it("spans each toggle's card and reaches its switch", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    const cards = getRectangles(scene).filter(({ args }) => args?.[2] === 400 && args?.[3] === 68);
    const tracks = getRectangles(scene).filter(({ args }) => args?.[2] === 64 && args?.[3] === 32);
    const toggleLabels = ["BGM: ON", "SFX: ON", "Adaptive: ON"];
    expect(cards.slice(0, 3)).toHaveLength(3);
    expect(tracks.slice(0, 3)).toHaveLength(3);

    toggleLabels.forEach((label, index) => {
      const rect = hitRectFor(scene, label);
      const [cardX, , cardWidth] = (cards[index]?.args ?? []) as [number, number, number];

      // The band is the card: its empty space and the label hit the same row.
      expect(rect.left).toBeLessThanOrEqual(cardX - cardWidth / 2);
      expect(rect.right).toBeGreaterThanOrEqual(cardX + cardWidth / 2);

      // The switch graphic is inside it, so the thing that looks like a button
      // is the thing that is tappable.
      const [trackX, trackY] = (tracks[index]?.args ?? []) as [number, number];
      expect(trackX).toBeGreaterThanOrEqual(rect.left);
      expect(trackX).toBeLessThanOrEqual(rect.right);
      expect(trackY).toBeGreaterThanOrEqual(rect.top);
      expect(trackY).toBeLessThanOrEqual(rect.bottom);
    });
  });

  it("keeps the close button above the rows that share its corner", () => {
    const scene = createScene();
    new SettingsPanel(scene as never, createFakeInstallTracker("installable"));

    const close = findTextByLabel(scene, "✕") as MockGameObject;
    const closeRect = hitRectFor(scene, "✕");
    // The BGM band reaches into the ✕'s 96x96 box, bottom right corner and all,
    // so the shared corner is decided by input order rather than by geometry.
    const bgmRect = hitRectFor(scene, "BGM: ON");
    expect(bgmRect.left).toBeLessThan(closeRect.right);
    expect(bgmRect.right).toBeGreaterThan(closeRect.left);
    expect(bgmRect.top).toBeLessThan(closeRect.bottom);
    expect(bgmRect.bottom).toBeGreaterThan(closeRect.top);

    // Raised above the rows after the last of them exists, so no row can cover
    // it; the overlays open later and still land on top of it.
    expect(scene.children.bringToTop).toHaveBeenCalledWith(close);
    const voiceIndex = scene.add.text.mock.calls.findIndex((call) =>
      String(call[2]).startsWith("Voice:"),
    );
    expect(voiceIndex).toBeGreaterThanOrEqual(0);
    expect(scene.children.bringToTop.mock.invocationCallOrder[0]).toBeGreaterThan(
      scene.add.text.mock.invocationCallOrder[voiceIndex],
    );
  });

  it("keeps the close button above page two's rows after a flip", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never, createFakeInstallTracker("installable"));
    const close = findTextByLabel(scene, "✕") as MockGameObject;
    const help = findTextByLabel(scene, "Help") as MockGameObject;

    // Page two's export row shares the same corner as page one's BGM band, and
    // it is built after the ✕, so the invariant has to be restored by every
    // rebuild rather than only by the constructor's one call.
    const card = findTextStartingWith(scene, "Backup & restore") as MockGameObject;
    triggerPointerdown(card);
    expect(panel.backupState().page).toBe(1);

    expect(scene.children.bringToTop).toHaveBeenCalledTimes(4);
    expect(scene.children.bringToTop).toHaveBeenNthCalledWith(1, close);
    expect(scene.children.bringToTop).toHaveBeenNthCalledWith(2, help);
    expect(scene.children.bringToTop).toHaveBeenNthCalledWith(3, close);
    expect(scene.children.bringToTop).toHaveBeenNthCalledWith(4, help);
    const exportIndex = scene.add.text.mock.calls.findIndex((call) => call[2] === "Save a backup");
    expect(exportIndex).toBeGreaterThanOrEqual(0);
    expect(scene.children.bringToTop.mock.invocationCallOrder[2]).toBeGreaterThan(
      scene.add.text.mock.invocationCallOrder[exportIndex],
    );
  });
});

describe("SettingsPanel engine hit test", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  /**
   * The engine adds `displayOrigin` before testing a custom area, so on an
   * origin-0.5 label the origin is half the rendered text - a value that changes
   * with every label. `centredHitArea` subtracts it back out, which is what makes
   * these bands independent of the text; this case proves that through the
   * engine's own arithmetic rather than through the test's rectangle model.
   */
  it("puts a band in the same place whatever the label's display origin is", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const config = configOf(findTextByLabel(scene, "BGM: ON") as MockGameObject);
    const [x, y] = scene.add.text.mock.calls[0] as unknown as [number, number];
    const left = x + config.hitArea.x;
    const right = left + config.hitArea.width;

    // The switch sits at +170 and the band ends at +200, so probe the switch and
    // both edges. A callback that forgot to subtract the display origin answers
    // false just inside the right edge as soon as the origin is non-zero.
    for (const displayOriginX of [0, 65, 137]) {
      expect(engineHits(config, x, y, displayOriginX, 0, x + 169, y)).toBe(true);
      expect(engineHits(config, x, y, displayOriginX, 0, left + 1, y)).toBe(true);
      expect(engineHits(config, x, y, displayOriginX, 0, right - 1, y)).toBe(true);
      expect(engineHits(config, x, y, displayOriginX, 0, left - 1, y)).toBe(false);
      expect(engineHits(config, x, y, displayOriginX, 0, right + 1, y)).toBe(false);
    }
  });

  it("gives every row the same vertical band, whatever its font size is", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    // Three label sizes (34 px toggles, 32 px plain rows, 26 px voice) and two
    // text objects in the voice row: nothing here may depend on type metrics.
    const labels = ["BGM: ON", "Profiles", "Voice: Default (device)", "Preview"];
    const rows = labels.map((label) => {
      const index = scene.add.text.mock.calls.findIndex((call) => call[2] === label);
      expect(index).toBeGreaterThanOrEqual(0);
      const [x, y] = scene.add.text.mock.calls[index] as unknown as [number, number];
      const object = scene.add.text.mock.results[index]?.value as MockGameObject;
      const config = configOf(object);
      const left = x + config.hitArea.x;
      return {
        config,
        insideX: left + Math.min(40, config.hitArea.width - 1),
        label,
        x,
        y,
      };
    });

    for (const row of rows) {
      // Half a 34 px line box, the worst case, and a third of it as the floor:
      // one pixel inside each edge is in, one pixel outside each edge is out.
      for (const originY of [0, 11, 17]) {
        for (const insideY of [row.y - ROW_PITCH / 2 + 1, row.y + ROW_PITCH / 2 - 1]) {
          expect(engineHits(row.config, row.x, row.y, 0, originY, row.insideX, insideY)).toBe(true);
        }
        for (const outsideY of [row.y - ROW_PITCH / 2 - 1, row.y + ROW_PITCH / 2 + 1]) {
          expect(engineHits(row.config, row.x, row.y, 0, originY, row.insideX, outsideY)).toBe(
            false,
          );
        }
      }
    }
  });
});

describe("SettingsPanel interaction", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("disables BGM, pauses it, and updates its label", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const bgmToggle = findTextByLabel(scene, "BGM: ON") as MockGameObject;

    triggerPointerdown(bgmToggle);

    expect(mockAudio.setBGMEnabled).toHaveBeenCalledWith(false);
    expect(mockAudio.pauseBGM).toHaveBeenCalled();
    expect(bgmToggle.setText).toHaveBeenCalledWith("BGM: OFF");
    expect(bgmToggle.setColor).toHaveBeenCalledWith("#a0aec0");
  });

  it("enables BGM, starts it, and updates its label", () => {
    localStorage.setItem(
      "abby-little-lab:v1",
      JSON.stringify({ stickers: {}, settings: { bgmEnabled: false, sfxEnabled: true } }),
    );
    const scene = createScene();
    new SettingsPanel(scene as never);
    const bgmToggle = findTextByLabel(scene, "BGM: OFF") as MockGameObject;

    triggerPointerdown(bgmToggle);

    expect(mockAudio.setBGMEnabled).toHaveBeenCalledWith(true);
    expect(mockAudio.playBGM).toHaveBeenCalled();
    expect(bgmToggle.setText).toHaveBeenCalledWith("BGM: ON");
    expect(bgmToggle.setColor).toHaveBeenCalledWith("#68d391");
  });

  it("disables SFX without playing a chime and updates its label", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const sfxToggle = findTextByLabel(scene, "SFX: ON") as MockGameObject;

    triggerPointerdown(sfxToggle);

    expect(mockAudio.setSFXEnabled).toHaveBeenCalledWith(false);
    expect(mockAudio.playCorrect).not.toHaveBeenCalled();
    expect(sfxToggle.setText).toHaveBeenCalledWith("SFX: OFF");
    expect(sfxToggle.setColor).toHaveBeenCalledWith("#a0aec0");
  });

  it("enables SFX, plays a chime, and updates its label", () => {
    localStorage.setItem(
      "abby-little-lab:v1",
      JSON.stringify({ stickers: {}, settings: { bgmEnabled: true, sfxEnabled: false } }),
    );
    const scene = createScene();
    new SettingsPanel(scene as never);
    const sfxToggle = findTextByLabel(scene, "SFX: OFF") as MockGameObject;

    triggerPointerdown(sfxToggle);

    expect(mockAudio.setSFXEnabled).toHaveBeenCalledWith(true);
    expect(mockAudio.playCorrect).toHaveBeenCalled();
    expect(sfxToggle.setText).toHaveBeenCalledWith("SFX: ON");
    expect(sfxToggle.setColor).toHaveBeenCalledWith("#68d391");
  });

  it("disables Adaptive, persists it, and updates its label", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const toggle = findTextByLabel(scene, "Adaptive: ON") as MockGameObject;

    triggerPointerdown(toggle);

    expect(toggle.setText).toHaveBeenCalledWith("Adaptive: OFF");
    expect(toggle.setColor).toHaveBeenCalledWith("#a0aec0");
    expect(getSettings().adaptiveDifficulty).toBe(false);
    expect(getSettings().bgmEnabled).toBe(true);
    expect(getSettings().sfxEnabled).toBe(true);
    expect(mockAudio.setBGMEnabled).not.toHaveBeenCalled();
    expect(mockAudio.setSFXEnabled).not.toHaveBeenCalled();
  });

  it("enables Adaptive from a stored OFF save and persists it", () => {
    localStorage.setItem(
      "abby-little-lab:v1",
      JSON.stringify({
        stickers: {},
        settings: { bgmEnabled: true, sfxEnabled: true, adaptiveDifficulty: false },
      }),
    );
    const scene = createScene();
    new SettingsPanel(scene as never);
    const toggle = findTextByLabel(scene, "Adaptive: OFF") as MockGameObject;

    triggerPointerdown(toggle);

    expect(toggle.setText).toHaveBeenCalledWith("Adaptive: ON");
    expect(toggle.setColor).toHaveBeenCalledWith("#68d391");
    expect(getSettings().adaptiveDifficulty).toBe(true);
  });

  it("toggles once when the switch region is tapped", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const toggle = findTextByLabel(scene, "BGM: ON") as MockGameObject;
    const rect = hitRectFor(scene, "BGM: ON");
    // The switch graphic - the part that looks like a button - is inside the
    // row's band now, so it activates the row rather than falling through.
    const knob = getRectangles(scene).find(({ args }) => args?.[2] === 24 && args?.[3] === 24);
    const [knobX, knobY] = (knob?.args ?? []) as [number, number];
    expect(knobX).toBeGreaterThanOrEqual(rect.left);
    expect(knobX).toBeLessThanOrEqual(rect.right);
    expect(knobY).toBeGreaterThanOrEqual(rect.top);
    expect(knobY).toBeLessThanOrEqual(rect.bottom);

    triggerPointerdown(toggle);

    // Exactly one handler run: one state flip, one label rewrite, no SFX.
    expect(mockAudio.setBGMEnabled).toHaveBeenCalledTimes(1);
    expect(mockAudio.setBGMEnabled).toHaveBeenCalledWith(false);
    expect(mockAudio.setSFXEnabled).not.toHaveBeenCalled();
    expect(toggle.setText).toHaveBeenCalledTimes(1);
    expect(toggle.setText).toHaveBeenCalledWith("BGM: OFF");
  });

  it("destroys every panel object when the backdrop is tapped", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const objects = [
      ...scene.add.rectangle.mock.results.map((result) => result.value as MockGameObject),
      ...scene.add.text.mock.results.map((result) => result.value as MockGameObject),
    ];

    triggerPointerdown(objects[0]);

    for (const object of objects) expect(object.destroy).toHaveBeenCalled();
  });

  it("destroys every panel object when destroy is called", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    const objects = [
      ...scene.add.rectangle.mock.results.map((result) => result.value as MockGameObject),
      ...scene.add.text.mock.results.map((result) => result.value as MockGameObject),
    ];

    panel.destroy();

    for (const object of objects) expect(object.destroy).toHaveBeenCalled();
  });
});

describe("SettingsPanel browser-suite probes", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("reports itself open until destroy runs", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    expect(panel.e2eOpen()).toBe(true);

    // Closing the panel destroys it without telling whoever holds it, which is
    // why the flag lives on the panel rather than on the Hub.
    panel.destroy();

    expect(panel.e2eOpen()).toBe(false);
  });

  it("publishes each toggle with a point its own row band answers to", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    const toggles = panel.e2eToggles();
    expect(toggles.map((toggle) => toggle.id)).toEqual(["bgm", "sfx", "adaptive"]);
    expect(toggles.map((toggle) => toggle.on)).toEqual([true, true, true]);

    const labels = ["BGM: ON", "SFX: ON", "Adaptive: ON"];
    toggles.forEach((toggle, index) => {
      const band = hitRectFor(scene, labels[index]);
      expect(toggle.x).toBeGreaterThanOrEqual(band.left);
      expect(toggle.x).toBeLessThanOrEqual(band.right);
      expect(toggle.y).toBeGreaterThanOrEqual(band.top);
      expect(toggle.y).toBeLessThanOrEqual(band.bottom);
    });
  });

  it("reports a toggle's state after its row is tapped", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Adaptive: ON") as MockGameObject);

    const adaptive = panel.e2eToggles().find((toggle) => toggle.id === "adaptive");
    expect(adaptive?.on).toBe(false);
  });
});

describe("SettingsPanel affordance cohesion", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Builds a panel with the install button visible for press-feedback checks. */
  function buildPanel(): MockScene {
    const scene = createScene();
    const tracker = createFakeInstallTracker("installable");
    new SettingsPanel(scene as never, tracker as unknown as InstallTracker);
    return scene;
  }

  it("attaches shared press feedback to every parent control", () => {
    const scene = buildPanel();

    const controls = [
      findTextByLabel(scene, "BGM: ON"),
      findTextByLabel(scene, "SFX: ON"),
      findTextByLabel(scene, "Profiles"),
      findTextByLabel(scene, "Progress"),
      findLastTextByLabel(scene, "Reset Progress"),
      findTextByLabel(scene, "Install App") ?? findTextByLabel(scene, "How to Install"),
      findTextStartingWith(scene, "Voice:"),
      findTextByLabel(scene, "Preview"),
    ];
    expect(controls.length).toBe(8);
    for (const control of controls) {
      expect(control).toBeDefined();
      // One gameplay handler + one press-feedback squish handler.
      expect(listenerCount(control as MockGameObject, "pointerdown")).toBe(2);
      // Restore handlers for release / leave / cancel.
      expect(listenerCount(control as MockGameObject, "pointerup")).toBeGreaterThanOrEqual(1);
      expect(listenerCount(control as MockGameObject, "pointerout")).toBeGreaterThanOrEqual(1);
      expect(listenerCount(control as MockGameObject, "pointercancel")).toBeGreaterThanOrEqual(1);
    }
  });

  it("registers only gameplay handlers under reduced motion", () => {
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: true }),
    });

    const scene = buildPanel();

    for (const label of ["BGM: ON", "Profiles"]) {
      const control = findTextByLabel(scene, label) as MockGameObject;
      expect(listenerCount(control, "pointerdown")).toBe(1);
      expect(listenerCount(control, "pointerup")).toBe(0);
    }
  });

  it("presents toggles with a track and knob that flip state visually", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    // Track (64x32) and knob (24x24) rectangles exist near each toggle row.
    const rects = getRectangles(scene).filter((r) => {
      const [, , w, h] = r.args ?? [];
      return w === 64 && h === 32;
    });
    expect(rects.length).toBeGreaterThanOrEqual(2);

    const knobs = getRectangles(scene).filter((r) => {
      const [, , w, h] = r.args ?? [];
      return w === 24 && h === 24;
    });
    expect(knobs.length).toBeGreaterThanOrEqual(2);

    // Tapping BGM moves its knob and repaints the track.
    const knob = knobs[0]?.object as MockGameObject;
    triggerPointerdown(findTextByLabel(scene, "BGM: ON") as MockGameObject);
    expect(knob.setX).toHaveBeenCalled();
    const anyTrack = rects[0]?.object as MockGameObject;
    expect(anyTrack.setFillStyle).toHaveBeenCalled();
  });

  it("pages the progress report with explicit prev/next chevrons", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);

    const pageLabel = () => findLastTextByLabel(scene, "1 / 7");
    expect(pageLabel()).toBeDefined();

    // The ambiguous single More/Back button is gone.
    expect(findLastTextByLabel(scene, "More")).toBeUndefined();
    expect(findLastTextByLabel(scene, "Back")).toBeUndefined();

    // Explicit chevron buttons exist and clamp at both ends.
    const next = findLastTextByLabel(scene, "›") as MockGameObject;
    const prev = findLastTextByLabel(scene, "‹") as MockGameObject;
    expect(next).toBeDefined();
    expect(prev).toBeDefined();

    triggerPointerdown(next);
    triggerPointerdown(next);
    triggerPointerdown(next);
    triggerPointerdown(next);
    expect(findLastTextByLabel(scene, "5 / 7")).toBeDefined();
    triggerPointerdown(next);
    expect(findLastTextByLabel(scene, "6 / 7")).toBeDefined();
    triggerPointerdown(next);
    expect(findLastTextByLabel(scene, "7 / 7")).toBeDefined();
    triggerPointerdown(next);
    expect(findLastTextByLabel(scene, "7 / 7")).toBeDefined(); // clamped

    triggerPointerdown(prev);
    triggerPointerdown(prev);
    triggerPointerdown(prev);
    triggerPointerdown(prev);
    triggerPointerdown(prev);
    triggerPointerdown(prev);
    expect(findLastTextByLabel(scene, "1 / 7")).toBeDefined();
    triggerPointerdown(prev);
    expect(findLastTextByLabel(scene, "1 / 7")).toBeDefined(); // clamped
  });

  it("highlights the viewed profile in the progress report", () => {
    addProfile("dog"); // becomes the ACTIVE profile per storage semantics

    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);

    // Avatar chips sit at y=189 spread 56px apart around centerX.
    const profiles = getProfiles();
    const chipX = (index: number) => 512 + (index - (profiles.length - 1) / 2) * 56;
    const activeIndex = profiles.findIndex((profile) => profile.id === getActiveProfile().id);
    const ringsAt = (x: number) =>
      getRectangles(scene).filter((r) => {
        const [rx, ry, w] = r.args ?? [];
        return (
          Math.abs((rx as number) - x) <= 2 &&
          ry === 189 &&
          (w as number) >= 70 &&
          (w as number) <= 90
        );
      });

    // The report opens on the ACTIVE profile with its ring showing.
    expect(ringsAt(chipX(activeIndex)).length).toBeGreaterThan(0);

    // Tapping another chip moves the highlight without switching profiles.
    // Only rectangles created after this point count — the mock keeps records
    // of destroyed rings from earlier renders.
    const rectCountBeforeSwitch = scene.add.rectangle.mock.calls.length;
    const ringsSince = (x: number) =>
      getRectangles(scene)
        .slice(rectCountBeforeSwitch)
        .filter((r) => {
          const [rx, ry, w] = r.args ?? [];
          return (
            Math.abs((rx as number) - x) <= 2 &&
            ry === 189 &&
            (w as number) >= 70 &&
            (w as number) <= 90
          );
        });
    const otherIndex = activeIndex === 0 ? 1 : 0;
    const otherChip = findImagesByTexture(
      scene,
      PROFILE_AVATAR_TEXTURES[profiles[otherIndex].avatarId],
    )[0] as MockGameObject | undefined;
    expect(otherChip).toBeDefined();
    triggerPointerdown(otherChip as MockGameObject);

    expect(getActiveProfile().id).toBe(profiles[activeIndex].id); // unchanged
    expect(ringsSince(chipX(otherIndex)).length).toBeGreaterThan(0);
    expect(ringsSince(chipX(activeIndex)).length).toBe(0);
  });

  it("outlines the active profile row in the Profiles manager", () => {
    addProfile("dog"); // becomes the ACTIVE profile per storage semantics

    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);

    // Rows start at centerY-194 with an 80px pitch; avatars sit at centerX-110.
    const profiles = getProfiles();
    const activeRow = profiles.findIndex((profile) => profile.id === getActiveProfile().id);
    const ringsNear = (y: number) =>
      getRectangles(scene).filter((r) => {
        const [rx, ry, w] = r.args ?? [];
        return (
          Math.abs((rx as number) - 402) <= 2 &&
          Math.abs((ry as number) - y) <= 2 &&
          (w as number) >= 100
        );
      });
    const inactiveRow = activeRow === 0 ? 1 : 0;

    expect(ringsNear(190 + activeRow * 80).length).toBeGreaterThan(0); // active outlined
    expect(ringsNear(190 + inactiveRow * 80).length).toBe(0); // others plain
  });

  it("draws a background card behind each settings row", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    // Nine cards: the page switch above the title, then BGM, SFX, Adaptive,
    // Profiles, Progress, Reset, Voice and Pace.
    const cards = getRectangles(scene).filter((r) => {
      const [, , w, h] = r.args ?? [];
      return w === 400 && h === 68;
    });
    expect(cards).toHaveLength(9);
  });

  it("keeps every settings row card inside the panel and the canvas", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    // Panel card: 760px tall, centered at (512, 384) → spans 4..764.
    const rowCards = getRectangles(scene).filter((r) => {
      const [, , w, h] = r.args ?? [];
      return w === 400 && h === 68;
    });
    expect(rowCards.length).toBeGreaterThan(0);

    for (const card of rowCards) {
      const [, y, , h] = card.args ?? [];
      expect((y as number) - (h as number) / 2).toBeGreaterThanOrEqual(4);
      expect((y as number) + (h as number) / 2).toBeLessThanOrEqual(764);
    }
  });

  it("offers an explicit close button on the main panel", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    const closeButton = findTextByLabel(scene, "✕") as MockGameObject | undefined;
    expect(closeButton).toBeDefined();
    expect(closeButton?.on.mock.calls.some(([event]) => event === "pointerdown")).toBe(true);

    const backdrop = scene.add.rectangle.mock.results[0]?.value as MockGameObject;
    triggerPointerdown(closeButton as MockGameObject);
    expect(backdrop.destroy).toHaveBeenCalled();
  });

  it("gives destructive confirm buttons a distinct stroked treatment", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    // Reset modal.
    triggerPointerdown(findLastTextByLabel(scene, "Reset Progress") as MockGameObject);
    const resetButtons = getRectangles(scene).filter((r) => {
      const [, ry, w, h] = r.args ?? [];
      return w === 240 && h === 64 && (ry as number) > 384;
    });
    expect(resetButtons.some((r) => r.object.setStrokeStyle.mock.calls.length > 0)).toBe(true);

    // Close modal, open Profiles, then the delete confirmation modal.
    triggerPointerdown(findLastTextByLabel(scene, "Cancel") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
    triggerPointerdown(findLastTextByLabel(scene, "Delete") as MockGameObject);
    const deleteButtons = getRectangles(scene).filter((r) => {
      const [, ry, w, h] = r.args ?? [];
      return w === 240 && h === 64 && (ry as number) > 384;
    });
    expect(deleteButtons.some((r) => r.object.setStrokeStyle.mock.calls.length > 0)).toBe(true);
  });
});
