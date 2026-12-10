import type { BandShift } from "./adaptiveLogic";
import { type Rng, shuffle } from "./random";

/** Named colors used in Color Match rounds. */
export type ColorId = "red" | "blue" | "yellow" | "green" | "orange" | "purple";

/** One color: its answer-card texture, prompt swatch fill, and spoken name. */
export interface ColorCard {
  colorId: ColorId;
  /** PreloadScene texture key of the object shown as the answer card. */
  texture: string;
  /** Hex fill of the prompt swatch — MUST equal the texture's SVG fill. */
  fill: string;
  /** Spoken color name for the TTS prompt. */
  name: string;
}

/** The six color cards. Swatch fills equal the source SVG fills. */
export const COLOR_CARDS: readonly ColorCard[] = [
  { colorId: "red", texture: "shape_heart", fill: "#E53E3E", name: "red" },
  { colorId: "blue", texture: "frog_blue", fill: "#3182CE", name: "blue" },
  { colorId: "yellow", texture: "shape_crescent", fill: "#ECC94B", name: "yellow" },
  { colorId: "green", texture: "shape_rectangle", fill: "#48BB78", name: "green" },
  { colorId: "orange", texture: "shape_circle", fill: "#F6AD55", name: "orange" },
  { colorId: "purple", texture: "shape_square", fill: "#9F7AEA", name: "purple" },
];

/**
 * Object textures available per color, original first. Red, blue, yellow and
 * green each gained a second object in the `shapes` group whose SVG fill
 * equals the color's swatch; orange and purple keep their single texture.
 * Every variant's fill equals its color's swatch fill, so a dealt variant
 * never changes the answer a child must match.
 */
export const COLOR_TEXTURES: Record<ColorId, readonly string[]> = {
  red: ["shape_heart", "shape_balloon_red"],
  blue: ["frog_blue", "shape_cloud_blue"],
  yellow: ["shape_crescent", "shape_sun_yellow"],
  green: ["shape_rectangle", "shape_leaf_green"],
  orange: ["shape_circle"],
  purple: ["shape_square"],
};

/**
 * Difficulty bands: easy rounds draw from 4 basic colors, hard rounds from
 * all 6. Difficulty is fixed across replays per the replay-variety principle.
 */
export const COLOR_POOLS: {
  readonly easy: readonly ColorId[];
  readonly hard: readonly ColorId[];
} = {
  easy: ["red", "blue", "yellow", "green"],
  hard: ["red", "blue", "yellow", "green", "orange", "purple"],
};

/**
 * A single Color Match round: four distinct-color cards plus the color the
 * child must find. The target is always one of the four cards.
 */
export interface ColorMatchRound {
  /** The four answer cards (distinct colors, shuffled order). */
  cards: readonly ColorCard[];
  /** The color to find — matches the prompt swatch. */
  targetColorId: ColorId;
}

/**
 * Builds one round by sampling 4 distinct colors from the pool and dealing
 * each card one of its color's object textures (seeded variant).
 *
 * `rng` must return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible.
 */
export function buildRound(pool: readonly ColorId[], rng: Rng = Math.random): ColorMatchRound {
  const colors = shuffle(pool, rng).slice(0, 4);
  const cards = colors.map((colorId) => {
    const card = COLOR_CARDS.find((candidate) => candidate.colorId === colorId);
    if (!card) {
      // Only reachable if a caller passes a color id outside COLOR_CARDS.
      throw new Error(`Unknown color ${colorId}`);
    }
    // Deal one of the color's object textures (seeded); the fill and colorId
    // are unchanged, so only the picture varies between sittings.
    const textures = COLOR_TEXTURES[colorId];
    const texture = textures[Math.floor(rng() * textures.length)] ?? card.texture;
    return { ...card, texture };
  });
  const targetColorId = cards[Math.floor(rng() * cards.length)].colorId;
  return { cards, targetColorId };
}

/**
 * Generates a playthrough of 6 rounds, easy-first, split between the two
 * color pools by the profile's adaptive band shift: −1 eases to 4 easy + 2
 * hard rounds, 0 serves the classic 3 + 3 (byte-identical), +1 steps up to
 * 2 easy + 4 hard — mirroring the established shape of `startLengthFor`
 * in Musical Memory. The shift is chosen by the caller once per playthrough
 * and never changes mid-game. Difficulty is fixed across replays for a given
 * shift.
 *
 * `rng` must return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible.
 */
export function buildPlaythrough(shift: BandShift = 0, rng: Rng = Math.random): ColorMatchRound[] {
  const rounds: ColorMatchRound[] = [];
  for (let i = 0; i < 3 - shift; i++) {
    rounds.push(buildRound(COLOR_POOLS.easy, rng));
  }
  for (let i = 0; i < 3 + shift; i++) {
    rounds.push(buildRound(COLOR_POOLS.hard, rng));
  }
  return rounds;
}

/** Returns whether the card at `selectedIndex` matches the target color. */
export function isCorrect(
  cards: readonly ColorCard[],
  selectedIndex: number,
  targetColorId: ColorId,
): boolean {
  return cards[selectedIndex]?.colorId === targetColorId;
}

/** Returns the spoken color name for a color id (falls back to the id). */
export function promptFor(colorId: ColorId): string {
  return COLOR_CARDS.find((card) => card.colorId === colorId)?.name ?? colorId;
}
