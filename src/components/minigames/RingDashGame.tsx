import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { playRetroSfx } from '../../audio/retroSfx';
import { useCanvasInView } from '../../hooks/useCanvasInView';
import {
  CITY_ESCAPE_ROAD,
  ROAD_D_FAR,
  clampLane,
  depthToScreenP,
  evaluateRunnerInteraction,
  getCameraShiftRoad,
  getRunnerSpeedMultiplier,
  getScoreMultiplier,
  projectRoadPoint,
  screenPToDepth,
  type ObstacleClearance,
  type RunnerLane,
} from '../../utils/cityEscapeMath';
import {
  ROAD_BAND_FREQ,
  advanceRoadProps,
  createInitialRoadProps,
  drawMoving25DRoad,
  drawRoadProp,
  drawSkyHorizonSlice,
  type RoadProp,
} from './road25d';
import {
  createParticlePool,
  drawGoldRing,
  drawSpriteFrame,
  preloadArcadeAssets,
  spawnBurst,
  updateAndDrawParticles,
  type LoadedArcadeAssets,
} from './spriteCanvas';

type EntityKind =
  | 'taxi'
  | 'greenCar'
  | 'redCar'
  | 'barrier'
  | 'overhead'
  | 'crate'
  | 'ramp'
  | 'ring';

interface RoadEntity {
  id: number;
  lane: RunnerLane;
  d: number; // true 3D camera distance (~11.76 horizon -> 1.0 player)
  z: number; // projected screen depth p (0 horizon -> 1 player)
  kind: EntityKind;
  alt: number; // world-space floating offset for rings
  taken: boolean;
  speedFactor: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const W = 720;
const H = 405;
const GRAVITY = 1580;
const JUMP_VY = 560;
const RAMP_VY = 760;

function clearanceFor(kind: EntityKind): ObstacleClearance {
  if (kind === 'taxi' || kind === 'greenCar' || kind === 'redCar') return 'tall';
  if (kind === 'overhead') return 'overhead';
  if (kind === 'crate') return 'crate';
  if (kind === 'ramp') return 'ramp';
  if (kind === 'ring') return 'ring';
  return 'ground';
}

function draw16BitCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  bodyColor: string,
  shadeColor: string,
  roofColor: string,
  isTaxi: boolean
) {
  const w = 86 * s;
  const h = 50 * s;
  const left = x - w / 2;
  const top = y - h;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(11, 18, 32, 0.36)';
  ctx.fillRect(left + 3 * s, y - 4 * s, w - 6 * s, 9 * s);

  // Tires
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(left + 6 * s, y - 12 * s, 16 * s, 13 * s);
  ctx.fillRect(left + w - 22 * s, y - 12 * s, 16 * s, 13 * s);

  // Lower body block
  ctx.fillStyle = shadeColor;
  ctx.fillRect(left, top + 20 * s, w, 24 * s);
  ctx.fillStyle = bodyColor;
  ctx.fillRect(left + 2 * s, top + 18 * s, w - 4 * s, 18 * s);

  // Upper cabin
  const cabW = w * 0.72;
  const cabX = x - cabW / 2;
  ctx.fillStyle = roofColor;
  ctx.fillRect(cabX, top, cabW, 20 * s);
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.strokeRect(cabX, top, cabW, 20 * s);

  // Rear / front windshield glass highlight
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(cabX + 5 * s, top + 4 * s, cabW - 10 * s, 12 * s);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(cabX + 8 * s, top + 5 * s, Math.max(2, cabW * 0.25), 10 * s);

  // Taxi roof sign
  if (isTaxi) {
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(x - 12 * s, top - 8 * s, 24 * s, 8 * s);
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(x - 10 * s, top - 6 * s, 20 * s, 4 * s);
    // Checker strip
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#0B1220' : '#FFFFFF';
      ctx.fillRect(left + 6 * s + i * (12 * s), top + 26 * s, 11 * s, 4 * s);
    }
  }

  // Headlights / bumper lights facing player
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(left + 6 * s, top + 28 * s, 14 * s, 6 * s);
  ctx.fillRect(left + w - 20 * s, top + 28 * s, 14 * s, 6 * s);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(left + 26 * s, top + 30 * s, w - 52 * s, 5 * s);

  // Outline for crisp 16-bit silhouette
  ctx.strokeStyle = '#0B1220';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.strokeRect(left, top + 18 * s, w, 26 * s);
  ctx.restore();
}

