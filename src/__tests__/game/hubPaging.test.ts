import { describe, expect, it } from "vitest";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import {
  fitDisplayScale,
  isNarrowViewport,
  NARROW_SCALE_THRESHOLD,
  PAGE_SIZE,
  pageCount,
  pagedTilePosition,
  pageOf,
  pageTileIndexes,
} from "../../game/hubPaging";

/**
 * Real device shapes from the device-testing checklist:
 * - narrow phone held portrait:  390 x 844 CSS px
 * - narrow phone held landscape: 844 x 390 CSS px
 * - small phone landscape:       740 x 360 CSS px
 * - desktop:                     1024 x 768 CSS px and up
 * - tablet landscape:            1180 x 820 CSS px
 */
const CANVAS = { width: 1024, height: 768 };

describe("fitDisplayScale", () => {
  it("computes the FIT scale for a landscape phone (min edge governs)", () => {
    // min(844/1024, 390/768) = 0.5078
    expect(fitDisplayScale(844, 390)).toBeCloseTo(0.5078, 4);
  });

  it("computes the FIT scale for a portrait phone", () => {
    // min(390/1024, 844/768) = 0.3809
    expect(fitDisplayScale(390, 844)).toBeCloseTo(0.3809, 4);
  });

  it("is 1 at the base canvas size", () => {
    expect(fitDisplayScale(1024, 768)).toBe(1);
  });
});

describe("isNarrowViewport", () => {
  it("classifies narrow phones (portrait and landscape) as narrow", () => {
    expect(isNarrowViewport(390, 844)).toBe(true);
    expect(isNarrowViewport(844, 390)).toBe(true);
    expect(isNarrowViewport(740, 360)).toBe(true);
  });

  it("classifies desktop and tablets as wide", () => {
    expect(isNarrowViewport(1024, 768)).toBe(false);
    expect(isNarrowViewport(1180, 820)).toBe(false);
    expect(isNarrowViewport(1920, 1080)).toBe(false);
  });

  it("uses the tile min-edge 64px floor as the threshold (64 / 116)", () => {
    expect(NARROW_SCALE_THRESHOLD).toBeCloseTo(64 / 116, 4);
    // Exactly at the threshold is still wide (>= keeps the wide grid).
    const boundaryScale = 64 / 116;
    expect(isNarrowViewport(boundaryScale * CANVAS.width, boundaryScale * CANVAS.height)).toBe(
      false,
    );
    // Just below it, paging kicks in.
    expect(
      isNarrowViewport(
        (boundaryScale - 0.01) * CANVAS.width,
        (boundaryScale - 0.01) * CANVAS.height,
      ),
    ).toBe(true);
  });
});

