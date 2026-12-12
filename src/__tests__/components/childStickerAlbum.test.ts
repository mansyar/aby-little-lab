import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "../helpers/matchMediaStub";
import { type MockFn, type MockObject, MockScene, mockRegistry } from "../helpers/phaserMock";
import { getMockFn } from "../helpers/sceneFlowHarness";

const mockAudio = vi.hoisted(() => ({ playPop: vi.fn() }));

vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

// The component delegates its pop sound to `AudioManager.playPop`, which is
// a no-op while the sound setting is off — mocking the singleton here lets
// the tests assert the delegation (and only it; the setting guard itself is
// covered by the AudioManager tests).
vi.mock("../../audio/AudioManager", () => ({
  AudioManager: { getInstance: () => mockAudio },
}));

import {
  CHILD_ALBUM_BACKDROP_COLOR,
  CHILD_ALBUM_COLUMN_PITCH,
  CHILD_ALBUM_COLUMNS,
  CHILD_ALBUM_POP_DURATION,
  CHILD_ALBUM_POP_SCALE,
  CHILD_ALBUM_ROW_PITCH,
  CHILD_ALBUM_SILHOUETTE_ALPHA,
  CHILD_ALBUM_SILHOUETTE_TINT,
  CHILD_ALBUM_STAR_OFFSET_Y,
  CHILD_ALBUM_WIGGLE_ANGLE,
  CHILD_ALBUM_WIGGLE_DURATION,
  CHILD_ALBUM_WIGGLE_REDUCED_ANGLE,
  CHILD_ALBUM_WIGGLE_REDUCED_DURATION,
  CHILD_ALBUM_WIGGLE_REPEATS,
  ChildStickerAlbum,
} from "../../components/ChildStickerAlbum";
import { type ChildStickerAlbumSlot, deriveAlbumSlots } from "../../game/childStickerAlbum";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import { createHubAlbum } from "../../game/hub/hubAlbum";
import { createDefaultProfile } from "../../game/profileLogic";
import { displayScale } from "../../utils/textureTiers";

const NOW = "2026-12-10T12:00:00.000Z";

interface TweenConfig {
  targets?: unknown;
  scaleX?: number;
  scaleY?: number;
  angle?: number;
  duration?: number;
  yoyo?: boolean;
  repeat?: number;
  ease?: string;
  onComplete?: () => void;
}

/** Slots: game 0 earned at tier 2, game 1 earned at tier 1, the rest silhouettes. */
function makeSlots(): ChildStickerAlbumSlot[] {
  const profile = createDefaultProfile("p1", "cat", NOW);
  const [first, second] = GAME_REGISTRY;
  profile.stickers[first.gameId] = { earned: true, earnedAt: NOW };
  profile.progress[first.gameId] = { ...profile.progress[first.gameId], wins: 5 };
  profile.stickers[second.gameId] = { earned: true, earnedAt: NOW };
  profile.progress[second.gameId] = { ...profile.progress[second.gameId], wins: 1 };
  return deriveAlbumSlots(profile);
}

function makeAlbum(): {
  album: ChildStickerAlbum;
  scene: MockScene;
  slots: ChildStickerAlbumSlot[];
  onEarnedTap: MockFn;
  onSilhouetteTap: MockFn;
} {
  const scene = new MockScene();
  const onEarnedTap = vi.fn();
  const onSilhouetteTap = vi.fn();
  const album = new ChildStickerAlbum({
    scene: scene as unknown as ConstructorParameters<typeof ChildStickerAlbum>[0]["scene"],
    onEarnedTap: onEarnedTap as never,
    onSilhouetteTap: onSilhouetteTap as never,
  });
  return { album, scene, slots: makeSlots(), onEarnedTap, onSilhouetteTap };
}

/** Every sticker image ever created, in creation (slot) order. */
function stickerImages(): MockObject[] {
  return mockRegistry.filter((obj) => obj.kind === "image");
}

/** Every star-row text ever created, in creation order. */
function starTexts(): MockObject[] {
  return mockRegistry.filter((obj) => obj.kind === "text");
}

