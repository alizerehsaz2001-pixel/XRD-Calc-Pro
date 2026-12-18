import React, { useEffect, useRef, useState } from 'react';
import { CrystalSystem } from '../../types';
import {
  BrillouinZoneMesh,
  ReciprocalMetricData,
  Vec3,
  estimateRelativeIntensity,
  evaluateEwaldExcitation,
  getLabRecipVector,
  norm,
  normalizeVec,
  rotateByGoniometer
} from './reciprocalPhysics';

export interface ActiveNodeDiagnostics {
  h: number;
  k: number;
  l: number;
  gVec: Vec3 & { length: number; dSpacing: number; qMagnitude: number };
  rule: { status: string; reason: string };
  isAllowed: boolean;
  hasBraggSolution: boolean;
  thetaDeg: number;
  twoThetaDeg: number;
  lpFactor: number;
  s_g: number;
  isEwaldActive: boolean;
  isWithinLimitingSphere: boolean;
  relIntensity: number;
}

interface ProjectedHitNode {
  h: number;
  k: number;
  l: number;
  x: number;
  y: number;
  z: number;
  hitRadius: number;
}

export interface ReciprocalViewport3DProps {
  system: CrystalSystem;
  metricTensor: ReciprocalMetricData;
  brillouinZone: BrillouinZoneMesh;
  maxIndex: number;
  parsedHKLs: [number, number, number][];
  hoveredNode: [number, number, number] | null;
  setHoveredNode: React.Dispatch<React.SetStateAction<[number, number, number] | null>>;
  manualProbe: [number, number, number];
  setManualProbe: React.Dispatch<React.SetStateAction<[number, number, number]>>;
  onToggleHKLNode: (h: number, k: number, l: number) => void;
  validateSelectionRule: (sys: CrystalSystem, hkl: [number, number, number]) => { status: string; reason: string };
  wavelength: number;
  beamTiltOmega: number;
  goniometerPhi: number;
  goniometerChi: number;
  excitationTolerance: number;
  projectionMode: 'perspective' | 'ortho';
  showEwaldSphere: boolean;
  showLimitingSphere: boolean;
  showBrillouinZone: boolean;
  showRecipVectors: boolean;
  showRelrodGlow: boolean;
  filterAllowedOnly: boolean;
  laueZoneFilter: 'ALL' | 'ZOLZ' | 'FOLZ' | 'SOLZ';
  zoneAxis: [number, number, number];
  recipRotation: { x: number; y: number };
  setRecipRotation: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  recipZoom: number;
  setRecipZoom: React.Dispatch<React.SetStateAction<number>>;
  recipPan: { x: number; y: number };
  setRecipPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  isOrbiting: boolean;
  setIsOrbiting: React.Dispatch<React.SetStateAction<boolean>>;
  activeNodeDiagnostics: ActiveNodeDiagnostics;
  ewaldResonantCount: number;
}

