import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorrorAudioEngine } from './audio';
import { SupernaturalCreature } from './creature';
import {
  INITIAL_QUESTS,
  ITEM_CATALOG,
  SAFE_CODE,
  saveGameProgress,
} from './data';
import { buildHouseWorld, ColliderBox, HouseWorld } from './mapBuilder';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  GameHudState,
  GamePhase,
  GameSettings,
  InventoryItem,
  NotificationToast,
  QuestItem,
  SavedGameData,
} from './types';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _centerNdc = new THREE.Vector2(0, 0);

export class CursedHouseEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private world: HouseWorld;
  private creature: SupernaturalCreature;
  public audio: HorrorAudioEngine;

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Lighting
  private hemiLight: THREE.HemisphereLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private flashlightBounce: THREE.PointLight;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 9.8);
  private playerVel = new THREE.Vector3();
  private yaw = 0; // facing -Z (north down corridor)
  private pitch = 0;
  private eyeHeight = 1.66;
  private isCrouching = false;
  private stamina = 100;
  private stridePhase = 0;
  private lastStepHalf = 0;

  // Game state
  private phase: GamePhase = 'menu';
  private settings: GameSettings;
  private hasFlashlight = false;
  private flashlightOn = false;
  private flashlightBattery = 100;
  private inventoryIds = new Set<string>();
  private collectedItemIds = new Set<string>();
  private completedQuestIds = new Set<string>();
  private safeUnlocked = false;
  private elapsedSeconds = 0;

  // Scare & atmosphere timers
  private powerOutageTimer = 0;
  private scareFlash = 0;
  private cameraShake = 0;
  private caughtTimer = 0;
  private endingTimer = 0;
  private endingStep = 0;
  private randomScareTimer = 18;
  private nextToastId = 1;
  private currentInteractId: string | null = null;
  private currentInteractType: string | null = null;

  // Input state
  private keys = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private hudEmitAccumulator = 0;
  private fpsFrames = 0;
  private fpsLastTime = performance.now();
  private currentFps = 60;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Callbacks to React UI
  private onHudUpdate: (state: GameHudState) => void;
  private onToast: (toast: NotificationToast) => void;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    onHudUpdate: (state: GameHudState) => void,
    onToast: (toast: NotificationToast) => void,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;
    this.onToast = onToast;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25 * (this.settings.brightness || 1.25);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyQualityPixelRatio();
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0e14);
    this.scene.fog = new THREE.FogExp2(0x0c0e14, 0.026);

    // Procedural studio environment for metallic glints without washing out wood floors
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.14;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      72,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.08,
      75,
    );
    this.camera.rotation.order = 'YXZ';

    // Balanced readable ambient + hemisphere lighting (no pitch-black blindness)
    const ambientFill = new THREE.AmbientLight(0xd0daea, 0.48);
    this.scene.add(ambientFill);
    this.hemiLight = new THREE.HemisphereLight(0x8ea6cc, 0x4d3d30, 0.92);
    this.scene.add(this.hemiLight);

    // Bright, wide Flashlight setup
    this.flashlight = new THREE.SpotLight(0xfff4de, 0, 34, Math.PI / 4.2, 0.52, 1.15);
    this.flashlight.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.flashlight.shadow.mapSize.width = this.settings.graphicsQuality === 'high' ? 1024 : 512;
    this.flashlight.shadow.mapSize.height = this.settings.graphicsQuality === 'high' ? 1024 : 512;
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.shadow.normalBias = 0.02;
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.flashlightBounce = new THREE.PointLight(0xffeed0, 0, 9.5, 1.5);
    this.scene.add(this.flashlightBounce);

    // Build textures, multi-floor house, creature, and audio
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    const dustCount = this.settings.graphicsQuality === 'high' ? 420 : this.settings.graphicsQuality === 'medium' ? 240 : 120;
    this.world = buildHouseWorld(this.scene, this.textures, dustCount);
    this.creature = new SupernaturalCreature(this.scene);
    this.audio = new HorrorAudioEngine();
    this.audio.setVolumes(this.settings.musicVolume, this.settings.sfxVolume);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHudState();
    this.tick();
  }

  private applyQualityPixelRatio(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr =
      this.settings.graphicsQuality === 'high' ? 2 : this.settings.graphicsQuality === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  public updateSettings(newSettings: GameSettings): void {
    this.settings = { ...newSettings };
    this.audio.setVolumes(newSettings.musicVolume, newSettings.sfxVolume);
    this.renderer.toneMappingExposure = 1.25 * (newSettings.brightness || 1.25);
    this.applyQualityPixelRatio();
    const allowShadows = !this.isSoftwareGl && newSettings.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.flashlight.castShadow = allowShadows;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.requestPointerLock();
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handlePointerUp = () => {
    this.isDraggingLook = false;
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (!locked && this.phase === 'playing') {
      // ESC or focus loss pauses cleanly
      this.phase = 'paused';
      this.keys.clear();
      this.saveCurrentProgress();
    }
    this.emitHudState();
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    const sens = 0.0021 * this.settings.mouseSensitivity;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.42, 1.42);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * sens * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.4, -1.42, 1.42);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.phase === 'note' && (e.code === 'Escape' || e.code === 'KeyE')) {
      e.preventDefault();
      this.closeModalAndResume();
      return;
    }
    if (this.phase === 'keypad' && e.code === 'Escape') {
      e.preventDefault();
      this.closeModalAndResume();
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      this.pauseGame();
      return;
    }

    // Prevent Ctrl+W / Space scroll when actively playing
    if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'Space') {
      e.preventDefault();
    }

    this.keys.add(e.code);

    if (e.code === 'KeyF' && !e.repeat) {
      this.toggleFlashlight();
    } else if (e.code === 'KeyE' && !e.repeat) {
      this.tryInteract();
    } else if (e.code === 'KeyC' && !e.repeat) {
      this.isCrouching = !this.isCrouching;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.focus();
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore if browser blocks
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
  }

  // =========================================================================
  // GAME LIFECYCLE: NEW GAME, CONTINUE, RESUME, PAUSE
  // =========================================================================
  public startNewGame(): void {
    this.audio.init();
    this.audio.startAmbient();
    this.resetWorldState();
    this.phase = 'playing';
    this.requestPointerLock();
    this.pushToast('Проклятый дом', 'Найдите фонарик в одной из комнат на первом этаже', 'quest');
    this.emitHudState();
  }

  public continueGame(save: SavedGameData): void {
    this.audio.init();
    this.audio.startAmbient();
    this.resetWorldState();

    this.playerPos.set(save.playerPos[0], save.playerPos[1], save.playerPos[2]);
    this.yaw = save.playerYaw;
    this.pitch = save.playerPitch;
    this.hasFlashlight = save.hasFlashlight;
    this.flashlightOn = save.flashlightOn && save.hasFlashlight;
    this.elapsedSeconds = save.elapsedSeconds || 0;
    this.safeUnlocked = save.safeUnlocked;

    save.inventoryIds.forEach((id) => this.inventoryIds.add(id));
    save.completedQuestIds.forEach((id) => this.completedQuestIds.add(id));

    save.collectedItemIds.forEach((id) => {
      this.collectedItemIds.add(id);
      const item = this.world.items.get(id);
      if (item) {
        item.collected = true;
        item.mesh.visible = false;
      }
    });

    save.openedDoorIds.forEach((id) => {
      const d = this.world.doors.get(id);
      if (d) {
        d.locked = false;
        d.barricaded = false;
        d.barricadeMeshes?.forEach((m) => (m.visible = false));
        if (id !== 'door_exit') {
          d.isOpen = true;
          d.targetAngle = Math.PI * 0.52;
          d.currentAngle = d.targetAngle;
          d.pivot.rotation.y = d.currentAngle;
          d.collider.active = false;
        }
        if (id === 'door_basement') {
          this.creature.setBasementUnlocked(true);
        }
      }
    });

    save.openedContainerIds.forEach((id) => {
      const c = this.world.containers.get(id);
      if (c) {
        c.isOpen = true;
        c.locked = false;
        c.currentProgress = 1;
        if (c.collider) c.collider.active = false;
        if (c.openRotY) c.movingPart.rotation.y = c.openRotY;
        if (c.openRotX) c.movingPart.rotation.x = c.openRotX;
        if (c.openOffset) c.movingPart.position.add(c.openOffset);
      }
    });

    this.creature.setAggression(this.getEscapeKeysCount());
    this.phase = 'playing';
    this.requestPointerLock();
    this.emitHudState();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.exitPointerLock();
      this.saveCurrentProgress();
      this.emitHudState();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.requestPointerLock();
      this.emitHudState();
    }
  }

  public returnToMenu(): void {
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.saveCurrentProgress();
    }
    this.exitPointerLock();
    this.phase = 'menu';
    this.keys.clear();
    this.audio.stopAmbient();
    this.emitHudState();
  }

  public closeModalAndResume(): void {
    this.phase = 'playing';
    this.activeNoteState = null;
    this.requestPointerLock();
    this.emitHudState();
  }

  public submitKeypadCode(code: string): boolean {
    if (code === SAFE_CODE) {
      this.audio.playKeypadBeep(true);
      this.safeUnlocked = true;
      const safe = this.world.containers.get('cont_safe');
      if (safe) {
        safe.locked = false;
        safe.isOpen = true;
      }
      this.pushToast('Сейф открыт', 'Заберите потайной ключ внутри сейфа', 'item');
      this.closeModalAndResume();
      this.saveCurrentProgress();
      return true;
    }
    this.audio.playKeypadBeep(false);
    return false;
  }

  private activeNoteState: { title: string; body: string } | null = null;

  public openInventoryNote(itemId: string): void {
    const item = ITEM_CATALOG[itemId];
    if (!item || !item.noteText) return;
    this.audio.playPaperRustle();
    this.activeNoteState = { title: item.name, body: item.noteText };
    this.phase = 'note';
    this.exitPointerLock();
    this.emitHudState();
  }

  private resetWorldState(): void {
    this.playerPos.set(0, 0, 12.2);
    this.playerVel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.eyeHeight = 1.66;
    this.isCrouching = false;
    this.stamina = 100;
    this.hasFlashlight = false;
    this.flashlightOn = false;
    this.flashlightBattery = 100;
    this.inventoryIds.clear();
    this.collectedItemIds.clear();
    this.completedQuestIds.clear();
    this.safeUnlocked = false;
    this.elapsedSeconds = 0;
    this.powerOutageTimer = 0;
    this.scareFlash = 0;
    this.cameraShake = 0;
    this.caughtTimer = 0;
    this.endingTimer = 0;
    this.endingStep = 0;
    this.randomScareTimer = 18;

    this.world.items.forEach((item) => {
      item.collected = false;
      item.mesh.visible = true;
    });

    this.world.doors.forEach((door) => {
      door.isOpen = false;
      door.currentAngle = 0;
      door.targetAngle = 0;
      door.pivot.rotation.y = 0;
      if (door.secondPivot) door.secondPivot.rotation.y = 0;
      door.collider.active = true;
      door.locked = door.id === 'door_study' || door.id === 'door_basement' || door.id === 'door_exit';
      door.barricaded = door.id === 'door_basement';
      door.barricadeMeshes?.forEach((m) => (m.visible = true));
    });

    this.world.containers.forEach((cont) => {
      // Revert position offset if previously opened
      if (cont.isOpen && cont.openOffset) {
        cont.movingPart.position.sub(cont.openOffset);
      }
      cont.isOpen = false;
      cont.currentProgress = 0;
      cont.movingPart.rotation.set(0, 0, 0);
      if (cont.collider) cont.collider.active = true;
      cont.locked = cont.id === 'cont_safe';
    });

    this.world.endingCreatureEyes.visible = false;
    this.creature.reset();
  }

  public saveCurrentProgress(): void {
    if (this.phase === 'menu' || this.phase === 'victory' || this.phase === 'ending') return;
    const openedDoorIds: string[] = [];
    this.world.doors.forEach((d, id) => {
      if (d.isOpen || !d.locked) openedDoorIds.push(id);
    });
    const openedContainerIds: string[] = [];
    this.world.containers.forEach((c, id) => {
      if (c.isOpen) openedContainerIds.push(id);
    });

    saveGameProgress({
      version: 2,
      savedAt: new Date().toISOString(),
      playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      playerYaw: this.yaw,
      playerPitch: this.pitch,
      inventoryIds: Array.from(this.inventoryIds),
      openedDoorIds,
      openedContainerIds,
      collectedItemIds: Array.from(this.collectedItemIds),
      completedQuestIds: Array.from(this.completedQuestIds),
      secretBookcaseOpen: this.world.containers.get('cont_bookcase')?.isOpen ?? false,
      safeUnlocked: this.safeUnlocked,
      hasFlashlight: this.hasFlashlight,
      flashlightOn: this.flashlightOn,
      elapsedSeconds: this.elapsedSeconds,
    });
  }

  // =========================================================================
  // INTERACTIONS, FLASHLIGHT & QUEST PROGRESSION
  // =========================================================================
  private toggleFlashlight(): void {
    if (!this.hasFlashlight) {
      this.pushToast('Нет фонарика', 'Сначала найдите фонарик в гостиной', 'warning');
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
    this.emitHudState();
  }

  private tryInteract(): void {
    if (!this.currentInteractId || !this.currentInteractType) return;

    if (this.currentInteractType === 'item') {
      const worldItem = this.world.items.get(this.currentInteractId);
      if (!worldItem || worldItem.collected) return;
      if (worldItem.requiresOpenContainerId) {
        const cont = this.world.containers.get(worldItem.requiresOpenContainerId);
        if (cont && !cont.isOpen) {
          this.tryInteractContainer(cont.id);
          return;
        }
      }
      this.collectWorldItem(worldItem.id);
      return;
    }

    if (this.currentInteractType === 'container') {
      this.tryInteractContainer(this.currentInteractId);
      return;
    }

    if (this.currentInteractType === 'door') {
      this.tryInteractDoor(this.currentInteractId);
    }
  }

  private tryInteractContainer(contId: string): void {
    const cont = this.world.containers.get(contId);
    if (!cont) return;

    if (cont.id === 'cont_safe' && cont.locked) {
      this.phase = 'keypad';
      this.keys.clear();
      this.exitPointerLock();
      this.emitHudState();
      return;
    }

    if (!cont.isOpen) {
      cont.isOpen = true;
      if (cont.collider) cont.collider.active = false;
      this.audio.playDoorCreak(true);
      if (cont.id === 'cont_bookcase') {
        this.pushToast('Тайный проход открыт', 'Книжный шкаф сдвинулся, открывая скрытую комнату!', 'quest');
        this.triggerScare('mild', false);
      }
    } else if (cont.id !== 'cont_bookcase' && cont.id !== 'cont_safe') {
      cont.isOpen = false;
      this.audio.playDoorCreak(false);
    }
    this.emitHudState();
  }

  private tryInteractDoor(doorId: string): void {
    const door = this.world.doors.get(doorId);
    if (!door) return;

    if (door.id === 'door_exit') {
      if (door.locked) {
        const count = this.getEscapeKeysCount();
        if (count < 4) {
          this.audio.playLockedRattle();
          this.pushToast(
            'Главная дверь заперта',
            `Нужно собрать все 4 ключа выхода (собрано ${count} из 4)`,
            'warning',
          );
          return;
        }
        door.locked = false;
        door.barricadeMeshes?.forEach((m) => (m.visible = false));
        this.completedQuestIds.add('q7_unlock_exit');
        this.audio.playKeyPickup();
        this.audio.playDoorCreak(true);
        door.isOpen = true;
        door.targetAngle = Math.PI * 0.54;
        door.collider.active = false;
        this.pushToast('Выход разблокирован!', 'Выходите из проклятого дома!', 'quest');
        this.saveCurrentProgress();
        this.emitHudState();
        return;
      }
      return;
    }

    if (door.locked) {
      if (door.requiredItem && this.inventoryIds.has(door.requiredItem)) {
        door.locked = false;
        if (door.barricaded) {
          door.barricaded = false;
          door.barricadeMeshes?.forEach((m) => (m.visible = false));
          this.audio.playCrowbarBreak();
          this.pushToast('Доски сорваны ломом', 'Проход в подвал открыт!', 'quest');
          this.creature.setBasementUnlocked(true);
        } else {
          this.audio.playKeyPickup();
          this.pushToast('Дверь открыта', `Использован: ${ITEM_CATALOG[door.requiredItem]?.name}`, 'item');
        }
        door.isOpen = true;
        door.targetAngle = Math.PI * 0.52;
        door.collider.active = false;
        this.saveCurrentProgress();
        this.emitHudState();
      } else {
        this.audio.playLockedRattle();
        const hint =
          door.id === 'door_basement'
            ? 'Дверь заколочена досками. Нужен лом.'
            : 'Дверь заперта. Отыщите ключ от кабинета.';
        this.pushToast('Заперто', hint, 'warning');
      }
      return;
    }

    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? Math.PI * 0.52 : 0;
    door.collider.active = !door.isOpen;
    this.audio.playDoorCreak(door.isOpen);
  }

  private collectWorldItem(worldItemId: string): void {
    const worldItem = this.world.items.get(worldItemId);
    if (!worldItem || worldItem.collected) return;

    worldItem.collected = true;
    worldItem.mesh.visible = false;
    this.collectedItemIds.add(worldItemId);
    const catalog = ITEM_CATALOG[worldItem.itemId];
    this.inventoryIds.add(worldItem.itemId);

    if (worldItem.itemId === 'flashlight') {
      this.hasFlashlight = true;
      this.flashlightOn = true;
      this.audio.playFlashlightClick();
      this.completedQuestIds.add('q1_flashlight');
      this.pushToast('Получен предмет: Старый фонарик', 'Нажмите [F], чтобы включать или выключать свет', 'item');
    } else if (catalog?.type === 'note') {
      this.audio.playPaperRustle();
      if (worldItem.itemId === 'note_1') {
        this.completedQuestIds.add('q2_note');
      }
      this.pushToast(`Найдена записка: ${catalog.name}`, 'Прочитайте подсказку', 'item');
      this.openInventoryNote(worldItem.itemId);
    } else {
      this.audio.playKeyPickup();
      if (worldItem.itemId === 'room_key') {
        this.completedQuestIds.add('q3_room_key');
      } else if (worldItem.itemId === 'crowbar') {
        this.completedQuestIds.add('q4_crowbar');
        // Scripted tension: corridor stare when leaving study!
        this.camera.getWorldDirection(_forward);
        this.creature.spawnCorridorStare(this.playerPos, _forward, this.world.colliders);
      } else if (worldItem.itemId === 'key_basement') {
        this.completedQuestIds.add('q5_basement_key');
        this.triggerScare('sharp', true);
      } else if (worldItem.itemId === 'key_nursery' || worldItem.itemId === 'key_attic') {
        // Classic horror moment: spawn creature quietly behind player!
        this.camera.getWorldDirection(_forward);
        this.creature.spawnBehindPlayer(this.playerPos, _forward, this.world.colliders);
        this.audio.playHouseCreak();
      }

      const escapeCount = this.getEscapeKeysCount();
      this.creature.setAggression(escapeCount);
      if (escapeCount >= 4) {
        this.completedQuestIds.add('q6_all_keys');
        this.pushToast('Все 4 ключа собраны!', 'Скорее бегите к главной входной двери на 1-м этаже!', 'quest');
        this.creature.startChaseNearPlayer(this.playerPos, this.world.colliders);
        this.audio.playScareStinger('sharp');
      } else {
        this.pushToast(`Найден предмет: ${catalog?.name ?? worldItem.label}`, catalog?.description ?? '', 'item');
      }
    }

    this.saveCurrentProgress();
    this.emitHudState();
  }

  private getEscapeKeysCount(): number {
    let n = 0;
    ['key_basement', 'key_attic', 'key_secret', 'key_nursery'].forEach((id) => {
      if (this.inventoryIds.has(id)) n++;
    });
    return n;
  }

  private triggerScare(intensity: 'mild' | 'sharp', outage: boolean): void {
    this.audio.playScareStinger(intensity);
    this.scareFlash = intensity === 'sharp' ? 0.85 : 0.45;
    this.cameraShake = intensity === 'sharp' ? 0.25 : 0.1;
    if (outage) {
      this.powerOutageTimer = 2.8;
      this.audio.playPowerOutage();
    }
  }

  private pushToast(title: string, subtitle: string, kind: NotificationToast['kind']): void {
    this.onToast({ id: this.nextToastId++, title, subtitle, kind });
  }

  // =========================================================================
  // COLLISION & MOVEMENT
  // =========================================================================
  private getPlayerFloorIndex(y: number): number {
    if (y < -1.6) return 0;
    if (y < 1.7) return 1;
    if (y < 5.1) return 2;
    return 3;
  }

  private collidesAt(nx: number, nz: number, floorIdx: number): boolean {
    const r = 0.34;
    for (let i = 0; i < this.world.colliders.length; i++) {
      const c: ColliderBox = this.world.colliders[i];
      if (!c.active) continue;
      if (c.floor !== -1 && c.floor !== floorIdx) continue;
      if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  // =========================================================================
  // MAIN GAME LOOP
  // =========================================================================
  private tick = () => {
    if (this.disposed) return;

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.updateDoorsAndContainers(delta);
    this.updateLightsAndDust(delta, elapsed);

    if (this.phase === 'menu') {
      // Cinematic horror main menu camera looking down the grand hallway with lurking creature
      this.camera.position.set(1.1 + Math.sin(elapsed * 0.28) * 0.35, 1.72 + Math.sin(elapsed * 0.45) * 0.05, 11.4);
      this.camera.rotation.set(-0.02, 0.08 + Math.sin(elapsed * 0.18) * 0.05, 0);
      this.creature.updateMenuShowcase(elapsed);
      this.flashlight.intensity = 0;
      this.flashlightBounce.intensity = 0;
    } else if (this.phase === 'playing') {
      this.elapsedSeconds += delta;
      this.updatePlayer(delta, elapsed);
      this.updateRaycast();
      const danger = this.updateCreatureAndScares(delta, elapsed);
      this.audio.updateAtmosphere(elapsed, danger, true);

      // Check exit threshold -> trigger outdoor finale
      if (this.playerPos.z > 15.2) {
        this.startEndingSequence();
      }
    } else if (this.phase === 'caught') {
      this.updateCaughtSequence(delta, elapsed);
    } else if (this.phase === 'ending') {
      this.updateEndingSequence(delta, elapsed);
    }

    // Decay screen scare flash & camera shake
    this.scareFlash = Math.max(0, this.scareFlash - delta * 2.2);
    this.cameraShake = Math.max(0, this.cameraShake - delta * 0.9);
    if (this.powerOutageTimer > 0) {
      this.powerOutageTimer = Math.max(0, this.powerOutageTimer - delta);
    }

    this.renderer.render(this.scene, this.camera);

    this.fpsFrames++;
    const nowMs = performance.now();
    const fpsElapsed = nowMs - this.fpsLastTime;
    if (fpsElapsed >= 400) {
      this.currentFps = Math.max(1, Math.round((this.fpsFrames * 1000) / fpsElapsed));
      this.fpsFrames = 0;
      this.fpsLastTime = nowMs;
    }

    this.hudEmitAccumulator += delta;
    if (this.hudEmitAccumulator >= 0.08) {
      this.hudEmitAccumulator = 0;
      this.emitHudState();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateDoorsAndContainers(delta: number): void {
    this.world.doors.forEach((door) => {
      door.currentAngle = THREE.MathUtils.damp(door.currentAngle, door.targetAngle, 7.5, delta);
      door.pivot.rotation.y = door.currentAngle;
      if (door.secondPivot) {
        door.secondPivot.rotation.y = -door.currentAngle;
      }
    });

    this.world.containers.forEach((cont) => {
      const target = cont.isOpen ? 1 : 0;
      if (Math.abs(cont.currentProgress - target) > 0.001) {
        const prev = cont.currentProgress;
        cont.currentProgress = THREE.MathUtils.damp(cont.currentProgress, target, 6.5, delta);
        if (cont.openRotY !== undefined) {
          cont.movingPart.rotation.y = cont.openRotY * cont.currentProgress;
        }
        if (cont.openRotX !== undefined) {
          cont.movingPart.rotation.x = cont.openRotX * cont.currentProgress;
        }
        if (cont.openOffset) {
          const stepDelta = cont.currentProgress - prev;
          cont.movingPart.position.addScaledVector(cont.openOffset, stepDelta);
        }
      }
    });
  }

  private updateLightsAndDust(delta: number, elapsed: number): void {
    const outage = this.powerOutageTimer > 0;
    this.world.flickerLights.forEach((fl) => {
      if (outage) {
        fl.light.intensity = 0;
        (fl.bulbMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.05;
      } else {
        const n = Math.sin(elapsed * 7.3 + fl.phase) * Math.sin(elapsed * 19.1 + fl.phase * 2);
        const flicker = n > 0.86 ? 0.25 : 0.92 + Math.sin(elapsed * 2.5 + fl.phase) * 0.08;
        fl.light.intensity = fl.baseIntensity * flicker;
        (fl.bulbMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = flicker * 1.4;
      }
    });

    // Drift dust motes gently
    const posAttr = this.world.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] += Math.sin(elapsed * 0.6 + i) * 0.08 * delta;
      if (arr[i + 1] > 9.5) arr[i + 1] = -3.0;
    }
    posAttr.needsUpdate = true;
  }

  private updatePlayer(delta: number, elapsed: number): void {
    const crouchHeld = this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    const crouching = crouchHeld || this.isCrouching;
    const targetEye = crouching ? 1.02 : 1.66;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 10, delta);

    const moveZ = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const moveX = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const isMoving = moveZ !== 0 || moveX !== 0;

    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !crouching && isMoving && this.stamina > 4;
    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - 22 * delta);
    } else {
      this.stamina = Math.min(100, this.stamina + (isMoving ? 10 : 18) * delta);
    }

    const speed = crouching ? 1.75 : wantsSprint ? 5.1 : 3.05;
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    _vec3A.set(0, 0, 0);
    if (isMoving) {
      _vec3A.addScaledVector(_forward, moveZ);
      _vec3A.addScaledVector(_right, moveX);
      _vec3A.normalize().multiplyScalar(speed);
    }

    // Smooth acceleration/deceleration
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vec3A.x, 11, delta);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vec3A.z, 11, delta);

    const floorIdx = this.getPlayerFloorIndex(this.playerPos.y);
    const nextX = this.playerPos.x + this.playerVel.x * delta;
    if (!this.collidesAt(nextX, this.playerPos.z, floorIdx)) {
      this.playerPos.x = nextX;
    } else {
      this.playerVel.x = 0;
    }

    const nextZ = this.playerPos.z + this.playerVel.z * delta;
    if (!this.collidesAt(this.playerPos.x, nextZ, floorIdx)) {
      this.playerPos.z = nextZ;
    } else {
      this.playerVel.z = 0;
    }

    const basementDoor = this.world.doors.get('door_basement');
    const basementOpen = basementDoor ? !basementDoor.locked : false;
    const targetGroundY = this.world.getGroundY(this.playerPos.x, this.playerPos.z, this.playerPos.y, basementOpen);
    this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, targetGroundY, 15, delta);

    // Smooth FOV widening on sprint
    const targetFov = wantsSprint ? 77 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, delta);
      this.camera.updateProjectionMatrix();
    }

    // Head bob + Footsteps
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    let bobY = 0;
    let bobX = 0;
    if (horizSpeed > 0.35) {
      const freq = wantsSprint ? 11.5 : crouching ? 5.5 : 7.8;
      this.stridePhase += delta * freq;
      const amp = wantsSprint ? 0.055 : crouching ? 0.018 : 0.035;
      bobY = Math.sin(this.stridePhase) * amp;
      bobX = Math.cos(this.stridePhase * 0.5) * amp * 0.45;

      const halfCycle = Math.floor(this.stridePhase / Math.PI);
      if (halfCycle !== this.lastStepHalf) {
        this.lastStepHalf = halfCycle;
        if (Math.sin(this.stridePhase) < 0) {
          this.audio.playFootstep(this.world.getSurfaceType(this.playerPos), crouching, wantsSprint);
        }
      }
    }

    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.14 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.14 : 0;

    this.camera.position.set(
      this.playerPos.x + bobX + shakeX,
      this.playerPos.y + this.eyeHeight + bobY + shakeY,
      this.playerPos.z,
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    // Flashlight positioning + smooth hand-sway target
    this.camera.getWorldDirection(_vec3B);
    this.flashlight.position.copy(this.camera.position).addScaledVector(_right, 0.14).addScaledVector(_vec3B, 0.12);
    this.flashlight.position.y -= 0.08;

    const desiredTargetX = this.camera.position.x + _vec3B.x * 6;
    const desiredTargetY = this.camera.position.y + _vec3B.y * 6;
    const desiredTargetZ = this.camera.position.z + _vec3B.z * 6;
    this.flashlightTarget.position.x = THREE.MathUtils.damp(this.flashlightTarget.position.x, desiredTargetX, 16, delta);
    this.flashlightTarget.position.y = THREE.MathUtils.damp(this.flashlightTarget.position.y, desiredTargetY, 16, delta);
    this.flashlightTarget.position.z = THREE.MathUtils.damp(this.flashlightTarget.position.z, desiredTargetZ, 16, delta);

    if (this.hasFlashlight && this.flashlightOn) {
      // Slight creepy flicker when creature is very close
      const flicker = this.creatureDangerLevel > 0.6 && Math.sin(elapsed * 37) > 0.7 ? 0.35 : 1;
      this.flashlight.intensity = 8.5 * flicker;
      this.flashlightBounce.position.copy(this.camera.position).addScaledVector(_vec3B, 0.75);
      this.flashlightBounce.intensity = 1.4 * flicker;
    } else {
      this.flashlight.intensity = 0;
      this.flashlightBounce.intensity = 0;
    }
  }

  private updateRaycast(): void {
    this.raycaster.setFromCamera(_centerNdc, this.camera);
    this.raycaster.far = 2.75;
    const hits = this.raycaster.intersectObjects(this.world.interactables, true);
    this.currentInteractId = null;
    this.currentInteractType = null;

    for (const hit of hits) {
      if (!hit.object.visible) continue;
      const id = hit.object.userData.interactId as string | undefined;
      const type = hit.object.userData.interactType as string | undefined;
      if (id && type) {
        if (type === 'item') {
          const item = this.world.items.get(id);
          if (!item || item.collected) continue;
          if (item.requiresOpenContainerId) {
            const c = this.world.containers.get(item.requiresOpenContainerId);
            if (c && !c.isOpen) continue;
          }
        }
        this.currentInteractId = id;
        this.currentInteractType = type;
        break;
      }
    }
  }

  private creatureDangerLevel = 0;

  private updateCreatureAndScares(delta: number, elapsed: number): number {
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const noise = horizSpeed > 3.8 ? 1.0 : horizSpeed > 2.0 ? 0.45 : 0.05;

    this.creatureDangerLevel = this.creature.update(
      delta,
      elapsed,
      this.playerPos,
      this.camera,
      noise,
      this.hasFlashlight && this.flashlightOn,
      this.world.colliders,
      this.world.getGroundY,
      {
        onSpottedStare: () => {
          this.audio.playScareStinger('mild');
          this.scareFlash = 0.35;
        },
        onBehindSeen: () => {
          this.triggerScare('sharp', false);
        },
        onStartChase: () => {
          this.audio.playScareStinger('sharp');
          this.scareFlash = 0.5;
          this.cameraShake = 0.2;
        },
        onCatchPlayer: () => {
          this.phase = 'caught';
          this.caughtTimer = 0;
          this.keys.clear();
          this.exitPointerLock();
          this.audio.playScareStinger('lethal');
          this.scareFlash = 1.0;
          this.cameraShake = 0.45;
        },
        onPowerFlicker: () => {
          this.powerOutageTimer = 2.4;
          this.audio.playPowerOutage();
        },
      },
    );

    // Random ambient atmospheric scares (power outage or distant creaks)
    this.randomScareTimer -= delta;
    if (this.randomScareTimer <= 0) {
      this.randomScareTimer = 24 + Math.random() * 18;
      if (this.creature.state === 'hidden') {
        if (Math.random() < 0.5) {
          this.powerOutageTimer = 2.0;
          this.audio.playPowerOutage();
        } else {
          this.audio.playHouseCreak();
        }
      }
    }

    return this.creatureDangerLevel;
  }

  private updateCaughtSequence(delta: number, elapsed: number): void {
    this.caughtTimer += delta;
    // Place creature face right in front of camera and shake
    this.camera.getWorldDirection(_forward);
    this.creature.position.set(
      this.camera.position.x + _forward.x * 0.85,
      this.camera.position.y - 1.95,
      this.camera.position.z + _forward.z * 0.85,
    );
    this.creature.group.position.copy(this.creature.position);
    this.creature.group.visible = true;
    this.creature.update(
      delta,
      elapsed,
      this.playerPos,
      this.camera,
      0,
      true,
      this.world.colliders,
      this.world.getGroundY,
      {
        onSpottedStare: () => {},
        onBehindSeen: () => {},
        onStartChase: () => {},
        onCatchPlayer: () => {},
        onPowerFlicker: () => {},
      },
    );

    this.camera.rotation.z = Math.sin(elapsed * 42) * 0.08;
    this.flashlight.intensity = 6.5;
    this.flashlight.position.copy(this.camera.position);
    this.flashlightTarget.position.copy(this.camera.position).add(_forward);

    if (this.caughtTimer > 1.45) {
      this.phase = 'gameover';
      this.camera.rotation.z = 0;
      this.audio.stopAmbient();
      this.emitHudState();
    }
  }

  private startEndingSequence(): void {
    this.phase = 'ending';
    this.endingTimer = 0;
    this.endingStep = 0;
    this.keys.clear();
    this.completedQuestIds.add('q8_escape');
    this.exitPointerLock();
    this.creature.group.visible = false;
    this.world.endingCreatureEyes.visible = true;
    this.audio.playEndingMusic();
    this.emitHudState();
  }

  private updateEndingSequence(delta: number, elapsed: number): void {
    this.endingTimer += delta;
    // Smooth cinematic walk down the moonlit path toward gate (z: 15.2 -> 25.0), then look back slightly toward eyes
    const walkT = THREE.MathUtils.clamp(this.endingTimer / 4.2, 0, 1);
    const camZ = THREE.MathUtils.lerp(15.2, 25.0, walkT);
    const camX = Math.sin(walkT * Math.PI) * 0.35;
    this.camera.position.set(camX, 1.66 + Math.sin(elapsed * 5) * 0.025, camZ);
    // Gradually pan camera back slightly toward the glowing eyes behind the tree at (-5.0, 2.05, 19.0)
    const lookBackT = THREE.MathUtils.clamp((this.endingTimer - 3.0) / 2.2, 0, 1);
    const targetYaw = THREE.MathUtils.lerp(Math.PI, Math.PI * 0.25, lookBackT);
    this.camera.rotation.set(-0.02, targetYaw, 0, 'YXZ');

    if (this.endingTimer > 3.4 && this.endingStep === 0) {
      this.endingStep = 1;
      this.emitHudState();
    }
    if (this.endingTimer > 8.2 && this.endingStep === 1) {
      this.phase = 'victory';
      this.emitHudState();
    }
  }

  private getInteractPrompt() {
    if (!this.currentInteractId || !this.currentInteractType) return null;

    if (this.currentInteractType === 'item') {
      const item = this.world.items.get(this.currentInteractId);
      if (!item) return null;
      return { id: item.id, label: `Взять: ${item.label}` };
    }

    if (this.currentInteractType === 'container') {
      const cont = this.world.containers.get(this.currentInteractId);
      if (!cont) return null;
      if (cont.id === 'cont_safe' && cont.locked) {
        return { id: cont.id, label: 'Ввести код сейфа', sublabel: cont.label, locked: true };
      }
      if (cont.id === 'cont_bookcase') {
        return cont.isOpen ? null : { id: cont.id, label: 'Потянуть красную книгу', sublabel: cont.label };
      }
      return {
        id: cont.id,
        label: cont.isOpen ? `Закрыть: ${cont.label}` : `Открыть: ${cont.label}`,
      };
    }

    if (this.currentInteractType === 'door') {
      const door = this.world.doors.get(this.currentInteractId);
      if (!door) return null;
      if (door.id === 'door_exit' && door.locked) {
        const count = this.getEscapeKeysCount();
        return {
          id: door.id,
          label: count >= 4 ? 'Разблокировать выходную дверь' : `Выход заперт (${count}/4 ключей)`,
          locked: count < 4,
        };
      }
      if (door.barricaded) {
        const hasCrowbar = this.inventoryIds.has('crowbar');
        return {
          id: door.id,
          label: hasCrowbar ? 'Сорвать доски ломом' : 'Заколочено (нужен лом)',
          locked: !hasCrowbar,
        };
      }
      if (door.locked) {
        const hasKey = door.requiredItem ? this.inventoryIds.has(door.requiredItem) : false;
        return {
          id: door.id,
          label: hasKey ? 'Отпереть кабинет ключом' : 'Заперто (нужен латунный ключ)',
          locked: !hasKey,
        };
      }
      return {
        id: door.id,
        label: door.isOpen ? `Закрыть: ${door.label}` : `Открыть: ${door.label}`,
      };
    }

    return null;
  }

  private emitHudState(): void {
    const roomInfo = this.world.getRoomInfo(this.playerPos);
    const quests: QuestItem[] = INITIAL_QUESTS.map((q) => ({
      ...q,
      completed: this.completedQuestIds.has(q.id),
    }));
    const inventory: InventoryItem[] = Array.from(this.inventoryIds)
      .map((id) => ITEM_CATALOG[id])
      .filter((x): x is InventoryItem => Boolean(x));

    this.onHudUpdate({
      phase: this.phase,
      escapeKeysCount: this.getEscapeKeysCount(),
      totalEscapeKeys: 4,
      hasFlashlight: this.hasFlashlight,
      flashlightOn: this.flashlightOn,
      flashlightBattery: this.flashlightBattery,
      stamina: this.stamina,
      isCrouching: this.isCrouching || this.keys.has('ControlLeft') || this.keys.has('ControlRight'),
      currentFloorName: roomInfo.floorName,
      currentRoomName: roomInfo.roomName,
      quests,
      inventory,
      interactPrompt: this.getInteractPrompt(),
      creatureDanger: this.creatureDangerLevel,
      scareFlash: this.scareFlash,
      powerOutage: this.powerOutageTimer > 0,
      elapsedSeconds: this.elapsedSeconds,
      fps: this.currentFps,
      pointerLocked: document.pointerLockElement === this.renderer.domElement,
      activeNote: this.activeNoteState,
      keypadUnlocked: this.safeUnlocked,
      endingStep: this.endingStep,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.audio.stopAmbient();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
