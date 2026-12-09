import type Phaser from "phaser";
import { type DragTarget, snapToSlot } from "../utils/dragJuice";
import { motionDuration, motionScale } from "../utils/motion";
import {
  type BoardDraggable,
  type BoardPiece,
  type BoardSlot,
  DEFAULT_DRAG_DISTANCE_THRESHOLD,
  type DragBoardCallbacks,
  type DragBoardOptions,
  type SlotCapacity,
  type ValidationTiming,
  type WrongAnswerBehavior,
} from "./dragBoardTypes";

export {
  type BoardDraggable,
  type BoardPiece,
  type BoardSlot,
  DEFAULT_DRAG_DISTANCE_THRESHOLD,
  type DragBoardCallbacks,
  type DragBoardOptions,
  type SlotCapacity,
  type ValidationTiming,
  type WrongAnswerBehavior,
} from "./dragBoardTypes";

/** Default bounce-to-source tween duration (ms) — Story Order's timing. */
const BOUNCE_DURATION = 300;
/** Default bounce-to-source tween duration under reduced motion (ms). */
const BOUNCE_REDUCED_DURATION = 180;
/** Slot↔slot swap tween duration (ms). */
const SWAP_DURATION = 200;
/** Slot↔slot swap tween duration under reduced motion (ms). */
const SWAP_REDUCED_DURATION = 120;
/**
 * Lift scale for a tap-selected piece — mirrors the drag-start lift in
 * `attachDragLift` (`src/utils/dragJuice.ts`); keep the two in step.
 */
const SELECT_LIFT_SCALE = 1.1;
/** Lift scale for a tap-selected piece under reduced motion (see above). */
const SELECT_LIFT_REDUCED_SCALE = 1.05;

/** Stateful core of {@link DragBoard}; the public shell only forwards calls. */
export class DragBoardEngine<TPiece extends BoardPiece> {
  private readonly scene: Phaser.Scene;
  private readonly zoneSize: number;
  private readonly wrongAnswerBehavior: WrongAnswerBehavior;
  private readonly validationTiming: ValidationTiming;
  private readonly tapWithdraw: boolean;
  private readonly bounceDuration: number;
  private readonly bounceReducedDuration: number;
  private readonly isLocked: () => boolean;
  private readonly callbacks: DragBoardCallbacks<TPiece>;
  private slots: BoardSlot<TPiece>[] = [];
  private pieces: TPiece[] = [];
  private lastValidatedSignature: string | null = null;
  /**
   * The tap-selected piece, if any. Selection is tap-only state: a real drag
   * of the selected piece clears it, and input lock / shutdown clear it too.
   */
  private selected: TPiece | null = null;
  /**
   * Each piece's scale captured at registration, so the selection lift can
   * scale up from (and restore exactly) the piece's own base scale.
   */
  private readonly baseScales = new Map<TPiece, { scaleX: number; scaleY: number }>();
  /**
   * Set when a piece actually drags; consumed by the next scene-level
   * pointerup. A drag's trailing pointerups belong to the drag, not a tap,
   * so zone/empty-space tap handling stands down until that pointerup.
   */
  private gestureWasDrag = false;
  // Live snap tweens; `tweenHome` stops the tracked snap so the bounce home is
  // the only positional tween (killTweensOf would also kill scale/angle restore).
  private snapTweens = new Map<TPiece, Phaser.Tweens.Tween>();

  /**
   * Scene-level pointerup: the only event that sees taps on empty board
   * space, which deselect. Taps over a piece/slot are left to those handlers.
   */
  private readonly handleScenePointerUp = (
    pointer: Phaser.Input.Pointer,
    currentlyOver?: Phaser.GameObjects.GameObject[],
  ): void => {
    const wasDrag = this.gestureWasDrag;
    this.gestureWasDrag = false;
    if (wasDrag) return;
    if (this.isLocked()) {
      this.clearSelection();
      return;
    }
    if (this.selected === null) return;
    const x = pointer.worldX ?? pointer.x;
    const y = pointer.worldY ?? pointer.y;
    if (typeof x !== "number" || typeof y !== "number") return;
    if (this.isOverAnyZone(x, y)) return;
    if (Array.isArray(currentlyOver)) {
      const overBoardObject = currentlyOver.some(
        (obj) =>
          this.pieces.some((piece) => piece.container === obj) ||
          this.slots.some((slot) => slot.zone === obj),
      );
      if (!overBoardObject) this.clearSelection();
      return;
    }
    // No over-list supplied (some input doubles fire the bare pointer):
    // fall back to landing near a piece, which its own tap handler owns.
    const overPiece = this.pieces.some(
      (piece) =>
        Math.abs(piece.container.x - x) <= this.zoneSize / 2 &&
        Math.abs(piece.container.y - y) <= this.zoneSize / 2,
    );
    if (!overPiece) this.clearSelection();
  };

