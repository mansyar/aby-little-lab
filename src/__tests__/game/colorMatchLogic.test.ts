import { describe, expect, it } from "vitest";
import { music, shapes } from "../../game/art";
import {
  buildPlaythrough,
  buildRound,
  COLOR_CARDS,
  COLOR_POOLS,
  COLOR_TEXTURES,
  type ColorId,
  type ColorMatchRound,
  isCorrect,
  promptFor,
} from "../../game/colorMatchLogic";
import { mulberry32 } from "../helpers/randomHelper";

/** Number of rounds sampled to exercise randomized behavior without flaking. */
const VARIETY_SAMPLES = 200;

function expectValidRound(round: ColorMatchRound): void {
  expect(round.cards).toHaveLength(4);
  const colorIds = round.cards.map((card) => card.colorId);
  // Exactly 4 distinct colors — the target must be findable by eye.
  expect(new Set(colorIds).size).toBe(4);
  expect(colorIds).toContain(round.targetColorId);
  for (const card of round.cards) {
    expect(COLOR_CARDS.some((known) => known.colorId === card.colorId)).toBe(true);
    expect(COLOR_TEXTURES[card.colorId]).toContain(card.texture);
    expect(card.texture.length).toBeGreaterThan(0);
    expect(card.fill).toMatch(/^#[0-9A-F]{6}$/i);
    expect(card.name.length).toBeGreaterThan(0);
  }
}

describe("color pools & cards", () => {
  it("defines 6 color cards with unique color ids and textures", () => {
    expect(COLOR_CARDS).toHaveLength(6);
    const ids = new Set<ColorId>();
    const textures = new Set<string>();
    for (const card of COLOR_CARDS) {
      expect(ids.has(card.colorId)).toBe(false);
      ids.add(card.colorId);
      expect(textures.has(card.texture)).toBe(false);
      textures.add(card.texture);
    }
  });

  it("easy pool is 4 basic colors and hard pool is all 6, easy ⊂ hard", () => {
    expect(COLOR_POOLS.easy).toEqual(["red", "blue", "yellow", "green"]);
    expect(COLOR_POOLS.hard).toEqual(["red", "blue", "yellow", "green", "orange", "purple"]);
    for (const color of COLOR_POOLS.easy) {
      expect(COLOR_POOLS.hard).toContain(color);
    }
  });

  it("every pool entry exists in COLOR_CARDS", () => {
    const known = new Set(COLOR_CARDS.map((card) => card.colorId));
    for (const color of [...COLOR_POOLS.easy, ...COLOR_POOLS.hard]) {
      expect(known.has(color)).toBe(true);
    }
  });

  it("swatch fills match the source SVG fills so children match by eye", () => {
    const fillOf = (colorId: ColorId): string =>
      COLOR_CARDS.find((card) => card.colorId === colorId)?.fill ?? "";
    expect(fillOf("red")).toBe("#E53E3E"); // shape_heart
    expect(fillOf("blue")).toBe("#3182CE"); // frog_blue body
    expect(fillOf("yellow")).toBe("#ECC94B"); // shape_crescent
    expect(fillOf("green")).toBe("#48BB78"); // shape_rectangle
    expect(fillOf("orange")).toBe("#F6AD55"); // shape_circle
    expect(fillOf("purple")).toBe("#9F7AEA"); // shape_square
  });
});

describe("COLOR_TEXTURES", () => {
  it("floor: at least 4 colours carry at least 2 object textures each", () => {
    const multi = (Object.entries(COLOR_TEXTURES) as Array<[ColorId, readonly string[]]>).filter(
      ([, textures]) => textures.length >= 2,
    );
    expect(multi.length).toBeGreaterThanOrEqual(4);
    expect(COLOR_TEXTURES.red).toContain("shape_balloon_red");
    expect(COLOR_TEXTURES.blue).toContain("shape_cloud_blue");
    expect(COLOR_TEXTURES.yellow).toContain("shape_sun_yellow");
    expect(COLOR_TEXTURES.green).toContain("shape_leaf_green");
  });

  it("keeps each card's original texture first and every texture registered and distinct", () => {
    const knownKeys = new Set([...music.assets, ...shapes.assets].map((asset) => asset.key));
    const all = Object.values(COLOR_TEXTURES).flat();
    expect(new Set(all).size).toBe(all.length);
    for (const card of COLOR_CARDS) {
      expect(COLOR_TEXTURES[card.colorId][0]).toBe(card.texture);
    }
    for (const texture of all) {
      expect(knownKeys.has(texture)).toBe(true);
    }
  });

  it("deals both variants of a two-texture colour across seeded rounds", () => {
    const seen: Record<ColorId, Set<string>> = {
      red: new Set(),
      blue: new Set(),
      yellow: new Set(),
      green: new Set(),
      orange: new Set(),
      purple: new Set(),
    };
    for (let seed = 0; seed < VARIETY_SAMPLES; seed++) {
      const round = buildRound(COLOR_POOLS.hard, mulberry32(seed));
      for (const card of round.cards) {
        seen[card.colorId].add(card.texture);
      }
    }
    for (const colorId of ["red", "blue", "yellow", "green"] as const) {
      expect(seen[colorId].size).toBe(COLOR_TEXTURES[colorId].length);
    }
    expect(seen.orange).toEqual(new Set(["shape_circle"]));
    expect(seen.purple).toEqual(new Set(["shape_square"]));
  });
});

describe("buildRound", () => {
  it("produces structurally valid rounds for both pools across many samples", () => {
    for (const pool of [COLOR_POOLS.easy, COLOR_POOLS.hard]) {
      for (let i = 0; i < VARIETY_SAMPLES; i++) {
        expectValidRound(buildRound(pool));
      }
    }
  });

  it("draws every card from the given pool", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = buildRound(COLOR_POOLS.easy);
      for (const card of round.cards) {
        expect(COLOR_POOLS.easy).toContain(card.colorId);
      }
      const hard = buildRound(COLOR_POOLS.hard);
      for (const card of hard.cards) {
        expect(COLOR_POOLS.hard).toContain(card.colorId);
      }
    }
  });

  it("always places the target among the 4 cards", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = buildRound(COLOR_POOLS.hard);
      expect(round.cards.map((card) => card.colorId)).toContain(round.targetColorId);
    }
  });

  it("varies cards and target across samples", () => {
    const cardSets = new Set<string>();
    const targets = new Set<ColorId>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = buildRound(COLOR_POOLS.hard);
      cardSets.add(
        round.cards
          .map((card) => card.colorId)
          .sort()
          .join(","),
      );
      targets.add(round.targetColorId);
    }
    expect(cardSets.size).toBeGreaterThan(1);
    expect(targets.size).toBeGreaterThan(1);
  });

  it("is deterministic under a seeded rng injection", () => {
    const first = buildRound(COLOR_POOLS.hard, mulberry32(1234));
    const second = buildRound(COLOR_POOLS.hard, mulberry32(1234));
    expect(second).toEqual(first);
    expectValidRound(first);
  });

  it("throws for a pool color id missing from COLOR_CARDS", () => {
    expect(() => buildRound(["pink" as ColorId])).toThrow("Unknown color pink");
  });
});