describe("pageTileIndexes", () => {
  it("assigns tiles 1-10 to page 0 and 11-20 to page 1", () => {
    expect(pageTileIndexes(0)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(pageTileIndexes(1)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it("clamps the last page to the tiles that remain", () => {
    expect(pageTileIndexes(2)).toEqual([20, 21, 22, 23, 24]);
  });

  it("maps every tile index back to its page", () => {
    expect(pageOf(0)).toBe(0);
    expect(pageOf(9)).toBe(0);
    expect(pageOf(10)).toBe(1);
    expect(pageOf(19)).toBe(1);
    expect(pageOf(20)).toBe(2);
    expect(pageOf(21)).toBe(2);
  });

  it("covers every tile exactly once across pages", () => {
    const all = Array.from({ length: pageCount() }, (_, page) => pageTileIndexes(page))
      .flat()
      .sort((a, b) => a - b);
    expect(all).toEqual([...Array(GAME_REGISTRY.length).keys()]);
    expect(all).toEqual([...Array(25).keys()]);
  });

  it("rejects out-of-range pages", () => {
    expect(() => pageTileIndexes(pageCount())).toThrow();
    expect(() => pageTileIndexes(-1)).toThrow();
  });
});

describe("page constants", () => {
  it("splits the registry's 25 tiles into 3 pages (10 + 10 + 5)", () => {
    expect(PAGE_SIZE).toBe(10);
    expect(GAME_REGISTRY).toHaveLength(25);
    expect(pageCount()).toBe(3);
    expect(pageTileIndexes(pageCount() - 1)).toEqual([20, 21, 22, 23, 24]);
  });
});

describe("a further game", () => {
  it("needs no paging edit: 10 + 10 + 6 pages", () => {
    expect(pageCount(26)).toBe(3);
    expect(pageTileIndexes(2, 26)).toEqual([20, 21, 22, 23, 24, 25]);
  });

  it("maps the new last tile to the last page", () => {
    expect(pageOf(25)).toBe(2);
  });

  it("still rejects the page after the last one", () => {
    expect(() => pageTileIndexes(3, 26)).toThrow(RangeError);
  });
});

describe("pagedTilePosition", () => {
  it("lays each page out as 5 columns x 2 rows", () => {
    const first = pagedTilePosition(0);
    const fifth = pagedTilePosition(4);
    const sixth = pagedTilePosition(5);
    expect(fifth.x).toBeGreaterThan(first.x); // later column, same row
    expect(fifth.y).toBeCloseTo(first.y, 6);
    expect(sixth.x).toBeCloseTo(first.x, 6); // row wrap back to column 0
    expect(sixth.y).toBeGreaterThan(fifth.y);
  });

  it("keeps every tile center inside the canvas with a margin", () => {
    for (let i = 0; i < PAGE_SIZE; i++) {
      const { x, y } = pagedTilePosition(i);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(CANVAS.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(CANVAS.height);
    }
  });

  it("uses tiles whose min edge clears the 64px floor on a 740x360 phone", () => {
    const tile = pagedTilePosition(0, PAGE_SIZE, CANVAS.width, CANVAS.height);
    const scale = fitDisplayScale(740, 360);
    expect(Math.min(tile.width, tile.height) * scale).toBeGreaterThanOrEqual(64);
  });

  it("keeps tiles clear of the top control band and the bottom mascot band", () => {
    for (let i = 0; i < PAGE_SIZE; i++) {
      const { x, y, width, height } = pagedTilePosition(i, PAGE_SIZE, CANVAS.width, CANVAS.height);
      expect(y - height / 2).toBeGreaterThanOrEqual(116); // avatar chip / Settings band
      expect(y + height / 2).toBeLessThanOrEqual(620); // corner mascot band
      expect(x - width / 2).toBeGreaterThanOrEqual(0);
      expect(x + width / 2).toBeLessThanOrEqual(CANVAS.width);
    }
  });

  it("keeps a full page's geometry (5x2, anchored below the ribbon)", () => {
    // startX 32 + 88 = 120 for column 0; board top 242 + half tile 88 = 330.
    const first = pagedTilePosition(0);
    const last = pagedTilePosition(PAGE_SIZE - 1);
    expect(first.x).toBeCloseTo(120, 6);
    expect(first.y).toBeCloseTo(330, 6);
    expect(last.x).toBeCloseTo(904, 6);
    expect(last.y).toBeCloseTo(526, 6);
    // Symmetric about the canvas centre-x: equal 32px margins.
    expect(first.x - first.width / 2).toBeCloseTo(32, 6);
    expect(CANVAS.width - (last.x + last.width / 2)).toBeCloseTo(32, 6);
  });

  it("leaves page 1 (a full page of ten) identical to the default layout", () => {
    const page = pageTileIndexes(1);
    expect(page).toHaveLength(PAGE_SIZE);
    page.forEach((_globalIndex, slot) => {
      expect(pagedTilePosition(slot, page.length)).toEqual(pagedTilePosition(slot));
    });
  });

  it("centres the five-tile last page as one row of five inside the canvas", () => {
    const page = pageTileIndexes(pageCount() - 1);
    expect(page).toHaveLength(5);
    expect(page).toEqual([20, 21, 22, 23, 24]);
    const centres = page.map((_, slot) => pagedTilePosition(slot, page.length));
    // Five 176px columns with 20px spacing: 5 x 176 + 4 x 20 = 960 wide box, so
    // the row is centred and its middle tile sits at the canvas centre.
    centres.forEach((tile, slot) => {
      expect(tile.x).toBeCloseTo(CANVAS.width / 2 + (slot - 2) * (176 + 20), 6);
      expect(tile.y).toBeCloseTo(pagedTilePosition(0).y, 6);
    });
    expect(centres[0]?.x - (centres[0]?.width ?? 0) / 2).toBeGreaterThan(0);
    const last = centres.at(-1);
    expect((last?.x ?? 0) + (last?.width ?? 0) / 2).toBeLessThan(CANVAS.width);
  });
});