  constructor(options: DragBoardOptions<TPiece>) {
    this.scene = options.scene;
    this.zoneSize = options.zoneSize;
    this.wrongAnswerBehavior = options.wrongAnswerBehavior;
    this.validationTiming = options.validationTiming;
    this.tapWithdraw = options.tapWithdraw;
    this.bounceDuration = options.bounceDuration ?? BOUNCE_DURATION;
    this.bounceReducedDuration = options.bounceReducedDuration ?? BOUNCE_REDUCED_DURATION;
    this.isLocked = options.isLocked;
    this.callbacks = options.callbacks ?? {};
    this.scene.input.dragDistanceThreshold =
      options.dragDistanceThreshold ?? DEFAULT_DRAG_DISTANCE_THRESHOLD;
    // Empty-space taps only ever reach the scene-level listener.
    if (typeof this.scene.input.on === "function") {
      this.scene.input.on("pointerup", this.handleScenePointerUp);
    }
  }

  /** Creates the interactive drop zone for a slot and registers it. */
  addSlot(x: number, y: number, capacity: SlotCapacity = "single"): BoardSlot<TPiece> {
    const zone = this.scene.add.zone(x, y, this.zoneSize, this.zoneSize);
    zone.setInteractive({ dropZone: true });
    const slot: BoardSlot<TPiece> = { zone, x, y, capacity, occupiedBy: null, pieces: [] };
    this.slots.push(slot);
    // A tap released over the zone tap-places the selected piece (if any) —
    // the tap counterpart of Phaser's drag-drop onto the same zone.
    if (typeof zone.on === "function") {
      zone.on("pointerup", () => {
        this.handleZoneTap(slot);
      });
    }
    return slot;
  }

  /** Wires the gesture listeners of a scene-built piece onto the board. */
  addPiece(piece: TPiece): void {
    this.pieces.push(piece);
    const container = piece.container;
    this.baseScales.set(piece, {
      scaleX: container.scaleX ?? 1,
      scaleY: container.scaleY ?? 1,
    });
    this.scene.input.setDraggable(container);

    container.on("pointerdown", () => {
      // A new gesture is a potential tap until movement or a drop marks it a drag.
      piece.justDropped = false;
      if (this.isLocked()) {
        this.clearSelection();
        return;
      }
      this.callbacks.onTap?.(piece);
    });

    container.on("pointerup", () => {
      const justDropped = piece.justDropped;
      piece.justDropped = false;
      if (this.isLocked()) {
        this.clearSelection();
        return;
      }
      // A tap is a pointerup no drag or drop claimed (`justDropped`): the
      // existing tap-vs-drag discrimination, unchanged. The trailing
      // pointerup of a drag or drop is not a tap.
      if (justDropped) return;
      this.handlePieceTap(piece);
    });

    container.on("dragstart", () => {
      // Movement past the drag threshold makes this a drag gesture; its
      // trailing pointerups must not complete as taps (see gestureWasDrag).
      this.gestureWasDrag = true;
      if (this.isLocked()) {
        this.clearSelection();
        return;
      }
      // Dragging the selected piece supersedes its tap selection; dragging
      // any other piece leaves an armed selection untouched.
      if (this.selected === piece) this.clearSelection();
      this.scene.children.bringToTop(container);
    });

    container.on("drag", (_pointer: unknown, dragX: number, dragY: number) => {
      this.gestureWasDrag = true;
      if (this.isLocked()) return;
      // Movement makes this gesture a drag, so its pointerup is not a tap.
      piece.justDropped = true;
      container.setPosition(dragX, dragY);
    });

    container.on("drop", (_pointer: unknown, target: unknown) => {
      this.gestureWasDrag = true;
      this.handleDrop(piece, target);
    });

    container.on("dragend", () => {
      // The pointerup that follows belongs to the drag, not a tap.
      piece.justDropped = true;
      if (this.isLocked()) return;
      // Validation/wiggle owns the board while locked — positions stay put.
      this.correctMissedDrop(piece);
      this.tryAutoValidate();
    });
  }

