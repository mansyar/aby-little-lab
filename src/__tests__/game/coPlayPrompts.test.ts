import { describe, expect, it } from "vitest";
import {
  CO_PLAY_GAME_IDS,
  CO_PLAY_PROMPT_POOLS,
  type CoPlayGameId,
  createCoPlayPromptDealer,
} from "../../game/coPlayPrompts";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import { mulberry32 } from "../helpers/randomHelper";

/**
 * The six in-scope games, spelled out here independently of the module so the
 * coverage guard cannot pass by construction (spec FR-5 / AC-1).
 */
const IN_SCOPE: readonly CoPlayGameId[] = [
  "feelings-faces",
  "story-order",
  "how-many",
  "add-it-up",
  "pattern-builder",
  "odd-one-out",
];

/** Imperative openers addressed to the grown-up; every prompt must start with one. */
const ADULT_OPENERS: readonly string[] = [
  "Add",
  "Ask",
  "Clap",
  "Count",
  "Describe",
  "Point",
  "Say",
  "Take",
  "Tell",
  "Touch",
];

/** Copy that would correct the child rather than invite talk; never allowed. */
const CORRECTIVE_COPY = /\b(wrong|incorrect|try again|are you sure|not quite)\b/i;

/** Sorted copy of `values`, to compare a dealt cycle against its pool. */
function sortedOf(values: readonly string[]): string[] {
  return [...values].sort();
}

/** Deals `count` prompts for `gameId` from `dealer`, in deal order. */
function deal(
  dealer: ReturnType<typeof createCoPlayPromptDealer>,
  gameId: CoPlayGameId,
  count: number,
): string[] {
  return Array.from({ length: count }, () => dealer.next(gameId));
}

describe("coverage guard — FR-5 / AC-1", () => {
  it("covers exactly the six in-scope games, against GAME_REGISTRY", () => {
    expect(CO_PLAY_GAME_IDS).toEqual(IN_SCOPE);
    expect(Object.keys(CO_PLAY_PROMPT_POOLS).sort()).toEqual(sortedOf(IN_SCOPE));

    const registryIds = new Set(GAME_REGISTRY.map((entry) => entry.gameId));
    for (const gameId of CO_PLAY_GAME_IDS) {
      expect(registryIds.has(gameId), `${gameId} must be a registry game`).toBe(true);
    }
    const inScopeInRegistry = GAME_REGISTRY.map((entry) => entry.gameId).filter((gameId) =>
      (IN_SCOPE as readonly string[]).includes(gameId),
    );
    expect(sortedOf(inScopeInRegistry)).toEqual(sortedOf(IN_SCOPE));
    expect(GAME_REGISTRY).toHaveLength(25);
  });
});

describe("curated pools — copy screen (P1.T1 / AC-1)", () => {
  it("holds 6–8 short, trimmed, unique lines per game", () => {
    for (const gameId of IN_SCOPE) {
      const pool = CO_PLAY_PROMPT_POOLS[gameId];
      expect(pool.length, `${gameId} pool size`).toBeGreaterThanOrEqual(6);
      expect(pool.length, `${gameId} pool size`).toBeLessThanOrEqual(8);
      expect(new Set(pool).size, `${gameId} pool lines must be unique`).toBe(pool.length);
      for (const line of pool) {
        expect(line.trim().length, `${gameId}: "${line}"`).toBeGreaterThan(0);
        expect(line, `${gameId}: "${line}"`).toBe(line.trim());
        expect(line.length, `${gameId}: "${line}"`).toBeLessThanOrEqual(60);
      }
    }
  });

  it("speaks to the grown-up in the imperative and never corrects the child", () => {
    for (const gameId of IN_SCOPE) {
      for (const line of CO_PLAY_PROMPT_POOLS[gameId]) {
        const opener = line.split(" ")[0];
        expect(ADULT_OPENERS, `${gameId}: "${line}"`).toContain(opener);
        expect(CORRECTIVE_COPY.test(line), `${gameId}: "${line}"`).toBe(false);
      }
    }
  });
});

