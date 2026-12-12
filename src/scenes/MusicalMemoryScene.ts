import type Phaser from "phaser";
import { WatchMeDemo, type WatchMeDemoPoint } from "../components/WatchMeDemo";
import { music } from "../game/art/music";
import {
  appendNote,
  FROG_COUNT,
  generateSequence,
  isRoundComplete,
  isWin,
  startLengthFor,
  validateInput,
  WIN_TARGET,
  winLengthFor,
} from "../game/musicalMemoryLogic";
import type { Rng } from "../game/random";
import { isReducedMotion, motionDuration, motionScale } from "../utils/motion";
import { attachPressFeedback } from "../utils/pressFeedback";
import { sceneEntrance } from "../utils/sceneTransitions";
import { getAdaptiveBandShift } from "../utils/storage";
import { textureSizeFor } from "../utils/textureTiers";
import { GameSceneBase } from "./GameSceneBase";

/** Frog texture keys in index order (0=green, 1=blue, 2=red). */
const FROG_TEXTURES = ["frog_green", "frog_blue", "frog_red"];

/** Frog note frequencies: C4=261.63Hz, E4=329.63Hz, G4=392.00Hz. */
const FROG_FREQUENCIES = [261.63, 329.63, 392.0];

/** Display size for frogs (exceeds 64px minimum, meets 96px ideal). */
const FROG_SIZE = 128;

/** Display size for lily pads beneath each frog. */
const LILYPAD_SIZE = 160;

/** Delay between notes during sequence playback (ms). */
const NOTE_DELAY = 600;

/** Faster note delay once sequences grow long enough to feel sluggish (ms). */
const FAST_NOTE_DELAY = 480;

/** Sequences of this length or longer play at the faster note delay. */
const FAST_NOTE_DELAY_LENGTH = 5;

/** Scale factor for frog bounce animation (relative to display size). */
const BOUNCE_SCALE = (FROG_SIZE / textureSizeFor("frog_green")) * 1.2;

/** Scale factor for the frog bounce under reduced motion (relative to display size). */
const BOUNCE_REDUCED_SCALE = (FROG_SIZE / textureSizeFor("frog_green")) * 1.05;

/** Duration of frog bounce animation (ms). */
const BOUNCE_DURATION = 200;

/** Duration of the frog bounce under reduced motion (ms). */
const BOUNCE_REDUCED_DURATION = 120;

/** Number of progress dots (one per round: lengths 2→6). */
const PROGRESS_DOT_COUNT = 5;

/** Inset (px) of the watch-again glyph centre from the top-right corner. */
const WATCH_AGAIN_GLYPH_INSET = 64;

/** Ripple ring radius (px). */
const RIPPLE_RADIUS = 40;

/** Ripple ring stroke width (px). */
const RIPPLE_WIDTH = 3;

/** Ripple ring color. */
const RIPPLE_COLOR = 0x4fd1c5;

/** Ripple ring alpha. */
const RIPPLE_ALPHA = 0.8;

/** Ripple ring fade-out duration (ms). */
const RIPPLE_DURATION = 400;

/** Reduced-motion ripple ring duration (ms). */
const RIPPLE_REDUCED_DURATION = 240;

/** Ripple ring growth while fading. */
const RIPPLE_GROW_SCALE = 1.6;

/** Reduced-motion ripple ring growth. */
const RIPPLE_GROW_REDUCED_SCALE = 1.3;

/** Lily pad vertical drift amount (px). */
const DRIFT_AMOUNT = 3;

/** Lily pad drift duration per phase (3s full loop = 2 phases). */
const DRIFT_DURATION = 1500;

/**
 * Musical Memory scene — toddler repeats growing note sequences tapped on
 * 3 frogs (C4/E4/G4). Sequence auto-plays at round start (input locked);
 * child taps frogs to repeat. Wrong taps replay the sequence (no-fail).
 * A replay button lets the child re-listen on demand.
 */
export class MusicalMemoryScene extends GameSceneBase {
  private readonly frogs: Phaser.GameObjects.Image[] = [];
  private readonly lilypads: Array<{ pad: Phaser.GameObjects.Image; y: number }> = [];
  private sequence: number[] = [];
  private inputIndex = 0;
  private roundCount = 0;
  /** Win length for the current playthrough; classic default until create() adapts it. */
  private winTarget = WIN_TARGET;
  /** Guards overlapping sequence playbacks so a stale completion cannot clear the speaker. */
  private sequencePlayId = 0;
  /** The scene's Watch Me demo for this entry; created lazily. */
  private watchMeDemo: WatchMeDemo | null = null;

