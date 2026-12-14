export type GamePhase =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'note'
  | 'keypad'
  | 'caught'
  | 'gameover'
  | 'ending'
  | 'victory';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  mouseSensitivity: number; // 0.3..2.5
  brightness: number; // 0.7..1.8
  graphicsQuality: GraphicsQuality;
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  type: 'tool' | 'room_key' | 'escape_key' | 'note';
  description: string;
  noteText?: string;
}

export interface InteractPrompt {
  id: string;
  label: string;
  sublabel?: string;
  locked?: boolean;
}

export interface NotificationToast {
  id: number;
  title: string;
  subtitle: string;
  kind: 'item' | 'quest' | 'warning';
}

export interface GameHudState {
  phase: GamePhase;
  escapeKeysCount: number;
  totalEscapeKeys: number;
  hasFlashlight: boolean;
  flashlightOn: boolean;
  flashlightBattery: number; // 0..100
  stamina: number; // 0..100
  isCrouching: boolean;
  currentFloorName: string;
  currentRoomName: string;
  quests: QuestItem[];
  inventory: InventoryItem[];
  interactPrompt: InteractPrompt | null;
  creatureDanger: number; // 0..1
  scareFlash: number; // 0..1
  powerOutage: boolean;
  elapsedSeconds: number;
  fps: number;
  pointerLocked: boolean;
  activeNote: { title: string; body: string } | null;
  keypadUnlocked: boolean;
  endingStep: number; // 0: walking out, 1: text reveal, 2: eyes watching
}

export interface SavedGameData {
  version: number;
  savedAt: string;
  playerPos: [number, number, number];
  playerYaw: number;
  playerPitch: number;
  inventoryIds: string[];
  openedDoorIds: string[];
  openedContainerIds: string[];
  collectedItemIds: string[];
  completedQuestIds: string[];
  secretBookcaseOpen: boolean;
  safeUnlocked: boolean;
  hasFlashlight: boolean;
  flashlightOn: boolean;
  elapsedSeconds: number;
}
