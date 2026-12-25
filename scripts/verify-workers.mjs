import { spawn, spawnSync } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";
const root = process.cwd(),
  api = join(root, "apps/api"),
  mcp = join(root, "apps/mcp-server"),
  state = await mkdtemp(join(tmpdir(), "utilora-worker-test-"));
const admin = randomBytes(32).toString("hex");
const children = [];
const env = {
  ...process.env,
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_LOG_PATH: join(state, "logs"),
};
const apiUrl = "http://127.0.0.1:5488",
  mcpUrl = "http://127.0.0.1:5489";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function start(cwd, args, url) {
  const child = spawn("pnpm", ["exec", "wrangler", ...args], {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  children.push(child);
  let output = "";
  child.stdout.on("data", (d) => (output += d));
  child.stderr.on("data", (d) => (output += d));
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null)
      throw Error(`Worker exited (${child.exitCode})`);
    try {
      await fetch(url);
      return;
    } catch {
      await wait(250);
    }
  }
  throw Error(
    `Worker failed to start: ${output.slice(-500).replaceAll(admin, "[REDACTED]")}`,
  );
}
async function request(url, body, token, extra = {}) {
  return fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
try {
  const migrate = spawnSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "migrations",
      "apply",
      "utilora",
      "--local",
      "--persist-to",
      join(state, "d1"),
    ],
    { cwd: api, env, stdio: "pipe" },
  );
  assert.equal(migrate.status, 0, "Local D1 migration failed");
  await start(
    api,
    [
      "dev",
      "--port",
      "5488",
      "--ip",
      "127.0.0.1",
      "--persist-to",
      join(state, "d1"),
      "--var",
      `ADMIN_ACCESS_TOKEN:${admin}`,
    ],
    `${apiUrl}/health`,
  );
  assert.equal((await request(`${apiUrl}/health`)).status, 200);
  const account = randomUUID();
  assert.equal(
    (
      await request(
        `${apiUrl}/api/v1/admin/accounts`,
        {
          id: account,
          dailyLimit: 4,
          monthlyLimit: 10,
          minuteLimit: 10,
          credits: 10,
        },
        admin,
      )
    ).status,
    201,
  );
  const keyResponse = await request(
    `${apiUrl}/api/v1/admin/api-keys`,
    { accountId: account, name: "test", expiresAt: null },
    admin,
  );
  assert.equal(keyResponse.status, 201);
  const { token } = await keyResponse.json();
  const body = { mode: "of", a: 20, b: 150 };
  const response = await request(
    `${apiUrl}/api/v1/tools/percentage_calculator/execute`,
    body,
    token,
    { "Idempotency-Key": "test-1" },
  );
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).output, { value: 30 });
  assert.equal(
    (
      await request(
        `${apiUrl}/api/v1/tools/percentage_calculator/execute`,
        body,
        token,
        { "Idempotency-Key": "test-1" },
      )
    ).status,
    409,
  );
  console.log("Local D1-protected API execution and idempotency verified.");
  await start(
    api,
    [
      "dev",
      "--config",
      join(mcp, "wrangler.toml"),
      "--port",
      "5489",
      "--ip",
      "127.0.0.1",
      "--var",
      `API_URL:${apiUrl}`,
    ],
    `${mcpUrl}/mcp`,
  );
  const headers = {
    Accept: "application/json, text/event-stream",
    "MCP-Protocol-Version": "2025-06-18",
  };
  const rpc = (method, params, id) =>
    request(
      `${mcpUrl}/mcp`,
      { jsonrpc: "2.0", ...(id === undefined ? {} : { id }), method, params },
      token,
      headers,
    );
  const initialized = await rpc(
    "initialize",
    {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "utilora-verifier", version: "1" },
    },
    1,
  );
  assert.equal(initialized.status, 200);
  const init = await initialized.json();
  assert.equal(init.result.serverInfo.name, "utilora");
  await rpc("notifications/initialized", {}, undefined);
  const list = await rpc("tools/list", {}, 2);
  // Remote MCP entries (tools + discovery); keep in sync with
  // apps/mcp-server/remote.test.ts when the registry grows.
  assert.equal((await list.json()).result.tools.length, 861);
  const result = await rpc(
    "tools/call",
    { name: "percentage_calculator", arguments: body },
    3,
  );
  const call = await result.json();
  assert.equal(call.result.isError, false);
  assert.equal(JSON.parse(call.result.content[0].text).output.value, 30);
  const calculator = await rpc(
    "tools/call",
    { name: "basic_calculator", arguments: { expression: "12 + 8 * 3" } },
    4,
  );
  const calculatorCall = await calculator.json();
  assert.equal(calculatorCall.result.isError, false);
  assert.equal(
    JSON.parse(calculatorCall.result.content[0].text).output.result,
    36,
  );
  console.log(
    "Remote MCP Worker initialized, listed tools and executed through local API.",
  );
} finally {
  for (const child of children.reverse()) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {}
  }
  await wait(1000);
  await rm(state, { recursive: true, force: true });
}
