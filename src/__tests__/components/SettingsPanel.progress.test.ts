import { SettingsPanel } from "../../components/SettingsPanel";
import { AVATAR_TEXTURE_SIZE } from "../../components/settings/primitives";
import { PROFILE_AVATAR_TEXTURES } from "../../game/profileLogic";
import {
  addProfile,
  getActiveProfile,
  getProfiles,
  recordGamePlay,
  recordGameResult,
  switchProfile,
} from "../../utils/storage";
import type { MockGameObject, MockScene, RectWithArgs } from "./SettingsPanel.support";
import {
  configOf,
  createScene,
  engineHits,
  engineHitsScaled,
  findImagesByTexture,
  findLastTextByLabel,
  findTextByLabel,
  getRectangles,
  imageCallArgs,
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

describe("SettingsPanel progress report", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("renders a Progress row in the settings panel", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    expect(findTextByLabel(scene, "Progress")).toBeDefined();
  });

  it("opens the Learning Progress overlay from the Progress row", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const row = findTextByLabel(scene, "Progress") as MockGameObject;
    triggerPointerdown(row);

    expect(findTextByLabel(scene, "Learning Progress")).toBeDefined();
    expect(findTextByLabel(scene, "X")).toBeDefined();
    // Profile switcher chip for the single default profile.
    expect(findImagesByTexture(scene, PROFILE_AVATAR_TEXTURES.cat).length).toBe(1);
    // The overlay opens on the Overview page: its three statements, the page
    // counter over the extra page, and the 7-day strip.
    expect(findTextByLabel(scene, "1 / 7")).toBeDefined();
    expect(findTextByLabel(scene, "Last 7 days · 0 plays")).toBeDefined();
    // Activity strip bars are 24px wide; the toggle knobs are 24×24 squares.
    const bars = scene.add.rectangle.mock.calls.filter((call) => call[2] === 24 && call[3] !== 24);
    expect(bars).toHaveLength(7);

    // The per-game rows start on the page after the Overview.
    triggerPointerdown(findTextByLabel(scene, "›") as MockGameObject);
    expect(findTextByLabel(scene, "Shape Sorter")).toBeDefined();
    expect(findTextByLabel(scene, "Animal Trace")).toBeDefined();
    expect(findTextByLabel(scene, "Big & Small")).toBeDefined();
    expect(findTextByLabel(scene, "Pattern Builder")).toBeUndefined();
    // Explicit prev/next chevron controls.
    expect(findTextByLabel(scene, "‹")).toBeDefined();
    expect(findTextByLabel(scene, "›")).toBeDefined();
  });

  it("prints the current-band note for parents inside the report", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);

    // The Overview now prints the viewed profile's current spread instead of
    // the static explanation; a fresh profile gets the explicit sparse line.
    const noteCall = scene.add.text.mock.calls.find(
      (call) => typeof call[2] === "string" && call[2].includes("current bands"),
    );
    expect(noteCall).toBeDefined();
    if (!noteCall) throw new Error("current-band note text not found");
    expect(noteCall?.[2]).toContain("Not enough answers yet");
    // Muted footer styling keeps it secondary to the report rows.
    expect(noteCall?.[3]).toEqual(expect.objectContaining({ color: "#a0aec0" }));
    // Informational only — never a parent control.
    const noteObject = scene.add.text.mock.results[scene.add.text.mock.calls.indexOf(noteCall)]
      ?.value as MockGameObject;
    expect(noteObject.setInteractive).not.toHaveBeenCalled();
  });

  it("shows per-game plays, accuracy, and last played from progress data", () => {
    recordGamePlay("shape-sorter");
    recordGameResult("shape-sorter", 6, 2);
    recordGamePlay("animal-trace");

    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "›") as MockGameObject);

    expect(findTextByLabel(scene, "1 plays · 75% · Today · band 0 · first win")).toBeDefined();
    expect(findTextByLabel(scene, "1 plays · — · Today · band 0")).toBeDefined();
    expect(findTextByLabel(scene, "Last 7 days · 2 plays")).toBeDefined();
  });

  it("shows a mastery star for games with at least 3 wins", () => {
    recordGamePlay("shape-sorter");
    recordGameResult("shape-sorter", 3, 0);
    recordGameResult("shape-sorter", 3, 1);
    recordGameResult("shape-sorter", 4, 0);

    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "›") as MockGameObject);

    expect(findTextByLabel(scene, "★ Shape Sorter")).toBeDefined();
    expect(findTextByLabel(scene, "Animal Trace")).toBeDefined();
  });

  it("pages through all 25 game rows with explicit chevrons (6+6+6+6+1)", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);

    const nextChevron = () => findTextByLabel(scene, "›") as MockGameObject | undefined;
    const prevChevron = () => findTextByLabel(scene, "‹") as MockGameObject | undefined;
    expect(nextChevron()).toBeDefined();
    expect(prevChevron()).toBeDefined();
    // Page 1 is the Overview: no game rows and no last-page game yet.
    expect(findTextByLabel(scene, "Shape Sorter")).toBeUndefined();
    expect(findTextByLabel(scene, "Color Match")).toBeUndefined();
    expect(findTextByLabel(scene, "Story Order")).toBeUndefined();
    expect(findTextByLabel(scene, "1 / 7")).toBeDefined();

    triggerPointerdown(nextChevron() as MockGameObject);
    const pageOneRow = findTextByLabel(scene, "Shape Sorter") as MockGameObject;
    expect(findTextByLabel(scene, "2 / 7")).toBeDefined();
    expect(pageOneRow).toBeDefined();
    expect(findTextByLabel(scene, "Pattern Builder")).toBeUndefined();
    expect(findTextByLabel(scene, "Color Match")).toBeUndefined();

    triggerPointerdown(nextChevron() as MockGameObject);
    expect(pageOneRow.destroy).toHaveBeenCalled();
    expect(findTextByLabel(scene, "3 / 7")).toBeDefined();
    expect(findTextByLabel(scene, "Pattern Builder")).toBeDefined();
    expect(findTextByLabel(scene, "First Sounds")).toBeDefined();
    expect(findTextByLabel(scene, "Color Match")).toBeUndefined();
    expect(findTextByLabel(scene, "Take Away")).toBeUndefined();

    triggerPointerdown(nextChevron() as MockGameObject);
    expect(findTextByLabel(scene, "4 / 7")).toBeDefined();
    expect(findTextByLabel(scene, "Color Match")).toBeDefined();
    expect(findTextByLabel(scene, "Add It Up")).toBeDefined();
    expect(findTextByLabel(scene, "Take Away")).toBeDefined();
    expect(findTextByLabel(scene, "Decode It")).toBeUndefined();
    expect(findTextByLabel(scene, "Story Order")).toBeUndefined();

    triggerPointerdown(nextChevron() as MockGameObject);
    expect(findTextByLabel(scene, "5 / 7")).toBeDefined();
    expect(findTextByLabel(scene, "Decode It")).toBeDefined();
    expect(findTextByLabel(scene, "Number Order")).toBeDefined();
    expect(findTextByLabel(scene, "Feelings Faces")).toBeDefined();
    expect(findTextByLabel(scene, "Story Order")).toBeDefined();
    expect(findTextByLabel(scene, "Robot Path")).toBeDefined();
    expect(findTextByLabel(scene, "Fix-It Machine")).toBeDefined();
    expect(findTextByLabel(scene, "Repeat Machine")).toBeUndefined();

    // The 25th game spills onto one final row of its own.
    const finalPageMark = scene.add.text.mock.calls.length;
    triggerPointerdown(nextChevron() as MockGameObject);
    expect(findTextByLabel(scene, "6 / 7")).toBeDefined();
    expect(findTextByLabel(scene, "Repeat Machine")).toBeDefined();
    const finalPageRows = scene.add.text.mock.calls
      .slice(finalPageMark)
      .filter((call) => call[0] === 354 && call[3]?.fontSize === "30px");
    expect(finalPageRows).toHaveLength(1);

    // The sticker album is the last page and clamps instead of wrapping.
    triggerPointerdown(nextChevron() as MockGameObject);
    expect(findTextByLabel(scene, "7 / 7")).toBeDefined();
    triggerPointerdown(nextChevron() as MockGameObject);
    expect(findTextByLabel(scene, "7 / 7")).toBeDefined();

    // Previous pages walk back to the Overview, which also clamps.
    triggerPointerdown(prevChevron() as MockGameObject);
    expect(findTextByLabel(scene, "6 / 7")).toBeDefined();
    expect(findTextByLabel(scene, "Repeat Machine")).toBeDefined();
    triggerPointerdown(prevChevron() as MockGameObject);
    expect(findTextByLabel(scene, "5 / 7")).toBeDefined();
    triggerPointerdown(prevChevron() as MockGameObject);
    expect(findTextByLabel(scene, "4 / 7")).toBeDefined();
    triggerPointerdown(prevChevron() as MockGameObject);
    expect(findTextByLabel(scene, "3 / 7")).toBeDefined();
    triggerPointerdown(prevChevron() as MockGameObject);
    expect(findTextByLabel(scene, "2 / 7")).toBeDefined();
    triggerPointerdown(prevChevron() as MockGameObject);
    expect(findTextByLabel(scene, "1 / 7")).toBeDefined();
    triggerPointerdown(prevChevron() as MockGameObject);
    expect(findTextByLabel(scene, "1 / 7")).toBeDefined();
  });

  it("shows Story Order as the 22nd row, reading its own progress record", () => {
    recordGamePlay("story-order");

    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
    for (let page = 0; page < 4; page += 1) {
      triggerPointerdown(findTextByLabel(scene, "›") as MockGameObject);
    }

    expect(findTextByLabel(scene, "5 / 7")).toBeDefined();
    expect(findTextByLabel(scene, "Story Order")).toBeDefined();
    expect(findTextByLabel(scene, "Feelings Faces")).toBeDefined();
    // Exactly one row reports a play: story-order's own record.
    const statsCalls = scene.add.text.mock.calls.filter(
      (call) => call[0] === 354 && call[2] === "1 plays · — · Today · band 0",
    );
    expect(statsCalls).toHaveLength(1);
  });

  it("spaces consecutive progress rows at least 56px apart", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "›") as MockGameObject);

    // Row names are the 30px texts at x = centerX - 158 (354 for a 1024-wide
    // scene). Stats lines are 26px, the title is 36px, and footer texts sit at
    // different x positions, so this filter isolates exactly the row names.
    const nameYs = scene.add.text.mock.calls
      .filter((call) => call[0] === 354 && call[3]?.fontSize === "30px")
      .map((call) => call[1] as number)
      .sort((a, b) => a - b);

    expect(nameYs).toHaveLength(6);
    for (let i = 1; i < nameYs.length; i += 1) {
      expect(nameYs[i] - nameYs[i - 1]).toBeGreaterThanOrEqual(56);
    }
  });

  it("re-renders rows for the selected profile without switching the active profile", () => {
    recordGamePlay("shape-sorter");
    addProfile("dog");
    recordGamePlay("color-match");
    switchProfile(getProfiles()[0].id);

    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
    triggerPointerdown(findTextByLabel(scene, "›") as MockGameObject);

    expect(findTextByLabel(scene, "0 plays · — · — · band 0")).toBeDefined();
    triggerPointerdown(findImagesByTexture(scene, PROFILE_AVATAR_TEXTURES.dog)[0]);
    // A re-render keeps the current page, so the swapped rows appear in place.
    expect(findTextByLabel(scene, "1 plays · — · Today · band 0")).toBeDefined();
    expect(getActiveProfile().id).toBe(getProfiles()[0].id);
  });

  it("closes the overlay on backdrop tap and X tap, keeping the panel usable", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
    const header = findTextByLabel(scene, "Learning Progress") as MockGameObject;

    const overlayBackdrop = scene.add.rectangle.mock.results.find(
      (_result, index) => scene.add.rectangle.mock.calls[index]?.[5] === 0.75,
    )?.value as MockGameObject;
    triggerPointerdown(overlayBackdrop);
    expect(header.destroy).toHaveBeenCalled();

    // The panel still works: tapping Progress reopens a fresh overlay.
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
    expect(findTextByLabel(scene, "Learning Progress")).toBeDefined();
    const header2 = findTextByLabel(scene, "Learning Progress") as MockGameObject;
    triggerPointerdown(findTextByLabel(scene, "X") as MockGameObject);
    expect(header2.destroy).toHaveBeenCalled();
  });
});

