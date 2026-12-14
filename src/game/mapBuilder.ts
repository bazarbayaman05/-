import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floor: number; // 0 = basement, 1 = 1F, 2 = 2F, 3 = attic, -1 = vertical shaft/all
  id?: string;
  active: boolean;
}

export interface DoorObject {
  id: string;
  pivot: THREE.Group;
  collider: ColliderBox;
  isOpen: boolean;
  locked: boolean;
  requiredItem?: string;
  barricaded?: boolean;
  barricadeMeshes?: THREE.Object3D[];
  isDoubleExit?: boolean;
  secondPivot?: THREE.Group;
  targetAngle: number;
  currentAngle: number;
  label: string;
}

export interface ContainerObject {
  id: string;
  type: 'wardrobe' | 'drawer' | 'chest' | 'safe' | 'bookcase';
  movingPart: THREE.Object3D;
  collider?: ColliderBox;
  isOpen: boolean;
  locked?: boolean;
  openOffset?: THREE.Vector3;
  openRotY?: number;
  openRotX?: number;
  currentProgress: number;
  label: string;
  containedItemId?: string;
}

export interface WorldItemObject {
  id: string;
  itemId: string;
  mesh: THREE.Object3D;
  collected: boolean;
  label: string;
  requiresOpenContainerId?: string;
}

