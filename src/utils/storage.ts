import type { CaptionSize, InterpreterMode, SavedSession } from '../types/interpreter';

const PREFS_KEY = 'wayword:preferences:v1';
const HISTORY_KEY = 'wayword:history:v1';

export interface UserPreferences {
  langACode: string;
  langBCode: string;
  mode: InterpreterMode;
  voiceName: string;
  captionSize: CaptionSize;
  faceToFaceFlip: boolean;
  audioPlaybackEnabled: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  langACode: 'en',
  langBCode: 'ja',
  mode: 'manual',
  voiceName: 'mirror',
  captionSize: 'normal',
  faceToFaceFlip: false,
  audioPlaybackEnabled: true,
};

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      langACode: typeof parsed.langACode === 'string' ? parsed.langACode : DEFAULT_PREFERENCES.langACode,
      langBCode: typeof parsed.langBCode === 'string' ? parsed.langBCode : DEFAULT_PREFERENCES.langBCode,
      mode: parsed.mode === 'auto' ? 'auto' : 'manual',
      voiceName: typeof parsed.voiceName === 'string' ? parsed.voiceName : DEFAULT_PREFERENCES.voiceName,
      captionSize: parsed.captionSize === 'large' ? 'large' : 'normal',
      faceToFaceFlip: Boolean(parsed.faceToFaceFlip),
      audioPlaybackEnabled:
        typeof parsed.audioPlaybackEnabled === 'boolean'
          ? parsed.audioPlaybackEnabled
          : DEFAULT_PREFERENCES.audioPlaybackEnabled,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function loadHistory(): SavedSession[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSession[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(sessions: SavedSession[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
