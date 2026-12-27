/**
 * Non-destructive localStorage schema migration helper.
 * Preserves all existing tokens, preferences, and onboarding state across app updates.
 */
const STORAGE_VERSION_KEY = 'bugar_storage_schema_version';
const CURRENT_STORAGE_VERSION = '1';

const KNOWN_JSON_KEYS = ['bugar_account_cache', 'bugar_last_guided_workout'] as const;

export function runSafeStorageMigration(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }

  try {
    const existingVersion = localStorage.getItem(STORAGE_VERSION_KEY);
    if (existingVersion === CURRENT_STORAGE_VERSION) {
      return;
    }

    // Validate JSON cache keys without touching valid data or tokens
    for (const key of KNOWN_JSON_KEYS) {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try {
          JSON.parse(raw);
        } catch {
          // Only drop corrupted unparseable cache entries
          localStorage.removeItem(key);
        }
      }
    }

    // Normalize server URL only if it contains whitespace or trailing slashes
    const rawServerUrl = localStorage.getItem('bugar_server_url');
    if (rawServerUrl !== null) {
      const normalized = rawServerUrl.trim().replace(/\/+$/, '');
      if (normalized && normalized !== rawServerUrl) {
        localStorage.setItem('bugar_server_url', normalized);
      }
    }

    // Mark current storage schema version while keeping all existing keys intact
    localStorage.setItem(STORAGE_VERSION_KEY, CURRENT_STORAGE_VERSION);
  } catch {
    // Ignore storage quota or restricted-mode errors gracefully
  }
}
