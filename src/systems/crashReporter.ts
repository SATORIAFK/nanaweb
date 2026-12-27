export const CRASH_STORAGE_KEY = 'nanas_little_universe_last_crash_v1';

export interface CrashRecord {
  kind: 'error' | 'unhandledrejection' | 'react';
  message: string;
  file?: string;
  line?: number;
  column?: number;
  stack?: string;
  scene: string;
  lastAction: string;
  timestamp: string;
}

type CrashListener = (record: CrashRecord | null) => void;

let currentScene = 'boot';
let lastAction = 'App loading';
let latestCrash: CrashRecord | null = null;
let installed = false;
const listeners = new Set<CrashListener>();

function loadStoredCrash(): CrashRecord | null {
  try {
    const raw = window.localStorage.getItem(CRASH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CrashRecord>;
    if (!parsed || typeof parsed.message !== 'string') return null;
    return {
      kind:
        parsed.kind === 'unhandledrejection' || parsed.kind === 'react'
          ? parsed.kind
          : 'error',
      message: parsed.message,
      file: typeof parsed.file === 'string' ? parsed.file : undefined,
      line: typeof parsed.line === 'number' ? parsed.line : undefined,
      column: typeof parsed.column === 'number' ? parsed.column : undefined,
      stack: typeof parsed.stack === 'string' ? parsed.stack : undefined,
      scene: typeof parsed.scene === 'string' ? parsed.scene : 'unknown',
      lastAction:
        typeof parsed.lastAction === 'string' ? parsed.lastAction : 'unknown',
      timestamp:
        typeof parsed.timestamp === 'string'
          ? parsed.timestamp
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function persistCrash(record: CrashRecord | null): void {
  try {
    if (record) {
      window.localStorage.setItem(CRASH_STORAGE_KEY, JSON.stringify(record));
    } else {
      window.localStorage.removeItem(CRASH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or privacy errors
  }
}

function notify(): void {
  listeners.forEach((fn) => fn(latestCrash));
}

export function setCrashContext(scene: string, action?: string): void {
  currentScene = scene;
  if (action) {
    lastAction = action;
  }
}

export function recordLastAction(action: string): void {
  lastAction = action;
}

export function getCrashContext(): { scene: string; lastAction: string } {
  return { scene: currentScene, lastAction };
}

export function recordCrash(record: Omit<CrashRecord, 'scene' | 'lastAction' | 'timestamp'>): void {
  const full: CrashRecord = {
    ...record,
    scene: currentScene,
    lastAction,
    timestamp: new Date().toISOString(),
  };
  latestCrash = full;
  persistCrash(full);
  notify();
}

export function clearCrash(): void {
  latestCrash = null;
  persistCrash(null);
  notify();
}

export function getLatestCrash(): CrashRecord | null {
  return latestCrash;
}

export function subscribeCrash(listener: CrashListener): () => void {
  listeners.add(listener);
  listener(latestCrash);
  return () => {
    listeners.delete(listener);
  };
}

export function installCrashReporter(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  latestCrash = loadStoredCrash();

  window.addEventListener('error', (event) => {
    const errObj = event.error instanceof Error ? event.error : null;
    const message = errObj?.message || event.message || 'Unknown script error';
    recordCrash({
      kind: 'error',
      message,
      file: event.filename || undefined,
      line: typeof event.lineno === 'number' && event.lineno > 0 ? event.lineno : undefined,
      column: typeof event.colno === 'number' && event.colno > 0 ? event.colno : undefined,
      stack: errObj?.stack,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    if (reason instanceof Error) {
      recordCrash({
        kind: 'unhandledrejection',
        message: reason.message || 'Unhandled promise rejection',
        stack: reason.stack,
      });
    } else {
      let msg = 'Unhandled promise rejection';
      try {
        msg = typeof reason === 'string' ? reason : JSON.stringify(reason);
      } catch {
        msg = String(reason);
      }
      recordCrash({
        kind: 'unhandledrejection',
        message: msg,
      });
    }
  });
}
