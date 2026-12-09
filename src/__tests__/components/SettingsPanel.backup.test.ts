import { SettingsPanel } from "../../components/SettingsPanel";
import { OVERLAY_ALPHA, PANEL_HEIGHT, PRIMARY_COLOR } from "../../components/settings/primitives";
import { createDefaultProfile } from "../../game/profileLogic";
import {
  backupFilename,
  downloadBackup,
  downloadText,
  pickBackupFile,
  reloadApp,
  saveDiagnostics,
} from "../../utils/backupFile";
import { type BackupEnvelope, createBackup, refusalFor } from "../../utils/backupFormat";
import { mergeProfiles } from "../../utils/backupMerge";
import { NO_CRASHES } from "../../utils/diagnostics";
import type { InstallTracker } from "../../utils/pwaInstall";
import {
  addProfile,
  applyImport,
  earnSticker,
  exportSave,
  getActiveProfile,
  isPersistenceDegraded,
  SCHEMA_VERSION,
  setActiveProfileNarrationPace,
  updateSettings,
} from "../../utils/storage";
import { breakStorage, repairStorage } from "../helpers/throwingStorage";
import type { MockGameObject, MockScene } from "./SettingsPanel.support";
import {
  createFakeInstallTracker,
  createScene,
  findLastTextByLabel,
  findTextByLabel,
  findTextStartingWith,
  getRectangles,
  hitRectFor,
  listenerCount,
  triggerPointerdown,
} from "./SettingsPanel.support";

const { mockAudio } = vi.hoisted(() => ({
  mockAudio: {
    pauseBGM: vi.fn(),
    playBGM: vi.fn(),
    playCorrect: vi.fn(),
    setBGMEnabled: vi.fn(),
    setSFXEnabled: vi.fn(),
  },
}));

vi.mock("../../audio/AudioManager", () => ({
  AudioManager: {
    getInstance: () => mockAudio,
  },
}));

/**
 * The seam's browser effects are replaced with spies: this file may not open a
 * real picker, write a real download or reload a real page. `backupFilename`
 * stays real — it is pure, and the result line has to name the file the same
 * way the app does. The pure format module is untouched.
 */
vi.mock("../../utils/backupFile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/backupFile")>();
  return {
    ...actual,
    downloadBackup: vi.fn(),
    downloadText: vi.fn(),
    pickBackupFile: vi.fn(),
    reloadApp: vi.fn(),
    saveDiagnostics: vi.fn(),
  };
});

/**
 * `applyImport` writes the whole save, so each case decides its own verdict:
 * a real merge, or a refusal it wants to see on the result line.
 */
vi.mock("../../utils/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/storage")>();
  return { ...actual, applyImport: vi.fn() };
});

vi.mock("phaser", () => {
  class Rectangle {
    static Contains = vi.fn();

    constructor(
      readonly x: number,
      readonly y: number,
      readonly width: number,
      readonly height: number,
    ) {}
  }

  return {
    default: { Geom: { Rectangle } },
    Geom: { Rectangle },
  };
});

