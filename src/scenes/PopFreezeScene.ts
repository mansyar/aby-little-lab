import type Phaser from "phaser";
import { WatchMeDemo, type WatchMeDemoPoint } from "../components/WatchMeDemo";
import { animals } from "../game/art/animals";
import { glyphs } from "../game/art/glyphs";
import {
  type BubbleConfig,
  createRoundState,
  generateInitialBubbles,
  generateSpawnConfig,
  type RoundState,
  registerPop,
  registerWake,
  type SleepingBounds,
  selectBubbleType,
  sleepingBoundsFor,
} from "../game/popFreezeLogic";
import type { Rng } from "../game/random";
import { createCompletionSplash } from "../utils/completionEffect";
import { isReducedMotion, motionDuration, motionScale } from "../utils/motion";
import { sceneEntrance } from "../utils/sceneTransitions";
import { getAdaptiveBandShift } from "../utils/storage";
import { textureSizeFor } from "../utils/textureTiers";
import { GameSceneBase } from "./GameSceneBase";

/** Inset (px) of the watch-again glyph centre from the top-right corner. */
const WATCH_AGAIN_GLYPH_INSET = 64;

/** Display size for each bubble (exceeds 96px ideal touch target). */
const BUBBLE_DISPLAY_SIZE = 96;

/** Base scale factor: display size divided by SVG raster size (512px). */
const BUBBLE_BASE_SCALE = BUBBLE_DISPLAY_SIZE / textureSizeFor("bubble");

/** Duration of the pop shrink animation (ms). */
const POP_DURATION = 200;

/** Duration of the pop shrink under reduced motion (ms). */
const POP_REDUCED_DURATION = 120;

/** Duration of the wake wobble animation (ms). */
const WOBBLE_DURATION = 300;

/** Duration of the wake wobble under reduced motion (ms). */
const WOBBLE_REDUCED_DURATION = 180;

/** Number of droplet circles emitted when a bubble pops. */
const DROPLET_COUNT = 3;

/** Color of the pop droplets. */
const DROPLET_COLOR = 0x4fd1c5;

/** Alpha of the pop droplets. */
const DROPLET_ALPHA = 0.9;

/** Radius of each pop droplet circle. */
const DROPLET_RADIUS = 12;

/** Distance from the pop point to each droplet center. */
const DROPLET_OFFSET = 44;

/** Duration of the droplet fade-out (ms). */
const DROPLET_DURATION = 300;

/** Reduced-motion droplet fade-out duration (ms). */
const DROPLET_REDUCED_DURATION = 180;

/** Scale the droplet burst grows to while fading. */
const DROPLET_GROW_SCALE = 1.2;

/** Reduced-motion droplet burst growth. */
const DROPLET_GROW_REDUCED_SCALE = 1.05;

/** Duration of one breathing phase (half of the ~1.5s loop). */
const BREATHE_DURATION = 750;

/** Breathing scale multiplier (1.0 → 1.03 per phase). */
const BREATHE_SCALE = 1.03;

/** Display size for the sleep glyph on sleeping bubbles. */
const ZZZ_DISPLAY_SIZE = 40;

/** Tracks a bubble's runtime state: physics body, spawn config, and sleeping-animal overlays. */
interface BubbleData {
  obj: Phaser.Physics.Arcade.Image;
  config: BubbleConfig;
  animalImage?: Phaser.GameObjects.Image;
  zzzImage?: Phaser.GameObjects.Image;
}

/**
 * Pop & Freeze scene — pop bubbles while avoiding waking sleeping animals.
 *
 * Bubbles float via Arcade Physics with world-bounds bouncing. Tapping a
 * poppable bubble pops it (SFX + bounded splash/ray feedback + respawn). Tapping a sleeping
 * bubble triggers a gentle wobble with no penalty. After 6 pops the round
 * is complete.
 */
export class PopFreezeScene extends GameSceneBase {
  private roundState: RoundState = createRoundState();
  private bubbles: BubbleData[] = [];
  private roundComplete = false;
  /** Sleeping-animal bounds for the session, sampled from the band once. */
  private sleepBounds: SleepingBounds = sleepingBoundsFor(0);
  /** The scene's Watch Me demo for this entry; created lazily on first round. */
  private watchMeDemo: WatchMeDemo | null = null;

  constructor(rng: Rng = Math.random) {
    super("PopFreeze", rng);
  }

  preload(): void {
    this.preloadArt([animals, glyphs]);
  }

  create(): void {
    sceneEntrance(this);
    this.createCornerMascot();
    this.createBackButton();
    this.createSpokenInstruction("Pop the bubbles, but not the sleeping animals.");

    // A relaunched session builds a fresh demo with a fresh autoplay gate;
    // clear any predecessor that never saw this entry's shutdown.
    this.watchMeDemo?.destroy();
    this.watchMeDemo = null;

    this.sleepBounds = sleepingBoundsFor(getAdaptiveBandShift("pop-freeze"));
    this.initRound();

    this.registerShutdownCleanup();
  }

