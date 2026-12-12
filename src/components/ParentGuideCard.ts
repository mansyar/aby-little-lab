import type Phaser from "phaser";
import type { VoiceAvailability } from "../audio/voiceAvailability";
import type { E2EParentGuideState } from "../game/e2eBridgeTypes";
import { attachPressFeedback } from "../utils/pressFeedback";
import { textStyle } from "../utils/typography";
import { centredHitArea, OUTLINE_COLOR, PANEL_COLOR } from "./settings/primitives";

/** Plain-language gesture instruction (mirrors the `parental-lock` help topic). */
const GESTURE_LINE = "Hold Settings for three seconds to open parent settings.";
/** Guide label: plain language, opens Settings → Help at the parental-lock topic. */
const GUIDE_LABEL = "Open parent guide";
/** Dismiss label: plain, no confirmation, one tap/keypress. */
const DISMISS_LABEL = "Got it";
const TEXT_COLOR = "#2d3748";
const PRIMARY_COLOR = "#2b6cb0";
const WARN_COLOR = "#9b2c2c";
const GUIDE_WIDTH = 248;
const GUIDE_HEIGHT = 64;
const DISMISS_WIDTH = 160;
const DISMISS_HEIGHT = 64;
/** Dismiss-only layout (no guide button) keeps the original centred 200×72 hit. */
const SOLO_DISMISS_WIDTH = 200;
const SOLO_DISMISS_HEIGHT = 72;

export interface ParentGuideCardOptions {
  /** Card centre, in canvas space. */
  x: number;
  y: number;
  width?: number;
  height?: number;
  voiceStatus: VoiceAvailability;
  /** Human-readable label of the selected voice, when one is installed. */
  selectedVoiceLabel?: string;
  /**
   * When given, an "Open parent guide" button is drawn beside dismiss; pressing
   * it fires this once. Callers open Settings → Help at `parental-lock` (AC-6).
   */
  onOpenGuide?: () => void;
  onDismiss: () => void;
}

/**
 * The voice line for a given availability, in plain parent language. Exported
 * so the Settings status line (FR-6) draws the same copy as the card notice.
 */