/** Fires a full press on an object: `pointerdown`, then `pointerup`. */
function tap(obj: MockObject): void {
  for (const { name, cb } of obj.allHandlers) {
    if (name === "pointerdown") cb();
  }
  for (const { name, cb } of obj.allHandlers) {
    if (name === "pointerup") cb();
  }
}

/** Fires only the release, as Phaser does for a press that began elsewhere. */
function loneRelease(obj: MockObject): void {
  for (const { name, cb } of obj.allHandlers) {
    if (name === "pointerup") cb();
  }
}

function tweenConfigs(scene: MockScene): TweenConfig[] {
  return getMockFn(scene.tweens.add).mock.calls.map((call) => call[0] as TweenConfig);
}

function completeTween(scene: MockScene, index = 0): void {
  tweenConfigs(scene)[index]?.onComplete?.();
}

describe("ChildStickerAlbum rendering", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    mockRegistry.length = 0;
    mockAudio.playPop.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("renders the full 5x5 grid centred on the camera, one sticker texture per slot in order", () => {
    const { album, slots } = makeAlbum();
    album.show(slots);

    expect(album.isOpen()).toBe(true);
    const images = stickerImages();
    expect(images).toHaveLength(25);
    images.forEach((image, index) => {
      const column = index % CHILD_ALBUM_COLUMNS;
      const row = Math.floor(index / CHILD_ALBUM_COLUMNS);
      expect(image.args?.[0]).toBe(512 + (column - 2) * CHILD_ALBUM_COLUMN_PITCH);
      expect(image.args?.[1]).toBe(384 + (row - 2) * CHILD_ALBUM_ROW_PITCH);
      expect(image.args?.[2]).toBe(slots[index].stickerKey);
      expect(image.setInteractive).toHaveBeenCalled();
    });
  });

  it("covers the screen with an interactive backdrop behind the stickers", () => {
    const { album, slots } = makeAlbum();
    album.show(slots);

    const backdrop = mockRegistry.find((obj) => obj.kind === "rectangle");
    expect(backdrop?.args).toEqual([512, 384, 1024, 768]);
    expect(backdrop?.setFillStyle).toHaveBeenCalledWith(CHILD_ALBUM_BACKDROP_COLOR, 1);
    expect(backdrop?.setInteractive).toHaveBeenCalled();
  });

  it("shows earned stickers in colour and unearned ones as tinted silhouettes of the same texture", () => {
    const { album, slots } = makeAlbum();
    album.show(slots);

    const images = stickerImages();
    for (const index of [0, 1]) {
      expect(images[index].setTint).not.toHaveBeenCalled();
      expect(images[index].setAlpha).not.toHaveBeenCalled();
    }
    for (const index of [2, 12, 24]) {
      expect(images[index].setTint).toHaveBeenCalledWith(CHILD_ALBUM_SILHOUETTE_TINT);
      expect(images[index].setAlpha).toHaveBeenCalledWith(CHILD_ALBUM_SILHOUETTE_ALPHA);
      // Same texture as its earned counterpart's slot would use.
      expect(images[index].args?.[2]).toBe(slots[index].stickerKey);
    }
  });

  it("draws a star row under earned stickers only, matching their tier star count", () => {
    const { album, slots } = makeAlbum();
    album.show(slots);

    const images = stickerImages();
    const texts = starTexts();
    // Only the two earned slots carry stars: tier 2 then tier 1.
    expect(texts.map((text) => text.args?.[2])).toEqual(["★★", "★"]);
    texts.forEach((text, index) => {
      expect(text.args?.[0]).toBe(images[index].args?.[0]);
      expect(text.args?.[1]).toBe((images[index].args?.[1] as number) + CHILD_ALBUM_STAR_OFFSET_Y);
    });
    expect(slots[0].starCount).toBe(2);
    expect(slots[1].starCount).toBe(1);
  });

  it("replaces the previous grid when shown again without an explicit hide", () => {
    const { album, slots } = makeAlbum();
    album.show(slots);
    const firstGrid = stickerImages();
    album.show(slots);

    for (const image of firstGrid) expect(image.destroy).toHaveBeenCalled();
    expect(stickerImages()).toHaveLength(50);
    expect(album.isOpen()).toBe(true);
  });
});

