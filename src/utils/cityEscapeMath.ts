export interface PerspectiveRoad {
  horizonX: number;
  horizonY: number;
  horizonHalfW: number;
  bottomX: number;
  bottomY: number;
  bottomHalfW: number;
  exponent?: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  roadCenterX: number;
  roadHalfW: number;
}

export type RunnerLane = -1 | 0 | 1;

/**
 * Inverse-depth projection constant for true 2.5D OutRun-style motion lockstep.
 * At d = D_FAR the screen progress p = 0 (horizon); at d = 1.0, p = 1.0 (player plane).
 */
export const ROAD_PERSP_C = 0.085;
export const ROAD_D_FAR = 1 / ROAD_PERSP_C; // ~11.76

/**
 * Downhill 2.5D City Escape road geometry (720×405 canvas).
 * Lower horizon (~29% height) gives ~70% vertical depth for the rushing downhill street.
 */
export const CITY_ESCAPE_ROAD: PerspectiveRoad = {
  horizonX: 360,
  horizonY: 118,
  horizonHalfW: 26,
  bottomX: 360,
  bottomY: 400,
  bottomHalfW: 256,
  exponent: 1.0, // linear in p when driven by true inverse-depth pFromDepth(d)
};

/**
 * Downhill 2.5D Shadow Night Highway geometry (720×405 canvas).
 */
export const SHADOW_HIGHWAY_ROAD: PerspectiveRoad = {
  horizonX: 360,
  horizonY: 122,
  horizonHalfW: 24,
  bottomX: 360,
  bottomY: 400,
  bottomHalfW: 262,
  exponent: 1.0,
};

export function clampLane(lane: number): RunnerLane {
  if (lane <= -1) return -1;
  if (lane >= 1) return 1;
  return 0;
}

/**
 * Converts a true 3D camera distance `d` (1 = player plane, ~11.76 = horizon)
 * into normalized screen depth `p` in [0..1.3].
 */
export function depthToScreenP(d: number): number {
  const safeD = Math.max(0.55, d);
  const raw = (1 / safeD - ROAD_PERSP_C) / (1 - ROAD_PERSP_C);
  return Math.max(0, Math.min(1.3, raw));
}

/**
 * Converts normalized screen depth `p` in [0..1] back into true 3D camera distance `d`.
 */
export function screenPToDepth(p: number): number {
  const clamped = Math.max(0, Math.min(1.3, p));
  return 1 / (clamped * (1 - ROAD_PERSP_C) + ROAD_PERSP_C);
}

/**
 * Shifts the road vanishing point slightly opposite to player lane steering
 * so changing lanes produces smooth 2.5D camera parallax.
 */
export function getCameraShiftRoad(
  road: PerspectiveRoad,
  lanePos: number,
  swayPx = 28
): PerspectiveRoad {
  return {
    ...road,
    horizonX: road.horizonX - lanePos * swayPx,
    bottomX: road.bottomX - lanePos * (swayPx * 0.16),
  };
}

/**
 * Optional gentle lateral curve offset (0 at player plane p=1, stronger toward horizon p=0).
 */
export function getRoadCurveOffset(p: number, curveStrength: number): number {
  const k = Math.max(0, 1 - Math.min(1, p));
  return curveStrength * k * k;
}

/**
 * Projects a normalized road coordinate (lane in [-1..1], zNorm 0=horizon..1=player)
 * into screen coordinates along the moving 2.5D trapezoid.
 */
export function projectRoadPoint(
  lane: number,
  zNorm: number,
  road: PerspectiveRoad,
  curveStrength = 0
): ProjectedPoint {
  const clampedZ = Math.max(0, Math.min(1.3, zNorm));
  const p = Math.pow(clampedZ, road.exponent ?? 1.0);
  const curve = getRoadCurveOffset(p, curveStrength);
  const roadCenterX = road.horizonX + (road.bottomX - road.horizonX) * p + curve;
  const y = road.horizonY + (road.bottomY - road.horizonY) * p;
  const roadHalfW = road.horizonHalfW + (road.bottomHalfW - road.horizonHalfW) * p;
  const laneOffset = lane * (roadHalfW * 0.64);
  const scale = roadHalfW / Math.max(1, road.bottomHalfW);

  return {
    x: roadCenterX + laneOffset,
    y,
    scale,
    roadCenterX,
    roadHalfW,
  };
}

export type ObstacleClearance = 'ground' | 'tall' | 'overhead' | 'ramp' | 'crate' | 'ring';

/**
 * Evaluates whether a player in `playerLanePos` at altitude `jumpY` (0 on road, >0 airborne)
 * collides with or clears an obstacle at world depth `obsZ` (screen depth p, 1.0 = player plane).
 */
export function evaluateRunnerInteraction(
  playerLanePos: number,
  jumpY: number,
  isRolling: boolean,
  obsLane: RunnerLane,
  obsZ: number,
  kind: ObstacleClearance
): 'none' | 'collect' | 'ramp' | 'smash' | 'hit' {
  // Generous Z-depth window around player plane (z = 1.0)
  if (obsZ < 0.89 || obsZ > 1.09) return 'none';
  const laneDist = Math.abs(playerLanePos - obsLane);
  const hitThreshold = kind === 'ring' ? 0.54 : 0.41;
  if (laneDist > hitThreshold) return 'none';

  if (kind === 'ring') return 'collect';
  if (kind === 'ramp') {
    return jumpY < 38 ? 'ramp' : 'none';
  }
  if (kind === 'overhead') {
    if (isRolling || jumpY <= -1) return 'none';
    return 'hit';
  }
  if (kind === 'crate') {
    if (jumpY > 44) return 'none';
    if (isRolling) return 'smash';
    return 'hit';
  }
  if (kind === 'ground') {
    return jumpY > 36 ? 'none' : 'hit';
  }
  return jumpY > 64 ? 'none' : 'hit';
}

export function getRunnerSpeedMultiplier(elapsedSec: number, boostActive: boolean): number {
  const base = Math.min(1.9, 1 + Math.max(0, elapsedSec) * 0.015);
  return boostActive ? base * 1.3 : base;
}

export function getScoreMultiplier(boostActive: boolean, streak: number): number {
  const base = streak >= 15 ? 3 : streak >= 7 ? 2 : 1;
  return boostActive ? base * 2 : base;
}
