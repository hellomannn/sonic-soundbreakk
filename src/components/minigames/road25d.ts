import {
  ROAD_D_FAR,
  depthToScreenP,
  projectRoadPoint,
  screenPToDepth,
  type PerspectiveRoad,
} from '../../utils/cityEscapeMath';

export type RoadTheme = 'city' | 'shadow';

export interface RoadProp {
  id: number;
  side: -1 | 1;
  d: number; // true 3D depth (1 = player plane, ~11.76 = horizon)
  kind: 'building' | 'tree' | 'lamp' | 'tower' | 'arch';
  variant: number;
}

/**
 * Spatial frequency of alternating asphalt stripes in world depth units.
 * Stripes, curbs, trolley ties, lane dashes, props, and obstacles ALL advance at `dSpeed`
 * so everything is mathematically locked together with zero sliding.
 */
export const ROAD_BAND_FREQ = 1.45;

export function createInitialRoadProps(theme: RoadTheme, countPairs = 14): RoadProp[] {
  const props: RoadProp[] = [];
  let id = 1;
  const maxD = ROAD_D_FAR - 0.35;
  const minD = 0.72;
  const step = (maxD - minD) / countPairs;

  for (let i = 0; i < countPairs; i += 1) {
    const d = minD + i * step;
    for (const side of [-1, 1] as const) {
      if (theme === 'city') {
        // Alternate Victorian townhouses with sidewalk trees & streetlamps
        const isBuildingSlot = i % 2 === 0;
        props.push({
          id: id++,
          side,
          d,
          kind: isBuildingSlot ? 'building' : 'tree',
          variant: (i * 3 + (side === 1 ? 1 : 0)) % 6,
        });
        if (i % 3 === 1) {
          props.push({
            id: id++,
            side,
            d: d + step * 0.45,
            kind: 'lamp',
            variant: 0,
          });
        }
      } else {
        // Towering obsidian skyscrapers + occasional overhead crimson highway arches
        props.push({
          id: id++,
          side,
          d,
          kind: 'tower',
          variant: (i * 5 + (side === 1 ? 2 : 0)) % 6,
        });
        if (side === -1 && i % 4 === 2) {
          props.push({
            id: id++,
            side: -1,
            d: d + step * 0.3,
            kind: 'arch',
            variant: i % 2,
          });
        }
      }
    }
  }
  return props;
}

export function advanceRoadProps(
  props: RoadProp[],
  dStep: number,
  _theme: RoadTheme
): void {
  const minD = 0.62;
  const maxD = ROAD_D_FAR - 0.35;
  const span = maxD - minD;

  for (const p of props) {
    p.d -= dStep;
    while (p.d < minD) {
      p.d += span;
      p.variant = (p.variant + 1) % 6;
    }
  }
}

/**
 * Draws ONLY the distant sky/bay/horizon slice of the 16-bit pixel art backdrop
 * with gentle horizontal parallax — keeping foreground street space 100% live 2.5D.
 */
export function drawSkyHorizonSlice(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  theme: RoadTheme,
  horizonY: number,
  W: number,
  lanePos: number,
  curveStrength: number
): void {
  const pad = 28;
  const shiftX = Math.max(-pad, Math.min(pad, -lanePos * 16 - curveStrength * 0.25));

  if (theme === 'city') {
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 8);
    grad.addColorStop(0, '#38BDF8');
    grad.addColorStop(0.55, '#7DD3FC');
    grad.addColorStop(1, '#BAE6FD');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, horizonY + 8);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 8);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.62, '#0F172A');
    grad.addColorStop(0.88, '#450A0A');
    grad.addColorStop(1, '#991B1B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, horizonY + 8);
  }

  if (!img) return;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  if (theme === 'city') {
    // Pure sunny sky, white clouds, distant bay water & hills (zero foreground roofs)
    const sx = iw * 0.46;
    const sw = iw * 0.27;
    const sy = 0;
    const sh = ih * 0.205;
    ctx.drawImage(img, sx, sy, sw, sh, -pad + shiftX, 0, W + pad * 2, horizonY + 8);
  } else {
    // Pure glowing crimson sunset horizon over bay with distant tiny skyline
    const sx = iw * 0.34;
    const sw = iw * 0.32;
    const sy = ih * 0.16;
    const sh = ih * 0.3;
    ctx.drawImage(img, sx, sy, sw, sh, -pad + shiftX, 0, W + pad * 2, horizonY + 8);
  }
}