  /** Initializes a new round: resets state, configures physics, spawns initial bubbles. */
  private initRound(): void {
    // A demo still playing belongs to the round being torn down; stop it so
    // its hand never points at bubbles that are about to be replaced.
    this.watchMeDemo?.stop();
    this.refreshCaptionFallback();
    this.roundState = createRoundState();
    this.roundComplete = false;
    this.bubbles = [];

    this.physics.world.setBoundsCollision(true, true, true, true);

    const configs = generateInitialBubbles(
      this.scale.width,
      this.scale.height,
      BUBBLE_DISPLAY_SIZE,
      this.sleepBounds,
      this.rng,
    );

    for (const config of configs) {
      this.spawnBubble(config);
    }

    // Silent first-round autoplay of popping the first poppable bubble.
    // Arming is a no-op once the gate has fired or the first answer has been
    // given, so re-arming per round cannot re-open the autoplay. Respawns
    // mid-round never re-arm.
    const demo = this.ensureWatchMeDemo();
    demo.armSilentAutoplay({
      getWatchMeDemoPoint: () => this.watchMeDemoTargetPoint(),
    });
    demo.checkSilentAutoplay();
  }

  /**
   * Creates the scene's demo (and its watch-again glyph) on first use. The
   * demo destroys itself on shutdown; the entry-scoped handler here
   * additionally drops the reference so the next entry starts with a fresh
   * gate.
   */
  private ensureWatchMeDemo(): WatchMeDemo {
    if (this.watchMeDemo) return this.watchMeDemo;
    const demo = new WatchMeDemo(this);
    this.watchMeDemo = demo;
    this.events.once("shutdown", () => {
      if (this.watchMeDemo === demo) this.watchMeDemo = null;
      demo.destroy();
    });
    demo.attachWatchAgainGlyph({
      x: this.cameras.main.width - WATCH_AGAIN_GLYPH_INSET,
      y: WATCH_AGAIN_GLYPH_INSET,
      getTarget: () => this.watchMeDemoTargetPoint(),
      isRoundTransitioning: () => this.watchMeDemoIsTransitioning(),
    });
    return demo;
  }

  /** Whether the round is complete, during which the demo has no valid target. */
  private watchMeDemoIsTransitioning(): boolean {
    return this.roundComplete;
  }

  /**
   * Centre of the first poppable bubble, or `null` once the round is complete
   * or no poppable bubble is on screen. Bubbles drift under physics, so the
   * live object position is read at demo time; sleeping bubbles are never
   * targeted.
   */
  private watchMeDemoTargetPoint(): WatchMeDemoPoint | null {
    if (this.watchMeDemoIsTransitioning()) return null;
    for (const data of this.bubbles) {
      if (data.config.type === "poppable") {
        // Live physics position; the spawn config is the same point until the
        // body moves and the fallback for doubles without a finite position.
        return {
          x: Number.isFinite(data.obj.x) ? data.obj.x : data.config.x,
          y: Number.isFinite(data.obj.y) ? data.obj.y : data.config.y,
        };
      }
    }
    return null;
  }

  /** Creates a physics bubble from a spawn config and registers its tap handler. */
  private spawnBubble(config: BubbleConfig): BubbleData {
    const bubble = this.physics.add.image(config.x, config.y, "bubble");
    bubble.setDisplaySize(BUBBLE_DISPLAY_SIZE, BUBBLE_DISPLAY_SIZE);
    // Size the Arcade body to the 96px display, not the 512px SVG frame —
    // otherwise bubbles bounce ~208px short of walls and overlap tap areas.
    bubble.setCircle(BUBBLE_DISPLAY_SIZE / 2);
    bubble.setVelocity(config.vx, config.vy);
    bubble.setCollideWorldBounds(true);
    bubble.setBounce(1, 1);
    bubble.setInteractive();

    let animalImage: Phaser.GameObjects.Image | undefined;
    let zzzImage: Phaser.GameObjects.Image | undefined;

    if (config.type === "sleeping" && config.animal) {
      animalImage = this.add
        .image(config.x, config.y, `animal_${config.animal}`)
        .setDisplaySize(BUBBLE_DISPLAY_SIZE * 0.6, BUBBLE_DISPLAY_SIZE * 0.6);

      zzzImage = this.add
        .image(config.x, config.y - BUBBLE_DISPLAY_SIZE * 0.5, "sleep_zzz")
        .setDisplaySize(ZZZ_DISPLAY_SIZE, ZZZ_DISPLAY_SIZE);

      this.breatheAnimal(animalImage);
    }

    const data: BubbleData = { obj: bubble, config, animalImage, zzzImage };

    bubble.on("pointerdown", () => {
      this.handleTap(data);
    });

    this.bubbles.push(data);
    return data;
  }

