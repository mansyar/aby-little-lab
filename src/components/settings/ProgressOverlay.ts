import type Phaser from "phaser";
import { bandShiftFor } from "../../game/adaptiveLogic";
import { summariseAdaptiveSpread } from "../../game/adaptiveSummary";
import type { E2EProgressState } from "../../game/e2eBridge";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import { deriveInsightsGuidance } from "../../game/insightsGuidance";
import { summariseInsights } from "../../game/insightsSummary";
import { PROFILE_AVATAR_TEXTURES } from "../../game/profileLogic";
import {
  formatAccuracyPercent,
  getAccuracy,
  isMastered,
  relativeLastPlayed,
} from "../../game/progressLogic";
import type { GameId } from "../../types";
import { attachPressFeedback } from "../../utils/pressFeedback";
import { getActiveProfile, getProfiles, getProgress, getSettings } from "../../utils/storage";
import { displayScale } from "../../utils/textureTiers";
import { textStyle } from "../../utils/typography";
import {
  AVATAR_TEXTURE_SIZE,
  BACKDROP_COLOR,
  centredHitArea,
  DISABLED_COLOR,
  type ObjectBucket,
  OUTLINE_COLOR,
  OVERLAY_ALPHA,
  PANEL_COLOR,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  PRIMARY_COLOR,
  TOGGLE_HEIGHT,
} from "./primitives";
import { ACCURACY_FILL_COLOR, drawActivityStrip } from "./progressActivity";
import { bandLabel } from "./progressBand";
import { drawStickerAlbumPage } from "./stickerAlbum";

/** Mastery badge shown next to games with at least 3 wins. */
const MASTERY_STAR = "★";
/** Outline ring behind the viewed profile chip in Learning Progress. */
const VIEWED_RING_SIZE = 80;
/** Game rows shown per page in the Learning Progress overlay. */
const PROGRESS_PAGE_SIZE = 6;
/** Pages the Overview occupies ahead of the per-game pages. */
const OVERVIEW_PAGES = 1;
/** Vertical pitch between progress rows (two text lines each). */
const PROGRESS_ROW_PITCH = 56;
/** Center-relative Y of the first progress row. */
const PROGRESS_ROW_START_Y = -150;
/** Center-relative Y of the first Overview statement: the top of the row band. */
const OVERVIEW_LINE_START_Y = PROGRESS_ROW_START_Y;
/** Pitch between the four Overview blocks: three 24px wrapped lines stand 72px tall, so 78 keeps every block clear of the next and the fourth clear of the page counter. */
const OVERVIEW_LINE_PITCH = 78;
/** Width an Overview statement wraps inside: the 480px panel less a 20px margin each side. */
const OVERVIEW_TEXT_WIDTH = 430;
/** Track color for the per-game accuracy bar. */
const ACCURACY_TRACK_COLOR = 0xe8e0d0;

/**
 * One Learning Progress row per registry entry, in Hub order: the label and
 * tile icon are the game's own, so a new game gets its row without an edit
 * here. Paging below stays fixed at `PROGRESS_PAGE_SIZE` rows per page.
 */
const PROGRESS_ROWS: ReadonlyArray<{ gameId: GameId; label: string; tileKey: string }> =
  GAME_REGISTRY.map(({ gameId, label, tileKey }) => ({ gameId, label, tileKey }));

export interface ProgressOverlayDeps {
  scene: Phaser.Scene;
  /** Shared overlay lifecycle bucket (Progress/Profiles/iOS/reset modal). */
  overlayObjects: ObjectBucket;
}

/**
 * The Learning Progress overlay: per-profile chips, an Overview page (the three
 * insight statements, one guidance line and the 7-day activity strip), then
 * rows (plays, accuracy bar + %, mastery star, last played). Read-only:
 * switching the viewed profile never changes the active profile.
 */
/**
 * The looks a game's stats line carries, or an empty string when it has none.
 *
 * A game that records search taps (Fix-It Machine) shows them as their own
 * number, so a parent sees the looking rather than reading it as failing. Games
 * without probes render exactly the line they did before.
 */
