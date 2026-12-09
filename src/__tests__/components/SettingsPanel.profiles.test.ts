import { SettingsPanel } from "../../components/SettingsPanel";
import {
  PANEL_HEIGHT,
  PANEL_WIDTH,
  ROW_HIT_WIDTH,
  ROW_PITCH,
} from "../../components/settings/primitives";
import {
  addProfile,
  earnSticker,
  getActiveProfile,
  getPlayTime,
  getProfiles,
  getSettings,
  hasSticker,
  setPlayTimeLimit,
  updateSettings,
} from "../../utils/storage";
import type { MockGameObject, MockScene, RectWithArgs } from "./SettingsPanel.support";
import {
  configOf,
  createScene,
  engineHits,
  findImagesByTexture,
  findLastTextByLabel,
  findTextByLabel,
  GLYPH_WIDTH,
  getRectangles,
  LINE_HEIGHT,
  textCallArgs,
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

describe("SettingsPanel reset progress", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("renders a Reset Progress row in the danger color", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(scene.add.text).toHaveBeenCalledWith(
      512,
      expect.any(Number),
      "Reset Progress",
      expect.objectContaining({ color: "#fc8181" }),
    );
  });

  it("opens the confirm modal when the reset row is tapped", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Reset Progress") as MockGameObject);

    expect(findTextByLabel(scene, "Reset all stickers?")).toBeDefined();
    expect(findTextByLabel(scene, "Cancel")).toBeDefined();
    expect(findTextByLabel(scene, "Reset")).toBeDefined();
  });

  it("keeps stickers when the modal is cancelled", () => {
    earnSticker("shape-sorter");
    const scene = createScene();
    new SettingsPanel(scene as never);
    const row = findTextByLabel(scene, "Reset Progress") as MockGameObject;

    triggerPointerdown(row);
    triggerPointerdown(findTextByLabel(scene, "Cancel") as MockGameObject);

    expect(hasSticker("shape-sorter")).toBe(true);
    const modalTitle = findTextByLabel(scene, "Reset all stickers?") as MockGameObject;
    expect(modalTitle.destroy).toHaveBeenCalled();
    expect(row.setText).not.toHaveBeenCalledWith("Progress cleared");
  });

  it("clears every sticker and shows confirmation when Reset is tapped", () => {
    earnSticker("shape-sorter");
    earnSticker("pattern-builder");
    const scene = createScene();
    new SettingsPanel(scene as never);
    const row = findTextByLabel(scene, "Reset Progress") as MockGameObject;

    triggerPointerdown(row);
    triggerPointerdown(findTextByLabel(scene, "Reset") as MockGameObject);

    expect(hasSticker("shape-sorter")).toBe(false);
    expect(hasSticker("pattern-builder")).toBe(false);
    expect(
      (findTextByLabel(scene, "Reset all stickers?") as MockGameObject).destroy,
    ).toHaveBeenCalled();
    expect(row.setText).toHaveBeenCalledWith("Progress cleared");
    expect(row.setColor).toHaveBeenCalledWith("#a0aec0");
  });

  it("preserves audio settings after a reset", () => {
    updateSettings({ bgmEnabled: false });
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Reset Progress") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "Reset") as MockGameObject);

    expect(getSettings().bgmEnabled).toBe(false);
    expect(getSettings().sfxEnabled).toBe(true);
  });

  it("gives the reset row the row pitch band and modal buttons at least 64px", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    const row = findTextByLabel(scene, "Reset Progress") as MockGameObject;
    const rowConfig = row.setInteractive.mock.calls[0]?.[0] as {
      hitArea: { height: number; width: number };
    };
    // Row exception: the panel's pitch caps the band at ROW_PITCH; the modal
    // buttons are laid out by the modal and keep the full 64px minimum.
    expect(rowConfig.hitArea.width).toBe(ROW_HIT_WIDTH);
    expect(rowConfig.hitArea.height).toBe(ROW_PITCH);

    triggerPointerdown(row);
    for (const label of ["Cancel", "Reset"]) {
      const button = findTextByLabel(scene, label) as MockGameObject;
      const config = button.setInteractive.mock.calls[0]?.[0] as {
        hitArea: { height: number; width: number };
      };
      expect(config.hitArea.width).toBeGreaterThanOrEqual(64);
      expect(config.hitArea.height).toBeGreaterThanOrEqual(64);
    }
  });

  it("invokes the onProgressReset callback after a reset", () => {
    const scene = createScene();
    const onProgressReset = vi.fn();
    new SettingsPanel(scene as never, undefined, onProgressReset);

    triggerPointerdown(findTextByLabel(scene, "Reset Progress") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "Reset") as MockGameObject);

    expect(onProgressReset).toHaveBeenCalledTimes(1);
  });
});

