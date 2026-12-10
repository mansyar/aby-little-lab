import type Phaser from "phaser";
import { isSpeechSupported, speakSentence } from "../utils/speech";
import { getSettings } from "../utils/storage";
import { textStyle } from "../utils/typography";
import { SpeakerButton } from "./SpeakerButton";

/** Prompt font size (px); small beside the child's round UI. */
const PROMPT_FONT_SIZE = "22px";

/** Prompt colour (--outline token, shared with the round narrator). */
const PROMPT_COLOR = "#2d3748";

/** Default wrap width of the prompt line (px). */
const DEFAULT_WRAP_WIDTH = 560;

/** Clear space between the wrapped prompt and its speaker glyph (px). */
const GLYPH_GAP = 36;

/** Distance from the bottom edge when no explicit y is configured (px). */
const BOTTOM_MARGIN = 44;

export interface CoPlayPromptStripOptions {
  /** Centre x of the prompt line (px); defaults to the camera centre. */
  readonly x?: number;
  /** Centre y of the prompt line and glyph (px); defaults near the bottom edge. */
  readonly y?: number;
  /** Wrap width of the prompt line (px); the glyph sits clear of it. */
  readonly wrapWidth?: number;
}

/**
 * A quiet, grown-up-facing prompt strip shown after a round completes.
 *
 * The strip carries one short co-play prompt for the adult beside the child:
 * written text plus a tap-to-hear speaker glyph. It is never auto-spoken —
 * showing a prompt only paints it — and the glyph honours the sound settings
 * exactly like narration replay: with sound off the tap stays silent, and
 * with no voice available it stays silent too, while the text remains.
 *
 * The strip simply appears (no tween), so reduced-motion handling needs
 * nothing extra, and it owns no input beyond the glyph: the child's normal
 * round progression dismisses it when the next round renders.
 */
export class CoPlayPromptStrip {
  private readonly scene: Phaser.Scene;
  private readonly x: number;
  private readonly y: number;
  private readonly wrapWidth: number;
  private readonly promptText: Phaser.GameObjects.Text;

  /** Speaker glyph for the currently shown prompt; created lazily on show. */
  private speaker?: SpeakerButton;

  /** The prompt on screen; empty while hidden. */
  private currentPrompt = "";

  /** True while a prompt is on screen. */
  private visible = false;

  /** True once destroyed; a destroyed strip never reappears. */
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: CoPlayPromptStripOptions = {}) {
    this.scene = scene;
    this.x = options.x ?? scene.cameras.main.centerX;
    this.y = options.y ?? scene.cameras.main.height - BOTTOM_MARGIN;
    this.wrapWidth = options.wrapWidth ?? DEFAULT_WRAP_WIDTH;
    this.promptText = scene.add
      .text(
        this.x,
        this.y,
        "",
        textStyle({
          fontSize: PROMPT_FONT_SIZE,
          color: PROMPT_COLOR,
          align: "center",
          wordWrap: { width: this.wrapWidth },
        }),
      )
      .setOrigin(0.5)
      .setVisible(false);
  }

  /** True while a prompt is on screen. */
  get isVisible(): boolean {
    return this.visible;
  }

  /** The prompt currently on screen; empty while hidden. */
  get prompt(): string {
    return this.currentPrompt;
  }

  /**
   * Paints a prompt for the grown-up. Never speaks: hearing it is always the
   * grown-up's own tap on the glyph, mirroring narration replay.
   */
  show(prompt: string): void {
    if (this.destroyed) return;
    this.currentPrompt = prompt;
    this.visible = true;
    this.promptText.setText(prompt);
    this.promptText.setVisible(true);
    this.speaker?.destroy();
    this.speaker = new SpeakerButton(this.scene, this.x + this.wrapWidth / 2 + GLYPH_GAP, this.y, {
      muted: !getSettings().sfxEnabled,
      onSpeak: () => this.handleSpeak(),
    });
  }

  /** Dismisses the prompt and its glyph, e.g. as the next round renders. */
  hide(): void {
    this.currentPrompt = "";
    this.visible = false;
    this.promptText.setVisible(false);
    this.speaker?.destroy();
    this.speaker = undefined;
  }

  /** Releases the text, the glyph and its speech-lifecycle subscription. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.hide();
    this.promptText.destroy();
  }

  /** Speaks the shown prompt on tap, honouring sound settings and voice availability. */
  private handleSpeak(): void {
    if (this.destroyed || this.currentPrompt === "" || !isSpeechSupported()) {
      return;
    }
    speakSentence(this.currentPrompt, getSettings().sfxEnabled);
  }
}
