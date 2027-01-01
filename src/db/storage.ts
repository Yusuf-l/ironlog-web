import { buildInitialExercises } from '../data/exerciseCatalog';
import { IronLogState, UserSettings, normalizeExerciseName } from '../types/models';

const DB_NAME = 'ironlog_pwa_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'ironlog_state_v1';
const LOCAL_STORAGE_FALLBACK = 'ironlog_pwa_state_fallback_v1';

export function createDefaultSettings(): UserSettings {
  return {
    id: 1,
    weightIncrementKg: 2.5,
    fineWeightIncrementKg: 1.25,
    dumbbellVolumeMode: 'SINGLE_AS_ENTERED',
    bodyweightKg: null,
    isSeedInitialized: true,
    lastBackupAtMillis: null,
    useAmoledBlack: false,
    appTheme: 'MIDNIGHT',
  };
}

export function createInitialEmptyState(): IronLogState {
  const exercises = buildInitialExercises();
  return {
    exercises,
    workouts: [],
    personalRecords: [],
    workoutPlans: [],
    settings: createDefaultSettings(),
    nextId: exercises.length + 100,
  };
}

function hydrateWithCatalogUpdates(stored: IronLogState): IronLogState {
  const base = createInitialEmptyState();
  const baseByKey = new Map(
    base.exercises.map((e) => [`${normalizeExerciseName(e.name)}|${e.category}`, e])
  );
  const lowPullKey = `${normalizeExerciseName('Seated Cable Row (Low Pull / Lats)')}|PULL`;
  const legacyLowPullKey = `${normalizeExerciseName('Seated Cable Row (Lower Back)')}|PULL`;
  const syncedCatalogKeys = new Set([
    `${normalizeExerciseName('Seated Row')}|PULL`,
    `${normalizeExerciseName('Chest Press')}|PUSH`,
    `${normalizeExerciseName('Barbell Bench Press')}|PUSH`,
  ]);
  const hasNewLowPullAlready = stored.exercises.some(
    (e) => `${normalizeExerciseName(e.name)}|${e.category}` === lowPullKey
  );

  const exercises = stored.exercises.map((ex) => {
    const key = `${normalizeExerciseName(ex.name)}|${ex.category}`;
    if (!ex.isCustom && key === legacyLowPullKey && !hasNewLowPullAlready) {
      const updated = baseByKey.get(lowPullKey);
      if (updated) {
        return {
          ...ex,
          name: updated.name,
          normalizedName: updated.normalizedName,
          primaryMuscles: [...updated.primaryMuscles],
          secondaryMuscles: [...updated.secondaryMuscles],
          notes: updated.notes,
          updatedAt: Date.now(),
        };
      }
    }
    if (!ex.isCustom && syncedCatalogKeys.has(key)) {
      const updated = baseByKey.get(key);
      if (updated) {
        return {
          ...ex,
          primaryMuscles: [...updated.primaryMuscles],
          secondaryMuscles: [...updated.secondaryMuscles],
        };
      }
    }
    return ex;
  });

  const existingKeys = new Set(
    exercises.map((e) => `${normalizeExerciseName(e.name)}|${e.category}`)
  );
  let nextId = Math.max(
    stored.nextId ?? 0,
    ...exercises.map((e) => e.id + 1),
    ...(stored.workouts ?? []).map((w) => w.id + 1),
    ...(stored.workoutPlans ?? []).map((p) => p.id + 1),
    200
  );

  for (const builtIn of base.exercises) {
    const key = `${normalizeExerciseName(builtIn.name)}|${builtIn.category}`;
    if (!existingKeys.has(key)) {
      exercises.push({ ...builtIn, id: nextId++ });
      existingKeys.add(key);
    }
  }

  return {
    ...base,
    ...stored,
    exercises,
    workoutPlans: Array.isArray(stored.workoutPlans) ? stored.workoutPlans : [],
    settings: { ...createDefaultSettings(), ...(stored.settings ?? {}) },
    nextId,
  };
}

export function loadLocalStorageStateSync(): IronLogState | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_STORAGE_FALLBACK) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IronLogState;
    if (parsed && Array.isArray(parsed.exercises) && Array.isArray(parsed.workouts)) {
      return hydrateWithCatalogUpdates(parsed);
    }
  } catch {
    // Ignore corrupt or blocked localStorage
  }
  return null;
}

function openDb(timeoutMs = 1500): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('IndexedDB open timeout'));
      }
    }, timeoutMs);

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(req.result);
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error ?? new Error('Failed to open IndexedDB'));
        }
      };
      req.onblocked = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('IndexedDB blocked'));
        }
      };
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    }
  });
}

export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Ignore on unsupported browsers
  }
}

export async function loadIronLogState(): Promise<IronLogState> {
  try {
    const db = await openDb();
    const stored = await new Promise<IronLogState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as IronLogState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (stored && Array.isArray(stored.exercises) && Array.isArray(stored.workouts)) {
      return hydrateWithCatalogUpdates(stored);
    }
  } catch {
    // Fall back to localStorage
  }

  const fromLs = loadLocalStorageStateSync();
  if (fromLs) return fromLs;

  const fresh = createInitialEmptyState();
  saveIronLogState(fresh).catch(() => {});
  return fresh;
}

export async function saveIronLogState(state: IronLogState): Promise<void> {
  try {
    localStorage.setItem(LOCAL_STORAGE_FALLBACK, JSON.stringify(state));
  } catch {
    // Ignore quota errors on mirror
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore if IDB blocked (e.g., private browsing)
  }
}
