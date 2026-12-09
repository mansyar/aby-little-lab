import Phaser from "phaser";
import { AudioManager } from "../audio/AudioManager";
import { getVoiceAvailability, subscribeVoiceAvailability } from "../audio/voiceAvailability";
import { createGameLoadCue } from "../components/GameLoadCue";
import { ParentGuideCard } from "../components/ParentGuideCard";
import { ParentLock } from "../components/ParentLock";
import type { PlayTimeNudge } from "../components/PlayTimeIndicator";
import { ProfileChip } from "../components/ProfileChip";
import { PwaToasts } from "../components/PwaToasts";
import { SettingsPanel } from "../components/SettingsPanel";
import type { HelpTopicId } from "../components/settings/helpContent";
import { queueArtTexture } from "../game/art/registry";
import type {
  E2EHubGroups,
  E2EHubPlayTime,
  E2EHubToast,
  E2EParentGuideState,
  E2ERoundTarget,
  E2ESettingsState,
} from "../game/e2eBridge";
import { GAME_REGISTRY } from "../game/gameRegistry";
import { createArtResolver } from "../game/hub/artGroups";
import {
  createGameLaunch,
  type GameLaunchController,
  type GameLaunchCue,
} from "../game/hub/gameLaunch";
import { animateEntrance } from "../game/hub/gridLayout";
import { createHubAttract, type HubAttractController } from "../game/hub/hubAttract";
import {
  type HubE2EState,
  hubGroups as publishHubGroups,
  hubPlayTime as publishHubPlayTime,
  hubReady as publishHubReady,
  hubTiles as publishHubTiles,
  hubToast as publishHubToast,
  parentGuide as publishParentGuide,
  settings as publishSettings,
} from "../game/hub/hubE2E";
import {
  RIBBON_ICON_DISPLAY,
  RIBBON_ICON_Y_OFFSET,
  RIBBON_TILE_HEIGHT,
  RIBBON_TILE_SPACING,
  RIBBON_TILE_WIDTH,
  RIBBON_TOP,
  TILE_ICON_TEXTURE_SIZE,
} from "../game/hub/hubGridConstants";
import { createHubPrewarm, type HubPrewarmController } from "../game/hub/hubPrewarm";
import {
  createPlayTimeUi,
  isDocumentHidden,
  type PlayTimeUiController,
} from "../game/hub/playTimeUi";
import type { ArtKeyEntry } from "../game/hub/prewarm";
import { createReplayCue } from "../game/hub/replayCue";
import {
  applyTimeUpLock as dimTilesForTimeUp,
  restoreTiles as restoreDimmedTiles,
} from "../game/hub/timeUpDim";
import { todaysPicks } from "../game/hub/todaysPicks";
import { HubGrid } from "../game/hubGrid";
import { selectionSpokenName } from "../game/hubGroups";
import { GAME_TILES } from "../game/hubTiles";
import { endPlaySession, startPlaySession } from "../game/playTimeLogic";
import { availableVoiceOptions, DEFAULT_VOICE_LABEL } from "../game/voiceLogic";
import { isReducedMotion } from "../utils/motion";
import { attachPressFeedback } from "../utils/pressFeedback";
import { sceneEntrance, transitionToScene } from "../utils/sceneTransitions";
import { speakSentence, unlockSpeechForUserGesture } from "../utils/speech";
import {
  getActiveProfile,
  getPlayTime,
  getProgress,
  getSettings,
  hasSeenParentGuide,
  markParentGuideSeen,
  recordGamePlay,
  recordPlayTime,
} from "../utils/storage";
import { textStyle } from "../utils/typography";
import { loadSceneWithRetry, sceneLoaders } from "./sceneRegistry";