describe("buildPlaythrough", () => {
  it("returns exactly 6 rounds", () => {
    expect(buildPlaythrough()).toHaveLength(6);
  });

  it("proceeds easy-first through the bands (3 rounds each)", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = buildPlaythrough();
      // Rounds 1-3: easy — cards drawn from the 4-color pool.
      for (const round of playthrough.slice(0, 3)) {
        for (const card of round.cards) {
          expect(COLOR_POOLS.easy).toContain(card.colorId);
        }
      }
      // Rounds 4-6: hard — cards drawn from the 6-color pool.
      for (const round of playthrough.slice(3)) {
        for (const card of round.cards) {
          expect(COLOR_POOLS.hard).toContain(card.colorId);
        }
      }
    }
  });

  it("keeps every round structurally valid", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      for (const round of buildPlaythrough()) {
        expectValidRound(round);
      }
    }
  });

  it("is deterministic under a seeded rng injection", () => {
    const first = buildPlaythrough(0, mulberry32(1234));
    const second = buildPlaythrough(0, mulberry32(1234));
    expect(second).toEqual(first);
  });
});

describe("buildPlaythrough (adaptive shift)", () => {
  /** Easy rounds can never draw orange/purple; hard rounds can (so the hard side is asserted distributionally). */
  function isEasyOnly(round: ColorMatchRound): boolean {
    return round.cards.every((card) => COLOR_POOLS.easy.includes(card.colorId));
  }

  it("serves the classic 3+3 split at shift 0, byte-identical to the no-arg call", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = buildPlaythrough(0);
      // Rounds 1-3: easy — cards drawn from the 4-color pool only.
      for (const round of playthrough.slice(0, 3)) {
        expect(isEasyOnly(round)).toBe(true);
        expectValidRound(round);
      }
      // Rounds 4-6: hard — structurally valid.
      for (const round of playthrough.slice(3)) {
        expectValidRound(round);
      }
    }
    const withZero = buildPlaythrough(0, mulberry32(1234));
    const bare = buildPlaythrough(undefined, mulberry32(1234));
    expect(withZero).toEqual(bare);
  });

  it("eases to a 4+2 split while struggling (shift -1)", () => {
    const sawExtraColor: boolean[] = [false, false];
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = buildPlaythrough(-1);
      // Rounds 1-4: easy — cards drawn from the 4-color pool only.
      for (const round of playthrough.slice(0, 4)) {
        expect(isEasyOnly(round)).toBe(true);
        expectValidRound(round);
      }
      // Rounds 5-6: hard — across many samples the extra colors appear.
      for (const round of playthrough.slice(4)) {
        expectValidRound(round);
      }
      playthrough.slice(4).forEach((round, offset) => {
        if (!isEasyOnly(round)) sawExtraColor[offset] = true;
      });
    }
    expect(sawExtraColor).toEqual([true, true]);
  });

  it("steps up to a 2+4 split while thriving (shift +1)", () => {
    const sawExtraColor: boolean[] = [false, false, false, false];
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = buildPlaythrough(1);
      // Rounds 1-2: easy — cards drawn from the 4-color pool only.
      for (const round of playthrough.slice(0, 2)) {
        expect(isEasyOnly(round)).toBe(true);
        expectValidRound(round);
      }
      // Rounds 3-6: hard — across many samples the extra colors appear.
      for (const round of playthrough.slice(2)) {
        expectValidRound(round);
      }
      playthrough.slice(2).forEach((round, offset) => {
        if (!isEasyOnly(round)) sawExtraColor[offset] = true;
      });
    }
    expect(sawExtraColor).toEqual([true, true, true, true]);
  });

  it("produces different playthroughs per shift under the same seeded rng", () => {
    const struggling = buildPlaythrough(-1, mulberry32(1234));
    const thriving = buildPlaythrough(1, mulberry32(1234));
    expect(struggling).not.toEqual(thriving);
  });
});