  constructor(rng: Rng = Math.random) {
    super("MusicalMemory", rng);
  }

  preload(): void {
    this.preloadArt([music]);
  }

  create(): void {
    sceneEntrance(this);
    this.createCornerMascot();
    this.createBackButton();

    this.createFrogs();
    this.createReplayButton();
    this.createProgressDots(PROGRESS_DOT_COUNT);

    // A relaunched session builds a fresh demo with a fresh autoplay gate;
    // clear any predecessor that never saw this entry's shutdown.
    this.watchMeDemo?.destroy();
    this.watchMeDemo = null;
    this.ensureWatchMeDemo();

    const startLength = startLengthFor(getAdaptiveBandShift("musical-memory"));
    this.winTarget = winLengthFor(startLength);
    this.sequence = generateSequence(startLength, this.rng);
    this.inputIndex = 0;
    this.playSequence();

    this.registerShutdownCleanup();
  }

  /** Creates 3 frogs on lily pads, evenly spaced across the screen. */
  private createFrogs(): void {
    const centerX = this.cameras.main.centerX;
    const frogY = this.cameras.main.centerY;
    const spacing = 250;

    for (let i = 0; i < FROG_COUNT; i++) {
      const x = centerX + (i - 1) * spacing;
      const padY = frogY + 30;
      const pad = this.add.image(x, padY, "lilypad").setDisplaySize(LILYPAD_SIZE, LILYPAD_SIZE);
      this.lilypads.push({ pad, y: padY });
      const frog = this.add.image(x, frogY, FROG_TEXTURES[i]);
      frog.setDisplaySize(FROG_SIZE, FROG_SIZE);
      frog.setInteractive();
      frog.on("pointerdown", () => this.handleFrogTap(i));
      attachPressFeedback(frog);
      this.frogs.push(frog);
    }

    this.driftLilypads();
  }

