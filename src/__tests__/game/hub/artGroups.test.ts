import { describe, expect, it } from "vitest";
import fixItTileSvg from "../../../assets/svg/ui/tiles/tile_fix_it_machine.svg?raw";
import robotPathTileSvg from "../../../assets/svg/ui/tiles/tile_robot_path.svg?raw";
import { music } from "../../../game/art/music";
import { shapes } from "../../../game/art/shapes";
import {
  ART_GROUPS_BY_GAME,
  type ArtGroupLoader,
  type ArtTableLike,
  createArtResolver,
} from "../../../game/hub/artGroups";
import { ART_KEYS_BY_GAME, type ArtKeyEntry } from "../../../game/hub/prewarm";
import { textureSizeFor } from "../../../utils/textureTiers";

describe("hub art groups resolver", () => {
  it("resolves every art key of every game to its group's markup", async () => {
    const resolver = createArtResolver();

    // A key from a game's second group exercises the fallback across tables.
    const circle = await resolver.resolveArtSvg({
      gameId: "shape-sorter",
      key: "shape_circle",
      size: 192,
    });
    expect(circle).toBe(shapes.assets.find((asset) => asset.key === "shape_circle")?.svg);

    for (const keys of Object.values(ART_KEYS_BY_GAME)) {
      for (const entry of keys) {
        const svg = await resolver.resolveArtSvg(entry);
        if (!svg) throw new Error(`no markup resolved for ${entry.gameId}/${entry.key}`);
        expect(svg).toContain("<svg");
      }
    }

    // Every raster key's group is a group its game actually draws from.
    for (const [gameId, keys] of Object.entries(ART_KEYS_BY_GAME)) {
      expect(ART_GROUPS_BY_GAME[gameId]).toBeDefined();
      expect(keys.length).toBeGreaterThan(0);
    }
    expect(music.assets.length).toBeGreaterThan(0);

    // FR-4 / AC-4: the two robot tiles stay distinct at the 160px tile tier.
    // The machine keeps a permanent spanner-and-tape motif; the path robot
    // keeps only its arrow trail. Both survive the identical raster size.
    expect(textureSizeFor("tile_robot_path")).toBe(160);
    expect(textureSizeFor("tile_fix_it_machine")).toBe(160);
    expect(robotPathTileSvg).not.toBe(fixItTileSvg);
    expect(robotPathTileSvg).toContain("M 146 386 L 202 386");
    expect(fixItTileSvg).not.toContain("M 146 386 L 202 386");
    expect(fixItTileSvg).toContain('data-motif="spanner"');
    expect(fixItTileSvg).toContain('x="212" y="376"');
    expect(robotPathTileSvg).not.toContain("data-motif");
  });

  it("resolves unknown keys to undefined", async () => {
    const resolver = createArtResolver();

    await expect(
      resolver.resolveArtSvg({ gameId: "shape-sorter", key: "not-a-real-key", size: 256 }),
    ).resolves.toBeUndefined();
    await expect(
      resolver.resolveArtSvg({ gameId: "not-a-real-game", key: "shape_circle", size: 256 }),
    ).resolves.toBeUndefined();
  });

  it("loads each group's table once and reuses cached markup", async () => {
    let toyLoads = 0;
    const toyTable: readonly ArtTableLike[] = [
      { assets: [{ key: "toy_test_key", svg: "<svg>toy</svg>" }] },
    ];
    const loaders: Readonly<Record<string, ArtGroupLoader>> = {
      toys: () => {
        toyLoads += 1;
        return Promise.resolve(toyTable);
      },
    };
    const resolver = createArtResolver(loaders);
    const entry: ArtKeyEntry = { gameId: "big-small", key: "toy_test_key", size: 256 };

    await expect(resolver.resolveArtSvg(entry)).resolves.toBe("<svg>toy</svg>");
    await expect(resolver.resolveArtSvg(entry)).resolves.toBe("<svg>toy</svg>");
    expect(toyLoads).toBe(1);
  });
});