  /** Whether any registered slot's hit square contains the point. */
  isOverAnyZone(x: number, y: number): boolean {
    const half = this.zoneSize / 2;
    return this.slots.some(
      (slot) =>
        x >= slot.x - half && x <= slot.x + half && y >= slot.y - half && y <= slot.y + half,
    );
  }

  /** Returns true when every registered slot is occupied. */
  isFull(): boolean {
    return this.slots.every((slot) => this.isOccupied(slot));
  }

  /** The placed pieces in slot order. */
  placedPieces(): TPiece[] {
    return this.slots.flatMap((slot) => this.occupantsOf(slot));
  }

  /** Placed ids in slot order (multi slots joined with ","; empty = null). */
  placedIds(): (string | null)[] {
    return this.slots.map((slot) => {
      const occupants = this.occupantsOf(slot);
      if (occupants.length === 0) return null;
      return occupants.map((piece) => piece.id).join(",");
    });
  }

  /** All registered slots in registration order. */
  getSlots(): readonly BoardSlot<TPiece>[] {
    return this.slots;
  }

  /**
   * The tap-selected piece, or null. Selection does not survive input lock:
   * querying it while locked clears (and un-lifts) any armed selection.
   */
  selectedPiece(): TPiece | null {
    if (this.isLocked()) this.clearSelection();
    return this.selected;
  }

  /** Clears the tap selection, restoring the selected piece's base scale. */
  clearSelection(): void {
    const piece = this.selected;
    if (!piece) return;
    this.selected = null;
    this.restoreBaseScale(piece);
  }

  /** Returns a placed piece to its source position, freeing its slot. */
  withdraw(piece: TPiece): void {
    if (this.selected === piece) this.clearSelection();
    if (piece.slotIndex === null) return;
    this.detachPiece(piece);
    piece.slotIndex = null;
    this.refreshValidationGuard();
    this.tweenHome(piece);
  }

  /** Applies the wrong-answer policy after the wiggle (bounce home or retry in place). */
  applyWrongAnswer(): void {
    this.clearSelection();
    if (this.wrongAnswerBehavior === "retry-in-place") return;
    for (const slot of this.slots) {
      for (const piece of this.occupantsOf(slot)) {
        piece.slotIndex = null;
        this.tweenHome(piece);
      }
      this.freeSlot(slot);
    }
    this.lastValidatedSignature = null;
  }

  /** Drops references without destroying zones (the shell's destroy path). */
  releaseState(): void {
    this.clearSelection();
    this.baseScales.clear();
    this.gestureWasDrag = false;
    this.slots = [];
    this.pieces = [];
    this.lastValidatedSignature = null;
    if (typeof this.scene.input.off === "function") {
      this.scene.input.off("pointerup", this.handleScenePointerUp);
    }
  }

  /** Releases the round: destroys the shell-owned zones and drops all state. */
  clear(): void {
    this.clearSelection();
    this.gestureWasDrag = false;
    for (const slot of this.slots) {
      try {
        slot.zone.destroy();
      } catch {
        // Already destroyed — keep going.
      }
      for (const piece of this.occupantsOf(slot)) piece.slotIndex = null;
    }
    this.slots = [];
    this.pieces = [];
    this.baseScales.clear();
    this.snapTweens.clear();
    this.lastValidatedSignature = null;
  }

  /**
   * Completed-tap state machine: re-tap deselects; with a selection armed,
   * tapping a placed piece tap-places onto its slot (it covers the slot in
   * a real scene) and tapping another piece switches; with nothing armed, a
   * placed piece tap-withdraws (policy permitting), else the piece selects.
   */
  private handlePieceTap(piece: TPiece): void {
    if (this.selected === piece) {
      this.clearSelection();
      return;
    }
    if (this.selected !== null) {
      if (piece.slotIndex !== null) {
        this.tapPlace(this.selected, piece.slotIndex);
        return;
      }
      this.selectPiece(piece);
      return;
    }
    if (piece.slotIndex !== null && this.tapWithdraw) {
      this.withdraw(piece);
      this.callbacks.onWithdraw?.(piece);
      return;
    }
    this.selectPiece(piece);
  }

