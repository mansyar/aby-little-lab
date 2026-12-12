import type Phaser from "phaser";
import { WatchMeDemo, type WatchMeDemoPoint } from "../components/WatchMeDemo";
import { cutouts } from "../game/art/cutouts";
import { shapes } from "../game/art/shapes";
import { pickVariantId, SHAPE_VARIANT_IDS } from "../game/contentVariants";
import { type BoardPiece, DragBoard } from "../game/dragBoard";
import type { E2ERoundGeometry } from "../game/e2eBridge";
import { type Rng, shuffle } from "../game/random";
import { generatePlaythrough, isMatch, type ShapeType } from "../game/shapeSorterLogic";
import { createCompletionSplash } from "../utils/completionEffect";
import { attachDragLift, attachDropZoneHighlight } from "../utils/dragJuice";
import { sceneEntrance } from "../utils/sceneTransitions";
import { getAdaptiveBandShift } from "../utils/storage";
import { GameSceneBase } from "./GameSceneBase";

/** Inset (px) of the watch-again glyph centre from the top-right corner. */
const WATCH_AGAIN_GLYPH_INSET = 64;

/** Y position for cutout slots (top area). */
const SLOT_Y = 200;

/** Y position for draggable shapes (bottom area). */
const SHAPE_Y = 600;

/** Display size for shapes and slots (exceeds 96px ideal touch target). */
const SHAPE_DISPLAY_SIZE = 128;

/** Drop zone size (inflated for generous snap radius per touch-ergonomics). */
const DROP_ZONE_SIZE = 160;

/** Number of rounds per play session. */
const ROUND_COUNT = 3;

/** Tracks a draggable shape registered with the shared drag board. */
interface ShapeData extends BoardPiece {
  container: Phaser.GameObjects.Image;
  type: ShapeType;
  placed: boolean;
}

/** Tracks a slot's drop zone, image, and position. */
interface SlotData {
  zone: Phaser.GameObjects.Zone;
  img: Phaser.GameObjects.Image;
  type: ShapeType;
  x: number;
  y: number;
}

/**
 * Shape Sorter scene — drag geometric shapes to matching cut-out slots.
 *
 * A session is 3 rounds of 3 shapes drawn without repeats from the 18-shape
 * pool. Slot positions and shape positions are shuffled independently each
 * round; progress dots fill above the slots. The shared {@link DragBoard}
 * shell owns the gesture wiring, the snap, and the bounce home; this scene
 * keeps only its visuals and the per-drop validation, so a correct drop snaps
 * to center with SFX + bounded splash/ray feedback and an incorrect drop
 * bounces back gently with a soft tone. Win celebration + sticker award
 * happen after the final round.
 */
export class ShapeSorterScene extends GameSceneBase {
  // Shape Sorter's larger dots sit above the slots, with a shorter pop and a
  // longer inter-round delay than the shared defaults.
  protected readonly PROGRESS_DOT_Y = 100;
  protected readonly PROGRESS_DOT_RADIUS = 18;
  protected readonly PROGRESS_DOT_SPACING = 64;
  protected readonly DOT_POP_REDUCED_SCALE = 1.15;
  protected readonly DOT_POP_DURATION = 220;
  protected readonly DOT_POP_REDUCED_DURATION = 140;
  protected readonly NEXT_ROUND_DELAY = 1200;

  private board: DragBoard<ShapeData> | null = null;
  private playthrough: ShapeType[][] = [];
  private roundIndex = 0;
  private selectedShapes: ShapeType[] = [];
  private slotOrder: ShapeType[] = [];
  private shapeOrder: ShapeType[] = [];
  private shapes: ShapeData[] = [];
  private slots: SlotData[] = [];
  /** The scene's Watch Me demo for this entry; replaced on every new entry. */
  private watchMeDemo: WatchMeDemo | null = null;

  constructor(rng: Rng = Math.random) {
    super("ShapeSorter", rng);
  }

  preload(): void {
    this.preloadArt([cutouts, shapes]);
  }

