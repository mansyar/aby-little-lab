import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MockFn, MockObject } from "../../helpers/phaserMock";
import { MockScene, mockRegistry } from "../../helpers/phaserMock";

vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

import { OUTLINE_COLOR } from "../../../components/settings/primitives";
import {
  ALBUM_COLUMNS,
  ALBUM_ROW_PITCH,
  ALBUM_STICKER_SIZE,
  buildStickerAlbum,
  drawStickerAlbum,
  stickerAlbumCellPosition,
} from "../../../components/settings/stickerAlbum";
import { GAME_REGISTRY, stickerKeyForGame } from "../../../game/gameRegistry";
import {
  EMPTY_SLOT_ALPHA,
  EMPTY_SLOT_DASH_COUNT,
  EMPTY_SLOT_LINE_WIDTH,
} from "../../../game/hub/stickerShelf";
import type { GameId, StickerData } from "../../../types";
import { displayScale } from "../../../utils/textureTiers";

/** Fixed "now" for relative-date assertions: local noon on 9 Dec 2026. */
const NOW = new Date(2026, 11, 9, 12, 0, 0);
/** ISO instant on the same local day as NOW. */
const EARNED_TODAY = new Date(2026, 11, 9, 8, 0, 0).toISOString();
/** ISO instant on the local day before NOW. */
const EARNED_YESTERDAY = new Date(2026, 11, 8, 8, 0, 0).toISOString();
/** ISO instant three local days before NOW. */
const EARNED_3D_AGO = new Date(2026, 11, 6, 8, 0, 0).toISOString();

/** A fresh profile's sticker record: every game unearned, no timestamps. */
function freshStickers(): Partial<Record<GameId, StickerData>> {
  return Object.fromEntries(
    GAME_REGISTRY.map((game) => [game.gameId, { earned: false, earnedAt: null }]),
  );
}

/** Draws the album for `stickers` into a fresh bucket and returns it. */
function drawAlbum(
  stickers: Partial<Record<GameId, StickerData>> | null | undefined,
): MockObject[] {
  const scene = new MockScene();
  const bucket: MockObject[] = [];
  drawStickerAlbum(
    { scene: scene as never, overlayObjects: bucket as never },
    512,
    384,
    buildStickerAlbum(stickers, NOW),
  );
  return bucket;
}

/** Text objects in the bucket carrying exactly `label`. */
function textsWith(bucket: MockObject[], label: string): MockObject[] {
  return bucket.filter((obj) => obj.kind === "text" && obj.args?.[2] === label);
}

/** Every text string drawn into the bucket, in creation order. */
function allText(bucket: MockObject[]): string[] {
  return bucket.filter((obj) => obj.kind === "text").map((obj) => String(obj.args?.[2]));
}

beforeEach(() => {
  mockRegistry.length = 0;
});

