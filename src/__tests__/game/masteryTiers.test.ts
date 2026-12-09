import { describe, expect, it } from "vitest";
import { crossedTier, MASTERY_TIER_THRESHOLDS, tierOf } from "../../game/masteryTiers";

describe("masteryTiers", () => {
  describe("MASTERY_TIER_THRESHOLDS", () => {
    it("are 1, 5 and 15 wins for tiers 1, 2 and 3", () => {
      expect(MASTERY_TIER_THRESHOLDS).toEqual([1, 5, 15]);
    });
  });

  describe("tierOf", () => {
    it.each([
      [0, 0],
      [1, 1],
      [4, 1],
      [5, 2],
      [14, 2],
      [15, 3],
    ])("maps %i wins to tier %i (AC-1 boundary)", (wins, tier) => {
      expect(tierOf(wins)).toBe(tier);
    });

    it("stays at tier 3 beyond the top threshold", () => {
      expect(tierOf(16)).toBe(3);
      expect(tierOf(100)).toBe(3);
    });

    it("derives tier 3 retroactively from lifetime wins (restore-jump, FR-5)", () => {
      expect(tierOf(20)).toBe(3);
    });

    it("treats counts below the first threshold as tier 0", () => {
      expect(tierOf(-1)).toBe(0);
      expect(tierOf(Number.NaN)).toBe(0);
    });
  });

  describe("crossedTier", () => {
    it("reports the tier crossed at each threshold", () => {
      expect(crossedTier(0, 1)).toBe(1);
      expect(crossedTier(4, 5)).toBe(2);
      expect(crossedTier(14, 15)).toBe(3);
    });

    it("reports null for a win that stays within the same tier", () => {
      expect(crossedTier(0, 0)).toBeNull();
      expect(crossedTier(1, 2)).toBeNull();
      expect(crossedTier(5, 6)).toBeNull();
      expect(crossedTier(15, 16)).toBeNull();
    });

    it("reports only the highest tier when several are crossed at once", () => {
      expect(crossedTier(0, 15)).toBe(3);
      expect(crossedTier(4, 15)).toBe(3);
      expect(crossedTier(0, 5)).toBe(2);
    });

    it("reports null when wins decrease (profile reset derives silently, FR-5)", () => {
      expect(crossedTier(15, 0)).toBeNull();
      expect(crossedTier(20, 0)).toBeNull();
    });
  });
});