export interface FlickerLight {
  light: THREE.PointLight;
  bulbMesh: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

export interface HouseWorld {
  colliders: ColliderBox[];
  doors: Map<string, DoorObject>;
  containers: Map<string, ContainerObject>;
  items: Map<string, WorldItemObject>;
  interactables: THREE.Object3D[];
  flickerLights: FlickerLight[];
  dustPoints: THREE.Points;
  endingCreatureEyes: THREE.Group;
  getRoomInfo: (pos: THREE.Vector3) => { floorName: string; roomName: string };
  getSurfaceType: (pos: THREE.Vector3) => 'wood' | 'stone';
  getGroundY: (x: number, z: number, currentY: number, basementOpen: boolean) => number;
}

export function buildHouseWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  particleCount: number,
): HouseWorld {
  const colliders: ColliderBox[] = [];
  const doors = new Map<string, DoorObject>();
  const containers = new Map<string, ContainerObject>();
  const items = new Map<string, WorldItemObject>();
  const interactables: THREE.Object3D[] = [];
  const flickerLights: FlickerLight[] = [];

  // Shared PBR Materials
  const wallpaperMat = new THREE.MeshStandardMaterial({
    map: textures.wallpaper,
    bumpMap: textures.wallpaperBump,
    bumpScale: 0.025,
    roughness: 0.84,
    metalness: 0.04,
  });
  const woodFloorMat = new THREE.MeshStandardMaterial({
    map: textures.woodFloor,
    bumpMap: textures.woodFloorBump,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.0,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    roughness: 0.64,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x35251a,
    roughness: 0.68,
    metalness: 0.1,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x3a332d,
    roughness: 0.9,
    metalness: 0.02,
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    roughness: 0.88,
    metalness: 0.05,
  });
  const stoneFloorMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFloor,
    roughness: 0.82,
    metalness: 0.08,
  });
  const rugMat = new THREE.MeshStandardMaterial({
    map: textures.rugTexture,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rustMetalMat = new THREE.MeshStandardMaterial({
    map: textures.rustMetal,
    roughness: 0.56,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b159,
    roughness: 0.28,
    metalness: 0.88,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd6dce6,
    roughness: 0.24,
    metalness: 0.92,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xe2d8c5,
    roughness: 0.6,
    metalness: 0.05,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xe6d9b8,
    roughness: 0.88,
    metalness: 0.0,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    color: 0x5c2e32,
    roughness: 0.9,
    metalness: 0.02,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: 0xb9c0c8,
    roughness: 0.35,
    metalness: 0.08,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    floor: number,
    addCollider = true,
    castShadow = false,
    receiveShadow = true,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    scene.add(mesh);
    if (addCollider) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        floor,
        active: true,
      });
    }
    return mesh;
  };

  const addWallSpanX = (x1: number, x2: number, z: number, baseY: number, h: number, mat: THREE.Material, floor: number, thick = 0.26) => {
    const len = Math.abs(x2 - x1);
    const cx = (x1 + x2) / 2;
    return addBox(len, h, thick, cx, baseY + h / 2, z, mat, floor, true, true, true);
  };

  const addWallSpanZ = (z1: number, z2: number, x: number, baseY: number, h: number, mat: THREE.Material, floor: number, thick = 0.26) => {
    const len = Math.abs(z2 - z1);
    const cz = (z1 + z2) / 2;
    return addBox(thick, h, len, x, baseY + h / 2, cz, mat, floor, true, true, true);
  };

  const addWallWithDoorX = (
    x1: number,
    x2: number,
    z: number,
    doorCenterX: number,
    doorWidth: number,
    baseY: number,
    h: number,
    mat: THREE.Material,
    floor: number,
  ) => {
    const halfD = doorWidth / 2;
    if (doorCenterX - halfD > x1 + 0.05) {
      addWallSpanX(x1, doorCenterX - halfD, z, baseY, h, mat, floor);
    }
    if (x2 > doorCenterX + halfD + 0.05) {
      addWallSpanX(doorCenterX + halfD, x2, z, baseY, h, mat, floor);
    }
    const doorH = 2.28;
    addBox(doorWidth + 0.1, h - doorH, 0.26, doorCenterX, baseY + doorH + (h - doorH) / 2, z, mat, floor, false, true, true);
    addBox(0.08, doorH, 0.3, doorCenterX - halfD, baseY + doorH / 2, z, trimMat, floor, false);
    addBox(0.08, doorH, 0.3, doorCenterX + halfD, baseY + doorH / 2, z, trimMat, floor, false);
  };

  const addWallWithDoorZ = (
    z1: number,
    z2: number,
    x: number,
    doorCenterZ: number,
    doorWidth: number,
    baseY: number,
    h: number,
    mat: THREE.Material,
    floor: number,
  ) => {
    const halfD = doorWidth / 2;
    if (doorCenterZ - halfD > z1 + 0.05) {
      addWallSpanZ(z1, doorCenterZ - halfD, x, baseY, h, mat, floor);
    }
    if (z2 > doorCenterZ + halfD + 0.05) {
      addWallSpanZ(doorCenterZ + halfD, z2, x, baseY, h, mat, floor);
    }
    const doorH = 2.28;
    addBox(0.26, h - doorH, doorWidth + 0.1, x, baseY + doorH + (h - doorH) / 2, doorCenterZ, mat, floor, false, true, true);
    addBox(0.3, doorH, 0.08, x, baseY + doorH / 2, doorCenterZ - halfD, trimMat, floor, false);
    addBox(0.3, doorH, 0.08, x, baseY + doorH / 2, doorCenterZ + halfD, trimMat, floor, false);
  };

  const registerInteractable = (obj: THREE.Object3D, interactId: string, interactType: string) => {
    obj.userData.interactId = interactId;
    obj.userData.interactType = interactType;
    obj.traverse((child) => {
      child.userData.interactId = interactId;
      child.userData.interactType = interactType;
    });
    interactables.push(obj);
  };

  const addHingedDoor = (opts: {
    id: string;
    x: number;
    y: number;
    z: number;
    axis: 'x' | 'z';
    width: number;
    floor: number;
    locked?: boolean;
    requiredItem?: string;
    barricaded?: boolean;
    label: string;
  }) => {
    const { id, x, y, z, axis, width, floor, locked = false, requiredItem, barricaded = false, label } = opts;
    const pivot = new THREE.Group();
    const doorH = 2.25;

    if (axis === 'z') {
      pivot.position.set(x, y, z - width / 2);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorH, width - 0.04), darkWoodMat);
      panel.position.set(0, doorH / 2, width / 2);
      panel.castShadow = true;
      panel.receiveShadow = true;
      pivot.add(panel);

      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
      handle.position.set(-0.07, 1.05, width - 0.18);
      pivot.add(handle);
      const handle2 = handle.clone();
      handle2.position.x = 0.07;
      pivot.add(handle2);
    } else {
      pivot.position.set(x - width / 2, y, z);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, doorH, 0.08), darkWoodMat);
      panel.position.set(width / 2, doorH / 2, 0);
      panel.castShadow = true;
      panel.receiveShadow = true;
      pivot.add(panel);

      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
      handle.position.set(width - 0.18, 1.05, -0.07);
      pivot.add(handle);
      const handle2 = handle.clone();
      handle2.position.z = 0.07;
      pivot.add(handle2);
    }

    const barricadeMeshes: THREE.Object3D[] = [];
    if (barricaded) {
      [-0.28, 0.32].forEach((offset, i) => {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, width + 0.35), trimMat);
        plank.position.set(x - 0.14, y + 1.15 + offset, z);
        plank.rotation.x = i === 0 ? 0.16 : -0.18;
        scene.add(plank);
        barricadeMeshes.push(plank);
      });
    }

    scene.add(pivot);
    const collider: ColliderBox =
      axis === 'z'
        ? { minX: x - 0.18, maxX: x + 0.18, minZ: z - width / 2, maxZ: z + width / 2, floor, id, active: true }
        : { minX: x - width / 2, maxX: x + width / 2, minZ: z - 0.18, maxZ: z + 0.18, floor, id, active: true };
    colliders.push(collider);

    registerInteractable(pivot, id, 'door');
    doors.set(id, {
      id,
      pivot,
      collider,
      isOpen: false,
      locked,
      requiredItem,
      barricaded,
      barricadeMeshes,
      targetAngle: 0,
      currentAngle: 0,
      label,
    });
  };

  // Bright, warm/cold readable mansion ceiling lamps
  const addCeilingLamp = (x: number, y: number, z: number, color = 0xffcfa0, intensity = 3.2, phase = 0, range = 14) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.35, 6), rustMetalMat);
    cord.position.set(x, y - 0.17, z);
    scene.add(cord);

    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 10, 1, true), rustMetalMat);
    shade.position.set(x, y - 0.35, z);
    scene.add(shade);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: color,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), bulbMat);
    bulb.position.set(x, y - 0.4, z);
    scene.add(bulb);

    const light = new THREE.PointLight(color, intensity, range, 1.3);
    light.position.set(x, y - 0.48, z);
    scene.add(light);

    flickerLights.push({ light, bulbMesh: bulb, baseIntensity: intensity, phase });
  };

  const addBoardedWindow = (x: number, y: number, z: number, axis: 'x' | 'z') => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (axis === 'z') g.rotation.y = Math.PI / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 0.08), trimMat);
    g.add(frame);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.4, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x203048, emissive: 0x16243a, emissiveIntensity: 0.5, roughness: 0.2 }),
    );
    glass.position.z = 0.03;
    g.add(glass);
    [-0.4, 0.02, 0.44].forEach((py, idx) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.05), darkWoodMat);
      plank.position.set(0, py, 0.07);
      plank.rotation.z = (idx - 1) * 0.08;
      g.add(plank);
    });
    scene.add(g);
  };

  const addPainting = (x: number, y: number, z: number, rotY: number) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.3, 0.06), trimMat);
    frame.position.set(x, y, z);
    frame.rotation.y = rotY;
    const canvas = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.08, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x45352d, roughness: 0.75 }),
    );
    frame.add(canvas);
    scene.add(frame);
  };

  const makeKeyMesh = (mat: THREE.Material) => {
    const g = new THREE.Group();
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), mat);
    bow.rotation.x = Math.PI / 2;
    bow.position.z = -0.065;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.15, 6), mat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.03;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.013, 0.038), mat);
    tooth.position.set(0.02, 0, 0.085);
    g.add(bow, shaft, tooth);
    return g;
  };

  // =========================================================================
  // 1. FIRST FLOOR (30m x 26m: x = -15..15, z = -12..14)
  // =========================================================================
  const F1 = 0;
  const H = 3.2;

  // 1F Floor slabs (top strictly at y = 0.00, thickness 0.14 => -0.14..0.00; zero overlap with basement ceiling -0.32..-0.20)
  addBox(17.2, 0.14, 23.2, -6.4, -0.07, -0.4, woodFloorMat, 1, false); // West + Central corridor
  addBox(12.8, 0.14, 9.2, 8.6, -0.07, 6.6, woodFloorMat, 1, false); // SE Guest Bedroom
  addBox(12.8, 0.14, 10.0, 8.6, -0.07, -7.0, woodFloorMat, 1, false); // NE Locked Study & Library
  addBox(4.0, 0.14, 4.0, 13.0, -0.07, 0, woodFloorMat, 1, false); // East edge past basement stairs
  addBox(8.0, 0.14, 3.0, 0, -0.07, 12.7, woodFloorMat, 1, false); // Grand Foyer extension
  addBox(4.4, 0.14, 5.0, 0, -0.07, -14.5, woodFloorMat, 1, false); // Under 1F->2F stairwell alcove
  addBox(1.8, 0.016, 24.0, 0, 0.012, 2.0, rugMat, 1, false); // Long crimson runner rug

  // Exterior 1F Perimeter Walls
  addWallSpanZ(-12, 11.2, -15, F1, H, wallpaperMat, 1); // West exterior
  addWallSpanX(-15, -4, 11.2, F1, H, wallpaperMat, 1); // South living room
  addWallSpanX(-15, -2.2, -12, F1, H, wallpaperMat, 1); // North dining/pantry
  addWallSpanZ(-12, 11.2, 15, F1, H, wallpaperMat, 1); // East exterior
  addWallSpanX(4, 15, 11.2, F1, H, wallpaperMat, 1); // South guest bedroom
  addWallSpanX(2.2, 15, -12, F1, H, wallpaperMat, 1); // North study/library
  addWallSpanZ(11.2, 14.2, -4, F1, H, wallpaperMat, 1); // Foyer west
  addWallSpanZ(11.2, 14.2, 4, F1, H, wallpaperMat, 1); // Foyer east

  // Grand Main Exit Wall (z = 14.2)
  addWallWithDoorX(-4, 4, 14.2, 0, 2.2, F1, H, wallpaperMat, 1);

  // 1F Interior Walls
  // Living Room <-> Dining Hall (z = 1, door at x = -8.5)
  addWallWithDoorX(-15, -2.2, 1, -8.5, 1.7, F1, H, wallpaperMat, 1);
  // Pantry divider in NW corner (x = -10.5, z: -12..-6, door at z = -8.5)
  addWallWithDoorZ(-12, -6, -10.5, -8.5, 1.5, F1, H, wallpaperMat, 1);
  addWallSpanX(-15, -10.5, -6, F1, H, wallpaperMat, 1);

  // Corridor West Wall (x = -2.2): Dining door (z=-5.5) and Living door (z=6.0)
  addWallWithDoorZ(-12, 1, -2.2, -5.5, 1.7, F1, H, wallpaperMat, 1);
  addWallWithDoorZ(1, 11.2, -2.2, 6.0, 1.7, F1, H, wallpaperMat, 1);

  // Corridor East Wall (x = 2.2): Study door (-7.0), Basement door (0), Guest Bedroom door (6.5)
  addWallWithDoorZ(-12, -2, 2.2, -7.0, 1.7, F1, H, wallpaperMat, 1);
  addWallWithDoorZ(-2, 2, 2.2, 0, 1.7, F1, H, wallpaperMat, 1);
  addWallWithDoorZ(2, 11.2, 2.2, 6.5, 1.7, F1, H, wallpaperMat, 1);

  // Basement Stairwell dividers (z = 2 and z = -2)
  addWallSpanX(2.2, 15, 2, F1, H, wallpaperMat, 1);
  addWallSpanX(2.2, 15, -2, F1, H, wallpaperMat, 1);

  // 1F -> 2F U-Turn Grand Staircase Alcove (x: -2.2..2.2, z: -10.0..-17.0)
  addWallSpanZ(-17.0, -12.0, -2.2, F1, H + 3.4, wallpaperMat, -1);
  addWallSpanZ(-17.0, -12.0, 2.2, F1, H + 3.4, wallpaperMat, -1);
  addWallSpanZ(-12.0, -10.0, -2.2, F1 + H, 3.4, wallpaperMat, 2);
  addWallSpanZ(-12.0, -10.0, 2.2, F1 + H, 3.4, wallpaperMat, 2);
  addWallSpanX(-2.2, 2.2, -17.0, F1, H + 3.4, wallpaperMat, -1);

  // Central divider balustrade between left (up north) and right (up south) flights
  addBox(0.2, 4.4, 4.4, 0, 2.2, -12.2, trimMat, -1);
  // Under-stair enclosure on 1F so player enters left flight cleanly without walking under right flight
  addWallSpanX(0, 2.2, -10.2, F1, 2.2, wallpaperMat, 1);

  // Left flight (x: -2.07..-0.10): climbs North (-Z) from z=-10.0 (y=0) to z=-14.4 (y=1.75)
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const stepZ = -10.22 - t * 3.96;
    const stepY = 0.08 + t * 1.56;
    addBox(1.96, 0.2, 0.44, -1.08, stepY, stepZ, darkWoodMat, -1, false, true, true);
  }
  // Mid-landing (z: -16.85..-14.4, top at y = 1.75)
  addBox(4.14, 0.24, 2.45, 0, 1.63, -15.625, darkWoodMat, -1, false, true, true);
  // Right flight (x: 0.10..2.07): climbs South (+Z) from z=-14.4 (y=1.75) to z=-10.0 (y=3.40)
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const stepZ = -14.18 + t * 3.96;
    const stepY = 1.75 + t * 1.54;
    addBox(1.96, 0.2, 0.44, 1.08, stepY, stepZ, darkWoodMat, -1, false, true, true);
  }

  // Foyer Grand Pillars
  addBox(0.45, 3.2, 0.45, -2.2, 1.6, 11.2, trimMat, 1);
  addBox(0.45, 3.2, 0.45, 2.2, 1.6, 11.2, trimMat, 1);

  // Windows & Paintings on 1F
  addBoardedWindow(-14.85, 1.75, 6.0, 'z');
  addBoardedWindow(-14.85, 1.75, -3.5, 'z');
  addBoardedWindow(14.85, 1.75, 6.5, 'z');
  addBoardedWindow(14.85, 1.75, -7.0, 'z');
  addPainting(-2.05, 1.85, 0.5, Math.PI / 2);
  addPainting(2.05, 1.85, 3.2, -Math.PI / 2);
  addPainting(2.05, 1.85, -3.8, -Math.PI / 2);
  addPainting(-2.05, 1.85, 9.0, Math.PI / 2);

  // Bright 1F Ceiling Lamps
  addCeilingLamp(0, 3.2, 11.5, 0xffd7a8, 3.6, 0.2, 16);
  addCeilingLamp(0, 3.2, 3.0, 0xffcc96, 3.0, 1.3, 15);
  addCeilingLamp(0, 3.2, -6.5, 0xffcc96, 3.0, 2.5, 15);
  addCeilingLamp(-8.5, 3.2, 6.0, 0xffc88c, 3.4, 3.1, 15);
  addCeilingLamp(-8.0, 3.2, -5.5, 0xd8e6f5, 3.3, 4.2, 15);
  addCeilingLamp(-12.5, 3.2, -9.0, 0xffcfa0, 2.5, 5.0, 12);
  addCeilingLamp(8.5, 3.2, 6.5, 0xffcf9a, 3.3, 5.7, 15);
  addCeilingLamp(8.5, 3.2, -7.0, 0xffc586, 3.3, 6.6, 15);

  // 1F Doors
  addHingedDoor({ id: 'door_living', x: -2.2, y: 0, z: 6.0, axis: 'z', width: 1.66, floor: 1, label: 'Дверь в гостиную' });
  addHingedDoor({ id: 'door_dining', x: -2.2, y: 0, z: -5.5, axis: 'z', width: 1.66, floor: 1, label: 'Дверь в столовую и кухню' });
  addHingedDoor({ id: 'door_living_dining', x: -8.5, y: 0, z: 1.0, axis: 'x', width: 1.66, floor: 1, label: 'Дверь в столовую' });
  addHingedDoor({ id: 'door_pantry', x: -10.5, y: 0, z: -8.5, axis: 'z', width: 1.46, floor: 1, label: 'Дверь в кладовую' });
  addHingedDoor({ id: 'door_bedroom1', x: 2.2, y: 0, z: 6.5, axis: 'z', width: 1.66, floor: 1, label: 'Дверь в гостевую спальню' });
  addHingedDoor({
    id: 'door_study',
    x: 2.2,
    y: 0,
    z: -7.0,
    axis: 'z',
    width: 1.66,
    floor: 1,
    locked: true,
    requiredItem: 'room_key',
    label: 'Запертая библиотека-кабинет',
  });
  addHingedDoor({
    id: 'door_basement',
    x: 2.2,
    y: 0,
    z: 0,
    axis: 'z',
    width: 1.66,
    floor: 1,
    locked: true,
    barricaded: true,
    requiredItem: 'crowbar',
    label: 'Заколоченная дверь в подвал',
  });

  // Main Exit Double Door (z = 14.2)
  {
    const exitPivotL = new THREE.Group();
    exitPivotL.position.set(-1.08, 0, 14.2);
    const panelL = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.28, 0.12), darkWoodMat);
    panelL.position.set(0.52, 1.14, 0);
    panelL.castShadow = true;
    exitPivotL.add(panelL);

    const exitPivotR = new THREE.Group();
    exitPivotR.position.set(1.08, 0, 14.2);
    const panelR = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.28, 0.12), darkWoodMat);
    panelR.position.set(-0.52, 1.14, 0);
    panelR.castShadow = true;
    exitPivotR.add(panelR);

    const lockGroup: THREE.Object3D[] = [];
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.18), rustMetalMat);
    bar.position.set(0, 1.15, 14.12);
    scene.add(bar);
    lockGroup.push(bar);
    [-0.6, -0.2, 0.2, 0.6].forEach((px) => {
      const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.09), brassMat);
      padlock.position.set(px, 1.05, 14.06);
      scene.add(padlock);
      lockGroup.push(padlock);
    });

    scene.add(exitPivotL, exitPivotR);
    const exitCol: ColliderBox = { minX: -1.2, maxX: 1.2, minZ: 14.0, maxZ: 14.4, floor: 1, id: 'door_exit', active: true };
    colliders.push(exitCol);

    registerInteractable(exitPivotL, 'door_exit', 'door');
    registerInteractable(exitPivotR, 'door_exit', 'door');
    doors.set('door_exit', {
      id: 'door_exit',
      pivot: exitPivotL,
      secondPivot: exitPivotR,
      isDoubleExit: true,
      collider: exitCol,
      isOpen: false,
      locked: true,
      barricadeMeshes: lockGroup,
      targetAngle: 0,
      currentAngle: 0,
      label: 'Главная выходная дверь (4 замка)',
    });
  }

  // 1F Furniture & Items
  // Living Room: Coffee table + Flashlight (Quest 1) + Fireplace + Sofas + Grandfather Clock
  addBox(1.6, 0.5, 1.0, -7.2, 0.25, 5.8, darkWoodMat, 1);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.18, 8), paperMat);
  candle.position.set(-7.6, 0.59, 5.65);
  scene.add(candle);
  const candleLight = new THREE.PointLight(0xffa44c, 1.8, 6.5, 1.6);
  candleLight.position.set(-7.6, 0.78, 5.65);
  scene.add(candleLight);

  const flashlightGroup = new THREE.Group();
  flashlightGroup.position.set(-6.95, 0.53, 5.85);
  const flBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.24, 10), rustMetalMat);
  flBody.rotation.z = Math.PI / 2;
  const flHead = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.065, 10), brassMat);
  flHead.rotation.z = Math.PI / 2;
  flHead.position.x = 0.13;
  const flLens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.01, 10), new THREE.MeshBasicMaterial({ color: 0xfff4cc }));
  flLens.rotation.z = Math.PI / 2;
  flLens.position.x = 0.16;
  flashlightGroup.add(flBody, flHead, flLens);
  scene.add(flashlightGroup);
  registerInteractable(flashlightGroup, 'item_flashlight', 'item');
  items.set('item_flashlight', { id: 'item_flashlight', itemId: 'flashlight', mesh: flashlightGroup, collected: false, label: 'Старый фонарик' });

  addBox(3.0, 0.58, 1.05, -8.5, 0.29, 8.6, fabricMat, 1);
  addBox(3.0, 0.58, 0.24, -8.5, 0.78, 9.0, fabricMat, 1, false);
  addBox(1.0, 0.58, 1.0, -11.5, 0.29, 5.8, fabricMat, 1); // Armchair
  addBox(0.9, 2.0, 2.2, -14.4, 1.0, 6.0, stoneWallMat, 1); // Fireplace
  addBox(0.65, 2.25, 0.65, -14.4, 1.125, 2.2, darkWoodMat, 1); // Grandfather clock

  // Dining Hall & Kitchen + Note 1 (Quest 2)
  addBox(3.6, 0.78, 1.3, -6.5, 0.39, -4.5, darkWoodMat, 1); // Long banquet table
  [-7.6, -6.5, -5.4].forEach((cx) => {
    addBox(0.45, 0.45, 0.45, cx, 0.225, -3.4, darkWoodMat, 1, false);
    addBox(0.45, 0.45, 0.45, cx, 0.225, -5.6, darkWoodMat, 1, false);
  });
  const note1Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.015, 0.34), paperMat);
  note1Mesh.position.set(-5.8, 0.79, -4.4);
  note1Mesh.rotation.y = 0.25;
  scene.add(note1Mesh);
  registerInteractable(note1Mesh, 'item_note_1', 'item');
  items.set('item_note_1', { id: 'item_note_1', itemId: 'note_1', mesh: note1Mesh, collected: false, label: 'Записка на обеденном столе' });

  addBox(1.2, 0.92, 1.3, -9.2, 0.46, -11.0, rustMetalMat, 1); // Stove
  addBox(3.6, 0.92, 0.9, -5.5, 0.46, -11.2, darkWoodMat, 1); // Counters
  addBox(0.7, 2.0, 1.8, -14.4, 1.0, -9.5, darkWoodMat, 1); // Pantry shelves

  // Guest Bedroom (1F) + Wardrobe + Room Key (Quest 3)
  addBox(1.8, 0.58, 2.4, 11.8, 0.29, 8.8, fabricMat, 1);
  addBox(1.8, 1.2, 0.14, 11.8, 0.6, 10.0, darkWoodMat, 1, false);
  addBox(1.2, 0.78, 0.7, 7.2, 0.39, 10.3, darkWoodMat, 1); // Vanity table

  addBox(0.8, 2.15, 1.5, 14.3, 1.075, 4.5, darkWoodMat, 1);
  const wardrobeDoorPivot = new THREE.Group();
  wardrobeDoorPivot.position.set(13.85, 0, 3.78);
  const wardrobeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 1.42), darkWoodMat);
  wardrobeDoor.position.set(0, 1.075, 0.71);
  const wardrobeKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
  wardrobeKnob.position.set(-0.05, 1.05, 1.25);
  wardrobeDoorPivot.add(wardrobeDoor, wardrobeKnob);
  scene.add(wardrobeDoorPivot);
  registerInteractable(wardrobeDoorPivot, 'cont_wardrobe', 'container');
  containers.set('cont_wardrobe', {
    id: 'cont_wardrobe',
    type: 'wardrobe',
    movingPart: wardrobeDoorPivot,
    isOpen: false,
    openRotY: -Math.PI * 0.62,
    currentProgress: 0,
    label: 'Старый шкаф',
    containedItemId: 'item_room_key',
  });

  const roomKeyMesh = makeKeyMesh(brassMat);
  roomKeyMesh.position.set(14.1, 0.96, 4.5);
  roomKeyMesh.scale.setScalar(1.35);
  scene.add(roomKeyMesh);
  registerInteractable(roomKeyMesh, 'item_room_key', 'item');
  items.set('item_room_key', {
    id: 'item_room_key',
    itemId: 'room_key',
    mesh: roomKeyMesh,
    collected: false,
    label: 'Латунный ключ от кабинета',
    requiresOpenContainerId: 'cont_wardrobe',
  });

  // Locked Library / Study (1F): Bookshelves, Heavy Desk, Note 2, Crowbar
  addBox(2.0, 0.8, 1.05, 9.2, 0.4, -7.2, darkWoodMat, 1);
  addBox(0.6, 2.3, 3.2, 14.5, 1.15, -7.0, darkWoodMat, 1);
  addBox(2.8, 2.3, 0.6, 8.5, 1.15, -11.5, darkWoodMat, 1);
  const note2Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.015, 0.34), paperMat);
  note2Mesh.position.set(9.1, 0.81, -7.1);
  note2Mesh.rotation.y = -0.2;
  scene.add(note2Mesh);
  registerInteractable(note2Mesh, 'item_note_2', 'item');
  items.set('item_note_2', { id: 'item_note_2', itemId: 'note_2', mesh: note2Mesh, collected: false, label: 'Записка с кодом' });

  addBox(0.95, 0.58, 0.75, 5.2, 0.29, -10.8, darkWoodMat, 1);
  const crowbarGroup = new THREE.Group();
  crowbarGroup.position.set(5.2, 0.6, -10.8);
  const cbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), rustMetalMat);
  cbShaft.rotation.z = Math.PI / 2;
  const cbHook = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.08), rustMetalMat);
  cbHook.position.set(0.34, 0, 0.04);
  cbHook.rotation.y = 0.5;
  crowbarGroup.add(cbShaft, cbHook);
  scene.add(crowbarGroup);
  registerInteractable(crowbarGroup, 'item_crowbar', 'item');
  items.set('item_crowbar', { id: 'item_crowbar', itemId: 'crowbar', mesh: crowbarGroup, collected: false, label: 'Ржавый лом' });

  // =========================================================================
  // 2. EXPANDED BASEMENT (26m x 20m: x = -11..15, z = -12..8, y = -3.4)
  // =========================================================================
  const B0 = -3.4;
  addBox(26, 0.2, 20, 2, B0 - 0.1, -2, stoneFloorMat, 0, false);
  addWallSpanZ(-12, 8, -11, B0, H, stoneWallMat, 0);
  addWallSpanZ(-12, 8, 15, B0, H, stoneWallMat, 0);
  addWallSpanX(-11, 15, -12, B0, H, stoneWallMat, 0);
  addWallSpanX(-11, 15, 8, B0, H, stoneWallMat, 0);

  // Basement ceiling (range -0.32..-0.20, separated below 1F wood floor) leaving stairwell opening x: 2.3..11.2, z: -2..2
  addBox(13.3, 0.12, 20, -4.35, -0.26, -2, stoneWallMat, 0, false);
  addBox(12.7, 0.12, 8.0, 8.65, -0.26, -8.0, stoneWallMat, 0, false);
  addBox(12.7, 0.12, 6.0, 8.65, -0.26, 5.0, stoneWallMat, 0, false);

  // Basement Stairs (x = 2.5 .. 10.8, y = 0 .. -3.4)
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const sx = 2.6 + t * 8.1;
    const sy = -t * 3.35;
    addBox(0.58, 0.24, 3.6, sx, sy - 0.1, 0, stoneFloorMat, -1, false, true, true);
  }

  // Interior partition in basement (looping hallways so player isn't cornered)
  addWallWithDoorX(-11, 4, -2, -3.5, 2.0, B0, H, stoneWallMat, 0);
  addWallWithDoorZ(-12, -2, 2, -6.5, 2.0, B0, H, stoneWallMat, 0);

  // Boiler, Pillars, Wine Barrels
  addBox(0.8, 3.2, 0.8, -5.0, B0 + 1.6, 3.0, stoneWallMat, 0);
  addBox(0.8, 3.2, 0.8, 5.5, B0 + 1.6, 4.0, stoneWallMat, 0);
  addBox(2.0, 2.4, 1.8, -9.5, B0 + 1.2, -8.5, rustMetalMat, 0); // Furnace
  const boilerLight = new THREE.PointLight(0xff5224, 2.4, 10.5, 1.5);
  boilerLight.position.set(-8.0, B0 + 1.4, -8.5);
  scene.add(boilerLight);

  // Wine barrels in SE cellar
  for (let b = 0; b < 4; b++) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10), darkWoodMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(13.5, B0 + 0.45, 2.5 + b * 1.2);
    scene.add(barrel);
  }

  // Stone Altar Table in Boiler Room + Key 1 + Note 3
  addBox(1.6, 0.82, 1.0, -5.8, B0 + 0.41, -8.0, stoneWallMat, 0);
  const keyBasementMesh = makeKeyMesh(rustMetalMat);
  keyBasementMesh.position.set(-6.05, B0 + 0.86, -8.0);
  keyBasementMesh.scale.setScalar(1.45);
  scene.add(keyBasementMesh);
  registerInteractable(keyBasementMesh, 'item_key_basement', 'item');
  items.set('item_key_basement', {
    id: 'item_key_basement',
    itemId: 'key_basement',
    mesh: keyBasementMesh,
    collected: false,
    label: 'Железный ключ выхода (1/4)',
  });

  const note3Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.015, 0.34), paperMat);
  note3Mesh.position.set(-5.45, B0 + 0.83, -7.95);
  note3Mesh.rotation.y = 0.35;
  scene.add(note3Mesh);
  registerInteractable(note3Mesh, 'item_note_3', 'item');
  items.set('item_note_3', { id: 'item_note_3', itemId: 'note_3', mesh: note3Mesh, collected: false, label: 'Предупреждение из подвала' });

  addCeilingLamp(-4.5, B0 + 3.2, -6.5, 0xffaa77, 2.8, 1.1, 14);
  addCeilingLamp(6.5, B0 + 3.2, -5.5, 0xb6cbe0, 2.6, 2.4, 14);
  addCeilingLamp(5.5, B0 + 3.2, 3.8, 0xb6cbe0, 2.8, 3.8, 14);
  addCeilingLamp(-5.5, B0 + 3.2, 3.8, 0xffcfa0, 2.6, 4.9, 14);

  // =========================================================================
  // 3. SECOND FLOOR (30m x 22m + Secret Room: y = 3.4)
  // =========================================================================
  const F2 = 3.4;
  // 2F Floor slabs (top strictly at y = 3.40, range 3.26..3.40; leaving U-turn stairwell hole at x: -2.2..2.2, z: -17.0..-10.0)
  addBox(12.8, 0.14, 20.5, -8.6, F2 - 0.07, 0.25, woodFloorMat, 2, false); // West wing
  addBox(12.8, 0.14, 20.5, 8.6, F2 - 0.07, 0.25, woodFloorMat, 2, false); // East wing
  addBox(4.4, 0.14, 13.6, 0, F2 - 0.07, -3.2, woodFloorMat, 2, false); // Upper gallery corridor (z: -10.0..3.6)
  addBox(5.5, 0.14, 8.0, -17.75, F2 - 0.07, -4.0, woodFloorMat, 2, false); // Secret room floor
  addBox(1.8, 0.016, 13.0, 0, F2 + 0.012, -3.2, rugMat, 2, false);

  // 2F Perimeter Walls
  addWallWithDoorZ(-10, 3.0, -15, -4.0, 1.7, F2, H, wallpaperMat, 2); // Master West wall with Secret Passage
  addWallSpanZ(3.0, 10.5, -15, F2, H, wallpaperMat, 2); // Bathroom West wall
  addWallSpanX(-15, -2.2, -10, F2, H, wallpaperMat, 2); // Master North wall
  addWallSpanX(-15, -2.2, 10.5, F2, H, wallpaperMat, 2); // Bathroom South wall

  addWallSpanZ(-10, 10.5, 15, F2, H, wallpaperMat, 2); // East outer wall
  addWallSpanX(2.2, 15, -10, F2, H, wallpaperMat, 2); // Nursery North wall
  addWallSpanX(2.2, 15, 10.5, F2, H, wallpaperMat, 2); // Portrait Room South wall

  // Room dividers on 2F (with doors into Bathroom & Portrait Room)
  addWallWithDoorX(-15, -2.2, 3.0, -8.5, 1.7, F2, H, wallpaperMat, 2); // Master <-> Bathroom
  addWallWithDoorX(2.2, 15, 2.0, 8.5, 1.7, F2, H, wallpaperMat, 2); // Nursery <-> Portrait Room

  // Upper Corridor Walls (x = -2.2 and x = 2.2, z: -10..3.5)
  addWallWithDoorZ(-10, 3.5, -2.2, -4.5, 1.7, F2, H, wallpaperMat, 2);
  addWallWithDoorZ(-10, 3.5, 2.2, -4.5, 1.7, F2, H, wallpaperMat, 2);

  // Attic stairwell enclosure south of z = 3.5 (x = -2.2 and x = 2.2, z: 3.5..10.5)
  addWallSpanZ(3.5, 10.5, -2.2, F2, H + 3.4, wallpaperMat, 2);
  addWallSpanZ(3.5, 10.5, 2.2, F2, H + 3.4, wallpaperMat, 2);
  addWallSpanX(-2.2, 2.2, 10.5, F2, H + 3.4, wallpaperMat, 2);

  // Guardrail on 2F blocking the left (down) stairwell opening at z = -10.0, x: -2.2..0
  addBox(2.2, 0.96, 0.16, -1.1, F2 + 0.48, -10.0, darkWoodMat, 2);

  // Secret Room Walls (x: -20.5..-15, z: -8..0)
  addWallSpanZ(-8, 0, -20.5, F2, H, stoneWallMat, 2);
  addWallSpanX(-20.5, -15, -8, F2, H, stoneWallMat, 2);
  addWallSpanX(-20.5, -15, 0, F2, H, stoneWallMat, 2);

  // 2F -> Attic Stairs (z: 3.6..9.0, y: 3.4..6.8)
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const sz = 3.6 + t * 5.2;
    const sy = F2 + t * 3.3;
    addBox(4.0, 0.22, 0.44, 0, sy + 0.08, sz, darkWoodMat, -1, false, true, true);
  }

  addBoardedWindow(-14.85, F2 + 1.75, 0.5, 'z');
  addBoardedWindow(14.85, F2 + 1.75, -1.5, 'z');
  addBoardedWindow(14.85, F2 + 1.75, 6.5, 'z');

  addCeilingLamp(0, F2 + 3.2, -14.8, 0xffd19e, 3.2, 0.5, 15);
  addCeilingLamp(0, F2 + 3.2, -8.5, 0xffd19e, 3.0, 1.1, 15);
  addCeilingLamp(0, F2 + 3.2, -2.5, 0xffd19e, 3.0, 1.8, 15);
  addCeilingLamp(0, F2 + 3.2, 4.5, 0xc8daf0, 2.8, 2.7, 14);
  addCeilingLamp(-8.5, F2 + 3.2, -3.5, 0xffc68c, 3.2, 3.9, 15);
  addCeilingLamp(-8.5, F2 + 3.2, 6.8, 0xcce0f5, 2.8, 4.6, 14);
  addCeilingLamp(8.5, F2 + 3.2, -4.0, 0xffc68c, 3.2, 5.4, 15);
  addCeilingLamp(8.5, F2 + 3.2, 6.0, 0xffd19e, 3.0, 6.2, 15);
  addCeilingLamp(-17.8, F2 + 3.2, -4.0, 0xe86b6b, 2.8, 7.0, 14);

  addHingedDoor({ id: 'door_master', x: -2.2, y: F2, z: -4.5, axis: 'z', width: 1.66, floor: 2, label: 'Дверь в хозяйскую спальню' });
  addHingedDoor({ id: 'door_bath', x: -8.5, y: F2, z: 3.0, axis: 'x', width: 1.66, floor: 2, label: 'Дверь в ванную комнату' });
  addHingedDoor({ id: 'door_nursery', x: 2.2, y: F2, z: -4.5, axis: 'z', width: 1.66, floor: 2, label: 'Дверь в детскую спальню' });
  addHingedDoor({ id: 'door_portrait', x: 8.5, y: F2, z: 2.0, axis: 'x', width: 1.66, floor: 2, label: 'Дверь в комнату портретов' });

  // Master Bedroom + Sliding Bookcase
  addBox(2.2, 0.62, 2.5, -10.5, F2 + 0.31, 0.8, fabricMat, 2);
  addBox(2.2, 1.3, 0.16, -10.5, F2 + 0.65, 2.05, darkWoodMat, 2, false);

  const bookcaseGroup = new THREE.Group();
  bookcaseGroup.position.set(-14.7, F2, -4.0);
  const bcFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.35, 1.85), darkWoodMat);
  bcFrame.position.y = 1.175;
  bookcaseGroup.add(bcFrame);
  for (let row = 0; row < 3; row++) {
    for (let b = 0; b < 5; b++) {
      const isTriggerBook = row === 1 && b === 4;
      const bookMat = new THREE.MeshStandardMaterial({
        color: isTriggerBook ? 0xd9212c : (b + row) % 2 === 0 ? 0x5c422c : 0x2d4a3a,
        roughness: 0.65,
      });
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.13), bookMat);
      book.position.set(0.15, 0.56 + row * 0.56, -0.58 + b * 0.28);
      if (isTriggerBook) book.position.x += 0.1;
      bookcaseGroup.add(book);
    }
  }
  scene.add(bookcaseGroup);
  const bookcaseCollider: ColliderBox = { minX: -15.1, maxX: -14.4, minZ: -5.0, maxZ: -3.0, floor: 2, id: 'cont_bookcase', active: true };
  colliders.push(bookcaseCollider);
  registerInteractable(bookcaseGroup, 'cont_bookcase', 'container');
  containers.set('cont_bookcase', {
    id: 'cont_bookcase',
    type: 'bookcase',
    movingPart: bookcaseGroup,
    collider: bookcaseCollider,
    isOpen: false,
    openOffset: new THREE.Vector3(0, 0, 1.95),
    currentProgress: 0,
    label: 'Потайной книжный шкаф (красная книга)',
  });

  // Secret Room Safe + Key 3
  addBox(1.2, 0.86, 0.95, -18.8, F2 + 0.43, -4.0, darkWoodMat, 2);
  const safeGroup = new THREE.Group();
  safeGroup.position.set(-18.8, F2 + 0.86, -4.0);
  const safeBody = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.58, 0.58), rustMetalMat);
  safeBody.position.y = 0.29;
  safeGroup.add(safeBody);
  const safeDoorPivot = new THREE.Group();
  safeDoorPivot.position.set(-18.47, F2 + 0.86, -4.27);
  const safeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.52), rustMetalMat);
  safeDoor.position.set(0, 0.29, 0.27);
  const safeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 12), brassMat);
  safeDial.rotation.z = Math.PI / 2;
  safeDial.position.set(0.03, 0.29, 0.27);
  safeDoorPivot.add(safeDoor, safeDial);
  scene.add(safeGroup, safeDoorPivot);
  registerInteractable(safeGroup, 'cont_safe', 'container');
  registerInteractable(safeDoorPivot, 'cont_safe', 'container');
  containers.set('cont_safe', {
    id: 'cont_safe',
    type: 'safe',
    movingPart: safeDoorPivot,
    isOpen: false,
    locked: true,
    openRotY: -Math.PI * 0.65,
    currentProgress: 0,
    label: 'Стальной сейф (кодовый замок)',
    containedItemId: 'item_key_secret',
  });

  const keySecretMesh = makeKeyMesh(brassMat);
  keySecretMesh.position.set(-18.75, F2 + 1.07, -4.0);
  keySecretMesh.scale.setScalar(1.4);
  scene.add(keySecretMesh);
  registerInteractable(keySecretMesh, 'item_key_secret', 'item');
  items.set('item_key_secret', {
    id: 'item_key_secret',
    itemId: 'key_secret',
    mesh: keySecretMesh,
    collected: false,
    label: 'Потайной ключ выхода (3/4)',
    requiresOpenContainerId: 'cont_safe',
  });

  // Bathroom furniture (2F SW)
  addBox(1.8, 0.65, 0.9, -12.5, F2 + 0.325, 8.8, porcelainMat, 2); // Bathtub
  addBox(0.7, 0.9, 0.7, -7.5, F2 + 0.45, 9.8, porcelainMat, 2); // Sink

  // Nursery + Drawer + Key 4
  addBox(1.4, 0.6, 2.0, 12.2, F2 + 0.3, -1.5, fabricMat, 2);
  addBox(0.8, 0.98, 1.45, 13.8, F2 + 0.49, -6.5, darkWoodMat, 2);
  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(13.42, F2 + 0.7, -6.5);
  const drawerBox = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 1.25), darkWoodMat);
  const drawerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.18), brassMat);
  drawerHandle.position.x = -0.31;
  drawerGroup.add(drawerBox, drawerHandle);
  scene.add(drawerGroup);
  registerInteractable(drawerGroup, 'cont_drawer', 'container');
  containers.set('cont_drawer', {
    id: 'cont_drawer',
    type: 'drawer',
    movingPart: drawerGroup,
    isOpen: false,
    openOffset: new THREE.Vector3(-0.45, 0, 0),
    currentProgress: 0,
    label: 'Выдвижной ящик комода',
    containedItemId: 'item_key_nursery',
  });

  const keyNurseryMesh = makeKeyMesh(silverMat);
  keyNurseryMesh.position.set(13.42, F2 + 0.66, -6.5);
  keyNurseryMesh.scale.setScalar(1.35);
  scene.add(keyNurseryMesh);
  registerInteractable(keyNurseryMesh, 'item_key_nursery', 'item');
  items.set('item_key_nursery', {
    id: 'item_key_nursery',
    itemId: 'key_nursery',
    mesh: keyNurseryMesh,
    collected: false,
    label: 'Серебряный ключ выхода (4/4)',
    requiresOpenContainerId: 'cont_drawer',
  });

  // Portrait Gallery (2F SE)
  addBox(2.2, 0.82, 1.1, 8.8, F2 + 0.41, 6.2, darkWoodMat, 2);
  addPainting(14.8, F2 + 1.85, 4.5, -Math.PI / 2);
  addPainting(14.8, F2 + 1.85, 7.8, -Math.PI / 2);
  addPainting(8.8, F2 + 1.85, 10.3, Math.PI);

  // =========================================================================
  // 4. EXPANDED ATTIC (18m x 16.5m: x = -9..9, z = -7..9.5, y = 6.8)
  // =========================================================================
  const A0 = 6.8;
  addBox(18, 0.14, 10.6, 0, A0 - 0.07, -1.7, woodFloorMat, 3, false);
  addBox(6.8, 0.14, 6.0, -5.6, A0 - 0.07, 6.6, woodFloorMat, 3, false);
  addBox(6.8, 0.14, 6.0, 5.6, A0 - 0.07, 6.6, woodFloorMat, 3, false);

  addWallSpanZ(-7, 9.6, -9, A0, 2.9, darkWoodMat, 3);
  addWallSpanZ(-7, 9.6, 9, A0, 2.9, darkWoodMat, 3);
  addWallSpanX(-9, 9, -7, A0, 2.9, darkWoodMat, 3);
  addWallSpanX(-9, 9, 9.6, A0, 2.9, darkWoodMat, 3);

  addBox(18.4, 0.2, 17, 0, A0 + 2.9, 1.3, ceilingMat, 3, false);
  for (let rz = -5.0; rz <= 7.5; rz += 2.5) {
    addBox(17.6, 0.2, 0.2, 0, A0 + 2.7, rz, trimMat, 3, false);
  }
  addBox(0.16, 0.95, 5.6, -2.2, A0 + 0.48, 6.3, darkWoodMat, 3);
  addBox(0.16, 0.95, 5.6, 2.2, A0 + 0.48, 6.3, darkWoodMat, 3);

  addCeilingLamp(0, A0 + 2.8, 0.5, 0xf2dfc0, 3.0, 3.6, 16);
  addCeilingLamp(-5.5, A0 + 2.8, -3.5, 0xf2dfc0, 2.2, 5.1, 13);
  addCeilingLamp(5.5, A0 + 2.8, -3.5, 0xf2dfc0, 2.2, 6.3, 13);

  addBox(1.1, 0.9, 1.1, -6.5, A0 + 0.45, -4.5, darkWoodMat, 3);
  addBox(1.0, 0.75, 1.0, 6.2, A0 + 0.375, -3.0, darkWoodMat, 3);

  addBox(1.4, 0.52, 0.9, 0, A0 + 0.26, -4.6, darkWoodMat, 3);
  const chestLidPivot = new THREE.Group();
  chestLidPivot.position.set(0, A0 + 0.52, -5.05);
  const chestLid = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.92), trimMat);
  chestLid.position.set(0, 0.08, 0.46);
  chestLidPivot.add(chestLid);
  scene.add(chestLidPivot);
  registerInteractable(chestLidPivot, 'cont_chest', 'container');
  containers.set('cont_chest', {
    id: 'cont_chest',
    type: 'chest',
    movingPart: chestLidPivot,
    isOpen: false,
    openRotX: -Math.PI * 0.48,
    currentProgress: 0,
    label: 'Старый чердачный сундук',
    containedItemId: 'item_key_attic',
  });

  const keyAtticMesh = makeKeyMesh(boneMat);
  keyAtticMesh.position.set(0, A0 + 0.56, -4.6);
  keyAtticMesh.scale.setScalar(1.4);
  scene.add(keyAtticMesh);
  registerInteractable(keyAtticMesh, 'item_key_attic', 'item');
  items.set('item_key_attic', {
    id: 'item_key_attic',
    itemId: 'key_attic',
    mesh: keyAtticMesh,
    collected: false,
    label: 'Костяной ключ выхода (2/4)',
    requiresOpenContainerId: 'cont_chest',
  });

  // 1F Ceiling slabs (range 3.08..3.20, separated below 2F floor 3.26..3.40; leaving 1F->2F stairwell hole x: -2.2..2.2, z: -17.0..-10.0)
  addBox(13.0, 0.12, 23.6, -8.7, F1 + 3.14, -0.4, ceilingMat, 1, false);
  addBox(13.0, 0.12, 23.6, 8.7, F1 + 3.14, -0.4, ceilingMat, 1, false);
  addBox(4.4, 0.12, 21.4, 0, F1 + 3.14, 0.7, ceilingMat, 1, false);
  addBox(8.4, 0.12, 2.9, 0, F1 + 3.14, 12.85, ceilingMat, 1, false);

  // 2F Ceiling slabs (range 6.48..6.60, separated below Attic floor 6.66..6.80; leaving attic stairwell hole x: -2.2..2.2, z: 3.5..9.6)
  addBox(30.4, 0.12, 13.7, 0, F2 + 3.14, -3.35, ceilingMat, 2, false);
  addBox(4.8, 0.12, 6.9, 0, F2 + 3.14, -13.65, ceilingMat, 2, false);
  addBox(13.0, 0.12, 7.2, -8.7, F2 + 3.14, 7.1, ceilingMat, 2, false);
  addBox(13.0, 0.12, 7.2, 8.7, F2 + 3.14, 7.1, ceilingMat, 2, false);
  addBox(5.7, 0.12, 8.4, -17.85, F2 + 3.14, -4.0, ceilingMat, 2, false);

  // =========================================================================
  // 5. OUTDOOR PORCH & MOONLIT FOREST ESCAPE (z = 14.2 .. 40)
  // =========================================================================
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassGround,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 56), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.04, 28);
  ground.receiveShadow = true;
  scene.add(ground);

  addBox(5.2, 0.2, 3.2, 0, -0.1, 15.8, stoneFloorMat, 1, false);
  addBox(2.4, 0.05, 16, 0, 0.0, 24.0, stoneFloorMat, 1, false);

  // Exterior House Facade (south face around front door z = 14.4)
  addBox(13.5, 6.8, 0.3, -8.0, 3.4, 14.4, darkWoodMat, 1, false);
  addBox(13.5, 6.8, 0.3, 8.0, 3.4, 14.4, darkWoodMat, 1, false);
  addBox(3.4, 4.4, 0.3, 0, 4.5, 14.4, darkWoodMat, 1, false);

  const moonLight = new THREE.DirectionalLight(0x8fb0de, 1.35);
  moonLight.position.set(-14, 24, 34);
  scene.add(moonLight);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.92 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x16241b, roughness: 0.92 });
  const treePositions = [
    [-7, 19], [-11, 23], [-6, 27], [-13, 30], [-8, 33],
    [7, 19], [11, 23], [6, 27], [13, 30], [8, 33],
    [-16, 17], [16, 17], [-3.5, 35], [3.5, 36],
  ];
  treePositions.forEach(([tx, tz]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 5.8, 7), trunkMat);
    trunk.position.set(tx, 2.9, tz);
    scene.add(trunk);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.5, 7), canopyMat);
    leaves.position.set(tx, 6.2, tz);
    scene.add(leaves);
  });

  addBox(0.6, 2.7, 0.6, -2.2, 1.35, 27.5, stoneWallMat, 1);
  addBox(0.6, 2.7, 0.6, 2.2, 1.35, 27.5, stoneWallMat, 1);

  const endingCreatureEyes = new THREE.Group();
  endingCreatureEyes.position.set(-5.0, 2.05, 19.0);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xef3b3b });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eyeL.position.x = -0.1;
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eyeR.position.x = 0.1;
  endingCreatureEyes.add(eyeL, eyeR);
  endingCreatureEyes.visible = false;
  scene.add(endingCreatureEyes);

  // =========================================================================
  // 6. FLOATING DUST MOTES
  // =========================================================================
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 32;
    dustPos[i * 3 + 1] = -3.2 + Math.random() * 12.5;
    dustPos[i * 3 + 2] = -18 + Math.random() * 34;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.06,
    map: textures.dustParticle,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // =========================================================================
  // 7. SPATIAL HELPERS
  // =========================================================================
  const getGroundY = (x: number, z: number, currentY: number, basementOpen: boolean): number => {
    // 1F <-> 2F U-Turn Staircase (x: -2.2..2.2, z: -17.0..-10.0)
    if (x >= -2.25 && x <= 2.25 && z <= -10.0 && z >= -17.0 && currentY > -0.8 && currentY < 4.3) {
      if (z <= -14.4) {
        return 1.75; // Mid-landing
      }
      if (x < 0) {
        const t = THREE.MathUtils.clamp((-10.0 - z) / 4.4, 0, 1);
        return t * 1.75;
      }
      const t = THREE.MathUtils.clamp((z + 14.4) / 4.4, 0, 1);
      return 1.75 + t * 1.65;
    }

    // 2F <-> Attic Staircase Ramp (x: -2.2..2.2, z: 3.5..9.2)
    if (x >= -2.3 && x <= 2.3 && z >= 3.4 && z <= 9.4 && currentY > 2.6) {
      const t = THREE.MathUtils.clamp((z - 3.6) / 5.2, 0, 1);
      return 3.4 + t * 3.4;
    }

    // 1F <-> Basement Staircase Ramp (x: 2.4..10.8, z: -2.0..2.0)
    if (basementOpen && x >= 2.3 && x <= 11.0 && z >= -2.0 && z <= 2.0 && currentY < 1.2) {
      const t = THREE.MathUtils.clamp((x - 2.6) / 8.1, 0, 1);
      return -t * 3.4;
    }

    if (currentY < -1.7) return -3.4;
    if (currentY < 1.7) return 0;
    if (currentY < 5.1) return 3.4;
    return 6.8;
  };

  const getRoomInfo = (pos: THREE.Vector3): { floorName: string; roomName: string } => {
    if (pos.z > 14.3) return { floorName: 'Улица', roomName: 'Крыльцо и двор' };
    if (pos.y < -1.7) {
      if (pos.z < -2 && pos.x < 2) return { floorName: 'Подвал', roomName: 'Котельная' };
      if (pos.z >= -2 && pos.x > 4) return { floorName: 'Подвал', roomName: 'Винный погреб' };
      return { floorName: 'Подвал', roomName: 'Подземелье' };
    }
    if (pos.y >= 5.1) return { floorName: 'Чердак', roomName: 'Старый чердак' };
    if (pos.y >= 1.7) {
      if (pos.x < -15) return { floorName: '2-й этаж', roomName: 'Секретная комната' };
      if (pos.x < -2.2) {
        return pos.z > 3.0 ? { floorName: '2-й этаж', roomName: 'Старая ванная' } : { floorName: '2-й этаж', roomName: 'Хозяйская спальня' };
      }
      if (pos.x > 2.2) {
        return pos.z > 2.0 ? { floorName: '2-й этаж', roomName: 'Комната портретов' } : { floorName: '2-й этаж', roomName: 'Детская спальня' };
      }
      return { floorName: '2-й этаж', roomName: 'Верхняя галерея' };
    }
    if (pos.z > 10.5) return { floorName: '1-й этаж', roomName: 'Парадная прихожая' };
    if (pos.x < -2.2) {
      if (pos.z >= 1.0) return { floorName: '1-й этаж', roomName: 'Гостиная' };
      if (pos.x < -10.5 && pos.z < -6.0) return { floorName: '1-й этаж', roomName: 'Кладовая' };
      return { floorName: '1-й этаж', roomName: 'Столовая и кухня' };
    }
    if (pos.x > 2.2) {
      if (pos.z > 2.0) return { floorName: '1-й этаж', roomName: 'Гостевая спальня' };
      if (pos.z < -2.0) return { floorName: '1-й этаж', roomName: 'Библиотека-кабинет' };
      return { floorName: '1-й этаж', roomName: 'Спуск в подвал' };
    }
    return { floorName: '1-й этаж', roomName: 'Главный коридор' };
  };

  const getSurfaceType = (pos: THREE.Vector3): 'wood' | 'stone' => {
    if (pos.y < -1.5 || pos.z > 14.3) return 'stone';
    return 'wood';
  };

  return {
    colliders,
    doors,
    containers,
    items,
    interactables,
    flickerLights,
    dustPoints,
    endingCreatureEyes,
    getRoomInfo,
    getSurfaceType,
    getGroundY,
  };
}
