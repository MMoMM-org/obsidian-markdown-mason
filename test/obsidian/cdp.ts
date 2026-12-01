// cdp.ts — minimal Chrome DevTools Protocol client for live:open: target
// discovery over `/json/list` and `Runtime.evaluate` over Node's built-in
// WebSocket (Node 22+). No dependency.
// Ported via Hakobi from obsidian-manabi's test/live/cdp.ts (input/screenshot calls dropped).

import { get } from "node:http";

export interface CdpTransport {
	send(text: string): void;
	onMessage(callback: (text: string) => void): void;
	onClose(callback: (reason: string) => void): void;
	close(): void;
}

interface Pending {
	method: string;
	resolve(value: unknown): void;
	reject(error: Error): void;
	timer: ReturnType<typeof setTimeout>;
}

interface EvaluateResult {
	result: { type: string; value?: unknown };
	exceptionDetails?: { text?: string; exception?: { description?: string } };
}

export class CdpClient {
	private nextId = 1;
	private readonly pending = new Map<number, Pending>();
	private closedReason: string | null = null;

	constructor(private readonly transport: CdpTransport) {
		transport.onMessage((text) => this.receive(text));
		transport.onClose((reason) => this.fail(`CDP socket closed: ${reason}`));
	}

	send<T = unknown>(method: string, params?: Record<string, unknown>, timeoutMs = 30_000): Promise<T> {
		if (this.closedReason !== null) return Promise.reject(new Error(`${method}: ${this.closedReason}`));
		const id = this.nextId++;
		return new Promise<T>((resolve, reject) => {
			const timer = setTimeout(() => {
				this.pending.delete(id);
				reject(new Error(`${method} timed out after ${timeoutMs} ms`));
			}, timeoutMs);
			this.pending.set(id, { method, resolve: resolve as (value: unknown) => void, reject, timer });
			try {
				this.transport.send(JSON.stringify(params === undefined ? { id, method } : { id, method, params }));
			} catch (error) {
				clearTimeout(timer);
				this.pending.delete(id);
				reject(new Error(`${method}: send failed: ${error instanceof Error ? error.message : String(error)}`));
			}
		});
	}

	/** `Runtime.evaluate` in the page: awaits a returned promise, returns the value as JSON; rejects on an exception. */
	async evaluate<T = unknown>(expression: string, timeoutMs?: number): Promise<T> {
		const reply = await this.send<EvaluateResult>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, timeoutMs);
		if (reply.exceptionDetails) {
			const details = reply.exceptionDetails;
			throw new Error(`Evaluation failed: ${details.exception?.description ?? details.text ?? "unknown exception"}`);
		}
		return reply.result.value as T;
	}

	close(): void {
		this.fail("CDP client closed");
		this.transport.close();
	}

	private receive(text: string): void {
		let message: { id?: number; result?: unknown; error?: { message?: string } };
		try {
			message = JSON.parse(text) as typeof message;
		} catch {
			return;
		}
		if (message.id === undefined) return; // an event; none subscribed
		const call = this.pending.get(message.id);
		if (!call) return;
		this.pending.delete(message.id);
		clearTimeout(call.timer);
		if (message.error) call.reject(new Error(`${call.method} failed: ${message.error.message ?? JSON.stringify(message.error)}`));
		else call.resolve(message.result);
	}

	private fail(reason: string): void {
		this.closedReason ??= reason;
		for (const [id, call] of this.pending) {
			clearTimeout(call.timer);
			call.reject(new Error(`${call.method}: ${reason}`));
			this.pending.delete(id);
		}
	}
}

export interface CdpTarget {
	id: string;
	type: string;
	title: string;
	url: string;
	webSocketDebuggerUrl?: string;
}

/** The targets of a running Electron (`GET http://127.0.0.1:port/json/list`). */
export function listTargets(port: number, timeoutMs = 2_000): Promise<CdpTarget[]> {
	return new Promise((resolve, reject) => {
		const request = get({ host: "127.0.0.1", port, path: "/json/list", timeout: timeoutMs }, (response) => {
			const chunks: Buffer[] = [];
			response.on("data", (chunk: Buffer) => chunks.push(chunk));
			response.on("end", () => {
				if (response.statusCode !== 200) return reject(new Error(`/json/list answered HTTP ${response.statusCode ?? "?"}`));
				try {
					resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")) as CdpTarget[]);
				} catch (error) {
					reject(error instanceof Error ? error : new Error(String(error)));
				}
			});
		});
		request.on("timeout", () => request.destroy(new Error(`/json/list timed out after ${timeoutMs} ms`)));
		request.on("error", reject);
	});
}

/** The vault window: a page with a debugger URL, not the vault chooser (starter.html) or devtools. */
export function pickWorkspaceTarget(targets: CdpTarget[]): CdpTarget | null {
	return (
		targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl !== undefined && t.url.startsWith("app://") && !t.url.includes("starter")) ??
		null
	);
}

/** True when Obsidian shows its vault chooser: the profile's vault registry was not used. */
export function showsVaultChooser(targets: CdpTarget[]): boolean {
	return targets.some((t) => t.type === "page" && t.url.includes("starter"));
}

/** A {@link CdpTransport} over Node's global WebSocket (Node 22+). */
export function connectWebSocket(url: string, timeoutMs = 10_000): Promise<CdpTransport> {
	const Socket = (globalThis as { WebSocket?: typeof WebSocket }).WebSocket;
	if (!Socket) return Promise.reject(new Error("No global WebSocket: live:open needs Node 22 or newer"));
	return new Promise((resolve, reject) => {
		const socket = new Socket(url);
		const timer = setTimeout(() => {
			socket.close();
			reject(new Error(`Connecting to ${url} timed out after ${timeoutMs} ms`));
		}, timeoutMs);
		const closeListeners: ((reason: string) => void)[] = [];
		socket.addEventListener("close", (event) => {
			for (const listener of closeListeners) listener(`code ${event.code}${event.reason ? ` (${event.reason})` : ""}`);
		});
		socket.addEventListener("error", () => {
			clearTimeout(timer);
			reject(new Error(`WebSocket error on ${url}`));
		});
		socket.addEventListener("open", () => {
			clearTimeout(timer);
			resolve({
				send: (text) => socket.send(text),
				onMessage: (callback) =>
					socket.addEventListener("message", (event) => {
						if (typeof event.data === "string") callback(event.data);
					}),
				onClose: (callback) => closeListeners.push(callback),
				close: () => socket.close(),
			});
		});
	});
}
