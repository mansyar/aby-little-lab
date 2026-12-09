/** Raw environment slice the e2e port resolver reads. */
export interface E2ePortEnv {
  E2E_PORT?: string;
  E2E_BASE_URL?: string;
}

/** Managed preview-server plan handed to Playwright's `webServer` option. */
export interface E2eWebServerPlan {
  command: string;
  url: string;
  reuseExistingServer: false;
  timeout: number;
}

/** Resolution outcome: external base URL, or a managed plan with its port. */
export interface E2ePlan {
  baseURL: string;
  port: number | null;
  webServer: E2eWebServerPlan | undefined;
}

/**
 * Parse a raw `E2E_PORT` value: `null` when unset/blank, the port when a
 * valid integer in 1–65535, otherwise throws so an invalid override fails
 * loud before any server starts.
 */
export declare function parseE2ePort(raw: string | undefined): number | null;

/**
 * Resolve the managed preview port: a valid `E2E_PORT` override wins,
 * otherwise the OS assigns a free loopback port. Invalid overrides throw.
 */
export declare function resolveE2ePort(env: E2ePortEnv): Promise<number>;

/**
 * Compute the e2e server plan: external `E2E_BASE_URL` mode (no managed
 * server) or managed mode with a strict-port preview server that never
 * reuses an existing server.
 */
export declare function resolveE2ePlan(env: E2ePortEnv): Promise<E2ePlan>;
