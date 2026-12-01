// emergency.ts — Ctrl-C / SIGTERM / exit cleanup of live:open: kill Obsidian,
// synchronously remove the session's temp dirs, then re-raise the signal.
// Handlers exist only while something is registered.
// Ported via Hakobi from obsidian-manabi's test/live/emergency.ts.

const SIGNALS = ["SIGINT", "SIGTERM"] as const;

/** The parts of `process` used here; injectable for unit tests. */
export interface ProcessLike {
	pid: number;
	on(event: string, listener: (...args: unknown[]) => void): unknown;
	off(event: string, listener: (...args: unknown[]) => void): unknown;
	kill(pid: number, signal?: string): unknown;
}

export interface EmergencyEntry {
	/** Kills the Obsidian process (synchronously, e.g. SIGKILL). */
	kill(): void;
	/** Directories this session owns: only these are removed. */
	dirs: string[];
}

export interface EmergencyCleanup {
	/** Registers a session; the returned function unregisters it. */
	register(entry: EmergencyEntry): () => void;
	/** Number of installed listeners (exit + signals); 0 when nothing is registered. */
	listenerCount(): number;
}

export function createEmergencyCleanup(proc: ProcessLike, removeDirSync: (dir: string) => void): EmergencyCleanup {
	const entries = new Set<EmergencyEntry>();
	let installed = false;

	const cleanAll = () => {
		for (const entry of entries) {
			try {
				entry.kill();
			} catch {
				// already gone
			}
			for (const dir of entry.dirs) {
				try {
					removeDirSync(dir);
				} catch {
					// best effort while the process is going down
				}
			}
		}
		entries.clear();
	};

	const onExit = () => {
		cleanAll();
		uninstall();
	};
	const onSignal = (signal: unknown) => {
		cleanAll();
		uninstall();
		proc.kill(proc.pid, String(signal));
	};

	function install(): void {
		if (installed) return;
		installed = true;
		proc.on("exit", onExit);
		for (const signal of SIGNALS) proc.on(signal, onSignal);
	}

	function uninstall(): void {
		if (!installed) return;
		installed = false;
		proc.off("exit", onExit);
		for (const signal of SIGNALS) proc.off(signal, onSignal);
	}

	return {
		register(entry) {
			entries.add(entry);
			install();
			return () => {
				entries.delete(entry);
				if (entries.size === 0) uninstall();
			};
		},
		listenerCount: () => (installed ? 1 + SIGNALS.length : 0),
	};
}