describe("ChildStickerAlbum interaction", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    mockRegistry.length = 0;
    mockAudio.playPop.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("plays the pop sound and reports an earned tap only after the pop completes", () => {
    const { album, scene, slots, onEarnedTap } = makeAlbum();
    album.show(slots);
    const earned = stickerImages()[0];

    tap(earned);

    expect(mockAudio.playPop).toHaveBeenCalledTimes(1);
    expect(onEarnedTap).not.toHaveBeenCalled();
    const configs = tweenConfigs(scene);
    expect(configs).toHaveLength(1);
    const expectedScale = displayScale(slots[0].stickerKey, 84) * CHILD_ALBUM_POP_SCALE;
    expect(configs[0].targets).toBe(earned);
    expect(configs[0].scaleX).toBe(expectedScale);
    expect(configs[0].scaleY).toBe(expectedScale);
    expect(configs[0].duration).toBe(CHILD_ALBUM_POP_DURATION);
    expect(configs[0].yoyo).toBe(true);

    completeTween(scene, 0);
    expect(onEarnedTap).toHaveBeenCalledTimes(1);
    expect(onEarnedTap).toHaveBeenCalledWith(slots[0].gameId);
  });

  it("ignores a second earned tap while the pop is still playing, then accepts the next one", () => {
    const { album, scene, slots, onEarnedTap } = makeAlbum();
    album.show(slots);
    const earned = stickerImages()[0];

    tap(earned);
    tap(earned);
    expect(mockAudio.playPop).toHaveBeenCalledTimes(1);
    expect(tweenConfigs(scene)).toHaveLength(1);

    completeTween(scene, 0);
    expect(onEarnedTap).toHaveBeenCalledTimes(1);

    tap(earned);
    expect(mockAudio.playPop).toHaveBeenCalledTimes(2);
    expect(tweenConfigs(scene)).toHaveLength(2);
  });

  it("ignores a lone release that did not begin as a press on the sticker", () => {
    const { album, scene, slots, onEarnedTap, onSilhouetteTap } = makeAlbum();
    album.show(slots);

    loneRelease(stickerImages()[0]);
    loneRelease(stickerImages()[2]);

    expect(mockAudio.playPop).not.toHaveBeenCalled();
    expect(tweenConfigs(scene)).toHaveLength(0);
    expect(onEarnedTap).not.toHaveBeenCalled();
    expect(onSilhouetteTap).not.toHaveBeenCalled();
  });

  it("wiggles a silhouette in place and reports it, without sound or launch", () => {
    const { album, scene, slots, onEarnedTap, onSilhouetteTap } = makeAlbum();
    album.show(slots);
    const silhouette = stickerImages()[2];

    tap(silhouette);

    expect(mockAudio.playPop).not.toHaveBeenCalled();
    expect(onEarnedTap).not.toHaveBeenCalled();
    expect(onSilhouetteTap).toHaveBeenCalledTimes(1);
    expect(onSilhouetteTap).toHaveBeenCalledWith(slots[2].gameId);
    const configs = tweenConfigs(scene);
    expect(configs).toHaveLength(1);
    expect(configs[0].targets).toBe(silhouette);
    expect(configs[0].angle).toBe(CHILD_ALBUM_WIGGLE_ANGLE);
    expect(configs[0].duration).toBe(CHILD_ALBUM_WIGGLE_DURATION);
    expect(configs[0].yoyo).toBe(true);
    expect(configs[0].repeat).toBe(CHILD_ALBUM_WIGGLE_REPEATS);
    expect(configs[0].ease).toBe("Sine.inOut");
  });

  it("reports an earned tap immediately under reduced motion, with the sound but no pop tween", () => {
    stubMatchMedia(true);
    const { album, scene, slots, onEarnedTap } = makeAlbum();
    album.show(slots);

    tap(stickerImages()[0]);

    expect(mockAudio.playPop).toHaveBeenCalledTimes(1);
    expect(tweenConfigs(scene)).toHaveLength(0);
    expect(onEarnedTap).toHaveBeenCalledTimes(1);
    expect(onEarnedTap).toHaveBeenCalledWith(slots[0].gameId);
  });

  it("uses the reduced wiggle under reduced motion", () => {
    stubMatchMedia(true);
    const { album, scene, slots } = makeAlbum();
    album.show(slots);

    tap(stickerImages()[2]);

    const configs = tweenConfigs(scene);
    expect(configs).toHaveLength(1);
    expect(configs[0].angle).toBe(CHILD_ALBUM_WIGGLE_REDUCED_ANGLE);
    expect(configs[0].duration).toBe(CHILD_ALBUM_WIGGLE_REDUCED_DURATION);
  });
});