function draw16BitBarrier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  elapsed: number
) {
  const w = 90 * s;
  const h = 34 * s;
  const left = x - w / 2;
  const top = y - h;
  ctx.save();
  ctx.fillStyle = 'rgba(11, 18, 32, 0.34)';
  ctx.fillRect(left + 4 * s, y - 3 * s, w - 8 * s, 7 * s);
  // Legs
  ctx.fillStyle = '#334155';
  ctx.fillRect(left + 10 * s, top + 16 * s, 8 * s, 18 * s);
  ctx.fillRect(left + w - 18 * s, top + 16 * s, 8 * s, 18 * s);
  // Striped plank
  ctx.fillStyle = '#F97316';
  ctx.fillRect(left, top, w, 18 * s);
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(left + 8 * s + i * 22 * s, top + 2 * s, 10 * s, 14 * s);
  }
  ctx.strokeStyle = '#0B1220';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.strokeRect(left, top, w, 18 * s);
  // Blinking amber beacons
  const lit = Math.floor(elapsed * 6) % 2 === 0;
  ctx.fillStyle = lit ? '#FDE047' : '#B45309';
  ctx.fillRect(left + 10 * s, top - 8 * s, 8 * s, 8 * s);
  ctx.fillRect(left + w - 18 * s, top - 8 * s, 8 * s, 8 * s);
  ctx.restore();
}

function draw16BitOverhead(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const w = 104 * s;
  const postH = 92 * s;
  const beamH = 26 * s;
  const left = x - w / 2;
  const top = y - postH;
  ctx.save();
  // Tall side steel posts
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(left + 2 * s, top, 10 * s, postH);
  ctx.fillRect(left + w - 12 * s, top, 10 * s, postH);
  // High crimson warning beam (roll underneath!)
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(left - 4 * s, top, w + 8 * s, beamH);
  ctx.fillStyle = '#FEF08A';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(left + 6 * s + i * 19 * s, top + 7 * s, 10 * s, 12 * s);
  }
  ctx.strokeStyle = '#0B1220';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.strokeRect(left - 4 * s, top, w + 8 * s, beamH);
  // Clear floor shadow line showing pass-under gap
  ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
  ctx.fillRect(left + 10 * s, y - 4 * s, w - 20 * s, 5 * s);
  ctx.restore();
}

function draw16BitCrate(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const sz = 50 * s;
  const left = x - sz / 2;
  const top = y - sz;
  ctx.save();
  ctx.fillStyle = 'rgba(11, 18, 32, 0.32)';
  ctx.fillRect(left + 2 * s, y - 3 * s, sz - 4 * s, 7 * s);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(left, top, sz, sz);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(left + 4 * s, top + 4 * s, sz - 8 * s, sz - 8 * s);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = Math.max(1, 3 * s);
  ctx.strokeRect(left + 2 * s, top + 2 * s, sz - 4 * s, sz - 4 * s);
  ctx.beginPath();
  ctx.moveTo(left + 4 * s, top + 4 * s);
  ctx.lineTo(left + sz - 4 * s, top + sz - 4 * s);
  ctx.moveTo(left + sz - 4 * s, top + 4 * s);
  ctx.lineTo(left + 4 * s, top + sz - 4 * s);
  ctx.stroke();
  ctx.restore();
}

function draw16BitRamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  elapsed: number
) {
  const w = 84 * s;
  const h = 24 * s;
  const left = x - w / 2;
  const top = y - h;
  ctx.save();
  ctx.fillStyle = '#0052CC';
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(left + 12 * s, top);
  ctx.lineTo(left + w - 12 * s, top);
  ctx.lineTo(left + w, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0B1220';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.stroke();

  // Animated boost chevrons
  const pulse = Math.floor(elapsed * 10) % 2 === 0;
  ctx.strokeStyle = pulse ? '#FDE047' : '#38BDF8';
  ctx.lineWidth = Math.max(1, 4 * s);
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y - 5 * s);
  ctx.lineTo(x, top + 5 * s);
  ctx.lineTo(x + 16 * s, y - 5 * s);
  ctx.stroke();
  ctx.restore();
}