describe("seeded rotation — FR-1 / AC-1", () => {
  it("never repeats within a full pool cycle, for every game", () => {
    for (const gameId of IN_SCOPE) {
      const pool = CO_PLAY_PROMPT_POOLS[gameId];
      const dealer = createCoPlayPromptDealer(mulberry32(1234));
      const dealt = deal(dealer, gameId, pool.length);

      expect(new Set(dealt).size, gameId).toBe(pool.length);
      expect(sortedOf(dealt), gameId).toEqual(sortedOf(pool));
    }
  });

  it("keeps an independent bag per game when deals interleave", () => {
    const dealer = createCoPlayPromptDealer(mulberry32(2026));
    const dealtByGame = new Map<CoPlayGameId, string[]>(
      IN_SCOPE.map((gameId) => [gameId, [] as string[]]),
    );
    for (let round = 0; round < 8; round += 1) {
      for (const gameId of IN_SCOPE) {
        dealtByGame.get(gameId)?.push(dealer.next(gameId));
      }
    }

    for (const gameId of IN_SCOPE) {
      const pool = CO_PLAY_PROMPT_POOLS[gameId];
      const dealt = dealtByGame.get(gameId) ?? [];
      expect(dealt.length, gameId).toBe(8);
      expect(sortedOf(dealt.slice(0, pool.length)), gameId).toEqual(sortedOf(pool));
    }
  });

  it("reshuffles only once a pool is exhausted, then deals a fresh full cycle", () => {
    for (const gameId of IN_SCOPE) {
      const pool = CO_PLAY_PROMPT_POOLS[gameId];
      const dealer = createCoPlayPromptDealer(mulberry32(7));
      const dealt = deal(dealer, gameId, pool.length * 2);

      expect(sortedOf(dealt.slice(0, pool.length)), gameId).toEqual(sortedOf(pool));
      expect(sortedOf(dealt.slice(pool.length)), gameId).toEqual(sortedOf(pool));
    }
  });

  it("is deterministic for a given seed", () => {
    const sequence = (): string[] => {
      const dealer = createCoPlayPromptDealer(mulberry32(42));
      return [
        dealer.next("how-many"),
        dealer.next("add-it-up"),
        dealer.next("how-many"),
        dealer.next("pattern-builder"),
        dealer.next("how-many"),
      ];
    };

    expect(sequence()).toEqual(sequence());
  });

  it("does not share bag state between dealer instances", () => {
    const first = createCoPlayPromptDealer(mulberry32(99));
    const second = createCoPlayPromptDealer(mulberry32(99));
    const firstDeal = first.next("odd-one-out");

    first.next("odd-one-out");
    first.next("odd-one-out");

    expect(second.next("odd-one-out")).toBe(firstDeal);
  });

  it("draws from the rng only when a bag is (re)shuffled", () => {
    let draws = 0;
    const base = mulberry32(7);
    const counting = (): number => {
      draws += 1;
      return base();
    };
    const dealer = createCoPlayPromptDealer(counting);
    const pool = CO_PLAY_PROMPT_POOLS["how-many"];

    expect(draws).toBe(0);
    dealer.next("how-many");
    const afterFirstShuffle = draws;
    expect(afterFirstShuffle).toBeGreaterThan(0);

    deal(dealer, "how-many", pool.length - 1);
    expect(draws).toBe(afterFirstShuffle);

    dealer.next("how-many");
    expect(draws).toBeGreaterThan(afterFirstShuffle);
  });

  it("never mutates the curated pools while dealing", () => {
    const before = new Map(IN_SCOPE.map((gameId) => [gameId, [...CO_PLAY_PROMPT_POOLS[gameId]]]));
    const dealer = createCoPlayPromptDealer(mulberry32(5));
    for (const gameId of IN_SCOPE) {
      deal(dealer, gameId, CO_PLAY_PROMPT_POOLS[gameId].length * 2);
    }

    for (const gameId of IN_SCOPE) {
      expect([...CO_PLAY_PROMPT_POOLS[gameId]], gameId).toEqual(before.get(gameId));
    }
  });

  it("deals from the pool by default, without an injected rng", () => {
    const dealer = createCoPlayPromptDealer();
    for (const gameId of IN_SCOPE) {
      expect(CO_PLAY_PROMPT_POOLS[gameId]).toContain(dealer.next(gameId));
    }
  });

  it("refuses a game outside the six pools at runtime", () => {
    const dealer = createCoPlayPromptDealer(mulberry32(1));
    // Runtime guard for callers that bypass the CoPlayGameId type (e.g. a
    // plain GameId): the cast is the point of the test, so it is justified.
    const outOfScope = "shape-sorter" as CoPlayGameId;

    expect(() => dealer.next(outOfScope)).toThrow(
      "no co-play prompt pool for game id: shape-sorter",
    );
  });
});