export const ReciprocalViewport3D: React.FC<ReciprocalViewport3DProps> = ({
  system,
  metricTensor,
  brillouinZone,
  maxIndex,
  parsedHKLs,
  hoveredNode,
  setHoveredNode,
  manualProbe,
  setManualProbe,
  onToggleHKLNode,
  validateSelectionRule,
  wavelength,
  beamTiltOmega,
  goniometerPhi,
  goniometerChi,
  excitationTolerance,
  projectionMode,
  showEwaldSphere,
  showLimitingSphere,
  showBrillouinZone,
  showRecipVectors,
  showRelrodGlow,
  filterAllowedOnly,
  laueZoneFilter,
  zoneAxis,
  recipRotation,
  setRecipRotation,
  recipZoom,
  setRecipZoom,
  recipPan,
  setRecipPan,
  setIsOrbiting,
  activeNodeDiagnostics,
  ewaldResonantCount
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const projectedHitsRef = useRef<ProjectedHitNode[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const clickStartPos = useRef({ x: 0, y: 0 });
  const [viewportTick, setViewportTick] = useState(0);

  // Re-render on container resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setViewportTick((t) => t + 1));
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  const k0Exact = 1 / Math.max(0.005, wavelength);
  const latticeEnvelope =
    maxIndex * Math.max(metricTensor.aStar, metricTensor.bStar, metricTensor.cStar, 0.15);
  const isTemLocalCapMode = k0Exact > latticeEnvelope * 5.5;

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    clickStartPos.current = { x: e.clientX, y: e.clientY };
    if (e.button === 0 && !e.shiftKey) {
      setIsOrbiting(false);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isDragging) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      setDragStart({ x: e.clientX, y: e.clientY });
      if (e.shiftKey || e.button === 1) {
        setRecipPan((prev) => ({ x: prev.x + dx * 0.85, y: prev.y + dy * 0.85 }));
      } else {
        setRecipRotation((prev) => ({
          x: Math.max(-89, Math.min(89, prev.x - dy * 0.45)),
          y: prev.y + dx * 0.45
        }));
      }
      return;
    }

    // O(N_visible) hit-test directly against cached visible screen coordinates
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let bestNode: ProjectedHitNode | null = null;
    let bestScore = Infinity;

    for (const hit of projectedHitsRef.current) {
      const d = Math.hypot(mx - hit.x, my - hit.y);
      if (d <= hit.hitRadius) {
        // Prefer closer screen match, breaking ties by front-most z
        const score = d - hit.z * 2.5;
        if (score < bestScore) {
          bestScore = score;
          bestNode = hit;
        }
      }
    }

    const found: [number, number, number] | null = bestNode
      ? [bestNode.h, bestNode.k, bestNode.l]
      : null;

    setHoveredNode((prev) => {
      if (prev === null && found === null) return prev;
      if (prev && found && prev[0] === found[0] && prev[1] === found[1] && prev[2] === found[2]) {
        return prev;
      }
      return found;
    });
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(false);
    if (
      Math.abs(e.clientX - clickStartPos.current.x) < 5 &&
      Math.abs(e.clientY - clickStartPos.current.y) < 5
    ) {
      if (hoveredNode) {
        setManualProbe(hoveredNode);
        onToggleHKLNode(hoveredNode[0], hoveredNode[1], hoveredNode[2]);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.09 : 0.92;
    setRecipZoom((z) => Math.max(0.35, Math.min(4.0, z * factor)));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const width = rect.width;
    const height = rect.height;

    // Deep calibrated optical darkroom gradient (#070B14)
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      12,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    bgGrad.addColorStop(0, '#0b1426');
    bgGrad.addColorStop(0.55, '#070B14');
    bgGrad.addColorStop(1, '#04070e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle precision coordinate grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    const gridStep = 40;
    for (let x = (width / 2) % gridStep; x < width; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = (height / 2) % gridStep; y < height; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const cx = width / 2 + recipPan.x;
    const cy = height / 2 + recipPan.y;
    const scaleBase = Math.min(width, height) * 0.37 * recipZoom;
    const refScaleAxis = Math.max(
      0.1,
      maxIndex * ((metricTensor.aStar + metricTensor.bStar + metricTensor.cStar) / 3)
    );
    const scale = scaleBase / refScaleAxis;

    const rx = (recipRotation.x * Math.PI) / 180;
    const ry = (recipRotation.y * Math.PI) / 180;
    const cosRx = Math.cos(rx);
    const sinRx = Math.sin(rx);
    const cosRy = Math.cos(ry);
    const sinRy = Math.sin(ry);
    const cameraDistance = (refScaleAxis + 1.4) * 2.5;

    const project = (gx: number, gy: number, gz: number) => {
      const x1 = gx * cosRy - gz * sinRy;
      const z1 = gx * sinRy + gz * cosRy;
      const y2 = gy * cosRx - z1 * sinRx;
      const z2 = gy * sinRx + z1 * cosRx;

      let depthFactor = 1;
      if (projectionMode === 'perspective') {
        depthFactor = Math.max(0.18, 1 - z2 / cameraDistance);
      }
      return {
        x: cx + (x1 * scale) / depthFactor,
        y: cy + (y2 * scale) / depthFactor,
        z: z2,
        depthFactor
      };
    };

    const isNodeVisible = (h: number, k: number, l: number) => {
      if (laueZoneFilter !== 'ALL') {
        const zoneOrder = zoneAxis[0] * h + zoneAxis[1] * k + zoneAxis[2] * l;
        if (laueZoneFilter === 'ZOLZ' && zoneOrder !== 0) return false;
        if (laueZoneFilter === 'FOLZ' && Math.abs(zoneOrder) !== 1) return false;
        if (laueZoneFilter === 'SOLZ' && Math.abs(zoneOrder) !== 2) return false;
      }
      if (filterAllowedOnly) {
        if (h === 0 && k === 0 && l === 0) return true;
        return validateSelectionRule(system, [h, k, l]).status === 'Allowed';
      }
      return true;
    };

    type DrawElement = { z: number; render: () => void };
    const elements: DrawElement[] = [];
    const hitList: ProjectedHitNode[] = [];

    const ewaldBase = evaluateEwaldExcitation({ x: 0, y: 0, z: 0 }, wavelength, beamTiltOmega);
    const k0Vec = ewaldBase.k0Vec;
    const ewaldCenter = ewaldBase.ewaldCenter;

    // 1. Reciprocal Lattice Mesh Edges & Nodes
    const nodeCache = new Map<
      string,
      {
        gVec: ReturnType<typeof getLabRecipVector>;
        p: ReturnType<typeof project>;
        visible: boolean;
      }
    >();

    for (let h = -maxIndex; h <= maxIndex; h++) {
      for (let k = -maxIndex; k <= maxIndex; k++) {
        for (let l = -maxIndex; l <= maxIndex; l++) {
          const visible = isNodeVisible(h, k, l);
          if (!visible) continue;
          const gVec = getLabRecipVector(h, k, l, metricTensor, goniometerPhi, goniometerChi);
          const p = project(gVec.x, gVec.y, gVec.z);
          nodeCache.set(`${h},${k},${l}`, { gVec, p, visible });
        }
      }
    }

    for (let h = -maxIndex; h <= maxIndex; h++) {
      for (let k = -maxIndex; k <= maxIndex; k++) {
        for (let l = -maxIndex; l <= maxIndex; l++) {
          const cur = nodeCache.get(`${h},${k},${l}`);
          if (!cur) continue;

          const neighborCoords: [number, number, number][] = [
            [h + 1, k, l],
            [h, k + 1, l],
            [h, k, l + 1]
          ];
          for (const [nh, nk, nl] of neighborCoords) {
            const nxt = nodeCache.get(`${nh},${nk},${nl}`);
            if (!nxt) continue;
            const p1 = cur.p;
            const p2 = nxt.p;
            elements.push({
              z: (p1.z + p2.z) / 2,
              render: () => {
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
                ctx.lineWidth = 0.85;
                ctx.stroke();
              }
            });
          }

          if (h === 0 && k === 0 && l === 0) continue;

          const isSelected = parsedHKLs.some((pt) => pt[0] === h && pt[1] === k && pt[2] === l);
          const rule = validateSelectionRule(system, [h, k, l]);
          const isAllowed = rule.status === 'Allowed';
          const { sg } = evaluateEwaldExcitation(cur.gVec, wavelength, beamTiltOmega);
          const isEwaldActive = showEwaldSphere && Math.abs(sg) <= excitationTolerance;
          const relIntensity = estimateRelativeIntensity(system, h, k, l, isAllowed, cur.gVec.length);

          // Thin-foil Relrod excitation spike along rotated c*
          if (showRelrodGlow && isAllowed && (isEwaldActive || isSelected)) {
            const cStarLab = rotateByGoniometer(
              metricTensor.cStarVec,
              goniometerPhi,
              goniometerChi
            );
            const cDir = normalizeVec(cStarLab);
            const relHalf = Math.min(0.28 * metricTensor.cStar, excitationTolerance * 2.2 + 0.04);
            const rTop = project(
              cur.gVec.x + cDir.x * relHalf,
              cur.gVec.y + cDir.y * relHalf,
              cur.gVec.z + cDir.z * relHalf
            );
            const rBot = project(
              cur.gVec.x - cDir.x * relHalf,
              cur.gVec.y - cDir.y * relHalf,
              cur.gVec.z - cDir.z * relHalf
            );
            elements.push({
              z: cur.p.z - 0.015,
              render: () => {
                ctx.beginPath();
                ctx.moveTo(rBot.x, rBot.y);
                ctx.lineTo(rTop.x, rTop.y);
                ctx.strokeStyle = isEwaldActive
                  ? 'rgba(251, 191, 36, 0.85)'
                  : 'rgba(52, 211, 153, 0.55)';
                ctx.lineWidth = isEwaldActive ? 2.4 : 1.6;
                ctx.stroke();
              }
            });
          }

          const isHovered =
            hoveredNode && hoveredNode[0] === h && hoveredNode[1] === k && hoveredNode[2] === l;
          const isManual =
            manualProbe[0] === h && manualProbe[1] === k && manualProbe[2] === l;
          const isProbeActive = Boolean(isHovered || isManual);

          const intensityScale = isAllowed ? 0.72 + 0.45 * Math.sqrt(relIntensity) : 0.85;
          const baseRadius = (isSelected ? 6.6 : isProbeActive ? 6.8 : 4.4) * intensityScale;
          const radius = baseRadius * Math.min(1.4, Math.max(0.65, recipZoom));

          hitList.push({
            h,
            k,
            l,
            x: cur.p.x,
            y: cur.p.y,
            z: cur.p.z,
            hitRadius: Math.max(13, radius + 7)
          });

          elements.push({
            z: cur.p.z,
            render: () => {
              const { x: px, y: py } = cur.p;
              if (isEwaldActive && isAllowed) {
                ctx.beginPath();
                ctx.arc(px, py, radius + (showRelrodGlow ? 6 : 3.5), 0, 2 * Math.PI);
                ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
                ctx.fill();
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 1.5;
                ctx.stroke();
              }

              if (isProbeActive) {
                ctx.beginPath();
                const boxR = radius + 5;
                ctx.rect(px - boxR, py - boxR, boxR * 2, boxR * 2);
                ctx.strokeStyle = isHovered ? '#22d3ee' : '#c084fc';
                ctx.lineWidth = 1.4;
                ctx.setLineDash([3, 2]);
                ctx.stroke();
                ctx.setLineDash([]);
              }

              ctx.beginPath();
              if (isAllowed) {
                const grad = ctx.createRadialGradient(
                  px - radius * 0.35,
                  py - radius * 0.35,
                  radius * 0.1,
                  px,
                  py,
                  radius
                );
                if (isEwaldActive) {
                  grad.addColorStop(0, '#fef08a');
                  grad.addColorStop(0.55, '#f59e0b');
                  grad.addColorStop(1, '#78350f');
                } else if (isSelected) {
                  grad.addColorStop(0, '#a7f3d0');
                  grad.addColorStop(0.55, '#10b981');
                  grad.addColorStop(1, '#064e3b');
                } else {
                  grad.addColorStop(0, '#6ee7b7');
                  grad.addColorStop(0.65, '#059669');
                  grad.addColorStop(1, '#022c22');
                }
                ctx.arc(px, py, radius, 0, 2 * Math.PI);
                ctx.fillStyle = grad;
                ctx.strokeStyle = isSelected
                  ? '#34d399'
                  : isEwaldActive
                  ? '#fcd34d'
                  : '#047857';
                ctx.lineWidth = isSelected || isProbeActive ? 1.5 : 0.8;
              } else {
                // Hollow / crimson diamond for systematically extinct nodes
                ctx.moveTo(px - radius, py);
                ctx.lineTo(px, py - radius);
                ctx.lineTo(px + radius, py);
                ctx.lineTo(px, py + radius);
                ctx.closePath();
                ctx.fillStyle = isSelected ? '#dc2626' : 'rgba(127, 29, 29, 0.58)';
                ctx.strokeStyle = isSelected ? '#fca5a5' : 'rgba(248, 113, 113, 0.65)';
                ctx.lineWidth = isSelected || isProbeActive ? 1.3 : 0.8;
              }

              ctx.globalAlpha = isSelected || isProbeActive || isEwaldActive ? 1.0 : 0.72;
              ctx.fill();
              ctx.stroke();
              ctx.globalAlpha = 1.0;

              if (isSelected || isProbeActive || (isEwaldActive && isAllowed)) {
                ctx.fillStyle = isEwaldActive
                  ? '#fde047'
                  : isSelected
                  ? '#f8fafc'
                  : isHovered
                  ? '#22d3ee'
                  : '#e879f9';
                ctx.font = isProbeActive ? 'bold 10px monospace' : 'bold 8.5px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(`(${h}${k}${l})`, px, py - radius - (isProbeActive ? 7 : 5));
              }
            }
          });
        }
      }
    }

    projectedHitsRef.current = hitList;

    // 2. Exact 3D Wigner-Seitz 1st Brillouin Zone Voronoi Polyhedron
    if (showBrillouinZone && brillouinZone.vertices.length > 0) {
      const bzProj = brillouinZone.vertices.map((v) => {
        const vr = rotateByGoniometer(v, goniometerPhi, goniometerChi);
        return project(vr.x, vr.y, vr.z);
      });

      for (const face of brillouinZone.faces) {
        if (face.length < 3) continue;
        const pts = face.map((idx) => bzProj[idx]);
        const avgZ = pts.reduce((acc, pt) => acc + pt.z, 0) / pts.length;
        elements.push({
          z: avgZ - 0.05,
          render: () => {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
            ctx.fill();
          }
        });
      }

      for (const [i1, i2] of brillouinZone.edges) {
        const p1 = bzProj[i1];
        const p2 = bzProj[i2];
        elements.push({
          z: (p1.z + p2.z) / 2,
          render: () => {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
            ctx.lineWidth = 1.15;
            ctx.setLineDash([3, 2.5]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        });
      }
    }

    // 3. True-Scale 3D Ewald Sphere or Exact Local TEM Tangent Cap (Radius = 1/λ)
    if (showEwaldSphere) {
      if (!isTemLocalCapMode) {
        // Draw exact depth-faded geodesic rings centered at C = -k0 with true radius k0 = 1/λ
        const cProj = project(ewaldCenter.x, ewaldCenter.y, ewaldCenter.z);
        const rings: { kind: 'eq' | 'mer1' | 'mer2' | 'lat+35' | 'lat-35'; color: string; lw: number }[] = [
          { kind: 'eq', color: 'rgba(34, 211, 238, 0.65)', lw: 1.6 },
          { kind: 'mer1', color: 'rgba(56, 189, 248, 0.34)', lw: 1.0 },
          { kind: 'mer2', color: 'rgba(56, 189, 248, 0.28)', lw: 1.0 },
          { kind: 'lat+35', color: 'rgba(56, 189, 248, 0.20)', lw: 0.8 },
          { kind: 'lat-35', color: 'rgba(56, 189, 248, 0.20)', lw: 0.8 }
        ];

        const divs = 64;
        for (const rSpec of rings) {
          const pts: ReturnType<typeof project>[] = [];
          for (let i = 0; i <= divs; i++) {
            const ang = (i / divs) * 2 * Math.PI;
            let px = ewaldCenter.x;
            let py = ewaldCenter.y;
            let pz = ewaldCenter.z;

            if (rSpec.kind === 'eq') {
              px += k0Exact * Math.cos(ang);
              py += k0Exact * Math.sin(ang);
            } else if (rSpec.kind === 'mer1') {
              px += k0Exact * Math.cos(ang);
              pz += k0Exact * Math.sin(ang);
            } else if (rSpec.kind === 'mer2') {
              py += k0Exact * Math.cos(ang);
              pz += k0Exact * Math.sin(ang);
            } else {
              const lat = rSpec.kind === 'lat+35' ? Math.PI / 5 : -Math.PI / 5;
              const subR = k0Exact * Math.cos(lat);
              px += subR * Math.cos(ang);
              py += subR * Math.sin(ang);
              pz += k0Exact * Math.sin(lat);
            }
            pts.push(project(px, py, pz));
          }

          for (let i = 0; i < divs; i++) {
            const p1 = pts[i];
            const p2 = pts[i + 1];
            const segZ = (p1.z + p2.z) / 2;
            const isFront = segZ >= cProj.z;
            elements.push({
              z: segZ,
              render: () => {
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.strokeStyle = rSpec.color;
                ctx.globalAlpha = isFront ? 1.0 : 0.35;
                ctx.lineWidth = isFront ? rSpec.lw : rSpec.lw * 0.75;
                ctx.stroke();
                ctx.globalAlpha = 1.0;
              }
            });
          }
        }
      } else {
        // Exact spherical cap on true Ewald sphere of radius k0 around O(000)
        // Sphere points satisfy r = C + k0 * u_hat where u_hat is perturbed around k0_hat
        const kHat = normalizeVec(k0Vec);
        const ortho1 = normalizeVec({ x: -kHat.y, y: kHat.x, z: 0 });
        const ortho2: Vec3 = { x: 0, y: 0, z: 1 };
        const patchRadius = Math.min(k0Exact * 0.9, latticeEnvelope * 1.45);
        const maxAlpha = Math.asin(Math.min(0.95, patchRadius / k0Exact));

        const rings = 4;
        const sectors = 36;
        const pointAt = (radialFrac: number, az: number) => {
          const alpha = radialFrac * maxAlpha;
          const sinA = Math.sin(alpha);
          const cosA = Math.cos(alpha);
          const u = {
            x: kHat.x * cosA + (ortho1.x * Math.cos(az) + ortho2.x * Math.sin(az)) * sinA,
            y: kHat.y * cosA + (ortho1.y * Math.cos(az) + ortho2.y * Math.sin(az)) * sinA,
            z: kHat.z * cosA + (ortho1.z * Math.cos(az) + ortho2.z * Math.sin(az)) * sinA
          };
          return project(
            ewaldCenter.x + k0Exact * u.x,
            ewaldCenter.y + k0Exact * u.y,
            ewaldCenter.z + k0Exact * u.z
          );
        };

        for (let r = 1; r <= rings; r++) {
          const rf = r / rings;
          for (let s = 0; s < sectors; s++) {
            const p1 = pointAt(rf, (s / sectors) * 2 * Math.PI);
            const p2 = pointAt(rf, ((s + 1) / sectors) * 2 * Math.PI);
            elements.push({
              z: (p1.z + p2.z) / 2,
              render: () => {
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.strokeStyle =
                  r === rings ? 'rgba(34, 211, 238, 0.55)' : 'rgba(34, 211, 238, 0.25)';
                ctx.lineWidth = r === rings ? 1.4 : 0.9;
                ctx.stroke();
              }
            });
          }
        }
        for (let s = 0; s < 8; s++) {
          const az = (s / 8) * 2 * Math.PI;
          for (let r = 0; r < rings; r++) {
            const p1 = pointAt(r / rings, az);
            const p2 = pointAt((r + 1) / rings, az);
            elements.push({
              z: (p1.z + p2.z) / 2,
              render: () => {
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
                ctx.lineWidth = 0.9;
                ctx.stroke();
              }
            });
          }
        }
      }
    }

    // 4. Limiting Sphere of Reflection (Radius = 2/λ centered at O(000))
    if (showLimitingSphere && !isTemLocalCapMode) {
      const rLim = 2 * k0Exact;
      const limRings = [
        { plane: 'xy', color: 'rgba(244, 63, 94, 0.36)' },
        { plane: 'xz', color: 'rgba(244, 63, 94, 0.22)' },
        { plane: 'yz', color: 'rgba(244, 63, 94, 0.22)' }
      ] as const;

      const divs = 48;
      for (const ring of limRings) {
        const pts: ReturnType<typeof project>[] = [];
        for (let i = 0; i <= divs; i++) {
          const ang = (i / divs) * 2 * Math.PI;
          const x = ring.plane === 'yz' ? 0 : rLim * Math.cos(ang);
          const y =
            ring.plane === 'xy' ? rLim * Math.sin(ang) : ring.plane === 'yz' ? rLim * Math.cos(ang) : 0;
          const z = ring.plane === 'xy' ? 0 : rLim * Math.sin(ang);
          pts.push(project(x, y, z));
        }
        for (let i = 0; i < divs; i++) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          elements.push({
            z: (p1.z + p2.z) / 2,
            render: () => {
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.strokeStyle = ring.color;
              ctx.lineWidth = 1.0;
              ctx.setLineDash([4, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          });
        }
      }
    }

    // 5. Reciprocal Basis Axes (a*, b*, c*) rotated by goniometer
    const origin = project(0, 0, 0);
    const aLab = rotateByGoniometer(metricTensor.aStarVec, goniometerPhi, goniometerChi);
    const bLab = rotateByGoniometer(metricTensor.bStarVec, goniometerPhi, goniometerChi);
    const cLab = rotateByGoniometer(metricTensor.cStarVec, goniometerPhi, goniometerChi);
    const axSpan = maxIndex + 0.6;

    const basisSpecs = [
      { v: aLab, label: 'a* [100]', color: '#f87171' },
      { v: bLab, label: 'b* [010]', color: '#34d399' },
      { v: cLab, label: 'c* [001]', color: '#38bdf8' }
    ];

    for (const bs of basisSpecs) {
      const pEnd = project(bs.v.x * axSpan, bs.v.y * axSpan, bs.v.z * axSpan);
      elements.push({
        z: (origin.z + pEnd.z) / 2 + 0.05,
        render: () => {
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.lineTo(pEnd.x, pEnd.y);
          ctx.strokeStyle = bs.color;
          ctx.lineWidth = 2.0;
          ctx.stroke();

          const angle = Math.atan2(pEnd.y - origin.y, pEnd.x - origin.x);
          ctx.beginPath();
          ctx.moveTo(pEnd.x, pEnd.y);
          ctx.lineTo(
            pEnd.x - 8 * Math.cos(angle - Math.PI / 6),
            pEnd.y - 8 * Math.sin(angle - Math.PI / 6)
          );
          ctx.lineTo(
            pEnd.x - 8 * Math.cos(angle + Math.PI / 6),
            pEnd.y - 8 * Math.sin(angle + Math.PI / 6)
          );
          ctx.closePath();
          ctx.fillStyle = bs.color;
          ctx.fill();

          ctx.fillStyle = bs.color;
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(bs.label, pEnd.x + 6, pEnd.y + 3);
        }
      });
    }

    elements.push({
      z: origin.z + 0.02,
      render: () => {
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, 4.5, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = 'bold 9.5px monospace';
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.fillText('O (000)', origin.x + 7, origin.y + 12);
      }
    });

    // 6. Wavevectors k0, kh, g* & Scattering Triangle
    if (showEwaldSphere && showRecipVectors) {
      const kHat = normalizeVec(k0Vec);
      // In TEM cap mode where C is far off-screen, anchor visual k0 tail at -1.55 * latticeEnvelope along k0
      const tailDist = isTemLocalCapMode ? latticeEnvelope * 1.55 : k0Exact;
      const tailVec = {
        x: -kHat.x * tailDist,
        y: -kHat.y * tailDist,
        z: -kHat.z * tailDist
      };
      const tailProj = project(tailVec.x, tailVec.y, tailVec.z);

      const drawArrow = (
        p1: { x: number; y: number },
        p2: { x: number; y: number },
        color: string,
        label: string,
        dashed = false
      ) => {
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.0;
        if (dashed) ctx.setLineDash([4, 2]);
        ctx.stroke();
        ctx.setLineDash([]);

        const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        ctx.beginPath();
        ctx.moveTo(p2.x, p2.y);
        ctx.lineTo(p2.x - 7 * Math.cos(ang - Math.PI / 6), p2.y - 7 * Math.sin(ang - Math.PI / 6));
        ctx.lineTo(p2.x - 7 * Math.cos(ang + Math.PI / 6), p2.y - 7 * Math.sin(ang + Math.PI / 6));
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        if (label) {
          ctx.fillStyle = color;
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(label, (p1.x + p2.x) / 2 + 5, (p1.y + p2.y) / 2 - 5);
        }
      };

      if (!isTemLocalCapMode) {
        elements.push({
          z: tailProj.z,
          render: () => {
            ctx.beginPath();
            ctx.arc(tailProj.x, tailProj.y, 4.2, 0, 2 * Math.PI);
            ctx.fillStyle = '#22d3ee';
            ctx.fill();
            ctx.strokeStyle = '#0891b2';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.font = 'bold 9px monospace';
            ctx.fillStyle = '#67e8f9';
            ctx.textAlign = 'left';
            ctx.fillText('C (-k₀)', tailProj.x + 6, tailProj.y - 5);
          }
        });
      }

      const activeHkl = hoveredNode || manualProbe;
      if (activeHkl && !(activeHkl[0] === 0 && activeHkl[1] === 0 && activeHkl[2] === 0)) {
        const gAct = getLabRecipVector(
          activeHkl[0],
          activeHkl[1],
          activeHkl[2],
          metricTensor,
          goniometerPhi,
          goniometerChi
        );
        const pAct = project(gAct.x, gAct.y, gAct.z);

        elements.push({
          z: (tailProj.z + origin.z + pAct.z) / 3 - 0.05,
          render: () => {
            ctx.beginPath();
            ctx.moveTo(tailProj.x, tailProj.y);
            ctx.lineTo(origin.x, origin.y);
            ctx.lineTo(pAct.x, pAct.y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(192, 132, 252, 0.10)';
            ctx.fill();
          }
        });

        elements.push({
          z: (tailProj.z + pAct.z) / 2 + 0.1,
          render: () =>
            drawArrow(
              tailProj,
              pAct,
              '#c084fc',
              isTemLocalCapMode ? 'k_h (to Bragg spot)' : 'k_h = k₀ + g*'
            )
        });

        elements.push({
          z: (origin.z + pAct.z) / 2 + 0.15,
          render: () =>
            drawArrow(
              origin,
              pAct,
              '#fbbf24',
              `g*(${activeHkl[0]} ${activeHkl[1]} ${activeHkl[2]})`,
              true
            )
        });
      }

      elements.push({
        z: (tailProj.z + origin.z) / 2 + 0.1,
        render: () =>
          drawArrow(
            tailProj,
            origin,
            '#22d3ee',
            `k₀ (${k0Exact.toFixed(2)} Å⁻¹)`
          )
      });
    }

    elements.sort((a, b) => a.z - b.z);
    for (const el of elements) el.render();

    // Bottom-Left Orientation Gimbal (follows goniometer + camera rotation)
    const gx = 44;
    const gy = height - 44;
    const gLen = 22;
    const gProjectVec = (v: Vec3) => {
      const n = norm(v) || 1;
      const vx = v.x / n;
      const vy = v.y / n;
      const vz = v.z / n;
      const x1 = vx * cosRy - vz * sinRy;
      const z1 = vx * sinRy + vz * cosRy;
      const y2 = vy * cosRx - z1 * sinRx;
      return { x: gx + x1 * gLen, y: gy + y2 * gLen };
    };

    ctx.beginPath();
    ctx.arc(gx, gy, 29, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const gAxes = [
      { p: gProjectVec(aLab), color: '#f87171', label: 'a*' },
      { p: gProjectVec(bLab), color: '#34d399', label: 'b*' },
      { p: gProjectVec(cLab), color: '#38bdf8', label: 'c*' }
    ];
    for (const axis of gAxes) {
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(axis.p.x, axis.p.y);
      ctx.strokeStyle = axis.color;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(axis.p.x, axis.p.y, 2.3, 0, 2 * Math.PI);
      ctx.fillStyle = axis.color;
      ctx.fill();

      ctx.fillStyle = axis.color;
      ctx.font = 'bold 8.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        axis.label,
        axis.p.x + (axis.p.x > gx ? 4 : -12),
        axis.p.y + (axis.p.y > gy ? 6 : -3)
      );
    }

    // Top-left non-intrusive telemetry readout
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '600 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `PITCH ${Math.round(recipRotation.x)}° · YAW ${Math.round(recipRotation.y)}° · ZOOM ${(recipZoom * 100).toFixed(0)}% · k₀ = ${k0Exact.toFixed(3)} Å⁻¹${isTemLocalCapMode ? ' (TEM CAP)' : ''}`,
      14,
      54
    );
  }, [
    system,
    metricTensor,
    brillouinZone,
    maxIndex,
    parsedHKLs,
    hoveredNode,
    manualProbe,
    validateSelectionRule,
    wavelength,
    beamTiltOmega,
    goniometerPhi,
    goniometerChi,
    excitationTolerance,
    projectionMode,
    showEwaldSphere,
    showLimitingSphere,
    showBrillouinZone,
    showRecipVectors,
    showRelrodGlow,
    filterAllowedOnly,
    laueZoneFilter,
    zoneAxis,
    recipRotation,
    recipZoom,
    recipPan,
    viewportTick,
    isTemLocalCapMode,
    k0Exact,
    latticeEnvelope
  ]);

  return (
    <div
      className={`relative rounded-xl border border-slate-800 overflow-hidden bg-[#070B14] ${
        hoveredNode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        onMouseLeave={() => {
          setIsDragging(false);
          setHoveredNode(null);
        }}
        className="w-full h-[460px] block"
      />

      {/* Top-Left Camera Controls */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 z-20">
        <div className="flex rounded-lg border border-slate-800 bg-[#070B14]/90 p-0.5">
          <button
            type="button"
            title="Zoom In"
            onClick={() => setRecipZoom((z) => Math.min(4.0, z * 1.15))}
            className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 rounded text-sm font-mono font-bold transition-colors cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            title="Zoom Out"
            onClick={() => setRecipZoom((z) => Math.max(0.35, z / 1.15))}
            className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 rounded text-sm font-mono font-bold transition-colors cursor-pointer"
          >
            −
          </button>
          <button
            type="button"
            title="Reset Pan, Zoom & Camera Orbit"
            onClick={() => {
              setRecipZoom(1.15);
              setRecipPan({ x: 0, y: 0 });
              setRecipRotation({ x: 22, y: -38 });
            }}
            className="px-2.5 h-7 flex items-center justify-center text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded text-[10px] font-mono font-bold uppercase transition-colors border-l border-slate-800 cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Top-Right Compact Legend */}
      <div className="absolute top-3 right-3 z-20 pointer-events-none">
        <div className="flex flex-col gap-1 p-2.5 bg-[#070B14]/90 rounded-lg border border-slate-800 text-[9.5px] font-mono font-semibold uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-emerald-300" />
            <span className="text-emerald-300">Allowed</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-rose-700 rotate-45 border border-rose-400" />
            <span className="text-rose-300">Extinct</span>
          </div>
          {showEwaldSphere && (
            <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-yellow-200" />
              <span className="text-amber-300 tabular-nums">Bragg Active ({ewaldResonantCount})</span>
            </div>
          )}
          {showBrillouinZone && (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-0.5 bg-sky-400" />
              <span className="text-sky-300">1st BZ Polyhedron</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right Live Probe Telemetry HUD */}
      <div className="absolute bottom-3 right-3 p-3 bg-[#070B14]/95 border border-slate-800 rounded-lg text-[10px] font-mono text-slate-300 max-w-[305px] space-y-1.5 z-20">
        <div className="flex items-center justify-between border-b border-slate-800 pb-1 gap-3">
          <span className="font-bold text-cyan-300 tabular-nums">
            Target ({activeNodeDiagnostics.h} {activeNodeDiagnostics.k} {activeNodeDiagnostics.l})
          </span>
          <span
            className={`text-[9.5px] font-bold uppercase ${
              activeNodeDiagnostics.isAllowed ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {activeNodeDiagnostics.isAllowed ? '● Allowed' : '✖ Extinct'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[9.5px] tabular-nums">
          <div>
            <span className="text-slate-500">d(hkl):</span>{' '}
            <span className="font-bold text-amber-300">
              {activeNodeDiagnostics.gVec.dSpacing > 0
                ? `${activeNodeDiagnostics.gVec.dSpacing.toFixed(4)} Å`
                : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">|Q|:</span>{' '}
            <span className="font-bold text-cyan-300">
              {activeNodeDiagnostics.gVec.qMagnitude > 0
                ? `${activeNodeDiagnostics.gVec.qMagnitude.toFixed(3)} Å⁻¹`
                : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">2θ Bragg:</span>{' '}
            <span className="font-bold text-purple-300">
              {activeNodeDiagnostics.hasBraggSolution
                ? `${activeNodeDiagnostics.twoThetaDeg.toFixed(2)}°`
                : 'd < λ/2'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">s_g Error:</span>{' '}
            <span
              className={`font-bold ${
                activeNodeDiagnostics.isEwaldActive ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              {activeNodeDiagnostics.s_g >= 0 ? '+' : ''}
              {activeNodeDiagnostics.s_g.toFixed(4)} Å⁻¹
            </span>
          </div>
        </div>

        <div className="text-[9px] text-slate-400 border-t border-slate-800/80 pt-1 leading-relaxed">
          {activeNodeDiagnostics.isEwaldActive && activeNodeDiagnostics.isAllowed ? (
            <span className="text-amber-300 font-semibold">
              ● Exact Ewald Intersection (|s_g| ≤ {excitationTolerance.toFixed(3)} Å⁻¹)
            </span>
          ) : (
            <span>{activeNodeDiagnostics.rule.reason}</span>
          )}
        </div>
      </div>

      {/* Bottom-Center Viewport Controls Hint */}
      <div className="hidden sm:block absolute bottom-3 left-20 text-[9px] font-mono text-slate-500 pointer-events-none">
        Drag: Orbit · Shift+Drag: Pan · Wheel: Zoom · Click Node: Probe &amp; Toggle Buffer
      </div>
    </div>
  );
};