  create(): void {
    sceneEntrance(this);
    this.createCornerMascot();
    this.createBackButton();
    // Progress dots sit at y=100 here, so the instruction line drops below them
    // and above the shape slots (y=200).
    this.createSpokenInstruction("Drag each shape into its hole.", { y: 126 });

    // completeGame locks input for the auto-return; a relaunched session
    // (Phaser reuses the scene instance) must start unlocked, and the shell
    // consults this lock on every gesture.
    this.inputLocked = false;

    // A relaunched session builds a fresh demo with a fresh autoplay gate;
    // clear any predecessor that never saw this entry's shutdown.
    this.watchMeDemo?.destroy();
    this.watchMeDemo = null;

    this.board?.destroy();
    this.board = new DragBoard<ShapeData>({
      scene: this,
      zoneSize: DROP_ZONE_SIZE,
      // Per-drop validation lives in the onDrop callback below, so the
      // shell's validation-reporting hook stays unused; a wrong drop bounces
      // just that shape home through the shell's withdraw (300/180 ms).
      wrongAnswerBehavior: "bounce-home",
      validationTiming: "per-drop",
      // A tap never lifts a placed shape in this game.
      tapWithdraw: false,
      isLocked: () => this.inputLocked || this.watchMeDemo?.isPlaying === true,
      callbacks: {
        onDrop: (shape, slotIndex) => this.handleBoardDrop(shape, slotIndex),
      },
    });

    this.playthrough = generatePlaythrough(
      ROUND_COUNT,
      getAdaptiveBandShift("shape-sorter"),
      this.rng,
      pickVariantId(SHAPE_VARIANT_IDS, this.rng),
    );
    this.roundIndex = 0;
    this.createProgressDots(ROUND_COUNT);
    this.initRound();

    this.registerShutdownCleanup();
  }

  /** Initializes the current round: selects its shapes, shuffles positions, renders slots and shapes. */
  private initRound(): void {
    // A demo still playing belongs to the round being torn down; stop it so
    // its hand never points at shapes that are about to be destroyed.
    this.watchMeDemo?.stop();
    this.refreshCaptionFallback();
    const roundShapes = this.playthrough[this.roundIndex];
    this.selectedShapes = roundShapes;
    this.slotOrder = shuffle(roundShapes, this.rng);
    this.shapeOrder = shuffle(roundShapes, this.rng);
    this.shapes = [];
    this.slots = [];

    this.createSlots();
    attachDropZoneHighlight(
      this,
      this.slots.map((s) => ({
        zone: s.zone,
        x: s.x,
        y: s.y,
        width: DROP_ZONE_SIZE,
        height: DROP_ZONE_SIZE,
      })),
    );
    this.createShapes();

    // Silent first-round autoplay of the drag gesture. Arming is a no-op
    // once the gate has fired or the first answer has been given, so
    // re-arming per round cannot re-open the autoplay.
    const demo = this.ensureWatchMeDemo();
    demo.armSilentAutoplay({
      getWatchMeDemoPoint: () => this.watchMeDemoTargetPoint(),
      getWatchMeDemoPath: () => this.getWatchMeDemoPath(),
    });
    demo.checkSilentAutoplay();
  }

  /** Creates cutout slot images and board-registered drop zones at the top of the screen. */
  private createSlots(): void {
    const board = this.board;
    if (!board) return;

    const spacing = this.scale.width / (this.selectedShapes.length + 1);
    for (let i = 0; i < this.slotOrder.length; i++) {
      const x = spacing * (i + 1);
      const slotType = this.slotOrder[i];
      const img = this.add
        .image(x, SLOT_Y, `cutout_${slotType}`)
        .setDisplaySize(SHAPE_DISPLAY_SIZE, SHAPE_DISPLAY_SIZE);

      const registered = board.addSlot(x, SLOT_Y);
      this.slots.push({ zone: registered.zone, img, type: slotType, x, y: SLOT_Y });
    }
  }

  /** Creates interactive draggable shape images at the bottom of the screen. */
  private createShapes(): void {
    const board = this.board;
    if (!board) return;

    const spacing = this.scale.width / (this.selectedShapes.length + 1);
    for (let i = 0; i < this.shapeOrder.length; i++) {
      const x = spacing * (i + 1);
      const shapeType = this.shapeOrder[i];
      const obj = this.add
        .image(x, SHAPE_Y, `shape_${shapeType}`)
        .setDisplaySize(SHAPE_DISPLAY_SIZE, SHAPE_DISPLAY_SIZE)
        .setInteractive();

      const shapeData: ShapeData = {
        id: shapeType,
        container: obj,
        type: shapeType,
        originX: x,
        originY: SHAPE_Y,
        slotIndex: null,
        justDropped: false,
        placed: false,
      };

      // The lift juice stays scene-called; the shell owns the gesture wiring.
      attachDragLift(obj);
      board.addPiece(shapeData);

      this.shapes.push(shapeData);
    }
  }

