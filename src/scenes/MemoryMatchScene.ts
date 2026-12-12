import Phaser from "phaser";
import { WatchMeDemo, type WatchMeDemoPoint } from "../components/WatchMeDemo";
import { animals } from "../game/art/animals";
import { glyphs } from "../game/art/glyphs";
import { items } from "../game/art/items";
import { toys } from "../game/art/toys";
import type { E2ERoundGeometry } from "../game/e2eBridge";
import {
  buildPlaythrough,
  isPair,
  isRoundComplete,
  type MemoryBand,
  type MemoryRound,
} from "../game/memoryMatchLogic";
import type { Rng } from "../game/random";
import { motionDuration } from "../utils/motion";
import { attachPressFeedback } from "../utils/pressFeedback";
import { sceneEntrance } from "../utils/sceneTransitions";
import { getAdaptiveBandShift } from "../utils/storage";
import { displayScale } from "../utils/textureTiers";
import { GameSceneBase } from "./GameSceneBase";

/** Number of rounds per playthrough (2 per band). */
const ROUND_COUNT = 6;

/** Inset (px) of the watch-again glyph centre from the top-right corner. */
const WATCH_AGAIN_GLYPH_INSET = 64;

/** Horizontal and vertical gap between cards (px). */
const GRID_SPACING = 18;

/** Vertical offset of the grid center below the screen center (px). */
const GRID_Y_OFFSET = 30;

/** Face texture display size as a fraction of the card size. */
const ITEM_FILL = 0.58;

/** Duration of one half of a card flip (scaleX 1->0 or 0->1) (ms). */
const FLIP_HALF_DURATION = 180;

/** Reduced-motion half-flip duration (ms). */
const FLIP_HALF_REDUCED_DURATION = 120;

/** Card deal pop-in duration (ms). */
const DEAL_DURATION = 240;

/** Reduced-motion card deal pop-in duration (ms). */
const DEAL_REDUCED_DURATION = 120;

/** Stagger between consecutive cards during the deal (ms). */
const DEAL_STAGGER = 40;

/** Pause before a mismatched pair flips back face-down (ms). */
const MISMATCH_PAUSE = 800;

/** Duration of the success-color flash on matched cards (ms). */
const FLASH_DURATION = 250;

/** Card size per band — all bands stay above the 96px ideal touch target. */
const CARD_SIZE: Record<MemoryBand, number> = {
  easy: 150,
  medium: 132,
  hard: 120,
};

/**
 * Memory Match scene — classic visual pairs game. Cards deal face-down in a
 * progressive grid (easy 2x3, medium 3x4, hard 4x4); tapping reveals a card,
 * tapping its twin locks both face-up with a success flash, and a mismatched
 * pair wiggles gently before flipping back (no-fail). Six rounds (2 per band)
 * win the game: shared celebration + sticker on first completion.
 */
export class MemoryMatchScene extends GameSceneBase {
  /** Card bases of the current round. */
  private readonly cardRects: Phaser.GameObjects.Rectangle[] = [];
  /** Face (item) images of the current round — hidden while face-down. */
  private readonly cardFaces: Phaser.GameObjects.Image[] = [];
  /** Card-back images of the current round — shown while face-down. */
  private readonly cardBacks: Phaser.GameObjects.Image[] = [];
  /** Whether each card is currently face-up. */
  private revealed: boolean[] = [];
  /** Whether each card's pair is matched (locked face-up). */
  private matched: boolean[] = [];
  /** Index of the first card of the pending pair attempt, or null. */
  private firstPick: number | null = null;
  private rounds: MemoryRound[] = [];
  private roundIndex = 0;
  /** The scene's Watch Me demo for this entry; created lazily on first round. */
  private watchMeDemo: WatchMeDemo | null = null;

  constructor(rng: Rng = Math.random) {
    super("MemoryMatch", rng);
  }

  preload(): void {
    this.preloadArt([animals, glyphs, items, toys]);
  }

  create(): void {
    sceneEntrance(this);
    this.createCornerMascot();
    this.createBackButton();
    this.createProgressDots(ROUND_COUNT);
    this.createSpokenInstruction("Turn over two cards to find a pair.");

    // A relaunched session builds a fresh demo with a fresh autoplay gate;
    // clear any predecessor that never saw this entry's shutdown.
    this.watchMeDemo?.destroy();
    this.watchMeDemo = null;

    this.rounds = buildPlaythrough(getAdaptiveBandShift("memory-match"), this.rng);
    this.roundIndex = 0;
    this.inputLocked = false;
    this.renderRound();

    this.registerShutdownCleanup();
  }

