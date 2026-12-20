import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Dedicated module-scope client for Gemini Live API (v1beta required for BidiGenerateContent).
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const LANG_CODE_REGEX = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,4})?$/;
const VOICE_NAME_REGEX = /^[A-Za-z0-9_-]{2,40}$/;

type Direction = 'a-to-b' | 'b-to-a';
type InterpreterMode = 'manual' | 'auto';

interface ClientPayload {
  type?: string;
  langACode?: string;
  langBCode?: string;
  mode?: string;
  activeDirection?: string;
  voiceName?: string;
  data?: string;
}

interface LiveSessionHandle {
  sendRealtimeInput: (input: { audio: { data: string; mimeType: string } }) => void;
  close: () => void;
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function formatErrorMessage(err: unknown): string {
  if (!err) return 'Unable to connect to the live translation service.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return 'Unexpected error during live translation.';
}

async function createDirectionSession(
  direction: Direction,
  targetLanguageCode: string,
  voiceName: string | undefined,
  clientWs: WebSocket,
  onClosed: (dir: Direction) => void
): Promise<LiveSessionHandle> {
  const validVoice =
    voiceName && voiceName !== 'mirror' && VOICE_NAME_REGEX.test(voiceName) ? voiceName : undefined;

  const session = await liveAi.live.connect({
    model: 'gemini-4-live-translate',
    config: {
      responseModalities: [Modality.AUDIO],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      translationConfig: {
        targetLanguageCode,
        echoTargetLanguage: false,
      },
      ...(validVoice
        ? {
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: validVoice },
              },
            },
          }
        : {}),
    },
    callbacks: {
      onopen: () => {
        safeSend(clientWs, {
          type: 'status',
          direction,
          status: 'connected',
        });
      },
      onmessage: (message: LiveServerMessage) => {
        const content = message.serverContent;
        if (!content) return;

        if (content.inputTranscription?.text) {
          safeSend(clientWs, {
            type: 'inputTranscript',
            direction,
            text: content.inputTranscription.text,
          });
        }

        if (content.outputTranscription?.text) {
          safeSend(clientWs, {
            type: 'outputTranscript',
            direction,
            text: content.outputTranscription.text,
          });
        }

        for (const part of content.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) {
            safeSend(clientWs, {
              type: 'audio',
              direction,
              audio: part.inlineData.data,
            });
          }
        }

        if (content.interrupted) {
          safeSend(clientWs, {
            type: 'interrupted',
            direction,
          });
        }

        if (content.turnComplete) {
          safeSend(clientWs, {
            type: 'turnComplete',
            direction,
          });
        }
      },
      onerror: (err: unknown) => {
        safeSend(clientWs, {
          type: 'error',
          direction,
          message: formatErrorMessage(err),
        });
      },
      onclose: () => {
        onClosed(direction);
      },
    },
  });

  return session as unknown as LiveSessionHandle;
}

function attachLiveWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (requestUrl.pathname !== '/api/live-translate') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (clientWs) => {
    let langACode = 'en';
    let langBCode = 'ja';
    let mode: InterpreterMode = 'manual';
    let activeDirection: Direction = 'a-to-b';
    let voiceName: string | undefined;
    let isClosing = false;
    let sessionStarted = false;

    const sessions: Partial<Record<Direction, LiveSessionHandle>> = {};
    const pendingConnects: Partial<Record<Direction, Promise<LiveSessionHandle | null>>> = {};

    const closeDirection = (dir: Direction) => {
      const handle = sessions[dir];
      delete sessions[dir];
      delete pendingConnects[dir];
      if (handle) {
        try {
          handle.close();
        } catch {
          // Ignore close errors on already-terminated sockets
        }
      }
    };

    const closeAllSessions = () => {
      closeDirection('a-to-b');
      closeDirection('b-to-a');
      sessionStarted = false;
    };

    const ensureDirection = async (dir: Direction): Promise<LiveSessionHandle | null> => {
      if (isClosing) return null;
      if (sessions[dir]) return sessions[dir]!;
      if (pendingConnects[dir]) return pendingConnects[dir]!;

      const targetCode = dir === 'a-to-b' ? langBCode : langACode;
      const promise = createDirectionSession(dir, targetCode, voiceName, clientWs, (closedDir) => {
        delete sessions[closedDir];
        delete pendingConnects[closedDir];
      })
        .then((handle) => {
          if (isClosing || !sessionStarted) {
            try {
              handle.close();
            } catch {
              // Ignore
            }
            return null;
          }
          sessions[dir] = handle;
          return handle;
        })
        .catch((err) => {
          delete pendingConnects[dir];
          safeSend(clientWs, {
            type: 'error',
            direction: dir,
            message: formatErrorMessage(err),
          });
          return null;
        });

      pendingConnects[dir] = promise;
      return promise;
    };

    clientWs.on('message', async (raw) => {
      let msg: ClientPayload;
      try {
        msg = JSON.parse(raw.toString()) as ClientPayload;
      } catch {
        safeSend(clientWs, {
          type: 'error',
          message: 'Invalid message format received by translation server.',
        });
        return;
      }

      if (msg.type === 'start') {
        if (!process.env.GEMINI_API_KEY) {
          safeSend(clientWs, {
            type: 'error',
            code: 'MISSING_API_KEY',
            message:
              'Live translation is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
          });
          return;
        }

        const nextA = typeof msg.langACode === 'string' ? msg.langACode : '';
        const nextB = typeof msg.langBCode === 'string' ? msg.langBCode : '';
        if (!LANG_CODE_REGEX.test(nextA) || !LANG_CODE_REGEX.test(nextB)) {
          safeSend(clientWs, {
            type: 'error',
            code: 'INVALID_LANGUAGE',
            message: 'Please choose two valid languages before starting live translation.',
          });
          return;
        }

        closeAllSessions();
        langACode = nextA;
        langBCode = nextB;
        mode = msg.mode === 'auto' ? 'auto' : 'manual';
        activeDirection = msg.activeDirection === 'b-to-a' ? 'b-to-a' : 'a-to-b';
        voiceName =
          typeof msg.voiceName === 'string' && msg.voiceName.length > 0 ? msg.voiceName : undefined;
        sessionStarted = true;

        if (mode === 'auto') {
          const [aToB, bToA] = await Promise.all([
            ensureDirection('a-to-b'),
            ensureDirection('b-to-a'),
          ]);
          if (aToB || bToA) {
            safeSend(clientWs, {
              type: 'ready',
              status: 'live',
            });
          }
        } else {
          // Connect the active direction immediately and warm up the reverse direction in the background.
          const primary = await ensureDirection(activeDirection);
          if (primary) {
            safeSend(clientWs, {
              type: 'ready',
              direction: activeDirection,
              status: 'live',
            });
            const reverse: Direction = activeDirection === 'a-to-b' ? 'b-to-a' : 'a-to-b';
            void ensureDirection(reverse);
          }
        }
        return;
      }

      if (msg.type === 'mode') {
        if (msg.mode === 'auto' || msg.mode === 'manual') {
          mode = msg.mode;
        }
        if (msg.activeDirection === 'a-to-b' || msg.activeDirection === 'b-to-a') {
          activeDirection = msg.activeDirection;
        }
        if (sessionStarted) {
          if (mode === 'auto') {
            await Promise.all([ensureDirection('a-to-b'), ensureDirection('b-to-a')]);
          } else {
            await ensureDirection(activeDirection);
          }
        }
        return;
      }

      if (msg.type === 'audio') {
        if (!sessionStarted || typeof msg.data !== 'string' || msg.data.length === 0) {
          return;
        }
        const targets: Direction[] = mode === 'auto' ? ['a-to-b', 'b-to-a'] : [activeDirection];
        for (const dir of targets) {
          const handle = sessions[dir];
          if (handle) {
            try {
              handle.sendRealtimeInput({
                audio: {
                  data: msg.data,
                  mimeType: 'audio/pcm;rate=16000',
                },
              });
            } catch {
              closeDirection(dir);
            }
          }
        }
        return;
      }

      if (msg.type === 'stop') {
        closeAllSessions();
        safeSend(clientWs, { type: 'status', status: 'stopped' });
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      closeAllSessions();
    });

    clientWs.on('error', () => {
      isClosing = true;
      closeAllSessions();
    });
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'wayword-live-interpreter',
      apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  const server = http.createServer(app);
  attachLiveWebSocketServer(server);

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Wayword server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Wayword server:', err);
  process.exit(1);
});
