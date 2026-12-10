/**
 * Pure logic for Fix-It Machine (Game 24).
 *
 * The game's promise is that the machine does exactly what the tape says: one
 * card is wrong, the child finds it, and the tape is repaired without losing
 * anything. So the workshop's rules live here, Phaser-free and deterministic,
 * and the scene only draws what these functions return.
 *
 * Three questions are answered here: the positional grammar a playthrough
 * follows ({@link ROUND_SPECS}), which tape and repair tray a round deals
 * ({@link buildRound}), and what a tap means ({@link isWrongCard},
 * {@link applyRepair}, {@link isSolved}, {@link hintLevelFor}).
 *
 * Every random decision flows through the injected `Rng`, so a seeded
 * generator replays a playthrough exactly.
 */

import { type Rng, shuffle } from "./random";

/** One of the six tools a card can show. */
export type ActionIcon = "spray" | "pour" | "paint" | "polish" | "lift" | "stack";

/**
 * A tool's family. Each family holds exactly two tools that a child could
 * plausibly reach for on the same job, which is what makes the hardest
 * distractor confusing without making it unfair.
 */
export type ActionFamily = "liquid" | "coat" | "move";

/** Every tool, in palette order: one row per family. */
export const ACTION_ICONS: readonly ActionIcon[] = [
  "spray",
  "pour",
  "paint",
  "polish",
  "lift",
  "stack",
];

/** Which family each tool belongs to. */
export const ACTION_FAMILY: Readonly<Record<ActionIcon, ActionFamily>> = {
  spray: "liquid",
  pour: "liquid",
  paint: "coat",
  polish: "coat",
  lift: "move",
  stack: "move",
};

/** The two tools of each family, in the order the palette draws them. */
export const ACTIONS_BY_FAMILY: Readonly<Record<ActionFamily, readonly [ActionIcon, ActionIcon]>> =
  {
    liquid: ["spray", "pour"],
    coat: ["paint", "polish"],
    move: ["lift", "stack"],
  };

/** How hard the round's wrong tool is to tell from the right one. */
export type SimilarityBand = "different" | "related" | "same-family";

/** The six toys the workshop repairs, one per round. */
export type ToyId = "teddy" | "car" | "duck" | "drum" | "robot" | "blocks";

/**
 * Every toy the workshop repairs. A playthrough deals them seeded, each toy
 * exactly once; a standalone round serves them in this order.
 */
export const TOYS: readonly ToyId[] = ["teddy", "car", "duck", "drum", "robot", "blocks"];

/** Cards on the tape in the hardest round; the tape never grows past this. */
export const MAX_CARDS = 5;

/** How many rounds a playthrough serves. */
export const ROUND_COUNT = 6;

/**
 * One rung of the positional grammar: how long the tape is, and how closely
 * the wrong tool may resemble the right one. The job itself (toy, program,
 * bug card) is generated per round by {@link buildRound}.
 */
export interface RoundSpec {
  /** Cards on the correct tape. Every tool in it is distinct. */
  readonly programLength: number;
  /** How closely the wrong tool resembles the tool it replaced. */
  readonly band: SimilarityBand;
}

/**
 * The six-round grammar: cards 3, 3, 4, 4, 5, 5 and bands different,
 * different, related, related, same-family, same-family. Jobs are sampled
 * constructively to fit the rung (see `sampleJob`), so any generator — even a
 * degenerate one — yields a legal round without retries.
 */
export const ROUND_SPECS: readonly RoundSpec[] = [
  { programLength: 3, band: "different" },
  { programLength: 3, band: "different" },
  { programLength: 4, band: "related" },
  { programLength: 4, band: "related" },
  { programLength: 5, band: "same-family" },
  { programLength: 5, band: "same-family" },
];

/** One dealt round: the generated job plus the tape and tray the child sees. */
export interface FixItRound {
  /** Zero-based round index, matching `ROUND_SPECS`. */
  readonly round: number;
  /** The toy the wish bubble shows. */
  readonly toy: ToyId;
  /** The correct program, in order. */
  readonly program: readonly ActionIcon[];
  /** What is on the tape: `program`, with `wrongAction` at `bugIndex`. */
  readonly tape: readonly ActionIcon[];
  /** Which card is wrong. */
  readonly bugIndex: number;
  /** The tool sitting on the wrong card. */
  readonly wrongAction: ActionIcon;
  /** How closely the wrong tool resembles the right one. */
  readonly band: SimilarityBand;
  /** Three tap targets, exactly one of which is the right tool, seeded order. */
  readonly candidates: readonly ActionIcon[];
}

/** The tool of the same family as `action`. */
export function familyPartner(action: ActionIcon): ActionIcon {
  const [first, second] = ACTIONS_BY_FAMILY[ACTION_FAMILY[action]];
  return action === first ? second : first;
}

/** True when both tools share a family. */
export function sameFamily(a: ActionIcon, b: ActionIcon): boolean {
  return ACTION_FAMILY[a] === ACTION_FAMILY[b];
}

/** The tool the round's wrong card should have shown. */
export function correctAction(round: FixItRound): ActionIcon {
  return round.program[round.bugIndex];
}

/** Draws one element from a non-empty list. */
function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)];
}

/** Draws `count` distinct elements, seeded. */
function pickMany<T>(items: readonly T[], count: number, rng: Rng): T[] {
  return shuffle(items, rng).slice(0, count) as T[];
}

interface SampledJob {
  readonly program: readonly ActionIcon[];
  readonly bugIndex: number;
  readonly wrongAction: ActionIcon;
}

