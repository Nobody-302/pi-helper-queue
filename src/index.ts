/**
 * Helpers (sub-agents) on a local model take turns.
 *
 * A local model server often keeps only one big conversation in its cache. Helpers that run side by side push each
 * other out, and each one is then read again from the start on its next step, which can take minutes.
 *
 *   PI_HELPER_QUEUE   which models this is for: provider or provider/model, separated by commas.
 *                     Without it, nothing waits.
 *
 * A helper waits here before its first request until the helper ahead of it is completely finished. The main
 * chat never waits, other models are not touched, and a helper's own helpers go straight through (they would
 * otherwise wait for the one that is waiting for them).
 */
import { closeSync, openSync, readSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const QUEUED = new Set((process.env.PI_HELPER_QUEUE ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const isQueued = (model?: { provider: string; id: string }) => Boolean(model && (QUEUED.has(model.provider) || QUEUED.has(`${model.provider}/${model.id}`)));

// One line for the whole Pi process: every helper session loads its own copy of this file.
const queue: object[] = ((globalThis as any)[Symbol.for("pi-helper-queue")] ??= []);

/** True if the session file was itself started by another session. */
function hasParent(file: string): boolean {
	try {
		const fd = openSync(file, "r");
		const buf = Buffer.alloc(8192);
		const n = readSync(fd, buf, 0, buf.length, 0);
		closeSync(fd);
		return Boolean(JSON.parse(buf.toString("utf8", 0, n).split("\n")[0]).parentSession);
	} catch {
		return false;
	}
}

export default function (pi: ExtensionAPI) {
	const me = {};
	const leave = () => {
		const at = queue.indexOf(me);
		if (at >= 0) queue.splice(at, 1);
	};

	pi.on("context", async (_event, ctx) => {
		if (ctx.hasUI || !isQueued(ctx.model)) return;
		const parent = ctx.sessionManager.getHeader()?.parentSession;
		if (!parent || hasParent(parent)) return; // the main chat, or a helper's own helper
		if (!queue.includes(me)) queue.push(me);
		while (queue[0] !== me) {
			if (ctx.signal?.aborted) return leave();
			await new Promise((done) => setTimeout(done, 500));
		}
	});

	pi.on("agent_settled", leave);
	pi.on("session_shutdown", leave);
}
