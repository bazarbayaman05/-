import { GameSettings, InventoryItem, QuestItem, SavedGameData } from './types';

export const SETTINGS_STORAGE_KEY = 'cursed_house_settings_v1';
export const SAVE_STORAGE_KEY = 'cursed_house_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.65,
  sfxVolume: 0.8,
  mouseSensitivity: 1.0,
  brightness: 1.25,
  graphicsQuality: 'high',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      musicVolume: typeof parsed.musicVolume === 'number' ? parsed.musicVolume : DEFAULT_SETTINGS.musicVolume,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : DEFAULT_SETTINGS.sfxVolume,
      mouseSensitivity: typeof parsed.mouseSensitivity === 'number' ? parsed.mouseSensitivity : DEFAULT_SETTINGS.mouseSensitivity,
      brightness: typeof parsed.brightness === 'number' ? parsed.brightness : DEFAULT_SETTINGS.brightness,
      graphicsQuality:
        parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'medium' || parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedGame(): SavedGameData | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 2) return null;
    return parsed as SavedGameData;
  } catch {
    return null;
  }
}

export function saveGameProgress(data: SavedGameData): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export const INITIAL_QUESTS: QuestItem[] = [
  {
    id: 'q1_flashlight',
    title: 'Найти фонарик в одной из комнат',
    description: 'В доме почти нет света. Осмотрите гостиную на первом этаже.',
    completed: false,
  },
  {
    id: 'q2_note',
    title: 'Найти старую записку с подсказкой',
    description: 'Проверьте кухню и ящики столов, чтобы узнать, где спрятаны ключи.',
    completed: false,
  },
  {
    id: 'q3_room_key',
    title: 'Отыскать ключ от закрытой комнаты',
    description: 'Обыщите шкаф в гостевой спальне на первом этаже и откройте кабинет.',
    completed: false,
  },
  {
    id: 'q4_crowbar',
    title: 'Найти предмет, открывающий доступ в подвал',
    description: 'В закрытом кабинете должен быть инструмент, чтобы сорвать доски с двери подвала.',
    completed: false,
  },
  {
    id: 'q5_basement_key',
    title: 'Исследовать подвал и найти первый ключ выхода',
    description: 'Спуститесь в подвал, найдите ключ у старой печи и подсказку о тайнике.',
    completed: false,
  },
  {
    id: 'q6_all_keys',
    title: 'Найти остальные ключи в доме (4 шт.)',
    description: 'Проверьте чердак, детскую спальню и тайник за книжным шкафом на 2-м этаже.',
    completed: false,
  },
  {
    id: 'q7_unlock_exit',
    title: 'Разблокировать главную входную дверь',
    description: 'Вернитесь к главному входу на первом этаже и снимите все 4 замка.',
    completed: false,
  },
  {
    id: 'q8_escape',
    title: 'Покинуть проклятый дом',
    description: 'Выйдите на улицу и дойдите до ворот в лесу.',
    completed: false,
  },
];

export const ITEM_CATALOG: Record<string, InventoryItem> = {
  flashlight: {
    id: 'flashlight',
    name: 'Старый фонарик',
    type: 'tool',
    description: 'Тусклый, но надёжный фонарик. Клавиша [F] — вкл/выкл.',
  },
  note_1: {
    id: 'note_1',
    name: 'Обрывок дневника',
    type: 'note',
    description: 'Записка из кухни с подсказкой о ключе от кабинета.',
    noteText:
      '14 октября.\n\nОно снова ходит по коридору на втором этаже. Я запер кабинет и спрятал латунный ключ в шкафу гостевой спальни напротив кухни.\n\nНе включай лишний раз свет. Оно слышит шаги и идёт на бег. Если увидишь силуэт в конце коридора — не подходи и не смотри слишком долго.',
  },
  room_key: {
    id: 'room_key',
    name: 'Латунный ключ от кабинета',
    type: 'room_key',
    description: 'Открывает запертый кабинет в северном крыле первого этажа.',
  },
  crowbar: {
    id: 'crowbar',
    name: 'Ржавый лом',
    type: 'tool',
    description: 'Позволяет оторвать доски с двери, ведущей в подвал.',
  },
  note_2: {
    id: 'note_2',
    name: 'Записка с кодом сейфа',
    type: 'note',
    description: 'Найдена в кабинете. Содержит комбинацию от тайного сейфа.',
    noteText:
      'Тот, кто найдёт это после меня:\n\nЯ заколотил дверь в подвал, но один из ключей от входной двери остался там, внизу, возле старой печи.\n\nВторой спрятан в потайной комнате за книжным шкафом в хозяйской спальне наверху. Нажми на красную книгу у края полки.\n\nКод от стального сейфа внутри тайника: 1924 (год постройки этого проклятого дома).',
  },
  key_basement: {
    id: 'key_basement',
    name: 'Железный ключ (1/4)',
    type: 'escape_key',
    description: 'Тяжёлый ключ из сырого подвала. Подходит к одному из замков выхода.',
  },
  note_3: {
    id: 'note_3',
    name: 'Предупреждение из подвала',
    type: 'note',
    description: 'Клочок бумаги с упоминанием чердака и спальни наверху.',
    noteText:
      'Оно пришло с чердака...\n\nТретий ключ я бросил в старый сундук под самой крышей, куда ведёт лестница из конца верхнего коридора. Четвёртый — в комоде детской спальни.\n\nКогда заберёшь последний ключ, беги к входной двери. Оно уже будет знать, что ты пытаешься уйти.',
  },
  key_attic: {
    id: 'key_attic',
    name: 'Костяной ключ (2/4)',
    type: 'escape_key',
    description: 'Найден на старом пыльном чердаке.',
  },
  key_secret: {
    id: 'key_secret',
    name: 'Потайной ключ (3/4)',
    type: 'escape_key',
    description: 'Извлечён из кодового сейфа в секретной комнате.',
  },
  key_nursery: {
    id: 'key_nursery',
    name: 'Серебряный ключ (4/4)',
    type: 'escape_key',
    description: 'Холодный серебряный ключ из детской спальни.',
  },
};

export const SAFE_CODE = '1924';
