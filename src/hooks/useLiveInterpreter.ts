import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ConnectionStatus,
  Direction,
  DraftCaption,
  InterpreterMode,
  ServerToClientMessage,
  Utterance,
} from '../types/interpreter';
import {
  base64ToInt16Pcm,
  computeRmsLevel,
  encodeMicChunkToBase64,
  int16PcmToFloat32,
} from '../utils/audioPcm';
import { finalizeDraftUtterance, mergeTranscriptChunk } from '../utils/transcript';

interface UseLiveInterpreterOptions {
  langACode: string;
  langBCode: string;
  mode: InterpreterMode;
  voiceName: string;
  audioPlaybackEnabled: boolean;
  onSessionCompleted?: (utterances: Utterance[], startedAt: number, endedAt: number) => void;
}

export interface UseLiveInterpreterReturn {
  status: ConnectionStatus;
  errorMessage: string | null;
  activeDirection: Direction;
  utterances: Utterance[];
  activeDrafts: Partial<Record<Direction, DraftCaption>>;
  micLevel: number;
  isSpeakingOutput: boolean;
  elapsedMs: number;
  sessionStartedAt: number | null;
  startSession: () => Promise<void>;
  stopSession: (saveToHistory?: boolean) => void;
  setActiveDirection: (direction: Direction) => void;
  setModeOnLiveSocket: (mode: InterpreterMode) => void;
  clearTranscript: () => void;
  clearError: () => void;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useLiveInterpreter({
  langACode,
  langBCode,
  mode,
  voiceName,
  audioPlaybackEnabled,
  onSessionCompleted,
}: UseLiveInterpreterOptions): UseLiveInterpreterReturn {
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeDirection, setActiveDirectionState] = useState<Direction>('a-to-b');
  const [utterances, setUtterances] = useState<Utterance[]>([]);
  const [activeDrafts, setActiveDrafts] = useState<Partial<Record<Direction, DraftCaption>>>({});
  const [micLevel, setMicLevel] = useState(0);
  const [isSpeakingOutput, setIsSpeakingOutput] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);

  // Refs prevent stale closures inside audio and WebSocket callbacks.
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const activeOutputSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  const statusRef = useRef<ConnectionStatus>('idle');
  const modeRef = useRef<InterpreterMode>(mode);
  const directionRef = useRef<Direction>('a-to-b');
  const langARef = useRef<string>(langACode);
  const langBRef = useRef<string>(langBCode);
  const voiceRef = useRef<string>(voiceName);
  const audioEnabledRef = useRef<boolean>(audioPlaybackEnabled);
  const draftsRef = useRef<Partial<Record<Direction, DraftCaption>>>({});
  const utterancesRef = useRef<Utterance[]>([]);
  const sessionStartedAtRef = useRef<number | null>(null);
  const onSessionCompletedRef = useRef(onSessionCompleted);
  const speakingTimerRef = useRef<number | null>(null);
  const lastLevelUpdateRef = useRef<number>(0);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    langARef.current = langACode;
  }, [langACode]);
  useEffect(() => {
    langBRef.current = langBCode;
  }, [langBCode]);
  useEffect(() => {
    voiceRef.current = voiceName;
  }, [voiceName]);
  useEffect(() => {
    audioEnabledRef.current = audioPlaybackEnabled;
    if (!audioPlaybackEnabled) {
      for (const node of activeOutputSourcesRef.current) {
        try {
          node.stop();
        } catch {
          // Ignore already stopped source nodes
        }
      }
      activeOutputSourcesRef.current.clear();
      if (outputAudioCtxRef.current) {
        nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
      }
      setIsSpeakingOutput(false);
    }
  }, [audioPlaybackEnabled]);
  useEffect(() => {
    onSessionCompletedRef.current = onSessionCompleted;
  }, [onSessionCompleted]);

  useEffect(() => {
    if (status !== 'live' || !sessionStartedAt) {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - sessionStartedAt);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status, sessionStartedAt]);

  const stopOutputPlayback = useCallback(() => {
    for (const node of activeOutputSourcesRef.current) {
      try {
        node.stop();
      } catch {
        // Ignore
      }
    }
    activeOutputSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
    setIsSpeakingOutput(false);
  }, []);

  const commitDraft = useCallback((direction: Direction) => {
    const draft = draftsRef.current[direction];
    if (!draft) return;
    delete draftsRef.current[direction];
    setActiveDrafts({ ...draftsRef.current });

    const finalized = finalizeDraftUtterance(
      draft,
      langARef.current,
      langBRef.current,
      makeId('utt')
    );
    if (finalized) {
      utterancesRef.current = [...utterancesRef.current, finalized];
      setUtterances(utterancesRef.current);
    }
  }, []);

  const commitAllDrafts = useCallback(() => {
    commitDraft('a-to-b');
    commitDraft('b-to-a');
  }, [commitDraft]);

  const cleanupHardwareAndSocket = useCallback(() => {
    if (speakingTimerRef.current !== null) {
      window.clearTimeout(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }

    if (processorNodeRef.current) {
      processorNodeRef.current.onaudioprocess = null;
      try {
        processorNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorNodeRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close().catch(() => undefined);
      inputAudioCtxRef.current = null;
    }

    stopOutputPlayback();

    if (outputAudioCtxRef.current) {
      void outputAudioCtxRef.current.close().catch(() => undefined);
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      const socket = wsRef.current;
      wsRef.current = null;
      try {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'stop' }));
        }
        socket.close();
      } catch {
        // Ignore
      }
    }

    setMicLevel(0);
    setIsSpeakingOutput(false);
  }, [stopOutputPlayback]);

  const playPcmChunk = useCallback((base64Audio: string) => {
    if (!audioEnabledRef.current) return;
    let outputCtx = outputAudioCtxRef.current;
    if (!outputCtx) {
      outputCtx = new AudioContext({ sampleRate: 24000 });
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;
    }
    if (outputCtx.state === 'suspended') {
      void outputCtx.resume().catch(() => undefined);
    }

    const int16 = base64ToInt16Pcm(base64Audio);
    if (int16.length === 0) return;

    const float32 = int16PcmToFloat32(int16);
    const buffer = outputCtx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = outputCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outputCtx.destination);

    const now = outputCtx.currentTime;
    const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeOutputSourcesRef.current.add(source);
    setIsSpeakingOutput(true);

    source.onended = () => {
      activeOutputSourcesRef.current.delete(source);
      if (activeOutputSourcesRef.current.size === 0) {
        if (speakingTimerRef.current !== null) {
          window.clearTimeout(speakingTimerRef.current);
        }
        speakingTimerRef.current = window.setTimeout(() => {
          if (activeOutputSourcesRef.current.size === 0) {
            setIsSpeakingOutput(false);
          }
        }, 140);
      }
    };
  }, []);

  const stopSession = useCallback(
    (saveToHistory = true) => {
      commitAllDrafts();
      const startedAt = sessionStartedAtRef.current;
      const endedAt = Date.now();
      const snapshot = [...utterancesRef.current];

      cleanupHardwareAndSocket();

      statusRef.current = 'idle';
      setStatus('idle');
      sessionStartedAtRef.current = null;
      setSessionStartedAt(null);
      setElapsedMs(0);

      if (saveToHistory && startedAt && snapshot.length > 0 && onSessionCompletedRef.current) {
        onSessionCompletedRef.current(snapshot, startedAt, endedAt);
      }
    },
    [cleanupHardwareAndSocket, commitAllDrafts]
  );

  const startSession = useCallback(async () => {
    setErrorMessage(null);
    if (statusRef.current === 'live' || statusRef.current === 'connecting') {
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      statusRef.current = 'error';
      setStatus('error');
      setErrorMessage('Microphone access is not supported in this browser.');
      return;
    }

    statusRef.current = 'connecting';
    setStatus('connecting');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      statusRef.current = 'error';
      setStatus('error');
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMessage(
          'Microphone permission was denied. Allow microphone access in your browser settings to translate live speech.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMessage('No microphone was found on this device.');
      } else {
        setErrorMessage('Could not access your microphone. Please check your audio device and try again.');
      }
      return;
    }

    mediaStreamRef.current = stream;

    // Create dedicated 16kHz input and 24kHz output AudioContexts
    const inputCtx = new AudioContext({ sampleRate: 16000 });
    const outputCtx = new AudioContext({ sampleRate: 24000 });
    inputAudioCtxRef.current = inputCtx;
    outputAudioCtxRef.current = outputCtx;
    nextStartTimeRef.current = outputCtx.currentTime;

    await Promise.all([
      inputCtx.resume().catch(() => undefined),
      outputCtx.resume().catch(() => undefined),
    ]);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/api/live-translate`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'start',
          langACode: langARef.current,
          langBCode: langBRef.current,
          mode: modeRef.current,
          activeDirection: directionRef.current,
          voiceName: voiceRef.current,
        })
      );
    };

    ws.onmessage = (event) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(event.data as string) as ServerToClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        const now = Date.now();
        statusRef.current = 'live';
        sessionStartedAtRef.current = now;
        setSessionStartedAt(now);
        setElapsedMs(0);
        setStatus('live');
        setErrorMessage(null);
        return;
      }

      if (msg.type === 'error') {
        const readable = msg.message || 'Unable to start live translation.';
        setErrorMessage(readable);
        if (statusRef.current === 'connecting') {
          statusRef.current = 'error';
          setStatus('error');
          cleanupHardwareAndSocket();
        }
        return;
      }

      const direction: Direction = msg.direction === 'b-to-a' ? 'b-to-a' : 'a-to-b';

      if (msg.type === 'inputTranscript' && msg.text) {
        const current = draftsRef.current[direction] ?? {
          direction,
          inputText: '',
          outputText: '',
          startedAt: Date.now(),
        };
        draftsRef.current[direction] = {
          ...current,
          inputText: mergeTranscriptChunk(current.inputText, msg.text),
        };
        setActiveDrafts({ ...draftsRef.current });
        return;
      }

      if (msg.type === 'outputTranscript' && msg.text) {
        const current = draftsRef.current[direction] ?? {
          direction,
          inputText: '',
          outputText: '',
          startedAt: Date.now(),
        };
        draftsRef.current[direction] = {
          ...current,
          outputText: mergeTranscriptChunk(current.outputText, msg.text),
        };
        setActiveDrafts({ ...draftsRef.current });
        return;
      }

      if (msg.type === 'audio' && msg.audio) {
        // In manual mode, ignore stale audio from the inactive direction.
        if (modeRef.current === 'manual' && direction !== directionRef.current) {
          return;
        }
        playPcmChunk(msg.audio);
        return;
      }

      if (msg.type === 'interrupted') {
        stopOutputPlayback();
        return;
      }

      if (msg.type === 'turnComplete') {
        commitDraft(direction);
      }
    };

    ws.onerror = () => {
      if (statusRef.current === 'connecting' || statusRef.current === 'live') {
        setErrorMessage('Connection to the live translation server was interrupted.');
        statusRef.current = 'error';
        setStatus('error');
        cleanupHardwareAndSocket();
      }
    };

    ws.onclose = () => {
      if (statusRef.current === 'live' || statusRef.current === 'connecting') {
        commitAllDrafts();
        cleanupHardwareAndSocket();
        statusRef.current = 'idle';
        setStatus('idle');
      }
    };

    const source = inputCtx.createMediaStreamSource(stream);
    const processor = inputCtx.createScriptProcessor(2048, 1, 1);
    sourceNodeRef.current = source;
    processorNodeRef.current = processor;

    source.connect(processor);
    // Keep processing alive without audible mic loopback.
    const zeroGain = inputCtx.createGain();
    zeroGain.gain.value = 0;
    processor.connect(zeroGain);
    zeroGain.connect(inputCtx.destination);

    processor.onaudioprocess = (event) => {
      const channelData = event.inputBuffer.getChannelData(0);
      const level = computeRmsLevel(channelData);
      const now = performance.now();
      if (now - lastLevelUpdateRef.current > 60) {
        lastLevelUpdateRef.current = now;
        setMicLevel(level);
      }

      const socket = wsRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN || statusRef.current !== 'live') {
        return;
      }

      // Half-duplex echo gating in auto mode prevents translating device speaker playback.
      const outCtx = outputAudioCtxRef.current;
      const playingBack = Boolean(outCtx && outCtx.currentTime < nextStartTimeRef.current - 0.04);
      if (modeRef.current === 'auto' && playingBack) {
        return;
      }

      const base64 = encodeMicChunkToBase64(channelData, inputCtx.sampleRate);
      socket.send(JSON.stringify({ type: 'audio', data: base64 }));
    };
  }, [cleanupHardwareAndSocket, commitAllDrafts, commitDraft, playPcmChunk, stopOutputPlayback]);

  const setActiveDirection = useCallback(
    (direction: Direction) => {
      if (directionRef.current !== direction && statusRef.current === 'live') {
        commitDraft(directionRef.current);
      }
      directionRef.current = direction;
      setActiveDirectionState(direction);

      const socket = wsRef.current;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(
          JSON.stringify({
            type: 'mode',
            mode: modeRef.current,
            activeDirection: direction,
          })
        );
      }
    },
    [commitDraft]
  );

  const setModeOnLiveSocket = useCallback((nextMode: InterpreterMode) => {
    modeRef.current = nextMode;
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(
        JSON.stringify({
          type: 'mode',
          mode: nextMode,
          activeDirection: directionRef.current,
        })
      );
    }
  }, []);

  const clearTranscript = useCallback(() => {
    draftsRef.current = {};
    utterancesRef.current = [];
    setActiveDrafts({});
    setUtterances([]);
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
    if (statusRef.current === 'error') {
      statusRef.current = 'idle';
      setStatus('idle');
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupHardwareAndSocket();
    };
  }, [cleanupHardwareAndSocket]);

  return {
    status,
    errorMessage,
    activeDirection,
    utterances,
    activeDrafts,
    micLevel,
    isSpeakingOutput,
    elapsedMs,
    sessionStartedAt,
    startSession,
    stopSession,
    setActiveDirection,
    setModeOnLiveSocket,
    clearTranscript,
    clearError,
  };
}
