import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockFn } from "../../helpers/phaserMock";
import { type MockObject, MockScene, mockRegistry } from "../../helpers/phaserMock";

vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

import { ProgressOverlay } from "../../../components/settings/ProgressOverlay";
import {
  ALBUM_STICKER_SIZE,
  stickerAlbumCellPosition,
} from "../../../components/settings/stickerAlbum";
import { ADAPTIVE_DISABLED_LINE, ADAPTIVE_SPARSE_LINE } from "../../../game/adaptiveSummary";
import { GAME_REGISTRY, stickerKeyForGame } from "../../../game/gameRegistry";
import { deriveInsightsGuidance, GUIDANCE_FALLBACK_LINE } from "../../../game/insightsGuidance";
import { summariseInsights } from "../../../game/insightsSummary";
import type { ProfileV2 } from "../../../types";
import {
  addProfile,
  applyImport,
  earnSticker,
  exportSave,
  getActiveProfile,
  getProfiles,
  getProgress,
  recordGameResult,
  resetProgress,
  setPlayTimeLimit,
  updateSettings,
} from "../../../utils/storage";
import { displayScale } from "../../../utils/textureTiers";

/** Registry objects whose destroy has not been called (current render). */
function live(): MockObject[] {
  return mockRegistry.filter((obj) => !(obj.destroy as MockFn).mock.calls.length);
}

function liveTexts(label: string): MockObject[] {
  return live().filter((obj) => obj.kind === "text" && obj.args?.[2] === label);
}

/** Finds full-canvas overlay panels (480x760). */
function panels(): MockObject[] {
  return live().filter(
    (obj) => obj.kind === "rectangle" && obj.args?.[2] === 480 && obj.args?.[3] === 760,
  );
}

/** Row game icons: images at the row X position (centerX − 182 = 330). */
function rowIcons(): MockObject[] {
  return live().filter((obj) => obj.kind === "image" && obj.args?.[0] === 330);
}

/** Viewed-profile rings (80x80 rectangles at chip Y = centerY − 195 = 189). */
function rings(): MockObject[] {
  return live().filter(
    (obj) => obj.kind === "rectangle" && obj.args?.[2] === 80 && obj.args?.[3] === 80,
  );
}

/** Fires every registered pointerdown handler on the object (Phaser fires all). */
function tap(obj: MockObject): void {
  const handlers = obj.allHandlers.filter((entry) => entry.name === "pointerdown");
  if (handlers.length === 0) throw new Error("no pointerdown handler");
  for (const entry of handlers) entry.cb();
}

/** Taps the forward chevron; throws if the current render has none. */
function nextPage(): void {
  const chevron = liveTexts("›")[0];
  if (!chevron) throw new Error("no next chevron");
  tap(chevron);
}

/** Taps the back chevron; throws if the current render has none. */
function previousPage(): void {
  const chevron = liveTexts("‹")[0];
  if (!chevron) throw new Error("no prev chevron");
  tap(chevron);
}

/** The three statement strings page 0 prints, for whichever profile is viewed. */
function statementLines(): readonly [string, string, string] {
  return summariseInsights(getActiveProfile(), new Date()).lines;
}

/** The guidance line page 0 prints after the statements, for the active profile. */
function guidanceLineForActive(): string {
  return deriveInsightsGuidance(getProgress(getActiveProfile().id), new Date()).line;
}

/** Per-game stats lines on the page currently drawn. */
function currentStatsLines(): string[] {
  return live()
    .filter((obj) => obj.kind === "text" && String(obj.args?.[2] ?? "").includes(" plays · "))
    .map((obj) => String(obj.args?.[2]));
}

/** Every per-game stats line, walking from the Overview through all game pages. */
function collectStatsLines(): string[] {
  const found: string[] = [];
  for (let page = 0; page < 5; page += 1) {
    found.push(...currentStatsLines());
    if (page < 4) nextPage();
  }
  return found;
}

/** Total pages: Overview + per-game pages (6 rows each) + the sticker album last. */
const ALBUM_PAGE_COUNT = 1 + Math.ceil(GAME_REGISTRY.length / 6) + 1;

/** Pages forward until the album (the final page) is showing. */
function goToAlbumPage(overlay: ProgressOverlay): void {
  let state = overlay.e2eState();
  while (state && state.page < state.pageCount - 1) {
    nextPage();
    state = overlay.e2eState();
  }
}

/** Earned-sticker images on the page currently drawn. */
function stickerImages(): MockObject[] {
  return live().filter(
    (obj) => obj.kind === "image" && String(obj.args?.[2] ?? "").startsWith("sticker_"),
  );
}