describe("buildStickerAlbum", () => {
  it("builds one cell per registry game, in registry order, with registry sticker keys", () => {
    const model = buildStickerAlbum(freshStickers(), NOW);

    expect(model.cells).toHaveLength(GAME_REGISTRY.length);
    expect(model.cells.map((cell) => cell.gameId)).toEqual(
      GAME_REGISTRY.map((game) => game.gameId),
    );
    expect(model.cells.map((cell) => cell.label)).toEqual(GAME_REGISTRY.map((game) => game.label));
    expect(model.cells.map((cell) => cell.stickerKey)).toEqual(
      GAME_REGISTRY.map((game) => stickerKeyForGame(game.gameId)),
    );
    expect(model.totalCount).toBe(GAME_REGISTRY.length);
  });

  it("derives the earned/total header values for the viewed profile", () => {
    const stickers = freshStickers();
    stickers["shape-sorter"] = { earned: true, earnedAt: EARNED_TODAY };
    stickers["animal-trace"] = { earned: true, earnedAt: EARNED_YESTERDAY };

    const model = buildStickerAlbum(stickers, NOW);

    expect(model.earnedCount).toBe(2);
    expect(model.headerLabel).toBe(`2 of ${GAME_REGISTRY.length} stickers`);
    expect(model.cells[0]?.earned).toBe(true);
    expect(model.cells[2]?.earned).toBe(false);
  });

  it("shows the full count when every sticker is earned", () => {
    const stickers = freshStickers();
    for (const game of GAME_REGISTRY) {
      stickers[game.gameId] = { earned: true, earnedAt: EARNED_TODAY };
    }

    const model = buildStickerAlbum(stickers, NOW);

    expect(model.earnedCount).toBe(GAME_REGISTRY.length);
    expect(model.headerLabel).toBe(`${GAME_REGISTRY.length} of ${GAME_REGISTRY.length} stickers`);
  });

  it("treats a fresh, empty, or missing record as zero earned of N", () => {
    for (const stickers of [freshStickers(), {}, null, undefined]) {
      const model = buildStickerAlbum(stickers, NOW);

      expect(model.earnedCount).toBe(0);
      expect(model.headerLabel).toBe(`0 of ${GAME_REGISTRY.length} stickers`);
      expect(model.cells.every((cell) => !cell.earned)).toBe(true);
      expect(model.cells.every((cell) => cell.earnedDateLabel === null)).toBe(true);
    }
  });

  it("labels earned timing with the existing relative-date presentation", () => {
    const stickers: Partial<Record<GameId, StickerData>> = {
      "shape-sorter": { earned: true, earnedAt: EARNED_TODAY },
      "animal-trace": { earned: true, earnedAt: EARNED_YESTERDAY },
      "pop-freeze": { earned: true, earnedAt: EARNED_3D_AGO },
    };

    const byGameId = new Map(
      buildStickerAlbum(stickers, NOW).cells.map((cell) => [cell.gameId, cell]),
    );

    expect(byGameId.get("shape-sorter")?.earnedDateLabel).toBe("Today");
    expect(byGameId.get("animal-trace")?.earnedDateLabel).toBe("Yesterday");
    expect(byGameId.get("pop-freeze")?.earnedDateLabel).toBe("3d ago");
  });

  it("omits the earned date when earnedAt is null, empty, or invalid", () => {
    const stickers: Partial<Record<GameId, StickerData>> = {
      "shape-sorter": { earned: true, earnedAt: null },
      "animal-trace": { earned: true, earnedAt: "" },
      "pop-freeze": { earned: true, earnedAt: "not-a-date" },
    };

    const model = buildStickerAlbum(stickers, NOW);
    const byGameId = new Map(model.cells.map((cell) => [cell.gameId, cell]));

    for (const gameId of ["shape-sorter", "animal-trace", "pop-freeze"] as const) {
      expect(byGameId.get(gameId)?.earned).toBe(true);
      expect(byGameId.get(gameId)?.earnedDateLabel).toBeNull();
    }
    // The album never renders the progress layer's no-date dash.
    expect(model.cells.some((cell) => cell.earnedDateLabel === "—")).toBe(false);
  });

  it("gives unearned cells no earned date even when the record carries a timestamp", () => {
    const model = buildStickerAlbum(
      { "shape-sorter": { earned: false, earnedAt: EARNED_TODAY } },
      NOW,
    );

    expect(model.cells[0]?.earned).toBe(false);
    expect(model.cells[0]?.earnedDateLabel).toBeNull();
    expect(model.earnedCount).toBe(0);
  });
});

