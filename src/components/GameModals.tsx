import React, { useState } from 'react';
import { Check, Delete, KeyRound, ScrollText, X } from 'lucide-react';
import { GameHudState, GameSettings, GraphicsQuality } from '../game/types';

interface NoteModalProps {
  title: string;
  body: string;
  onClose: () => void;
}

export const NoteModal: React.FC<NoteModalProps> = ({ title, body, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="relative w-full max-w-lg border border-[#6e5a40] bg-[#dfd3b8] p-8 text-[#1d1712] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#b9a786] pb-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-[#5a4228]" />
            <h2 className="font-display text-2xl font-bold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#4a3926] hover:text-black transition-colors"
            aria-label="Закрыть записку"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 whitespace-pre-line font-display text-lg leading-relaxed text-[#251d16]">
          {body}
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="border border-[#5a4228] bg-[#2c2117] px-5 py-2 text-xs font-medium text-[#ede2c9] hover:bg-[#1a130d] transition-colors whitespace-nowrap"
          >
            Закрыть [E / ESC]
          </button>
        </div>
      </div>
    </div>
  );
};

interface KeypadModalProps {
  onSubmit: (code: string) => boolean;
  onClose: () => void;
}

export const KeypadModal: React.FC<KeypadModalProps> = ({ onSubmit, onClose }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);

  const pressDigit = (d: string) => {
    if (code.length >= 4) return;
    setError(false);
    setCode((prev) => prev + d);
  };

  const handleConfirm = () => {
    const ok = onSubmit(code);
    if (!ok) {
      setError(true);
      setCode('');
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xs border border-zinc-700 bg-[#101217] p-6 text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="font-display text-2xl font-semibold">Кодовый замок</h2>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className={`mt-4 border px-4 py-3 text-center font-mono-num text-2xl tracking-[0.45em] ${
            error ? 'border-red-600 bg-red-950/40 text-red-300' : 'border-zinc-700 bg-black text-amber-300'
          }`}
        >
          {code.padEnd(4, '·')}
        </div>
        {error && <div className="mt-2 text-center text-xs text-red-400">Неверный код</div>}

        <div className="mt-4 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pressDigit(d)}
              className="border border-zinc-800 bg-zinc-900 py-3 font-mono-num text-base font-medium hover:bg-zinc-800 transition-colors"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setError(false);
              setCode('');
            }}
            className="border border-zinc-800 bg-zinc-900 py-3 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            Сброс
          </button>
          <button
            type="button"
            onClick={() => pressDigit('0')}
            className="border border-zinc-800 bg-zinc-900 py-3 font-mono-num text-base font-medium hover:bg-zinc-800"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setCode((prev) => prev.slice(0, -1))}
            className="flex items-center justify-center border border-zinc-800 bg-zinc-900 py-3 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Удалить цифру"
          >
            <Delete className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          className="mt-4 w-full border border-amber-700/80 bg-amber-900/40 py-2.5 text-sm font-medium text-amber-100 hover:bg-amber-800/60 transition-colors"
        >
          Открыть сейф
        </button>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const qualities: { id: GraphicsQuality; label: string }[] = [
    { id: 'low', label: 'Низкое' },
    { id: 'medium', label: 'Среднее' },
    { id: 'high', label: 'Высокое' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md border border-zinc-800 bg-[#0b0c10] p-7 text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <h2 className="font-display text-3xl font-semibold">Настройки</h2>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <div className="flex justify-between text-xs text-zinc-300">
              <span>Громкость музыки</span>
              <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onChange({ ...settings, musicVolume: parseFloat(e.target.value) })}
              className="mt-2 w-full accent-red-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300">
              <span>Громкость звуковых эффектов</span>
              <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ ...settings, sfxVolume: parseFloat(e.target.value) })}
              className="mt-2 w-full accent-red-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300">
              <span>Чувствительность мыши</span>
              <span className="font-mono-num">{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.4}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => onChange({ ...settings, mouseSensitivity: parseFloat(e.target.value) })}
              className="mt-2 w-full accent-red-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300">
              <span>Яркость</span>
              <span className="font-mono-num">{Math.round((settings.brightness || 1.25) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.8}
              step={0.05}
              value={settings.brightness ?? 1.25}
              onChange={(e) => onChange({ ...settings, brightness: parseFloat(e.target.value) })}
              className="mt-2 w-full accent-red-700"
            />
          </div>

          <div>
            <div className="text-xs text-zinc-300">Качество графики</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {qualities.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChange({ ...settings, graphicsQuality: q.id })}
                  className={`border py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.graphicsQuality === q.id
                      ? 'border-red-700 bg-red-950/50 text-white'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="border border-zinc-700 bg-zinc-900 px-6 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  hud: GameHudState;
  onResume: () => void;
  onOpenSettings: () => void;
  onReadNote: (itemId: string) => void;
  onQuitToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onOpenSettings,
  onReadNote,
  onQuitToMenu,
}) => {
  const notes = hud.inventory.filter((i) => i.type === 'note');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-6">
      <div className="grid w-full max-w-4xl grid-cols-1 gap-6 border border-zinc-800 bg-[#0a0b0f] p-8 text-zinc-100 md:grid-cols-12">
        {/* Left column: Pause Actions & Controls */}
        <div className="flex flex-col justify-between md:col-span-5 md:border-r md:border-zinc-800/90 md:pr-6">
          <div>
            <h2 className="font-display text-4xl font-semibold tracking-wide text-zinc-100">Пауза</h2>
            <p className="mt-1 text-xs text-zinc-400">
              {hud.currentFloorName} · {hud.currentRoomName}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full border border-red-800/80 bg-red-950/50 px-5 py-3 text-left text-sm font-medium text-white hover:bg-red-900/60 transition-colors"
              >
                Продолжить игру
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full border border-zinc-800 bg-zinc-900/70 px-5 py-3 text-left text-sm text-zinc-200 hover:bg-zinc-800 transition-colors"
              >
                Настройки
              </button>
              <button
                type="button"
                onClick={onQuitToMenu}
                className="w-full border border-zinc-800 bg-zinc-900/40 px-5 py-3 text-left text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
              >
                Сохранить и выйти в меню
              </button>
            </div>
          </div>

          <div className="mt-6 border-t border-zinc-800/80 pt-4 text-xs text-zinc-400 space-y-1">
            <div className="font-medium text-zinc-300 mb-1.5">Управление</div>
            <div>WASD — передвижение · Мышь — обзор</div>
            <div>Shift — бег · Ctrl или C — присесть</div>
            <div>E — взаимодействие · F — фонарик · ESC — пауза</div>
          </div>
        </div>

        {/* Right column: Quests & Collected Notes */}
        <div className="md:col-span-7 space-y-5">
          <div>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <h3 className="font-display text-xl font-semibold">Список заданий</h3>
              <span className="font-mono-num text-xs text-amber-300 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" />
                {hud.escapeKeysCount} / {hud.totalEscapeKeys} ключей
              </span>
            </div>
            <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
              {hud.quests.map((q) => (
                <div
                  key={q.id}
                  className={`flex items-start gap-2.5 text-xs ${q.completed ? 'text-zinc-500 line-through' : 'text-zinc-200'}`}
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-zinc-700 bg-zinc-900">
                    {q.completed && <Check className="h-3 w-3 text-emerald-400" />}
                  </span>
                  <span>{q.title}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-xl font-semibold border-b border-zinc-800 pb-2">
              Найденные записки ({notes.length})
            </h3>
            {notes.length === 0 ? (
              <p className="mt-2.5 text-xs text-zinc-500">Вы пока не нашли ни одной записки.</p>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onReadNote(n.id)}
                    className="flex items-center gap-2 border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:border-amber-600/70 hover:text-white transition-colors"
                  >
                    <ScrollText className="h-3.5 w-3.5 text-amber-400" />
                    <span>{n.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