export function voiceLineFor(status: VoiceAvailability, selectedVoiceLabel?: string): string {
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

type FocusTarget = "guide" | "dismiss";

/**
 * First-run parent guide card: teaches the hold-to-open Settings gesture,
 * reports the current TTS voice state (the unset-voice notice slot), and —
 * when `onOpenGuide` is supplied — offers an "Open parent guide" button that
 * deep-links to Settings → Help (`parental-lock`). Shown on the Hub until the
 * parent has seen it (dismiss, or a first Settings open, marks it seen), and
 * once more inside Settings on that first open. The panel is an interactive
 * sink (created before the controls, so they stay topmost): a tap anywhere
 * on it activates nothing beneath; only the labelled guide/dismiss controls
 * and keyboard focus act.
 *
 * Accessibility (AC-10/NFR-3): both controls are pointer/touch tappable and
 * keyboard-focusable (Tab cycles focus across the controls, Enter/Space
 * activates the focused one, Esc unfocuses). Neither control takes focus on
 * creation and nothing animates focus changes.
 */
export class ParentGuideCard {
  private readonly scene: Phaser.Scene;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly onDismiss: () => void;
  private readonly onOpenGuide: (() => void) | null;
  private readonly guideButton: Phaser.GameObjects.Text | null;
  private readonly dismissButton: Phaser.GameObjects.Text;
  private readonly voiceLineText: Phaser.GameObjects.Text;
  /** Canvas-space centres of the controls, recorded at layout time. */
  private readonly guideCentre: { x: number; y: number } | null;
  private readonly dismissCentre: { x: number; y: number };
  private voiceLine: string;
  private focusedControl: FocusTarget | null = null;
  private dismissed = false;
  private guideOpened = false;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: ParentGuideCardOptions) {
    this.scene = scene;
    this.onDismiss = options.onDismiss;
    this.onOpenGuide = options.onOpenGuide ?? null;
    const width = options.width ?? 560;
    const hasGuide = this.onOpenGuide !== null;
    const height = options.height ?? (hasGuide ? 240 : 132);
    const { x, y } = options;

    const panel = scene.add
      .rectangle(x, y, width, height, PANEL_COLOR)
      .setStrokeStyle(4, OUTLINE_COLOR);
    this.objects.push(panel);
    // The panel is a tap sink: it covers Hub tiles and chips, so a tap on the
    // bare panel must land here and activate nothing beneath. Created before
    // the controls, so they stay topmost. The handlers intentionally do
    // nothing — being the topmost interactive object at the point is the guard.
    panel.setInteractive();
    panel.on("pointerdown", () => {
      // Sink: swallow the press.
    });
    panel.on("pointerup", () => {
      // Sink: swallow the release.
    });

    const gesture = scene.add
      .text(
        x,
        // Guide layout puts the controls first (top), then the copy; the
        // dismiss-only Settings layout keeps copy first, controls last.
        hasGuide ? y - height / 2 + 135 : y - height / 2 + 24,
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
        hasGuide ? y - height / 2 + 199 : y + 8,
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

    // On the Hub the controls sit between the group-chip row (centres at
    // y=66) and the toast dismiss buttons and first tile row (centres at
    // y=140 and y=166): a tap aimed at any of those centres must never land
    // on a card control instead. The Settings instance has no Hub controls
    // beneath it and keeps the controls at the panel bottom.
    const buttonY = hasGuide ? y - height / 2 + 99 : y + height / 2 - 30;
    if (hasGuide) {
      // Two labelled controls share one row: guide left, dismiss right.
      const guideX = x - 84;
      const guide = scene.add
        .text(
          guideX,
          buttonY,
          GUIDE_LABEL,
          textStyle({
            color: PRIMARY_COLOR,
            fontSize: "24px",
          }),
        )
        .setOrigin(0.5);
      guide.setInteractive(centredHitArea(GUIDE_WIDTH, GUIDE_HEIGHT));
      guide.on("pointerdown", () => this.openGuide());
      attachPressFeedback(guide);
      this.guideButton = guide;
      this.guideCentre = { x: guideX, y: buttonY };
      this.objects.push(guide);
    } else {
      this.guideButton = null;
      this.guideCentre = null;
    }

    const dismissX = hasGuide ? x + 132 : x;
    const dismiss = scene.add
      .text(
        dismissX,
        buttonY,
        DISMISS_LABEL,
        textStyle({
          color: PRIMARY_COLOR,
          fontSize: "24px",
        }),
      )
      .setOrigin(0.5);
    dismiss.setInteractive(
      centredHitArea(
        hasGuide ? DISMISS_WIDTH : SOLO_DISMISS_WIDTH,
        hasGuide ? DISMISS_HEIGHT : SOLO_DISMISS_HEIGHT,
      ),
    );
    dismiss.on("pointerdown", () => this.dismiss());
    attachPressFeedback(dismiss);
    this.dismissButton = dismiss;
    this.dismissCentre = { x: dismissX, y: buttonY };
    this.objects.push(dismiss);

    const keyboard = scene.input?.keyboard;
    keyboard?.on("keydown-TAB", this.handleTab);
    keyboard?.on("keydown-ENTER", this.handleActivate);
    keyboard?.on("keydown-SPACE", this.handleActivate);
    keyboard?.on("keydown-ESC", this.handleEscape);
  }

  /** The voice line as currently drawn (the unset-voice notice when unavailable). */
  currentVoiceLine(): string {
    return this.voiceLine;
  }

  /** Canvas-space centre of the dismiss control. */
  dismissPoint(): { x: number; y: number } {
    return this.dismissCentre;
  }

  /** Canvas-space centre of the guide control, or `null` when it is not drawn. */
  guidePoint(): { x: number; y: number } | null {
    return this.guideCentre;
  }

  /** Whether any control currently holds keyboard focus. */
  hasKeyboardFocus(): boolean {
    return this.focusedControl !== null;
  }

  /** Bridge state for e2e journeys: copy plus tappable control centres. */
  e2eState(): E2EParentGuideState {
    return {
      gesture: GESTURE_LINE,
      voiceLine: this.voiceLine,
      guideButton: this.guideCentre,
      dismissButton: this.dismissCentre,
    };
  }

  /** Swaps the voice line in place; called whenever availability flips live. */
  updateVoiceStatus(status: VoiceAvailability, selectedVoiceLabel?: string): void {
    if (this.destroyed) return;
    this.voiceLine = voiceLineFor(status, selectedVoiceLabel);
    this.voiceLineText.setText(this.voiceLine);
    this.voiceLineText.setColor(status === "unavailable" ? WARN_COLOR : TEXT_COLOR);
  }

  /** Fires the guide callback exactly once; the caller opens Settings → Help. */
  openGuide(): void {
    if (this.destroyed || this.guideOpened || this.onOpenGuide === null) {
      return;
    }
    this.guideOpened = true;
    this.onOpenGuide();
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
    const order: FocusTarget[] = this.guideButton === null ? ["dismiss"] : ["guide", "dismiss"];
    const current = this.focusedControl === null ? -1 : order.indexOf(this.focusedControl);
    this.setFocusedControl(order[(current + 1) % order.length] ?? null);
  };

  private handleActivate = (): void => {
    if (this.destroyed || this.focusedControl === null) return;
    if (this.focusedControl === "guide") {
      this.openGuide();
    } else {
      this.dismiss();
    }
  };

  private handleEscape = (): void => {
    if (this.destroyed) return;
    this.setFocusedControl(null);
  };

  /** Static focus indication only: colour changes, never focus theft or motion. */
  private setFocusedControl(control: FocusTarget | null): void {
    this.focusedControl = control;
    this.guideButton?.setColor(control === "guide" ? TEXT_COLOR : PRIMARY_COLOR);
    this.dismissButton.setColor(control === "dismiss" ? TEXT_COLOR : PRIMARY_COLOR);
  }
}
