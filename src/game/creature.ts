import * as THREE from 'three';
import type { ColliderBox } from './mapBuilder';

export type CreatureState = 'hidden' | 'patrol' | 'stare' | 'behind_player' | 'chase' | 'caught';

export interface Waypoint {
  id: string;
  pos: THREE.Vector3;
  neighbors: string[];
  floor: number;
}

export type GroundYResolver = (x: number, z: number, currentY: number, basementOpen: boolean) => number;

// Doorway-aligned waypoints spanning 1F (0), 2F (3.4), Attic (6.8), and Basement (-3.4)
// Every same-floor neighbor edge passes cleanly through open corridors/doorways.
export const HOUSE_WAYPOINTS: Waypoint[] = [
  // 1st Floor (y = 0)
  {
    id: 'f1_hall_south',
    pos: new THREE.Vector3(0, 0, 10.5),
    neighbors: ['f1_hall_living_door'],
    floor: 1,
  },
  {
    id: 'f1_hall_living_door',
    pos: new THREE.Vector3(0, 0, 6.0),
    neighbors: ['f1_hall_south', 'f1_hall_bedroom_door', 'f1_living'],
    floor: 1,
  },
  {
    id: 'f1_hall_bedroom_door',
    pos: new THREE.Vector3(0, 0, 6.5),
    neighbors: ['f1_hall_living_door', 'f1_hall_mid', 'f1_bedroom1'],
    floor: 1,
  },
  {
    id: 'f1_hall_mid',
    pos: new THREE.Vector3(0, 0, 0),
    neighbors: ['f1_hall_bedroom_door', 'f1_hall_dining_door', 'b_stairs_top'],
    floor: 1,
  },
  {
    id: 'f1_hall_dining_door',
    pos: new THREE.Vector3(0, 0, -5.5),
    neighbors: ['f1_hall_mid', 'f1_hall_study_door', 'f1_dining'],
    floor: 1,
  },
  {
    id: 'f1_hall_study_door',
    pos: new THREE.Vector3(0, 0, -7.0),
    neighbors: ['f1_hall_dining_door', 'f1_hall_north', 'f1_study'],
    floor: 1,
  },
  {
    id: 'f1_hall_north',
    pos: new THREE.Vector3(-1.05, 0, -8.8),
    neighbors: ['f1_hall_study_door', 'f1_stairs_base'],
    floor: 1,
  },
  {
    id: 'f1_living',
    pos: new THREE.Vector3(-8.5, 0, 6.0),
    neighbors: ['f1_hall_living_door', 'f1_dining'],
    floor: 1,
  },
  {
    id: 'f1_dining',
    pos: new THREE.Vector3(-8.5, 0, -5.5),
    neighbors: ['f1_living', 'f1_hall_dining_door', 'f1_pantry_door'],
    floor: 1,
  },
  {
    id: 'f1_pantry_door',
    pos: new THREE.Vector3(-9.0, 0, -8.5),
    neighbors: ['f1_dining', 'f1_pantry'],
    floor: 1,
  },
  {
    id: 'f1_pantry',
    pos: new THREE.Vector3(-12.5, 0, -8.5),
    neighbors: ['f1_pantry_door'],
    floor: 1,
  },
  {
    id: 'f1_bedroom1',
    pos: new THREE.Vector3(8.5, 0, 6.5),
    neighbors: ['f1_hall_bedroom_door'],
    floor: 1,
  },
  {
    id: 'f1_study',
    pos: new THREE.Vector3(8.5, 0, -7.0),
    neighbors: ['f1_hall_study_door'],
    floor: 1,
  },

  // 1F <-> 2F U-Turn Grand Staircase
  {
    id: 'f1_stairs_base',
    pos: new THREE.Vector3(-1.08, 0, -10.0),
    neighbors: ['f1_hall_north', 'f1_stairs_mid'],
    floor: 1,
  },
  {
    id: 'f1_stairs_mid',
    pos: new THREE.Vector3(-1.08, 1.75, -15.6),
    neighbors: ['f1_stairs_base', 'f2_stairs_mid'],
    floor: 2,
  },
  {
    id: 'f2_stairs_mid',
    pos: new THREE.Vector3(1.08, 1.75, -15.6),
    neighbors: ['f1_stairs_mid', 'f2_stairs_top'],
    floor: 2,
  },
  {
    id: 'f2_stairs_top',
    pos: new THREE.Vector3(1.08, 3.4, -10.0),
    neighbors: ['f2_stairs_mid', 'f2_hall_north'],
    floor: 2,
  },

  // 2nd Floor (y = 3.4)
  {
    id: 'f2_hall_north',
    pos: new THREE.Vector3(0, 3.4, -4.5),
    neighbors: ['f2_stairs_top', 'f2_hall_south', 'f2_master', 'f2_nursery'],
    floor: 2,
  },
  {
    id: 'f2_hall_south',
    pos: new THREE.Vector3(0, 3.4, 2.5),
    neighbors: ['f2_hall_north', 'f2_attic_base'],
    floor: 2,
  },
  {
    id: 'f2_master',
    pos: new THREE.Vector3(-8.5, 3.4, -4.5),
    neighbors: ['f2_hall_north', 'f2_bath'],
    floor: 2,
  },
  {
    id: 'f2_bath',
    pos: new THREE.Vector3(-8.5, 3.4, 6.5),
    neighbors: ['f2_master'],
    floor: 2,
  },
  {
    id: 'f2_nursery',
    pos: new THREE.Vector3(8.5, 3.4, -4.5),
    neighbors: ['f2_hall_north', 'f2_portrait'],
    floor: 2,
  },
  {
    id: 'f2_portrait',
    pos: new THREE.Vector3(8.5, 3.4, 5.8),
    neighbors: ['f2_nursery'],
    floor: 2,
  },
  {
    id: 'f2_attic_base',
    pos: new THREE.Vector3(0, 3.4, 3.8),
    neighbors: ['f2_hall_south', 'a_stairs_top'],
    floor: 2,
  },

  // Attic (y = 6.8)
  {
    id: 'a_stairs_top',
    pos: new THREE.Vector3(0, 6.8, 3.2),
    neighbors: ['f2_attic_base', 'a_center'],
    floor: 3,
  },
  {
    id: 'a_center',
    pos: new THREE.Vector3(0, 6.8, -2.5),
    neighbors: ['a_stairs_top'],
    floor: 3,
  },

  // Basement (y = -3.4)
  {
    id: 'b_stairs_top',
    pos: new THREE.Vector3(3.1, 0, 0),
    neighbors: ['f1_hall_mid', 'b_stairs_bot'],
    floor: 1,
  },
  {
    id: 'b_stairs_bot',
    pos: new THREE.Vector3(11.6, -3.4, 0),
    neighbors: ['b_stairs_top', 'b_cellar_east', 'b_north_east'],
    floor: 0,
  },
  {
    id: 'b_cellar_east',
    pos: new THREE.Vector3(11.6, -3.4, 4.5),
    neighbors: ['b_stairs_bot', 'b_west_south'],
    floor: 0,
  },
  {
    id: 'b_west_south',
    pos: new THREE.Vector3(-3.5, -3.4, 4.5),
    neighbors: ['b_cellar_east', 'b_furnace_south_door'],
    floor: 0,
  },
  {
    id: 'b_furnace_south_door',
    pos: new THREE.Vector3(-3.5, -3.4, -3.8),
    neighbors: ['b_west_south', 'b_furnace'],
    floor: 0,
  },
  {
    id: 'b_north_east',
    pos: new THREE.Vector3(11.6, -3.4, -6.5),
    neighbors: ['b_stairs_bot', 'b_center'],
    floor: 0,
  },
  {
    id: 'b_center',
    pos: new THREE.Vector3(0.5, -3.4, -6.5),
    neighbors: ['b_north_east', 'b_furnace'],
    floor: 0,
  },
  {
    id: 'b_furnace',
    pos: new THREE.Vector3(-5.8, -3.4, -6.5),
    neighbors: ['b_center', 'b_furnace_south_door'],
    floor: 0,
  },
];

