/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { KeypadModal, NoteModal, PauseModal, SettingsModal } from './components/GameModals';
import { EndingOverlay, GameOverScreen, MainMenu, VictoryScreen } from './components/MenuScreens';
import { INITIAL_QUESTS, loadSavedGame, loadSettings, saveSettings } from './game/data';
import { CursedHouseEngine } from './game/engine';
import { GameHudState, GameSettings, NotificationToast, SavedGameData } from './game/types';

const INITIAL_HUD_STATE: GameHudState = {
  phase: 'menu',
  escapeKeysCount: 0,
  totalEscapeKeys: 4,
  hasFlashlight: false,
  flashlightOn: false,
  flashlightBattery: 100,
  stamina: 100,
  isCrouching: false,
  currentFloorName: '1-й этаж',
  currentRoomName: 'Прихожая и выход',
  quests: INITIAL_QUESTS,
  inventory: [],
  interactPrompt: null,
  creatureDanger: 0,
  scareFlash: 0,
  powerOutage: false,
  elapsedSeconds: 0,
  fps: 60,
  pointerLocked: false,
  activeNote: null,
  keypadUnlocked: false,
  endingStep: 0,
};

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CursedHouseEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedGame, setSavedGame] = useState<SavedGameData | null>(() => loadSavedGame());
  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD_STATE);
  const [toasts, setToasts] = useState<NotificationToast[]>([]);
  const [showSettings, setShowSettings] = useState(false);

  const handleToast = useCallback((toast: NotificationToast) => {
    setToasts((prev) => [...prev.slice(-2), toast]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toast.id));
    }, 3600);
  }, []);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const engine = new CursedHouseEngine(
      container,
      settings,
      (nextHud) => {
        setHud(nextHud);
        if (nextHud.phase === 'menu' || nextHud.phase === 'gameover') {
          setSavedGame(loadSavedGame());
        }
      },
      handleToast,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas and engine once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleNewGame = useCallback(() => {
    setShowSettings(false);
    engineRef.current?.startNewGame();
  }, []);

  const handleContinue = useCallback(() => {
    const latest = loadSavedGame();
    if (!latest) return;
    setShowSettings(false);
    engineRef.current?.continueGame(latest);
  }, []);

  const notesFoundCount = hud.inventory.filter((item) => item.type === 'note').length;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070709]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasContainerRef} className="fixed inset-0 z-0" />

      {/* Subtle Atmospheric Vignette */}
      <div className="horror-vignette pointer-events-none fixed inset-0 z-[5]" />

      {/* Main Menu */}
      {hud.phase === 'menu' && (
        <MainMenu
          savedGame={savedGame}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onOpenSettings={() => setShowSettings(true)}
          onHover={() => engineRef.current?.audio.playUiHover()}
          onClickSound={() => engineRef.current?.audio.playUiClick()}
        />
      )}

      {/* Active Gameplay HUD */}
      {(hud.phase === 'playing' || hud.phase === 'note' || hud.phase === 'keypad') && (
        <GameHud
          hud={hud}
          toasts={toasts}
          onPause={() => engineRef.current?.pauseGame()}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {/* Note Reader Modal */}
      {hud.phase === 'note' && hud.activeNote && (
        <NoteModal
          title={hud.activeNote.title}
          body={hud.activeNote.body}
          onClose={() => engineRef.current?.closeModalAndResume()}
        />
      )}

      {/* Safe Combination Keypad Modal */}
      {hud.phase === 'keypad' && (
        <KeypadModal
          onSubmit={(code) => engineRef.current?.submitKeypadCode(code) ?? false}
          onClose={() => engineRef.current?.closeModalAndResume()}
        />
      )}

      {/* Pause Menu */}
      {hud.phase === 'paused' && !showSettings && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onOpenSettings={() => setShowSettings(true)}
          onReadNote={(itemId) => engineRef.current?.openInventoryNote(itemId)}
          onQuitToMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Settings Modal (accessible from Main Menu or Pause) */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Ending Walk Overlay */}
      {hud.phase === 'ending' && <EndingOverlay step={hud.endingStep} />}

      {/* Victory Screen */}
      {hud.phase === 'victory' && (
        <VictoryScreen
          elapsedSeconds={hud.elapsedSeconds}
          notesFound={notesFoundCount}
          onRestart={handleNewGame}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Game Over Screen */}
      {hud.phase === 'gameover' && (
        <GameOverScreen
          hasSave={Boolean(savedGame)}
          onRetry={handleContinue}
          onRestartNew={handleNewGame}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}
    </div>
  );
}
