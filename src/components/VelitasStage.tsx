import React, { useEffect, useRef, useState } from 'react';
import { CandleData, ScenePhase, getColorOption, getShapeOption } from '../types/candle';
import { soundEngine } from '../utils/sound';
import { Flame, Sparkles, TreePine, Route, Play, RotateCcw } from 'lucide-react';

interface VelitasStageProps {
  candles: CandleData[];
  scenePhase: ScenePhase;
  lightingCandleId: string | null;
  selectedCandleId: string | null;
  onSelectCandle: (id: string | null) => void;
  onToggleCandleLight: (id: string) => void;
  onStartLightingAnimation: () => void;
  onElevateTree: () => void;
  onReturnToPath: () => void;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface StarDot {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface HitBox {
  id: string;
  x: number;
  y: number;
  radius: number;
}

interface FireworkRocket {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
  delay: number;
}

interface FireworkParticle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  twinkle: boolean;
}

const FIREWORK_PALETTES: Array<[string, string]> = [
  ['#FDE68A', '#F59E0B'],
  ['#FDA4AF', '#F43F5E'],
  ['#6EE7B7', '#10B981'],
  ['#BAE6FD', '#38BDF8'],
  ['#E9D5FF', '#A855F7'],
  ['#FEF3C7', '#FB7185'],
];

function cubicPoint(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number
): [number, number] {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
  ];
}

// Long winding perspective road from horizon (t=0) to warm foreground (t=1)
function getRoadCenter(t: number): [number, number] {
  if (t <= 0.5) {
    const localT = t * 2;
    return cubicPoint([0.52, 0.27], [0.34, 0.35], [0.22, 0.45], [0.46, 0.56], localT);
  }
  const localT = (t - 0.5) * 2;
  return cubicPoint([0.46, 0.56], [0.76, 0.67], [0.74, 0.77], [0.50, 0.85], localT);
}

