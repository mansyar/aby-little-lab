/**
 * Co-play prompts for grown-up and child: one curated prompt pool per
 * in-scope game, dealt between rounds in seeded no-repeat rotation.
 *
 * API (Phase 2 consumes this): create one dealer per playthrough — one per
 * scene visit — with the scene's seeded `Rng`, then call
 * `dealer.next(gameId)` once per completed round:
 *
 * ```ts
 * const dealer = createCoPlayPromptDealer(rng);
 * const prompt = dealer.next("how-many");
 * ```
 *
 * Each game keeps its own shuffled bag inside the dealer, dealt lazily: the
 * `rng` is drawn from only when a bag is first shuffled or reshuffled after
 * exhaustion, never on an ordinary deal, so prompt rotation does not disturb
 * the playthrough's other seeded draws beyond that shuffle. While a bag
 * holds undealt entries no prompt repeats; once every entry has appeared,
 * the bag reshuffles and a fresh cycle begins. Nothing is persisted — a new
 * dealer (a new visit) starts every bag afresh from its own `rng`.
 *
 * Copy principles: addressed to the grown-up in the second person, specific
 * to the game's moment, gentle and never corrective of the child, and
 * readable cold with no knowledge of the round just played.
 */

import { type Rng, shuffle } from "./random";

/**
 * The six games with co-play prompts (spec FR-5), in spec order. Coverage is
 * exact: the pools below are keyed by this list, so adding an id here
 * without a pool — or a pool without an id — fails `pnpm typecheck`.
 */
export const CO_PLAY_GAME_IDS = [
  "feelings-faces",
  "story-order",
  "how-many",
  "add-it-up",
  "pattern-builder",
  "odd-one-out",
] as const;

/** One of the six in-scope game ids. */
export type CoPlayGameId = (typeof CO_PLAY_GAME_IDS)[number];

/**
 * The curated prompt pool per in-scope game: 7 short adult-facing lines each,
 * written to fit a small strip beside the round report and to make sense
 * without knowing anything about the round just played.
 */
export const CO_PLAY_PROMPT_POOLS: Record<CoPlayGameId, readonly string[]> = {
  "feelings-faces": [
    "Ask why this face looks that way.",
    "Say the feeling aloud, then copy the face together.",
    "Ask what might have happened just before this moment.",
    "Ask what makes you think so, and listen first.",
    "Ask if you have ever felt this way yourself.",
    "Take turns pulling faces, you go first.",
    "Ask how this face might look a moment later.",
  ],
  "story-order": [
    "Ask what happened first, then what came next.",
    "Tell the story together, picture by picture.",
    "Ask what the last picture needed to finish it.",
    "Ask why these pictures belong in this order.",
    "Ask what would happen if two pictures swapped places.",
    "Point along the pictures and say what is happening.",
    "Ask what might happen right after the story ends.",
  ],
  "how-many": [
    "Count them out loud together, pointing as you go.",
    "Ask how many there are, then count together.",
    "Touch each item as you count, so none are missed.",
    "Count again together a different way, just for fun.",
    "Ask if slower counting or faster counting was easier.",
    "Take turns saying the next number as you count.",
    "Ask what you would count if one more appeared.",
  ],
  "add-it-up": [
    "Count each group together before you add them up.",
    "Ask how many there are altogether, then count.",
    "Count the first group, then keep counting the second.",
    "Ask what the two groups make altogether.",
    "Add the groups up out loud, one group at a time.",
    "Ask which group is bigger, then count both together.",
    "Ask what one more would make, just for fun.",
  ],
  "pattern-builder": [
    "Ask what comes next, and why you think so.",
    "Say the pattern out loud together before tapping.",
    "Ask what repeats, and point to each match together.",
    "Clap or tap the pattern rhythm together.",
    "Ask what would break the pattern, just for fun.",
    "Describe the pattern in words together, piece by piece.",
    "Ask what piece would come next in the pattern.",
  ],
  "odd-one-out": [
    "Ask why this one does not belong.",
    "Ask what the others have in common.",
    "Ask how this one is different from the rest.",
    "Ask for a reason, even a silly one to start.",
    "Say what most of them share, then spot the difference.",
    "Ask if another choice could also make sense.",
    "Take turns explaining your pick, you go first.",
  ],
};

/**
 * A per-playthrough prompt dealer. `next` deals the next prompt for a game
 * from that game's shuffled bag; bags are independent per game, so
 * interleaved deals across games never disturb each other's cycles.
 */
export interface CoPlayPromptDealer {
  next(gameId: CoPlayGameId): string;
}

/** One game's undealt tail: a shuffled pool order plus the next index. */
interface PromptBag {
  order: readonly string[];
  index: number;
}

/**
 * Creates a dealer seeded from `rng` (`Math.random` by default, matching the
 * shared `shuffle` seam). No bag is shuffled — and no `rng` draw is taken —
 * until the first `next` for that game.
 *
 * `next(gameId)` throws for a game id with no pool: the `CoPlayGameId` type
 * prevents that at compile time, so the throw only guards callers that
 * bypass the type with a plainer `GameId`.
 */
export function createCoPlayPromptDealer(rng: Rng = Math.random): CoPlayPromptDealer {
  const bags = new Map<CoPlayGameId, PromptBag>();
  return {
    next(gameId: CoPlayGameId): string {
      const pool: readonly string[] | undefined = CO_PLAY_PROMPT_POOLS[gameId];
      if (pool === undefined) {
        throw new Error(`no co-play prompt pool for game id: ${gameId}`);
      }
      let bag = bags.get(gameId);
      if (bag === undefined || bag.index >= bag.order.length) {
        bag = { order: shuffle(pool, rng), index: 0 };
        bags.set(gameId, bag);
      }
      const prompt = bag.order[bag.index];
      bag.index += 1;
      return prompt;
    },
  };
}
