import React, { useState } from 'react';
import { Check, Eye, Flashlight, KeyRound, Lock, Pause, ScrollText, Wrench } from 'lucide-react';
import { GameHudState, NotificationToast } from '../game/types';

interface GameHudProps {
  hud: GameHudState;
  toasts: NotificationToast[];
  onPause: () => void;
  onRequestLock: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({ hud, toasts, onPause, onRequestLock }) => {
  const [showAllQuests, setShowAllQuests] = useState(false);

  const activeQuest = hud.quests.find((q) => !q.completed) ?? hud.quests[hud.quests.length - 1];
  const completedCount = hud.quests.filter((q) => q.completed).length;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-7">
      {/* Danger / Scare Screen Overlays */}
      {hud.creatureDanger > 0.18 && (
        <div
          className="horror-danger-vignette pointer-events-none fixed inset-0 transition-opacity duration-200"
          style={{ opacity: Math.min(0.95, hud.creatureDanger * 0.9) }}
        />
      )}
      {hud.scareFlash > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 bg-red-950/55 transition-opacity duration-75"
          style={{ opacity: hud.scareFlash }}
        />
      )}

      {/* Top Row: Quests (Left) + Toasts (Center) + Keys & Flashlight (Right) */}
      <div className="relative flex items-start justify-between gap-6">
        {/* Left: Current Location & Active Quest */}
        <div className="pointer-events-auto max-w-sm border border-zinc-800/80 bg-[#090a0e]/85 px-4 py-3 text-zinc-100">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 pb-2 text-xs text-zinc-400">
            <span>
              {hud.currentFloorName} <span aria-hidden="true">·</span> {hud.currentRoomName}
            </span>
            <button
              type="button"
              onClick={() => setShowAllQuests((v) => !v)}
              className="font-mono-num text-zinc-300 underline-offset-4 hover:text-white hover:underline whitespace-nowrap shrink-0"
            >
              Задания ({completedCount}/{hud.quests.length}) {showAllQuests ? '▴' : '▾'}
            </button>
          </div>

          <div className="pt-2.5">
            <div className="text-[11px] tracking-wider text-amber-400/90">Текущая цель</div>
            <div className="mt-0.5 text-sm font-medium text-zinc-100">{activeQuest?.title}</div>
            <div className="mt-1 text-xs leading-relaxed text-zinc-400">{activeQuest?.description}</div>
          </div>

