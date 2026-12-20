/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppView,
  CaptionSize,
  Direction,
  InterpreterMode,
  SavedSession,
  Utterance,
} from './types/interpreter';
import { getLanguageByCode } from './data/languages';
import { loadHistory, loadPreferences, saveHistory, savePreferences } from './utils/storage';
import { createSavedSession } from './utils/transcript';
import { useLiveInterpreter } from './hooks/useLiveInterpreter';
import { TopBar } from './components/TopBar';
import { CaptionStage } from './components/CaptionStage';
import { PhrasebookView } from './components/PhrasebookView';
import { HistoryView } from './components/HistoryView';
import { LanguagePickerModal } from './components/LanguagePickerModal';
import { PreferencesPopover } from './components/PreferencesPopover';

export default function App() {
  const initialPrefs = useMemo(() => loadPreferences(), []);

  const [activeView, setActiveView] = useState<AppView>('interpreter');
  const [langACode, setLangACode] = useState<string>(initialPrefs.langACode);
  const [langBCode, setLangBCode] = useState<string>(initialPrefs.langBCode);
  const [mode, setMode] = useState<InterpreterMode>(initialPrefs.mode);
  const [voiceName, setVoiceName] = useState<string>(initialPrefs.voiceName);
  const [captionSize, setCaptionSize] = useState<CaptionSize>(initialPrefs.captionSize);
  const [faceToFaceFlip, setFaceToFaceFlip] = useState<boolean>(initialPrefs.faceToFaceFlip);
  const [audioPlaybackEnabled, setAudioPlaybackEnabled] = useState<boolean>(
    initialPrefs.audioPlaybackEnabled
  );

  const [history, setHistory] = useState<SavedSession[]>(() => loadHistory());
  const [pickerSlot, setPickerSlot] = useState<'a' | 'b' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const langA = useMemo(() => getLanguageByCode(langACode), [langACode]);
  const langB = useMemo(() => getLanguageByCode(langBCode), [langBCode]);

  useEffect(() => {
    savePreferences({
      langACode,
      langBCode,
      mode,
      voiceName,
      captionSize,
      faceToFaceFlip,
      audioPlaybackEnabled,
    });
  }, [langACode, langBCode, mode, voiceName, captionSize, faceToFaceFlip, audioPlaybackEnabled]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const appendSavedSession = useCallback(
    (utterances: Utterance[], startedAt: number, endedAt: number) => {
      const session = createSavedSession(
        utterances,
        langACode,
        langBCode,
        startedAt,
        endedAt,
        `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      );
      if (!session) return false;
      setHistory((prev) => [session, ...prev]);
      return true;
    },
    [langACode, langBCode]
  );

  const interpreter = useLiveInterpreter({
    langACode,
    langBCode,
    mode,
    voiceName,
    audioPlaybackEnabled,
    onSessionCompleted: (utterances, startedAt, endedAt) => {
      appendSavedSession(utterances, startedAt, endedAt);
    },
  });

  const handleToggleLive = useCallback(() => {
    if (interpreter.status === 'live') {
      interpreter.stopSession(true);
    } else if (interpreter.status !== 'connecting') {
      setActiveView('interpreter');
      void interpreter.startSession();
    }
  }, [interpreter]);

  const restartIfLive = useCallback(() => {
    if (interpreter.status === 'live') {
      interpreter.stopSession(true);
    }
  }, [interpreter]);

  const handleSelectLanguage = useCallback(
    (slot: 'a' | 'b', nextCode: string) => {
      if (slot === 'a') {
        if (nextCode === langACode) return;
        restartIfLive();
        if (nextCode === langBCode) {
          setLangBCode(langACode);
        }
        setLangACode(nextCode);
      } else {
        if (nextCode === langBCode) return;
        restartIfLive();
        if (nextCode === langACode) {
          setLangACode(langBCode);
        }
        setLangBCode(nextCode);
      }
    },
    [langACode, langBCode, restartIfLive]
  );

  const handleSwapLanguages = useCallback(() => {
    restartIfLive();
    setLangACode(langBCode);
    setLangBCode(langACode);
  }, [langACode, langBCode, restartIfLive]);

  const handleApplyPreset = useCallback(
    (aCode: string, bCode: string) => {
      restartIfLive();
      setLangACode(aCode);
      setLangBCode(bCode);
    },
    [restartIfLive]
  );

  const handleSelectManualDirection = useCallback(
    (dir: Direction) => {
      setMode('manual');
      interpreter.setModeOnLiveSocket('manual');
      interpreter.setActiveDirection(dir);
    },
    [interpreter]
  );

  const handleSelectAutoMode = useCallback(() => {
    setMode('auto');
    interpreter.setModeOnLiveSocket('auto');
  }, [interpreter]);

  const handleManualSaveSession = useCallback(() => {
    const start = interpreter.sessionStartedAt ?? interpreter.utterances[0]?.timestamp ?? Date.now();
    return appendSavedSession(interpreter.utterances, start, Date.now());
  }, [appendSavedSession, interpreter.sessionStartedAt, interpreter.utterances]);

  const handleDeleteHistoryItem = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearAllHistory = useCallback(() => {
    setHistory([]);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        status={interpreter.status}
        onToggleLive={handleToggleLive}
      />

      {activeView === 'interpreter' && (
        <CaptionStage
          langA={langA}
          langB={langB}
          status={interpreter.status}
          errorMessage={interpreter.errorMessage}
          mode={mode}
          activeDirection={interpreter.activeDirection}
          captionSize={captionSize}
          faceToFaceFlip={faceToFaceFlip}
          audioPlaybackEnabled={audioPlaybackEnabled}
          utterances={interpreter.utterances}
          activeDrafts={interpreter.activeDrafts}
          micLevel={interpreter.micLevel}
          isSpeakingOutput={interpreter.isSpeakingOutput}
          elapsedMs={interpreter.elapsedMs}
          onOpenPicker={(slot) => setPickerSlot(slot)}
          onSwapLanguages={handleSwapLanguages}
          onApplyPreset={handleApplyPreset}
          onToggleLive={handleToggleLive}
          onSelectManualDirection={handleSelectManualDirection}
          onSelectAutoMode={handleSelectAutoMode}
          onToggleAudioPlayback={() => setAudioPlaybackEnabled((prev) => !prev)}
          onToggleFaceToFace={() => setFaceToFaceFlip((prev) => !prev)}
          onOpenSettings={() => setSettingsOpen(true)}
          onSaveSession={handleManualSaveSession}
          onClearTranscript={interpreter.clearTranscript}
          onClearError={interpreter.clearError}
        />
      )}

      {activeView === 'phrasebook' && (
        <PhrasebookView
          langA={langA}
          langB={langB}
          onOpenPickerB={() => setPickerSlot('b')}
          onGoToInterpreter={() => setActiveView('interpreter')}
        />
      )}

      {activeView === 'history' && (
        <HistoryView
          sessions={history}
          onDeleteSession={handleDeleteHistoryItem}
          onClearAll={handleClearAllHistory}
          onStartInterpreter={() => setActiveView('interpreter')}
        />
      )}

      <LanguagePickerModal
        open={pickerSlot !== null}
        title={pickerSlot === 'a' ? 'Choose your language' : 'Choose partner language'}
        selectedCode={pickerSlot === 'a' ? langACode : langBCode}
        otherCode={pickerSlot === 'a' ? langBCode : langACode}
        accent={pickerSlot === 'a' ? 'a' : 'b'}
        onSelect={(code) => {
          if (pickerSlot) handleSelectLanguage(pickerSlot, code);
        }}
        onClose={() => setPickerSlot(null)}
      />

      <PreferencesPopover
        open={settingsOpen}
        voiceName={voiceName}
        captionSize={captionSize}
        faceToFaceFlip={faceToFaceFlip}
        isLive={interpreter.status === 'live'}
        onChangeVoice={setVoiceName}
        onChangeCaptionSize={setCaptionSize}
        onToggleFaceToFace={() => setFaceToFaceFlip((prev) => !prev)}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