describe("SettingsPanel progress overlay bands", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  function openProgress(scene: MockScene): void {
    triggerPointerdown(findTextByLabel(scene, "Progress") as MockGameObject);
  }

  /**
   * The most recently created avatar chip in the progress chip row (y = 189)
   * for the given texture, with the image call's index so drawn order can be
   * checked. Re-renders re-create the chips, so the last match is the live one.
   */
  function progressChip(
    scene: MockScene,
    texture: string,
  ): { callIndex: number; object: MockGameObject } {
    let index = -1;
    scene.add.image.mock.calls.forEach((call, i) => {
      if (call[2] === texture && call[1] === 189) index = i;
    });
    if (index < 0) throw new Error(`No progress chip rendered for ${texture}`);
    return {
      callIndex: index,
      object: scene.add.image.mock.results[index]?.value as MockGameObject,
    };
  }

  /** Viewed-profile highlight rings created after the given call count. */
  function newRingsAt(scene: MockScene, since: number, x: number): RectWithArgs[] {
    return getRectangles(scene)
      .slice(since)
      .filter((rect) => {
        const [rx, ry, w] = rect.args ?? [];
        return (
          Math.abs((rx as number) - x) <= 2 &&
          ry === 189 &&
          (w as number) >= 70 &&
          (w as number) <= 90
        );
      });
  }

  it("selects a chip from a tap inside its own band (wrong-profile reproduction fixed)", () => {
    addProfile("dog"); // p2 becomes the active profile, so the overlay opens on p2
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProgress(scene);

    const chipCat = progressChip(scene, PROFILE_AVATAR_TEXTURES.cat); // p1, drawn first
    const chipDog = progressChip(scene, PROFILE_AVATAR_TEXTURES.dog); // p2, drawn later
    const [catX, chipY] = imageCallArgs(scene, chipCat.object);
    const [dogX] = imageCallArgs(scene, chipDog.object);
    expect(chipY).toBe(189);
    expect(dogX - catX).toBe(56); // the accepted chip pitch

    const catConfig = configOf(chipCat.object);
    const dogConfig = configOf(chipDog.object);
    const scale = chipCat.object.setScale.mock.calls[0]?.[0] as number; // 64/256
    // The helper's rectangle lives in the image's local space; because the
    // engine's TransformXY divides the tap by the drawn scale first, the live
    // band measures local width x scale across the scene.
    expect(catConfig.hitArea.width * scale).toBeCloseTo(96);
    expect(catConfig.hitArea.height * scale).toBeCloseTo(96);
    const origin = AVATAR_TEXTURE_SIZE / 2;

    // A point on the drawn avatar that only cat's band contains (left part,
    // outside the accepted seam overlap) selects cat and nothing else.
    const ownX = catX - 24;
    expect(engineHitsScaled(catConfig, catX, chipY, scale, origin, origin, ownX, chipY)).toBe(true);
    expect(engineHitsScaled(dogConfig, dogX, chipY, scale, origin, origin, ownX, chipY)).toBe(
      false,
    );

    const beforeOwn = scene.add.rectangle.mock.calls.length;
    triggerPointerdown(chipCat.object);
    expect(newRingsAt(scene, beforeOwn, catX).length).toBeGreaterThan(0);

    // Re-resolve the live chips; the first tap's re-render destroyed these.
    const catNow = progressChip(scene, PROFILE_AVATAR_TEXTURES.cat);
    const dogNow = progressChip(scene, PROFILE_AVATAR_TEXTURES.dog);
    const catConfigNow = configOf(catNow.object);
    const dogConfigNow = configOf(dogNow.object);

    // A tap exactly at the seam lands in BOTH bands; Phaser resolves
    // topmost-first, so the later-drawn chip (dog) wins the overlap.
    const seamX = (catX + dogX) / 2;
    expect(engineHitsScaled(catConfigNow, catX, chipY, scale, origin, origin, seamX, chipY)).toBe(
      true,
    );
    expect(engineHitsScaled(dogConfigNow, dogX, chipY, scale, origin, origin, seamX, chipY)).toBe(
      true,
    );
    expect(dogNow.callIndex).toBeGreaterThan(catNow.callIndex); // drawn later = on top

    const beforeSeam = scene.add.rectangle.mock.calls.length;
    triggerPointerdown(dogNow.object);
    expect(newRingsAt(scene, beforeSeam, dogX).length).toBeGreaterThan(0);
    expect(newRingsAt(scene, beforeSeam, catX).length).toBe(0);
  });

  it("covers the drawn X glyph across its 96px band with one pixel outside dead", () => {
    addProfile("dog");
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProgress(scene);

    const close = findLastTextByLabel(scene, "X") as MockGameObject;
    const config = configOf(close);
    const [objectX, objectY] = textCallArgs(scene, close);
    // The band keeps today's intended 96 x 96 size.
    expect(config.hitArea.width).toBe(96);
    expect(config.hitArea.height).toBe(96);

    // "X" at 32px: about 26px wide glyph and 42px line box in the suite's
    // convention (GLYPH_WIDTH/LINE_HEIGHT are the 26px anchors above).
    const glyphHalf = 13;
    const lineHalf = 21;
    for (const [displayOriginX, displayOriginY] of [
      [0, 0],
      [glyphHalf, lineHalf],
      [137, 13],
    ] as const) {
      // Drawn glyph centre and edges live.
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
          objectX + glyphHalf,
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
          objectX - glyphHalf,
          objectY - lineHalf,
        ),
      ).toBe(true);
      // The full band is live (inclusive edges).
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX + 48, objectY),
      ).toBe(true);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX, objectY + 48),
      ).toBe(true);
      // One pixel outside the band is dead.
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX + 49, objectY),
      ).toBe(false);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX - 49, objectY),
      ).toBe(false);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX, objectY + 49),
      ).toBe(false);
      expect(
        engineHits(config, objectX, objectY, displayOriginX, displayOriginY, objectX, objectY - 49),
      ).toBe(false);
    }

    // The X still closes the overlay it is drawn on.
    const backdrop = getRectangles(scene)
      .filter((rect) => rect.args?.[2] === 1024 && rect.args?.[3] === 768)
      .at(-1) as RectWithArgs;
    triggerPointerdown(close);
    expect(backdrop.object.destroy).toHaveBeenCalled();
  });

  it("covers the drawn chevron glyphs across their 96px bands with one pixel outside dead", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    openProgress(scene);

    for (const glyph of ["‹", "›"]) {
      const chevron = findLastTextByLabel(scene, glyph) as MockGameObject;
      const config = configOf(chevron);
      const [objectX, objectY] = textCallArgs(scene, chevron);
      // The band keeps today's intended 96 x 96 size.
      expect(config.hitArea.width).toBe(96);
      expect(config.hitArea.height).toBe(96);

      // "‹"/"›" at 40px: about 20px glyphs and 52px line boxes in the suite's
      // convention (GLYPH_WIDTH/LINE_HEIGHT are the 26px anchors above).
      const glyphHalf = 10;
      const lineHalf = 26;
      for (const [displayOriginX, displayOriginY] of [
        [0, 0],
        [glyphHalf, lineHalf],
        [137, 13],
      ] as const) {
        // Drawn glyph centre and edges live.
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
            objectX + glyphHalf,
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
            objectX - glyphHalf,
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
            objectX + 48,
            objectY,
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
            objectY + 48,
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
            objectX + 49,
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
            objectX - 49,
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
            objectX,
            objectY + 49,
          ),
        ).toBe(false);
        expect(
          engineHits(
            config,
            objectX,
            objectY,
            displayOriginX,
            displayOriginY,
            objectX,
            objectY - 49,
          ),
        ).toBe(false);
      }
    }
  });
});