  /** Tap-place onto a slot, mirroring a drag drop plus its dragend validation. */
  private handleZoneTap(slot: BoardSlot<TPiece>): void {
    // The trailing pointerup of a drag that ended on this zone is not a tap.
    if (this.gestureWasDrag) return;
    if (this.isLocked()) {
      this.clearSelection();
      return;
    }
    const selected = this.selected;
    if (!selected) return;
    const slotIndex = this.slots.indexOf(slot);
    if (slotIndex === -1) return;
    this.tapPlace(selected, slotIndex);
  }

  /**
   * Routes a tap-place through the exact drag-drop path — drop resolution,
   * scene `onDrop`, then validation at the configured timing. Selection is
   * released first so re-entrant taps in drop callbacks see none armed.
   */
  private tapPlace(piece: TPiece, slotIndex: number): void {
    const slot = this.slots[slotIndex];
    if (!slot) return;
    if (this.selected === piece) this.clearSelection();
    piece.justDropped = true;
    this.handleDrop(piece, slot.zone);
    this.tryAutoValidate();
  }

  /** Arms tap selection on a piece and lifts it (scale + top), as a drag start lifts. */
  private selectPiece(piece: TPiece): void {
    this.clearSelection();
    this.selected = piece;
    const base = this.baseScales.get(piece) ?? { scaleX: 1, scaleY: 1 };
    const lift = motionScale(SELECT_LIFT_SCALE, SELECT_LIFT_REDUCED_SCALE);
    if (typeof piece.container.setScale === "function") {
      piece.container.setScale(base.scaleX * lift, base.scaleY * lift);
    }
    this.scene.children.bringToTop(piece.container);
  }

  /** Restores a piece's registration scale after the selection lift. */
  private restoreBaseScale(piece: TPiece): void {
    const base = this.baseScales.get(piece);
    if (!base) return;
    if (typeof piece.container.setScale === "function") {
      piece.container.setScale(base.scaleX, base.scaleY);
    }
  }

  private tweenTo(
    target: BoardDraggable,
    x: number,
    y: number,
    normal: number,
    reduced: number,
  ): void {
    this.scene.tweens.add({
      targets: target,
      x,
      y,
      duration: motionDuration(normal, reduced),
      ease: "Back.out",
    });
  }

  private tweenHome(piece: TPiece): void {
    // A wrong drop snaps the piece toward the slot before the scene's onDrop
    // withdraws it, so a snap tween can still be live here; stop it so the
    // bounce home is the single positional tween, starting from the drop
    // point like the hand-rolled code this shell replaced.
    this.snapTweens.get(piece)?.stop();
    this.snapTweens.delete(piece);
    this.tweenTo(
      piece.container,
      piece.originX,
      piece.originY,
      this.bounceDuration,
      this.bounceReducedDuration,
    );
  }

  private snap(piece: TPiece, slot: BoardSlot<TPiece>): void {
    // DragTarget is a structural shape (transform + scene + drag-event `on`)
    // any draggable container satisfies; the double cast only bridges Phaser's
    // EventEmitter `on` overloads, not a real type mismatch.
    const tween = snapToSlot(this.scene, piece.container as unknown as DragTarget, slot.x, slot.y);
    this.snapTweens.set(piece, tween);
  }

  /** Whether a slot currently holds at least one piece. */
  private isOccupied(slot: BoardSlot<TPiece>): boolean {
    return slot.capacity === "single" ? slot.occupiedBy !== null : slot.pieces.length > 0;
  }

  /** A slot's placed pieces in occupancy order, empty when free. */
  private occupantsOf(slot: BoardSlot<TPiece>): TPiece[] {
    if (slot.capacity === "single") return slot.occupiedBy ? [slot.occupiedBy] : [];
    return [...slot.pieces];
  }

  /** Whether the piece already occupies the slot. */
  private holdsPiece(slot: BoardSlot<TPiece>, piece: TPiece): boolean {
    return slot.capacity === "single" ? slot.occupiedBy === piece : slot.pieces.includes(piece);
  }

