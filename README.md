# Wayword

A live two-way travel interpreter that translates spoken conversations in real time between two chosen languages with natural translated audio playback and synchronized side-by-side captions.

## Features

- **Real-time speech-to-speech translation** across 70+ languages using the Gemini Live API (`gemini-4-live-translate`) through a server-side WebSocket bridge (`/api/live-translate`)
- **Manual turn-taking & Auto mode** — switch speaking direction with one tap or enable hands-free Auto mode with half-duplex echo gating
- **Side-by-side live captions** with streaming draft updates, tabular timestamps, and one-tap copy per turn
- **Face-to-face flip & caption sizing** — rotate the partner lane 180° for across-the-table reading and toggle larger text for outdoor visibility
- **Voice options** — mirror each speaker's natural voice tone or pick a preset voice (`Zephyr`, `Kore`, `Puck`, `Charon`, `Fenrir`, `Aoede`)
- **Travel phrasebook** — searchable quick phrases across Essentials, Transit, Dining, Hotel, Shopping, and Emergency with pronunciation preview and copy buttons
- **Local conversation history** — saved bilingual transcripts persisted in `localStorage` with search, copy, and `.txt` export

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Express, WebSocket (`ws`), `@google/genai` (Live API on `v1beta`)
- **Audio:** Dedicated 16 kHz PCM microphone capture and gapless 24 kHz PCM playback via Web Audio API

## Getting Started

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env` and add your Gemini API key:

   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   ```

3. **Run the development server:**

   ```bash
   npm run dev
   ```

   The app runs at `http://localhost:3000`.

## Scripts

- `npm run dev` — Start the Express + Vite server with the live translation WebSocket bridge
- `npm run build` — Build the production frontend bundle into `dist/`
- `npm run lint` — Run TypeScript type checking (`tsc --noEmit`)
- `npx tsx --test src/utils/audioPcm.test.ts src/utils/transcript.test.ts` — Run unit tests for audio PCM and transcript utilities

## Project Structure

```text
server.ts                 Express server + /api/live-translate WebSocket bridge
src/
  App.tsx                 Main app state and view routing
  components/             TopBar, CaptionStage, LanguagePickerModal, PreferencesPopover, LiveWaveform, PhrasebookView, HistoryView
  data/languages.ts       Supported languages, voice options, pair presets, and travel phrases
  hooks/                  useLiveInterpreter (WebSocket + Web Audio pipeline)
  types/                  Shared TypeScript interfaces
  utils/                  PCM encoding/decoding, transcript helpers, localStorage, and unit tests
```
