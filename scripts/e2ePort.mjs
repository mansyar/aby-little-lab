import { createServer } from "node:net";

const MIN_PORT = 1;
const MAX_PORT = 65535;

/**
 * Parse a raw `E2E_PORT` value. Unset or blank means "no override" (`null`);
 * anything else must be a decimal integer in 1–65535. Invalid values throw
 * so a bad override fails loud before any server starts — never silently
 * falling back to a default or a probed port.
 */
export function parseE2ePort(raw) {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      `Invalid E2E_PORT ${JSON.stringify(raw)}: expected an integer port in ${MIN_PORT}-${MAX_PORT}.`,
    );
  }
  const port = Number(trimmed);
  if (port < MIN_PORT || port > MAX_PORT) {
    throw new Error(
      `Invalid E2E_PORT ${JSON.stringify(raw)}: expected an integer port in ${MIN_PORT}-${MAX_PORT}.`,
    );
  }
  return port;
}

/**
 * Ask the OS for a currently-free loopback port by binding port 0 and
 * releasing it. The caller must bind the returned port immediately with
 * `--strictPort` so that losing the race to another process fails loud
 * instead of serving that process's build.
 */
async function findFreePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : null;
  await new Promise((resolve) => server.close(resolve));
  if (port === null) {
    throw new Error("Could not determine a free port for the managed e2e server.");
  }
  return port;
}

/**
 * Resolve the managed preview port: a valid `E2E_PORT` override wins,
 * otherwise the OS assigns a free loopback port. Invalid overrides throw.
 */
export async function resolveE2ePort(env) {
  const override = parseE2ePort(env.E2E_PORT);
  if (override !== null) return override;
  return findFreePort();
}

/**
 * Compute the e2e server plan. External `E2E_BASE_URL` mode starts no
 * managed server and uses that URL verbatim. Managed mode serves the
 * production preview on the resolved port with `reuseExistingServer: false`
 * and vite `--strictPort`, so a run never attaches to another worktree's
 * server and an occupied port fails loud.
 */
export async function resolveE2ePlan(env) {
  if (env.E2E_BASE_URL) {
    return { baseURL: env.E2E_BASE_URL, port: null, webServer: undefined };
  }
  const port = await resolveE2ePort(env);
  const url = `http://127.0.0.1:${port}`;
  return {
    baseURL: url,
    port,
    webServer: {
      command: `node node_modules/vite/bin/vite.js preview --port ${port} --strictPort --host 127.0.0.1`,
      url,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  };
}