/**
 * Renders a true Sega OutRun-style scanline 2.5D rushing downhill road surface.
 * Alternating asphalt strips, curbs, sidewalks, double trolley rails with cross-ties
 * (City Escape), or glowing deck seams & neon side rails (Shadow Night Highway)
 * stream smoothly downward toward the bottom of the canvas every frame.
 */
export function drawMoving25DRoad(
  ctx: CanvasRenderingContext2D,
  road: PerspectiveRoad,
  W: number,
  H: number,
  worldDist: number,
  theme: RoadTheme,
  curveStrength: number,
  boostActive: boolean
): void {
  const startY = Math.floor(road.horizonY);
  const roadSpanY = Math.max(1, road.bottomY - road.horizonY);
  const stripH = 4;

  for (let y = startY; y < H; y += stripH) {
    const p = (y - road.horizonY) / roadSpanY;
    const d = screenPToDepth(p);
    const band = Math.floor(d * ROAD_BAND_FREQ + worldDist);
    const alt = ((band % 2) + 2) % 2 === 0;
    const pt = projectRoadPoint(0, p, road, curveStrength);
    const cx = pt.roadCenterX;
    const hw = pt.roadHalfW;
    const curbW = Math.max(2, hw * 0.085);
    const sidewalkW = Math.max(6, hw * 0.72);
    const rowH = stripH + 0.5;

    if (theme === 'city') {
      // Sunlit outer urban block terraces (replacing plain grass)
      ctx.fillStyle = alt ? '#64748B' : '#475569';
      ctx.fillRect(0, y, W, rowH);

      // Wide concrete sidewalks & landscaped planter edge
      ctx.fillStyle = alt ? '#E2E8F0' : '#CBD5E1';
      ctx.fillRect(cx - hw - curbW - sidewalkW, y, sidewalkW + curbW, rowH);
      ctx.fillRect(cx + hw, y, sidewalkW + curbW, rowH);
      const grassW = Math.max(2, hw * 0.14);
      ctx.fillStyle = alt ? '#22C55E' : '#16A34A';
      ctx.fillRect(cx - hw - curbW - sidewalkW - grassW, y, grassW, rowH);
      ctx.fillRect(cx + hw + curbW + sidewalkW, y, grassW, rowH);

      // Classic red / white perspective rumble curbs
      ctx.fillStyle = alt ? '#DC2626' : '#F8FAFC';
      ctx.fillRect(cx - hw - curbW, y, curbW, rowH);
      ctx.fillRect(cx + hw, y, curbW, rowH);

      // Rushing downhill asphalt bands
      ctx.fillStyle = alt ? '#64748B' : '#475569';
      ctx.fillRect(cx - hw, y, hw * 2, rowH);

      // Dark outer asphalt edge lines
      const edgeW = Math.max(1, hw * 0.02);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - hw, y, edgeW, rowH);
      ctx.fillRect(cx + hw - edgeW, y, edgeW, rowH);

      // Crisp dashed white lane dividers separating lanes (-1 | 0 | +1)
      if (alt) {
        const dashW = Math.max(1.5, hw * 0.032);
        ctx.fillStyle = boostActive ? '#E0F2FE' : '#F8FAFC';
        ctx.fillRect(cx - hw * 0.34 - dashW / 2, y, dashW, rowH);
        ctx.fillRect(cx + hw * 0.34 - dashW / 2, y, dashW, rowH);
      }

      // Iconic City Escape center steel trolley tracks with rushing wooden cross-ties
      const railOffset = hw * 0.1;
      const railW = Math.max(1, hw * 0.018);
      if (!alt && hw > 38) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx - railOffset - railW, y, railOffset * 2 + railW * 2, rowH);
      }
      ctx.fillStyle = boostActive ? '#38BDF8' : '#E2E8F0';
      ctx.fillRect(cx - railOffset - railW / 2, y, railW, rowH);
      ctx.fillRect(cx + railOffset - railW / 2, y, railW, rowH);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - railOffset * 0.36 - railW / 2, y, railW, rowH);
      ctx.fillRect(cx + railOffset * 0.36 - railW / 2, y, railW, rowH);
    } else {
      // Dark night city abyss / elevated highway shoulders
      ctx.fillStyle = alt ? '#020617' : '#0B1220';
      ctx.fillRect(0, y, W, rowH);

      // Elevated side steel deck shoulders
      ctx.fillStyle = alt ? '#1E293B' : '#0F172A';
      ctx.fillRect(cx - hw - curbW - sidewalkW * 0.8, y, sidewalkW * 0.8 + curbW, rowH);
      ctx.fillRect(cx + hw, y, sidewalkW * 0.8 + curbW, rowH);

      // Glowing crimson / dark slate highway rumble curbs
      ctx.fillStyle = alt ? '#DC2626' : '#334155';
      ctx.fillRect(cx - hw - curbW, y, curbW, rowH);
      ctx.fillRect(cx + hw, y, curbW, rowH);

      // Rushing night asphalt deck
      ctx.fillStyle = alt ? '#1E293B' : '#111827';
      ctx.fillRect(cx - hw, y, hw * 2, rowH);

      // Horizontal glowing blue-steel deck joint seam every alternate strip
      if (alt && hw > 40) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(cx - hw, y, hw * 2, rowH);
      }

      // Dashed crimson/rose lane dividers separating lanes (-1 | 0 | +1)
      if (alt) {
        const dashW = Math.max(1.5, hw * 0.032);
        ctx.fillStyle = '#F87171';
        ctx.fillRect(cx - hw * 0.34 - dashW / 2, y, dashW, rowH);
        ctx.fillRect(cx + hw * 0.34 - dashW / 2, y, dashW, rowH);
      }

      // Double center highway energy rails
      const railW = Math.max(1, hw * 0.016);
      ctx.fillStyle = alt ? '#EF4444' : '#7F1D1D';
      ctx.fillRect(cx - hw * 0.06 - railW / 2, y, railW, rowH);
      ctx.fillRect(cx + hw * 0.06 - railW / 2, y, railW, rowH);
    }
  }
}