  /**
   * Creates the scene's Watch Me demo (and its watch-again glyph) on first
   * use and returns it. The demo destroys itself on shutdown; the
   * entry-scoped handler here additionally drops the reference so the next
   * entry starts with a fresh autoplay gate.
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
      getPath: () => this.getWatchMeDemoPath(),
      isRoundTransitioning: () => this.watchMeDemoIsTransitioning(),
    });
    return demo;
  }

  /** Whether a round transition is in progress, during which the demo has no valid target. */
  private watchMeDemoIsTransitioning(): boolean {
    return this.inputLocked;
  }

  /**
   * Centre of the first unplaced shape, or `null` while transitioning or
   * when no unplaced shape remains. Pure read over live shape positions.
   */
  private watchMeDemoTargetPoint(): WatchMeDemoPoint | null {
    if (this.watchMeDemoIsTransitioning()) return null;
    const next = this.shapes.find((shape) => !shape.placed);
    if (!next) return null;
    return { x: next.container.x, y: next.container.y };
  }

  /**
   * The live two-point drag path for the demo: the first unplaced shape's
   * current position, then the slot accepting its type. Placed shapes are
   * skipped exactly as the board skips them. Returns `null` while
   * transitioning or when no unplaced shape (or matching slot) remains, so
   * the demo stops quietly once the round is complete.
   */
  getWatchMeDemoPath(): readonly WatchMeDemoPoint[] | null {
    if (this.watchMeDemoIsTransitioning()) return null;
    const next = this.shapes.find((shape) => !shape.placed);
    if (!next) return null;
    const slot = this.slots.find((candidate) => isMatch(next.type, candidate.type));
    if (!slot) return null;
    return [
      { x: next.container.x, y: next.container.y },
      { x: slot.x, y: slot.y },
    ];
  }

  /**
   * Publishes the round for the e2e bridge: every shape with the position it
   * currently occupies, and every slot with the shape type it accepts. Ids are
   * the shape types, so a journey drags each target onto the slot with the
   * same id.
   */
  protected override e2eRoundGeometry(): E2ERoundGeometry | null {
    if (this.shapes.length === 0) return null;

    return {
      round: this.roundIndex,
      targets: this.shapes.map((shape) => ({
        id: shape.type,
        x: shape.container.x,
        y: shape.container.y,
      })),
      slots: this.slots.map((slot) => ({ id: slot.type, x: slot.x, y: slot.y })),
    };
  }

  /** Validates one board drop: a match locks the shape in its slot, a miss bounces it home. */
  private handleBoardDrop(shape: ShapeData, slotIndex: number): void {
    const board = this.board;
    const slot = this.slots[slotIndex];
    if (!board || !slot) return;

    // A drop landing while a demo plays is the demo's tap, never an answer;
    // the first real drop closes the silent-autoplay gate.
    if (this.watchMeDemo?.tryConsumeTap()) return;
    this.watchMeDemo?.notifyFirstAnswerGiven();

    if (!isMatch(shape.type, slot.type)) {
      // The soft tone first, then the shell bounces just this shape home.
      this.reactWrong();
      board.withdraw(shape);
      return;
    }

    // A placed shape is locked, so a later drop must never displace it:
    // release its board occupancy while it visually stays in the slot.
    board.getSlots()[slotIndex].occupiedBy = null;
    shape.slotIndex = null;
    shape.container.disableInteractive();
    shape.placed = true;
    this.audioManager.playCorrect();
    this.recordCorrect();
    this.mascot?.cheer();
    createCompletionSplash(this, slot.x, slot.y);

    if (this.shapes.every((s) => s.placed)) {
      this.handleRoundComplete();
    }
  }

  /**
   * Called when all three shapes of the current round are placed. Fills the
   * progress dot, then either advances to the next round or completes the
   * session when the final round is done.
   */
  private handleRoundComplete(): void {
    this.fillProgressDot(this.roundIndex);

    if (this.roundIndex < this.playthrough.length - 1) {
      this.time.delayedCall(this.NEXT_ROUND_DELAY, () => {
        this.teardownRound();
        this.roundIndex += 1;
        this.initRound();
      });
    } else {
      this.completeGame("shape-sorter");
    }
  }

  /** Removes the current round's shapes and slot images; the shell drops its zones. */
  private teardownRound(): void {
    for (const shape of this.shapes) {
      shape.container.destroy();
    }
    for (const slot of this.slots) {
      slot.img.destroy();
    }
    this.board?.clear();
    this.shapes = [];
    this.slots = [];
  }
}
