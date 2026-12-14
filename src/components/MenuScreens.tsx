import React, { useState } from 'react';
import { SavedGameData } from '../game/types';

interface MainMenuProps {
  savedGame: SavedGameData | null;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onHover?: () => void;
  onClickSound?: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  savedGame,
  onNewGame,
  onContinue,
  onOpenSettings,
  onHover,
  onClickSound,
}) => {
  const [showExitNotice, setShowExitNotice] = useState(false);

  const savedEscapeKeys = savedGame
    ? ['key_basement', 'key_attic', 'key_secret', 'key_nursery'].filter((k) =>
        savedGame.inventoryIds.includes(k),
      ).length
    : 0;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#050507]/90 via-[#07070b]/55 to-transparent p-8 sm:p-16">
      {/* Top atmospheric header line */}
      <div className="flex items-center justify-between text-xs tracking-[0.26em] text-zinc-400">
        <span>ГЛАВА I · ОСОБНЯК БЛЭКВУД</span>
      </div>

      {/* Classic Horror Game Left-Aligned Title & Typographic Menu */}
      <div className="my-auto max-w-xl">
        <div className="text-xs font-medium tracking-[0.28em] text-red-500/95">
          ПСИХОЛОГИЧЕСКИЙ ХОРРОР ОТ ПЕРВОГО ЛИЦА
        </div>
        <h1 className="font-display mt-3 text-6xl font-bold tracking-[0.04em] text-zinc-100 sm:text-7xl lg:text-8xl drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]">
          ПРОКЛЯТЫЙ ДОМ
        </h1>
        <div className="mt-4 h-px w-48 bg-gradient-to-r from-red-700 via-red-800/40 to-transparent" />
        <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-300/90">
          Найдите четыре ключа на этажах заброшенного особняка, раскройте его тайны и вырвитесь наружу, пока тень в
          коридорах не настигла вас.
        </p>

        <nav className="mt-10 flex w-full max-w-sm flex-col gap-1" aria-label="Главное меню">
          <button
            type="button"
            onMouseEnter={onHover}
            onClick={() => {
              onClickSound?.();
              onNewGame();
            }}
            className="group flex items-center gap-4 py-3 text-left transition-all duration-150 focus-visible:outline-none"
          >
            <span className="h-5 w-1 bg-red-600 transition-all duration-150 group-hover:w-2.5 group-hover:bg-red-500" />
            <span className="font-display text-2xl font-semibold tracking-[0.08em] text-zinc-100 transition-transform duration-150 group-hover:translate-x-1.5 group-hover:text-white sm:text-3xl">
              НОВАЯ ИГРА
            </span>
          </button>

          <button
            type="button"
            disabled={!savedGame}
            onMouseEnter={() => {
              if (savedGame) onHover?.();
            }}
            onClick={() => {
              if (!savedGame) return;
              onClickSound?.();
              onContinue();
            }}
            className={`group flex items-center gap-4 py-3 text-left transition-all duration-150 focus-visible:outline-none ${
              savedGame ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'
            }`}
          >
            <span
              className={`h-5 w-1 transition-all duration-150 ${
                savedGame
                  ? 'bg-zinc-600 group-hover:w-2.5 group-hover:bg-amber-400'
                  : 'bg-zinc-800'
              }`}
            />
            <div>
              <div className="font-display text-2xl font-semibold tracking-[0.08em] text-zinc-200 transition-transform duration-150 group-hover:translate-x-1.5 group-hover:text-white sm:text-3xl">
                ПРОДОЛЖИТЬ
              </div>
              {savedGame && (
                <div className="font-mono-num text-[11px] text-zinc-400 group-hover:text-zinc-300">
                  Ключи выхода: {savedEscapeKeys}/4 · Время: {Math.floor(savedGame.elapsedSeconds / 60)}м{' '}
                  {Math.floor(savedGame.elapsedSeconds % 60)}с
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            onMouseEnter={onHover}
            onClick={() => {
              onClickSound?.();
              onOpenSettings();
            }}
            className="group flex items-center gap-4 py-3 text-left transition-all duration-150 focus-visible:outline-none"
          >
            <span className="h-5 w-1 bg-zinc-700 transition-all duration-150 group-hover:w-2.5 group-hover:bg-red-500" />
            <span className="font-display text-2xl font-semibold tracking-[0.08em] text-zinc-300 transition-transform duration-150 group-hover:translate-x-1.5 group-hover:text-white sm:text-3xl">
              НАСТРОЙКИ
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={onHover}
            onClick={() => {
              onClickSound?.();
              setShowExitNotice(true);
            }}
            className="group flex items-center gap-4 py-3 text-left transition-all duration-150 focus-visible:outline-none"
          >
            <span className="h-5 w-1 bg-zinc-800 transition-all duration-150 group-hover:w-2.5 group-hover:bg-zinc-400" />
            <span className="font-display text-2xl font-semibold tracking-[0.08em] text-zinc-400 transition-transform duration-150 group-hover:translate-x-1.5 group-hover:text-zinc-200 sm:text-3xl">
              ВЫХОД
            </span>
          </button>
        </nav>

        {showExitNotice && (
          <div className="mt-5 max-w-sm border border-zinc-800/90 bg-[#090a0e]/95 p-4 text-xs text-zinc-300">
            <div>Вы можете закрыть вкладку браузера или вернуться в особняк, когда будете готовы.</div>
            <button
              type="button"
              onClick={() => setShowExitNotice(false)}
              className="mt-2.5 text-amber-400 hover:underline"
            >
              Закрыть
            </button>
          </div>
        )}
      </div>

      {/* Bottom Bar: Controls Reference */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/60 pt-4 text-xs text-zinc-400">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>WASD — движение</span>
          <span aria-hidden="true">·</span>
          <span>Мышь — обзор</span>
          <span aria-hidden="true">·</span>
          <span>Shift — бег</span>
          <span aria-hidden="true">·</span>
          <span>Ctrl / C — присесть</span>
          <span aria-hidden="true">·</span>
          <span>E — действие</span>
          <span aria-hidden="true">·</span>
          <span>F — фонарик</span>
          <span aria-hidden="true">·</span>
          <span>ESC — пауза</span>
        </div>
        <div className="font-display italic text-zinc-400">
          Рекомендуется играть со звуком
        </div>
      </div>
    </div>
  );
};

interface EndingOverlayProps {
  step: number;
}

export const EndingOverlay: React.FC<EndingOverlayProps> = ({ step }) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center p-8">
      <div
        className={`max-w-2xl text-center transition-opacity duration-1000 ${
          step >= 1 ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="font-display text-3xl font-semibold leading-snug tracking-wide text-zinc-100 sm:text-5xl drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]">
          «ВЫ ВЫБРАЛИСЬ ИЗ ПРОКЛЯТОГО ДОМА... НО ОНО ВСЁ ЕЩЁ НАБЛЮДАЕТ»
        </p>
      </div>
    </div>
  );
};

interface VictoryScreenProps {
  elapsedSeconds: number;
  notesFound: number;
  onRestart: () => void;
  onMenu: () => void;
}

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  elapsedSeconds,
  notesFound,
  onRestart,
  onMenu,
}) => {
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/85 p-6">
      <div className="w-full max-w-lg border border-zinc-800 bg-[#0a0b0f] p-9 text-center text-zinc-100">
        <div className="text-xs tracking-[0.22em] text-amber-400">Побег совершён</div>
        <h2 className="font-display mt-3 text-4xl font-bold leading-tight text-zinc-100">
          Вы выжили
        </h2>
        <p className="mt-3 font-display text-lg italic text-zinc-400">
          «ВЫ ВЫБРАЛИСЬ ИЗ ПРОКЛЯТОГО ДОМА... НО ОНО ВСЁ ЕЩЁ НАБЛЮДАЕТ»
        </p>

        <div className="mt-7 grid grid-cols-2 gap-4 border-y border-zinc-800 py-4">
          <div>
            <div className="text-xs text-zinc-400">Время побега</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-zinc-100">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Найдено записок</div>
            <div className="font-mono-num mt-1 text-2xl font-semibold text-zinc-100">{notesFound} / 3</div>
          </div>
        </div>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onRestart}
            className="flex-1 border border-amber-700/80 bg-amber-950/50 py-3 text-sm font-medium text-amber-100 hover:bg-amber-900/60 transition-colors"
          >
            Начать заново
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex-1 border border-zinc-700 bg-zinc-900 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            Главное меню
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverScreenProps {
  hasSave: boolean;
  onRetry: () => void;
  onRestartNew: () => void;
  onMenu: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  hasSave,
  onRetry,
  onRestartNew,
  onMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#120305]/92 p-6">
      <div className="w-full max-w-md border border-red-900/70 bg-[#0b0406] p-9 text-center text-zinc-100">
        <div className="text-xs tracking-[0.25em] text-red-500">Вы не успели</div>
        <h2 className="font-display mt-2 text-5xl font-bold tracking-wider text-red-100">GAME OVER</h2>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          Существо настигло вас в темноте проклятого дома.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={hasSave ? onRetry : onRestartNew}
            className="w-full border border-red-800 bg-red-950/70 py-3 text-sm font-semibold tracking-wider text-white hover:bg-red-900/80 transition-colors"
          >
            ПОВТОРИТЬ ПОПЫТКУ
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="w-full border border-zinc-800 bg-zinc-900/70 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
          >
            ГЛАВНОЕ МЕНЮ
          </button>
        </div>
      </div>
    </div>
  );
};
