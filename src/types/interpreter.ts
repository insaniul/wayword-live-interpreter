export type Direction = 'a-to-b' | 'b-to-a';
export type InterpreterMode = 'manual' | 'auto';
export type AppView = 'interpreter' | 'phrasebook' | 'history';
export type CaptionSize = 'normal' | 'large';
export type ConnectionStatus = 'idle' | 'connecting' | 'live' | 'error';

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  region?: string;
}

export interface VoiceOption {
  id: string;
  label: string;
  detail: string;
}

export interface Utterance {
  id: string;
  direction: Direction;
  textA: string;
  textB: string;
  sourceCode: string;
  targetCode: string;
  timestamp: number;
}

export interface DraftCaption {
  direction: Direction;
  inputText: string;
  outputText: string;
  startedAt: number;
}

export interface SavedSession {
  id: string;
  langACode: string;
  langBCode: string;
  startedAt: number;
  endedAt: number;
  utterances: Utterance[];
}

export interface PhraseItem {
  id: string;
  category: PhraseCategory;
  english: string;
  context: string;
  translations: Record<string, string>;
}

export type PhraseCategory =
  | 'Essentials'
  | 'Transit'
  | 'Dining'
  | 'Hotel'
  | 'Shopping'
  | 'Emergency';

export interface ServerToClientMessage {
  type:
    | 'ready'
    | 'status'
    | 'inputTranscript'
    | 'outputTranscript'
    | 'audio'
    | 'turnComplete'
    | 'interrupted'
    | 'error';
  direction?: Direction;
  text?: string;
  audio?: string;
  status?: string;
  message?: string;
  code?: string;
}

export interface ClientToServerMessage {
  type: 'start' | 'mode' | 'audio' | 'stop';
  langACode?: string;
  langBCode?: string;
  mode?: InterpreterMode;
  activeDirection?: Direction;
  voiceName?: string;
  data?: string;
}
