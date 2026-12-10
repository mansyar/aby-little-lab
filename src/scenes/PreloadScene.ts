import Phaser from "phaser";
import animalCatSvg from "../assets/svg/animals/cat.svg?raw";
import animalDogSvg from "../assets/svg/animals/dog.svg?raw";
import animalFrogRedSvg from "../assets/svg/animals/frog_red.svg?raw";
import animalPigSvg from "../assets/svg/animals/pig.svg?raw";
import smDuckSvg from "../assets/svg/items/duck.svg?raw";
import toyTeddyBearSvg from "../assets/svg/toys/teddy_bear.svg?raw";
import groupLettersSvg from "../assets/svg/ui/group_letters.svg?raw";
import groupNumbersSvg from "../assets/svg/ui/group_numbers.svg?raw";
import groupPlaySvg from "../assets/svg/ui/group_play.svg?raw";
import groupStoriesSvg from "../assets/svg/ui/group_stories.svg?raw";
import groupThinkingSvg from "../assets/svg/ui/group_thinking.svg?raw";
import iconHandSvg from "../assets/svg/ui/icon_hand.svg?raw";
import iconSpeakerSvg from "../assets/svg/ui/icon_speaker.svg?raw";
import mascotCelebrateSvg from "../assets/svg/ui/mascot_celebrate.svg?raw";
import mascotIdleSvg from "../assets/svg/ui/mascot_idle.svg?raw";
import { GAME_REGISTRY } from "../game/gameRegistry";
import { transitionToScene } from "../utils/sceneTransitions";
import { toDataUri } from "../utils/svgDataUri";
import { textureSizeFor } from "../utils/textureTiers";
import { textStyle } from "../utils/typography";

/** A boot-shell texture: its key and the raw SVG source it rasterizes from. */
export interface ShellAsset {
  readonly key: string;
  readonly svg: string;
}

/**
 * Maps SVG source paths to their texture keys, rejecting a duplicated key.
 *
 * Exported for its unit test: the shell table calls it at module evaluation, so
 * the duplicate guard can only be exercised through this function.
 */
export function shellSourceMap(globbed: Record<string, string>): Map<string, string> {
  const sources = new Map<string, string>();
  for (const [path, svg] of Object.entries(globbed)) {
    const key = path.slice(path.lastIndexOf("/") + 1).replace(/\.svg$/, "");
    if (!key.startsWith("tile_") && !key.startsWith("sticker_")) continue;
    if (sources.has(key)) {
      throw new Error(`duplicate shell asset: ${key} (${path})`);
    }
    sources.set(key, svg);
  }
  return sources;
}

/**
 * The SVG sources the shell can draw from: tile icons (including the one that
 * sits beside the `ui/tiles/` directory rather than inside it) and stickers.
 * The globs are deliberately narrow - `ui/**` would also inline the glyphs
 * that belong to the lazy `game/art/glyphs.ts` group.
 */
const gameShellSources = shellSourceMap({
  ...import.meta.glob<string>("../assets/svg/ui/tile_*.svg", {
    eager: true,
    query: "?raw",
    import: "default",
  }),
  ...import.meta.glob<string>("../assets/svg/ui/tiles/*.svg", {
    eager: true,
    query: "?raw",
    import: "default",
  }),
  ...import.meta.glob<string>("../assets/svg/stickers/*.svg", {
    eager: true,
    query: "?raw",
    import: "default",
  }),
});

/** The keys the globs resolved. Exported so a test can check both directions. */
export const GAME_SHELL_KEYS: readonly string[] = [...gameShellSources.keys()];

/**
 * Builds the shell rows for a list of registry asset keys, failing loudly when a
 * key has no SVG file or when two keys repeat. Exported for its unit test: the
 * table below calls it at module evaluation, so both guards are only reachable
 * through this function.
 */
export function buildShellAssets(
  keys: readonly string[],
  sources: ReadonlyMap<string, string> = gameShellSources,
): ShellAsset[] {
  const used = new Set<string>();
  return keys.map((key) => {
    if (used.has(key)) {
      throw new Error(`duplicate shell asset key: ${key}`);
    }
    const svg = sources.get(key);
    if (svg === undefined) {
      throw new Error(`no shell SVG for registry asset key: ${key}`);
    }
    used.add(key);
    return { key, svg };
  });
}