  /** Syncs sleeping-animal overlay positions with their parent bubble each frame. */
  update(): void {
    for (const data of this.bubbles) {
      if (data.animalImage && data.zzzImage) {
        data.animalImage.setPosition(data.obj.x, data.obj.y);
        data.zzzImage.setPosition(data.obj.x, data.obj.y - BUBBLE_DISPLAY_SIZE * 0.5);
      }
    }
  }

  /** Routes a tap to pop or wake handling based on bubble type. */
  private handleTap(data: BubbleData): void {
    // A tap landing while a demo plays is the demo's tap, never an answer;
    // the first real bubble tap closes the silent-autoplay gate.
    if (this.watchMeDemo?.tryConsumeTap()) return;
    if (this.roundComplete) return;
    this.watchMeDemo?.notifyFirstAnswerGiven();

    if (data.config.type === "poppable") {
      this.handlePop(data);
    } else {
      this.handleWake(data);
    }
  }

  /** Pops a poppable bubble: SFX, bounded feedback, shrink animation, register pop, respawn or complete. */
  private handlePop(data: BubbleData): void {
    const index = this.bubbles.indexOf(data);
    if (index < 0) return;
    this.bubbles.splice(index, 1);

    this.audioManager.playPop();
    this.mascot?.cheer();
    createCompletionSplash(this, data.obj.x, data.obj.y);
    this.emitPopDroplets(data.obj.x, data.obj.y);

    this.tweens.add({
      targets: data.obj,
      scaleX: 0,
      scaleY: 0,
      duration: motionDuration(POP_DURATION, POP_REDUCED_DURATION),
      ease: "Back.in",
      onComplete: () => {
        data.obj.destroy();
      },
    });

    const { state: newState, isWin } = registerPop(this.roundState);
    this.roundState = newState;

    if (isWin) {
      this.roundComplete = true;
      this.completeGame("pop-freeze");
    } else {
      this.respawnBubble();
    }
  }

  /** Emits droplet circles radiating from the pop point (self-cleaning). */
  private emitPopDroplets(x: number, y: number): void {
    const droplets = this.add.graphics();
    for (let i = 0; i < DROPLET_COUNT; i++) {
      const angle = (Math.PI * 2 * i) / DROPLET_COUNT + Math.PI / 2;
      droplets.fillStyle(DROPLET_COLOR, DROPLET_ALPHA);
      droplets.fillCircle(
        x + Math.cos(angle) * DROPLET_OFFSET,
        y + Math.sin(angle) * DROPLET_OFFSET,
        DROPLET_RADIUS,
      );
    }

    this.tweens.add({
      targets: droplets,
      alpha: 0,
      scaleX: motionScale(DROPLET_GROW_SCALE, DROPLET_GROW_REDUCED_SCALE),
      scaleY: motionScale(DROPLET_GROW_SCALE, DROPLET_GROW_REDUCED_SCALE),
      duration: motionDuration(DROPLET_DURATION, DROPLET_REDUCED_DURATION),
      ease: "Sine.out",
      onComplete: () => {
        droplets.destroy();
      },
    });
  }

  /** Starts a gentle breathing scale loop on a sleeping animal (skipped under reduced motion). */
  private breatheAnimal(animalImage: Phaser.GameObjects.Image): void {
    if (isReducedMotion()) return;
    const base = animalImage.scaleX;
    const tween = this.tweens.add({
      targets: animalImage,
      scaleX: base * BREATHE_SCALE,
      scaleY: base * BREATHE_SCALE,
      duration: BREATHE_DURATION,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
    this.events.once("shutdown", () => tween?.remove());
  }

  /** Wakes a sleeping bubble: SFX, gentle wobble, no penalty. */
  private handleWake(data: BubbleData): void {
    this.audioManager.playWake();
    this.mascot?.nod();
    this.roundState = registerWake(this.roundState);

    this.tweens.add({
      targets: data.obj,
      scaleX: motionScale(BUBBLE_BASE_SCALE * 1.15, BUBBLE_BASE_SCALE * 1.05),
      scaleY: motionScale(BUBBLE_BASE_SCALE * 1.15, BUBBLE_BASE_SCALE * 1.05),
      duration: motionDuration(WOBBLE_DURATION, WOBBLE_REDUCED_DURATION),
      yoyo: true,
      ease: "Quad.easeInOut",
    });
  }

  /** Spawns a replacement bubble to maintain concurrent count (1-2 sleeping maintained). */
  private respawnBubble(): void {
    const sleepingCount = this.bubbles.filter((b) => b.config.type === "sleeping").length;
    const type = selectBubbleType(sleepingCount, this.sleepBounds, this.rng);
    const config = generateSpawnConfig(
      this.scale.width,
      this.scale.height,
      BUBBLE_DISPLAY_SIZE,
      type,
      this.rng,
    );
    this.spawnBubble(config);
  }
}