describe("ChildStickerAlbum teardown", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    mockRegistry.length = 0;
    mockAudio.playPop.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("destroy removes listeners, destroys objects, stops pending feedback and leaves handlers inert", () => {
    const { album, scene, slots, onEarnedTap } = makeAlbum();
    album.show(slots);
    const earned = stickerImages()[0];
    const backdrop = mockRegistry.find((obj) => obj.kind === "rectangle");

    // Start a pop whose completion would report the tap, then tear down.
    tap(earned);
    expect(mockAudio.playPop).toHaveBeenCalledTimes(1);
    album.destroy();

    expect(album.isOpen()).toBe(false);
    expect(earned.off).toHaveBeenCalledWith("pointerdown", expect.any(Function));
    expect(earned.off).toHaveBeenCalledWith("pointerup", expect.any(Function));
    expect(earned.destroy).toHaveBeenCalled();
    expect(backdrop?.destroy).toHaveBeenCalled();
    for (const text of starTexts()) expect(text.destroy).toHaveBeenCalled();
    const tweenHandle = getMockFn(scene.tweens.add).mock.results[0]?.value as
      | { stop: MockFn }
      | undefined;
    expect(tweenHandle?.stop).toHaveBeenCalled();

    // The pending pop completing after teardown must not report the tap.
    completeTween(scene, 0);
    expect(onEarnedTap).not.toHaveBeenCalled();

    // Handlers captured before teardown are inert: no sound, tween or report.
    tap(earned);
    expect(mockAudio.playPop).toHaveBeenCalledTimes(1);
    expect(tweenConfigs(scene)).toHaveLength(1);
    expect(onEarnedTap).not.toHaveBeenCalled();

    // A destroyed album stays destroyed: showing again creates nothing.
    album.show(slots);
    expect(stickerImages()).toHaveLength(slots.length);
  });

  it("hide tears the grid down but a later show renders and responds again", () => {
    const { album, scene, slots, onSilhouetteTap } = makeAlbum();
    album.show(slots);
    const firstGrid = stickerImages();

    album.hide();

    expect(album.isOpen()).toBe(false);
    for (const image of firstGrid) expect(image.destroy).toHaveBeenCalled();
    tap(firstGrid[2]);
    expect(onSilhouetteTap).not.toHaveBeenCalled();

    album.show(slots);
    expect(album.isOpen()).toBe(true);
    expect(stickerImages()).toHaveLength(slots.length * 2);
    tap(stickerImages()[slots.length + 2]);
    expect(onSilhouetteTap).toHaveBeenCalledTimes(1);
    expect(tweenConfigs(scene)).toHaveLength(1);
  });
});

describe("Hub album back label", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    mockRegistry.length = 0;
    mockAudio.playPop.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("gives the Back label the dark ink colour used on light backdrops", () => {
    const scene = new MockScene();
    const profile = createDefaultProfile("p1", "cat", NOW);
    const controller = createHubAlbum({
      scene: scene as unknown as ConstructorParameters<typeof createHubAlbum>[0]["scene"],
      getActiveProfile: () => profile,
      onOpen: vi.fn(),
      activateGame: vi.fn(),
    });
    controller.createTile();
    const tile = mockRegistry.find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 68 && obj.args?.[1] === 68,
    );
    if (!tile) throw new Error("album tile was not created");

    tap(tile);

    const back = mockRegistry.find((obj) => obj.kind === "text" && obj.args?.[2] === "← Back");
    if (!back) throw new Error("album Back label was not created");
    const style = back.args?.[3] as { color?: string } | undefined;
    expect(style?.color).toBe("#2d3748");
    const hit = back.setInteractive.mock.calls[0]?.[0] as
      | { hitArea: { width: number; height: number } }
      | undefined;
    expect(hit?.hitArea.width).toBe(96);
    expect(hit?.hitArea.height).toBe(96);
  });
});
