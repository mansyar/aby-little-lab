import { describe, expect, it, vi } from "vitest";

/**
 * Mock Phaser minimally: PreloadScene only needs `Phaser.Scene` at import
 * time (SHELL_ASSETS is a module-scope constant; real Phaser probes a canvas
 * 2D context on import, which happy-dom does not provide).
 */
vi.mock("phaser", () => {
  const phaserMock = {
    Scene: class Scene {},
    Scale: { FIT: "FIT" },
  };
  return { ...phaserMock, default: phaserMock };
});

import {
  type ArtGroup,
  animals,
  cutouts,
  faces,
  food,
  glyphs,
  items,
  letters,
  music,
  numerals,
  shadows,
  shapes,
  toys,
} from "../../game/art";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import {
  buildShellAssets,
  GAME_SHELL_KEYS,
  SHELL_ASSETS,
  shellSourceMap,
} from "../../scenes/PreloadScene";
import preloadSceneSource from "../../scenes/PreloadScene.ts?raw";

/** Raw SVG sources on disk, discovered independently of the scene module. */
const UI_SVGS = import.meta.glob<string>("../../assets/svg/ui/**/*.svg", {
  eager: true,
  query: "?raw",
  import: "default",
});
const STICKER_SVGS = import.meta.glob<string>("../../assets/svg/stickers/*.svg", {
  eager: true,
  query: "?raw",
  import: "default",
});

/** The twelve art groups — the owner of every key the shell no longer ships. */
const GROUPS: readonly ArtGroup[] = [
  shapes,
  cutouts,
  letters,
  numerals,
  animals,
  food,
  items,
  shadows,
  toys,
  faces,
  music,
  glyphs,
];

const groupKeys = (group: ArtGroup): string[] => group.assets.map((asset) => asset.key);
const allGroupKeys = GROUPS.flatMap(groupKeys);
const groupKeySet = new Set(allGroupKeys);

/**
 * The one deliberate shell/game overlap (FR-4): these six avatars stay eager
 * because `ProfileChip` and the Settings avatar picker render before any game
 * scene loads. Asserted explicitly rather than compared by prefix, exactly as
 * `groupIntegrity.test.ts` does.
 */
const AVATAR_KEYS: readonly string[] = [
  "animal_cat",
  "animal_dog",
  "animal_pig",
  "frog_red",
  "sm_duck",
  "toy_teddy_bear",
];

/** How many SVGs the shell and the twelve groups carry together. */
const CANONICAL_ASSET_COUNT = 218;

const shellKeys = SHELL_ASSETS.map((asset) => asset.key);

describe("PreloadScene SHELL_ASSETS", () => {
  it("carries exactly the 65 documented shell keys, all unique", () => {
    expect(SHELL_ASSETS).toHaveLength(65);
    expect(new Set(shellKeys).size).toBe(shellKeys.length);
  });

  it("holds non-empty SVG markup for every shell key", () => {
    for (const asset of SHELL_ASSETS) {
      expect(asset.svg.trimStart().startsWith("<svg"), asset.key).toBe(true);
    }
  });

  it("leaves every game-only key to its group, with the six avatars the only overlap", () => {
    const overlaps = shellKeys.filter((key) => groupKeySet.has(key));
    expect(overlaps.sort()).toEqual([...AVATAR_KEYS].sort());
  });

  it("leaves the shell and the groups owning 218 keys in total", () => {
    const union = new Set([...shellKeys, ...allGroupKeys]);
    expect(union.size).toBe(CANONICAL_ASSET_COUNT);
  });
});

/** `{ key: "…", svg: X }` — only the non-game rows stay literal after derivation. */
const TABLE_ENTRY = /\{\s*key:\s*"([a-z0-9_]+)",\s*svg:\s*(\w+)\s*\}/g;

/** The 50 game keys in derived order: every tile, then every sticker. */
const GAME_KEYS: readonly string[] = [
  ...GAME_REGISTRY.map((game) => game.tileKey),
  ...GAME_REGISTRY.map((game) => game.stickerKey),
];

/**
 * The fifteen non-game shell keys, in table order: the ten UI keys every
 * pre-game surface needs, then the five Hub group glyphs. No registry entry
 * owns them, so they stay literal and are asserted as such.
 */
