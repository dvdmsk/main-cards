/**
 * Reads and parses a JSON value from localStorage, returning fallback on error or missing key.
 */
export function readJsonStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const initial = fallback();
      writeJsonStorage(key, initial);
      return initial;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

/**
 * Serializes a value to localStorage, ignoring storage quota or availability errors.
 */
export function writeJsonStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or unavailable
  }
}