describe("SettingsPanel degraded persistence notice", () => {
  /** The line the panel shows a parent while the device cannot save. */
  const NOTICE = "Progress can't be saved on this device";

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    repairStorage();
    // A refused write raises the flag for the rest of the session, and the panel
    // reads it at open time, so each case heals the store before the next one
    // builds a panel that has to be undegraded.
    updateSettings({});
  });

  /** Scene-space y of the first text call rendered with the given label. */
  function textY(scene: MockScene, label: string): number {
    const call = scene.add.text.mock.calls.find((args) => args[2] === label);
    if (!call) throw new Error(`no text rendered for "${label}"`);
    return call[1] as number;
  }

  /** Builds a panel whose install row is visible, so every row is comparable. */
  function buildPanel(scene: MockScene): SettingsPanel {
    const tracker = createFakeInstallTracker("installable");
    return new SettingsPanel(scene as never, tracker as unknown as InstallTracker);
  }

  it("states the fact while the device cannot save, and says nothing otherwise", () => {
    const healthyScene = createScene();
    const healthy = buildPanel(healthyScene);
    expect(findTextByLabel(healthyScene, NOTICE)).toBeUndefined();
    expect(healthy.e2eDegraded()).toBe(false);

    // The flag is raised by a refused write, not by a stubbed boolean: the panel
    // reads the same session flag every mutator sets.
    breakStorage(["setItem"], "QuotaExceededError");
    earnSticker("shape-sorter");

    const degradedScene = createScene();
    const degraded = buildPanel(degradedScene);
    expect(findTextByLabel(degradedScene, NOTICE)).toBeDefined();
    expect(degraded.e2eDegraded()).toBe(true);
  });

  it("reaches the notice in a session whose reads are blocked", () => {
    // A real save exists, and then the device refuses to read it back.
    earnSticker("shape-sorter");
    breakStorage(["getItem"], "SecurityError");

    // The panel calls getSettings() before it reads the flag. That read used
    // to write defaults over the save it could not see, which cleared the flag
    // before the notice could be decided.
    const scene = createScene();
    const degraded = buildPanel(scene);

    expect(degraded.e2eDegraded()).toBe(true);
    expect(findTextByLabel(scene, NOTICE)).toBeDefined();
  });

  it("leaves the title, the version footer and the nine rows exactly where they were", () => {
    const healthyScene = createScene();
    buildPanel(healthyScene);

    breakStorage(["setItem"], "QuotaExceededError");
    earnSticker("shape-sorter");
    const degradedScene = createScene();
    buildPanel(degradedScene);

    const unchanged = [
      "Settings",
      `v${__APP_VERSION__}`,
      "BGM: ON",
      "SFX: ON",
      "Adaptive: ON",
      "Profiles",
      "Progress",
      "Reset Progress",
      "Install App",
      "Voice: Default (device)",
      "Pace: Gentle",
    ];
    for (const label of unchanged) {
      expect(textY(degradedScene, label), `${label} should not move`).toBe(
        textY(healthyScene, label),
      );
    }

    // The notice occupies the empty band above the title: inside the panel's own
    // top edge and clear of the title's line.
    const noticeY = textY(degradedScene, NOTICE);
    expect(noticeY).toBeGreaterThan(384 - PANEL_HEIGHT / 2);
    expect(noticeY).toBeLessThan(textY(degradedScene, "Settings"));
  });

  it("keeps the notice informational: no hit area and no tap handler", () => {
    breakStorage(["setItem"], "QuotaExceededError");
    earnSticker("shape-sorter");
    const scene = createScene();
    buildPanel(scene);

    const notice = findTextByLabel(scene, NOTICE) as MockGameObject;
    expect(notice.setInteractive).not.toHaveBeenCalled();
    expect(listenerCount(notice, "pointerdown")).toBe(0);
  });

  it("reads the flag once, at open time, and never polls it", () => {
    breakStorage(["setItem"], "QuotaExceededError");
    earnSticker("shape-sorter");
    const scene = createScene();
    const panel = buildPanel(scene);

    // The store starts accepting writes again while the panel is up.
    repairStorage();
    updateSettings({});

    expect(isPersistenceDegraded(), "a later accepted write heals the session").toBe(false);
    // The open panel still reports what was true when it was built and still
    // shows the notice: there is no subscription and no re-render.
    expect(panel.e2eDegraded()).toBe(true);
    expect(findTextByLabel(scene, NOTICE)).toBeDefined();
  });
});

