import type Phaser from "phaser";
import type { VoiceAvailability } from "../audio/voiceAvailability";
import { attachPressFeedback } from "../utils/pressFeedback";
import { textStyle } from "../utils/typography";
import { centredHitArea, OUTLINE_COLOR, PANEL_COLOR } from "./settings/primitives";

/** Plain-language gesture instruction (mirrors the `parental-lock` help topic). */
const GESTURE_LINE = "Hold Settings for three seconds to open parent settings.";
/** Dismiss label: plain, no confirmation, one tap/keypress. */
const DISMISS_LABEL = "Got it";
const TEXT_COLOR = "#2d3748";
const PRIMARY_COLOR = "#2b6cb0";
const WARN_COLOR = "#9b2c2c";
const DISMISS_WIDTH = 200;
const DISMISS_HEIGHT = 72;

export interface ParentGuideCardOptions {
  /** Card centre, in canvas space. */
  x: number;
  y: number;
  width?: number;
  height?: number;
  voiceStatus: VoiceAvailability;
  /** Human-readable label of the selected voice, when one is installed. */
  selectedVoiceLabel?: string;
  onDismiss: () => void;
}

/** The voice line for a given availability, in plain parent language. */
function voiceLineFor(status: VoiceAvailability, selectedVoiceLabel?: string): string {
  switch (status) {
    case "available":
      return selectedVoiceLabel
        ? `Voice: ${selectedVoiceLabel}`
        : "A voice is ready to read aloud.";
    case "pending":
      return "Checking for a voice…";
    case "unavailable":
      return "No voice is available yet, so stories can't be read aloud.";
  }
}

/**
 * First-run parent guide card: teaches the hold-to-open Settings gesture and
 * reports the current TTS voice state. Shown on the Hub until the parent has
 * seen it (dismiss, or a first Settings open, marks it seen), and once more
 * inside Settings on that first open. Never blocks play: the panel and texts
 * are non-interactive except the dismiss control.
 *
 * Accessibility (AC-10): the dismiss control is pointer/touch tappable and
 * keyboard-focusable (Tab focuses it, Enter/Space activates, Esc unfocuses).
 * It never takes focus on creation and nothing animates focus changes.
 */
export class ParentGuideCard {
  private readonly scene: Phaser.Scene;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly onDismiss: () => void;
  private readonly dismissButton: Phaser.GameObjects.Text;
  private readonly voiceLineText: Phaser.GameObjects.Text;
  /** Canvas-space centre of the dismiss control, recorded at layout time. */
  private readonly dismissCentre: { x: number; y: number };
  private voiceLine: string;
  private focused = false;
  private dismissed = false;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: ParentGuideCardOptions) {
    this.scene = scene;
    this.onDismiss = options.onDismiss;
    const width = options.width ?? 560;
    const height = options.height ?? 132;
    const { x, y } = options;

    const panel = scene.add
      .rectangle(x, y, width, height, PANEL_COLOR)
      .setStrokeStyle(4, OUTLINE_COLOR);
    this.objects.push(panel);

    const gesture = scene.add
      .text(
        x,
        y - height / 2 + 24,
        GESTURE_LINE,
        textStyle({
          color: TEXT_COLOR,
          fontSize: "24px",
          align: "center",
          wordWrap: { width: width - 32 },
        }),
      )
      .setOrigin(0.5, 0);
    this.objects.push(gesture);

    this.voiceLine = voiceLineFor(options.voiceStatus, options.selectedVoiceLabel);
    const voiceText = scene.add
      .text(
        x,
        y + 8,
        this.voiceLine,
        textStyle({
          color: options.voiceStatus === "unavailable" ? WARN_COLOR : TEXT_COLOR,
          fontSize: "22px",
          align: "center",
          wordWrap: { width: width - 32 },
        }),
      )
      .setOrigin(0.5, 0);
    this.voiceLineText = voiceText;
    this.objects.push(voiceText);

    const dismissX = x;
    const dismissY = y + height / 2 - 26;
    const dismiss = scene.add
      .text(
        dismissX,
        dismissY,
        DISMISS_LABEL,
        textStyle({
          color: PRIMARY_COLOR,
          fontSize: "24px",
        }),
      )
      .setOrigin(0.5);
    dismiss.setInteractive(centredHitArea(DISMISS_WIDTH, DISMISS_HEIGHT));
    dismiss.on("pointerdown", () => this.dismiss());
    attachPressFeedback(dismiss);
    this.dismissButton = dismiss;
    this.dismissCentre = { x: dismissX, y: dismissY };
    this.objects.push(dismiss);

    const keyboard = scene.input?.keyboard;
    keyboard?.on("keydown-TAB", this.handleTab);
    keyboard?.on("keydown-ENTER", this.handleActivate);
    keyboard?.on("keydown-SPACE", this.handleActivate);
    keyboard?.on("keydown-ESC", this.handleEscape);
  }

  /** The voice line as currently drawn. */
  currentVoiceLine(): string {
    return this.voiceLine;
  }

  /** Canvas-space centre of the dismiss control. */
  dismissPoint(): { x: number; y: number } {
    return this.dismissCentre;
  }

  /** Whether the dismiss control currently holds keyboard focus. */
  hasKeyboardFocus(): boolean {
    return this.focused;
  }

  /** Swaps the voice line in place; called whenever availability flips live. */
  updateVoiceStatus(status: VoiceAvailability, selectedVoiceLabel?: string): void {
    if (this.destroyed) return;
    this.voiceLine = voiceLineFor(status, selectedVoiceLabel);
    this.voiceLineText.setText(this.voiceLine);
    this.voiceLineText.setColor(status === "unavailable" ? WARN_COLOR : TEXT_COLOR);
  }

  /** Fires the dismiss callback exactly once; the caller destroys the card. */
  dismiss(): void {
    if (this.destroyed || this.dismissed) return;
    this.dismissed = true;
    this.onDismiss();
  }

  /** Detaches keyboard handlers and destroys every display object. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    const keyboard = this.scene.input?.keyboard;
    keyboard?.off("keydown-TAB", this.handleTab);
    keyboard?.off("keydown-ENTER", this.handleActivate);
    keyboard?.off("keydown-SPACE", this.handleActivate);
    keyboard?.off("keydown-ESC", this.handleEscape);
    for (const object of this.objects) object.destroy();
    this.objects.length = 0;
  }

  private handleTab = (): void => {
    if (this.destroyed) return;
    this.setFocused(true);
  };

  private handleActivate = (): void => {
    if (this.destroyed || !this.focused) return;
    this.dismiss();
  };

  private handleEscape = (): void => {
    if (this.destroyed) return;
    this.setFocused(false);
  };

  /** Static focus indication only: a colour change, never focus theft or motion. */
  private setFocused(focused: boolean): void {
    this.focused = focused;
    this.dismissButton.setColor(focused ? TEXT_COLOR : PRIMARY_COLOR);
  }
}