describe("drawStickerAlbum", () => {
  it("draws the count header for the viewed profile", () => {
    const bucket = drawAlbum({
      "shape-sorter": { earned: true, earnedAt: EARNED_TODAY },
      "animal-trace": { earned: true, earnedAt: EARNED_YESTERDAY },
      "pop-freeze": { earned: true, earnedAt: null },
    });

    expect(textsWith(bucket, `3 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);
  });

  it("renders an earned cell at full color with label and earned timing", () => {
    const bucket = drawAlbum({ "shape-sorter": { earned: true, earnedAt: EARNED_TODAY } });

    const image = bucket.find(
      (obj) => obj.kind === "image" && obj.args?.[2] === "sticker_shape_sorter",
    );
    if (!image) throw new Error("no earned sticker image");
    const { x, y } = stickerAlbumCellPosition(0, 512, 384);
    expect(image.args?.[0]).toBe(x);
    expect(image.args?.[1]).toBe(y);
    expect((image.setScale as MockFn).mock.calls[0]?.[0]).toBeCloseTo(
      displayScale("sticker_shape_sorter", ALBUM_STICKER_SIZE),
      5,
    );
    expect(image.setTint).not.toHaveBeenCalled();
    expect(textsWith(bucket, "Shape Sorter")).toHaveLength(1);
    expect(textsWith(bucket, "Today")).toHaveLength(1);
  });

  it("renders an unearned cell as a dashed slot with its label and no date", () => {
    const bucket = drawAlbum({ "shape-sorter": { earned: true, earnedAt: EARNED_TODAY } });

    const rings = bucket.filter((obj) => obj.kind === "graphics");
    // Every unearned game gets a ring; the one earned game does not.
    expect(rings).toHaveLength(GAME_REGISTRY.length - 1);
    const ring = rings[0];
    if (!ring) throw new Error("no empty-slot ring");
    expect(ring.lineStyle).toHaveBeenCalledWith(
      EMPTY_SLOT_LINE_WIDTH,
      OUTLINE_COLOR,
      EMPTY_SLOT_ALPHA,
    );
    expect(ring.beginPath).toHaveBeenCalledTimes(EMPTY_SLOT_DASH_COUNT);
    expect(ring.arc).toHaveBeenCalledTimes(EMPTY_SLOT_DASH_COUNT);
    expect(ring.strokePath).toHaveBeenCalledTimes(EMPTY_SLOT_DASH_COUNT);
    // The ring is anchored at the first unearned cell (index 1).
    const { x, y } = stickerAlbumCellPosition(1, 512, 384);
    expect(ring.setPosition).toHaveBeenCalledWith(x, y);
    expect(textsWith(bucket, "Animal Trace")).toHaveLength(1);
    expect(allText(bucket)).not.toContain("—");
  });

  it("shows every empty slot and a zero count for a fresh profile", () => {
    const bucket = drawAlbum(freshStickers());

    expect(bucket.filter((obj) => obj.kind === "image")).toHaveLength(0);
    expect(bucket.filter((obj) => obj.kind === "graphics")).toHaveLength(GAME_REGISTRY.length);
    expect(textsWith(bucket, `0 of ${GAME_REGISTRY.length} stickers`)).toHaveLength(1);
    for (const game of GAME_REGISTRY) {
      expect(textsWith(bucket, game.label)).toHaveLength(1);
    }
    expect(allText(bucket)).not.toContain("Today");
    expect(allText(bucket)).not.toContain("—");
  });

  it("registers every drawn object in the bucket and keeps every cell touch-inert", () => {
    const bucket = drawAlbum({ "shape-sorter": { earned: true, earnedAt: EARNED_TODAY } });

    // Every object created for this draw landed in the lifecycle bucket.
    expect(bucket).toEqual(mockRegistry);
    for (const obj of bucket) {
      expect(obj.setInteractive).not.toHaveBeenCalled();
      expect(obj.allHandlers).toHaveLength(0);
    }
  });

  it("lays the single-page grid out inside the existing panel, in row-major order", () => {
    const positions = GAME_REGISTRY.map((_game, index) =>
      stickerAlbumCellPosition(index, 512, 384),
    );

    // Distinct, ordered centres: row-major means x rises within a row and the
    // row restarts at the left edge one pitch below.
    expect(new Set(positions.map((pos) => `${pos.x},${pos.y}`)).size).toBe(positions.length);
    for (let index = 1; index < positions.length; index += 1) {
      const previous = positions[index - 1];
      const current = positions[index];
      if (!previous || !current) throw new Error("missing cell position");
      if (index % ALBUM_COLUMNS === 0) {
        expect(current.y).toBeCloseTo(previous.y + ALBUM_ROW_PITCH, 5);
        expect(current.x).toBeLessThan(previous.x);
      } else {
        expect(current.y).toBe(previous.y);
        expect(current.x).toBeGreaterThan(previous.x);
      }
    }

    // Inside the 480x760 panel around (512, 384), above the page-indicator
    // line the overlay draws at centreY + 175.
    for (const pos of positions) {
      expect(Math.abs(pos.x - 512)).toBeLessThanOrEqual(240);
      expect(pos.y).toBeGreaterThan(384 - 380);
      expect(pos.y).toBeLessThan(384 + 175);
    }
  });
});
