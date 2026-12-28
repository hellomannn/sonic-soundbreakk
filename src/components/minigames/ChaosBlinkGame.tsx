import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Zap } from 'lucide-react';
import { playRetroSfx } from '../../audio/retroSfx';
import { useCanvasInView } from '../../hooks/useCanvasInView';
import {
  ROAD_D_FAR,
  SHADOW_HIGHWAY_ROAD,
  clampLane,
  depthToScreenP,
  getCameraShiftRoad,
  projectRoadPoint,
  screenPToDepth,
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

interface HighwayEntity {
  lane: RunnerLane;
  d: number; // true 3D camera distance (~11.76 horizon -> 1.0 player)
  z: number; // projected screen depth p
  kind: 'beam' | 'barricade' | 'ring';
  taken: boolean;
}

const W = 720;
const H = 405;

export function ChaosBlinkGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inViewRef = useCanvasInView(canvasRef);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hudScore, setHudScore] = useState(0);
  const [hudBlinkReady, setHudBlinkReady] = useState(true);

  const stateRef = useRef({
    lane: 0 as RunnerLane,
    lanePos: 0,
    blinkTimer: 0,
    blinkCooldown: 0,
    elapsed: 0,
    worldDist: 0,
    curvePhase: 0,
    dustTimer: 0,
    score: 0,
    spawnTimer: 0.65,
    shake: 0,
    props: createInitialRoadProps('shadow', 14) as RoadProp[],
    entities: [] as HighwayEntity[],
    afterimages: [] as Array<{ lanePos: number; alpha: number }>,
    particles: createParticlePool(80),
  });

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.lane = 0;
    s.lanePos = 0;
    s.blinkTimer = 0;
    s.blinkCooldown = 0;
    s.elapsed = 0;
    s.worldDist = 0;
    s.curvePhase = 0;
    s.dustTimer = 0;
    s.score = 0;
    s.spawnTimer = 0.55;
    s.shake = 0;
    s.props = createInitialRoadProps('shadow', 14);
    s.entities = [];
    s.afterimages = [];
    s.particles.forEach((p) => (p.active = false));

    // Seed starter rings & distant beam right on launch
    for (let i = 0; i < 3; i += 1) {
      const rd = 5.6 - i * 0.9;
      s.entities.push({ lane: 0, d: rd, z: depthToScreenP(rd), kind: 'ring', taken: false });
    }
    const bd = 5.0;
    s.entities.push({ lane: 1, d: bd, z: depthToScreenP(bd), kind: 'beam', taken: false });
    phaseRef.current = 'playing';
    setPhase('playing');
    setHudScore(0);
    setHudBlinkReady(true);
    playRetroSfx('spindash', true, 0.45);
  }, []);

  const triggerBlink = useCallback(() => {
    const s = stateRef.current;
    if (phaseRef.current !== 'playing') return;
    if (s.blinkCooldown > 0) return;
    s.blinkTimer = 0.48;
    s.blinkCooldown = 1.6;
    s.afterimages.push({ lanePos: s.lanePos, alpha: 0.9 });
    const pt = projectRoadPoint(s.lanePos, 1, SHADOW_HIGHWAY_ROAD);
    spawnBurst(s.particles, pt.x, pt.y - 30, '#DC2626', 14, 180);
    playRetroSfx('spindash', true, 0.48);
    setHudBlinkReady(false);
  }, []);

  const shiftLane = useCallback((dir: -1 | 1) => {
    if (phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    const next = clampLane(s.lane + dir);
    if (next !== s.lane) {
      s.afterimages.push({ lanePos: s.lanePos, alpha: 0.65 });
      s.lane = next;
      playRetroSfx('select', true, 0.28);
    }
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
        if (!e.repeat) triggerBlink();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shiftLane, triggerBlink]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let idleTimerId = 0;
    let hasDrawnInitial = false;
    let lastTime = performance.now();
    let lastScore = -1;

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
      s.shake = Math.max(0, s.shake - dt * 3.5);

      const speedMult = Math.min(1.9, 1 + s.elapsed * 0.018);
      const baseDSpeed = 3.45 * speedMult;
      const activeCurve = Math.sin(s.curvePhase) * 38;

      if (phaseRef.current === 'title') {
        const dStep = dt * 1.95;
        s.worldDist += dStep * ROAD_BAND_FREQ;
        s.curvePhase += dt * 0.35;
        advanceRoadProps(s.props, dStep, 'shadow');
      } else if (phaseRef.current === 'playing') {
        const dStep = dt * baseDSpeed;
        s.worldDist += dStep * ROAD_BAND_FREQ;
        s.curvePhase += dt * 0.44;
        advanceRoadProps(s.props, dStep, 'shadow');
        s.lanePos += (s.lane - s.lanePos) * Math.min(1, dt * 16);

        if (s.blinkTimer > 0) s.blinkTimer = Math.max(0, s.blinkTimer - dt);
        if (s.blinkCooldown > 0) {
          const prev = s.blinkCooldown;
          s.blinkCooldown = Math.max(0, s.blinkCooldown - dt);
          if (prev > 0 && s.blinkCooldown === 0) setHudBlinkReady(true);
        }

        // Hover-skate sparks kicking off the moving night highway
        s.dustTimer -= dt;
        if (s.dustTimer <= 0) {
          s.dustTimer = s.blinkTimer > 0 ? 0.03 : 0.07;
          const shRoad = getCameraShiftRoad(SHADOW_HIGHWAY_ROAD, s.lanePos, 28);
          const fpt = projectRoadPoint(s.lanePos, 1, shRoad, activeCurve);
          spawnBurst(
            s.particles,
            fpt.x + (Math.random() - 0.5) * 14,
            fpt.y - 2,
            s.blinkTimer > 0 ? '#FCA5A5' : '#DC2626',
            1,
            60
          );
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const lanes: RunnerLane[] = [-1, 0, 1];
          const safeLane = lanes[Math.floor(Math.random() * 3)];
          const spawnD = ROAD_D_FAR - 0.9;
          for (const l of lanes) {
            if (l === safeLane) {
              if (Math.random() > 0.25) {
                const d1 = spawnD;
                const d2 = spawnD - 0.9;
                s.entities.push({ lane: l, d: d1, z: depthToScreenP(d1), kind: 'ring', taken: false });
                s.entities.push({ lane: l, d: d2, z: depthToScreenP(d2), kind: 'ring', taken: false });
              }
            } else if (Math.random() > 0.24) {
              s.entities.push({
                lane: l,
                d: spawnD,
                z: depthToScreenP(spawnD),
                kind: Math.random() > 0.45 ? 'beam' : 'barricade',
                taken: false,
              });
            }
          }
          s.spawnTimer = Math.max(0.65, 1.24 - s.elapsed * 0.012);
        }

        const activeRoad = getCameraShiftRoad(SHADOW_HIGHWAY_ROAD, s.lanePos, 28);
        for (const h of s.entities) {
          if (h.taken) continue;
          const prevZ = h.z;
          h.d -= dStep;
          h.z = depthToScreenP(h.d);
          const sweptHit = prevZ < 1.0 && h.z >= 1.0;
          if (!sweptHit && (h.z < 0.89 || h.z > 1.09)) continue;
          const dist = Math.abs(s.lanePos - h.lane);
          if (dist > (h.kind === 'ring' ? 0.54 : 0.4)) continue;

          const pt = projectRoadPoint(h.lane, Math.min(1, h.z), activeRoad, activeCurve);
          if (h.kind === 'ring') {
            h.taken = true;
            s.score += 35;
            spawnBurst(s.particles, pt.x, pt.y - 26, '#F59E0B', 8, 130);
            playRetroSfx('ring', true, 0.38);
          } else if (s.blinkTimer > 0) {
            h.taken = true;
            s.score += 50;
            spawnBurst(s.particles, pt.x, pt.y - 28, '#DC2626', 12, 175);
            playRetroSfx('emerald', true, 0.32);
          } else {
            s.shake = 1;
            spawnBurst(s.particles, pt.x, pt.y - 28, '#DC2626', 20, 230);
            playRetroSfx('bumper', true, 0.65);
            phaseRef.current = 'over';
            const final = Math.round(s.score);
            setPhase('over');
            setHudScore(final);
            break;
          }
        }
        s.entities = s.entities.filter((h) => !h.taken && h.d > screenPToDepth(1.18));

        if (phaseRef.current === 'playing') {
          s.score += dt * 22 * speedMult;
          const r = Math.round(s.score);
          if (r !== lastScore) {
            lastScore = r;
            setHudScore(r);
          }
        }
      }

      s.afterimages.forEach((a) => (a.alpha -= dt * 3));
      s.afterimages = s.afterimages.filter((a) => a.alpha > 0.04);

      // ---------- DRAW TRUE MOVING 2.5D SHADOW NIGHT HIGHWAY ----------
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (s.shake > 0) {
        const amp = s.shake * s.shake * 7;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }

      const activeRoad = getCameraShiftRoad(SHADOW_HIGHWAY_ROAD, s.lanePos, 28);
      const assets = assetsRef.current;

      // 1) Distant crimson sunset & bay skyline slice with subtle parallax
      drawSkyHorizonSlice(
        ctx,
        assets?.images.shadowCityBg,
        'shadow',
        activeRoad.horizonY,
        W,
        s.lanePos,
        activeCurve
      );

      // 2) Moving 2.5D night highway asphalt, crimson curbs, energy rails & lane dashes
      drawMoving25DRoad(ctx, activeRoad, W, H, s.worldDist, 'shadow', activeCurve, s.blinkTimer > 0);

      // Subtle crimson horizon glow mist
      const haze = ctx.createLinearGradient(0, activeRoad.horizonY - 6, 0, activeRoad.horizonY + 38);
      haze.addColorStop(0, 'rgba(153, 27, 27, 0.55)');
      haze.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, activeRoad.horizonY - 6, W, 44);

      // 3) Unified back-to-front painter's sort across skyscrapers, arches & lane entities
      type RenderItem =
        | { d: number; type: 'prop'; prop: RoadProp }
        | { d: number; type: 'entity'; entity: HighwayEntity };

      const queue: RenderItem[] = [];
      for (const prop of s.props) queue.push({ d: prop.d, type: 'prop', prop });
      for (const entity of s.entities) queue.push({ d: entity.d, type: 'entity', entity });
      queue.sort((a, b) => b.d - a.d);

      const drawEntity = (h: HighwayEntity) => {
        const pt = projectRoadPoint(h.lane, h.z, activeRoad, activeCurve);
        const sc = Math.max(0.1, pt.scale);
        if (h.kind === 'ring') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 1, 11 * sc, Math.max(1.5, 3 * sc), 0, 0, Math.PI * 2);
          ctx.fill();
          drawGoldRing(ctx, pt.x, pt.y - 26 * sc, 15 * sc, s.elapsed * 6 + h.d * 2);
        } else if (h.kind === 'beam') {
          const w = 96 * sc;
          const bh = 46 * sc;
          ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
          ctx.fillRect(pt.x - w / 2 - 4 * sc, pt.y - bh - 4 * sc, w + 8 * sc, bh + 8 * sc);
          // Ground reflection glow right onto moving asphalt
          ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
          ctx.fillRect(pt.x - w / 2, pt.y - 2 * sc, w, 7 * sc);
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(pt.x - w / 2, pt.y - bh, w, bh);
          ctx.fillStyle = '#FECACA';
          ctx.fillRect(pt.x - w / 2 + 8 * sc, pt.y - bh + 8 * sc, w - 16 * sc, 10 * sc);
          ctx.strokeStyle = '#0B1220';
          ctx.lineWidth = Math.max(1, 2 * sc);
          ctx.strokeRect(pt.x - w / 2, pt.y - bh, w, bh);
        } else {
          const w = 88 * sc;
          const bh = 38 * sc;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.fillRect(pt.x - w / 2 + 2 * sc, pt.y - 2 * sc, w - 4 * sc, 7 * sc);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(pt.x - w / 2, pt.y - bh, w, bh);
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(pt.x - w / 2, pt.y - bh, w, 9 * sc);
          ctx.fillStyle = '#F8FAFC';
          for (let i = 0; i < 4; i += 1) {
            ctx.fillRect(pt.x - w / 2 + 8 * sc + i * 20 * sc, pt.y - bh + 16 * sc, 10 * sc, 10 * sc);
          }
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = Math.max(1, 2 * sc);
          ctx.strokeRect(pt.x - w / 2, pt.y - bh, w, bh);
        }
      };

      for (const item of queue) {
        if (item.d < 1.0) continue;
        if (item.type === 'prop') drawRoadProp(ctx, item.prop, activeRoad, activeCurve, s.elapsed);
        else drawEntity(item.entity);
      }

      // 4) Grounded Shadow on moving asphalt
      const playerPt = projectRoadPoint(s.lanePos, 1, activeRoad, activeCurve);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.ellipse(playerPt.x, playerPt.y + 1, 25, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (assets) {
        const tilt = s.lane - s.lanePos;
        for (const a of s.afterimages) {
          const apt = projectRoadPoint(a.lanePos, 1, activeRoad, activeCurve);
          drawSpriteFrame(
            ctx,
            assets,
            'shadow3dBackDash',
            1,
            apt.x,
            apt.y,
            1.58,
            'right',
            1,
            1,
            a.alpha * 0.58
          );
        }
        if (s.blinkTimer > 0) {
          drawSpriteFrame(
            ctx,
            assets,
            'shadow3dBackDash',
            s.elapsed * 16,
            playerPt.x,
            playerPt.y,
            1.58,
            'right',
            1,
            1,
            0.88
          );
        } else if (phaseRef.current !== 'playing') {
          drawSpriteFrame(ctx, assets, 'shadow3dBackIdle', s.elapsed * 4, playerPt.x, playerPt.y + 1, 1.66, 'right');
        } else if (Math.abs(tilt) > 0.1) {
          drawSpriteFrame(
            ctx,
            assets,
            'shadow3dBackLean',
            tilt < 0 ? 0 : 1,
            playerPt.x,
            playerPt.y + 1,
            1.68,
            'right'
          );
        } else {
          drawSpriteFrame(
            ctx,
            assets,
            'shadow3dBackRun',
            s.elapsed * 10,
            playerPt.x,
            playerPt.y + 1,
            1.68,
            'right'
          );
        }
      }

      for (const item of queue) {
        if (item.d >= 1.0) continue;
        if (item.type === 'prop') drawRoadProp(ctx, item.prop, activeRoad, activeCurve, s.elapsed);
        else drawEntity(item.entity);
      }

      updateAndDrawParticles(ctx, s.particles, dt, 140);
      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (idleTimerId) window.clearTimeout(idleTimerId);
    };
  }, [inViewRef]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Score</span>
            <strong className="text-[#0B1220] text-lg">{hudScore}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Blink</span>
            <strong className={hudBlinkReady ? 'text-[#DC2626] text-sm' : 'text-slate-400 text-sm'}>
              {hudBlinkReady ? 'Ready' : 'Charging'}
            </strong>
          </span>
        </div>
        {phase === 'playing' && (
          <button
            type="button"
            onClick={startGame}
            className="px-4 py-1.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Restart
          </button>
        )}
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#0B1220] select-none min-h-[225px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            if (phaseRef.current !== 'playing') return;
            swipeRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            if (phaseRef.current !== 'playing' || !swipeRef.current) return;
            const dx = e.clientX - swipeRef.current.x;
            const dy = e.clientY - swipeRef.current.y;
            swipeRef.current = null;
            if (Math.hypot(dx, dy) > 22) {
              if (Math.abs(dx) > Math.abs(dy)) shiftLane(dx > 0 ? 1 : -1);
              else if (dy < 0) triggerBlink();
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const rx = (e.clientX - rect.left) / rect.width;
            if (rx < 0.34) shiftLane(-1);
            else if (rx > 0.66) shiftLane(1);
            else triggerBlink();
          }}
          className="w-full h-auto block cursor-pointer touch-none pixel-art"
          data-testid="canvas-chaos-blink"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/55 p-3 sm:p-4 text-center text-white">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-red-400 mb-0.5 sm:mb-1">
              16-Bit Isometric Night Highway
            </p>
            <p className="font-display text-xl sm:text-3xl md:text-4xl font-extrabold leading-tight">
              Chaos Blink
            </p>
            <p className="text-xs sm:text-sm text-slate-200 mt-1 sm:mt-1.5 mb-3 sm:mb-5 max-w-md leading-snug">
              Weave 3 highway lanes and press Space or Blink to phase straight through crimson beams.
            </p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-7 sm:py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Start Run
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/80 p-3 sm:p-4 text-center text-white">
            <p className="font-display text-2xl sm:text-3xl font-extrabold">Beam Hit</p>
            <p className="font-mono tabular-nums text-xs sm:text-sm text-slate-200 mt-1 mb-3 sm:mb-4">{hudScore} pts</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-7 sm:py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => shiftLane(-1)}
          disabled={phase !== 'playing'}
          aria-label="Move left lane"
          className="px-4 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center gap-1.5 text-xs font-medium text-[#0B1220] cursor-pointer disabled:opacity-40"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Left</span>
        </button>
        <button
          type="button"
          onClick={triggerBlink}
          disabled={phase !== 'playing'}
          aria-label="Chaos Blink"
          className="px-5 h-11 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Blink</span>
        </button>
        <button
          type="button"
          onClick={() => shiftLane(1)}
          disabled={phase !== 'playing'}
          aria-label="Move right lane"
          className="px-4 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center gap-1.5 text-xs font-medium text-[#0B1220] cursor-pointer disabled:opacity-40"
        >
          <span>Right</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