describe("SettingsPanel profile management", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("renders a Profiles row that opens the profile manager overlay", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    const row = findTextByLabel(scene, "Profiles");
    expect(row).toBeDefined();
    triggerPointerdown(row as MockGameObject);

    expect(findTextByLabel(scene, "Close")).toBeDefined();
    expect(scene.add.image).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      "animal_cat",
    );
  });

  it("adds a profile from an unused avatar, making it active", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
    const dogAvatar = findImagesByTexture(scene, "animal_dog")[0] as MockGameObject;
    triggerPointerdown(dogAvatar);

    expect(getProfiles()).toHaveLength(2);
    expect(getActiveProfile().id).toBe("p2");
    // Overlay rebuilt: dog now renders as the new profile row (one more image
    // than the original add-row offering).
    expect(findImagesByTexture(scene, "animal_dog")).toHaveLength(2);
  });

  it("does not offer avatars already in use", () => {
    addProfile("dog");
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);

    expect(findImagesByTexture(scene, "animal_dog")).toHaveLength(1);
    expect(findImagesByTexture(scene, "animal_pig")).toHaveLength(1);
  });

  it("shows the limit message when four profiles exist", () => {
    addProfile("dog");
    addProfile("pig");
    addProfile("frog");
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);

    expect(findTextByLabel(scene, "Profile limit reached")).toBeDefined();
    expect(findTextByLabel(scene, "Add Profile")).toBeUndefined();
  });

  it("requires two-step confirmation before deleting a profile", () => {
    addProfile("dog");
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "Delete") as MockGameObject);

    expect(findTextByLabel(scene, "Delete profile?")).toBeDefined();
    triggerPointerdown(findTextByLabel(scene, "Cancel") as MockGameObject);

    expect(getProfiles()).toHaveLength(2);
    expect(
      (findTextByLabel(scene, "Delete profile?") as MockGameObject).destroy,
    ).toHaveBeenCalled();
  });

  it("removes the profile when the modal Delete is confirmed", () => {
    addProfile("dog");
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "Delete") as MockGameObject);
    triggerPointerdown(findLastTextByLabel(scene, "Delete") as MockGameObject);

    expect(getProfiles()).toHaveLength(1);
    expect(getActiveProfile().id).toBe("p2");
    // Overlay rebuilt after the deletion.
    expect(findTextByLabel(scene, "Delete")).toBeDefined();
  });

  it("recreates the default profile when the last one is deleted", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "Delete") as MockGameObject);
    triggerPointerdown(findLastTextByLabel(scene, "Delete") as MockGameObject);

    expect(getProfiles()).toHaveLength(1);
    expect(getActiveProfile().avatarId).toBe("cat");
  });

  it("notifies the parent scene after adding and after deleting", () => {
    const onProgressReset = vi.fn();
    const scene = createScene();
    new SettingsPanel(scene as never, undefined, onProgressReset);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
    triggerPointerdown(findImagesByTexture(scene, "animal_dog")[0] as MockGameObject);
    expect(onProgressReset).toHaveBeenCalledTimes(1);

    triggerPointerdown(findTextByLabel(scene, "Delete") as MockGameObject);
    triggerPointerdown(findLastTextByLabel(scene, "Delete") as MockGameObject);
    expect(onProgressReset).toHaveBeenCalledTimes(2);
  });

  it("gives the profile row the row pitch band and modal controls at least 64px", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    const rowConfig = (findTextByLabel(scene, "Profiles") as MockGameObject).setInteractive.mock
      .calls[0]?.[0] as { hitArea: { height: number; width: number } };
    // Row exception: the panel's pitch caps the band at ROW_PITCH; the modal
    // Delete button is laid out by the modal and keeps the 64px minimum.
    expect(rowConfig.hitArea.width).toBe(ROW_HIT_WIDTH);
    expect(rowConfig.hitArea.height).toBe(ROW_PITCH);

    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
    const deleteConfig = (findTextByLabel(scene, "Delete") as MockGameObject).setInteractive.mock
      .calls[0]?.[0] as { hitArea: { height: number; width: number } };
    expect(deleteConfig.hitArea.width).toBeGreaterThanOrEqual(64);
    expect(deleteConfig.hitArea.height).toBeGreaterThanOrEqual(64);

    // Add-Profile avatars use the frame-based default hit area: custom rects
    // are tested in texture-local space (+displayOrigin) and land off the
    // visible icon on 512px textures.
    const addAvatar = findImagesByTexture(scene, "animal_dog")[0] as MockGameObject;
    const addConfig = addAvatar.setInteractive.mock.calls.find(
      (call) => call[0] && typeof call[0] === "object",
    );
    expect(addConfig).toBeUndefined();
  });

  it("installs the Delete band around the drawn word in the engine frame", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);

    const remove = findTextByLabel(scene, "Delete") as MockGameObject;
    const config = configOf(remove);
    const [objectX, objectY] = textCallArgs(scene, remove);
    // The band keeps today's intended 240 x 64 size.
    expect(config.hitArea.width).toBe(240);
    expect(config.hitArea.height).toBe(64);

    // "Delete" at 30px: about 13px per glyph, 40px line box, in the suite's
    // convention (GLYPH_WIDTH/LINE_HEIGHT are the 26px anchors above).
    const wordHalf = ("Delete".length * GLYPH_WIDTH) / 2;
    const lineHalf = 20;
    for (const [displayOriginX, displayOriginY] of [
      [0, 0],
      [wordHalf, lineHalf],
      [137, 13],
    ] as const) {
      // Drawn word centre and drawn word edges live.
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX, objectY),
      ).toBe(true);
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX + wordHalf,
          objectY + lineHalf,
        ),
      ).toBe(true);
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX - wordHalf,
          objectY - lineHalf,
        ),
      ).toBe(true);
      // The full band is live (inclusive edges).
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX + 120,
          objectY + 32,
        ),
      ).toBe(true);
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX - 120,
          objectY - 32,
        ),
      ).toBe(true);
      // One pixel outside the band is dead.
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX + 121,
          objectY,
        ),
      ).toBe(false);
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX - 121,
          objectY,
        ),
      ).toBe(false);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX, objectY + 33),
      ).toBe(false);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX, objectY - 33),
      ).toBe(false);
    }
  });
});