/** The earned-sticker image for one texture key, if drawn. */
function stickerImageFor(textureKey: string): MockObject | undefined {
  return stickerImages().find((obj) => obj.args?.[2] === textureKey);
}

/** Album cell labels on the current page, in the order they were drawn. */
function albumLabelsInOrder(): string[] {
  const labels = new Set<string>(GAME_REGISTRY.map((game) => game.label));
  return live()
    .filter((obj) => obj.kind === "text" && labels.has(String(obj.args?.[2] ?? "")))
    .map((obj) => String(obj.args?.[2]));
}

beforeEach(() => {
  mockRegistry.length = 0;
  localStorage.clear();
  getActiveProfile();
});

describe("ProgressOverlay", () => {
  it("renders panel, title, close button and the Overview as the first page", () => {
    const scene = new MockScene();
    const bucket: MockObject[] = [];
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: bucket as never,
    });

    overlay.open();

    expect(panels()).toHaveLength(1);
    expect(liveTexts("Learning Progress")).toHaveLength(1);
    expect(liveTexts("X")).toHaveLength(1);
    // 25 games over 6 rows per page -> Overview + 5 game pages + album = 7.
    expect(liveTexts("1 / 7")).toHaveLength(1);
    expect(liveTexts("1 / 6")).toHaveLength(0);
    expect(rowIcons()).toHaveLength(0);
    expect(liveTexts("‹")).toHaveLength(1);
    expect(liveTexts("›")).toHaveLength(1);
    expect(bucket.length).toBeGreaterThan(0);
  });

  it("lists the three insight statements on page 0", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });

    overlay.open();

    const lines = statementLines();
    expect(lines[0].length).toBeGreaterThan(0);
    expect(liveTexts(lines[0])).toHaveLength(1);
    expect(liveTexts(lines[1])).toHaveLength(1);
    expect(liveTexts(lines[2])).toHaveLength(1);
  });

  it("renders the empty sentences for a profile with nothing played", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });

    expect(() => overlay.open()).not.toThrow();

    // Every game unplayed, no answers and no streak: all three statements are
    // the written sparse states rather than blanks.
    expect(liveTexts("No games yet this week · nothing completed yet")).toHaveLength(1);
    expect(liveTexts("Start playing to see how it is going")).toHaveLength(1);
    expect(liveTexts("No streak yet · no daily limit set")).toHaveLength(1);
  });

  it("derives its rows from the registry, in hub order, from page 1 onward", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });

    overlay.open();
    nextPage();

    const firstPage = GAME_REGISTRY.slice(0, 6);
    expect(rowIcons().map((icon) => icon.args?.[2])).toEqual(firstPage.map((game) => game.tileKey));
    for (const game of firstPage) {
      expect(liveTexts(game.label)).toHaveLength(1);
    }
  });

  it("scales row icons from the icon texture tier, not the avatar tier", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });

    overlay.open();
    nextPage();

    const icon = rowIcons()[0];
    if (!icon) throw new Error("no row icon");
    // tile_* textures rasterize at 160px, so a 28px icon is 28/160 (not 28/256).
    expect((icon.setScale as MockFn).mock.calls[0]?.[0]).toBeCloseTo(28 / 160, 5);
  });

  it("tapping the close button empties the bucket and destroys objects", () => {
    const scene = new MockScene();
    const bucket: MockObject[] = [];
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: bucket as never,
    });
    overlay.open();
    const close = liveTexts("X")[0];
    if (!close) throw new Error("no close button");

    tap(close);

    expect(bucket).toHaveLength(0);
    for (const obj of mockRegistry) {
      if (obj.kind === "text" && obj.args?.[2] === "Learning Progress") {
        expect(obj.destroy as MockFn).toHaveBeenCalled();
      }
    }
  });

  it("pages forward through the chevron and clamps at the last page", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    nextPage();
    expect(liveTexts("2 / 7")).toHaveLength(1);
    expect(rowIcons()).toHaveLength(6);

    nextPage();
    nextPage();
    nextPage();
    expect(liveTexts("5 / 7")).toHaveLength(1);
    // 24 games still fill this page; the 25th spills onto the next page.
    expect(rowIcons()).toHaveLength(6);

    nextPage();
    expect(liveTexts("6 / 7")).toHaveLength(1);
    expect(rowIcons()).toHaveLength(1);

    // The sticker album is the final page, after every stats page.
    nextPage();
    expect(liveTexts("7 / 7")).toHaveLength(1);
    expect(rowIcons()).toHaveLength(0);
    expect(liveTexts(`0 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);

    nextPage();
    expect(liveTexts("7 / 7")).toHaveLength(1);
  });

  it("pages back from page 1 to the Overview", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();
    nextPage();

    const lines = statementLines();
    expect(liveTexts(lines[0])).toHaveLength(0);
    previousPage();

    expect(liveTexts("1 / 7")).toHaveLength(1);
    expect(rowIcons()).toHaveLength(0);
    for (const line of lines) expect(liveTexts(line)).toHaveLength(1);
  });

  it("no-ops the previous chevron on the Overview page", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();
    const before = live().length;

    previousPage();

    expect(liveTexts("1 / 7")).toHaveLength(1);
    // No re-render happened: the live object count is unchanged.
    expect(live()).toHaveLength(before);
  });

  it("switches the viewed profile via the profile chips without changing active", () => {
    addProfile("dog");
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    // Second chip sits at centerX + 28 (56px pitch, 2 profiles).
    const secondChip = live().find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 540 && obj.args?.[1] === 189,
    );
    if (!secondChip) throw new Error("no second chip");
    tap(secondChip);

    // The viewed ring moves to the tapped chip; a fresh render replaced the old.
    const liveRings = rings();
    expect(liveRings).toHaveLength(1);
    expect(liveRings[0]?.args?.[0]).toBe(540);
    // Read-only: the active profile never changed.
    expect(getProfiles().find((p) => p.id === "p2")?.id).toBe("p2");
  });

  it("re-renders the Overview with the viewed profile's summary", () => {
    // The second (now active) profile has a daily cap, so its routine line
    // differs from the first profile's "no daily limit set".
    addProfile("dog");
    setPlayTimeLimit("p2", 20);
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const capped = "No streak yet · cap not reached yet";
    expect(liveTexts(capped)).toHaveLength(1);
    expect(liveTexts("No streak yet · no daily limit set")).toHaveLength(0);

    // First chip sits at centerX − 28 (56px pitch, 2 profiles).
    const firstChip = live().find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 484 && obj.args?.[1] === 189,
    );
    if (!firstChip) throw new Error("no first chip");
    tap(firstChip);

    expect(liveTexts("No streak yet · no daily limit set")).toHaveLength(1);
    expect(liveTexts(capped)).toHaveLength(0);
  });

  it("renders per-game stats rows for a fresh profile", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });

    overlay.open();
    nextPage();

    // Every row shows its play count in the stats line.
    const stats = live().filter(
      (obj) =>
        obj.kind === "text" &&
        typeof obj.args?.[2] === "string" &&
        String(obj.args[2]).includes("plays"),
    );
    expect(stats.length).toBeGreaterThanOrEqual(6);
  });

  it("shows a game's looks beside its accuracy, and nothing for a game without them", () => {
    // Two right answers, one wrong, three exploratory looks.
    recordGameResult("fix-it-machine", 2, 1, 3);

    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const statsLines = (): string[] =>
      live()
        .filter((obj) => obj.kind === "text" && String(obj.args?.[2] ?? "").includes("plays"))
        .map((obj) => String(obj.args?.[2]));

    let line = statsLines().find((text) => text.includes("looks"));
    for (let page = 0; page < 8 && line === undefined; page += 1) {
      nextPage();
      line = statsLines().find((text) => text.includes("looks"));
    }

    expect(line, "the game with probes shows them").toContain("3 looks");
    // Accuracy is answers only: 2 of 3, never 2 of 6.
    expect(line).toContain("67%");
    expect(
      statsLines().filter((text) => text.includes("looks")),
      "only the game that has looks shows them",
    ).toHaveLength(1);
  });

  it("renders a single look in the singular", () => {
    // Exactly one exploratory tap: the label must read "1 look", never "1 looks".
    recordGameResult("robot-path", 3, 0, 1);

    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const statsLines = (): string[] =>
      live()
        .filter((obj) => obj.kind === "text" && String(obj.args?.[2] ?? "").includes("plays"))
        .map((obj) => String(obj.args?.[2]));

    let line = statsLines().find((text) => text.includes("look"));
    for (let page = 0; page < 8 && line === undefined; page += 1) {
      nextPage();
      line = statsLines().find((text) => text.includes("look"));
    }

    expect(line, "the game with one probe shows it").toContain("1 look · ");
    expect(line, "one look is never pluralised").not.toContain("1 looks");
  });

  it("renders the 7-day activity strip label and bars on the Overview page", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });

    overlay.open();

    expect(liveTexts("Last 7 days · 0 plays")).toHaveLength(1);
    // Empty activity -> all 7 bars at the minimum 4px height, strip Y = 649.
    const bars = live().filter(
      (obj) => obj.kind === "rectangle" && obj.args?.[1] === 649 && obj.args?.[2] === 24,
    );
    expect(bars).toHaveLength(7);
    for (const bar of bars) expect(bar.args?.[3]).toBe(4);
  });

  it("publishes the drawn page, its statements and the chevrons for the suite", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });

    expect(overlay.e2eState(), "a closed overlay publishes nothing").toBeNull();

    overlay.open();

    const opened = overlay.e2eState();
    expect(opened?.page).toBe(0);
    expect(opened?.pageCount).toBe(7);
    // The strings the page printed, captured as each text was created.
    expect(opened?.lines).toEqual([...statementLines(), guidanceLineForActive()]);
    expect(opened?.prev).toEqual({ x: 402, y: 559 });
    expect(opened?.next).toEqual({ x: 622, y: 559 });

    nextPage();

    const paged = overlay.e2eState();
    expect(paged?.page).toBe(1);
    expect(paged?.lines).toEqual([]);

    previousPage();

    expect(overlay.e2eState()?.page).toBe(0);
    expect(overlay.e2eState()?.lines).toEqual([...statementLines(), guidanceLineForActive()]);
  });

  it("publishes nothing once the overlay is closed", () => {
    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();
    const close = liveTexts("X")[0];
    if (!close) throw new Error("no close button");

    tap(close);

    expect(overlay.e2eState()).toBeNull();
  });

  it("shows a per-game band readout derived from each game's recent window", () => {
    // Ten straight answers -> accuracy 1.0 -> band +1; two of ten -> band -1.
    recordGameResult("shape-sorter", 10, 0);
    recordGameResult("animal-trace", 2, 8);

    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const lines = collectStatsLines();
    expect(lines.filter((text) => text.includes("band +1"))).toHaveLength(1);
    expect(lines.filter((text) => text.includes("band -1"))).toHaveLength(1);
    // Unplayed games keep the classic band.
    expect(lines.filter((text) => text.includes("band 0")).length).toBeGreaterThan(0);
  });

  it("shows band 0 for a thin window below the sample floor", () => {
    // Three taps is fewer than MIN_SAMPLE (6): no band claim is made.
    recordGameResult("shape-sorter", 2, 1);

    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const lines = collectStatsLines();
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((text) => text.includes("band 0"))).toBe(true);
  });

  it("shows band 0 for every game when adaptive difficulty is off", () => {
    // Both windows would shift if the toggle were on.
    recordGameResult("shape-sorter", 10, 0);
    recordGameResult("animal-trace", 2, 8);
    updateSettings({ adaptiveDifficulty: false });

    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const lines = collectStatsLines();
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((text) => text.includes("band 0"))).toBe(true);
  });

  it("labels mastery tiers in words on the per-game stats lines", () => {
    // Lifetime wins seed the tiers: shape-sorter reaches tier 3, animal-trace
    // tier 2, color-match tier 1; every other game stays untried at tier 0.
    for (let i = 0; i < 15; i++) {
      recordGameResult("shape-sorter", 1, 0);
    }
    for (let i = 0; i < 5; i++) {
      recordGameResult("animal-trace", 1, 0);
    }
    recordGameResult("color-match", 1, 0);

    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const lines = collectStatsLines();
    expect(
      lines.filter((text) => text.includes("15 wins: a true master of this game")),
    ).toHaveLength(1);
    expect(lines.filter((text) => text.includes("5 wins: getting steady"))).toHaveLength(1);
    expect(lines.filter((text) => text.includes("· first win"))).toHaveLength(1);
    // Only the tier-2 and tier-3 phrases carry a "wins:" count; untried
    // games carry no mastery words at all.
    expect(lines.filter((text) => text.includes("wins:"))).toHaveLength(2);
  });

  it("derives the band from the viewed profile, not the active one", () => {
    // p1 (active initially): shape-sorter would read +1.
    recordGameResult("shape-sorter", 10, 0);
    // p2 becomes active; give it the opposite band for the same game.
    addProfile("dog");
    recordGameResult("shape-sorter", 2, 8);

    const scene = new MockScene();
    const overlay = new ProgressOverlay({
      scene: scene as never,
      overlayObjects: [] as never,
    });
    overlay.open();
    nextPage(); // first game page, where shape-sorter sits

    // Viewed profile is the active p2 -> band -1.
    expect(currentStatsLines().some((text) => text.includes("band -1"))).toBe(true);
    expect(currentStatsLines().some((text) => text.includes("band +1"))).toBe(false);

    // Tap p1's chip (centerX − 28 = 484, chip Y 189); re-render keeps page 1.
    const firstChip = live().find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 484 && obj.args?.[1] === 189,
    );
    if (!firstChip) throw new Error("no first chip");
    tap(firstChip);

    expect(currentStatsLines().some((text) => text.includes("band +1"))).toBe(true);
    expect(currentStatsLines().some((text) => text.includes("band -1"))).toBe(false);
    // Selecting a profile to view never changes the active one.
    expect(getActiveProfile().id).toBe("p2");
  });
});

describe("ProgressOverlay — sticker album page", () => {
  // Fixed clock: stickers earned in these tests stamp "today" (9 Dec 2026),
  // so the earned-date label is deterministic.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the album as the last page, complete and in registry order", () => {
    earnSticker("shape-sorter");
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(overlay.e2eState()?.pageCount).toBe(ALBUM_PAGE_COUNT);

    goToAlbumPage(overlay);

    const state = overlay.e2eState();
    expect(state?.page).toBe(ALBUM_PAGE_COUNT - 1);
    expect(liveTexts(`${ALBUM_PAGE_COUNT} / ${ALBUM_PAGE_COUNT}`)).toHaveLength(1);
    expect(rowIcons()).toHaveLength(0);
    expect(liveTexts(`1 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);
    // One cell per registry game, drawn in registry order.
    expect(albumLabelsInOrder()).toEqual(GAME_REGISTRY.map((game) => game.label));

    // The earned sticker is drawn full-color at its cell; the rest are slots.
    const earnedIndex = GAME_REGISTRY.findIndex((game) => game.gameId === "shape-sorter");
    const textureKey = stickerKeyForGame("shape-sorter");
    const image = stickerImageFor(textureKey);
    if (!image) throw new Error("no earned sticker image");
    const earnedPos = stickerAlbumCellPosition(earnedIndex, 512, 384);
    expect(image.args?.[0]).toBe(earnedPos.x);
    expect(image.args?.[1]).toBe(earnedPos.y);
    expect(image.setTint).not.toHaveBeenCalled();
    expect((image.setScale as MockFn).mock.calls[0]?.[0]).toBeCloseTo(
      displayScale(textureKey, ALBUM_STICKER_SIZE),
      5,
    );
    expect(liveTexts("Today")).toHaveLength(1);

    const slotRings = live().filter((obj) => obj.kind === "graphics");
    expect(slotRings).toHaveLength(GAME_REGISTRY.length - 1);
    // No dashed slot sits on the earned cell; the first unearned cell has one.
    for (const ring of slotRings) {
      expect(ring.setPosition).not.toHaveBeenCalledWith(earnedPos.x, earnedPos.y);
    }
    const firstUnearnedPos = stickerAlbumCellPosition(earnedIndex + 1, 512, 384);
    expect(slotRings[0]?.setPosition).toHaveBeenCalledWith(firstUnearnedPos.x, firstUnearnedPos.y);

    // Re-opening always lands back on the Overview page.
    overlay.open();
    expect(overlay.e2eState()?.page).toBe(0);
    expect(liveTexts(`1 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(0);
    expect(liveTexts(`1 / ${ALBUM_PAGE_COUNT}`)).toHaveLength(1);
  });

  it("follows the viewed-profile chip read-only, leaving active and storage untouched", () => {
    earnSticker("shape-sorter"); // p1's sticker
    addProfile("dog"); // p2 becomes the active profile
    earnSticker("animal-trace"); // p2's sticker
    const profilesBefore = JSON.stringify(getProfiles());
    expect(getActiveProfile().id).toBe("p2");

    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();
    goToAlbumPage(overlay);

    // The viewed profile is the active p2: only its sticker is earned.
    expect(liveTexts(`1 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);
    expect(stickerImageFor(stickerKeyForGame("animal-trace"))).toBeDefined();
    expect(stickerImageFor(stickerKeyForGame("shape-sorter"))).toBeUndefined();
    expect(liveTexts("Today")).toHaveLength(1);

    // Album cells are display-only: no interactive registration anywhere.
    const cellLabels = new Set<string>(GAME_REGISTRY.map((game) => game.label));
    const cellObjects = [
      ...stickerImages(),
      ...live().filter((obj) => obj.kind === "graphics"),
      ...live().filter((obj) => obj.kind === "text" && cellLabels.has(String(obj.args?.[2] ?? ""))),
    ];
    expect(cellObjects.length).toBeGreaterThan(GAME_REGISTRY.length);
    for (const obj of cellObjects) {
      expect(obj.setInteractive).not.toHaveBeenCalled();
      expect(obj.allHandlers).toHaveLength(0);
    }

    // Browsing away from and back to the album writes nothing.
    previousPage();
    nextPage();
    expect(overlay.e2eState()?.page).toBe(ALBUM_PAGE_COUNT - 1);
    expect(JSON.stringify(getProfiles())).toBe(profilesBefore);

    // First chip sits at centerX − 28 (484, chip Y 189); the album follows p1.
    const firstChip = live().find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 484 && obj.args?.[1] === 189,
    );
    if (!firstChip) throw new Error("no first chip");
    tap(firstChip);

    expect(overlay.e2eState()?.page).toBe(ALBUM_PAGE_COUNT - 1);
    expect(liveTexts(`${ALBUM_PAGE_COUNT} / ${ALBUM_PAGE_COUNT}`)).toHaveLength(1);
    expect(liveTexts(`1 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);
    expect(albumLabelsInOrder()).toEqual(GAME_REGISTRY.map((game) => game.label));
    const shapeImage = stickerImageFor(stickerKeyForGame("shape-sorter"));
    if (!shapeImage) throw new Error("no p1 sticker image");
    const shapeIndex = GAME_REGISTRY.findIndex((game) => game.gameId === "shape-sorter");
    const shapePos = stickerAlbumCellPosition(shapeIndex, 512, 384);
    expect(shapeImage.args?.[0]).toBe(shapePos.x);
    expect(shapeImage.args?.[1]).toBe(shapePos.y);
    expect(stickerImageFor(stickerKeyForGame("animal-trace"))).toBeUndefined();
    expect(liveTexts("Today")).toHaveLength(1);

    // Viewing p1 never activated it and never wrote to storage.
    expect(getActiveProfile().id).toBe("p2");
    expect(JSON.stringify(getProfiles())).toBe(profilesBefore);
  });

  it("shows every sticker unearned after resetProgress clears the active profile", () => {
    earnSticker("shape-sorter");
    earnSticker("animal-trace");

    // The real reset path a parent's Reset confirm takes (storageProfiles).
    resetProgress();

    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();
    goToAlbumPage(overlay);

    expect(liveTexts(`0 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);
    expect(albumLabelsInOrder()).toEqual(GAME_REGISTRY.map((game) => game.label));
    // No earned sticker image anywhere; every cell is a dashed empty slot.
    expect(stickerImages()).toHaveLength(0);
    expect(live().filter((obj) => obj.kind === "graphics")).toHaveLength(GAME_REGISTRY.length);
    expect(liveTexts("Today")).toHaveLength(0);
    expect(liveTexts("Yesterday")).toHaveLength(0);
  });

  it("reflects the merged stickers and earliest earned dates after a backup merge", () => {
    // This device earned shape-sorter today (fixed clock: 9 Dec 2026 noon).
    earnSticker("shape-sorter");

    // A backup from another device holding the same profile: shape-sorter was
    // earned there three days earlier, plus two stickers only that side has.
    const incoming: ProfileV2 = JSON.parse(JSON.stringify(exportSave())) as ProfileV2;
    const profile = incoming.profiles[0];
    if (!profile) throw new Error("no profile to merge into");
    profile.stickers["shape-sorter"] = {
      earned: true,
      earnedAt: new Date(2026, 11, 6, 8, 0, 0).toISOString(),
    };
    profile.stickers["animal-trace"] = {
      earned: true,
      earnedAt: new Date(2026, 11, 8, 8, 0, 0).toISOString(),
    };
    profile.stickers["pop-freeze"] = {
      earned: true,
      earnedAt: new Date(2026, 11, 7, 8, 0, 0).toISOString(),
    };

    expect(applyImport("merge", incoming, new Date(2026, 11, 9, 12, 0, 0))).toEqual({ ok: true });

    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();
    goToAlbumPage(overlay);

    // The union of both sides' earned stickers, with the earliest stamp kept.
    expect(liveTexts(`3 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);
    expect(stickerImageFor(stickerKeyForGame("shape-sorter"))).toBeDefined();
    expect(stickerImageFor(stickerKeyForGame("animal-trace"))).toBeDefined();
    expect(stickerImageFor(stickerKeyForGame("pop-freeze"))).toBeDefined();
    expect(stickerImageFor(stickerKeyForGame("shadow-match"))).toBeUndefined();
    expect(live().filter((obj) => obj.kind === "graphics")).toHaveLength(GAME_REGISTRY.length - 3);
    expect(liveTexts("3d ago")).toHaveLength(1);
    expect(liveTexts("Yesterday")).toHaveLength(1);
    expect(liveTexts("2d ago")).toHaveLength(1);
    expect(liveTexts("Today")).toHaveLength(0);
  });
});

/** The static parent note kept on the per-game pages. */
const STATIC_NOTE = "Difficulty adapts to your kid's recent answers · disable in Settings";

/** Exact Overview copy for the windows used in the tests below. */
const HARDER_NOTE =
  "Current bands · 1 game assessed · 0 easier · 0 classic · 1 harder · from recent answers";
const EASIER_NOTE =
  "Current bands · 1 game assessed · 1 easier · 0 classic · 0 harder · from recent answers";
const MIXED_NOTE =
  "Current bands · 2 games assessed · 1 easier · 0 classic · 1 harder · from recent answers";

describe("ProgressOverlay — current band spread on the Overview", () => {
  it("replaces the static note on page 0 with the current spread", () => {
    recordGameResult("shape-sorter", 10, 0);
    recordGameResult("animal-trace", 2, 8);
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(liveTexts(MIXED_NOTE)).toHaveLength(1);
    expect(liveTexts(STATIC_NOTE)).toHaveLength(0);
    for (const line of statementLines()) expect(liveTexts(line)).toHaveLength(1);
    expect(liveTexts("1 / 7")).toHaveLength(1);

    // A game page keeps the static note and drops the spread readout.
    nextPage();
    expect(liveTexts(STATIC_NOTE)).toHaveLength(1);
    expect(liveTexts(MIXED_NOTE)).toHaveLength(0);
    for (const line of statementLines()) expect(liveTexts(line)).toHaveLength(0);

    previousPage();
    expect(liveTexts(MIXED_NOTE)).toHaveLength(1);
    expect(liveTexts("1 / 7")).toHaveLength(1);
  });

  it("wraps the longest mixed note inside the card and leaves the per-game note alone", () => {
    recordGameResult("shape-sorter", 10, 0); // harder
    recordGameResult("animal-trace", 2, 8); // easier
    recordGameResult("pop-freeze", 8, 2); // classic
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const longestMixedNote =
      "Current bands · 3 games assessed · 1 easier · 1 classic · 1 harder · from recent answers";
    const note = liveTexts(longestMixedNote)[0];
    if (!note) throw new Error("no mixed note");
    expect(note.args?.[3]).toMatchObject({
      align: "center",
      wordWrap: { width: 430 },
    });
    expect(note.setOrigin).toHaveBeenCalledWith(0.5);

    nextPage();
    const staticNote = liveTexts(STATIC_NOTE)[0];
    if (!staticNote) throw new Error("no static note");
    expect(staticNote.args?.[3]).not.toHaveProperty("wordWrap");
    expect(staticNote.args?.[3]).not.toHaveProperty("align");
  });

  it("switches the spread with the viewed profile and never reads the active one", () => {
    // p1 (active first) leans harder; p2 (active after addProfile) leans easier.
    recordGameResult("shape-sorter", 10, 0);
    addProfile("dog");
    recordGameResult("shape-sorter", 2, 8);
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(getActiveProfile().id).toBe("p2");
    expect(liveTexts(EASIER_NOTE)).toHaveLength(1);
    expect(liveTexts(HARDER_NOTE)).toHaveLength(0);

    // Tap p1's chip (centerX − 28 = 484, chip Y 189): the note follows p1.
    const firstChip = live().find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 484 && obj.args?.[1] === 189,
    );
    if (!firstChip) throw new Error("no first chip");
    tap(firstChip);

    expect(liveTexts(HARDER_NOTE)).toHaveLength(1);
    expect(liveTexts(EASIER_NOTE)).toHaveLength(0);
    // Viewing another profile is read-only: p2 is still the active profile.
    expect(getActiveProfile().id).toBe("p2");
  });

  it("uses the sparse note when no game has enough answers yet", () => {
    recordGameResult("shape-sorter", 2, 1);
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(liveTexts(ADAPTIVE_SPARSE_LINE)).toHaveLength(1);
    expect(liveTexts(STATIC_NOTE)).toHaveLength(0);
    for (const line of statementLines()) expect(liveTexts(line)).toHaveLength(1);
  });

  it("uses the disabled note when adaptive is off and keeps per-game bands flat", () => {
    recordGameResult("shape-sorter", 10, 0);
    recordGameResult("animal-trace", 2, 8);
    updateSettings({ adaptiveDifficulty: false });
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(liveTexts(ADAPTIVE_DISABLED_LINE)).toHaveLength(1);
    expect(liveTexts(MIXED_NOTE)).toHaveLength(0);
    expect(liveTexts(STATIC_NOTE)).toHaveLength(0);

    nextPage();
    expect(liveTexts(STATIC_NOTE)).toHaveLength(1);
    expect(liveTexts(ADAPTIVE_DISABLED_LINE)).toHaveLength(0);
    expect(currentStatsLines().every((text) => text.includes("band 0"))).toBe(true);
  });
});

describe("ProgressOverlay — overview guidance block", () => {
  const SHAPE_LOW_ACCURACY =
    "Try Shape Sorter together next · answers there have been trickier so far (40% correct from 10 answers)";
  const ANIMAL_LOW_ACCURACY =
    "Try Animal Trace together next · answers there have been trickier so far (50% correct from 10 answers)";

  it("prints the derived low-accuracy guidance as the fourth Overview line", () => {
    recordGameResult("shape-sorter", 4, 6);
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(liveTexts(SHAPE_LOW_ACCURACY)).toHaveLength(1);
    expect(SHAPE_LOW_ACCURACY).not.toMatch(/avoided|weak|behind|failing/i);
    for (const line of statementLines()) expect(liveTexts(line)).toHaveLength(1);
    // Published as drawn, after the three statements.
    expect(overlay.e2eState()?.lines).toEqual([...statementLines(), SHAPE_LOW_ACCURACY]);
    // Same wrap and size as the statements: category and evidence in text, never colour alone.
    const guidance = liveTexts(SHAPE_LOW_ACCURACY)[0];
    if (!guidance) throw new Error("no guidance line");
    expect(guidance.args?.[3]).toMatchObject({
      fontSize: "24px",
      align: "center",
      wordWrap: { width: 430 },
    });
  });

  it("prints the exact neutral fallback when no game qualifies", () => {
    for (const { gameId } of GAME_REGISTRY) recordGameResult(gameId, 9, 1);
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(liveTexts(GUIDANCE_FALLBACK_LINE)).toHaveLength(1);
    expect(overlay.e2eState()?.lines).toEqual([...statementLines(), GUIDANCE_FALLBACK_LINE]);
  });

  it("invites the first registry game on a brand-new profile", () => {
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    const invitation = "Try Shape Sorter together next · not played yet";
    expect(liveTexts(invitation)).toHaveLength(1);
    expect(overlay.e2eState()?.lines?.[3]).toBe(invitation);
  });

  it("recomputes guidance for the viewed profile without touching the active one", () => {
    recordGameResult("shape-sorter", 4, 6); // p1, active first
    addProfile("dog"); // p2 becomes the active profile
    recordGameResult("animal-trace", 5, 5);
    const storedBefore = JSON.stringify(getProfiles());
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    // Viewed profile is the active p2: its low-accuracy game is suggested.
    expect(getActiveProfile().id).toBe("p2");
    expect(liveTexts(ANIMAL_LOW_ACCURACY)).toHaveLength(1);
    expect(liveTexts(SHAPE_LOW_ACCURACY)).toHaveLength(0);

    // First chip sits at centerX − 28 (484, chip Y 189); the guidance follows p1.
    const firstChip = live().find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 484 && obj.args?.[1] === 189,
    );
    if (!firstChip) throw new Error("no first chip");
    tap(firstChip);

    expect(liveTexts(SHAPE_LOW_ACCURACY)).toHaveLength(1);
    expect(liveTexts(ANIMAL_LOW_ACCURACY)).toHaveLength(0);
    expect(overlay.e2eState()?.lines?.[3]).toBe(SHAPE_LOW_ACCURACY);
    // Viewing another profile never activated it and never wrote to storage.
    expect(getActiveProfile().id).toBe("p2");
    expect(JSON.stringify(getProfiles())).toBe(storedBefore);
  });

  it("keeps the guidance on page 0 only, with pages, rows and album unchanged", () => {
    recordGameResult("shape-sorter", 4, 6);
    const overlay = new ProgressOverlay({
      scene: new MockScene() as never,
      overlayObjects: [] as never,
    });
    overlay.open();

    expect(overlay.e2eState()?.pageCount).toBe(7);
    expect(liveTexts("1 / 7")).toHaveLength(1);
    expect(liveTexts(SHAPE_LOW_ACCURACY)).toHaveLength(1);

    nextPage();
    expect(liveTexts(SHAPE_LOW_ACCURACY)).toHaveLength(0);
    expect(overlay.e2eState()?.lines).toEqual([]);
    expect(rowIcons()).toHaveLength(6);
    expect(liveTexts("2 / 7")).toHaveLength(1);

    goToAlbumPage(overlay);
    expect(liveTexts(SHAPE_LOW_ACCURACY)).toHaveLength(0);
    expect(liveTexts("7 / 7")).toHaveLength(1);
    expect(liveTexts(`0 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);

    overlay.open();
    expect(overlay.e2eState()?.page).toBe(0);
    expect(liveTexts(SHAPE_LOW_ACCURACY)).toHaveLength(1);
  });
});
