// wait.ts — polling helper of live:open. Ported via Hakobi from obsidian-manabi's test/live/wait.ts.

export interface WaitOptions {
	timeoutMs: number;
	intervalMs?: number;
	/** Named in the timeout error, e.g. "workspace layout ready". */
	what: string;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Calls `probe` until it returns a truthy value and resolves that value.
 * A probe that throws stops the wait at once (a fatal condition, such as
 * Obsidian exiting); probes that may fail transiently catch and return null.
 */
export async function waitFor<T>(probe: () => Promise<T | null | undefined | false>, options: WaitOptions): Promise<T> {
	const { timeoutMs, intervalMs = 250, what } = options;
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const value = await probe();
		if (value) return value;
		if (Date.now() >= deadline) throw new Error(`Timed out after ${timeoutMs} ms waiting for ${what}`);
		await sleep(Math.min(intervalMs, Math.max(0, deadline - Date.now())));
	}
}