describe("SettingsPanel play time", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  function openProfilesOverlay(scene: MockScene): void {
    triggerPointerdown(findTextByLabel(scene, "Profiles") as MockGameObject);
  }

  /** Every text object whose label starts with the play-time prefix. */
  function findPlayTimeChips(scene: MockScene): Array<{ label: string; object: MockGameObject }> {
    const chips: Array<{ label: string; object: MockGameObject }> = [];
    scene.add.text.mock.calls.forEach((call, index) => {
      const label = call[2] as string;
      if (label.startsWith("Play Time:")) {
        chips.push({
          label,
          object: scene.add.text.mock.results[index]?.value as MockGameObject,
        });
      }
    });
    return chips;
  }

  it("renders a Play Time chip per profile row, defaulting to Off", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    expect(findTextByLabel(scene, "Play Time: Off")).toBeDefined();
  });

  it("shows the stored limit on the chip", () => {
    setPlayTimeLimit("p1", 30);
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    expect(findTextByLabel(scene, "Play Time: 30m")).toBeDefined();
  });

  it("renders one chip per profile with that profile's own limit", () => {
    setPlayTimeLimit("p1", 45);
    addProfile("dog"); // p2 becomes active, unlimited.
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    const chips = findPlayTimeChips(scene);
    expect(chips).toHaveLength(2);
    expect(chips.map((chip) => chip.label).sort()).toEqual(["Play Time: 45m", "Play Time: Off"]);
  });

  it("cycles Off -> 15 -> 30 -> 45 -> 60 -> Off and persists each step", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    const chip = findTextByLabel(scene, "Play Time: Off") as MockGameObject;
    const expected = [
      "Play Time: 15m",
      "Play Time: 30m",
      "Play Time: 45m",
      "Play Time: 60m",
      "Play Time: Off",
    ];
    for (const label of expected) {
      triggerPointerdown(chip);
      expect(chip.setText).toHaveBeenCalledWith(label);
    }
    expect(getPlayTime("p1").limitMinutes).toBeNull();
  });

  it("persists the limit when a chip is tapped", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    triggerPointerdown(findTextByLabel(scene, "Play Time: Off") as MockGameObject);

    expect(getPlayTime("p1").limitMinutes).toBe(15);
  });

  it("notifies the hub when a chip changes the limit", () => {
    const onProgressReset = vi.fn();
    const scene = createScene();
    new SettingsPanel(scene as never, undefined, onProgressReset);
    openProfilesOverlay(scene);

    triggerPointerdown(findTextByLabel(scene, "Play Time: Off") as MockGameObject);

    expect(onProgressReset).toHaveBeenCalledTimes(1);
  });

  it("changes only the tapped profile's limit", () => {
    setPlayTimeLimit("p1", 30);
    addProfile("dog");
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    triggerPointerdown(findTextByLabel(scene, "Play Time: Off") as MockGameObject);

    expect(getPlayTime("p2").limitMinutes).toBe(15);
    expect(getPlayTime("p1").limitMinutes).toBe(30);
  });

  it("gives play-time chips inflated touch targets of at least 64px", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    const chip = findTextByLabel(scene, "Play Time: Off") as MockGameObject;
    const config = chip.setInteractive.mock.calls[0]?.[0] as {
      hitArea: { height: number; width: number };
    };
    expect(config.hitArea.width).toBeGreaterThanOrEqual(64);
    expect(config.hitArea.height).toBeGreaterThanOrEqual(64);
  });

  it("cycles the limit from the drawn chip label in the engine frame without closing the overlay", () => {
    setPlayTimeLimit("p1", 15);
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProfilesOverlay(scene);

    const chip = findTextByLabel(scene, "Play Time: 15m") as MockGameObject;
    const config = configOf(chip);
    const [objectX, objectY] = textCallArgs(scene, chip);
    // The band keeps today's intended 120 x 64 size.
    expect(config.hitArea.width).toBe(120);
    expect(config.hitArea.height).toBe(64);

    // Rendered extent in the suite's measure convention (GLYPH_WIDTH per
    // character of a 26px label, LINE_HEIGHT line box). The 120px band
    // intentionally ends inside the drawn word — the spec keeps today's
    // floor — so the word's outermost x-edges stay outside the band; the
    // repro's right-third aim point is what must be live.
    const lineHalf = LINE_HEIGHT / 2;
    for (const [displayOriginX, displayOriginY] of [
      [0, 0],
      [45, 17],
      [137, 13],
    ] as const) {
      // Drawn centre, drawn line-box edges and the right-third aim live.
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX, objectY),
      ).toBe(true);
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX,
          objectY + lineHalf,
        ),
      ).toBe(true);
      expect(
        engineHits(
          config,
          objectX,
          objectY,
          displayOriginX,
          displayOriginY,
          objectX,
          objectY - lineHalf,
        ),
      ).toBe(true);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX + 45, objectY),
      ).toBe(true);
      // The full band is live (inclusive edges).
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX + 60, objectY),
      ).toBe(true);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX - 60, objectY),
      ).toBe(true);
      // One pixel outside the band is dead.
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX + 61, objectY),
      ).toBe(false);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX - 61, objectY),
      ).toBe(false);
    }

    // The engine-resolved tap on the chip cycles its own limit and never
    // falls through to the backdrop that closes the overlay.
    const backdrop = getRectangles(scene)
      .filter((rect) => rect.args?.[2] === 1024 && rect.args?.[3] === 768)
      .at(-1) as RectWithArgs;
    const overlayPanel = getRectangles(scene)
      .filter((rect) => rect.args?.[2] === PANEL_WIDTH && rect.args?.[3] === PANEL_HEIGHT)
      .at(-1) as RectWithArgs;
    expect(backdrop.object).toBeDefined();
    expect(overlayPanel.object).toBeDefined();
    triggerPointerdown(chip);
    expect(chip.setText).toHaveBeenCalledWith("Play Time: 30m");
    expect(backdrop.object.destroy).not.toHaveBeenCalled();
    expect(overlayPanel.object.destroy).not.toHaveBeenCalled();
  });
});