  /**
   * Resting scale of every part of a card. The base rectangle is authored at
   * the card size, but the back and face are square rasters from the `card`
   * texture tier (256 px) and must be scaled down to fit — the face to
   * `ITEM_FILL` of the card. Deal and flip animations must end at these
   * values, never at 1, or the art overflows the card.
   */
  private cardScales(
    band: MemoryBand,
    faceKey: string,
  ): { rect: number; back: number; face: number } {
    const size = CARD_SIZE[band];
    return {
      rect: 1,
      back: displayScale("card_back", size),
      face: displayScale(faceKey, size * ITEM_FILL),
    };
  }

  /**
   * Renders the current round: a face-down card grid whose layout comes from
   * the pure logic round. Each card is a white base rectangle carrying a
   * card-back image on top and a hidden face texture underneath, popped in
   * with a staggered deal animation.
   */
  private renderRound(): void {
    this.clearRound();
    this.refreshCaptionFallback();

    const round = this.rounds[this.roundIndex];
    const size = CARD_SIZE[round.band];
    const centerX = this.cameras.main.centerX;
    const gridY = this.cameras.main.centerY + GRID_Y_OFFSET;
    const gridW = round.cols * size + (round.cols - 1) * GRID_SPACING;
    const gridH = round.rows * size + (round.rows - 1) * GRID_SPACING;
    const leftX = centerX - gridW / 2 + size / 2;
    const topY = gridY - gridH / 2 + size / 2;

    for (let i = 0; i < round.layout.length; i++) {
      const col = i % round.cols;
      const row = Math.floor(i / round.cols);
      const x = leftX + col * (size + GRID_SPACING);
      const y = topY + row * (size + GRID_SPACING);

      const rect = this.add.rectangle(x, y, size, size, this.CARD_BG_COLOR);
      rect.setStrokeStyle(this.OUTLINE_WIDTH, this.OUTLINE_COLOR, 1);
      rect.setInteractive({
        hitArea: new Phaser.Geom.Rectangle(0, 0, size, size),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      });
      rect.on("pointerdown", () => this.handleTap(i));
      attachPressFeedback(rect);
      this.cardRects.push(rect);

      const scales = this.cardScales(round.band, round.layout[i]);

      const face = this.add.image(x, y, round.layout[i]).setScale(scales.face).setVisible(false);
      this.cardFaces.push(face);

      const back = this.add.image(x, y, "card_back").setScale(scales.back);
      this.cardBacks.push(back);

      // Staggered deal pop-in for the whole card stack. Each part grows to its
      // own resting scale — the images are 256 px rasters, so 1 would overflow.
      const parts: Array<[Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image, number]> = [
        [rect, scales.rect],
        [back, scales.back],
        [face, scales.face],
      ];
      for (const [part, scale] of parts) {
        part.setScale(0);
        this.tweens.add({
          targets: [part],
          scaleX: scale,
          scaleY: scale,
          duration: motionDuration(DEAL_DURATION, DEAL_REDUCED_DURATION),
          delay: i * DEAL_STAGGER,
          ease: "Back.out",
        });
      }
    }

    // Silent first-round autoplay of flipping the next card. Arming is a
    // no-op once the gate has fired or the first answer has been given, so
    // re-arming per round cannot re-open the autoplay. Card rects are known
    // synchronously, so the target is correct even during the deal.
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

  /** Whether a round transition is in progress, during which the demo has no valid target. */
  private watchMeDemoIsTransitioning(): boolean {
    return this.inputLocked;
  }

  /**
   * Centre of the next card to flip: with a first pick pending, its unmatched
   * twin (same face); otherwise the first unmatched card. Pure read over live
   * card state; `null` while transitioning or when no unmatched card exists.
   */
  private watchMeDemoTargetPoint(): WatchMeDemoPoint | null {
    if (this.watchMeDemoIsTransitioning()) return null;
    const round = this.rounds[this.roundIndex];
    if (!round) return null;

    if (this.firstPick !== null) {
      const face = round.layout[this.firstPick];
      for (let i = 0; i < round.layout.length; i++) {
        if (i !== this.firstPick && !this.matched[i] && round.layout[i] === face) {
          const rect = this.cardRects[i];
          return rect ? { x: rect.x, y: rect.y } : null;
        }
      }
      return null;
    }

    for (let i = 0; i < round.layout.length; i++) {
      if (!this.matched[i]) {
        const rect = this.cardRects[i];
        return rect ? { x: rect.x, y: rect.y } : null;
      }
    }
    return null;
  }

  /**
   * Publishes the round for the e2e bridge: one target per card, with the face
   * texture as its id. Cards sharing an id are a pair, so a journey reveals the
   * two positions with the same id.
   */
  protected override e2eRoundGeometry(): E2ERoundGeometry | null {
    const round = this.rounds[this.roundIndex];
    if (!round || this.cardRects.length !== round.layout.length) return null;

    return {
      round: this.roundIndex,
      targets: round.layout.map((face, index) => ({
        id: face,
        x: this.cardRects[index].x,
        y: this.cardRects[index].y,
      })),
    };
  }

  /** Destroys all display objects created for the current round. */
  private clearRound(): void {
    // A demo still playing belongs to the round being torn down; stop it so
    // its hand never points at cards that are about to be destroyed.
    this.watchMeDemo?.stop();
    for (const rect of this.cardRects) {
      rect.destroy();
    }
    this.cardRects.length = 0;
    for (const face of this.cardFaces) {
      face.destroy();
    }
    this.cardFaces.length = 0;
    for (const back of this.cardBacks) {
      back.destroy();
    }
    this.cardBacks.length = 0;
    // Dense arrays: Array.prototype.every skips sparse holes, which would
    // make isRoundComplete treat a half-matched round as complete.
    const cardCount = this.rounds[this.roundIndex].layout.length;
    this.revealed = new Array(cardCount).fill(false);
    this.matched = new Array(cardCount).fill(false);
    this.firstPick = null;
  }

  /** Handles a tap on a face-down card: pairs it with the previous pick. */
  private handleTap(cardIndex: number): void {
    // A tap landing while a demo plays is the demo's tap, never an answer;
    // the first real tap closes the silent-autoplay gate.
    if (this.watchMeDemo?.tryConsumeTap()) return;
    if (this.inputLocked || this.revealed[cardIndex] || this.matched[cardIndex]) return;
    this.watchMeDemo?.notifyFirstAnswerGiven();
    this.audioManager.playPop();
    this.flipCard(cardIndex, true);

    if (this.firstPick === null) {
      this.firstPick = cardIndex;
      return;
    }

    const other = this.firstPick;
    this.firstPick = null;
    const round = this.rounds[this.roundIndex];
    if (isPair(round.layout, other, cardIndex)) {
      this.handleMatch(other, cardIndex);
    } else {
      this.handleMismatch(other, cardIndex);
    }
  }

  /**
   * Handles a matched pair: the correct chime plays, both cards flash the
   * success color, Professor Hoot cheers, and the pair locks face-up. When the
   * whole round is matched the progress dot pops and the next round starts
   * after a short delay (completion after the final round).
   */
  private handleMatch(first: number, second: number): void {
    this.matched[first] = true;
    this.matched[second] = true;
    this.audioManager.playCorrect();
    this.recordCorrect();
    this.mascot?.cheer();

    for (const index of [first, second]) {
      const rect = this.cardRects[index];
      rect.setFillStyle(this.SUCCESS_COLOR, 1);
      this.time.delayedCall(FLASH_DURATION, () => {
        if (!rect.isDestroyed) rect.setFillStyle(this.CARD_BG_COLOR, 1);
      });
    }

    if (isRoundComplete(this.matched)) {
      this.inputLocked = true;
      this.fillProgressDot(this.roundIndex);
      this.time.delayedCall(this.NEXT_ROUND_DELAY, () => {
        this.roundIndex++;
        if (this.roundIndex >= this.rounds.length) {
          this.completeGame("memory-match");
        } else {
          this.inputLocked = false;
          this.renderRound();
        }
      });
    }
  }

  /**
   * Handles a mismatched pair: a gentle wiggle, soft tone, mascot nod, then
   * both cards flip back face-down after a short pause. No penalty.
   */
  private handleMismatch(first: number, second: number): void {
    this.inputLocked = true;
    this.reactWrong([
      this.cardRects[first],
      this.cardBacks[first],
      this.cardFaces[first],
      this.cardRects[second],
      this.cardBacks[second],
      this.cardFaces[second],
    ]);

    this.time.delayedCall(MISMATCH_PAUSE, () => {
      this.flipCard(first, false);
      this.flipCard(second, false);
      this.inputLocked = false;
    });
  }

  /**
   * Flips a card by collapsing its scaleX to 0, swapping face/back visibility
   * at the midpoint, and growing back to full width.
   */
  private flipCard(cardIndex: number, faceUp: boolean): void {
    this.revealed[cardIndex] = faceUp;
    const rect = this.cardRects[cardIndex];
    const back = this.cardBacks[cardIndex];
    const face = this.cardFaces[cardIndex];
    const round = this.rounds[this.roundIndex];
    const scales = this.cardScales(round.band, round.layout[cardIndex]);
    const halfDuration = motionDuration(FLIP_HALF_DURATION, FLIP_HALF_REDUCED_DURATION);

    this.tweens.add({
      targets: [rect, back, face],
      scaleX: 0,
      duration: halfDuration,
      ease: "Sine.in",
      onComplete: () => {
        back.setVisible(!faceUp);
        face.setVisible(faceUp);
        const parts: Array<[Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image, number]> = [
          [rect, scales.rect],
          [back, scales.back],
          [face, scales.face],
        ];
        for (const [part, scale] of parts) {
          this.tweens.add({
            targets: [part],
            scaleX: scale,
            duration: halfDuration,
            ease: "Sine.out",
          });
        }
      },
    });
  }
}