/** Hub scene: game-tile grid, sticker shelf and parental-gated settings. */
export class HubScene extends Phaser.Scene {
  private parentLock?: ParentLock;
  private settingsPanel?: SettingsPanel;
  /** First-run parent guide card, only while unseen; destroyed on seen/shutdown. */
  private parentGuideCard?: ParentGuideCard;
  /** Live voice-availability subscription feeding the guide card's voice line. */
  private unsubscribeParentGuideVoice?: () => void;
  /** The "Settings" label the hold is armed on; bridge reads its live centre. */
  protected settingsButton?: Phaser.GameObjects.Text;
  /** Game id whose sticker was just earned; highlighted on this visit. */
  private justEarned?: string;
  /** Idle attract, mascot and decor, owned by `hubAttract.ts`. */
  private readonly attract: HubAttractController;
  /** Lock flag, indicator, nudge and visibility hook, owned by `playTimeUi.ts`. */
  private readonly playTime: PlayTimeUiController;
  /** Profile chip + picker: active avatar, switch UI (top-left, kid-tappable). */
  private profileChip: ProfileChip;
  /** PWA lifecycle toast wiring (update/offline). */
  private pwaToasts: PwaToasts;
  /** Launch flow (single-flight flag, visit token, retry cue). */
  private readonly launcher: GameLaunchController;
  /** Prewarm orchestration: entry selection, gates and pass lifecycle. */
  private readonly prewarmer: HubPrewarmController;
  /** Lazily resolved game-art SVG through `artGroups.ts`. */
  private readonly artResolver = createArtResolver();
  /** Audio unlock/start closure captured from create() for tap handlers. */
  private startAudioFn: () => void = () => {};
  /** Tile-grid renderer: layouts, page dots, swipes and the sticker shelf. */
  private grid: HubGrid;
  /** Memory-only visit state, textless cue ring and selector-driven wiggle targets. */
  private readonly replayCue = createReplayCue({
    scene: this,
    getVisibleGames: () => this.grid.visibleGameEntries(),
    getProgress: () => getProgress(),
    // Read the active profile's sticker flags directly: the shelf already
    // calls hasSticker once per tile, and other suites count those calls.
    getEarnedGames: () =>
      GAME_REGISTRY.filter((game) => getActiveProfile().stickers[game.gameId].earned).map(
        (game) => game.gameId,
      ),
    setSpotlight: (gameId, slotIndex) => {
      this.grid.spotlightGameId = gameId;
      this.grid.spotlightSlotIndex = slotIndex;
    },
    recordGamePlay: (gameId) => recordGamePlay(gameId),
  });
  /** Today's-picks ribbon tiles currently on screen (hidden under a group filter). */
  private ribbonTiles: Phaser.GameObjects.Rectangle[] = [];
  /** Every ribbon object (tiles + icons) owned by the ribbon row. */
  private ribbonObjects: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super({ key: "Hub" });
    this.profileChip = new ProfileChip({
      scene: this,
      onOpen: () => {
        // The picker is front-most: no retry cue may survive behind it (FR-6).
        this.hideLoadCue();
        this.startAudioFn();
      },
      onSwitch: () => {
        // switchProfile has run: start this profile's visit empty and re-derive.
        this.replayCue.resetForProfile(getActiveProfile().id);
        this.grid.rerenderStickerShelf();
        this.syncRibbonRow(); // picks derive from the new profile's progress
        this.playTime.refreshPlayTimeState();
        this.attract.resetForVisit();
        this.attract.resetIdleAttract();
        this.restartPrewarm(); // prewarm order is recency-first per profile
      },
    });
    this.pwaToasts = new PwaToasts(this);
    this.attract = createHubAttract({
      scene: this,
      getAttractTargets: () => this.grid.attractTargets,
      pickAttractTargets: (count) => this.replayCue.pickAttractTargets(count),
      playIdleCall: () => AudioManager.getInstance().playIdleCall(),
      isReducedMotion: () => isReducedMotion(),
    });
    this.playTime = createPlayTimeUi({
      scene: this,
      applyTimeUpLock: () => {
        this.grid.applyTimeUpLock();
        // Ribbon tiles are not grid attract targets, so lock them explicitly.
        dimTilesForTimeUp(this.ribbonTiles);
      },
      restoreTiles: () => {
        this.grid.restoreTiles();
        restoreDimmedTiles(this.ribbonTiles);
      },
      waveMascot: () => this.attract.waveMascot(),
      syncPrewarm: () => this.syncPrewarm(),
      launchTile: (tileIndex) => transitionToScene(this, GAME_TILES[tileIndex].sceneKey),
    });
    this.grid = new HubGrid({
      scene: this,
      isTimeUp: () => this.playTime.isTimeUp(),
      activateTile: (tileIndex, tile) => this.activateTile(tileIndex, tile),
      onUserGesture: () => this.attract.resetIdleAttract(),
      gestureBlocked: () => Boolean(this.profileChip.isOpen() || this.settingsPanel?.e2eOpen()),
      onBoardChange: () => {
        this.hideLoadCue();
        this.replayCue.refreshCue();
        // Selection is already updated here: show/hide the ribbon to match.
        this.syncRibbonRow();
      },
      // Spoken, not written: `speakSentence` re-reads the SFX toggle each call (FR-8, D6).
      onSelectGroup: (selection) => {
        speakSentence(selectionSpokenName(selection), getSettings().sfxEnabled);
      },
    });
    this.launcher = createGameLaunch({
      tiles: GAME_TILES,
      loadScene: (sceneKey) => loadSceneWithRetry(this, sceneKey),
      cancelPrewarm: () => this.cancelPrewarm(),
      syncPrewarm: () => this.syncPrewarm(),
      isTimeUp: () => this.playTime.isTimeUp(),
      setNavLocked: (locked) => {
        this.grid.navLocked = locked;
      },
      startSession: (profileId) => startPlaySession(profileId),
      recordPlay: (gameId) => this.replayCue.recordPlay(gameId),
      getActiveProfileId: () => getActiveProfile().id,
      getPlayTime: () => getPlayTime(),
      transition: (sceneKey) => transitionToScene(this, sceneKey),
      showNudge: (tileIndex) => this.playTime.showPlayTimeNudge(tileIndex),
      createCue: () => createGameLoadCue(this),
      getFallbackCenter: () => ({
        x: this.cameras.main.width / 2,
        y: this.cameras.main.height / 2,
      }),
      startAudio: () => this.startAudioFn(),
    });
    this.prewarmer = createHubPrewarm({
      tiles: GAME_TILES,
      getSceneLoaders: () => sceneLoaders,
      getProgress,
      isTimeUp: () => this.playTime.isTimeUp(),
      isLaunching: () => this.launcher.isLaunching(),
      isHidden: () => isDocumentHidden(),
      resolveArtSvg: (entry) => this.resolveArtSvg(entry),
      isPresent: (key) => this.textures.exists(key),
      queueSvg: (entry, dataUri) =>
        queueArtTexture(this, entry.key, dataUri, { placeholderOnError: false }),
      onLoadSettled: (done) => {
        this.load.on("complete", done);
        this.load.on("loaderror", done);
      },
      offLoadSettled: (done) => {
        this.load.off("complete", done);
        this.load.off("loaderror", done);
      },
      startLoad: () => this.load.start(),
      delayStart: (ms, callback) => this.time.delayedCall(ms, callback),
    });
  }

  init(data?: { justEarned?: string }): void {
    this.justEarned = data?.justEarned;
  }

  create(): void {
    sceneEntrance(this);
    const reducedMotion = isReducedMotion();
    this.attract.resetForVisit();
    this.playTime.beginVisit();
    this.launcher.beginVisit(); // a launch in flight belongs to the previous visit
    this.cancelPrewarm(); // no prewarm pass carries across visits (NFR-6)
    this.grid.resetForVisit(); // Phaser reuses this instance; clear the tap guard
    this.grid.justEarned = this.justEarned;

    // Account for the play session that ended when the game scene returned.
    const ended = endPlaySession();
    if (ended) {
      recordPlayTime(ended.profileId, ended.minutes);
    }

    this.attract.createMascot(this.justEarned);

    if (!reducedMotion) {
      this.attract.createDecorations();
    }

    const startAudio = (): void => {
      // First gesture unlocks iOS/WebKit speech; silent TTS is dropped otherwise.
      unlockSpeechForUserGesture();
      const audio = AudioManager.getInstance();
      audio.resume();
      audio.playBGM();
    };
    this.startAudioFn = startAudio;

    // Derive the shelf spotlight before the board draws its stickers.
    this.replayCue.prepareVisit(getActiveProfile().id);
    // Phones get the paged 5x2 grid; a resize that flips mode rebuilds it.
    this.grid.hubPage = 0;
    this.grid.classifyViewport();
    if (this.grid.paged) {
      this.grid.createPageDots();
      this.grid.wireSwipeGestures();
      this.grid.buildPageGrid(0);
    } else {
      this.grid.buildWideGrid();
    }
    // Above the board: the silent Today's-picks ribbon, derived on this show.
    this.createRibbonRow();
    // The board is up, so visible tiles exist and the cue can be derived.
    this.replayCue.beginVisit();
    this.scale.on("resize", this.grid.handleViewportChange, this.grid);

    this.playTime.createPlayTimeIndicator();

    this.input.on("pointerdown", () => {
      // First interaction unlocks audio so the idle call is audible on a fresh load.
      unlockSpeechForUserGesture();
      AudioManager.getInstance().resume();
      this.attract.resetIdleAttract();
    });
    this.attract.scheduleIdleAttract();
    // Armed post-entrance, not inside `sceneEntrance`: imports use idle slots (NFR-2).
    this.syncPrewarm();

    const settingsButton = this.add.text(
      this.cameras.main.width - 20,
      20,
      "Settings",
      textStyle({
        fontSize: "18px",
        color: "#2d3748",
      }),
    );
    settingsButton.setOrigin(1, 0);
    this.settingsButton = settingsButton;
    settingsButton.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(0, 0, 96, 96),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
    });

    this.parentLock = new ParentLock({
      scene: this,
      target: settingsButton,
      onSuccess: () => this.openSettingsPanel(),
      onFailure: () => {
        // No action needed on failure.
      },
    });
    attachPressFeedback(settingsButton);
    settingsButton.on("pointerdown", startAudio);

    this.profileChip.create();

    // The guide card is created before the toasts are wired: both sit
    // top-centre, and the engine's hit test prefers the later-created
    // interactive object. Creating the card first means a toast shown by
    // wire() (or any later event) is created after it, so the toast's
    // dismiss button stays tappable where the two overlap; creating the
    // card after wire() shadowed it on return visits.
    this.createParentGuideCard();

    this.pwaToasts.wire();

    this.events.on("shutdown", () => {
      // End the visit first so a late `openGame` continuation stops early.
      this.launcher.endVisit();
      this.pwaToasts.destroy();
      this.destroyParentGuideCard();
      this.parentLock?.destroy();
      this.settingsPanel?.destroy();
      this.settingsPanel = undefined;
      this.settingsButton = undefined;
      this.profileChip.destroy();
      this.playTime.destroy();
      // A prewarm belongs to its visit: drop pending slots (FR-5).
      this.cancelPrewarm();
      this.attract.destroy();
      this.replayCue.destroy();
      this.destroyRibbonRow();
      this.grid.destroy();
      // Detach resize so an inactive scene cannot rebuild dead objects.
      this.scale?.off("resize", this.grid.handleViewportChange, this.grid);
    });

    // Registered after cleanup: this one only detaches the visibility hook.
    this.playTime.watchPlayTimeVisibility();
  }

  /**
   * Shows the first-run parent guide card while the guide is unseen. A storage
   * read that throws fails open (card hidden, play never blocked); a dismiss
   * write failure still removes the card for this visit.
   */
  private createParentGuideCard(): void {
    let seen: boolean;
    try {
      seen = hasSeenParentGuide();
    } catch {
      return;
    }
    if (seen) return;
    this.parentGuideCard = new ParentGuideCard(this, {
      x: this.cameras.main.width / 2,
      y: 124,
      voiceStatus: getVoiceAvailability(),
      selectedVoiceLabel: this.selectedVoiceLabel(),
      onOpenGuide: () => this.openSettingsPanel("parental-lock"),
      onDismiss: () => {
        try {
          markParentGuideSeen();
        } catch {
          // No stuck card: removal below happens whatever the write did.
        }
        this.destroyParentGuideCard();
      },
    });
    this.unsubscribeParentGuideVoice = subscribeVoiceAvailability((status) => {
      this.parentGuideCard?.updateVoiceStatus(status, this.selectedVoiceLabel());
    });
  }

  /** Removes the guide card and its live voice subscription, if present. */
  private destroyParentGuideCard(): void {
    this.unsubscribeParentGuideVoice?.();
    this.unsubscribeParentGuideVoice = undefined;
    this.parentGuideCard?.destroy();
    this.parentGuideCard = undefined;
  }

  /**
   * Opens Settings (hold gesture, or the guide card's "Open parent guide"),
   * optionally straight on a Help topic. Opening marks the guide seen, so the
   * Hub card is dropped; inside Settings the card may show once while unseen.
   */
  private openSettingsPanel(topicId?: HelpTopicId): void {
    // Settings owns the screen: drop the retry cue (FR-6).
    this.hideLoadCue();
    this.destroyParentGuideCard();
    this.settingsPanel?.destroy();
    this.settingsPanel = new SettingsPanel(this, undefined, () => {
      this.grid.rerenderStickerShelf();
      this.profileChip.refresh();
      this.playTime.refreshPlayTimeState();
    });
    if (topicId !== undefined) {
      this.settingsPanel.openHelp(topicId);
    }
  }

  /** Label of the stored voice preference, or the device default. */
  private selectedVoiceLabel(): string | undefined {
    try {
      const voices = window.speechSynthesis?.getVoices?.() ?? [];
      const options = availableVoiceOptions(voices);
      const stored = getSettings().preferredVoiceURI;
      return options.find((option) => option.voiceURI === stored)?.label ?? DEFAULT_VOICE_LABEL;
    } catch {
      return undefined;
    }
  }

  /** Delegates an approved tile tap to the extracted launch flow. */
  private activateTile(tileIndex: number, tile?: Phaser.GameObjects.Rectangle): void {
    this.launcher.activateTile(tileIndex, tile);
  }

  /**
   * (Re)builds the Today's-picks ribbon: a silent, textless row of icon-only
   * tiles above the board, derived fresh from stored progress on every Hub
   * show (no stored pick state, so a day rollover re-derives here). Hidden
   * while a group filter is active. Ribbon tiles deliberately stay out of
   * `grid.attractTargets`: the attract wiggle, the e2e tile bridge and the
   * replay cue all read that list as "the board".
   */
  private createRibbonRow(): void {
    this.destroyRibbonRow();
    if (this.grid.filtered) return;
    const picks = todaysPicks(
      getProgress(),
      GAME_TILES.map((tile) => tile.gameId),
    );
    const indexByGameId = new Map(GAME_TILES.map((tile, index) => [tile.gameId, index]));
    const totalWidth =
      picks.length * RIBBON_TILE_WIDTH + Math.max(0, picks.length - 1) * RIBBON_TILE_SPACING;
    const startX = (this.cameras.main.width - totalWidth) / 2;
    const centerY = RIBBON_TOP + RIBBON_TILE_HEIGHT / 2;
    let entranceIndex = 0;
    picks.forEach((gameId, slot) => {
      const tileIndex = indexByGameId.get(gameId);
      if (tileIndex === undefined) return;
      const entry = GAME_TILES[tileIndex];
      const x = startX + slot * (RIBBON_TILE_WIDTH + RIBBON_TILE_SPACING) + RIBBON_TILE_WIDTH / 2;
      const tile = this.add.rectangle(x, centerY, RIBBON_TILE_WIDTH, RIBBON_TILE_HEIGHT, 0x2b6cb0);
      // Same flat storybook tile as the grid, minus the label.
      tile.setStrokeStyle(4, 0x2d3748);
      tile.setInteractive();
      this.wireRibbonGesture(tile, tileIndex);
      this.ribbonTiles.push(tile);
      this.ribbonObjects.push(tile);

      const iconDisplay = entry.iconDisplay ?? RIBBON_ICON_DISPLAY;
      const icon = this.add.image(
        x,
        centerY + (entry.iconOffsetY ?? RIBBON_ICON_Y_OFFSET),
        entry.tileKey,
      );
      icon.setDisplaySize(iconDisplay, iconDisplay);
      this.ribbonObjects.push(icon);

      animateEntrance(this, [tile], entranceIndex++, {
        onComplete: () => attachPressFeedback(tile, { spring: true }),
      });
      animateEntrance(this, [icon], entranceIndex++, {
        targetScale: iconDisplay / TILE_ICON_TEXTURE_SIZE,
      });
    });
    // A fresh row built after the daily cap locks like fresh grid tiles do.
    if (this.playTime.isTimeUp()) dimTilesForTimeUp(this.ribbonTiles);
  }

  /** Destroys every ribbon object; safe to call when no row is up. */
  private destroyRibbonRow(): void {
    for (const obj of this.ribbonObjects) obj.destroy();
    this.ribbonObjects = [];
    this.ribbonTiles = [];
  }

  /** Ribbon visibility follows the board: shown unfiltered, hidden filtered. */
  private syncRibbonRow(): void {
    if (this.grid.filtered) this.destroyRibbonRow();
    else this.createRibbonRow();
  }

  /**
   * The grid tile gesture, replicated for ribbon tiles against this scene's
   * own state: a release navigates only after a matching press, and never
   * while time is up, navigation is locked, a swipe is in flight, a group
   * filter is active, or the picker/Settings owns gestures. An approved
   * release takes the identical launch path as a grid tile tap.
   */
  private wireRibbonGesture(tile: Phaser.GameObjects.Rectangle, tileIndex: number): void {
    let pressed = false;
    let releaseBlocked = false;
    tile.on("pointerdown", () => {
      pressed = true;
      releaseBlocked = this.grid.deps.gestureBlocked();
    });
    for (const event of ["pointerout", "pointercancel"] as const) {
      tile.on(event, () => {
        pressed = false;
        releaseBlocked = false;
      });
    }
    tile.on("pointerup", () => {
      const hadPress = pressed;
      pressed = false;
      if (!hadPress) return;
      if (this.playTime.isTimeUp()) return;
      if (this.grid.navLocked || this.grid.swipes.swiping || this.grid.filtered) return;
      if (releaseBlocked || this.grid.deps.gestureBlocked()) return;
      this.grid.navLocked = true;
      this.activateTile(tileIndex, tile);
    });
  }

  /** Removes the retry cue, if one is up. Safe to call at any time. */
  private hideLoadCue(): void {
    this.launcher.hideLoadCue();
  }

  /** Structural view handed to the extracted e2e publishers. */
  private get e2eView(): HubE2EState {
    return this as unknown as HubE2EState;
  }

  /** First-run parent guide card state, or `null` once seen/destroyed. */
  e2eParentGuide(): E2EParentGuideState | null {
    return publishParentGuide(this.e2eView);
  }

  /** Live tiles on screen, keyed by registry index. */
  e2eHubTiles(): E2ERoundTarget[] {
    return publishHubTiles(this.e2eView);
  }

  /** The live chip row and its filter selection. */
  e2eHubGroups(): E2EHubGroups {
    return publishHubGroups(this.e2eView);
  }

  /** The PWA toast covering the hub, if any. */
  e2eHubToast(): E2EHubToast | null {
    return publishHubToast(this.e2eView);
  }

  /** Whether the grid is accepting taps. */
  e2eHubReady(): boolean {
    return publishHubReady(this.e2eView);
  }

  /** The parental gate and settings panel as currently drawn. */
  e2eSettings(): E2ESettingsState {
    return publishSettings(this.e2eView);
  }

  /** The daily-budget cap and the launch nudge. */
  e2eHubPlayTime(): E2EHubPlayTime {
    return publishHubPlayTime(this.e2eView);
  }

  /** Test-compat reads preserving the pre-split cue/nudge surface. */
  get loadCue(): GameLaunchCue | undefined {
    return this.launcher.cue;
  }

  get nudge(): PlayTimeNudge {
    return this.playTime.nudge;
  }

  /** Arms a prewarm pass when allowed, otherwise stops what is pending. */
  private syncPrewarm(): void {
    this.prewarmer.syncPrewarm();
  }

  /** Resolves one art key's SVG; unknown keys resolve to `undefined`. */
  private resolveArtSvg(entry: ArtKeyEntry): Promise<string | undefined> {
    return this.artResolver.resolveArtSvg(entry);
  }

  /** Drops pending prewarm slots and any in-flight import's result. */
  private cancelPrewarm(): void {
    this.prewarmer.cancelPrewarm();
  }

  /** Restarts both passes so pending work takes a new order. */
  private restartPrewarm(): void {
    this.prewarmer.restartPrewarm();
  }
}