  /** Starts a gentle vertical drift loop on all lily pads (skipped under reduced motion). */
  private driftLilypads(): void {
    if (isReducedMotion()) return;
    for (const entry of this.lilypads) {
      this.tweens.add({
        targets: entry.pad,
        y: entry.y + DRIFT_AMOUNT,
        duration: DRIFT_DURATION,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }
  }

  /** Creates the replay button at the bottom of the screen (textless speaker glyph). */
  private createReplayButton(): void {
    this.createRoundNarrator({
      x: this.cameras.main.centerX,
      y: this.cameras.main.height - 80,
      replay: () => this.handleReplay(),
    });
  }

  /**
   * Auto-plays the current sequence: each frog scales up + plays its note
   * in sequence order with a timed delay between notes. Input is locked
   * during playback and unlocked after the last note.
   */
  private playSequence(): void {
    // Any demo belongs to the input phase being torn down (round start,
    // replay, or a wrong-tap re-listen); stop it before playback locks input.
    this.watchMeDemo?.stop();
    this.refreshCaptionFallback();
    this.inputLocked = true;
    this.sequencePlayId++;
    const id = this.sequencePlayId;
    // The speaker glyph mirrors the audible playback (active while playing).
    this.narrator?.setActive(true);
    // Long sequences play faster so later rounds don't drag.
    const delay = this.sequence.length >= FAST_NOTE_DELAY_LENGTH ? FAST_NOTE_DELAY : NOTE_DELAY;
    for (let i = 0; i < this.sequence.length; i++) {
      const frogIndex = this.sequence[i];
      this.time.delayedCall(i * delay, () => {
        this.animateFrog(frogIndex);
      });
    }
    this.time.delayedCall(this.sequence.length * delay, () => {
      if (this.sequencePlayId === id) {
        this.narrator?.setActive(false);
        this.inputLocked = false;
        // Silent autoplay is armed only once playback completes and input
        // unlocks: the demo is visual-only (a hand glide to the next frog),
        // never a scored frog tap or note. Arming is a no-op once the gate
        // has fired or the first answer has been given.
        const demo = this.ensureWatchMeDemo();
        demo.armSilentAutoplay({
          getWatchMeDemoPoint: () => this.watchMeDemoTargetPoint(),
        });
        demo.checkSilentAutoplay();
      }
    });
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

  /** Whether sequence playback is in progress, during which the demo has no valid target. */
  private watchMeDemoIsTransitioning(): boolean {
    return this.inputLocked;
  }

  /**
   * Centre of the next frog to tap (`frogs[sequence[inputIndex]]`), or `null`
   * while playback locks input. Pure read over live sequence state — the demo
   * glides there visually and never plays the frog's note or advances input.
   */
  private watchMeDemoTargetPoint(): WatchMeDemoPoint | null {
    if (this.watchMeDemoIsTransitioning()) return null;
    const frogIndex = this.sequence[this.inputIndex];
    if (frogIndex === undefined) return null;
    const frog = this.frogs[frogIndex];
    if (!frog) return null;
    return { x: frog.x, y: frog.y };
  }

  /** Plays a frog's note, emits a ripple ring, and triggers a scale-up bounce animation. */
  private animateFrog(frogIndex: number): void {
    const frog = this.frogs[frogIndex];
    if (!frog) return;
    this.audioManager.playFrogNote(FROG_FREQUENCIES[frogIndex]);
    this.emitRipple(frog);
    this.tweens.add({
      targets: frog,
      scaleX: motionScale(BOUNCE_SCALE, BOUNCE_REDUCED_SCALE),
      scaleY: motionScale(BOUNCE_SCALE, BOUNCE_REDUCED_SCALE),
      duration: motionDuration(BOUNCE_DURATION, BOUNCE_REDUCED_DURATION),
      yoyo: true,
    });
  }

  /** Emits an expanding ripple ring around the frog (self-cleaning). */
  private emitRipple(frog: Phaser.GameObjects.Image): void {
    const ripple = this.add.graphics();
    ripple.setPosition(frog.x, frog.y);
    ripple.lineStyle(RIPPLE_WIDTH, RIPPLE_COLOR, RIPPLE_ALPHA);
    ripple.strokeCircle(0, 0, RIPPLE_RADIUS);

    this.tweens.add({
      targets: ripple,
      alpha: 0,
      scaleX: motionScale(RIPPLE_GROW_SCALE, RIPPLE_GROW_REDUCED_SCALE),
      scaleY: motionScale(RIPPLE_GROW_SCALE, RIPPLE_GROW_REDUCED_SCALE),
      duration: motionDuration(RIPPLE_DURATION, RIPPLE_REDUCED_DURATION),
      ease: "Sine.out",
      onComplete: () => {
        ripple.destroy();
      },
    });
  }

  /**
   * Handles a child's tap on a frog. If input is locked (during playback
   * or replay), the tap is ignored. Otherwise, the frog's note plays,
   * the input is validated, and correct/wrong handling follows.
   */
  private handleFrogTap(frogIndex: number): void {
    // A tap landing while a demo plays is the demo's tap, never a scored
    // answer; the first real tap closes the silent-autoplay gate.
    if (this.watchMeDemo?.tryConsumeTap()) return;
    if (this.inputLocked) return;
    this.watchMeDemo?.notifyFirstAnswerGiven();

    this.animateFrog(frogIndex);

    const result = validateInput(this.sequence, this.inputIndex, frogIndex);
    if (result.correct) {
      this.inputIndex = result.nextIndex;
      if (isRoundComplete(this.sequence, this.inputIndex)) {
        this.handleRoundSuccess();
      }
    } else {
      this.inputIndex = result.nextIndex;
      this.reactWrong();
      this.playSequence();
    }
  }

  /**
   * Handles round success: fills the next progress dot, then either triggers
   * completion (if the sequence reached WIN_TARGET) or grows the sequence by
   * one note and auto-plays the next round.
   */
  private handleRoundSuccess(): void {
    this.audioManager.playCorrect();
    this.recordCorrect();
    this.mascot?.cheer();

    if (this.roundCount < this.progressDots.length) {
      this.fillProgressDot(this.roundCount);
    }
    this.roundCount++;

    if (isWin(this.sequence.length, this.winTarget)) {
      this.completeGame("musical-memory");
    } else {
      this.sequence = appendNote(this.sequence, this.rng);
      this.inputIndex = 0;
      this.playSequence();
    }
  }

  /** Handles a tap on the replay button: re-plays the current sequence. */
  private handleReplay(): void {
    if (this.inputLocked) return;
    // A re-listen restarts the pattern, so input must start at the first note.
    this.inputIndex = 0;
    this.playSequence();
  }
}
