import { describe, expect, it } from "vitest";
import { parseE2ePort, resolveE2ePlan, resolveE2ePort } from "../../../scripts/e2ePort.mjs";

/**
 * Phase 1 of track 20261209-fast-parallel-safe-tests (FR-1): the managed
 * Playwright preview server must never collide with, or silently reuse,
 * another worktree's server. These tests pin the resolver contract behind
 * `playwright.config.ts`: a valid `E2E_PORT` override is honored, invalid
 * values fail loud before any server starts, an unset override selects a
 * free port, managed mode never reuses an existing server, and external
 * `E2E_BASE_URL` mode starts no managed server at all.
 */

describe("parseE2ePort", () => {
  it.each(["4173", "1", "65535"])("parses valid port %s", (raw) => {
    expect(parseE2ePort(raw)).toBe(Number(raw));
  });

  it("trims surrounding whitespace", () => {
    expect(parseE2ePort(" 5199 ")).toBe(5199);
  });

  it.each([undefined, "", "   "])("treats %j as unset", (raw) => {
    expect(parseE2ePort(raw)).toBeNull();
  });

  it.each(["abc", "41.5", "0", "-1", "65536", "99999", "4173x"])(
    "fails loud on invalid port %s",
    (raw) => {
      expect(() => parseE2ePort(raw)).toThrow(/E2E_PORT/);
    },
  );
});

describe("resolveE2ePort", () => {
  it("honors a valid E2E_PORT override", async () => {
    await expect(resolveE2ePort({ E2E_PORT: "5199" })).resolves.toBe(5199);
  });

  it("rejects an invalid E2E_PORT override", async () => {
    await expect(resolveE2ePort({ E2E_PORT: "abc" })).rejects.toThrow(/E2E_PORT/);
  });

  it("selects an in-range port when E2E_PORT is unset", async () => {
    const port = await resolveE2ePort({});
    expect(port).toBeGreaterThan(0);
    expect(port).toBeLessThanOrEqual(65535);
  });

  it("selects distinct ports for concurrent unset resolutions", async () => {
    const [a, b] = await Promise.all([resolveE2ePort({}), resolveE2ePort({})]);
    expect(a).not.toBe(b);
  });
});

describe("resolveE2ePlan", () => {
  it("external mode: no managed server, baseURL from E2E_BASE_URL", async () => {
    const plan = await resolveE2ePlan({ E2E_BASE_URL: "http://10.0.0.5:8080" });
    expect(plan.webServer).toBeUndefined();
    expect(plan.baseURL).toBe("http://10.0.0.5:8080");
    expect(plan.port).toBeNull();
  });

  it("managed mode: strict-port preview server that never reuses", async () => {
    const plan = await resolveE2ePlan({});
    expect(plan.webServer?.reuseExistingServer).toBe(false);
    expect(plan.webServer?.command).toContain("--strictPort");
    expect(plan.port).not.toBeNull();
    expect(plan.baseURL).toBe(`http://127.0.0.1:${plan.port}`);
    expect(plan.webServer?.url).toBe(plan.baseURL);
    expect(plan.webServer?.command).toContain(`--port ${plan.port}`);
  });

  it("managed mode with E2E_PORT override targets that port", async () => {
    const plan = await resolveE2ePlan({ E2E_PORT: "5299" });
    expect(plan.port).toBe(5299);
    expect(plan.webServer?.command).toContain("--port 5299");
    expect(plan.baseURL).toBe("http://127.0.0.1:5299");
  });

  it("managed mode rejects an invalid E2E_PORT before planning a server", async () => {
    await expect(resolveE2ePlan({ E2E_PORT: "99999" })).rejects.toThrow(/E2E_PORT/);
  });
});
