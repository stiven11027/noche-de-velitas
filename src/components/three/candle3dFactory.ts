import * as THREE from 'three';
import { CandleColorId, CandleShape, getColorOption } from '../../types/candle';

export const TOTAL_CANDLES_3D = 1000;

export function createCobblestoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#182032';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle stone tiles
    const rows = 16;
    const cols = 12;
    const cellW = 512 / cols;
    const cellH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cellW + offset + 2;
        const y = r * cellH + 2;
        const shade = 28 + Math.floor(Math.random() * 18);
        ctx.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 18})`;
        ctx.beginPath();
        ctx.roundRect(x, y, cellW - 4, cellH - 4, 4);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 72);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createNamePlateTexture(name: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const label = (name || 'Mi Vela').trim();
    const fontSize = label.length > 16 ? 52 : label.length > 11 ? 60 : 70;
    ctx.fillStyle = 'rgba(255, 248, 225, 0.72)';
    ctx.beginPath();
    ctx.roundRect(18, 28, canvas.width - 36, 110, 24);
    ctx.fill();
    ctx.font = `italic 700 ${fontSize}px "Fraunces", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(255, 248, 225, 0.92)';
    ctx.strokeText(label, canvas.width / 2, 82);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(84, 44, 12, 0.9)';
    ctx.strokeText(label, canvas.width / 2, 82);
    ctx.fillStyle = '#5C3008';
    ctx.fillText(label, canvas.width / 2, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 250, 224, 1)');
    grad.addColorStop(0.18, 'rgba(255, 214, 110, 0.86)');
    grad.addColorStop(0.45, 'rgba(245, 158, 11, 0.34)');
    grad.addColorStop(0.75, 'rgba(217, 119, 6, 0.1)');
    grad.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.32, 'rgba(232, 242, 255, 0.82)');
    grad.addColorStop(0.68, 'rgba(210, 228, 255, 0.25)');
    grad.addColorStop(1, 'rgba(210, 228, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTeardropFlameProfile(): THREE.Vector2[] {
  return [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.04),
    new THREE.Vector2(0.22, 0.16),
    new THREE.Vector2(0.25, 0.32),
    new THREE.Vector2(0.21, 0.52),
    new THREE.Vector2(0.13, 0.74),
    new THREE.Vector2(0.05, 0.92),
    new THREE.Vector2(0.0, 1.04),
  ];
}