function draw16BitHoverboard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
  boostActive: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * 0.25);
  ctx.fillStyle = boostActive ? '#38BDF8' : '#0052CC';
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(-18, -5);
  ctx.lineTo(24, -5);
  ctx.lineTo(30, 2);
  ctx.lineTo(18, 8);
  ctx.lineTo(-20, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(-14, -2, 28, 3);
  ctx.strokeStyle = '#0B1220';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function RingDashGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inViewRef = useCanvasInView(canvasRef);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hudScore, setHudScore] = useState(0);
  const [hudRings, setHudRings] = useState(0);
  const [hudBoost, setHudBoost] = useState(false);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const stateRef = useRef({
    lane: 0 as RunnerLane,
    lanePos: 0,
    jumpY: 0,
    vy: 0,
    jumpsLeft: 2,
    rollTimer: 0,
    boostTimer: 0,
    rings: 0,
    ringStreak: 0,
    score: 0,
    elapsed: 0,
    worldDist: 0,
    curvePhase: 0,
    spawnTimer: 0.7,
    ringTimer: 0.5,
    dustTimer: 0,
    nextId: 1,
    shake: 0,
    props: createInitialRoadProps('city', 14) as RoadProp[],
    entities: [] as RoadEntity[],
    popups: [] as FloatingText[],
    particles: createParticlePool(90),
  });

  const addPopup = (x: number, y: number, text: string, color: string) => {
    stateRef.current.popups.push({ x, y, text, color, life: 0.85 });
  };

  const resetAndStart = useCallback(() => {
    const s = stateRef.current;
    s.lane = 0;
    s.lanePos = 0;
    s.jumpY = 0;
    s.vy = 0;
    s.jumpsLeft = 2;
    s.rollTimer = 0;
    s.boostTimer = 0;
    s.rings = 0;
    s.ringStreak = 0;
    s.score = 0;
    s.elapsed = 0;
    s.worldDist = 0;
    s.curvePhase = 0;
    s.spawnTimer = 0.52;
    s.ringTimer = 0.35;
    s.dustTimer = 0;
    s.shake = 0;
    s.props = createInitialRoadProps('city', 14);
    s.entities = [];
    s.popups = [];
    s.particles.forEach((p) => (p.active = false));

    // Seed immediate exciting downhill ring trail & starter taxi in true 3D depth
    for (let i = 0; i < 4; i += 1) {
      const d = 5.4 - i * 0.9;
      s.entities.push({
        id: s.nextId++,
        lane: 0,
        d,
        z: depthToScreenP(d),
        kind: 'ring',
        alt: 0,
        taken: false,
        speedFactor: 1,
      });
    }
    const taxiD = 4.6;
    s.entities.push({
      id: s.nextId++,
      lane: -1,
      d: taxiD,
      z: depthToScreenP(taxiD),
      kind: 'taxi',
      alt: 0,
      taken: false,
      speedFactor: 0.88,
    });

    phaseRef.current = 'playing';
    setPhase('playing');
    setHudScore(0);
    setHudRings(0);
    setHudBoost(false);
    playRetroSfx('spindash', true, 0.45);
  }, []);

  const shiftLane = useCallback((delta: -1 | 1) => {
    if (phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    const next = clampLane(s.lane + delta);
    if (next !== s.lane) {
      s.lane = next;
      playRetroSfx('select', true, 0.25);
    }
  }, []);

  const triggerJump = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    if (s.jumpY < 2 || s.jumpsLeft > 0) {
      const isGround = s.jumpY < 2;
      s.vy = isGround ? JUMP_VY : JUMP_VY * 0.9;
      s.jumpsLeft = isGround ? 1 : Math.max(0, s.jumpsLeft - 1);
      s.rollTimer = 0;
      const pt = projectRoadPoint(s.lanePos, 1, CITY_ESCAPE_ROAD);
      spawnBurst(s.particles, pt.x, pt.y - 8, '#38BDF8', 7, 125);
      playRetroSfx('jump', true, 0.42);
    }
  }, []);

  const triggerRoll = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    s.rollTimer = 0.68;
    if (s.jumpY > 4) {
      s.vy = Math.min(s.vy, -880); // crisp fast-drop slam
    }
    playRetroSfx('spindash', true, 0.34);
  }, []);

  useEffect(() => {
    preloadArcadeAssets().then((assets) => {
      assetsRef.current = assets;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        if (!e.repeat) shiftLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        if (!e.repeat) shiftLane(1);
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        if (!e.repeat) triggerRoll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shiftLane, triggerJump, triggerRoll]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let idleTimerId = 0;
    let hasDrawnInitial = false;
    let lastTime = performance.now();
    let lastScoreUi = -1;
    let lastRingsUi = -1;
    let lastBoostUi = false;

    const frame = (now: number) => {
      if (hasDrawnInitial && !inViewRef.current && phaseRef.current !== 'playing') {
        idleTimerId = window.setTimeout(() => {
          lastTime = performance.now();
          rafId = window.requestAnimationFrame(frame);
        }, 250);
        return;
      }
      hasDrawnInitial = true;
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;
      const s = stateRef.current;
      s.elapsed += dt;
      s.shake = Math.max(0, s.shake - dt * 3.6);

      const boostActive = s.boostTimer > 0;
      const speedMult = getRunnerSpeedMultiplier(s.elapsed, boostActive);
      const baseDSpeed = 3.35 * speedMult;
      const activeCurve = Math.sin(s.curvePhase) * 34;

      if (phaseRef.current === 'title') {
        const dStep = dt * 1.9;
        s.worldDist += dStep * ROAD_BAND_FREQ;
        s.curvePhase += dt * 0.35;
        advanceRoadProps(s.props, dStep, 'city');
      } else if (phaseRef.current === 'playing') {
        const dStep = dt * baseDSpeed;
        s.worldDist += dStep * ROAD_BAND_FREQ;
        s.curvePhase += dt * 0.42;
        advanceRoadProps(s.props, dStep, 'city');
        s.lanePos += (s.lane - s.lanePos) * Math.min(1, dt * 16);

        if (s.rollTimer > 0) s.rollTimer = Math.max(0, s.rollTimer - dt);
        if (s.boostTimer > 0) s.boostTimer = Math.max(0, s.boostTimer - dt);

        // Kick up subtle asphalt dust behind Sonic's shoes while grounded
        if (s.jumpY < 3) {
          s.dustTimer -= dt;
          if (s.dustTimer <= 0) {
            s.dustTimer = boostActive ? 0.04 : 0.08;
            const shRoad = getCameraShiftRoad(CITY_ESCAPE_ROAD, s.lanePos, 28);
            const fpt = projectRoadPoint(s.lanePos, 1, shRoad, activeCurve);
            spawnBurst(
              s.particles,
              fpt.x + (Math.random() - 0.5) * 14,
              fpt.y - 2,
              boostActive ? '#38BDF8' : '#E2E8F0',
              1,
              55
            );
          }
        }

        // Jump physics
        if (s.jumpY > 0 || s.vy > 0) {
          s.vy -= GRAVITY * dt;
          s.jumpY += s.vy * dt;
          if (s.jumpY <= 0) {
            s.jumpY = 0;
            s.vy = 0;
            s.jumpsLeft = 2;
          }
        }

        // Spawn obstacle waves far down the hill (always leaving at least one open lane!)
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const lanes: RunnerLane[] = [-1, 0, 1];
          const safeLane = lanes[Math.floor(Math.random() * 3)]!;
          const otherLanes = lanes.filter((l) => l !== safeLane);

          const pick = Math.random();
          let kind: EntityKind = 'taxi';
          if (pick < 0.24) kind = 'taxi';
          else if (pick < 0.36) kind = 'greenCar';
          else if (pick < 0.46) kind = 'redCar';
          else if (pick < 0.62) kind = 'barrier';
          else if (pick < 0.77) kind = 'overhead';
          else if (pick < 0.9) kind = 'crate';
          else kind = 'ramp';

          const spawnD = ROAD_D_FAR - 0.9;
          s.entities.push({
            id: s.nextId++,
            lane: otherLanes[0]!,
            d: spawnD,
            z: depthToScreenP(spawnD),
            kind,
            alt: 0,
            taken: false,
            speedFactor: kind === 'taxi' || kind === 'greenCar' || kind === 'redCar' ? 0.9 : 1,
          });

          if (s.elapsed > 4.5 && Math.random() > 0.46) {
            const k2: EntityKind = Math.random() > 0.45 ? 'barrier' : 'greenCar';
            const d2 = spawnD + 0.55;
            s.entities.push({
              id: s.nextId++,
              lane: otherLanes[1]!,
              d: d2,
              z: depthToScreenP(d2),
              kind: k2,
              alt: 0,
              taken: false,
              speedFactor: k2 === 'greenCar' ? 0.92 : 1,
            });
          }

          if (kind === 'ramp') {
            for (let i = 0; i < 4; i += 1) {
              const rd = Math.max(2.2, spawnD - 1.2 - i * 0.75);
              s.entities.push({
                id: s.nextId++,
                lane: otherLanes[0]!,
                d: rd,
                z: depthToScreenP(rd),
                kind: 'ring',
                alt: 78,
                taken: false,
                speedFactor: 1,
              });
            }
          } else if (Math.random() > 0.25) {
            for (let i = 0; i < 3; i += 1) {
              const rd = Math.max(2.0, spawnD - 0.5 - i * 0.85);
              s.entities.push({
                id: s.nextId++,
                lane: safeLane,
                d: rd,
                z: depthToScreenP(rd),
                kind: 'ring',
                alt: 0,
                taken: false,
                speedFactor: 1,
              });
            }
          }

          s.spawnTimer = Math.max(0.72, 1.38 - s.elapsed * 0.012);
        }

        // Advance entities in true 3D lockstep & evaluate collisions
        const scoreMult = getScoreMultiplier(boostActive, s.ringStreak);
        const activeRoad = getCameraShiftRoad(CITY_ESCAPE_ROAD, s.lanePos, 28);
        for (const e of s.entities) {
          if (e.taken) continue;
          const prevZ = e.z;
          e.d -= dStep * e.speedFactor;
          e.z = depthToScreenP(e.d);

          // Check both current z and midpoint sweep so fast near-plane passes never tunnel
          const midZ = (prevZ + e.z) * 0.5;
          let res = evaluateRunnerInteraction(
            s.lanePos,
            s.jumpY,
            s.rollTimer > 0,
            e.lane,
            e.z,
            clearanceFor(e.kind)
          );
          if (res === 'none' && prevZ < 1.0 && e.z >= 1.0) {
            res = evaluateRunnerInteraction(
              s.lanePos,
              s.jumpY,
              s.rollTimer > 0,
              e.lane,
              midZ,
              clearanceFor(e.kind)
            );
          }

          if (res === 'none') continue;
          const pt = projectRoadPoint(e.lane, Math.min(1, e.z), activeRoad, activeCurve);

          if (res === 'collect') {
            e.taken = true;
            s.rings += 1;
            s.ringStreak += 1;
            const bonus = 25 * scoreMult;
            s.score += bonus;
            spawnBurst(s.particles, pt.x, pt.y - 24 - e.alt * pt.scale, '#FDE047', 8, 140);
            playRetroSfx('ring', true, 0.38);
            if (s.rings % 10 === 0) {
              s.boostTimer = 4.2;
              addPopup(pt.x, pt.y - 76, 'SPEED BREAK!', '#38BDF8');
              playRetroSfx('emerald', true, 0.52);
            }
          } else if (res === 'ramp') {
            e.taken = true;
            s.vy = RAMP_VY;
            s.jumpsLeft = 2;
            s.score += 150 * scoreMult;
            s.shake = 0.25;
            spawnBurst(s.particles, pt.x, pt.y - 16, '#38BDF8', 14, 190);
            addPopup(pt.x, pt.y - 72, `TRICK! +${150 * scoreMult}`, '#FDE047');
            playRetroSfx('emerald', true, 0.48);
          } else if (res === 'smash') {
            e.taken = true;
            s.score += 60 * scoreMult;
            s.shake = 0.35;
            spawnBurst(s.particles, pt.x, pt.y - 24, '#D97706', 14, 210);
            addPopup(pt.x, pt.y - 54, `SMASH! +${60 * scoreMult}`, '#F59E0B');
            playRetroSfx('bumper', true, 0.35);
          } else if (res === 'hit') {
            if (s.boostTimer > 0) {
              e.taken = true;
              s.boostTimer = 0;
              s.shake = 0.55;
              spawnBurst(s.particles, pt.x, pt.y - 24, '#38BDF8', 18, 230);
              addPopup(pt.x, pt.y - 68, 'SHIELD BREAK', '#38BDF8');
              playRetroSfx('bumper', true, 0.5);
            } else {
              s.shake = 1;
              spawnBurst(s.particles, pt.x, pt.y - 28, '#DC2626', 22, 240);
              playRetroSfx('bumper', true, 0.65);
              phaseRef.current = 'over';
              const finalScore = Math.round(s.score);
              setPhase('over');
              setHudScore(finalScore);
              setHudRings(s.rings);
              setHudBoost(false);
              break;
            }
          }
        }

        s.entities = s.entities.filter((e) => !e.taken && e.d > screenPToDepth(1.18));

        if (phaseRef.current === 'playing') {
          s.score += dt * 28 * speedMult * scoreMult;
          const rounded = Math.round(s.score);
          const nowBoost = s.boostTimer > 0;
          if (rounded !== lastScoreUi || s.rings !== lastRingsUi || nowBoost !== lastBoostUi) {
            lastScoreUi = rounded;
            lastRingsUi = s.rings;
            lastBoostUi = nowBoost;
            setHudScore(rounded);
            setHudRings(s.rings);
            setHudBoost(nowBoost);
          }
        }
      }

      // Advance floating texts
      for (const pop of s.popups) {
        pop.life -= dt;
        pop.y -= 36 * dt;
      }
      s.popups = s.popups.filter((p) => p.life > 0);

      // ---------- DRAW TRUE MOVING 2.5D CITY ESCAPE WORLD ----------
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (s.shake > 0) {
        const amp = s.shake * s.shake * 7;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }

      const activeRoad = getCameraShiftRoad(CITY_ESCAPE_ROAD, s.lanePos, 28);
      const assets = assetsRef.current;

      // 1) Distant sunny sky & bay horizon slice with gentle camera parallax
      drawSkyHorizonSlice(
        ctx,
        assets?.images.cityEscapeBg,
        'city',
        activeRoad.horizonY,
        W,
        s.lanePos,
        activeCurve
      );

      // 2) Rushing downhill scanline asphalt, rumble curbs, sidewalks, trolley tracks & lane dashes
      drawMoving25DRoad(ctx, activeRoad, W, H, s.worldDist, 'city', activeCurve, boostActive);

      // Subtle horizon haze so far buildings emerge cleanly from the sunny bay vista
      const haze = ctx.createLinearGradient(0, activeRoad.horizonY - 4, 0, activeRoad.horizonY + 34);
      haze.addColorStop(0, 'rgba(186, 230, 253, 0.55)');
      haze.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, activeRoad.horizonY - 4, W, 38);

      // 3) Speed Break peripheral speed lines
      if (boostActive && phaseRef.current === 'playing') {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i += 1) {
          const angle = (i / 8) * Math.PI * 2 + s.elapsed * 2;
          const r1 = 190 + ((s.elapsed * 280 + i * 40) % 90);
          ctx.beginPath();
          ctx.moveTo(W / 2 + Math.cos(angle) * r1, H / 2 + Math.sin(angle) * r1 * 0.6);
          ctx.lineTo(W / 2 + Math.cos(angle) * (r1 + 75), H / 2 + Math.sin(angle) * (r1 + 75) * 0.6);
          ctx.stroke();
        }
      }

      // 4) Unified back-to-front painter's sort across roadside props AND lane entities
      type RenderItem =
        | { d: number; type: 'prop'; prop: RoadProp }
        | { d: number; type: 'entity'; entity: RoadEntity };

      const queue: RenderItem[] = [];
      for (const prop of s.props) queue.push({ d: prop.d, type: 'prop', prop });
      for (const entity of s.entities) queue.push({ d: entity.d, type: 'entity', entity });
      queue.sort((a, b) => b.d - a.d);

      const drawEntity = (e: RoadEntity) => {
        const pt = projectRoadPoint(e.lane, e.z, activeRoad, activeCurve);
        const sc = Math.max(0.1, pt.scale);
        if (e.kind === 'ring') {
          ctx.fillStyle = 'rgba(11, 18, 32, 0.25)';
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 1, 11 * sc, Math.max(1.5, 3 * sc), 0, 0, Math.PI * 2);
          ctx.fill();
          drawGoldRing(ctx, pt.x, pt.y - 26 * sc - e.alt * sc, 15 * sc, s.elapsed * 6 + e.id);
        } else if (e.kind === 'taxi') {
          draw16BitCar(ctx, pt.x, pt.y, sc, '#FACC15', '#CA8A04', '#FEF08A', true);
        } else if (e.kind === 'greenCar') {
          draw16BitCar(ctx, pt.x, pt.y, sc, '#22C55E', '#15803D', '#86EFAC', false);
        } else if (e.kind === 'redCar') {
          draw16BitCar(ctx, pt.x, pt.y, sc, '#EF4444', '#B91C1C', '#FCA5A5', false);
        } else if (e.kind === 'barrier') {
          draw16BitBarrier(ctx, pt.x, pt.y, sc, s.elapsed);
        } else if (e.kind === 'overhead') {
          draw16BitOverhead(ctx, pt.x, pt.y, sc);
        } else if (e.kind === 'crate') {
          draw16BitCrate(ctx, pt.x, pt.y, sc);
        } else if (e.kind === 'ramp') {
          draw16BitRamp(ctx, pt.x, pt.y, sc, s.elapsed);
        }
      };

      // Draw everything further than Sonic (d >= 1.0)
      for (const item of queue) {
        if (item.d < 1.0) continue;
        if (item.type === 'prop') drawRoadProp(ctx, item.prop, activeRoad, activeCurve, s.elapsed);
        else drawEntity(item.entity);
      }

      // 5) Draw Sonic grounded directly on the moving asphalt trapezoid
      const playerPt = projectRoadPoint(s.lanePos, 1, activeRoad, activeCurve);
      const tilt = s.lane - s.lanePos;
      const airRatio = Math.max(0.32, 1 - s.jumpY / 210);
      ctx.fillStyle = 'rgba(11, 18, 32, 0.42)';
      ctx.beginPath();
      ctx.ellipse(playerPt.x, playerPt.y + 1, 25 * airRatio, 6.5 * airRatio, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawY = playerPt.y - s.jumpY;
      if (s.jumpY > 8 || boostActive) {
        draw16BitHoverboard(ctx, playerPt.x, drawY - 4, tilt, boostActive);
      }

      if (boostActive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(playerPt.x, drawY - 30, 34 + Math.sin(s.elapsed * 24) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (assets) {
        const rolling = s.rollTimer > 0 && s.jumpY < 8;
        const airborne = s.jumpY > 8;
        const isOver = phaseRef.current === 'over';
        const lean = Math.max(-0.22, Math.min(0.22, tilt * 0.28));

        ctx.save();
        ctx.translate(playerPt.x, drawY - (airborne ? 8 : 0));
        ctx.rotate(lean);

        if (airborne) {
          drawSpriteFrame(ctx, assets, 'sonic3dBackSpin', s.elapsed * 20, 0, 0, 0.68, 'right');
        } else if (rolling) {
          drawSpriteFrame(ctx, assets, 'sonic3dBackIdle', 1, 0, 2, 0.68, 'right');
        } else if (isOver) {
          drawSpriteFrame(ctx, assets, 'sonic3dBackIdle', 0, 0, 0, 0.68, 'right');
        } else {
          drawSpriteFrame(
            ctx,
            assets,
            'sonic3dBackRun',
            s.elapsed * (boostActive ? 18 : 13),
            0,
            2,
            0.7,
            'right'
          );
        }
        ctx.restore();
      }

      // Foreground props & passing entities rushing past the bottom of the screen (d < 1.0)
      for (const item of queue) {
        if (item.d >= 1.0) continue;
        if (item.type === 'prop') drawRoadProp(ctx, item.prop, activeRoad, activeCurve, s.elapsed);
        else drawEntity(item.entity);
      }

      updateAndDrawParticles(ctx, s.particles, dt, 340);

      // Floating pixel score popups
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const pop of s.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.4));
        ctx.fillStyle = '#0B1220';
        ctx.fillText(pop.text, pop.x + 2, pop.y + 2);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (idleTimerId) window.clearTimeout(idleTimerId);
    };
  }, [inViewRef]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'playing') return;
    swipeRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'playing' || !swipeRef.current) return;
    const dx = e.clientX - swipeRef.current.x;
    const dy = e.clientY - swipeRef.current.y;
    swipeRef.current = null;
    if (Math.hypot(dx, dy) > 22) {
      if (Math.abs(dx) > Math.abs(dy)) shiftLane(dx > 0 ? 1 : -1);
      else if (dy < 0) triggerJump();
      else triggerRoll();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    if (rx < 0.33) shiftLane(-1);
    else if (rx > 0.67) shiftLane(1);
    else triggerJump();
  };

  return (
    <div className="space-y-4">
      {/* Compact HUD strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Score</span>
            <strong className="text-[#0B1220] text-lg">{hudScore}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Rings</span>
            <strong className="text-amber-600 text-lg">{hudRings}</strong>
          </span>
          {hudBoost && (
            <span className="text-xs font-bold text-[#0052CC]">2× SPEED BREAK</span>
          )}
        </div>
        {phase === 'playing' && (
          <button
            type="button"
            onClick={resetAndStart}
            className="px-4 py-1.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Restart
          </button>
        )}
      </div>

      {/* Playfield */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-sky-200 select-none min-h-[225px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={handleCanvasPointerUp}
          className="w-full h-auto block cursor-pointer touch-none pixel-art"
          data-testid="canvas-ring-dash"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/58 p-3 sm:p-4 text-center text-white">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-amber-300 mb-0.5 sm:mb-1">
              16-Bit Isometric Street Runner
            </p>
            <p className="font-display text-xl sm:text-3xl md:text-4xl font-extrabold drop-shadow-sm leading-tight">
              Ring Dash: City Escape
            </p>
            <p className="text-xs sm:text-sm text-slate-100 mt-1 sm:mt-1.5 mb-3 sm:mb-5 max-w-md leading-snug">
              Weave 3 downhill lanes, jump taxis, roll under beams, smash crates, and hit boost ramps.
            </p>
            <button
              type="button"
              onClick={resetAndStart}
              data-start="true"
              className="px-5 py-2 sm:px-7 sm:py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors shadow-md"
            >
              Drop In
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/76 p-3 sm:p-4 text-center text-white">
            <p className="font-display text-2xl sm:text-3xl font-extrabold">Run Complete</p>
            <p className="font-mono tabular-nums text-xs sm:text-sm text-slate-200 mt-1 mb-3 sm:mb-4">
              {hudScore} pts · {hudRings} rings
            </p>
            <button
              type="button"
              onClick={resetAndStart}
              data-start="true"
              className="px-5 py-2 sm:px-7 sm:py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      {/* Crisp touch / click controls */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => shiftLane(-1)}
          disabled={phase !== 'playing'}
          aria-label="Move left lane"
          className="px-3.5 sm:px-4 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center gap-1.5 text-xs font-medium text-[#0B1220] cursor-pointer disabled:opacity-40"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Left</span>
        </button>
        <button
          type="button"
          onClick={triggerJump}
          disabled={phase !== 'playing'}
          aria-label="Jump"
          className="px-4 h-11 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
        >
          <ArrowUp className="w-3.5 h-3.5" />
          <span>Jump</span>
        </button>
        <button
          type="button"
          onClick={triggerRoll}
          disabled={phase !== 'playing'}
          aria-label="Roll"
          className="px-4 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center gap-1.5 text-xs font-medium text-[#0B1220] cursor-pointer disabled:opacity-40"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          <span>Roll</span>
        </button>
        <button
          type="button"
          onClick={() => shiftLane(1)}
          disabled={phase !== 'playing'}
          aria-label="Move right lane"
          className="px-3.5 sm:px-4 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center gap-1.5 text-xs font-medium text-[#0B1220] cursor-pointer disabled:opacity-40"
        >
          <span>Right</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
