export type SaveStatus = "saved" | "unsaved" | "saving" | "failed";

interface AutosaveOptions<Changes> {
  save: (changes: Changes) => Promise<unknown>;
  onStatus: (status: SaveStatus) => void;
  delay?: number;
}

/**
 * Saves changes a short time after the last one. Only one request runs at a time, so an old text
 * can never arrive after a newer one. Failed changes are kept and sent again with the next save.
 */
export function createAutosave<Changes extends object>({
  save,
  onStatus,
  delay = 2000,
}: AutosaveOptions<Changes>) {
  let waiting: Partial<Changes> = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<boolean> | null = null;

  async function saveAll(): Promise<boolean> {
    // The loop also saves what was typed while the last request was on its way.
    while (Object.keys(waiting).length > 0) {
      const changes = waiting;
      waiting = {};
      onStatus("saving");
      try {
        await save(changes as Changes);
      } catch {
        // Newer values win over the ones that failed.
        waiting = { ...changes, ...waiting };
        onStatus("failed");
        return false;
      }
    }
    onStatus("saved");
    return true;
  }

  /** Saves now. Gives true when everything is on the server. */
  function flush(): Promise<boolean> {
    clearTimeout(timer);
    running ??= saveAll().finally(() => {
      running = null;
    });
    return running;
  }

  function change(changes: Partial<Changes>) {
    waiting = { ...waiting, ...changes };
    onStatus("unsaved");
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }

  return { change, flush };
}