  /** Frees whichever slot currently holds the piece; the caller owns slotIndex. */
  private detachPiece(piece: TPiece): void {
    if (piece.slotIndex === null) return;
    const slot = this.slots[piece.slotIndex];
    if (!slot) return;
    if (slot.capacity === "single") {
      slot.occupiedBy = null;
    } else {
      slot.pieces = slot.pieces.filter((occupied) => occupied !== piece);
    }
  }

  /** Clears a slot's occupancy in both capacity modes. */
  private freeSlot(slot: BoardSlot<TPiece>): void {
    slot.occupiedBy = null;
    slot.pieces = [];
  }

  private handleDrop(piece: TPiece, zone: unknown): void {
    if (this.isLocked()) return;
    // A drop is never a tap, whatever the trailing pointerup looks like.
    piece.justDropped = true;
    const destIndex = this.slots.findIndex((slot) => slot.zone === zone);
    if (destIndex === -1) return;
    const destSlot = this.slots[destIndex];

    if (this.holdsPiece(destSlot, piece)) {
      // Dropped back onto its own slot — just snap.
      this.snap(piece, destSlot);
      return;
    }

    const sourceIndex = piece.slotIndex;

    if (destSlot.capacity === "multi") {
      // A multi slot accumulates: the piece joins its occupant list.
      this.detachPiece(piece);
      destSlot.pieces.push(piece);
      piece.slotIndex = destIndex;
      this.snap(piece, destSlot);
      this.callbacks.onDrop?.(piece, destIndex);
      this.refreshValidationGuard();
      return;
    }

    const occupant = destSlot.occupiedBy;
    if (occupant === null) {
      this.detachPiece(piece);
      destSlot.occupiedBy = piece;
      piece.slotIndex = destIndex;
      this.snap(piece, destSlot);
      this.callbacks.onDrop?.(piece, destIndex);
      this.refreshValidationGuard();
      return;
    }

    this.detachPiece(piece);
    const sourceSlot = sourceIndex !== null ? this.slots[sourceIndex] : null;
    destSlot.occupiedBy = piece;
    piece.slotIndex = destIndex;
    if (sourceSlot) {
      // Slot↔slot: the occupant slides to the dragging piece's source slot.
      if (sourceSlot.capacity === "single") {
        sourceSlot.occupiedBy = occupant;
      } else {
        sourceSlot.pieces.push(occupant);
      }
      occupant.slotIndex = sourceIndex;
      this.tweenTo(
        occupant.container,
        sourceSlot.x,
        sourceSlot.y,
        SWAP_DURATION,
        SWAP_REDUCED_DURATION,
      );
    } else {
      // Tray↔slot displacement: the occupant returns to its own source spot.
      occupant.slotIndex = null;
      this.tweenTo(
        occupant.container,
        occupant.originX,
        occupant.originY,
        this.bounceDuration,
        this.bounceReducedDuration,
      );
    }
    this.snap(piece, destSlot);
    this.callbacks.onDrop?.(piece, destIndex);
    this.refreshValidationGuard();
  }

  private correctMissedDrop(piece: TPiece): void {
    const container = piece.container;
    if (piece.slotIndex === null) {
      // Unplaced and dropped on empty area: bounce back to the source row.
      if (!this.isOverAnyZone(container.x, container.y)) {
        this.tweenHome(piece);
      }
      return;
    }
    // Placed and missed every zone: return to the slot center it belongs to.
    const slot = this.slots[piece.slotIndex];
    if (!slot) return;
    if (container.x === slot.x && container.y === slot.y) return;
    if (this.isOverAnyZone(container.x, container.y)) return;
    this.tweenTo(container, slot.x, slot.y, this.bounceDuration, this.bounceReducedDuration);
  }

  /**
   * The signature guard only matters while the board stays full: a board that
   * opened up (withdraw, displacement, bounce home) must be free to
   * re-validate the same arrangement once it fills again.
   */
  private refreshValidationGuard(): void {
    if (this.slots.some((slot) => !this.isOccupied(slot))) {
      this.lastValidatedSignature = null;
    }
  }

  private tryAutoValidate(): void {
    if (this.isLocked()) return;
    const placedIds = this.placedIds();
    if (this.validationTiming === "round-full") {
      if (this.slots.some((slot) => !this.isOccupied(slot))) return;
      const signature = placedIds.join("|");
      if (signature === this.lastValidatedSignature) return;
      this.lastValidatedSignature = signature;
    }
    this.callbacks.onValidate?.(placedIds);
  }
}