describe("SettingsPanel backup page", () => {
  /** One fixed instant, so the download's filename and the payload agree. */
  const FIXED_NOW = new Date("2026-11-08T10:00:00");
  /** Page one's nine rows, in the order they are drawn. */
  const PAGE_ONE_LABELS = [
    "BGM: ON",
    "SFX: ON",
    "Adaptive: ON",
    "Profiles",
    "Progress",
    "Reset Progress",
    "Install App",
    "Voice: Default (device)",
    "Pace: Gentle",
  ];
  /** Their centres: centerY -103, stepping by ROW_PITCH. */
  const PAGE_ONE_Y = [281, 337, 393, 449, 505, 561, 617, 673, 729];
  /** The switch card's centre, in the empty band above the title. */
  const SWITCH_Y = 78;
  /** The result line's row on page two: one pitch below the row it reports on. */
  const RESULT_Y = 561;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    // A reset, not a clear: an implementation left over from the previous case
    // would answer for a case that meant to decide for itself.
    vi.mocked(applyImport).mockReset();
    vi.mocked(downloadBackup).mockReset();
    vi.mocked(downloadText).mockReset();
    vi.mocked(pickBackupFile).mockReset();
    vi.mocked(reloadApp).mockReset();
    vi.mocked(saveDiagnostics).mockReset();
    // Only the clock is faked: the async paths below still need the real
    // microtask queue, and nothing here waits on a timer.
    vi.useFakeTimers({ now: FIXED_NOW, toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Scene-space y of the last text created with the given label. */
  function lastTextCallY(scene: MockScene, label: string): number {
    let y = Number.NaN;
    scene.add.text.mock.calls.forEach((call, index) => {
      if (call[2] === label)
        y = (scene.add.text.mock.calls[index] as unknown as [number, number])[1];
    });
    if (Number.isNaN(y)) throw new Error(`no text rendered for "${label}"`);
    return y;
  }

  /** The result line: the wrapped text drawn at page two's third row. */
  function findResultLine(scene: MockScene): MockGameObject | undefined {
    let found: MockGameObject | undefined;
    scene.add.text.mock.calls.forEach((call, index) => {
      const style = call[3] as { wordWrap?: unknown } | undefined;
      if (call[1] === RESULT_Y && style?.wordWrap) {
        found = scene.add.text.mock.results[index]?.value as MockGameObject;
      }
    });
    return found;
  }

  /** Builds a panel and taps its way to the backup page, returning the switch card. */
  function openBackupPage(scene: MockScene, panel: SettingsPanel): MockGameObject {
    const card = findTextStartingWith(scene, "Backup & restore") as MockGameObject;
    expect(card, "the switch card should be on page one").toBeDefined();
    triggerPointerdown(card);
    expect(panel.backupState().page).toBe(1);
    return card;
  }

  /** The most recently created text object carrying exactly this label. */
  function lastTextObject(scene: MockScene, label: string): MockGameObject {
    const object = findLastTextByLabel(scene, label) as MockGameObject | undefined;
    if (!object) throw new Error(`no text rendered for "${label}"`);
    return object;
  }

  /** Lets the tap handler's promise chain run to completion. */
  async function settle(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
  }

  /** A valid backup of the save on this device, as a parent would pick it. */
  function backupOfThisDevice(): { envelope: BackupEnvelope; json: string } {
    return createBackup(exportSave(), {
      appVersion: __APP_VERSION__,
      now: FIXED_NOW,
      schemaVersion: SCHEMA_VERSION,
    });
  }

  // FR-4 / AC-4: pace travels inside the profile record, in both directions.
  it("includes the active profile's pace in an exported backup", () => {
    setActiveProfileNarrationPace("slower");
    const activeId = getActiveProfile().id;

    const backup = backupOfThisDevice();

    expect(backup.envelope.payload.profiles.find((p) => p.id === activeId)?.narrationPace).toBe(
      "slower",
    );
  });

  it("keeps the device's pace when merging another device's profile", () => {
    const local = {
      ...createDefaultProfile("p1", "cat", FIXED_NOW.toISOString()),
      narrationPace: "slower" as const,
    };
    const incoming = {
      ...createDefaultProfile("p1", "cat", FIXED_NOW.toISOString()),
      narrationPace: "standard" as const,
    };

    expect(mergeProfiles(local, incoming).narrationPace).toBe("slower");
  });

  it("defaults a merged profile with no stored pace to Gentle", () => {
    const local = createDefaultProfile("p1", "cat", FIXED_NOW.toISOString());
    const incoming = {
      ...createDefaultProfile("p1", "cat", FIXED_NOW.toISOString()),
      narrationPace: "standard" as const,
    };

    expect(mergeProfiles(local, incoming).narrationPace).toBe("gentle");
  });

  it("reaches a second page in one tap, with its own title and three rows", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    const card = findTextStartingWith(scene, "Backup & restore") as MockGameObject;
    expect(lastTextCallY(scene, "Backup & restore ›")).toBe(SWITCH_Y);
    triggerPointerdown(card);

    expect((findTextByLabel(scene, "Settings") as MockGameObject).setText).toHaveBeenCalledWith(
      "Backup",
    );
    expect(findTextByLabel(scene, "Save a backup")).toBeDefined();
    expect(findTextByLabel(scene, "Restore from a file")).toBeDefined();
    expect(findTextByLabel(scene, "Save diagnostics")).toBeDefined();
    expect(findResultLine(scene), "the result line starts empty").toBeDefined();
    expect(panel.backupState().backupResult).toBe("");

    // The same card now says where it goes back to.
    expect(card.setText).toHaveBeenCalledWith("‹ Back to settings");
  });

  it("returns in one tap with every page-one row at its exact original y", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never, createFakeInstallTracker("installable"));

    const pageOneMap = (): Record<string, number> =>
      Object.fromEntries(PAGE_ONE_LABELS.map((label) => [label, lastTextCallY(scene, label)]));

    const before = pageOneMap();
    expect(Object.values(before)).toEqual(PAGE_ONE_Y);

    const switchCard = openBackupPage(scene, panel);
    const exportRow = lastTextObject(scene, "Save a backup");
    const restoreRow = lastTextObject(scene, "Restore from a file");
    triggerPointerdown(switchCard);

    expect(panel.backupState().page).toBe(0);
    // AC-9: the same eight labels, at the same y, byte for byte.
    expect(pageOneMap()).toEqual(before);
    expect(Object.values(pageOneMap())).toEqual(PAGE_ONE_Y);
    // The page-two rows are destroyed, so nothing from the other page answers.
    expect(exportRow.destroy).toHaveBeenCalled();
    expect(restoreRow.destroy).toHaveBeenCalled();
  });

  it("destroys the rows of the page it leaves, both ways", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never, createFakeInstallTracker("installable"));
    const pageOneRows = PAGE_ONE_LABELS.map(
      (label) => findTextByLabel(scene, label) as MockGameObject,
    );

    const switchCard = openBackupPage(scene, panel);
    for (const row of pageOneRows) {
      // Destroyed, not hidden: a hidden row keeps a live hit band over the canvas.
      expect(row.destroy, "a page-one row outlived the switch").toHaveBeenCalled();
    }

    const exportRow = lastTextObject(scene, "Save a backup");
    const restoreRow = lastTextObject(scene, "Restore from a file");
    triggerPointerdown(switchCard);

    expect(exportRow.destroy).toHaveBeenCalled();
    expect(restoreRow.destroy).toHaveBeenCalled();
  });

  it("publishes the switch point and every row point from the panel's own layout", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    const state = panel.backupState();
    expect(state.switchPage).toEqual({ x: 512, y: SWITCH_Y });
    expect(state.backupRows).toEqual([
      { id: "export", point: { x: 512, y: 337 } },
      { id: "restore", point: { x: 512, y: 393 } },
      { id: "diagnostics", point: { x: 512, y: 449 } },
    ]);
    // Each published point is inside the band its own row answers to.
    const LABEL_OF = {
      export: "Save a backup",
      restore: "Restore from a file",
      diagnostics: "Save diagnostics",
    } as const;
    for (const row of state.backupRows) {
      const band = hitRectFor(scene, LABEL_OF[row.id]);
      expect(row.point.x).toBeGreaterThanOrEqual(band.left);
      expect(row.point.x).toBeLessThanOrEqual(band.right);
      expect(row.point.y).toBeGreaterThanOrEqual(band.top);
      expect(row.point.y).toBeLessThanOrEqual(band.bottom);
    }
  });

  it("saves the whole save to a dated file and says so", () => {
    vi.mocked(applyImport).mockReturnValue({ ok: true });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Save a backup") as MockGameObject);

    const expected = `Saved ${backupFilename(FIXED_NOW)}`;
    expect(backupFilename(FIXED_NOW)).toBe("aby-little-lab-backup-2026-11-08.json");
    expect(downloadBackup).toHaveBeenCalledWith(expect.any(String), backupFilename(FIXED_NOW));
    // The bytes are a real envelope, not a stringification of something else.
    const json = vi.mocked(downloadBackup).mock.calls[0]?.[0] as string;
    expect(JSON.parse(json)).toMatchObject({ format: "aby-little-lab-backup", formatVersion: 1 });
    expect(findResultLine(scene)?.setText).toHaveBeenCalledWith(expected);
    expect(panel.backupState().backupResult).toBe(expected);
  });

  it("puts the diagnostics row above the result line, with page one having none of it", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never, createFakeInstallTracker("installable"));

    // Nothing from page two exists while page one is up - not the rows, not the
    // result line - so a tap cannot reach a control that is not drawn.
    expect(findTextByLabel(scene, "Save diagnostics")).toBeUndefined();
    expect(findTextByLabel(scene, "Save a backup")).toBeUndefined();

    openBackupPage(scene, panel);

    // FR-8: a "Save diagnostics" row, and the line reporting what it did
    // *below* it. The row is the third at 449 and the line one pitch past it at
    // 561; the first version had them the other way round, which put "Saved
    // <backup>" between Restore and this row.
    expect(lastTextCallY(scene, "Save a backup")).toBe(337);
    expect(lastTextCallY(scene, "Restore from a file")).toBe(393);
    expect(lastTextCallY(scene, "Save diagnostics")).toBe(449);
    expect(findResultLine(scene), "the result line sits under the row it reports").toBeDefined();
    expect(RESULT_Y).toBe(561);
    // One pitch clear of the row's card (471-539), so a wrapped filename cannot
    // reach it even though the line is drawn from its centre.
    expect(RESULT_Y).toBeGreaterThan(hitRectFor(scene, "Save diagnostics").bottom + 30);
  });

  it("saves the diagnostics file in one tap and names it on the line (AC-8)", () => {
    const filename = "diagnostics-2026-11-08.txt";
    vi.mocked(saveDiagnostics).mockReturnValue({ saved: true, filename });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Save diagnostics") as MockGameObject);

    expect(saveDiagnostics).toHaveBeenCalledTimes(1);
    // The sentence names the file the parent is about to find in Downloads,
    // in the colour the export row already answers with.
    expect(panel.backupState().backupResult).toBe(`Saved ${filename}`);
    expect(findResultLine(scene)?.setText).toHaveBeenCalledWith(`Saved ${filename}`);
    expect(findResultLine(scene)?.setColor).toHaveBeenCalledWith(PRIMARY_COLOR);
  });

  it("says nothing has been recorded and writes no file when the log is empty (AC-8)", () => {
    vi.mocked(saveDiagnostics).mockReturnValue({ saved: false });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Save diagnostics") as MockGameObject);

    // The row answered, so it is not a dead control; the sentence is the one
    // the report module owns, not a second copy in the panel.
    expect(saveDiagnostics).toHaveBeenCalledTimes(1);
    expect(panel.backupState().backupResult).toBe(NO_CRASHES);
    expect(findResultLine(scene)?.setText).toHaveBeenCalledWith(NO_CRASHES);
    // Not even a Blob: the seam writes nothing when there is nothing to write.
    expect(downloadText, "an empty log must not produce a file").not.toHaveBeenCalled();
    expect(downloadBackup).not.toHaveBeenCalled();
  });

  it("restores a verified file as a merge, and says in numbers what it added", async () => {
    const backup = backupOfThisDevice();
    vi.mocked(pickBackupFile).mockResolvedValue({ name: "mine.json", text: backup.json });
    // A real import through the public save layer: one more child, two more
    // stickers. The panel counts the save before and after, so these numbers
    // come from what was written rather than from the file.
    vi.mocked(applyImport).mockImplementation(() => {
      addProfile("dog");
      earnSticker("shape-sorter");
      earnSticker("color-match");
      return { ok: true };
    });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();

    // The choice card names the file and offers both ways to apply it.
    expect(findTextByLabel(scene, "mine.json")).toBeDefined();
    expect(findTextByLabel(scene, "Merge")).toBeDefined();
    expect(findTextByLabel(scene, "Replace")).toBeDefined();
    expect(applyImport, "nothing is written before the parent chooses").not.toHaveBeenCalled();

    triggerPointerdown(findTextByLabel(scene, "Merge") as MockGameObject);

    expect(applyImport).toHaveBeenCalledWith("merge", backup.envelope.payload);
    // FR-10: the numbers, on the line the parent reads before the restart.
    expect(panel.backupState().backupResult).toBe("Merged 1 profile and 2 stickers into this one.");
    expect(findResultLine(scene)?.setText).toHaveBeenCalledWith(
      "Merged 1 profile and 2 stickers into this one.",
    );
    // The restart waits for the line to be read rather than racing it.
    expect(reloadApp).not.toHaveBeenCalled();
    expect(scene.time.delayedCall).toHaveBeenCalledWith(900, reloadApp);
    const restart = scene.time.delayedCall.mock.calls[0]?.[1] as () => void;
    restart();
    expect(reloadApp).toHaveBeenCalledTimes(1);
  });

  it("restores a verified file as a replace when that is what was chosen", async () => {
    const backup = backupOfThisDevice();
    vi.mocked(pickBackupFile).mockResolvedValue({ name: "mine.json", text: backup.json });
    vi.mocked(applyImport).mockImplementation(() => {
      addProfile("dog");
      earnSticker("shape-sorter");
      return { ok: true };
    });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();
    triggerPointerdown(findTextByLabel(scene, "Replace") as MockGameObject);

    expect(applyImport).toHaveBeenCalledWith("replace", backup.envelope.payload);
    // A replace reports what the device now holds, not what it added.
    expect(panel.backupState().backupResult).toBe("Restored 2 profiles and 1 sticker.");
    expect(scene.time.delayedCall).toHaveBeenCalledWith(900, reloadApp);
  });

  it("says a merge added nothing when the file held nothing new", async () => {
    const backup = backupOfThisDevice();
    vi.mocked(pickBackupFile).mockResolvedValue({ name: "mine.json", text: backup.json });
    // An import that writes the same save changes no count: the line has to say
    // so rather than repeating the file's totals.
    vi.mocked(applyImport).mockReturnValue({ ok: true });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();
    triggerPointerdown(findTextByLabel(scene, "Merge") as MockGameObject);

    expect(panel.backupState().backupResult).toBe(
      "Merged 0 profiles and 0 stickers into this one.",
    );
  });

  it("writes nothing when the choice card is dismissed (AC-5)", async () => {
    const backup = backupOfThisDevice();
    vi.mocked(pickBackupFile).mockResolvedValue({ name: "mine.json", text: backup.json });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();
    expect(panel.backupState().choices).toHaveLength(2);

    // The card's backdrop is the published way out: a parent who taps away from
    // Merge and Replace has decided not to restore.
    const card = getRectangles(scene).find((rect) => rect.args?.[5] === OVERLAY_ALPHA);
    if (!card) throw new Error("the choice card should draw its own backdrop");
    triggerPointerdown(card.object);

    expect(applyImport, "declining writes nothing").not.toHaveBeenCalled();
    expect(panel.backupState().choices).toEqual([]);
    // The page itself is untouched, so the choice can be made again.
    expect(findTextByLabel(scene, "Save a backup")).toBeDefined();
    expect(findTextByLabel(scene, "Restore from a file")).toBeDefined();
    expect(reloadApp).not.toHaveBeenCalled();
  });

  it("refuses a damaged file on the result line, with no write and no reload", async () => {
    const backup = backupOfThisDevice();
    const damaged = JSON.stringify({ ...backup.envelope, checksum: "fnv1a64:0" });
    vi.mocked(pickBackupFile).mockResolvedValue({ name: "damaged.json", text: damaged });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();

    const sentence = refusalFor("checksum-mismatch").message;
    expect(findResultLine(scene)?.setText).toHaveBeenCalledWith(sentence);
    expect(panel.backupState().backupResult).toBe(sentence);
    expect(findTextByLabel(scene, "Merge"), "no choice to make").toBeUndefined();
    expect(applyImport).not.toHaveBeenCalled();
    expect(reloadApp).not.toHaveBeenCalled();
  });

  it("says nothing was restored when the picker came back empty", async () => {
    vi.mocked(pickBackupFile).mockResolvedValue(null);
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();

    expect(findResultLine(scene)?.setText).toHaveBeenCalledWith("Nothing was restored.");
    expect(panel.backupState().backupResult).toBe("Nothing was restored.");
    expect(applyImport).not.toHaveBeenCalled();
    expect(reloadApp).not.toHaveBeenCalled();
  });

  it("puts a refused import's sentence on the line and does not reload", async () => {
    const backup = backupOfThisDevice();
    vi.mocked(pickBackupFile).mockResolvedValue({ name: "mine.json", text: backup.json });
    vi.mocked(applyImport).mockReturnValue({ ok: false, refusal: refusalFor("profile-cap") });
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();
    const mergeButton = lastTextObject(scene, "Merge");
    triggerPointerdown(mergeButton);

    const sentence = refusalFor("profile-cap").message;
    expect(mergeButton.destroy, "the card closes on a choice").toHaveBeenCalled();
    expect(findResultLine(scene)?.setText).toHaveBeenCalledWith(sentence);
    expect(panel.backupState().backupResult).toBe(sentence);
    expect(reloadApp).not.toHaveBeenCalled();
  });

  it("opens one picker, not two, when the row is tapped twice", async () => {
    // A picker that never settles: the first tap is still in flight.
    vi.mocked(pickBackupFile).mockReturnValue(new Promise(() => undefined));
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    const row = findTextByLabel(scene, "Restore from a file") as MockGameObject;
    triggerPointerdown(row);
    triggerPointerdown(row);
    await settle();

    expect(pickBackupFile).toHaveBeenCalledTimes(1);
  });

  it("keeps the buffer line up while a picker is pending", async () => {
    let resolvePick: ((picked: { name: string; text: string } | null) => void) | undefined;
    vi.mocked(pickBackupFile).mockReturnValue(
      new Promise((resolve) => {
        resolvePick = resolve;
      }),
    );
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openBackupPage(scene, panel);

    triggerPointerdown(findTextByLabel(scene, "Restore from a file") as MockGameObject);
    await settle();

    // The panel stays exactly as it is: the native dialog is the feedback.
    expect(panel.backupState().page).toBe(1);
    expect(findTextByLabel(scene, "Save a backup")).toBeDefined();
    expect(panel.backupState().backupResult).toBe("");

    resolvePick?.(null);
    await settle();

    expect(panel.backupState().backupResult).toBe("Nothing was restored.");
  });
});