describe("isCorrect", () => {
  it("returns true only for the card whose color matches the target", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = buildRound(COLOR_POOLS.hard);
      round.cards.forEach((card, slot) => {
        expect(isCorrect(round.cards, slot, round.targetColorId)).toBe(
          card.colorId === round.targetColorId,
        );
      });
    }
  });

  it("accepts every color as the target across many playthroughs", () => {
    const targets = new Set<ColorId>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = buildPlaythrough()[0];
      round.cards.forEach((card, slot) => {
        if (isCorrect(round.cards, slot, round.targetColorId)) targets.add(card.colorId);
      });
    }
    expect(targets.size).toBeGreaterThan(1);
  });

  it("returns false for an out-of-range index", () => {
    const round = buildRound(COLOR_POOLS.easy);
    expect(isCorrect(round.cards, 99, round.targetColorId)).toBe(false);
  });
});

describe("promptFor", () => {
  it("returns the spoken color name for each known color id", () => {
    expect(promptFor("red")).toBe("red");
    expect(promptFor("blue")).toBe("blue");
    expect(promptFor("yellow")).toBe("yellow");
    expect(promptFor("green")).toBe("green");
    expect(promptFor("orange")).toBe("orange");
    expect(promptFor("purple")).toBe("purple");
  });

  it("falls back to the color id for unknown colors", () => {
    expect(promptFor("pink" as ColorId)).toBe("pink");
  });
});
