import { FINALE } from "./config";

const KEY = `finale:${FINALE.season}:seen`;

export function hasSeenFinale(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    // No storage: treat as seen, or it would open on every single page load.
    return true;
  }
}

export function markFinaleSeen(): void {
  try {
    localStorage.setItem(KEY, new Date().toISOString());
  } catch {
    /* non-fatal */
  }
}
