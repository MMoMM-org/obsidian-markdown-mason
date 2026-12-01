// @vitest-environment node
// cdp.test.ts — the CDP client's request/response matching over a fake
// transport, target picking, and the waitFor polling helper of live:open.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CdpClient, pickWorkspaceTarget, showsVaultChooser, type CdpTarget, type CdpTransport } from "./cdp";
import { waitFor } from "./wait";

interface FakeTransport extends CdpTransport {
	sent: { id: number; method: string; params?: unknown }[];
	reply(message: unknown): void;
	drop(reason: string): void;
	closed: boolean;
}

function fakeTransport(): FakeTransport {
	let onMessage: (text: string) => void = () => undefined;
	let onClose: (reason: string) => void = () => undefined;
	const transport: FakeTransport = {
		sent: [],
		closed: false,
		send: (text) => void transport.sent.push(JSON.parse(text) as FakeTransport["sent"][number]),
		onMessage: (callback) => void (onMessage = callback),
		onClose: (callback) => void (onClose = callback),
		close: () => void (transport.closed = true),
		reply: (message) => onMessage(JSON.stringify(message)),
		drop: (reason) => onClose(reason),
	};
	return transport;
}

describe("CdpClient", () => {
	afterEach(() => vi.useRealTimers());

	it("resolves the call whose id the reply carries", async () => {
		const t = fakeTransport();
		const client = new CdpClient(t);
		const first = client.send("A.one");
		const second = client.send("B.two", { x: 1 });
		expect(t.sent).toEqual([{ id: 1, method: "A.one" }, { id: 2, method: "B.two", params: { x: 1 } }]);
		t.reply({ method: "Some.event", params: {} });
		t.reply({ id: 2, result: "two" });
		t.reply({ id: 1, result: "one" });
		await expect(second).resolves.toBe("two");
		await expect(first).resolves.toBe("one");
	});

	it("rejects on an error reply", async () => {
		const t = fakeTransport();
		const call = new CdpClient(t).send("A.fail");
		t.reply({ id: 1, error: { message: "nope" } });
		await expect(call).rejects.toThrow("A.fail failed: nope");
	});

	it("rejects a call that gets no reply in time", async () => {
		vi.useFakeTimers();
		const call = new CdpClient(fakeTransport()).send("A.slow", undefined, 1_000);
		const assertion = expect(call).rejects.toThrow("A.slow timed out after 1000 ms");
		await vi.advanceTimersByTimeAsync(1_000);
		await assertion;
	});

	it("rejects pending calls on close() and refuses new ones", async () => {
		const t = fakeTransport();
		const client = new CdpClient(t);
		const pending = client.send("A.pending");
		client.close();
		expect(t.closed).toBe(true);
		await expect(pending).rejects.toThrow("A.pending: CDP client closed");
		await expect(client.send("A.later")).rejects.toThrow("A.later: CDP client closed");
	});

	it("rejects pending calls when the socket closes", async () => {
		const t = fakeTransport();
		const pending = new CdpClient(t).send("A.pending");
		t.drop("code 1006");
		await expect(pending).rejects.toThrow("CDP socket closed: code 1006");
	});

	it("evaluate returns the value and throws on exceptionDetails", async () => {
		const t = fakeTransport();
		const client = new CdpClient(t);
		const ok = client.evaluate<number>("1 + 1");
		expect(t.sent[0]).toEqual({ id: 1, method: "Runtime.evaluate", params: { expression: "1 + 1", awaitPromise: true, returnByValue: true } });
		t.reply({ id: 1, result: { result: { type: "number", value: 2 } } });
		await expect(ok).resolves.toBe(2);
		const bad = client.evaluate("app.nope()");
		t.reply({ id: 2, result: { result: { type: "object" }, exceptionDetails: { exception: { description: "TypeError: app.nope is not a function" } } } });
		await expect(bad).rejects.toThrow("Evaluation failed: TypeError: app.nope is not a function");
	});
});

describe("CDP targets", () => {
	const target = (url: string, type = "page", ws = true): CdpTarget => ({
		id: url,
		type,
		title: "",
		url,
		...(ws ? { webSocketDebuggerUrl: `ws://127.0.0.1/${url}` } : {}),
	});
	const starter = target("app://obsidian.md/starter.html");
	const devtools = target("devtools://devtools/bundled/inspector.html");
	const worker = target("app://obsidian.md/worker.js", "service_worker");
	const workspace = target("app://obsidian.md/index.html");

	it("picks the vault window, skipping the vault chooser, devtools, workers and targets without a socket", () => {
		expect(pickWorkspaceTarget([starter, devtools, worker, target("app://obsidian.md/index.html", "page", false), workspace])).toBe(workspace);
		expect(pickWorkspaceTarget([starter, devtools, worker])).toBeNull();
	});

	it("detects the vault chooser", () => {
		expect(showsVaultChooser([devtools, starter])).toBe(true);
		expect(showsVaultChooser([workspace, devtools])).toBe(false);
	});
});

describe("waitFor", () => {
	it("returns the first truthy value", async () => {
		const values = [null, false, undefined, "ready", "later"];
		const probe = vi.fn(() => Promise.resolve(values.shift()));
		await expect(waitFor(probe, { timeoutMs: 1_000, intervalMs: 1, what: "x" })).resolves.toBe("ready");
		expect(probe).toHaveBeenCalledTimes(4);
	});

	it("times out naming what it waited for", async () => {
		await expect(waitFor(() => Promise.resolve(null), { timeoutMs: 20, intervalMs: 5, what: "workspace layout ready" })).rejects.toThrow(
			"Timed out after 20 ms waiting for workspace layout ready",
		);
	});

	it("stops at once when the probe throws", async () => {
		const probe = vi.fn(() => Promise.reject(new Error("Obsidian exited during start")));
		await expect(waitFor(probe, { timeoutMs: 1_000, what: "x" })).rejects.toThrow("Obsidian exited during start");
		expect(probe).toHaveBeenCalledOnce();
	});
});