function probesText(progress: Parameters<typeof getAccuracy>[0]): string {
  const looks = progress?.probes ?? 0;
  return looks > 0 ? `${looks} ${looks === 1 ? "look" : "looks"} · ` : "";
}

export class ProgressOverlay {
  private readonly deps: ProgressOverlayDeps;
  private page = 0;
  private viewedId: string | null = null;
  /** Whether the overlay is on screen; false before the first open and after a close. */
  private visible = false;
  /** The page total the current render printed. */
  private pageCount = 0;
  /** The Overview statements this render created, in creation order. */
  private pageLines: string[] = [];
  /** Live screen points of the two page chevrons, from the current render. */
  private chevrons: {
    prev: { x: number; y: number } | null;
    next: { x: number; y: number } | null;
  } = { prev: null, next: null };

  constructor(deps: ProgressOverlayDeps) {
    this.deps = deps;
  }

  /** Opens (or resets) the overlay on the Overview page for the active profile. */
  open(): void {
    this.close();
    this.page = 0;
    this.viewedId = getActiveProfile().id;
    this.render();
  }

  /** Destroys the Learning Progress overlay (not the panel). */
  close(): void {
    for (const object of this.deps.overlayObjects) object.destroy();
    this.deps.overlayObjects.length = 0;
    this.visible = false;
    this.pageLines = [];
    this.chevrons = { prev: null, next: null };
  }

  /**
   * The overlay as it is drawn right now, for the browser suite, or null when
   * it is closed.
   *
   * `lines` is the array filled while the text objects were created, and the
   * chevron points are the drawn objects' own centres, so nothing here is a
   * second derivation of what the page shows.
   */
  e2eState(): E2EProgressState | null {
    if (!this.visible) return null;
    const { prev, next } = this.chevrons;
    return {
      page: this.page,
      pageCount: this.pageCount,
      lines: this.pageLines,
      prev: prev ?? { x: 0, y: 0 },
      next: next ?? { x: 0, y: 0 },
    };
  }