function getTreeTargets(candles: CandleData[]): Map<string, { x: number; y: number; tier: number }> {
  const map = new Map<string, { x: number; y: number; tier: number }>();
  const mine = candles.find((c) => c.isMine) ?? candles[candles.length - 1];
  const others = candles.filter((c) => c.id !== mine?.id);

  if (mine) {
    map.set(mine.id, { x: 0.5, y: 0.185, tier: 0 });
  }

  // Distribute remaining candles into pyramid tiers (2, 3, 4, 5, ...) plus trunk
  const rows: CandleData[][] = [];
  let idx = 0;
  let rowSize = 2;
  while (idx < others.length) {
    const remaining = others.length - idx;
    if (remaining <= 2 && rows.length >= 3) {
      // Trunk / base candles
      rows.push(others.slice(idx));
      break;
    }
    const take = Math.min(rowSize, remaining);
    rows.push(others.slice(idx, idx + take));
    idx += take;
    rowSize += 1;
  }

  const totalBodyRows = rows.length;
  const topY = 0.32;
  const bottomY = 0.81;

  rows.forEach((row, rIdx) => {
    const progress = totalBodyRows > 1 ? rIdx / (totalBodyRows - 1) : 0.5;
    const isTrunk = rIdx === rows.length - 1 && row.length <= 2 && rows.length >= 4;
    const y = isTrunk ? 0.84 : topY + progress * (bottomY - topY);
    const maxSpread = isTrunk ? 0.065 : 0.09 + progress * 0.23;

    row.forEach((c, cIdx) => {
      const x =
        row.length === 1
          ? 0.5
          : 0.5 - maxSpread + (cIdx / (row.length - 1)) * (maxSpread * 2);
      map.set(c.id, { x, y, tier: rIdx + 1 });
    });
  });

  return map;
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export const VelitasStage: React.FC<VelitasStageProps> = ({
  candles,
  scenePhase,
  lightingCandleId,
  selectedCandleId,
  onSelectCandle,
  onToggleCandleLight,
  onStartLightingAnimation,
  onElevateTree,
  onReturnToPath,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hitBoxesRef = useRef<HitBox[]>([]);
  const particlesRef = useRef<SparkParticle[]>([]);
  const starsRef = useRef<StarDot[]>([]);
  const treeMorphRef = useRef<number>(scenePhase === 'tree' ? 1 : 0);
  const sparkPosRef = useRef<{ x: number; y: number } | null>(null);
  const prevLitIdsRef = useRef<Set<string>>(new Set());
  const fireworkRocketsRef = useRef<FireworkRocket[]>([]);
  const fireworkParticlesRef = useRef<FireworkParticle[]>([]);
  const treeCelebratedRef = useRef<boolean>(false);
  const nextAmbientFireworkRef = useRef<number>(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Latest props in ref so animation loop stays 60fps without recreating
  const stateRef = useRef({
    candles,
    scenePhase,
    lightingCandleId,
    selectedCandleId,
    hoveredId,
  });
  stateRef.current = {
    candles,
    scenePhase,
    lightingCandleId,
    selectedCandleId,
    hoveredId,
  };

  // Initialize stars once
  useEffect(() => {
    const stars: StarDot[] = [];
    for (let i = 0; i < 95; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.58,
        r: 0.6 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.4,
      });
    }
    starsRef.current = stars;
  }, []);

  // Spawn celebration burst particles whenever a candle becomes lit
  useEffect(() => {
    const prev = prevLitIdsRef.current;
    const next = new Set<string>();
    const w = canvasRef.current?.clientWidth || 900;
    const h = canvasRef.current?.clientHeight || 600;
    const others = candles.filter((c) => !c.isMine);
    const treeTargets = getTreeTargets(candles);

    candles.forEach((c) => {
      if (c.isLit) {
        next.add(c.id);
        if (!prev.has(c.id)) {
          // Determine candle current normalized pos
          let nx = 0.5;
          let ny = 0.84;
          if (scenePhase === 'tree') {
            const tgt = treeTargets.get(c.id);
            if (tgt) {
              nx = tgt.x;
              ny = tgt.y;
            }
          } else if (!c.isMine) {
            const oIdx = others.findIndex((o) => o.id === c.id);
            const t = others.length > 1 ? 0.05 + (oIdx / (others.length - 1)) * 0.82 : 0.45;
            const [cx, cy] = getRoadCenter(t);
            const side = oIdx % 2 === 0 ? -1 : 1;
            const spread = 0.03 + t * 0.095;
            nx = cx + side * spread;
            ny = cy;
          }
          const px = nx * w;
          const py = ny * h - 18;
          const count = c.isMine ? 28 : 14;
          const col = getColorOption(c.color).glowHex;
          for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (c.isMine ? 1.4 : 0.9) + Math.random() * 2.4;
            particlesRef.current.push({
              x: px,
              y: py,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 1.2,
              life: 1,
              maxLife: 0.7 + Math.random() * 0.6,
              size: 1.5 + Math.random() * 2.5,
              color: i % 2 === 0 ? '#FDE68A' : col,
            });
          }
        }
      }
    });
    prevLitIdsRef.current = next;
  }, [candles, scenePhase]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const drawCandleOnCanvas = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      scale: number,
      candle: CandleData,
      timeSec: number,
      isSelected: boolean,
      isHovered: boolean,
      inTree: number
    ) => {
      const palette = getColorOption(candle.color);
      const baseScale = candle.isMine ? scale * 1.62 : scale;
      const w = 22 * baseScale;
      const h = 44 * baseScale;
      const topY = cy - h;

      ctx.save();

      // Ambient radial glow if lit
      if (candle.isLit) {
        const pulse = prefersReducedMotion ? 1 : 0.94 + Math.sin(timeSec * 3.5 + candle.pathOrder) * 0.06;
        const glowRadius = (candle.isMine ? 95 : 54) * baseScale * pulse;
        const grad = ctx.createRadialGradient(cx, topY - 8 * baseScale, 2, cx, topY - 8 * baseScale, glowRadius);
        grad.addColorStop(0, `${palette.glowHex}99`);
        grad.addColorStop(0.35, 'rgba(245, 158, 11, 0.28)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, topY - 8 * baseScale, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // Crown Star Rays around user's grand candle when elevated as Tree Apex
        if (candle.isMine && inTree > 0.6) {
          ctx.save();
          ctx.globalAlpha = (inTree - 0.6) * 2.2;
          ctx.translate(cx, topY - 12 * baseScale);
          if (!prefersReducedMotion) {
            ctx.rotate(timeSec * 0.22);
          }
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.6;
          for (let r = 0; r < 8; r++) {
            const ang = (r * Math.PI) / 4;
            const len = r % 2 === 0 ? 44 * baseScale : 28 * baseScale;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * 10, Math.sin(ang) * 10);
            ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Selection or hover ring
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? '#FBBF24' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = isSelected ? 2 : 1.2;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4 * baseScale, w * 0.95, 6 * baseScale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Base saucer
      ctx.fillStyle = candle.isMine ? '#D97706' : '#1E293B';
      ctx.strokeStyle = candle.isMine ? '#FCD34D' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = candle.isMine ? 1.5 : 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.72, 4.5 * baseScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Candle Body according to shape
      const waxGrad = ctx.createLinearGradient(cx - w / 2, topY, cx + w / 2, topY);
      waxGrad.addColorStop(0, palette.waxShadeHex);
      waxGrad.addColorStop(0.45, palette.waxHex);
      waxGrad.addColorStop(1, palette.waxShadeHex);
      ctx.fillStyle = waxGrad;

      if (candle.shape === 'lantern') {
        // Outer farol paper lantern glow
        ctx.save();
        ctx.fillStyle = candle.isLit ? `${palette.waxHex}55` : `${palette.waxHex}28`;
        ctx.strokeStyle = palette.glowHex;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.78, topY + 2);
        ctx.lineTo(cx + w * 0.78, topY + 2);
        ctx.lineTo(cx + w * 0.62, cy);
        ctx.lineTo(cx - w * 0.62, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Inner candle
        ctx.fillStyle = waxGrad;
        ctx.beginPath();
        ctx.roundRect(cx - w * 0.34, topY + h * 0.24, w * 0.68, h * 0.76, 3);
        ctx.fill();
      } else if (candle.shape === 'star') {
        ctx.beginPath();
        ctx.moveTo(cx, topY - 2);
        ctx.lineTo(cx + w * 0.56, topY + 5);
        ctx.lineTo(cx + w * 0.46, cy);
        ctx.lineTo(cx, cy + 2);
        ctx.lineTo(cx - w * 0.46, cy);
        ctx.lineTo(cx - w * 0.56, topY + 5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, topY - 2);
        ctx.lineTo(cx, cy + 2);
        ctx.stroke();
      } else if (candle.shape === 'square') {
        ctx.beginPath();
        ctx.roundRect(cx - w * 0.52, topY, w * 1.04, h, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.24)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (candle.shape === 'chalice') {
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.62, topY + 2);
        ctx.quadraticCurveTo(cx - w * 0.55, topY + h * 0.55, cx - w * 0.22, topY + h * 0.74);
        ctx.lineTo(cx - w * 0.22, cy - 3);
        ctx.lineTo(cx - w * 0.45, cy);
        ctx.lineTo(cx + w * 0.45, cy);
        ctx.lineTo(cx + w * 0.22, cy - 3);
        ctx.lineTo(cx + w * 0.22, topY + h * 0.74);
        ctx.quadraticCurveTo(cx + w * 0.55, topY + h * 0.55, cx + w * 0.62, topY + 2);
        ctx.closePath();
        ctx.fill();
      } else if (candle.shape === 'spiral') {
        ctx.beginPath();
        ctx.roundRect(cx - w * 0.44, topY, w * 0.88, h, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.lineWidth = Math.max(1.2, 2 * baseScale);
        for (let s = 0; s < 4; s++) {
          const sy = topY + h * (0.2 + s * 0.21);
          ctx.beginPath();
          ctx.moveTo(cx - w * 0.42, sy);
          ctx.quadraticCurveTo(cx, sy - 5 * baseScale, cx + w * 0.42, sy + 4 * baseScale);
          ctx.stroke();
        }
      } else {
        // classic
        ctx.beginPath();
        ctx.roundRect(cx - w * 0.48, topY, w * 0.96, h, 4);
        ctx.fill();
        ctx.fillStyle = palette.glowHex;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(cx, topY + 1, w * 0.46, 3 * baseScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Wick & Flame
      const wickBaseY = candle.shape === 'lantern' ? topY + h * 0.24 : topY;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = Math.max(1.2, 1.8 * baseScale);
      ctx.beginPath();
      ctx.moveTo(cx, wickBaseY);
      ctx.lineTo(cx, wickBaseY - 7 * baseScale);
      ctx.stroke();

      if (candle.isLit) {
        const sway = prefersReducedMotion ? 0 : Math.sin(timeSec * 6.5 + candle.pathOrder * 1.7) * 1.8 * baseScale;
        const stretch = prefersReducedMotion ? 1 : 0.95 + Math.cos(timeSec * 8.1 + candle.pathOrder) * 0.08;
        const fy = wickBaseY - 7 * baseScale;
        const fh = 19 * baseScale * stretch;
        const fw = 6.8 * baseScale;

        // Outer amber flame
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(cx + sway, fy - fh);
        ctx.bezierCurveTo(cx + fw, fy - fh * 0.45, cx + fw, fy - 1, cx, fy + 1);
        ctx.bezierCurveTo(cx - fw, fy - 1, cx - fw, fy - fh * 0.45, cx + sway, fy - fh);
        ctx.fill();

        // Bright yellow core
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(cx + sway * 0.6, fy - fh * 0.72);
        ctx.bezierCurveTo(cx + fw * 0.56, fy - fh * 0.35, cx + fw * 0.56, fy - 1, cx, fy);
        ctx.bezierCurveTo(cx - fw * 0.56, fy - 1, cx - fw * 0.56, fy - fh * 0.35, cx + sway * 0.6, fy - fh * 0.72);
        ctx.fill();

        // White center
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(cx, fy - fh * 0.22, fw * 0.22, fh * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Prominent nameplate for user's grand candle (and subtle label on hovered/selected)
      if (candle.isMine || isSelected || isHovered) {
        const label = candle.name;
        ctx.font = candle.isMine
          ? '600 13px "Plus Jakarta Sans", sans-serif'
          : '500 11px "Plus Jakarta Sans", sans-serif';
        const metrics = ctx.measureText(label);
        const padX = candle.isMine ? 12 : 8;
        const boxW = metrics.width + padX * 2;
        const boxH = candle.isMine ? 24 : 20;
        const boxY = cy + 10;

        ctx.fillStyle = candle.isMine ? 'rgba(18, 25, 42, 0.92)' : 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = candle.isMine ? 'rgba(251, 191, 36, 0.7)' : 'rgba(255,255,255,0.18)';
        ctx.lineWidth = candle.isMine ? 1.4 : 1;
        ctx.beginPath();
        ctx.roundRect(cx - boxW / 2, boxY, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = candle.isMine ? '#FEF3C7' : '#E2E8F0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, boxY + boxH / 2 + 0.5);
      }

      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const timeSec = now / 1000;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const { candles: currCandles, scenePhase: currPhase, lightingCandleId: currLightId, selectedCandleId: currSel, hoveredId: currHover } = stateRef.current;

      // Animate treeMorph smoothly toward target
      const targetMorph = currPhase === 'tree' ? 1 : 0;
      if (prefersReducedMotion) {
        treeMorphRef.current = targetMorph;
      } else {
        const diff = targetMorph - treeMorphRef.current;
        treeMorphRef.current += diff * Math.min(1, dt * 2.1);
        if (Math.abs(diff) < 0.001) treeMorphRef.current = targetMorph;
      }
      const treeMorph = easeInOutCubic(treeMorphRef.current);

      const spawnFireworkRocket = (
        targetNormX: number,
        targetNormY: number,
        delaySec: number
      ) => {
        const palette =
          FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
        const startX = width * (targetNormX + (Math.random() - 0.5) * 0.08);
        const startY = height * 0.34;
        const targetY = height * targetNormY;
        const travelTime = 0.58 + Math.random() * 0.16;
        const vy = (targetY - startY) / travelTime;
        const vx = ((width * targetNormX) - startX) / travelTime;

        fireworkRocketsRef.current.push({
          x: startX,
          y: startY,
          prevX: startX,
          prevY: startY,
          vx,
          vy,
          targetY,
          color: palette[0],
          secondaryColor: palette[1],
          delay: delaySec,
        });
      };

      // Trigger celebratory fireworks salvo when transition to 'tree' completes
      if (currPhase !== 'tree' || treeMorphRef.current < 0.4) {
        treeCelebratedRef.current = false;
      } else if (
        currPhase === 'tree' &&
        treeMorphRef.current >= 0.96 &&
        !treeCelebratedRef.current
      ) {
        treeCelebratedRef.current = true;
        if (!prefersReducedMotion) {
          const salvoPositions: Array<[number, number, number]> = [
            [0.20, 0.17, 0.0],
            [0.80, 0.19, 0.25],
            [0.14, 0.27, 0.65],
            [0.86, 0.26, 0.95],
            [0.29, 0.13, 1.35],
            [0.71, 0.14, 1.7],
          ];
          salvoPositions.forEach(([nx, ny, delay]) => {
            spawnFireworkRocket(nx, ny, delay);
          });
          nextAmbientFireworkRef.current = timeSec + 4.8;
        }
      } else if (
        currPhase === 'tree' &&
        treeCelebratedRef.current &&
        !prefersReducedMotion &&
        timeSec >= nextAmbientFireworkRef.current
      ) {
        const leftSide = Math.random() < 0.5;
        const nx = leftSide ? 0.12 + Math.random() * 0.18 : 0.70 + Math.random() * 0.18;
        const ny = 0.12 + Math.random() * 0.15;
        spawnFireworkRocket(nx, ny, 0);
        nextAmbientFireworkRef.current = timeSec + 3.2 + Math.random() * 2.4;
      }

      // 1. Night Sky Background
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#050811');
      skyGrad.addColorStop(0.45, '#0B1325');
      skyGrad.addColorStop(1, '#121A2C');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Twinkling stars
      starsRef.current.forEach((star) => {
        const alpha = prefersReducedMotion
          ? 0.55
          : 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * star.speed + star.phase));
        ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(star.x * width, star.y * height, star.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Crescent Moon (top right)
      ctx.save();
      const moonX = width * 0.85;
      const moonY = height * 0.14;
      const moonGlow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 70);
      moonGlow.addColorStop(0, 'rgba(253, 230, 138, 0.22)');
      moonGlow.addColorStop(1, 'rgba(253, 230, 138, 0)');
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 70, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070C18';
      ctx.beginPath();
      ctx.arc(moonX + 6, moonY - 4, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Distant Colombian Andean Mountain Silhouettes
      ctx.fillStyle = '#090F1D';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.34);
      ctx.quadraticCurveTo(width * 0.18, height * 0.22, width * 0.36, height * 0.30);
      ctx.quadraticCurveTo(width * 0.55, height * 0.20, width * 0.74, height * 0.29);
      ctx.quadraticCurveTo(width * 0.90, height * 0.23, width, height * 0.31);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Ground Horizon Plane
      const groundGrad = ctx.createLinearGradient(0, height * 0.27, 0, height);
      groundGrad.addColorStop(0, '#0C1220');
      groundGrad.addColorStop(0.5, '#111827');
      groundGrad.addColorStop(1, '#161B26');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, height * 0.28, width, height * 0.72);

      // 1b. Fireworks Layer (behind the Christmas tree candles, illuminating the night sky)
      if (fireworkRocketsRef.current.length > 0 || fireworkParticlesRef.current.length > 0) {
        const remainingRockets: FireworkRocket[] = [];
        fireworkRocketsRef.current.forEach((rocket) => {
          if (rocket.delay > 0) {
            rocket.delay -= dt;
            remainingRockets.push(rocket);
            return;
          }

          rocket.prevX = rocket.x;
          rocket.prevY = rocket.y;
          rocket.x += rocket.vx * dt;
          rocket.y += rocket.vy * dt;

          // Draw rising rocket trail
          ctx.save();
          ctx.strokeStyle = rocket.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(rocket.prevX, rocket.prevY);
          ctx.lineTo(rocket.x, rocket.y);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(rocket.x, rocket.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (rocket.y <= rocket.targetY) {
            // Burst into radial firework petals
            soundEngine.playFireworkBurst();
            const count = 48;
            const ringStyle = Math.random() < 0.4;
            for (let i = 0; i < count; i++) {
              const angle = ringStyle
                ? (i / count) * Math.PI * 2
                : Math.random() * Math.PI * 2;
              const speed = ringStyle
                ? 110 + (Math.random() - 0.5) * 28
                : 45 + Math.random() * 145;
              fireworkParticlesRef.current.push({
                x: rocket.x,
                y: rocket.y,
                prevX: rocket.x,
                prevY: rocket.y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1,
                maxLife: 1.05 + Math.random() * 0.55,
                size: 1.4 + Math.random() * 1.8,
                color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? rocket.color : rocket.secondaryColor,
                twinkle: Math.random() < 0.45,
              });
            }

            // Flash halo at burst center
            const flash = ctx.createRadialGradient(rocket.x, rocket.y, 2, rocket.x, rocket.y, 65);
            flash.addColorStop(0, 'rgba(255,255,255,0.65)');
            flash.addColorStop(0.35, `${rocket.color}44`);
            flash.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = flash;
            ctx.beginPath();
            ctx.arc(rocket.x, rocket.y, 65, 0, Math.PI * 2);
            ctx.fill();
          } else {
            remainingRockets.push(rocket);
          }
        });
        fireworkRocketsRef.current = remainingRockets;

        const aliveFireworks: FireworkParticle[] = [];
        fireworkParticlesRef.current.forEach((fp) => {
          fp.prevX = fp.x;
          fp.prevY = fp.y;
          const drag = Math.pow(0.24, dt);
          fp.vx *= drag;
          fp.vy = fp.vy * drag + 68 * dt; // gentle gravity arc
          fp.x += fp.vx * dt;
          fp.y += fp.vy * dt;
          fp.life -= dt / fp.maxLife;

          if (fp.life > 0) {
            const flicker = fp.twinkle && fp.life < 0.45
              ? (Math.sin(timeSec * 28 + fp.x) > 0 ? 1 : 0.25)
              : 1;
            const alpha = Math.max(0, fp.life * flicker);

            ctx.save();
            ctx.globalAlpha = alpha * 0.85;
            ctx.strokeStyle = fp.color;
            ctx.lineWidth = fp.size * Math.max(0.4, fp.life);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(fp.prevX, fp.prevY);
            ctx.lineTo(fp.x, fp.y);
            ctx.stroke();

            ctx.globalAlpha = alpha;
            ctx.fillStyle = fp.color;
            ctx.beginPath();
            ctx.arc(fp.x, fp.y, fp.size * 0.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            aliveFireworks.push(fp);
          }
        });
        fireworkParticlesRef.current = aliveFireworks;
      }

      // 2. El Camino Largo (Long Winding Perspective Path) - subtly dims when tree rises
      const pathOpacity = 1 - treeMorph * 0.45;
      ctx.save();
      ctx.globalAlpha = pathOpacity;

      // Draw outer golden road edge glow & inner cobblestone ribbon
      const steps = 60;
      const leftPts: [number, number][] = [];
      const rightPts: [number, number][] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const [rx, ry] = getRoadCenter(t);
        const halfW = (0.016 + t * 0.115) * width;
        leftPts.push([rx * width - halfW, ry * height]);
        rightPts.push([rx * width + halfW, ry * height]);
      }

      ctx.beginPath();
      leftPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      for (let i = rightPts.length - 1; i >= 0; i--) {
        ctx.lineTo(rightPts[i][0], rightPts[i][1]);
      }
      ctx.closePath();

      const roadGrad = ctx.createLinearGradient(0, height * 0.27, 0, height * 0.92);
      roadGrad.addColorStop(0, 'rgba(30, 41, 59, 0.4)');
      roadGrad.addColorStop(0.5, 'rgba(51, 65, 85, 0.42)');
      roadGrad.addColorStop(1, 'rgba(71, 85, 105, 0.5)');
      ctx.fillStyle = roadGrad;
      ctx.fill();

      // Subtle warm golden borders along the long road
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      leftPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.beginPath();
      rightPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      // Perspective stepping stones down center of road
      for (let i = 2; i < steps; i += 3) {
        const t = i / steps;
        const [rx, ry] = getRoadCenter(t);
        ctx.fillStyle = 'rgba(253, 230, 138, 0.08)';
        ctx.beginPath();
        ctx.ellipse(rx * width, ry * height, (2 + t * 14), (1 + t * 4), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Compute Candle Positions (Path vs Tree Interpolation)
      const ordered = [...currCandles].sort((a, b) => a.pathOrder - b.pathOrder);
      const others = ordered.filter((c) => !c.isMine);
      const treeTargets = getTreeTargets(ordered);

      const computedPositions = ordered.map((candle) => {
        // Path Position
        let pathX = 0.5;
        let pathY = 0.85;
        let pathScale = 1.05;

        if (candle.isMine) {
          pathX = 0.5;
          pathY = 0.86;
          pathScale = 1.05;
        } else {
          const oIdx = others.findIndex((o) => o.id === candle.id);
          const t = others.length > 1 ? 0.05 + (oIdx / (others.length - 1)) * 0.81 : 0.45;
          const [cx, cy] = getRoadCenter(t);
          const side = oIdx % 2 === 0 ? -1 : 1;
          const edgeOffset = 0.024 + t * 0.095;
          pathX = cx + side * edgeOffset;
          pathY = cy;
          pathScale = 0.46 + t * 0.56;
        }

        // Tree Position
        const tgt = treeTargets.get(candle.id) ?? { x: 0.5, y: 0.5, tier: 1 };
        const treeScale = candle.isMine ? 1.0 : 0.72;

        // Staggered organic rise curve
        const stagger = (candle.pathOrder % 7) * 0.04;
        const localMorph = Math.max(0, Math.min(1, (treeMorph - stagger) / (1 - stagger)));
        const eased = easeInOutCubic(localMorph);
        const arcLift = Math.sin(eased * Math.PI) * 28; // gentle upward levitation arc

        const x = (pathX + (tgt.x - pathX) * eased) * width;
        const y = (pathY + (tgt.y - pathY) * eased) * height - arcLift;
        const scale = pathScale + (treeScale - pathScale) * eased;

        return { candle, x, y, scale, tier: tgt.tier };
      });

      // 4. Tree Glow Silhouette & Golden Light Filaments when Elevated
      if (treeMorph > 0.15) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (treeMorph - 0.15) * 1.18);

        // Warm Christmas tree aura behind candles
        const treeAura = ctx.createRadialGradient(
          width * 0.5,
          height * 0.52,
          20,
          width * 0.5,
          height * 0.52,
          Math.min(width, height) * 0.46
        );
        treeAura.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
        treeAura.addColorStop(0.55, 'rgba(16, 185, 129, 0.08)');
        treeAura.addColorStop(1, 'rgba(9, 13, 22, 0)');
        ctx.fillStyle = treeAura;
        ctx.beginPath();
        ctx.arc(width * 0.5, height * 0.52, Math.min(width, height) * 0.46, 0, Math.PI * 2);
        ctx.fill();

        // Connect candles in luminous golden garlands
        const byTier = new Map<number, typeof computedPositions>();
        computedPositions.forEach((p) => {
          const list = byTier.get(p.tier) ?? [];
          list.push(p);
          byTier.set(p.tier, list);
        });

        ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
        ctx.lineWidth = 1.4;
        const tiers = Array.from(byTier.keys()).sort((a, b) => a - b);
        tiers.forEach((tier, tIdx) => {
          const row = (byTier.get(tier) ?? []).sort((a, b) => a.x - b.x);
          // Horizontal garland along tier
          if (row.length > 1) {
            ctx.beginPath();
            row.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y - 14) : ctx.lineTo(p.x, p.y - 14)));
            ctx.stroke();
          }
          // Diagonal filaments to next tier
          if (tIdx < tiers.length - 1) {
            const nextRow = (byTier.get(tiers[tIdx + 1]) ?? []).sort((a, b) => a.x - b.x);
            if (row.length > 0 && nextRow.length > 0) {
              ctx.beginPath();
              ctx.moveTo(row[0].x, row[0].y - 14);
              ctx.lineTo(nextRow[0].x, nextRow[0].y - 14);
              ctx.moveTo(row[row.length - 1].x, row[row.length - 1].y - 14);
              ctx.lineTo(nextRow[nextRow.length - 1].x, nextRow[nextRow.length - 1].y - 14);
              ctx.stroke();
            }
          }
        });
        ctx.restore();

        // Emit subtle rising embers while elevating
        if (treeMorph > 0.05 && treeMorph < 0.96 && !prefersReducedMotion) {
          computedPositions.forEach((p) => {
            if (Math.random() < 0.25) {
              particlesRef.current.push({
                x: p.x + (Math.random() - 0.5) * 10,
                y: p.y,
                vx: (Math.random() - 0.5) * 0.4,
                vy: 0.6 + Math.random() * 1.1,
                life: 1,
                maxLife: 0.5 + Math.random() * 0.4,
                size: 1.5 + Math.random() * 1.8,
                color: '#FCD34D',
              });
            }
          });
        }
      }

      // 5. Travelling Ignition Spark along the Long Path
      if (currPhase === 'lighting' && currLightId) {
        const targetPos = computedPositions.find((p) => p.candle.id === currLightId);
        if (targetPos) {
          const tx = targetPos.x;
          const ty = targetPos.y - 26 * targetPos.scale;
          if (!sparkPosRef.current) {
            sparkPosRef.current = { x: tx, y: ty };
          } else {
            const lerp = prefersReducedMotion ? 1 : Math.min(1, dt * 14);
            sparkPosRef.current.x += (tx - sparkPosRef.current.x) * lerp;
            sparkPosRef.current.y += (ty - sparkPosRef.current.y) * lerp;
          }
          const sx = sparkPosRef.current.x;
          const sy = sparkPosRef.current.y;

          const sparkGlow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 40);
          sparkGlow.addColorStop(0, '#FFFFFF');
          sparkGlow.addColorStop(0.3, '#FDE68A');
          sparkGlow.addColorStop(0.65, 'rgba(245, 158, 11, 0.45)');
          sparkGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = sparkGlow;
          ctx.beginPath();
          ctx.arc(sx, sy, 40, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        sparkPosRef.current = null;
      }

      // 6. Sort back-to-front by Y so foreground candles overlap cleanly
      const sortedForDraw = [...computedPositions].sort((a, b) => a.y - b.y);
      const nextHitBoxes: HitBox[] = [];
      sortedForDraw.forEach(({ candle, x, y, scale }) => {
        drawCandleOnCanvas(
          ctx,
          x,
          y,
          scale,
          candle,
          timeSec,
          currSel === candle.id,
          currHover === candle.id,
          treeMorph
        );
        nextHitBoxes.push({
          id: candle.id,
          x,
          y: y - 20 * scale,
          radius: (candle.isMine ? 42 : 26) * scale,
        });
      });
      hitBoxesRef.current = nextHitBoxes;

      // 7. Update & Render Embers / Sparks
      const aliveParticles: SparkParticle[] = [];
      particlesRef.current.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= dt / p.maxLife;
        if (p.life > 0) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          aliveParticles.push(p);
        }
      });
      particlesRef.current = aliveParticles;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const findHit = (clientX: number, clientY: number): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // Reverse check (frontmost first)
    const boxes = hitBoxesRef.current;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= b.radius * b.radius) {
        return b.id;
      }
    }
    return null;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const id = findHit(e.clientX, e.clientY);
    if (id) {
      onSelectCandle(id);
      onToggleCandleLight(id);
    } else {
      onSelectCandle(null);
    }
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const id = findHit(e.clientX, e.clientY);
    if (id !== hoveredId) {
      setHoveredId(id);
    }
  };

  const selectedCandle = candles.find((c) => c.id === selectedCandleId) ?? null;
  const litCount = candles.filter((c) => c.isLit).length;
  const myCandle = candles.find((c) => c.isMine);

  return (
    <div className="flex flex-col h-full bg-[#090D16] border border-white/10 rounded-xl overflow-hidden">
      {/* Stage Canvas Area */}
      <div ref={containerRef} className="relative flex-1 min-h-[440px] lg:min-h-[560px]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoveredId(null)}
          className={`w-full h-full block ${hoveredId ? 'cursor-pointer' : 'cursor-default'}`}
        />

        {/* Quiet Top-Left Scene Info */}
        <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-4">
          <div className="bg-[#0B1120]/80 backdrop-blur-sm border border-white/10 rounded-lg px-3.5 py-2.5">
            <p className="text-xs font-medium text-amber-300">
              {scenePhase === 'tree'
                ? 'Árbol de Navidad Iluminado'
                : scenePhase === 'lighting'
                  ? 'Encendiendo el camino largo...'
                  : 'Camino Largo · 7 de Diciembre'}
            </p>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-300 tabular-nums">
              <span>{litCount} de {candles.length} velas encendidas</span>
              {myCandle && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-200 font-medium truncate max-w-[180px]">
                    Mayor: {myCandle.name}
                  </span>
                </>
              )}
            </div>
          </div>

          {selectedCandle && (
            <div className="pointer-events-auto bg-[#0B1120]/90 backdrop-blur-sm border border-amber-400/35 rounded-lg px-4 py-2.5 max-w-xs">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-semibold text-amber-100 truncate">
                  {selectedCandle.name}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleCandleLight(selectedCandle.id)}
                  className="text-xs font-medium text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
                >
                  {selectedCandle.isLit ? 'Apagar' : 'Encender'}
                </button>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                {getShapeOption(selectedCandle.shape).label} · {getColorOption(selectedCandle.color).label}
                {selectedCandle.isMine ? ' · Vela Principal' : ''}
              </p>
              {selectedCandle.wish && (
                <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                  “{selectedCandle.wish}”
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Stage Interactive Controls */}
        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 bg-[#0B1120]/85 backdrop-blur-sm border border-white/10 rounded-lg p-1.5">
            <button
              type="button"
              onClick={onReturnToPath}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scenePhase === 'path'
                  ? 'bg-slate-800 text-amber-200'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Route className="w-3.5 h-3.5" />
              <span>Camino Largo</span>
            </button>

            <button
              type="button"
              onClick={onStartLightingAnimation}
              disabled={scenePhase === 'lighting'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scenePhase === 'lighting'
                  ? 'bg-amber-500/30 text-amber-200 cursor-wait'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {scenePhase === 'lighting' ? (
                <Flame className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{scenePhase === 'lighting' ? 'Encendiendo...' : 'Encender Camino'}</span>
            </button>

            <button
              type="button"
              onClick={onElevateTree}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scenePhase === 'tree'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/30 hover:bg-emerald-500/25'
              }`}
            >
              <TreePine className="w-3.5 h-3.5" />
              <span>Elevar Árbol de Navidad</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 bg-[#0B1120]/75 px-3 py-2 rounded-lg border border-white/10">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Haz clic en cualquier vela para encenderla o ver su deseo</span>
          </div>
        </div>
      </div>

      {/* Subtle Bottom Action Hint Bar on Small Screens */}
      <div className="sm:hidden px-4 py-2.5 border-t border-white/10 bg-[#0D1322] flex items-center justify-between text-xs text-slate-400">
        <span>Toca cualquier vela en el escenario</span>
        <button
          type="button"
          onClick={onReturnToPath}
          className="inline-flex items-center gap-1 text-amber-300 font-medium whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reiniciar vista</span>
        </button>
      </div>
    </div>
  );
};
