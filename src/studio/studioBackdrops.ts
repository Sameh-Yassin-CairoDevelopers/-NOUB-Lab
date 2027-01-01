import * as THREE from 'three';
import type { ShowTheme } from '../types/studio';
import type { LangId } from '../components/ThemeSystem';
import { getTransparentCutout } from './imageCutout';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStudioFrameLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
  alpha = 0.22,
) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2;
  // Architectural top & bottom light rails
  ctx.beginPath();
  ctx.moveTo(0, h * 0.14);
  ctx.lineTo(w, h * 0.14);
  ctx.moveTo(0, h * 0.86);
  ctx.lineTo(w, h * 0.86);
  ctx.stroke();

  // Subtle vertical structural panels
  ctx.globalAlpha = alpha * 0.55;
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) {
    const x = (w / 6) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWorldDots(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  const cols = 64;
  const rows = 26;
  const dx = (w * 0.72) / cols;
  const dy = (h * 0.52) / rows;
  const ox = w * 0.14;
  const oy = h * 0.24;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = c / cols;
      const v = r / rows;
      // Stylized continent mask using smooth harmonic clusters
      const america =
        Math.exp(-Math.pow((u - 0.2) / 0.1, 2) - Math.pow((v - 0.36) / 0.18, 2)) +
        Math.exp(-Math.pow((u - 0.27) / 0.06, 2) - Math.pow((v - 0.68) / 0.18, 2));
      const eurasia =
        Math.exp(-Math.pow((u - 0.58) / 0.18, 2) - Math.pow((v - 0.34) / 0.17, 2)) +
        Math.exp(-Math.pow((u - 0.74) / 0.11, 2) - Math.pow((v - 0.42) / 0.15, 2));
      const africa = Math.exp(-Math.pow((u - 0.52) / 0.09, 2) - Math.pow((v - 0.62) / 0.2, 2));
      const australia = Math.exp(-Math.pow((u - 0.81) / 0.07, 2) - Math.pow((v - 0.72) / 0.1, 2));
      const val = america + eurasia + africa + australia;
      if (val > 0.48) {
        const rad = 2.0 + Math.min(2.2, (val - 0.48) * 3.0);
        ctx.beginPath();
        ctx.arc(ox + c * dx, oy + r * dy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawEconomyArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  drawWorldDots(ctx, w, h, show.accentHex, 0.18);

  // Perspective glowing financial grid
  ctx.save();
  ctx.strokeStyle = show.accentHex;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 14; i++) {
    const y = h * 0.22 + (h * 0.58 * i) / 14;
    ctx.beginPath();
    ctx.moveTo(w * 0.06, y);
    ctx.lineTo(w * 0.94, y);
    ctx.stroke();
  }
  ctx.restore();

  // Rising luminous market curve
  const pts: [number, number][] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const x = w * 0.08 + t * w * 0.84;
    const y =
      h * 0.7 -
      t * h * 0.34 -
      Math.sin(t * Math.PI * 4.5) * h * 0.055 -
      Math.cos(t * Math.PI * 8.2) * h * 0.025;
    pts.push([x, y]);
  }
  const fillGrad = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.8);
  fillGrad.addColorStop(0, 'rgba(16,185,129,0.28)');
  fillGrad.addColorStop(1, 'rgba(16,185,129,0.0)');
  ctx.beginPath();
  ctx.moveTo(pts[0][0], h * 0.82);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(pts[pts.length - 1][0], h * 0.82);
  ctx.closePath();
  ctx.fillStyle = fillGrad;
  ctx.fill();

  ctx.strokeStyle = show.accentSecondaryHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  // Subtle candlestick accents on outer wings (kept clear of center anchors!)
  for (let side = 0; side < 2; side++) {
    const baseX = side === 0 ? w * 0.09 : w * 0.74;
    for (let i = 0; i < 8; i++) {
      const cx = baseX + i * 36;
      const up = (i + side) % 3 !== 0;
      const ch = 26 + ((i * 23) % 58);
      const cy = h * 0.56 - (up ? i * 10 : i * 6);
      ctx.fillStyle = up ? 'rgba(16,185,129,0.52)' : 'rgba(217,164,65,0.48)';
      ctx.fillRect(cx + 8, cy - 22, 2, ch + 44);
      ctx.fillRect(cx, cy, 18, ch);
    }
  }

  // Clean glass market boards on left & right wings
  const cards = [
    { x: w * 0.08, y: h * 0.2, title: 'NOUB 100', val: '+1.84%', col: '#34D399' },
    { x: w * 0.75, y: h * 0.2, title: 'GOLD / OZ', val: '$2,482', col: '#FCD34D' },
  ];
  for (const c of cards) {
    drawRoundedRect(ctx, c.x, c.y, 260, 108, 16);
    ctx.fillStyle = 'rgba(4,18,32,0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 22px "IBM Plex Mono", sans-serif';
    ctx.fillText(c.title, c.x + 26, c.y + 42);
    ctx.fillStyle = c.col;
    ctx.font = '700 38px "IBM Plex Mono", sans-serif';
    ctx.fillText(c.val, c.x + 26, c.y + 88);
  }
}

function drawWeatherArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  // Radiant sunlit sky glow at top center
  const sun = ctx.createRadialGradient(w * 0.5, h * 0.22, 20, w * 0.5, h * 0.28, w * 0.34);
  sun.addColorStop(0, 'rgba(254,240,138,0.52)');
  sun.addColorStop(0.35, 'rgba(56,189,248,0.28)');
  sun.addColorStop(1, 'rgba(6,32,56,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Subtle synoptic world map + curved isobar rings
  drawWorldDots(ctx, w, h, '#E0F2FE', 0.26);
  ctx.save();
  ctx.strokeStyle = 'rgba(224,242,254,0.28)';
  ctx.lineWidth = 2;
  for (let r = 1; r <= 5; r++) {
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.44, 150 * r, 72 * r, -0.14, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Soft stylized layered cloud bands
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  const clouds = [
    [w * 0.16, h * 0.34, 190, 42],
    [w * 0.22, h * 0.31, 130, 38],
    [w * 0.82, h * 0.37, 210, 44],
    [w * 0.76, h * 0.34, 140, 38],
  ];
  for (const [cx, cy, rx, ry] of clouds) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side glass forecast cards
  const temps = [
    { x: w * 0.08, y: h * 0.22, label: 'CAIRO', deg: '27°C' },
    { x: w * 0.08, y: h * 0.42, label: 'DUBAI', deg: '31°C' },
    { x: w * 0.76, y: h * 0.22, label: 'RIYADH', deg: '29°C' },
    { x: w * 0.76, y: h * 0.42, label: 'AMMAN', deg: '22°C' },
  ];
  for (const t of temps) {
    drawRoundedRect(ctx, t.x, t.y, 240, 108, 16);
    ctx.fillStyle = 'rgba(7,35,62,0.7)';
    ctx.fill();
    ctx.strokeStyle = show.accentHex;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#BAE6FD';
    ctx.font = '700 22px "IBM Plex Mono", sans-serif';
    ctx.fillText(t.label, t.x + 26, t.y + 42);
    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 40px "IBM Plex Mono", sans-serif';
    ctx.fillText(t.deg, t.x + 26, t.y + 88);
  }
}

function drawSportsArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  // Stadium floodlight cones
  for (const lx of [w * 0.18, w * 0.82]) {
    const cone = ctx.createRadialGradient(lx, h * 0.1, 10, lx, h * 0.35, h * 0.75);
    cone.addColorStop(0, 'rgba(255,255,255,0.28)');
    cone.addColorStop(0.5, 'rgba(34,197,94,0.12)');
    cone.addColorStop(1, 'rgba(4,26,18,0)');
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, w, h);
  }

  // Sweeping dynamic diagonal light ribbons
  ctx.save();
  ctx.globalAlpha = 0.32;
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = i % 2 === 0 ? show.accentHex : show.accentSecondaryHex;
    ctx.lineWidth = 10 - i;
    ctx.beginPath();
    ctx.moveTo(-80, h * (0.28 + i * 0.08));
    ctx.quadraticCurveTo(w * 0.5, h * (0.1 + i * 0.06), w + 80, h * (0.52 + i * 0.04));
    ctx.stroke();
  }
  ctx.restore();

  // Tactical pitch circle center graphic
  ctx.save();
  ctx.strokeStyle = 'rgba(134,239,172,0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.48, 220, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.48, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.18);
  ctx.lineTo(w * 0.5, h * 0.8);
  ctx.stroke();
  ctx.restore();
}

function drawBreakingArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  // Dramatic crimson horizon glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.55, 60, w * 0.5, h * 0.55, w * 0.52);
  glow.addColorStop(0, 'rgba(239,68,68,0.42)');
  glow.addColorStop(0.6, 'rgba(127,29,29,0.18)');
  glow.addColorStop(1, 'rgba(24,6,10,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  drawWorldDots(ctx, w, h, '#FECACA', 0.28);

  // Clean newsroom concentric latitude arcs
  ctx.save();
  ctx.strokeStyle = 'rgba(248,250,252,0.16)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.52, 160 * i, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Sharp diagonal red broadcast accent slashes on wings
  ctx.save();
  ctx.fillStyle = show.accentHex;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.moveTo(w * 0.04, h * 0.14);
  ctx.lineTo(w * 0.16, h * 0.14);
  ctx.lineTo(w * 0.1, h * 0.86);
  ctx.lineTo(-w * 0.02, h * 0.86);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w * 0.84, h * 0.14);
  ctx.lineTo(w * 0.96, h * 0.14);
  ctx.lineTo(w * 1.02, h * 0.86);
  ctx.lineTo(w * 0.9, h * 0.86);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTechArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  // Subtle perspective hex/node lattice
  ctx.save();
  ctx.strokeStyle = show.accentHex;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 1.6;
  const nodes: [number, number][] = [];
  for (let i = 0; i < 42; i++) {
    const nx = w * 0.08 + ((i * 293) % 100) / 100 * w * 0.84;
    const ny = h * 0.18 + ((i * 419) % 100) / 100 * h * 0.62;
    nodes.push([nx, ny]);
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = nodes[i][0] - nodes[j][0];
      const dy = nodes[i][1] - nodes[j][1];
      if (dx * dx + dy * dy < 240 * 240) {
        ctx.beginPath();
        ctx.moveTo(nodes[i][0], nodes[i][1]);
        ctx.lineTo(nodes[j][0], nodes[j][1]);
        ctx.stroke();
      }
    }
    ctx.fillStyle = i % 3 === 0 ? show.accentSecondaryHex : show.accentHex;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(nodes[i][0], nodes[i][1], 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.18;
  }
  ctx.restore();

  // Concentric optical aperture ring
  ctx.save();
  ctx.strokeStyle = 'rgba(45,212,191,0.34)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 250, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([18, 14]);
  ctx.strokeStyle = 'rgba(129,140,248,0.45)';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 315, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCultureArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  // Architectural museum arches across the wall
  const archCount = 5;
  const aw = w * 0.15;
  const gap = (w - archCount * aw) / (archCount + 1);
  for (let i = 0; i < archCount; i++) {
    const ax = gap + i * (aw + gap);
    const ay = h * 0.2;
    const ah = h * 0.66;
    const grad = ctx.createLinearGradient(0, ay, 0, ay + ah);
    grad.addColorStop(0, 'rgba(245,158,11,0.22)');
    grad.addColorStop(0.5, 'rgba(192,132,252,0.16)');
    grad.addColorStop(1, 'rgba(24,14,36,0.05)');
    ctx.beginPath();
    ctx.moveTo(ax, ay + ah);
    ctx.lineTo(ax, ay + aw / 2);
    ctx.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0, false);
    ctx.lineTo(ax + aw, ay + ah);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = show.accentSecondaryHex;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawMorningArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, _show: ShowTheme) {
  // Bright airy sunrise skyline
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1D4E7A');
  sky.addColorStop(0.45, '#5FA8D3');
  sky.addColorStop(0.76, '#FCD34D');
  sky.addColorStop(1, '#F59E0B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft horizon sun disc
  const sun = ctx.createRadialGradient(w * 0.5, h * 0.68, 25, w * 0.5, h * 0.68, 380);
  sun.addColorStop(0, 'rgba(255,251,235,0.92)');
  sun.addColorStop(0.5, 'rgba(253,224,71,0.38)');
  sun.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Distant soft city silhouette (refined architectural skyline)
  ctx.fillStyle = 'rgba(24,54,84,0.38)';
  let sx = 0;
  let i = 0;
  while (sx < w) {
    const bw = 48 + ((i * 37) % 64);
    const bh = 95 + ((i * 83) % 195);
    ctx.fillRect(sx, h * 0.86 - bh, bw - 4, bh + h * 0.14);
    sx += bw;
    i++;
  }
}

function drawHealthArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  // Sweeping calm biophilic wave ribbons
  ctx.save();
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = i % 2 === 0 ? show.accentHex : show.accentSecondaryHex;
    ctx.globalAlpha = 0.25 + i * 0.05;
    ctx.lineWidth = 42 - i * 8;
    ctx.beginPath();
    ctx.moveTo(-40, h * (0.42 + i * 0.09));
    ctx.bezierCurveTo(
      w * 0.3,
      h * (0.2 + i * 0.08),
      w * 0.7,
      h * (0.72 - i * 0.07),
      w + 40,
      h * (0.38 + i * 0.06),
    );
    ctx.stroke();
  }
  ctx.restore();

  // Gentle frosted wellness circles
  ctx.save();
  ctx.strokeStyle = 'rgba(153,246,228,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 220, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 285, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCinemaArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, _show: ShowTheme) {
  // Soft velvet vertical light columns
  for (let i = 0; i < 12; i++) {
    const cx = (w / 11) * i;
    const g = ctx.createLinearGradient(cx - 50, 0, cx + 50, 0);
    g.addColorStop(0, 'rgba(251,113,133,0)');
    g.addColorStop(0.5, 'rgba(251,191,36,0.16)');
    g.addColorStop(1, 'rgba(251,113,133,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 50, 0, 100, h);
  }

  // Warm golden anamorphic bokeh orbs
  let seed = 4421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 28; i++) {
    const bx = rand() * w;
    const by = h * 0.16 + rand() * h * 0.68;
    const br = 24 + rand() * 82;
    const g = ctx.createRadialGradient(bx, by, 4, bx, by, br);
    const warm = i % 2 === 0;
    g.addColorStop(0, warm ? 'rgba(253,224,71,0.34)' : 'rgba(251,113,133,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDocumentaryArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, show: ShowTheme) {
  // Architectural vertical warm wood/slate acoustic slats
  const slatCount = 34;
  const sw = w / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const x = i * sw;
    const distCenter = Math.abs(i / slatCount - 0.5) * 2;
    const shade = 0.08 + (1 - distCenter) * 0.18;
    ctx.fillStyle = `rgba(200,169,126,${shade.toFixed(3)})`;
    ctx.fillRect(x + 6, h * 0.14, sw - 14, h * 0.72);
  }

  // Warm dramatic chiaroscuro gallery light cone center
  const spot = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.42, w * 0.34);
  spot.addColorStop(0, 'rgba(255,236,210,0.26)');
  spot.addColorStop(0.55, 'rgba(200,169,126,0.12)');
  spot.addColorStop(1, 'rgba(17,16,14,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  // Subtle meridian circle
  ctx.strokeStyle = show.accentHex;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.44, 235, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * Generates a crisp 2048x1024 panoramic LED cyclorama backdrop texture for a given TV Show theme.
 */
export function createShowBackdropTexture(
  show: ShowTheme,
  maxAnisotropy: number,
  lang: LangId = 'ar',
): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base vertical studio atmosphere gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, show.bgDarkHex);
  bgGrad.addColorStop(0.5, show.bgMidHex);
  bgGrad.addColorStop(1, show.bgDarkHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle center studio halo behind the seated anchors
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.46, 80, w * 0.5, h * 0.46, w * 0.44);
  halo.addColorStop(0, 'rgba(255,255,255,0.12)');
  halo.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  switch (show.id) {
    case 'economy':
      drawEconomyArtwork(ctx, w, h, show);
      break;
    case 'weather':
      drawWeatherArtwork(ctx, w, h, show);
      break;
    case 'sports':
      drawSportsArtwork(ctx, w, h, show);
      break;
    case 'breaking':
      drawBreakingArtwork(ctx, w, h, show);
      break;
    case 'tech':
      drawTechArtwork(ctx, w, h, show);
      break;
    case 'culture':
      drawCultureArtwork(ctx, w, h, show);
      break;
    case 'morning':
      drawMorningArtwork(ctx, w, h, show);
      break;
    case 'health':
      drawHealthArtwork(ctx, w, h, show);
      break;
    case 'cinema':
      drawCinemaArtwork(ctx, w, h, show);
      break;
    case 'documentary':
      drawDocumentaryArtwork(ctx, w, h, show);
      break;
  }

  drawStudioFrameLines(ctx, w, h, show.accentHex, show.id === 'morning' ? 0.34 : 0.25);

  // Centered upscale channel watermark framed clearly between anchor heads
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '800 54px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('NOUB Studio', w * 0.5, h * 0.34);

  ctx.fillStyle = show.accentHex;
  ctx.font = '700 30px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(lang === 'ar' ? show.nameAr : show.nameEn.toUpperCase(), w * 0.5, h * 0.395);
  ctx.restore();

  // Gentle top/bottom vignette for TV lens depth
  const vig = ctx.createLinearGradient(0, 0, 0, h);
  vig.addColorStop(0, 'rgba(0,0,0,0.42)');
  vig.addColorStop(0.18, 'rgba(0,0,0,0)');
  vig.addColorStop(0.84, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a sleek illuminated front emblem panel texture for the anchor desk.
 */
export function createDeskFrontTexture(show: ShowTheme, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#070D16');
  grad.addColorStop(0.5, '#0F1B2B');
  grad.addColorStop(1, '#070D16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal accent pinstripes
  ctx.fillStyle = show.accentHex;
  ctx.fillRect(0, 10, w, 6);
  ctx.fillRect(0, h - 16, w, 6);

  // Subtle side chevrons
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = show.accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(90 + i * 28, 66);
    ctx.lineTo(120 + i * 28, h / 2);
    ctx.lineTo(90 + i * 28, h - 66);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w - 90 - i * 28, 66);
    ctx.lineTo(w - 120 - i * 28, h / 2);
    ctx.lineTo(w - 90 - i * 28, h - 66);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Emblem mark + Wordmark placed high beneath glass tabletop so news ticker never clips it
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 66px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('NOUB Studio', w / 2, h * 0.36);

  ctx.fillStyle = show.accentHex;
  ctx.font = '700 22px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('HUMAN-LED · INTELLIGENCE-ASSISTED', w / 2, h * 0.54);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates an upscale 3D side-totem sponsor panel texture for 4B Smart Passenger Transport
 * rendering the 4B cutout directly over a sleek colored studio backdrop (zero white box).
 */
export function createSponsorScreenTexture(
  accentHex: string,
  labelAr: string,
  taglineAr: string,
  maxAnisotropy: number,
  logoImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#091830');
  grad.addColorStop(0.45, '#12305A');
  grad.addColorStop(1, '#071326');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural metallic accent bars
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 36, w - 56, h - 72);
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '700 24px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('برعاية', w / 2, 114);

  const cutout = getTransparentCutout(logoImg, 'chroma-logo');
  if (cutout) {
    // Rich luminous sky-cyan/gold spotlight disc so royal-blue 4B cutout pops with zero white rectangle
    const orb = ctx.createRadialGradient(w / 2, 295, 16, w / 2, 295, 154);
    orb.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
    orb.addColorStop(0.58, 'rgba(125, 211, 252, 0.42)');
    orb.addColorStop(1, 'rgba(18, 48, 90, 0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(w / 2, 295, 154, 0, Math.PI * 2);
    ctx.fill();

    const maxW = 246;
    const maxH = 216;
    const ratio = Math.min(maxW / cutout.canvas.width, maxH / cutout.canvas.height);
    const dw = cutout.canvas.width * ratio;
    const dh = cutout.canvas.height * ratio;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
    ctx.shadowBlur = 14;
    ctx.drawImage(cutout.canvas, (w - dw) / 2, 295 - dh / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = '#0E2444';
    drawRoundedRect(ctx, w / 2 - 120, 175, 240, 220, 36);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    ctx.fillStyle = '#7DD3FC';
    ctx.font = '900 120px "Cairo", sans-serif';
    ctx.fillText('4B', w / 2, 318);
    ctx.restore();
  }

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 30px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  const words = labelAr.trim().split(/\s+/);
  if (ctx.measureText(labelAr).width > w - 104 && words.length > 2) {
    const mid = Math.ceil(words.length / 2);
    ctx.fillText(words.slice(0, mid).join(' '), w / 2, 488, w - 104);
    ctx.fillText(words.slice(mid).join(' '), w / 2, 532, w - 104);
  } else {
    ctx.fillText(labelAr, w / 2, 505, w - 104);
  }

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(taglineAr, w / 2, 588, w - 104);

  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 18px "Cairo", sans-serif';
  ctx.fillText('SMART MOBILITY PARTNER', w / 2, 658, w - 104);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates an upscale Ocean Foods Lambada 3D right-wing studio totem texture
 * featuring border-cutout Lambada X5 & Mix product packaging directly on rich colored gradients (no white boxes!).
 */
export function createLambadaScreenTexture(
  maxAnisotropy: number,
  x5Img?: HTMLImageElement | null,
  mixImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2B0A47');
  grad.addColorStop(0.5, '#53187E');
  grad.addColorStop(1, '#1B072E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  ctx.strokeStyle = 'rgba(245,158,11,0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 34, w - 52, h - 68);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 22px "Cairo", sans-serif';
  ctx.fillText('برعاية · أوشن فودز', w / 2, 84);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px "Cairo", sans-serif';
  ctx.fillText('لمبادا', w / 2, 134);

  // Colored studio showcase tray 1 (deep velvet amethyst + amber rim glow) for Lambada X5 cutout
  const card1Grad = ctx.createLinearGradient(48, 166, w - 48, 392);
  card1Grad.addColorStop(0, '#3C0E63');
  card1Grad.addColorStop(1, '#6C22A6');
  drawRoundedRect(ctx, 48, 166, w - 96, 224, 24);
  ctx.fillStyle = card1Grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(251,191,36,0.65)';
  ctx.stroke();

  const x5Cut = getTransparentCutout(x5Img, 'flood-product');
  if (x5Cut) {
    const r = Math.min((w - 118) / x5Cut.canvas.width, 204 / x5Cut.canvas.height);
    const dw = x5Cut.canvas.width * r;
    const dh = x5Cut.canvas.height * r;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(x5Cut.canvas, (w - dw) / 2, 176 + (204 - dh) / 2, dw, dh);
    ctx.restore();
  }

  // Colored studio showcase tray 2 (deep emerald + warm cream glow) for Lambada Mix cutout
  const card2Grad = ctx.createLinearGradient(48, 412, w - 48, 602);
  card2Grad.addColorStop(0, '#0D4334');
  card2Grad.addColorStop(1, '#196B52');
  drawRoundedRect(ctx, 48, 412, w - 96, 190, 24);
  ctx.fillStyle = card2Grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(52,211,153,0.65)';
  ctx.stroke();

  const mixCut = getTransparentCutout(mixImg, 'flood-product');
  if (mixCut) {
    const r = Math.min((w - 118) / mixCut.canvas.width, 170 / mixCut.canvas.height);
    const dw = mixCut.canvas.width * r;
    const dh = mixCut.canvas.height * r;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(mixCut.canvas, (w - dw) / 2, 422 + (170 - dh) / 2, dw, dh);
    ctx.restore();
  }

  ctx.fillStyle = '#FDE68A';
  ctx.font = '800 24px "Cairo", sans-serif';
  ctx.fillText('طعم الويفر والشوكولاتة الأصلي', w / 2, 650, w - 80);

  ctx.fillStyle = '#E9D5FF';
  ctx.font = '700 18px "Cairo", sans-serif';
  ctx.fillText('OCEAN FOODS · LAMBADA', w / 2, 694);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates a brushed sky-platinum studio coffee mug wrap texture branded with the transparent 4B cutout.
 */
export function createSponsorMugTexture(
  maxAnisotropy: number,
  logoImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const mugGrad = ctx.createLinearGradient(0, 0, 0, h);
  mugGrad.addColorStop(0, '#DBEAFE');
  mugGrad.addColorStop(0.5, '#E0F2FE');
  mugGrad.addColorStop(1, '#BAE6FD');
  ctx.fillStyle = mugGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);

  const cutout = getTransparentCutout(logoImg, 'chroma-logo');
  const positions = [w * 0.25, w * 0.75];
  for (const cx of positions) {
    if (cutout) {
      const r = Math.min(130 / cutout.canvas.width, 130 / cutout.canvas.height);
      const dw = cutout.canvas.width * r;
      const dh = cutout.canvas.height * r;
      ctx.drawImage(cutout.canvas, cx - dw / 2, h / 2 - dh / 2, dw, dh);
    } else {
      ctx.fillStyle = '#1D4ED8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 72px "Cairo", sans-serif';
      ctx.fillText('4B', cx, h / 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates the sleek sky-slate glossy back of the cue card held in the anchor's palm
 * with transparent 4B cutout branding (zero white box).
 */
export function createCueCardBackTexture(
  maxAnisotropy: number,
  logoImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const w = 384;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#091A32');
  grad.addColorStop(0.55, '#132D54');
  grad.addColorStop(1, '#081529');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '900 36px "Cairo", sans-serif';
  ctx.fillText('NOUB Studio', w / 2, 86);

  ctx.fillStyle = '#FBBF24';
  ctx.font = '700 22px "Cairo", sans-serif';
  ctx.fillText('برعاية', w / 2, 134);

  const badgeGrad = ctx.createLinearGradient(56, 162, w - 56, 386);
  badgeGrad.addColorStop(0, '#BAE6FD');
  badgeGrad.addColorStop(1, '#E0F2FE');
  drawRoundedRect(ctx, 56, 162, w - 112, 224, 26);
  ctx.fillStyle = badgeGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#38BDF8';
  ctx.stroke();

  const cutout = getTransparentCutout(logoImg, 'chroma-logo');
  if (cutout) {
    const r = Math.min((w - 140) / cutout.canvas.width, 192 / cutout.canvas.height);
    const dw = cutout.canvas.width * r;
    const dh = cutout.canvas.height * r;
    ctx.drawImage(cutout.canvas, (w - dw) / 2, 178 + (192 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#1D4ED8';
    ctx.font = '900 88px "Cairo", sans-serif';
    ctx.fillText('4B', w / 2, 305);
  }

  ctx.fillStyle = '#93C5FD';
  ctx.font = '700 20px "Cairo", sans-serif';
  ctx.fillText('فور بي للنقل الذكي', w / 2, 438);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Architectural warm daylight & crisp editorial contrast backdrop textures for Preview Concepts A & C.
 * Balanced daylight luminance with deep architectural contrast piers — never washed-out monochrome or dark neon.
 */
export function createConceptBackdropTexture(
  conceptId: 'daylight_loft' | 'brand_demo_stage' | 'extended_stage',
  show: ShowTheme,
  maxAnisotropy: number,
  lang: LangId = 'ar',
): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (conceptId === 'daylight_loft') {
    // High-contrast warm limewash daylight bays framed by deep architectural petrol-teal & smoked walnut piers
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#F3EDE2');
    baseGrad.addColorStop(0.55, '#E4D8C5');
    baseGrad.addColorStop(1, '#CFC0A9');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Deep editorial Petrol-Teal accent wall panels on outer wings creating sharp silhouette separation
    for (const [px, pw] of [
      [0, w * 0.25],
      [w * 0.72, w * 0.28],
    ] as const) {
      const panelGrad = ctx.createLinearGradient(px, 0, px + pw, h);
      panelGrad.addColorStop(0, '#163038');
      panelGrad.addColorStop(0.55, '#1E424B');
      panelGrad.addColorStop(1, '#12262C');
      ctx.fillStyle = panelGrad;
      ctx.fillRect(px, 0, pw, h);

      // Fine vertical brushed walnut/brass dado battens on the teal piers
      ctx.fillStyle = 'rgba(217, 164, 65, 0.26)';
      ctx.fillRect(px === 0 ? pw - 10 : px, 0, 10, h);
      ctx.fillStyle = 'rgba(255, 248, 232, 0.06)';
      for (let sx = px + 26; sx < px + pw - 24; sx += 34) {
        ctx.fillRect(sx, 0, 14, h);
      }
    }

    // Espresso-framed architectural shadow dado along bottom skirting
    ctx.fillStyle = '#241811';
    ctx.fillRect(0, h * 0.87, w, h * 0.13);
    ctx.fillStyle = '#C2954E';
    ctx.fillRect(0, h * 0.866, w, 5);

    // Warm morning sunlight shafts cutting cleanly across the stone bay
    const sunBeam = ctx.createLinearGradient(w * 0.45, 0, w * 0.82, h);
    sunBeam.addColorStop(0, 'rgba(255, 251, 235, 0.78)');
    sunBeam.addColorStop(0.55, 'rgba(254, 243, 199, 0.28)');
    sunBeam.addColorStop(1, 'rgba(228, 216, 197, 0)');
    ctx.fillStyle = sunBeam;
    ctx.beginPath();
    ctx.moveTo(w * 0.48, 0);
    ctx.lineTo(w * 0.73, 0);
    ctx.lineTo(w * 0.62, h);
    ctx.lineTo(w * 0.34, h);
    ctx.closePath();
    ctx.fill();

    // Subtle lime-wash stone joint courses in the light center bay
    ctx.strokeStyle = 'rgba(72, 54, 38, 0.18)';
    ctx.lineWidth = 2;
    for (let y = 170; y < h * 0.85; y += 170) {
      ctx.beginPath();
      ctx.moveTo(w * 0.25, y);
      ctx.lineTo(w * 0.72, y);
      ctx.stroke();
    }

    // Sharp charcoal & antique brass editorial channel crest
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E1B18';
    ctx.font = '900 50px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('NOUB Studio', w * 0.485, h * 0.31);
    ctx.fillStyle = '#9A3412';
    ctx.font = '700 28px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(lang === 'ar' ? show.nameAr : show.nameEn, w * 0.485, h * 0.368);
    ctx.restore();
  } else if (conceptId === 'extended_stage') {
    // Wide multi-zone architectural studio backdrop: clean cool stone center framed by deep slate & warm oak wings
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#102033');
    grad.addColorStop(0.55, '#1B3049');
    grad.addColorStop(1, '#0E1928');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft center studio light pool
    const centerGlow = ctx.createRadialGradient(w * 0.5, h * 0.38, 60, w * 0.5, h * 0.42, w * 0.42);
    centerGlow.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
    centerGlow.addColorStop(0.55, 'rgba(14, 165, 233, 0.08)');
    centerGlow.addColorStop(1, 'rgba(16, 32, 51, 0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, w, h);

    // Distinct architectural wing zones (left lounge · right commercial bay)
    for (const [bx, bw, accent] of [
      [0, w * 0.20, '#D9A441'],
      [w * 0.80, w * 0.20, '#38BDF8'],
    ] as const) {
      ctx.fillStyle = 'rgba(11, 20, 34, 0.72)';
      ctx.fillRect(bx, 0, bw, h);
      ctx.fillStyle = accent;
      ctx.fillRect(bx === 0 ? bw - 6 : bx, 0, 6, h);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let x = bx + 28; x < bx + bw - 22; x += 36) {
        ctx.fillRect(x, 0, 12, h);
      }
    }

    // Crisp horizontal dado band
    ctx.fillStyle = '#09121F';
    ctx.fillRect(0, h * 0.85, w, h * 0.15);
    ctx.fillStyle = show.accentHex;
    ctx.fillRect(0, h * 0.846, w, 5);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '900 54px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('NOUB Studio', w * 0.5, h * 0.30);
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '700 26px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(
      lang === 'ar' ? 'الاستوديو الممتد · إنتاج متعدد المناطق' : 'Extended Stage · Multi-Zone Production',
      w * 0.5,
      h * 0.358,
    );
    ctx.restore();
  } else {
    // Concept C: Crisp Pearl Daylight Cyclorama balanced against Deep Cobalt-Slate Studio Architecture
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#F4F7FB');
    grad.addColorStop(0.55, '#E3EBF4');
    grad.addColorStop(1, '#CBD8E8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Deep Midnight-Cobalt & Graphite flanking architectural towers for rich foreground pop
    for (const [bx, bw, accent] of [
      [0, w * 0.19, '#38BDF8'],
      [w * 0.81, w * 0.19, '#F59E0B'],
    ] as const) {
      const colGrad = ctx.createLinearGradient(bx, 0, bx + bw, h);
      colGrad.addColorStop(0, '#0E213C');
      colGrad.addColorStop(0.6, '#183459');
      colGrad.addColorStop(1, '#091628');
      ctx.fillStyle = colGrad;
      ctx.fillRect(bx, 0, bw, h);

      ctx.fillStyle = accent;
      ctx.fillRect(bx === 0 ? bw - 8 : bx, 0, 8, h);
    }

    // Center dark slate wainscoting band + gold trim creating depth behind white podium
    ctx.fillStyle = '#152438';
    ctx.fillRect(0, h * 0.84, w, h * 0.16);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, h * 0.836, w, 6);

    // Soft studio softbox highlight behind the presenter & pedestal bays
    const haloCenter = ctx.createRadialGradient(w * 0.56, h * 0.40, 40, w * 0.56, h * 0.40, 430);
    haloCenter.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    haloCenter.addColorStop(1, 'rgba(227, 235, 244, 0)');
    ctx.fillStyle = haloCenter;
    ctx.fillRect(0, 0, w, h);

    // Clean vertical architectural hairline joints
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.11)';
    ctx.lineWidth = 2;
    for (let x = w * 0.24; x < w * 0.78; x += 210) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h * 0.835);
      ctx.stroke();
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 50px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('NOUB Studio', w * 0.55, h * 0.30);
    ctx.fillStyle = '#0369A1';
    ctx.font = '800 28px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(lang === 'ar' ? 'استوديو الإعلانات وعروض المنتجات' : 'Commercial & Product Showcase', w * 0.55, h * 0.36);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp contrasting brand & product wall display texture for Concept C's angled screen.
 */
export function createProductStageScreenTexture(
  maxAnisotropy: number,
  lang: LangId = 'ar',
  logoImg?: HTMLImageElement | null,
  productImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0C1B33');
  grad.addColorStop(0.55, '#132A4A');
  grad.addColorStop(1, '#091426');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, h - 12, w, 12);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 42px "Cairo", sans-serif';
  ctx.fillText(lang === 'ar' ? 'منصة عرض المنتج المباشر' : 'LIVE PRODUCT HERO STAGE', w / 2, 84);

  ctx.fillStyle = '#7DD3FC';
  ctx.font = '700 24px "Cairo", sans-serif';
  ctx.fillText(lang === 'ar' ? 'تجربة إعلانية عالية التباين · NOUB Studio' : 'High-Contrast Commercial Stage · NOUB Studio', w / 2, 132);

  // Left card: Lambada product cutout
  drawRoundedRect(ctx, 64, 184, 420, 400, 28);
  ctx.fillStyle = '#3B0764';
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 4;
  ctx.stroke();
  const prodCut = getTransparentCutout(productImg, 'flood-product');
  if (prodCut) {
    const r = Math.min(360 / prodCut.canvas.width, 320 / prodCut.canvas.height);
    const dw = prodCut.canvas.width * r;
    const dh = prodCut.canvas.height * r;
    ctx.drawImage(prodCut.canvas, 64 + (420 - dw) / 2, 184 + (400 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 44px "Cairo", sans-serif';
    ctx.fillText('LAMBADA X5', 274, 396);
  }

  // Right card: 4B cutout badge on luminous light-sky oval
  drawRoundedRect(ctx, 540, 184, 420, 400, 28);
  ctx.fillStyle = '#E0F2FE';
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 4;
  ctx.stroke();
  const logoCut = getTransparentCutout(logoImg, 'chroma-logo');
  if (logoCut) {
    const r = Math.min(280 / logoCut.canvas.width, 280 / logoCut.canvas.height);
    const dw = logoCut.canvas.width * r;
    const dh = logoCut.canvas.height * r;
    ctx.drawImage(logoCut.canvas, 540 + (420 - dw) / 2, 184 + (340 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#0369A1';
    ctx.font = '900 112px "Cairo", sans-serif';
    ctx.fillText('4B', 750, 386);
  }
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 24px "Cairo", sans-serif';
  ctx.fillText(lang === 'ar' ? 'شريك التنقل الذكي' : 'Smart Mobility Partner', 750, 545);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 24px "Cairo", sans-serif';
  ctx.fillText(lang === 'ar' ? 'إضاءة نهارية متوازنة · لقطات 16:9 و 9:16 ريلز' : 'Balanced Studio Lighting · 16:9 & 9:16 Ready', w / 2, 668);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}


