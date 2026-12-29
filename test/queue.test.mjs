// node --test test/queue.test.mjs
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

process.env.PI_HELPER_QUEUE = "local, cloud/slow";
const dir = mkdtempSync(join(tmpdir(), "queue-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const main = join(dir, "main.jsonl"), helper = join(dir, "helper.jsonl");
writeFileSync(main, JSON.stringify({ type: "session" }) + "\n");
writeFileSync(helper, JSON.stringify({ type: "session", parentSession: main }) + "\n");
let copies = 0;
async function session({ provider = "local", id = "m", parent = main, hasUI = false, signal } = {}) {
  const on = {};
  (await import(`../src/index.ts?copy=${++copies}`)).default({ on: (e, f) => (on[e] = f) });
  const s = { on, started: false };
  s.ask = () => on.context({}, { hasUI, signal, model: { provider, id }, sessionManager: { getHeader: () => ({ parentSession: parent }) } }).then(() => (s.started = true));
  return s;
}
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

test("helpers on a queued model take turns; everyone else goes ahead", async () => {
  const [a, b, c, other, chat, nested, slow, fast] = await Promise.all([session(), session(), session(), session({ provider: "cloud" }), session({ hasUI: true }), session({ parent: helper }), session({ provider: "cloud", id: "slow" }), session({ provider: "cloud", id: "fast" })]);
  await a.ask();
  const waiting = [b.ask(), c.ask(), slow.ask()];
  await Promise.all([other.ask(), chat.ask(), nested.ask(), fast.ask(), a.ask()]);
  await rest(700);
  assert.deepEqual([b.started, c.started, slow.started], [false, false, false]);
  a.on.agent_settled();
  await waiting[0];
  assert.deepEqual([c.started, slow.started], [false, false]);
  b.on.session_shutdown();
  await waiting[1];
  c.on.agent_settled();
  await waiting[2];
  slow.on.agent_settled();
});
test("a helper that is stopped while it waits leaves the queue", async () => {
  const stop = new AbortController(), [a, b, c] = await Promise.all([session(), session({ signal: stop.signal }), session()]);
  await a.ask();
  const second = b.ask(), third = c.ask();
  stop.abort();
  await second;
  a.on.agent_settled();
  await third;
  c.on.agent_settled();
});