/**
 * The boot shell's raw SVG table: key → SVG source string, rasterized by the
 * SVG loader at the per-use tier size for each key (see
 * `src/utils/textureTiers.ts` — sized for the asset's largest display context,
 * not a uniform 512px).
 *
 * The 50 game entries (25 tiles and 25 stickers) are derived: every registry
 * entry names its `tileKey` and `stickerKey`, and the sources come from the
 * eager glob above, so a new game needs one registry row and its two SVG files —
 * no edit here. A missing or
 * duplicated file throws at module evaluation, naming the key.
 *
 * The six avatars (`animal_cat`, `animal_dog`, `animal_pig`, `frog_red`,
 * `sm_duck`, `toy_teddy_bear`) stay eager because `ProfileChip` and the Settings
 * avatar picker render before any game scene loads. They are the only keys the
 * shell and a game group share. `mascot_idle` stays because it is also a word
 * prompt in `wordLogic`.
 *
 * The five `group_*` glyphs are explicit rows because they cannot be derived:
 * they belong to the Hub's chip row, not to a game registry entry, and the shell
 * glob keeps only `tile_`/`sticker_` keys — widening it to `ui/**` would inline
 * the lazy `game/art/glyphs.ts` group too. They rasterize at the icon tier.
 * `icon_hand` (the watch-me demo's ghost hand) is an explicit row for the
 * same reason: the demo component names its texture key but cannot register it.
 */
export const SHELL_ASSETS: readonly ShellAsset[] = [
  ...buildShellAssets([
    ...GAME_REGISTRY.map((game) => game.tileKey),
    ...GAME_REGISTRY.map((game) => game.stickerKey),
  ]),
  { key: "mascot_idle", svg: mascotIdleSvg },
  { key: "mascot_celebrate", svg: mascotCelebrateSvg },
  { key: "icon_speaker", svg: iconSpeakerSvg },
  { key: "icon_hand", svg: iconHandSvg },
  { key: "animal_cat", svg: animalCatSvg },
  { key: "animal_dog", svg: animalDogSvg },
  { key: "animal_pig", svg: animalPigSvg },
  { key: "frog_red", svg: animalFrogRedSvg },
  { key: "sm_duck", svg: smDuckSvg },
  { key: "toy_teddy_bear", svg: toyTeddyBearSvg },
  { key: "group_letters", svg: groupLettersSvg },
  { key: "group_numbers", svg: groupNumbersSvg },
  { key: "group_thinking", svg: groupThinkingSvg },
  { key: "group_play", svg: groupPlaySvg },
  { key: "group_stories", svg: groupStoriesSvg },
];

/**
 * Preload scene — displays a progress bar while the shell assets load.
 *
 * Loads the documented shell set rasterized at its per-use tier size
 * (`textureSizeFor`), registers load event listeners for progress tracking,
 * then transitions to the Hub scene once the shell assets are loaded. Game art
 * is not part of this load: each game scene rasterizes its own declared groups
 * in its own `preload`.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: "Preload" });
  }

  preload(): void {
    const centerX = this.cameras.main.width / 2;
    const centerY = this.cameras.main.height / 2;

    const title = this.add
      .text(
        centerX,
        centerY - 110,
        "Aby's Little Lab",
        textStyle({
          color: "#2B6CB0",
          fontSize: "44px",
          fontStyle: "bold",
        }),
      )
      .setOrigin(0.5);
    const tagline = this.add
      .text(
        centerX,
        centerY - 70,
        "Fun little games for little learners",
        textStyle({
          color: "#2d3748",
          fontSize: "24px",
        }),
      )
      .setOrigin(0.5);

    const progressBar = this.add.rectangle(centerX, centerY, 300, 30, 0xffffff);
    const progressBox = this.add.rectangle(centerX, centerY, 320, 50, 0x222222);
    progressBox.setDepth(-1);

    this.load.on("progress", (value: number) => {
      progressBar.setDisplaySize(300 * value, 30);
    });

    this.load.on("complete", () => {
      title.destroy();
      tagline.destroy();
      progressBar.destroy();
      progressBox.destroy();
    });

    /* v8 ignore next -- dev-only profiling block: statically removed from
       production builds and unreachable when MODE=test. */
    if (import.meta.env.DEV) {
      // Boot-time profiling (dev-only): aggregate SVG load/rasterization cost.
      // The entire block is statically removed from production builds.
      const loadStart = performance.now();
      let fileCount = 0;
      let lastFileAt = loadStart;
      let slowestFileDelta = 0;

      this.load.on("filecomplete", () => {
        const now = performance.now();
        const delta = now - lastFileAt;
        lastFileAt = now;
        fileCount += 1;
        if (delta > slowestFileDelta) slowestFileDelta = delta;
      });

      this.load.on("complete", () => {
        const elapsed = Math.round(performance.now() - loadStart);
        console.info(
          `[preload] ${fileCount} files in ${elapsed}ms (avg ${Math.round(elapsed / Math.max(fileCount, 1))}ms/file, slowest ${Math.round(slowestFileDelta)}ms)`,
        );
      });
    }

    for (const asset of SHELL_ASSETS) {
      const size = textureSizeFor(asset.key);
      this.load.svg(asset.key, toDataUri(asset.svg), {
        width: size,
        height: size,
      });
    }
  }

  create(): void {
    transitionToScene(this, "Hub");
  }
}
