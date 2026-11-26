import { STARTER_SETS } from '../data/starterSets';
import { Flashcard, StudySet } from '../types/vocab';

const STORAGE_KEY = 'ivocab_sets_v1';
const IDB_NAME = 'ivocab_db';
const IDB_STORE = 'study_sets';

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function openIvocDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadSetsAsync(): Promise<StudySet[]> {
  try {
    const db = await openIvocDb();
    const result = await new Promise<StudySet[] | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get('all_sets');
      req.onsuccess = () => resolve(req.result as StudySet[] | undefined);
      req.onerror = () => reject(req.error);
    });
    if (Array.isArray(result)) {
      return result;
    }
  } catch {
    // Fall back to localStorage below
  }
  return loadSets();
}

export function loadSets(): StudySet[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(STARTER_SETS));
      return STARTER_SETS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return STARTER_SETS;
  } catch {
    return STARTER_SETS;
  }
}

export function saveSets(sets: StudySet[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sets));
  } catch {
    // If localStorage 5MB quota is exceeded by huge libraries, IndexedDB still persists everything
  }
  openIvocDb()
    .then((db) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(sets, 'all_sets');
    })
    .catch(() => {
      // Ignore if IndexedDB is blocked in private mode
    });
}

export function formatRelativeDate(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function speakText(text: string, lang = 'en-US'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful no-op if speech synthesis is unavailable
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Normalize string for lenient written answer matching */
export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'’“”]/g, '')
    .replace(/\s+/g, ' ');
}

export function isWrittenAnswerMatch(userInput: string, expected: string): boolean {
  const cleanUser = normalizeAnswer(userInput);
  if (!cleanUser) return false;

  // Support slash or semicolon separated alternatives in definitions (e.g. "Often / frequently")
  const variants = expected
    .split(/[;/]/)
    .map((part) => normalizeAnswer(part))
    .filter(Boolean);

  if (normalizeAnswer(expected) === cleanUser) return true;
  return variants.some((v) => v === cleanUser);
}

/** Parse Quizlet-style or Notepad bulk text input into cards */
export function parseBulkImport(
  rawText: string,
  termDelimiter: 'auto' | 'tab' | 'comma' | 'dash' | 'colon' | 'custom',
  customTermDelimiter: string,
  cardDelimiter: 'newline' | 'semicolon' | 'double-newline'
): Array<{ term: string; definition: string }> {
  if (!rawText.trim()) return [];

  const sepCard =
    cardDelimiter === 'newline'
      ? /\r?\n/
      : cardDelimiter === 'semicolon'
        ? /;/
        : /\r?\n\s*\r?\n/;

  const rawRows = rawText
    .split(sepCard)
    .map((r) => r.trim())
    .filter(Boolean);

  const results: Array<{ term: string; definition: string }> = [];

  for (const rawRow of rawRows) {
    // Strip optional Notepad bullet or numbering like "1. word - def" or "- word: def"
    const row = rawRow.replace(/^(?:\d+[.)]\s+|•\s+|-\s+(?=\S))/, '').trim();
    if (!row) continue;

    let idx = -1;
    let sepLen = 0;

    if (termDelimiter === 'auto') {
      const candidates = ['\t', ' - ', ' – ', ' — ', ': ', ' = ', ' | ', ' -> ', ', '];
      for (const sep of candidates) {
        const found = row.indexOf(sep);
        if (found > 0) {
          idx = found;
          sepLen = sep.length;
          break;
        }
      }
      // Fallback for tight separators without spaces (e.g. "word:meaning" or "word-meaning" or "word=meaning")
      if (idx === -1) {
        for (const tight of [':', '=', '|', ',']) {
          const found = row.indexOf(tight);
          if (found > 0) {
            idx = found;
            sepLen = 1;
            break;
          }
        }
      }
    } else if (termDelimiter === 'tab') {
      idx = row.indexOf('\t');
      sepLen = 1;
    } else if (termDelimiter === 'comma') {
      idx = row.indexOf(',');
      sepLen = 1;
    } else if (termDelimiter === 'colon') {
      idx = row.indexOf(':');
      sepLen = 1;
    } else if (termDelimiter === 'dash') {
      const spaced = row.indexOf(' - ');
      if (spaced > 0) {
        idx = spaced;
        sepLen = 3;
      } else {
        const plain = row.indexOf('-');
        if (plain > 0) {
          idx = plain;
          sepLen = 1;
        }
      }
    } else {
      const custom = customTermDelimiter || '\t';
      idx = row.indexOf(custom);
      sepLen = custom.length;
    }

    if (idx <= 0) continue;
    const term = row.slice(0, idx).trim();
    const definition = row.slice(idx + sepLen).trim();
    if (term && definition) {
      results.push({ term, definition });
    }
  }

  return results;
}

/** UTF-8 safe URL-friendly encoding so any deck can be shared with a live link */
export function encodeDeckToShareParam(set: StudySet): string {
  const minimal = {
    t: set.title,
    d: set.description,
    tl: set.termLang,
    dl: set.defLang,
    c: set.cards.map((card) => [card.term, card.definition, card.example || '']),
  };
  const json = JSON.stringify(minimal);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeDeckFromShareParam(param: string): StudySet | null {
  try {
    let base64 = param.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed.t !== 'string' || !Array.isArray(parsed.c)) {
      return null;
    }
    const cards: Flashcard[] = parsed.c
      .filter((row: unknown) => Array.isArray(row) && row.length >= 2)
      .map((row: string[]) => ({
        id: createId('card'),
        term: String(row[0] ?? '').trim(),
        definition: String(row[1] ?? '').trim(),
        example: row[2] ? String(row[2]).trim() : undefined,
        streak: 0,
        status: 'unseen',
      }))
      .filter((c: Flashcard) => c.term && c.definition);

    if (cards.length === 0) return null;

    const now = Date.now();
    return {
      id: createId('shared'),
      title: parsed.t,
      description: typeof parsed.d === 'string' ? parsed.d : '',
      termLang: typeof parsed.tl === 'string' ? parsed.tl : 'en-US',
      defLang: typeof parsed.dl === 'string' ? parsed.dl : 'en-US',
      cards,
      createdAt: now,
      updatedAt: now,
    };
  } catch {
    return null;
  }
}

export const LANGUAGE_OPTIONS = [
  { code: 'en-US', label: 'English' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'pt-BR', label: 'Portuguese' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'ko-KR', label: 'Korean' },
  { code: 'zh-CN', label: 'Chinese (Mandarin)' },
  { code: 'ar-SA', label: 'Arabic' },
  { code: 'ur-PK', label: 'Urdu' },
];