          {showAllQuests && (
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto border-t border-zinc-800/80 pt-2.5 pr-1">
              {hud.quests.map((q) => (
                <div
                  key={q.id}
                  className={`flex items-start gap-2 text-xs ${q.completed ? 'text-zinc-500 line-through' : 'text-zinc-200'}`}
                >
                  <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-zinc-700 bg-zinc-900">
                    {q.completed && <Check className="h-2.5 w-2.5 text-emerald-400" />}
                  </span>
                  <span>{q.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Center Top: Item & Quest Notifications */}
        <div className="pointer-events-none fixed top-6 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`min-w-[280px] max-w-md border px-5 py-3 text-center transition-all duration-200 ${
                toast.kind === 'warning'
                  ? 'border-red-800/80 bg-[#14090b]/92 text-red-100'
                  : toast.kind === 'quest'
                    ? 'border-amber-700/70 bg-[#120f09]/92 text-amber-100'
                    : 'border-zinc-700/80 bg-[#0b0c10]/92 text-zinc-100'
              }`}
            >
              <div className="font-display text-lg font-semibold tracking-wide">{toast.title}</div>
              {toast.subtitle && <div className="mt-0.5 text-xs text-zinc-300">{toast.subtitle}</div>}
            </div>
          ))}
        </div>

        {/* Right: Escape Keys Counter, Flashlight Indicator, Pause Button */}
        <div className="pointer-events-auto flex items-center gap-3 border border-zinc-800/80 bg-[#090a0e]/85 px-4 py-2.5">
          <div className="flex items-center gap-2 pr-3 border-r border-zinc-800">
            <KeyRound className="h-4 w-4 text-amber-400" />
            <div className="text-xs text-zinc-400">Ключи выхода</div>
            <div className="font-mono-num text-sm font-semibold text-zinc-100">
              {hud.escapeKeysCount} / {hud.totalEscapeKeys}
            </div>
          </div>

          <div className="flex items-center gap-2 pr-3 border-r border-zinc-800">
            <Flashlight
              className={`h-4 w-4 ${
                !hud.hasFlashlight
                  ? 'text-zinc-600'
                  : hud.flashlightOn
                    ? 'text-amber-300'
                    : 'text-zinc-400'
              }`}
            />
            <span className="text-xs text-zinc-300 whitespace-nowrap">
              {!hud.hasFlashlight ? 'Нет фонарика' : hud.flashlightOn ? 'Фонарик: Вкл [F]' : 'Фонарик: Выкл [F]'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 pr-3 border-r border-zinc-800">
            <span className="text-[11px] text-zinc-500">FPS</span>
            <span className="font-mono-num text-xs font-medium text-zinc-200 w-7 text-right">
              {hud.fps}
            </span>
          </div>

          <button
            type="button"
            onClick={onPause}
            title="Пауза (ESC)"
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Пауза</span>
          </button>
        </div>
      </div>

      {/* Center Reticle & Interaction Prompt */}
      <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center">
        <div
          className={`rounded-full transition-all duration-150 ${
            hud.interactPrompt
              ? 'h-2.5 w-2.5 border border-amber-300 bg-amber-200/80'
              : 'h-1.5 w-1.5 bg-zinc-200/65'
          }`}
        />

        {hud.interactPrompt && (
          <div className="mt-4 border border-zinc-700/80 bg-[#08090c]/90 px-3.5 py-1.5 text-center">
            <div className="flex items-center justify-center gap-2 text-xs font-medium text-zinc-100">
              {hud.interactPrompt.locked && <Lock className="h-3.5 w-3.5 text-red-400" />}
              <span className="font-mono-num border border-zinc-600 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-amber-300">
                E
              </span>
              <span>{hud.interactPrompt.label}</span>
            </div>
            {hud.interactPrompt.sublabel && (
              <div className="mt-0.5 text-[11px] text-zinc-400">{hud.interactPrompt.sublabel}</div>
            )}
          </div>
        )}

        {!hud.pointerLocked && hud.phase === 'playing' && (
          <button
            type="button"
            onClick={onRequestLock}
            className="pointer-events-auto mt-10 border border-zinc-700/80 bg-[#090a0e]/85 px-4 py-2 text-xs text-zinc-300 hover:border-amber-600/70 hover:text-white transition-colors"
          >
            Нажмите на экран, чтобы управлять обзором мышью (или зажмите ЛКМ)
          </button>
        )}
      </div>

      {/* Bottom Row: Stamina / Crouch indicator + Inventory Bar */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Stamina & Posture + Controls Hint */}
        <div className="border border-zinc-800/80 bg-[#090a0e]/85 px-3.5 py-2.5 text-xs text-zinc-400">
          <div className="flex items-center gap-3">
            <span className="w-20 text-zinc-300">{hud.isCrouching ? 'Присед' : 'Выносливость'}</span>
            <div className="h-1.5 w-28 overflow-hidden bg-zinc-800">
              <div
                className="h-full bg-zinc-200 transition-all duration-100"
                style={{ width: `${Math.round(hud.stamina)}%` }}
              />
            </div>
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-zinc-500">
            <span>WASD — шаг</span>
            <span aria-hidden="true">·</span>
            <span>Shift — бег</span>
            <span aria-hidden="true">·</span>
            <span>Ctrl / C — присед</span>
            <span aria-hidden="true">·</span>
            <span>F — свет</span>
          </div>
        </div>

        {/* Bottom-Right: Compact Inventory Slots */}
        <div className="border border-zinc-800/80 bg-[#090a0e]/85 px-3.5 py-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-4 text-[11px] text-zinc-400">
            <span>Инвентарь</span>
            <span className="font-mono-num">{hud.inventory.length} предм.</span>
          </div>
          {hud.inventory.length === 0 ? (
            <div className="text-xs text-zinc-500">Пусто</div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 max-w-md">
              {hud.inventory.map((item) => (
                <div
                  key={item.id}
                  title={`${item.name}: ${item.description}`}
                  className={`flex items-center gap-1.5 border px-2 py-1 text-[11px] ${
                    item.type === 'escape_key'
                      ? 'border-amber-700/70 bg-amber-950/40 text-amber-200'
                      : item.type === 'room_key'
                        ? 'border-yellow-700/60 bg-yellow-950/30 text-yellow-200'
                        : item.type === 'note'
                          ? 'border-zinc-700 bg-zinc-900 text-zinc-200'
                          : 'border-zinc-700 bg-zinc-900/90 text-zinc-100'
                  }`}
                >
                  {item.type === 'escape_key' || item.type === 'room_key' ? (
                    <KeyRound className="h-3 w-3 shrink-0" />
                  ) : item.type === 'note' ? (
                    <ScrollText className="h-3 w-3 shrink-0" />
                  ) : item.id === 'flashlight' ? (
                    <Flashlight className="h-3 w-3 shrink-0" />
                  ) : (
                    <Wrench className="h-3 w-3 shrink-0" />
                  )}
                  <span className="truncate max-w-[130px]">{item.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Power Outage subtle atmospheric indicator */}
      {hud.powerOutage && (
        <div className="pointer-events-none fixed top-20 right-7 flex items-center gap-1.5 text-xs text-red-400/90">
          <Eye className="h-3.5 w-3.5" />
          <span>Сбой электричества</span>
        </div>
      )}
    </div>
  );
};