export function createSignatureWaxTexture(
  name: string,
  maxAnisotropy: number,
  colorId: CandleColorId
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const palette = getColorOption(colorId);
    const waxLight = new THREE.Color(palette.waxHex).lerp(new THREE.Color(0xffffff), 0.58).getStyle();
    const waxMid = new THREE.Color(palette.waxHex).lerp(new THREE.Color(0xffffff), 0.16).getStyle();
    const waxDark = new THREE.Color(palette.waxShadeHex).lerp(new THREE.Color(0x111827), 0.08).getStyle();

    // Colored wax shading keeps the personalized candle distinct in the 3D scene
    const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
    vGrad.addColorStop(0, waxLight);
    vGrad.addColorStop(0.28, waxMid);
    vGrad.addColorStop(0.75, palette.waxHex);
    vGrad.addColorStop(1, waxDark);
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle cylindrical highlight down the center
    const hGrad = ctx.createLinearGradient(0, 0, 512, 0);
    hGrad.addColorStop(0, 'rgba(130, 82, 32, 0.28)');
    hGrad.addColorStop(0.32, 'rgba(255, 250, 232, 0.08)');
    hGrad.addColorStop(0.5, 'rgba(255, 252, 238, 0.24)');
    hGrad.addColorStop(0.68, 'rgba(255, 250, 232, 0.08)');
    hGrad.addColorStop(1, 'rgba(130, 82, 32, 0.28)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Tone-on-tone satin ribbon near the bottom
    const ribbonGrad = ctx.createLinearGradient(0, 408, 0, 458);
    ribbonGrad.addColorStop(0, palette.waxShadeHex);
    ribbonGrad.addColorStop(0.45, palette.waxHex);
    ribbonGrad.addColorStop(1, palette.waxShadeHex);
    ctx.fillStyle = ribbonGrad;
    ctx.fillRect(0, 408, 512, 50);

    // Delicate satin sheen highlights on the ribbon edges
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(0, 408, 512, 2.5);
    ctx.fillRect(0, 456, 512, 2);

    // Engraved italic serif name directly on the cream wax
    const displayName = (name || 'Mi Vela').trim();
    const fontSize =
      displayName.length > 18 ? 46 : displayName.length > 13 ? 58 : displayName.length > 9 ? 70 : 84;
    ctx.font = `italic 700 ${fontSize}px "Fraunces", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle cream rim highlight for engraved feel
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255, 245, 214, 0.72)';
    ctx.strokeText(displayName, 256, 256, 420);

    const textGrad = ctx.createLinearGradient(0, 215, 0, 295);
    textGrad.addColorStop(0, '#9A5A17');
    textGrad.addColorStop(0.55, '#7A420E');
    textGrad.addColorStop(1, '#5C3008');
    ctx.fillStyle = textGrad;
    ctx.fillText(displayName, 256, 256, 420);

    // Delicate outlined heart directly underneath the name
    const hx = 256;
    const hy = 336;
    const hs = 1.25;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(hs, hs);
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-2, 7, -14, -2, -14, -10);
    ctx.bezierCurveTo(-14, -17, -6, -19, 0, -11);
    ctx.bezierCurveTo(6, -19, 14, -17, 14, -10);
    ctx.bezierCurveTo(14, -2, 2, 7, 0, 10);
    ctx.closePath();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#8C4E12';
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Build composite signature Cream & Burgundy Hero Candle Group (bottom-center pivot at y = 0)
export function buildHeroCandleGroup(
  shape: CandleShape,
  colorId: CandleColorId,
  name: string,
  _wish: string,
  isLit: boolean,
  glowTexture: THREE.CanvasTexture,
  maxAnisotropy: number
): {
  group: THREE.Group;
  flameGroup: THREE.Group;
  pointLight: THREE.PointLight;
  haloSprite: THREE.Sprite;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const palette = getColorOption(colorId);
  const waxTint = new THREE.Color(palette.waxHex).lerp(new THREE.Color(0xffffff), 0.55);

  // 1. Subtle Low-Profile Dark-Bronze & Gold Saucer Plate (leaves crimson ribbon cleanly visible)
  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.22, 0),
    new THREE.Vector2(1.24, 0.08),
    new THREE.Vector2(1.06, 0.16),
    new THREE.Vector2(0, 0.16),
  ];
  const baseGeo = new THREE.LatheGeometry(baseProfile, 36);
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb4691e,
    metalness: 0.78,
    roughness: 0.28,
  });
  const baseMesh = new THREE.Mesh(baseGeo, brassMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);
  disposables.push(baseGeo, brassMat);

  // 2. Signature Cream Wax Material + Engraved Name / Heart / Crimson Ribbon Texture
  const signatureTex = createSignatureWaxTexture(name, maxAnisotropy, colorId);
  const namePlateTex = createNamePlateTexture(name);
  const signatureWallMat = new THREE.MeshPhysicalMaterial({
    map: signatureTex,
    color: waxTint,
    roughness: 0.34,
    metalness: 0.01,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    sheen: 0.55,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xfff1cc),
    emissive: new THREE.Color(0xfde6b0),
    emissiveMap: signatureTex,
    emissiveIntensity: isLit ? 0.28 : 0.04,
  });

  const creamTopMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xfff0ca),
    roughness: 0.32,
    metalness: 0.01,
    clearcoat: 0.4,
    clearcoatRoughness: 0.26,
    emissive: new THREE.Color(0xf6dfa8),
    emissiveIntensity: isLit ? 0.25 : 0.03,
  });

  // Glossy molten wax pool material at the top of the candle
  const moltenPoolMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffe49e),
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: isLit ? 0.62 : 0.02,
    transparent: true,
    opacity: 0.94,
  });
  disposables.push(signatureTex, namePlateTex, signatureWallMat, creamTopMat, moltenPoolMat);

  const waxStartY = 0.16;
  const pillarHeight = 3.45;
  const pillarRadius = 0.94;
  const bodyTopY = waxStartY + pillarHeight;

  const bodySegments = shape === 'star' ? 8 : shape === 'heart' ? 12 : 44;
  let bodyGeo: THREE.BufferGeometry;
  if (shape === 'classic') {
    bodyGeo = new THREE.CylinderGeometry(pillarRadius, pillarRadius, pillarHeight, bodySegments, 1, true);
  } else {
    const silhouette = new THREE.Shape();
    if (shape === 'star') {
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 === 0 ? 1 : 0.48;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius * 1.7;
        if (i === 0) silhouette.moveTo(x, y); else silhouette.lineTo(x, y);
      }
    } else if (shape === 'square') {
      const x = 0.92;
      const y = 1.7;
      const r = 0.16;
      silhouette.moveTo(-x + r, -y);
      silhouette.lineTo(x - r, -y);
      silhouette.quadraticCurveTo(x, -y, x, -y + r);
      silhouette.lineTo(x, y - r);
      silhouette.quadraticCurveTo(x, y, x - r, y);
      silhouette.lineTo(-x + r, y);
      silhouette.quadraticCurveTo(-x, y, -x, y - r);
      silhouette.lineTo(-x, -y + r);
      silhouette.quadraticCurveTo(-x, -y, -x + r, -y);
    } else {
      silhouette.moveTo(0, -1.7);
      silhouette.bezierCurveTo(-0.35, -1.3, -1.35, -0.62, -1.35, 0.25);
      silhouette.bezierCurveTo(-1.35, 1.02, -0.5, 1.42, 0, 0.58);
      silhouette.bezierCurveTo(0.5, 1.42, 1.35, 1.02, 1.35, 0.25);
      silhouette.bezierCurveTo(1.35, -0.62, 0.35, -1.3, 0, -1.7);
    }
    silhouette.closePath();
    bodyGeo = new THREE.ExtrudeGeometry(silhouette, { depth: 1.5, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.08, bevelThickness: 0.08, curveSegments: 16 });
    bodyGeo.center();
    bodyGeo.scale(0.9, 1.0, 0.82);
  }
  const bodyMesh = new THREE.Mesh(bodyGeo, signatureWallMat);
  bodyMesh.position.y = waxStartY + pillarHeight * 0.5;
  if (shape === 'classic') bodyMesh.rotation.y = -Math.PI / 2;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const namePlateMat = new THREE.SpriteMaterial({ map: namePlateTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const namePlate = new THREE.Sprite(namePlateMat);
  namePlate.position.set(0, waxStartY + pillarHeight * 0.5, 0.72);
  namePlate.scale.set(2.05, 0.5, 1);
  namePlate.renderOrder = 3;
  group.add(namePlate);
  disposables.push(namePlateMat);

  // A small relief on the front makes the selected form visible in the 3D scene
  // while the name remains engraved in the candle texture.
  if (shape === 'star' || shape === 'heart') {
    const mark = new THREE.Shape();
    if (shape === 'star') {
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 === 0 ? 0.34 : 0.15;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) mark.moveTo(x, y); else mark.lineTo(x, y);
      }
    } else {
      mark.moveTo(0, -0.28);
      mark.bezierCurveTo(-0.42, -0.02, -0.32, 0.28, 0, 0.5);
      mark.bezierCurveTo(0.32, 0.28, 0.42, -0.02, 0, -0.28);
    }
    mark.closePath();
    const markGeo = new THREE.ShapeGeometry(mark);
    const markMat = new THREE.MeshBasicMaterial({ color: palette.glowHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const markMesh = new THREE.Mesh(markGeo, markMat);
    markMesh.scale.setScalar(1.05);
    markMesh.position.set(0, waxStartY + pillarHeight * 0.47, pillarRadius + 0.025);
    group.add(markMesh);
    disposables.push(markGeo, markMat);
  }

  // Clean cream top disc & softly beveled molten rim
  const topCapGeo = new THREE.CircleGeometry(pillarRadius - 0.02, 40);
  topCapGeo.rotateX(-Math.PI / 2);
  const topCapMesh = new THREE.Mesh(topCapGeo, creamTopMat);
  topCapMesh.position.y = bodyTopY - 0.04;
  group.add(topCapMesh);

  const collarGeo = new THREE.TorusGeometry(pillarRadius - 0.08, 0.085, 12, 36);
  const collarMesh = new THREE.Mesh(collarGeo, creamTopMat);
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.y = bodyTopY - 0.03;
  group.add(collarMesh);

  // Recessed glowing molten wax pool right beneath the wick
  const poolGeo = new THREE.CylinderGeometry(0.68, 0.62, 0.06, 28);
  const poolMesh = new THREE.Mesh(poolGeo, moltenPoolMat);
  poolMesh.position.y = bodyTopY - 0.01;
  group.add(poolMesh);
  disposables.push(bodyGeo, topCapGeo, collarGeo, poolGeo);

  // Subtle short rim wax drips near top edge only (well above the engraved name)
  const dripCount = 4;
  for (let d = 0; d < dripCount; d++) {
    const ang = (d / dripCount) * Math.PI * 2 + 0.78;
    const dripLen = 0.18 + (d % 2) * 0.1;
    const dx = Math.cos(ang) * (pillarRadius - 0.01);
    const dz = Math.sin(ang) * (pillarRadius - 0.01);
    const dripGeo = new THREE.CapsuleGeometry(0.048, dripLen, 6, 10);
    const dripMesh = new THREE.Mesh(dripGeo, creamTopMat);
    dripMesh.position.set(dx, bodyTopY - dripLen * 0.55 - 0.06, dz);
    group.add(dripMesh);
    disposables.push(dripGeo);
  }

  // 4. Braided Wick + Glowing Red-Hot Ember Tip
  const wickGeo = new THREE.CylinderGeometry(0.03, 0.042, 0.34, 8);
  const wickMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const wickMesh = new THREE.Mesh(wickGeo, wickMat);
  wickMesh.position.y = bodyTopY + 0.14;
  group.add(wickMesh);

  const emberTipGeo = new THREE.SphereGeometry(0.048, 10, 10);
  const emberTipMat = new THREE.MeshBasicMaterial({
    color: isLit ? 0xff7b29 : 0x1f2937,
  });
  const emberTipMesh = new THREE.Mesh(emberTipGeo, emberTipMat);
  emberTipMesh.position.y = bodyTopY + 0.31;
  group.add(emberTipMesh);
  disposables.push(wickGeo, wickMat, emberTipGeo, emberTipMat);

  // 5. Realistic Multi-Layer Teardrop Flame (Blue Oxygen Base + Amber Outer + White-Hot Core)
  const flameGroup = new THREE.Group();
  flameGroup.position.y = bodyTopY + 0.27;
  flameGroup.visible = isLit;

  const teardropProfile = createTeardropFlameProfile();

  // Blue combustion base cup
  const blueBaseGeo = new THREE.SphereGeometry(0.14, 14, 12);
  blueBaseGeo.scale(1, 0.85, 1);
  const blueBaseMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const blueBaseMesh = new THREE.Mesh(blueBaseGeo, blueBaseMat);
  blueBaseMesh.position.y = 0.09;
  flameGroup.add(blueBaseMesh);

  // Sculpted outer amber-gold teardrop envelope
  const outerFlameGeo = new THREE.LatheGeometry(teardropProfile, 20);
  outerFlameGeo.scale(1.05, 1.05, 1.05);
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerFlameMesh = new THREE.Mesh(outerFlameGeo, outerFlameMat);
  flameGroup.add(outerFlameMesh);

  // Incandescent white-yellow inner core teardrop
  const innerFlameGeo = new THREE.LatheGeometry(teardropProfile, 16);
  innerFlameGeo.scale(0.55, 0.62, 0.55);
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
  });
  const innerFlameMesh = new THREE.Mesh(innerFlameGeo, innerFlameMat);
  innerFlameMesh.position.y = 0.08;
  flameGroup.add(innerFlameMesh);

  group.add(flameGroup);
  disposables.push(
    blueBaseGeo,
    blueBaseMat,
    outerFlameGeo,
    outerFlameMat,
    innerFlameGeo,
    innerFlameMat
  );

  // 6. Warm Additive Halo Sprite (Double aura for soft photographic bloom)
  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: new THREE.Color(0xfcd34d),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: isLit ? 0.95 : 0,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.y = bodyTopY + 0.72;
  haloSprite.scale.set(5.4, 5.4, 1);
  group.add(haloSprite);
  disposables.push(haloMat);

  // 7. Real 3D PointLight casting warm golden glow on nearby candles
  const pointLight = new THREE.PointLight(0xffb74d, isLit ? 22 : 0, 26, 1.5);
  pointLight.position.set(0, bodyTopY + 0.9, 0);
  group.add(pointLight);

  return {
    group,
    flameGroup,
    pointLight,
    haloSprite,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

// Compute long, spacious 3D winding road coordinates for t in [0, 1] (0 = distant horizon z=-245, 1 = foreground plaza z=12)
export function createLongPathCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-22, 0.04, -245),
    new THREE.Vector3(24, 0.04, -205),
    new THREE.Vector3(-26, 0.04, -162),
    new THREE.Vector3(26, 0.04, -118),
    new THREE.Vector3(-24, 0.04, -74),
    new THREE.Vector3(20, 0.04, -34),
    new THREE.Vector3(-8, 0.04, -6),
    new THREE.Vector3(0, 0.04, 12),
  ]);
}

// Build composite 3D Little Angel (Angelito) guide with animated wings, golden halo, robe, and guiding star
export function buildAngelGuideGroup(glowTexture: THREE.CanvasTexture): {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  haloMesh: THREE.Mesh;
  pointLight: THREE.PointLight;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Flowing White & Gold-Trimmed Robe (LatheGeometry)
  const robePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.36, 0.35),
    new THREE.Vector2(0.24, 0.85),
    new THREE.Vector2(0.18, 1.12),
    new THREE.Vector2(0.0, 1.15),
  ];
  const robeGeo = new THREE.LatheGeometry(robePts, 24);
  const robeMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.35,
    roughness: 0.42,
    metalness: 0.08,
  });
  const robeMesh = new THREE.Mesh(robeGeo, robeMat);
  group.add(robeMesh);

  // Golden sash & hem trim
  const trimGeo = new THREE.TorusGeometry(0.44, 0.032, 8, 24);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    metalness: 0.8,
    roughness: 0.2,
  });
  const hemMesh = new THREE.Mesh(trimGeo, goldMat);
  hemMesh.rotation.x = Math.PI / 2;
  hemMesh.position.y = 0.03;
  group.add(hemMesh);

  const sashGeo = new THREE.TorusGeometry(0.22, 0.028, 8, 20);
  const sashMesh = new THREE.Mesh(sashGeo, goldMat);
  sashMesh.rotation.x = Math.PI / 2;
  sashMesh.position.y = 0.88;
  group.add(sashMesh);
  disposables.push(robeGeo, robeMat, trimGeo, goldMat, sashGeo);

  // 2. Angel Head & Warm Hair Crown
  const headGeo = new THREE.SphereGeometry(0.21, 18, 16);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xfde68a,
    emissiveIntensity: 0.18,
    roughness: 0.45,
  });
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.position.y = 1.32;
  group.add(headMesh);

  const hairGeo = new THREE.SphereGeometry(0.225, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.5,
    metalness: 0.2,
  });
  const hairMesh = new THREE.Mesh(hairGeo, hairMat);
  hairMesh.position.y = 1.34;
  hairMesh.rotation.x = -0.22;
  group.add(hairMesh);
  disposables.push(headGeo, headMat, hairGeo, hairMat);

  // 3. Floating Golden Halo
  const haloGeo = new THREE.TorusGeometry(0.24, 0.028, 10, 28);
  const haloMesh = new THREE.Mesh(haloGeo, goldMat);
  haloMesh.rotation.x = Math.PI / 2;
  haloMesh.position.y = 1.66;
  group.add(haloMesh);
  disposables.push(haloGeo);

  // 4. Sculpted Feathered Angel Wings (Left & Right Pivots)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.25, 0.42, 0.82, 0.68, 0.96, 0.34);
  wingShape.bezierCurveTo(0.84, 0.08, 0.62, -0.18, 0.48, -0.42);
  wingShape.bezierCurveTo(0.28, -0.34, 0.12, -0.2, 0, -0.08);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.12,
  });
  disposables.push(wingGeo, wingMat);

  const leftWing = new THREE.Group();
  leftWing.position.set(-0.12, 0.96, -0.14);
  const leftWingMesh = new THREE.Mesh(wingGeo, wingMat);
  leftWingMesh.scale.x = -1;
  leftWing.add(leftWingMesh);
  group.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.12, 0.96, -0.14);
  const rightWingMesh = new THREE.Mesh(wingGeo, wingMat);
  rightWing.add(rightWingMesh);
  group.add(rightWing);

  // 5. Guiding Star Light Held in Front + Soft Golden Aura
  const starGeo = new THREE.OctahedronGeometry(0.12, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.position.set(0, 0.88, 0.36);
  group.add(starMesh);

  const auraMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xfde68a,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.85,
  });
  const auraSprite = new THREE.Sprite(auraMat);
  auraSprite.position.set(0, 0.95, 0.15);
  auraSprite.scale.set(3.2, 3.2, 1);
  group.add(auraSprite);

  const pointLight = new THREE.PointLight(0xfde68a, 18, 24, 1.4);
  pointLight.position.set(0, 1.0, 0.4);
  group.add(pointLight);
  disposables.push(starGeo, starMat, auraMat);

  return {
    group,
    leftWing,
    rightWing,
    haloMesh,
    pointLight,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