/**
 * Samples one grammar-legal job for a rung: a distinct-tool program, a bug
 * position past the first card, and a wrong tool in the rung's band (see the
 * `classifyPair` rules the tests encode) sitting outside the program.
 * Sampling is constructive — the program is built around the intended wrong
 * tool — so every `rng` yields a legal job in one pass, with no retries.
 *
 * - different (3 cards): the wrong tool's family is absent from the tape, so
 *   the program is drawn from the other four tools.
 * - related (4 cards): the wrong tool's family-mate is on the tape, but the
 *   right tool belongs to a different family, so the pair is at most
 *   related. The program holds the mate, the right tool, and both tools of
 *   the remaining family.
 * - same-family (5 cards): the wrong tool is the right tool's family-mate,
 *   so the five-card program is every tool except the wrong one.
 */
function sampleJob(spec: RoundSpec, rng: Rng): SampledJob {
  if (spec.band === "same-family") {
    const right = pick(ACTION_ICONS, rng);
    const wrongAction = familyPartner(right);
    const program = ACTION_ICONS.filter((action) => action !== wrongAction);
    const bugIndex = 1 + Math.floor(rng() * (program.length - 1));
    const at = program.indexOf(right);
    [program[at], program[bugIndex]] = [program[bugIndex], program[at]];
    return { program, bugIndex, wrongAction };
  }

  if (spec.band === "related") {
    const wrongAction = pick(ACTION_ICONS, rng);
    const mate = familyPartner(wrongAction);
    const right = pick(
      ACTION_ICONS.filter((action) => ACTION_FAMILY[action] !== ACTION_FAMILY[wrongAction]),
      rng,
    );
    const filler = pick(
      ACTION_ICONS.filter(
        (action) =>
          action !== wrongAction &&
          action !== mate &&
          action !== right &&
          ACTION_FAMILY[action] !== ACTION_FAMILY[right],
      ),
      rng,
    );
    const program = shuffle([mate, right, filler, familyPartner(filler)], rng);
    let bugIndex = 1 + Math.floor(rng() * (spec.programLength - 1));
    const at = program.indexOf(right);
    bugIndex = bugIndex === at ? 1 : bugIndex;
    [program[at], program[bugIndex]] = [program[bugIndex], program[at]];
    return { program, bugIndex, wrongAction };
  }

  const wrongAction = pick(ACTION_ICONS, rng);
  const pool = ACTION_ICONS.filter(
    (action) => ACTION_FAMILY[action] !== ACTION_FAMILY[wrongAction],
  );
  const program = pickMany(pool, spec.programLength, rng);
  const bugIndex = 1 + Math.floor(rng() * (spec.programLength - 1));
  return { program, bugIndex, wrongAction };
}

/**
 * Deals one round: a generated tape plus a seeded repair tray.
 *
 * The tray offers the right tool plus two others; the tool already proved
 * wrong is never offered back, so every pick is a real choice.
 *
 * `round` is a zero-based index into {@link ROUND_SPECS}. The job is sampled
 * from the rung grammar, so a standalone round serves its rung's toy in
 * {@link TOYS} order; {@link buildPlaythrough} deals the toys seeded. The
 * same seed deals the same tape and tray.
 */
export function buildRound(
  round: number,
  rng: Rng = Math.random,
  toy: ToyId = TOYS[round],
): FixItRound {
  const spec = ROUND_SPECS[round];
  if (spec === undefined) {
    throw new Error(`no round spec for index: ${round}`);
  }
  const job = sampleJob(spec, rng);
  const right = job.program[job.bugIndex];
  const tape = job.program.map((action, index) =>
    index === job.bugIndex ? job.wrongAction : action,
  );
  const pools = ACTION_ICONS.filter((action) => action !== right && action !== job.wrongAction);
  const [first, second] = shuffle(pools, rng);
  const candidates = shuffle([right, first, second], rng);
  return {
    round,
    toy,
    program: job.program,
    tape,
    bugIndex: job.bugIndex,
    wrongAction: job.wrongAction,
    band: spec.band,
    candidates,
  };
}

/**
 * Deals a whole playthrough, one round at a time, from one generator. Toys
 * are dealt seeded, each exactly once, so the same seed replays the same
 * playthrough.
 */
export function buildPlaythrough(rng: Rng = Math.random): readonly FixItRound[] {
  const toys = shuffle(TOYS, rng);
  return ROUND_SPECS.map((_, index) => buildRound(index, rng, toys[index]));
}

/** True when `index` names the round's wrong card. */
export function isWrongCard(round: FixItRound, index: number): boolean {
  return index === round.bugIndex;
}

/** The tape after the lifted card is replaced with `action`. */
export function applyRepair(round: FixItRound, action: ActionIcon): readonly ActionIcon[] {
  return round.tape.map((card, index) => (index === round.bugIndex ? action : card));
}

/** True when the tape is the round's correct program. */
export function isSolved(round: FixItRound, tape: readonly ActionIcon[]): boolean {
  return (
    tape.length === round.program.length &&
    tape.every((card, index) => card === round.program[index])
  );
}

/**
 * The hint level a run of wrong diagnosis taps has earned:
 * 0 below two taps, 1 at two, 2 at four, 3 at six and beyond.
 */
export function hintLevelFor(wrongTaps: number): 0 | 1 | 2 | 3 {
  if (wrongTaps >= 6) return 3;
  if (wrongTaps >= 4) return 2;
  if (wrongTaps >= 2) return 1;
  return 0;
}