  /** Renders (or re-renders) the Learning Progress overlay content. */
  private render(): void {
    this.close();
    const { scene } = this.deps;
    const { width, height } = scene.cameras.main;
    const centerX = width / 2;
    const centerY = height / 2;
    const viewedId = this.viewedId ?? getActiveProfile().id;
    const progress = getProgress(viewedId);
    const profiles = getProfiles();
    // The Overview follows the viewed profile, not the active one; the summary
    // and guidance are derived once per render so the page never recomputes them.
    const viewedProfile = profiles.find((profile) => profile.id === viewedId) ?? getActiveProfile();
    const now = new Date();
    const summary = summariseInsights(viewedProfile, now);
    const guidanceLine = deriveInsightsGuidance(progress, now).line;
    // The Overview note reports the viewed profile's current band spread. Both
    // inputs are explicit so this never falls back to the active profile.
    const adaptiveEnabled = getSettings().adaptiveDifficulty;
    const spreadLine = summariseAdaptiveSpread(progress, adaptiveEnabled).line;

    const backdrop = scene.add
      .rectangle(centerX, centerY, width, height, BACKDROP_COLOR, OVERLAY_ALPHA)
      .setInteractive();
    backdrop.on("pointerdown", () => this.close());
    this.deps.overlayObjects.push(backdrop);
    const panel = scene.add
      .rectangle(centerX, centerY, PANEL_WIDTH, PANEL_HEIGHT, PANEL_COLOR)
      .setStrokeStyle(4, OUTLINE_COLOR);
    this.deps.overlayObjects.push(panel);
    this.deps.overlayObjects.push(
      scene.add
        .text(
          centerX,
          centerY - 250,
          "Learning Progress",
          textStyle({ color: "#2d3748", fontSize: "36px" }),
        )
        .setOrigin(0.5),
    );

    const close = scene.add
      .text(
        centerX + PANEL_WIDTH / 2 - 32,
        centerY - 250,
        "X",
        textStyle({ color: "#2d3748", fontSize: "32px" }),
      )
      .setOrigin(0.5);
    // Custom hit areas are tested in the engine frame: InputManager adds the
    // displayOrigin before the callback, so centredHitArea cancels it and the
    // band lands on the drawn glyph.
    close.setInteractive(centredHitArea(TOGGLE_HEIGHT, TOGGLE_HEIGHT));
    close.on("pointerdown", () => this.close());
    this.deps.overlayObjects.push(close);

    profiles.forEach((profile, index) => {
      const x = centerX + (index - (profiles.length - 1) / 2) * 56;
      // Persistent outline marks the profile being viewed (never color alone).
      if (profile.id === viewedId) {
        const ring = scene.add.rectangle(x, centerY - 195, VIEWED_RING_SIZE, VIEWED_RING_SIZE);
        ring.setStrokeStyle(4, OUTLINE_COLOR, 1);
        this.deps.overlayObjects.push(ring);
      }
      const chip = scene.add.image(x, centerY - 195, PROFILE_AVATAR_TEXTURES[profile.avatarId]);
      const chipScale = 64 / AVATAR_TEXTURE_SIZE;
      chip.setScale(chipScale);
      // Custom hit areas are tested in the image's LOCAL frame: the engine
      // transforms the tap with TransformXY, which divides it by the drawn
      // scale, so a 96px band on screen needs 96/chipScale local units here.
      // (displayOrigin — texture pixels — is cancelled by centredHitArea.)
      chip.setInteractive(centredHitArea(96 / chipScale, 96 / chipScale));
      chip.on("pointerdown", () => {
        if (profile.id !== viewedId) {
          this.viewedId = profile.id;
          this.render();
        }
      });
      attachPressFeedback(chip);
      this.deps.overlayObjects.push(chip);
    });

    // Page 0 is the Overview: the three statements plus the guidance line, one
    // text block each. They wrap to the panel width rather than shrink, so a
    // long strongest/hardest (or guidance) line still reads at the same size.
    if (this.page === 0) {
      [...summary.lines, guidanceLine].forEach((line, index) => {
        this.deps.overlayObjects.push(
          scene.add
            .text(
              centerX,
              centerY + OVERVIEW_LINE_START_Y + index * OVERVIEW_LINE_PITCH,
              line,
              textStyle({
                color: "#2d3748",
                fontSize: "24px",
                align: "center",
                wordWrap: { width: OVERVIEW_TEXT_WIDTH },
              }),
            )
            .setOrigin(0.5, 0),
        );
        // Recorded as drawn, not re-derived: the suite asserts the page it saw.
        this.pageLines.push(line);
      });
    }

    // Page 0 is the Overview; the per-game pages follow it, so the row window
    // is empty on the Overview and starts at row 0 on the first game page.
    const gamePage = this.page - OVERVIEW_PAGES;
    const pageStart = Math.max(0, gamePage * PROGRESS_PAGE_SIZE);
    const pageEnd =
      gamePage < 0 ? 0 : Math.min(pageStart + PROGRESS_PAGE_SIZE, PROGRESS_ROWS.length);
    for (let i = pageStart; i < pageEnd; i += 1) {
      const row = PROGRESS_ROWS[i];
      const y = centerY + PROGRESS_ROW_START_Y + (i - pageStart) * PROGRESS_ROW_PITCH;
      const game = progress[row.gameId];
      const accuracy = getAccuracy(game);
      // Read the viewed profile's window (game came from getProgress(viewedId));
      // getAdaptiveBandShift would read the active profile instead. The toggle
      // gates the readout exactly as it gates the child's playthrough shift.
      const shift = adaptiveEnabled ? bandShiftFor(game.recent) : 0;

      const icon = scene.add.image(centerX - 182, y, row.tileKey);
      // Tile icons rasterize at the icon tier, avatars at card tier — derive
      // this row's scale from its own key rather than the avatar constant.
      icon.setScale(displayScale(row.tileKey, 28));
      this.deps.overlayObjects.push(icon);

      const name = scene.add
        .text(
          centerX - 158,
          y,
          `${isMastered(game) ? `${MASTERY_STAR} ` : ""}${row.label}`,
          textStyle({
            color: "#2d3748",
            fontSize: "30px",
          }),
        )
        .setOrigin(0, 0.5);
      this.deps.overlayObjects.push(name);

      const masteryWords = summary.masteryWords[row.gameId];
      const stats = scene.add
        .text(
          centerX - 158,
          y + 26,
          `${game.plays} plays · ${formatAccuracyPercent(game)} · ${probesText(game)}${relativeLastPlayed(game.lastPlayedAt)}${bandLabel(shift)}${masteryWords ? ` · ${masteryWords}` : ""}`,
          textStyle({
            color: PRIMARY_COLOR,
            fontSize: "26px",
          }),
        )
        .setOrigin(0, 0.5);
      this.deps.overlayObjects.push(stats);

      const track = scene.add.rectangle(centerX + 130, y, 120, 10, ACCURACY_TRACK_COLOR);
      this.deps.overlayObjects.push(track);
      if (accuracy !== null) {
        const fill = scene.add.rectangle(
          centerX + 70 + (accuracy * 120) / 2,
          y,
          Math.max(2, Math.round(accuracy * 120)),
          10,
          ACCURACY_FILL_COLOR,
        );
        this.deps.overlayObjects.push(fill);
      }
    }

    const pageCount = OVERVIEW_PAGES + Math.ceil(PROGRESS_ROWS.length / PROGRESS_PAGE_SIZE) + 1;
    this.deps.overlayObjects.push(
      scene.add
        .text(
          centerX - 20,
          centerY + 175,
          `${this.page + 1} / ${pageCount}`,
          textStyle({
            color: DISABLED_COLOR,
            fontSize: "30px",
          }),
        )
        .setOrigin(0.5),
    );

    /**
     * Adds one explicit page-navigation chevron. The handler stays registered
     * at the bounds but no-ops, so the affordance never disappears while the
     * dimmed styling signals that the edge is reached.
     */
    const addPageChevron = (glyph: string, x: number, delta: number): void => {
      const enabled = delta < 0 ? this.page > 0 : this.page + 1 < pageCount;
      const chevron = scene.add
        .text(
          x,
          centerY + 175,
          glyph,
          textStyle({
            color: enabled ? PRIMARY_COLOR : DISABLED_COLOR,
            fontSize: "40px",
          }),
        )
        .setOrigin(0.5);
      // Same engine frame as the other text controls (comment above).
      chevron.setInteractive(centredHitArea(96, 96));
      chevron.on("pointerdown", () => {
        const nextPage = this.page + delta;
        if (nextPage < 0 || nextPage >= pageCount) return;
        this.page = nextPage;
        this.render();
      });
      attachPressFeedback(chevron);
      this.deps.overlayObjects.push(chevron);
      this.chevrons[delta < 0 ? "prev" : "next"] = { x, y: centerY + 175 };
    };
    addPageChevron("‹", centerX - 110, -1);
    addPageChevron("›", centerX + 110, 1);
    this.pageCount = pageCount;

    if (this.page === pageCount - 1) {
      drawStickerAlbumPage(this.deps, centerX, centerY, viewedProfile.stickers);
    }

    drawActivityStrip(
      { scene, overlayObjects: this.deps.overlayObjects },
      centerX,
      centerY,
      viewedProfile.activity,
    );

    // Parent-facing note: Overview shows the viewed spread; game pages stay static and textless.
    this.deps.overlayObjects.push(
      scene.add
        .text(
          centerX,
          centerY + 320,
          this.page === 0
            ? spreadLine
            : "Difficulty adapts to your kid's recent answers · disable in Settings",
          textStyle({
            color: DISABLED_COLOR,
            fontSize: "20px",
            // Wrap only the long Overview line; game pages keep the short copy unwrapped.
            ...(this.page === 0
              ? { align: "center", wordWrap: { width: OVERVIEW_TEXT_WIDTH } }
              : {}),
          }),
        )
        .setOrigin(0.5),
    );
    // Last, so the state a caller reads describes a render that finished.
    this.visible = true;
  }
}