export class SupernaturalCreature {
  public group: THREE.Group;
  public headGroup: THREE.Group;
  public leftArm: THREE.Group;
  public rightArm: THREE.Group;
  public cloakStrips: THREE.Mesh[] = [];
  public eyeLights: THREE.Mesh[] = [];
  public auraLight: THREE.PointLight;

  public state: CreatureState = 'hidden';
  public position = new THREE.Vector3(0, 3.4, -4.5);
  private targetPos = new THREE.Vector3(0, 3.4, -4.5);
  private currentWaypointId = 'f2_hall_north';
  private stateTimer = 0;
  private stareDuration = 0;
  private cooldownTimer = 9;
  private hasBeenSeenInCurrentEvent = false;
  private basementUnlocked = false;
  private aggressionLevel = 0.25;
  private stuckTimer = 0;

  private readonly waypointMap = new Map<string, Waypoint>();
  private readonly _toPlayer = new THREE.Vector3();
  private readonly _camForward = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    HOUSE_WAYPOINTS.forEach((wp) => this.waypointMap.set(wp.id, wp));

    this.group = new THREE.Group();
    this.headGroup = new THREE.Group();
    this.leftArm = new THREE.Group();
    this.rightArm = new THREE.Group();

    const fleshMat = new THREE.MeshStandardMaterial({
      color: 0x161418,
      roughness: 0.85,
      metalness: 0.08,
    });
    const paleMaskMat = new THREE.MeshStandardMaterial({
      color: 0x8f8884,
      roughness: 0.62,
      metalness: 0.05,
    });
    const cloakMat = new THREE.MeshStandardMaterial({
      color: 0x0b0a0d,
      roughness: 0.95,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const eyeSocketMat = new THREE.MeshBasicMaterial({ color: 0x030304 });
    const eyePinpointMat = new THREE.MeshBasicMaterial({ color: 0xd94444 });

    const lowerShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 1.35, 10), cloakMat);
    lowerShroud.position.y = 0.675;
    lowerShroud.castShadow = true;
    this.group.add(lowerShroud);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.72, 10), fleshMat);
    torso.position.y = 1.62;
    torso.castShadow = true;
    this.group.add(torso);

    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.17 - i * 0.012, 0.022, 6, 12, Math.PI * 1.4), paleMaskMat);
      rib.position.y = 1.48 + i * 0.095;
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.2;
      this.group.add(rib);
    }

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.22), cloakMat);
    shoulders.position.y = 1.94;
    shoulders.castShadow = true;
    this.group.add(shoulders);

    for (let i = 0; i < 5; i++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.95), cloakMat);
      const angle = (i / 5) * Math.PI * 2;
      strip.position.set(Math.sin(angle) * 0.24, 0.85, Math.cos(angle) * 0.24);
      strip.rotation.y = angle;
      this.cloakStrips.push(strip);
      this.group.add(strip);
    }

    this.headGroup.position.set(0, 2.08, 0.04);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 8), fleshMat);
    neck.position.y = 0.04;
    this.headGroup.add(neck);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 14), paleMaskMat);
    skull.scale.set(0.88, 1.24, 0.95);
    skull.position.y = 0.2;
    skull.castShadow = true;
    this.headGroup.add(skull);

    [-0.062, 0.062].forEach((ex) => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), eyeSocketMat);
      socket.scale.set(1.0, 1.35, 0.5);
      socket.position.set(ex, 0.22, 0.132);
      this.headGroup.add(socket);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), eyePinpointMat);
      pupil.position.set(ex, 0.22, 0.153);
      this.eyeLights.push(pupil);
      this.headGroup.add(pupil);
    });

    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), eyeSocketMat);
    mouth.scale.set(0.75, 1.75, 0.6);
    mouth.position.set(0, 0.11, 0.13);
    this.headGroup.add(mouth);

    for (let h = 0; h < 6; h++) {
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.02), cloakMat);
      const ang = (h / 6) * Math.PI * 1.4 - Math.PI * 0.7;
      hair.position.set(Math.sin(ang) * 0.13, 0.18, -Math.cos(ang) * 0.12);
      hair.rotation.z = Math.sin(ang) * 0.18;
      this.headGroup.add(hair);
    }

    this.group.add(this.headGroup);

    const buildArm = (armGroup: THREE.Group, side: number) => {
      armGroup.position.set(side * 0.31, 1.92, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.62, 8), fleshMat);
      upper.position.y = -0.31;
      upper.castShadow = true;
      armGroup.add(upper);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.025, 0.68, 8), fleshMat);
      forearm.position.set(0, -0.92, 0.08);
      forearm.rotation.x = -0.25;
      forearm.castShadow = true;
      armGroup.add(forearm);

      for (let f = -1; f <= 1; f++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.18, 5), paleMaskMat);
        claw.position.set(f * 0.022, -1.28, 0.16);
        claw.rotation.x = Math.PI - 0.35;
        armGroup.add(claw);
      }
      this.group.add(armGroup);
    };
    buildArm(this.leftArm, -1);
    buildArm(this.rightArm, 1);

    this.auraLight = new THREE.PointLight(0x991822, 0.45, 3.2, 2);
    this.auraLight.position.set(0, 1.9, 0.3);
    this.group.add(this.auraLight);

    this.group.visible = false;
    scene.add(this.group);
  }

  public setBasementUnlocked(unlocked: boolean): void {
    this.basementUnlocked = unlocked;
  }

  public setAggression(keysCollected: number): void {
    this.aggressionLevel = 0.25 + keysCollected * 0.18;
  }

  public reset(): void {
    this.state = 'hidden';
    this.group.visible = false;
    this.cooldownTimer = 10;
    this.stateTimer = 0;
    this.stareDuration = 0;
    this.stuckTimer = 0;
    this.hasBeenSeenInCurrentEvent = false;
    this.aggressionLevel = 0.25;
  }

  public updateMenuShowcase(elapsed: number): void {
    this.group.visible = true;
    this.group.position.set(0.35 + Math.sin(elapsed * 0.6) * 0.08, 0, -4.5);
    this.group.rotation.y = 0;
    this.headGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.16;
    this.leftArm.rotation.x = -0.2 + Math.sin(elapsed * 1.2) * 0.06;
    this.rightArm.rotation.x = -0.2 - Math.sin(elapsed * 1.2) * 0.06;
  }

  private getFloorIndex(y: number): number {
    if (y < -1.6) return 0;
    if (y < 1.7) return 1;
    if (y < 5.1) return 2;
    return 3;
  }

  private snapFloorY(y: number): number {
    if (y < -1.6) return -3.4;
    if (y < 1.7) return 0;
    if (y < 5.1) return 3.4;
    return 6.8;
  }

  private collidesAt(x: number, z: number, floorIdx: number, colliders: ColliderBox[], radius = 0.30): boolean {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.active) continue;
      if (c.floor !== -1 && c.floor !== floorIdx) continue;
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private segmentHitsBox(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ): boolean {
    const dx = bx - ax;
    const dz = bz - az;
    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (ax < minX || ax > maxX) return false;
    } else {
      const invD = 1 / dx;
      let t1 = (minX - ax) * invD;
      let t2 = (maxX - ax) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }

    if (Math.abs(dz) < 1e-6) {
      if (az < minZ || az > maxZ) return false;
    } else {
      const invD = 1 / dz;
      let t1 = (minZ - az) * invD;
      let t2 = (maxZ - az) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }

    return true;
  }

  private hasLineOfSight(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    floorIdx: number,
    colliders: ColliderBox[],
    pad = 0.22,
  ): boolean {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.active) continue;
      if (c.floor !== -1 && c.floor !== floorIdx) continue;
      if (this.segmentHitsBox(ax, az, bx, bz, c.minX - pad, c.maxX + pad, c.minZ - pad, c.maxZ + pad)) {
        return false;
      }
    }
    return true;
  }

  private moveWithCollision(
    targetX: number,
    targetZ: number,
    speed: number,
    delta: number,
    colliders: ColliderBox[],
    getGroundY: GroundYResolver,
  ): boolean {
    const dx = targetX - this.position.x;
    const dz = targetZ - this.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.02) return true;

    const totalMove = Math.min(dist, speed * delta);
    const steps = Math.max(1, Math.ceil(totalMove / 0.1));
    const stepMove = totalMove / steps;
    const nxDir = dx / dist;
    const nzDir = dz / dist;
    let movedAny = false;

    for (let s = 0; s < steps; s++) {
      const floorIdx = this.getFloorIndex(this.position.y);
      const candX = this.position.x + nxDir * stepMove;
      if (!this.collidesAt(candX, this.position.z, floorIdx, colliders)) {
        this.position.x = candX;
        movedAny = true;
      }
      const candZ = this.position.z + nzDir * stepMove;
      if (!this.collidesAt(this.position.x, candZ, floorIdx, colliders)) {
        this.position.z = candZ;
        movedAny = true;
      }
    }

    const groundY = getGroundY(this.position.x, this.position.z, this.position.y, this.basementUnlocked);
    this.position.y = THREE.MathUtils.damp(this.position.y, groundY, 14, delta);
    this.group.position.copy(this.position);
    return movedAny;
  }

  public spawnBehindPlayer(playerPos: THREE.Vector3, cameraForward: THREE.Vector3, colliders: ColliderBox[]): void {
    if (this.state === 'caught') return;
    const floorIdx = this.getFloorIndex(playerPos.y);
    const floorY = this.snapFloorY(playerPos.y);
    const horizLen = Math.hypot(cameraForward.x, cameraForward.z) || 1;
    const fx = cameraForward.x / horizLen;
    const fz = cameraForward.z / horizLen;

    for (const distBack of [3.2, 2.4, 1.8]) {
      const backX = playerPos.x - fx * distBack;
      const backZ = playerPos.z - fz * distBack;
      if (
        !this.collidesAt(backX, backZ, floorIdx, colliders, 0.34) &&
        this.hasLineOfSight(playerPos.x, playerPos.z, backX, backZ, floorIdx, colliders, 0.12)
      ) {
        this.position.set(backX, floorY, backZ);
        this.group.position.copy(this.position);
        this.state = 'behind_player';
        this.stateTimer = 7.0;
        this.stareDuration = 0;
        this.hasBeenSeenInCurrentEvent = false;
        this.group.visible = true;
        return;
      }
    }

    // Fallback if player's back is flush against a wall
    this.spawnCorridorStare(playerPos, cameraForward, colliders);
  }

  public spawnCorridorStare(
    playerPos: THREE.Vector3,
    cameraForward: THREE.Vector3,
    colliders: ColliderBox[],
  ): boolean {
    if (this.state === 'chase' || this.state === 'caught') return false;
    const playerFloor = this.getFloorIndex(playerPos.y);
    const candidates = HOUSE_WAYPOINTS.filter((wp) => {
      if (wp.floor !== playerFloor) return false;
      const d = wp.pos.distanceTo(playerPos);
      if (d < 5.5 || d > 15.0) return false;
      this._toPlayer.subVectors(wp.pos, playerPos).normalize();
      if (this._toPlayer.dot(cameraForward) <= 0.25) return false;
      return this.hasLineOfSight(playerPos.x, playerPos.z, wp.pos.x, wp.pos.z, playerFloor, colliders, 0.08);
    });

    if (candidates.length === 0) return false;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.currentWaypointId = chosen.id;
    this.position.copy(chosen.pos);
    this.group.position.copy(this.position);
    this.state = 'stare';
    this.stateTimer = 8.5;
    this.stareDuration = 0;
    this.hasBeenSeenInCurrentEvent = false;
    this.group.visible = true;
    return true;
  }

  public startChaseNearPlayer(playerPos: THREE.Vector3, colliders: ColliderBox[]): void {
    const playerFloor = this.getFloorIndex(playerPos.y);
    const candidates = HOUSE_WAYPOINTS.filter((wp) => {
      if (wp.floor === 0 && !this.basementUnlocked) return false;
      if (this.collidesAt(wp.pos.x, wp.pos.z, wp.floor, colliders, 0.28)) return false;
      const d = wp.pos.distanceTo(playerPos);
      return wp.floor === playerFloor ? d > 7.0 && d < 18 : d < 20;
    });
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || HOUSE_WAYPOINTS[0];
    this.currentWaypointId = chosen.id;
    this.position.copy(chosen.pos);
    this.targetPos.copy(chosen.pos);
    this.group.position.copy(this.position);
    this.state = 'chase';
    this.stateTimer = 14 + this.aggressionLevel * 8;
    this.stuckTimer = 0;
    this.group.visible = true;
  }

  private findNearestWaypoint(pos: THREE.Vector3, colliders: ColliderBox[]): Waypoint | null {
    const floor = this.getFloorIndex(pos.y);
    let bestSameFloorLOS: Waypoint | null = null;
    let bestSameFloorLOSDist = Infinity;
    let bestSameFloor: Waypoint | null = null;
    let bestSameFloorDist = Infinity;
    let bestAny: Waypoint | null = null;
    let bestAnyDist = Infinity;

    for (const wp of HOUSE_WAYPOINTS) {
      if (wp.floor === 0 && !this.basementUnlocked) continue;
      const d = wp.pos.distanceToSquared(pos);
      if (d < bestAnyDist) {
        bestAnyDist = d;
        bestAny = wp;
      }
      if (wp.floor === floor) {
        if (d < bestSameFloorDist) {
          bestSameFloorDist = d;
          bestSameFloor = wp;
        }
        if (d < bestSameFloorLOSDist && this.hasLineOfSight(pos.x, pos.z, wp.pos.x, wp.pos.z, floor, colliders, 0.14)) {
          bestSameFloorLOSDist = d;
          bestSameFloorLOS = wp;
        }
      }
    }
    return bestSameFloorLOS ?? bestSameFloor ?? bestAny;
  }

  private findNextWaypointToward(target: THREE.Vector3, colliders: ColliderBox[]): Waypoint | null {
    const startWp = this.findNearestWaypoint(this.position, colliders);
    const goalWp = this.findNearestWaypoint(target, colliders);
    if (!startWp || !goalWp) return null;
    if (startWp.id === goalWp.id) return goalWp;

    const queue: string[] = [startWp.id];
    const cameFrom = new Map<string, string | null>();
    cameFrom.set(startWp.id, null);

    while (queue.length > 0) {
      const currId = queue.shift()!;
      if (currId === goalWp.id) break;
      const curr = this.waypointMap.get(currId);
      if (!curr) continue;
      for (const nextId of curr.neighbors) {
        if (!cameFrom.has(nextId)) {
          const nWp = this.waypointMap.get(nextId);
          if (!nWp) continue;
          if (nWp.floor === 0 && !this.basementUnlocked) continue;
          // Do not traverse same-floor edges blocked by closed/locked doors
          if (
            curr.floor === nWp.floor &&
            !this.hasLineOfSight(curr.pos.x, curr.pos.z, nWp.pos.x, nWp.pos.z, curr.floor, colliders, 0.14)
          ) {
            continue;
          }
          cameFrom.set(nextId, currId);
          queue.push(nextId);
        }
      }
    }

    if (!cameFrom.has(goalWp.id)) return startWp;
    let step: string | null = goalWp.id;
    let prev: string | null = null;
    while (step && step !== startWp.id) {
      prev = step;
      step = cameFrom.get(step) ?? null;
    }
    return prev ? this.waypointMap.get(prev) ?? startWp : startWp;
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera,
    playerNoise: number,
    flashlightOn: boolean,
    colliders: ColliderBox[],
    getGroundY: GroundYResolver,
    callbacks: {
      onSpottedStare: () => void;
      onBehindSeen: () => void;
      onStartChase: () => void;
      onCatchPlayer: () => void;
      onPowerFlicker: () => void;
    },
  ): number {
    if (this.state === 'caught') {
      this.headGroup.rotation.z = Math.sin(elapsed * 26) * 0.25;
      this.leftArm.rotation.x = -1.6 + Math.sin(elapsed * 18) * 0.2;
      this.rightArm.rotation.x = -1.6 - Math.sin(elapsed * 18) * 0.2;
      return 1;
    }

    camera.getWorldDirection(this._camForward);
    this._toPlayer.subVectors(this.position, playerPos);
    const dist = this._toPlayer.length();
    const toCreatureNorm = this._toPlayer.clone().normalize();
    const viewDot = this._camForward.dot(toCreatureNorm);
    const playerFloor = this.getFloorIndex(playerPos.y);
    const creatureFloor = this.getFloorIndex(this.position.y);
    const sameFloor = Math.abs(this.position.y - playerPos.y) < 1.65 && playerFloor === creatureFloor;
    const clearSight =
      sameFloor &&
      dist < 16 &&
      this.hasLineOfSight(playerPos.x, playerPos.z, this.position.x, this.position.z, playerFloor, colliders, 0.06);
    const playerLookingAtCreature = viewDot > 0.62 && clearSight;

    const targetYaw = Math.atan2(playerPos.x - this.position.x, playerPos.z - this.position.z);
    this.group.rotation.y = targetYaw;

    this.headGroup.rotation.z =
      Math.sin(elapsed * 1.9) * 0.14 + (this.state === 'chase' ? Math.sin(elapsed * 11) * 0.1 : 0);
    this.headGroup.rotation.x = Math.sin(elapsed * 1.3) * 0.08;
    const armSway = this.state === 'chase' ? Math.sin(elapsed * 5.8) * 0.28 : Math.sin(elapsed * 1.4) * 0.08;
    this.leftArm.rotation.x = (this.state === 'chase' ? -1.1 : -0.15) + armSway;
    this.rightArm.rotation.x = (this.state === 'chase' ? -1.1 : -0.15) - armSway;
    this.cloakStrips.forEach((strip, idx) => {
      strip.rotation.x = Math.sin(elapsed * 2.2 + idx) * 0.08;
    });

    if (this.state === 'hidden') {
      this.group.visible = false;
      this.cooldownTimer -= delta * (1 + this.aggressionLevel * 0.7 + playerNoise * 0.8);
      if (this.cooldownTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.45) {
          if (this.spawnCorridorStare(playerPos, this._camForward, colliders)) {
            this.cooldownTimer = 16 - this.aggressionLevel * 4;
            return 0.35;
          }
        }
        const wps = HOUSE_WAYPOINTS.filter(
          (w) =>
            w.floor === playerFloor &&
            w.pos.distanceTo(playerPos) > 7.5 &&
            !this.collidesAt(w.pos.x, w.pos.z, w.floor, colliders, 0.28),
        );
        const pick = wps[Math.floor(Math.random() * wps.length)] || HOUSE_WAYPOINTS[1];
        this.currentWaypointId = pick.id;
        this.position.copy(pick.pos);
        this.targetPos.copy(pick.pos);
        this.group.position.copy(this.position);
        this.state = 'patrol';
        this.stateTimer = 15;
        this.stuckTimer = 0;
        this.group.visible = true;
        this.cooldownTimer = 14 - this.aggressionLevel * 4;
      }
      return 0.05;
    }

    if (this.state === 'stare') {
      this.stateTimer -= delta;
      if (playerLookingAtCreature) {
        if (!this.hasBeenSeenInCurrentEvent) {
          this.hasBeenSeenInCurrentEvent = true;
          callbacks.onSpottedStare();
        }
        this.stareDuration += delta;
        if (this.stareDuration > (flashlightOn ? 2.4 : 3.2)) {
          if (Math.random() < 0.4 + this.aggressionLevel * 0.25) {
            this.state = 'chase';
            this.stateTimer = 12;
            callbacks.onStartChase();
          } else {
            this.state = 'hidden';
            this.group.visible = false;
            callbacks.onPowerFlicker();
          }
        }
      } else if (this.hasBeenSeenInCurrentEvent && viewDot < 0.15) {
        this.state = 'hidden';
        this.group.visible = false;
        this.cooldownTimer = 10;
      }

      if (dist < 3.8 && clearSight) {
        this.state = 'chase';
        this.stateTimer = 12;
        callbacks.onStartChase();
      } else if (this.stateTimer <= 0) {
        this.state = 'hidden';
        this.group.visible = false;
      }
      return clearSight ? Math.max(0.2, 1 - dist / 15) : 0.12;
    }

    if (this.state === 'behind_player') {
      this.stateTimer -= delta;
      if (playerLookingAtCreature) {
        if (!this.hasBeenSeenInCurrentEvent) {
          this.hasBeenSeenInCurrentEvent = true;
          callbacks.onBehindSeen();
        }
        this.stareDuration += delta;
        if (this.stareDuration > 0.9) {
          if (Math.random() < 0.55) {
            this.state = 'hidden';
            this.group.visible = false;
            callbacks.onPowerFlicker();
          } else {
            this.state = 'chase';
            this.stateTimer = 12;
            callbacks.onStartChase();
          }
        }
      } else if (this.stateTimer <= 0) {
        this.state = 'hidden';
        this.group.visible = false;
      }
      return 0.7;
    }

    if (this.state === 'patrol') {
      this.stateTimer -= delta;
      const distToTarget = Math.hypot(this.targetPos.x - this.position.x, this.targetPos.z - this.position.z);
      if (distToTarget < 0.45 || this.stuckTimer > 1.5) {
        this.stuckTimer = 0;
        const curWp = this.waypointMap.get(this.currentWaypointId);
        if (curWp && curWp.neighbors.length > 0) {
          const valid = curWp.neighbors.filter((id) => {
            const w = this.waypointMap.get(id);
            if (!w) return false;
            if (w.floor === 0 && !this.basementUnlocked) return false;
            if (
              w.floor === curWp.floor &&
              !this.hasLineOfSight(curWp.pos.x, curWp.pos.z, w.pos.x, w.pos.z, curWp.floor, colliders, 0.14)
            ) {
              return false;
            }
            return true;
          });
          const nextId = valid[Math.floor(Math.random() * valid.length)];
          const nextWp = nextId ? this.waypointMap.get(nextId) : null;
          if (nextWp) {
            this.currentWaypointId = nextWp.id;
            this.targetPos.copy(nextWp.pos);
          }
        }
      } else {
        // Slow stalking patrol speed: 1.15 m/s
        const moved = this.moveWithCollision(this.targetPos.x, this.targetPos.z, 1.15, delta, colliders, getGroundY);
        if (!moved) {
          this.stuckTimer += delta;
        } else {
          this.stuckTimer = 0;
        }
      }

      const hearingRadius = 4.5 + playerNoise * 8.0 + (flashlightOn ? 3.2 : 0);
      if (clearSight && dist < hearingRadius) {
        this.state = 'chase';
        this.stateTimer = 13 + this.aggressionLevel * 5;
        this.stuckTimer = 0;
        callbacks.onStartChase();
      } else if (this.stateTimer <= 0) {
        this.state = 'hidden';
        this.group.visible = false;
      }

      return THREE.MathUtils.clamp(1 - dist / 16, 0.1, 0.72);
    }

    if (this.state === 'chase') {
      this.stateTimer -= delta;
      const directChase =
        sameFloor &&
        dist < 7.5 &&
        this.hasLineOfSight(this.position.x, this.position.z, playerPos.x, playerPos.z, playerFloor, colliders, 0.24);
      const nextWp = directChase ? null : this.findNextWaypointToward(playerPos, colliders);
      const chaseTarget = directChase ? playerPos : nextWp?.pos ?? playerPos;

      // Slower menacing pursuit speed: 2.05 .. 2.45 m/s (player walk = 3.05, sprint = 5.1)
      const speed = 2.05 + this.aggressionLevel * 0.35;
      const moved = this.moveWithCollision(chaseTarget.x, chaseTarget.z, speed, delta, colliders, getGroundY);
      if (!moved) {
        this.stuckTimer += delta;
        if (this.stuckTimer > 2.2) {
          // Path is blocked (e.g. player shut a locked/heavy door) -> fade back into shadows
          this.state = 'hidden';
          this.group.visible = false;
          this.cooldownTimer = 9;
          this.stuckTimer = 0;
          return 0.15;
        }
      } else {
        this.stuckTimer = 0;
      }

      if (
        dist < 1.15 &&
        Math.abs(this.position.y - playerPos.y) < 1.5 &&
        this.hasLineOfSight(this.position.x, this.position.z, playerPos.x, playerPos.z, playerFloor, colliders, 0.05)
      ) {
        this.state = 'caught';
        callbacks.onCatchPlayer();
        return 1;
      }

      if (this.stateTimer <= 0 && dist > 7.0) {
        this.state = 'hidden';
        this.group.visible = false;
        this.cooldownTimer = 11;
      }

      return THREE.MathUtils.clamp(1.1 - dist / 14, 0.45, 1);
    }

    return 0;
  }
}