const NON_GAME_KEYS: readonly string[] = [
  "mascot_idle",
  "mascot_celebrate",
  "icon_speaker",
  "icon_hand",
  "animal_cat",
  "animal_dog",
  "animal_pig",
  "frog_red",
  "sm_duck",
  "toy_teddy_bear",
  "group_letters",
  "group_numbers",
  "group_thinking",
  "group_play",
  "group_stories",
];

/** Raw SVG sources keyed by file stem. */
function svgSourcesByStem(globbed: Record<string, string>): Map<string, string> {
  const sources = new Map<string, string>();
  for (const [path, svg] of Object.entries(globbed)) {
    sources.set(path.slice(path.lastIndexOf("/") + 1, -".svg".length), svg);
  }
  return sources;
}

describe("PreloadScene game block", () => {
  it("derives every tile then every sticker in registry order", () => {
    expect(shellKeys.slice(0, GAME_KEYS.length)).toEqual(GAME_KEYS);
    expect(GAME_KEYS).toHaveLength(GAME_REGISTRY.length * 2);
  });

  it("puts the fourteen non-game keys after the derived block, unchanged", () => {
    expect(shellKeys.slice(GAME_KEYS.length)).toEqual([...NON_GAME_KEYS]);
  });

  it("takes each game key's SVG from the file named after it", () => {
    const files = new Map([...svgSourcesByStem(UI_SVGS), ...svgSourcesByStem(STICKER_SVGS)]);
    const shellByKey = new Map(SHELL_ASSETS.map((asset) => [asset.key, asset.svg]));

    for (const key of GAME_KEYS) {
      expect(files.get(key), `${key} has no SVG file`).toBe(shellByKey.get(key));
    }
  });
});

describe("PreloadScene source scan", () => {
  it("keeps only the non-game rows literal in the shell table", () => {
    const literalKeys = [...preloadSceneSource.matchAll(TABLE_ENTRY)].map((match) => match[1]);
    expect(literalKeys).toEqual([...NON_GAME_KEYS]);
  });

  it("spells no game key out by hand", () => {
    expect(preloadSceneSource).not.toMatch(/key: "(?:tile|sticker)_/);
    expect(preloadSceneSource).not.toMatch(/from "\.\.\/assets\/svg\/(?:ui\/tiles|stickers)\//);
  });

  it("keeps every game-only key out of the literal rows", () => {
    const literalKeys = [...preloadSceneSource.matchAll(TABLE_ENTRY)].map((match) => match[1]);
    const groupOwned = literalKeys.filter((key) => groupKeySet.has(key));
    expect(groupOwned.sort()).toEqual([...AVATAR_KEYS].sort());
  });
});

describe("shell asset guards", () => {
  it("throws when two files claim one texture key", () => {
    expect(() =>
      shellSourceMap({
        "../assets/svg/ui/tiles/tile_x.svg": "<svg/>",
        "../assets/svg/ui/tile_x.svg": "<svg/>",
      }),
    ).toThrow(/duplicate shell asset: tile_x/);
  });

  it("globbed keys and registry keys are the same set, both ways", () => {
    expect([...GAME_SHELL_KEYS].sort()).toEqual([...GAME_KEYS].sort());
  });
  it("pins the narrow globs so game-only glyphs stay in their chunk", () => {
    expect(preloadSceneSource).not.toMatch(/assets\/svg\/ui\/\*\*/);
    expect(preloadSceneSource).toMatch(/assets\/svg\/ui\/tile_\*\.svg/);
    expect(preloadSceneSource).toMatch(/assets\/svg\/ui\/tiles\/\*\.svg/);
    expect(GAME_SHELL_KEYS).not.toContain("sleep_zzz");
  });
});

describe("buildShellAssets", () => {
  const sources = new Map([
    ["tile_a", "<svg>a</svg>"],
    ["sticker_a", "<svg>s</svg>"],
  ]);

  it("resolves one row per key, in the order given", () => {
    expect(buildShellAssets(["tile_a", "sticker_a"], sources)).toEqual([
      { key: "tile_a", svg: "<svg>a</svg>" },
      { key: "sticker_a", svg: "<svg>s</svg>" },
    ]);
  });

  it("throws when two registry entries claim one key", () => {
    expect(() => buildShellAssets(["tile_a", "tile_a"], sources)).toThrow(
      /duplicate shell asset key: tile_a/,
    );
  });

  it("throws when a key has no SVG file", () => {
    expect(() => buildShellAssets(["tile_missing"], sources)).toThrow(
      /no shell SVG for registry asset key: tile_missing/,
    );
  });
});