const CITY_PALETTES = [
  { wall: '#FEF3C7', shade: '#D97706', trim: '#92400E', awning: '#DC2626' }, // warm cream / red awning
  { wall: '#CCFBF1', shade: '#0F766E', trim: '#115E59', awning: '#F97316' }, // teal Victorian / orange awning
  { wall: '#E0E7FF', shade: '#3730A3', trim: '#1E1B4B', awning: '#0052CC' }, // slate indigo / cobalt awning
  { wall: '#FFE4E6', shade: '#9F1239', trim: '#4C0519', awning: '#15803D' }, // terracotta rose / green awning
  { wall: '#F1F5F9', shade: '#475569', trim: '#1E293B', awning: '#EAB308' }, // crisp stone / yellow awning
  { wall: '#FDE68A', shade: '#B45309', trim: '#78350F', awning: '#0284C7' }, // golden stucco / sky awning
];

const TOWER_PALETTES = [
  { body: '#0F172A', edge: '#DC2626', winA: '#EF4444', winB: '#38BDF8' },
  { body: '#111827', edge: '#1D4ED8', winA: '#60A5FA', winB: '#93C5FD' },
  { body: '#1E1B4B', edge: '#B91C1C', winA: '#F87171', winB: '#818CF8' },
  { body: '#0B1220', edge: '#DC2626', winA: '#FCA5A5', winB: '#0EA5E9' },
  { body: '#172554', edge: '#991B1B', winA: '#38BDF8', winB: '#DC2626' },
  { body: '#090D16', edge: '#EF4444', winA: '#EF4444', winB: '#FDE047' },
];

