/**
 * Safely reads and parses JSON from browser localStorage.
 * Returns `fallback` if nothing is saved yet or if storage is blocked.
 */
export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/**
 * Safely saves any value as JSON into browser localStorage.
 */
export function saveToStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Ignore errors in private browsing or when storage is full. */
  }
}

/**
 * Safely removes a key from browser localStorage.
 */
export function removeFromStorage(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    /* Ignore errors in private browsing or when storage is unavailable. */
  }
}

/**
 * Checks once whether browser localStorage is available.
 */
export function isStorageBlocked(): boolean {
  try {
    localStorage.setItem('__arbor_storage_test', '1')
    localStorage.removeItem('__arbor_storage_test')
    return false
  } catch {
    return true
  }
}