export function drawRoadProp(
  ctx: CanvasRenderingContext2D,
  prop: RoadProp,
  road: PerspectiveRoad,
  curveStrength: number,
  elapsed: number
): void {
  const p = depthToScreenP(prop.d);
  if (p <= 0.015 || p > 1.24) return;
  const pt = projectRoadPoint(0, p, road, curveStrength);
  const s = Math.max(0.06, pt.scale);

  if (prop.kind === 'arch') {
    const leftX = pt.roadCenterX - pt.roadHalfW * 1.18;
    const rightX = pt.roadCenterX + pt.roadHalfW * 1.18;
    const archW = rightX - leftX;
    const postH = 175 * s;
    const beamH = Math.max(4, 18 * s);
    const topY = pt.y - postH;

    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(leftX - 8 * s, topY, Math.max(3, 16 * s), postH);
    ctx.fillRect(rightX - 8 * s, topY, Math.max(3, 16 * s), postH);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(leftX - 8 * s, topY, archW + 16 * s, beamH);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(leftX, topY + beamH * 0.6, archW, Math.max(2, beamH * 0.35));
    // Glowing overhead highway beacons
    const pulse = Math.floor(elapsed * 5 + prop.variant) % 2 === 0;
    ctx.fillStyle = pulse ? '#FCA5A5' : '#DC2626';
    for (let i = 0; i < 4; i += 1) {
      const bx = leftX + archW * (0.18 + i * 0.21);
      ctx.fillRect(bx - 5 * s, topY + beamH * 0.22, Math.max(2, 10 * s), Math.max(2, 6 * s));
    }
    ctx.restore();
    return;
  }

  // Side anchor snugly along the concrete sidewalk / curb edge
  const baseSide = prop.side;
  const distFromCenter =
    prop.kind === 'lamp'
      ? pt.roadHalfW * 1.12
      : prop.kind === 'tree'
      ? pt.roadHalfW * 1.24
      : prop.kind === 'tower'
      ? pt.roadHalfW * 1.38
      : pt.roadHalfW * 1.34;
  const anchorX = pt.roadCenterX + baseSide * distFromCenter;
  const y = pt.y;

  if (prop.kind === 'building') {
    const pal = CITY_PALETTES[prop.variant % CITY_PALETTES.length]!;
    const w = 192 * s;
    const h = (210 + (prop.variant % 3) * 44) * s;
    const left = baseSide === -1 ? anchorX - w * 0.92 : anchorX - w * 0.08;
    const top = y - h;

    ctx.save();
    // Grounded sidewalk shadow
    ctx.fillStyle = 'rgba(11, 18, 32, 0.26)';
    ctx.fillRect(left, y - 3 * s, w, 7 * s);

    // Building facade
    ctx.fillStyle = pal.wall;
    ctx.fillRect(left, top, w, h);

    // Street-facing shaded side wall for strong 2.5D depth
    const bevelW = w * 0.16;
    ctx.fillStyle = pal.shade;
    if (baseSide === -1) ctx.fillRect(left + w - bevelW, top, bevelW, h);
    else ctx.fillRect(left, top, bevelW, h);

    // Roofline cornice
    ctx.fillStyle = pal.trim;
    ctx.fillRect(left - 4 * s, top, w + 8 * s, Math.max(2, 16 * s));

    // Pixel window grid
    const cols = 3;
    const rows = 4;
    const winW = w * 0.17;
    const winH = h * 0.1;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const wx = left + w * 0.14 + c * w * 0.25;
        const wy = top + h * 0.14 + r * h * 0.155;
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(wx - 1.5 * s, wy - 1.5 * s, winW + 3 * s, winH + 3 * s);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(wx, wy, winW, winH);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(wx + 1 * s, wy + 1 * s, Math.max(1, winW * 0.35), Math.max(1, winH * 0.65));
      }
    }

    // Ground-floor dark doorway & stone steps anchored straight onto sidewalk
    const doorW = w * 0.2;
    const doorH = h * 0.16;
    const doorX = baseSide === -1 ? left + w * 0.56 : left + w * 0.24;
    ctx.fillStyle = '#334155';
    ctx.fillRect(doorX - 4 * s, y - doorH - 2 * s, doorW + 8 * s, doorH + 2 * s);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(doorX, y - doorH, doorW, doorH);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(doorX - 6 * s, y - 5 * s, doorW + 12 * s, 5 * s);

    // Striped shop awning directly above ground floor
    const awY = y - h * 0.23;
    const awH = Math.max(3, 18 * s);
    ctx.fillStyle = pal.awning;
    ctx.fillRect(left - 4 * s, awY, w + 8 * s, awH);
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 5; i += 1) {
      ctx.fillRect(left + w * 0.08 + i * w * 0.19, awY, Math.max(1, w * 0.07), awH);
    }

    // Crisp 16-bit outline
    ctx.strokeStyle = '#0B1220';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.strokeRect(left, top, w, h);
    ctx.restore();
    return;
  }

  if (prop.kind === 'tree') {
    const trunkW = Math.max(2, 14 * s);
    const trunkH = 38 * s;
    const crownR = 42 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 18, 32, 0.28)';
    ctx.beginPath();
    ctx.ellipse(anchorX, y, crownR * 0.72, Math.max(2, 8 * s), 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#78350F';
    ctx.fillRect(anchorX - trunkW / 2, y - trunkH, trunkW, trunkH);

    // Layered 16-bit leafy canopy
    const cy = y - trunkH - crownR * 0.45;
    ctx.fillStyle = '#14532D';
    ctx.beginPath();
    ctx.arc(anchorX, cy, crownR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(anchorX - 4 * s, cy - 4 * s, crownR * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(anchorX - 10 * s, cy - 12 * s, crownR * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (prop.kind === 'lamp') {
    const poleW = Math.max(1.5, 6 * s);
    const poleH = 104 * s;
    const arm = baseSide === -1 ? 18 * s : -18 * s;
    ctx.save();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(anchorX - poleW / 2, y - poleH, poleW, poleH);
    ctx.fillRect(Math.min(anchorX, anchorX + arm), y - poleH, Math.abs(arm), Math.max(2, 5 * s));
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(anchorX + arm, y - poleH + 5 * s, Math.max(2, 6 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (prop.kind === 'tower') {
    const pal = TOWER_PALETTES[prop.variant % TOWER_PALETTES.length]!;
    const w = 152 * s;
    const h = (260 + (prop.variant % 3) * 60) * s;
    const left = baseSide === -1 ? anchorX - w * 0.88 : anchorX - w * 0.12;
    const top = y - h;

    ctx.save();
    ctx.fillStyle = pal.body;
    ctx.fillRect(left, top, w, h);

    // Glowing vertical neon trim edge facing the highway
    const trimX = baseSide === -1 ? left + w - Math.max(2, 6 * s) : left;
    ctx.fillStyle = pal.edge;
    ctx.fillRect(trimX, top, Math.max(2, 6 * s), h);

    // Lit pixel window rows
    const cols = 4;
    const rows = 9;
    const winW = w * 0.14;
    const winH = h * 0.045;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (((r * 7 + c * 3 + prop.variant) % 5) === 0) continue;
        const wx = left + w * 0.12 + c * w * 0.2;
        const wy = top + h * 0.08 + r * h * 0.095;
        ctx.fillStyle = (r + prop.variant) % 3 === 0 ? pal.winA : pal.winB;
        ctx.fillRect(wx, wy, Math.max(1.5, winW), Math.max(1.5, winH));
      }
    }

    ctx.strokeStyle = '#020617';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.strokeRect(left, top, w, h);
    ctx.restore();
  }
}
