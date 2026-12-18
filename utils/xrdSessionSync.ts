import type { CrystalSystem } from '../types';
import type { GeneralLatticeParams } from '../components/selection/selectionRulesPhysics';

export const XRD_SESSION_STORAGE_KEY = 'xrd_live_session_v1';
export const XRD_SESSION_EVENT = 'xrd-session-sync';

export type XrdSessionSource = 'bragg' | 'selection' | 'phaseid' | 'manual';

export interface XrdSessionSnapshot {
  wavelength: number;
  system: CrystalSystem;
  latticeParams?: GeneralLatticeParams;
  hklInput?: string;
  peaksText?: string;
  probeHkl?: [number, number, number];
  materialLabel?: string;
  source: XrdSessionSource;
  updatedAt: number;
}

/** Map Bragg module short system codes (e.g. 'DC', 'HCP') to canonical CrystalSystem. */
export function normalizeToCrystalSystem(code: string | undefined | null): CrystalSystem {
  const raw = (code || '').trim();
  const upper = raw.toUpperCase();
  if (upper === 'DC' || upper === 'DIAMOND') return 'Diamond';
  if (upper === 'FCC') return 'FCC';
  if (upper === 'BCC') return 'BCC';
  if (upper === 'SC' || upper === 'SIMPLE CUBIC') return 'SC';
  if (upper === 'CUBIC') return 'Cubic';
  if (upper === 'HCP' || upper === 'HEXAGONAL') return 'Hexagonal';
  if (upper === 'RHOMBOHEDRAL' || upper === 'HR' || upper === 'TRIGONAL') return 'Rhombohedral';
  if (upper === 'TETRAGONAL_I' || upper === 'TI') return 'Tetragonal_I';
  if (upper === 'TETRAGONAL' || upper === 'TP') return 'Tetragonal';
  if (upper === 'ORTHORHOMBIC_I' || upper === 'OI') return 'Orthorhombic_I';
  if (upper === 'ORTHORHOMBIC_F' || upper === 'OF') return 'Orthorhombic_F';
  if (upper === 'ORTHORHOMBIC_C' || upper === 'OC') return 'Orthorhombic_C';
  if (upper === 'ORTHORHOMBIC' || upper === 'OP') return 'Orthorhombic';
  if (upper === 'MONOCLINIC_C' || upper === 'MC') return 'Monoclinic_C';
  if (upper === 'MONOCLINIC' || upper === 'MP') return 'Monoclinic';
  if (upper === 'TRICLINIC' || upper === 'AP') return 'Triclinic';
  return 'FCC';
}

/** Map canonical CrystalSystem back to Bragg module dropdown code. */
export function toBraggSystemCode(system: CrystalSystem): string {
  switch (system) {
    case 'Diamond':
      return 'DC';
    case 'Hexagonal':
      return 'Hexagonal';
    case 'Cubic':
      return 'SC';
    default:
      return system;
  }
}

export function readXrdSession(): XrdSessionSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(XRD_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<XrdSessionSnapshot>;
    if (!parsed || typeof parsed.wavelength !== 'number' || !Number.isFinite(parsed.wavelength)) {
      return null;
    }
    return {
      wavelength: parsed.wavelength,
      system: normalizeToCrystalSystem(parsed.system),
      latticeParams: parsed.latticeParams,
      hklInput: typeof parsed.hklInput === 'string' ? parsed.hklInput : undefined,
      peaksText: typeof parsed.peaksText === 'string' ? parsed.peaksText : undefined,
      probeHkl: Array.isArray(parsed.probeHkl) && parsed.probeHkl.length === 3
        ? [parsed.probeHkl[0], parsed.probeHkl[1], parsed.probeHkl[2]]
        : undefined,
      materialLabel: typeof parsed.materialLabel === 'string' ? parsed.materialLabel : undefined,
      source: parsed.source || 'manual',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function publishXrdSession(
  partial: Partial<XrdSessionSnapshot> & { source: XrdSessionSource }
): XrdSessionSnapshot {
  const existing = readXrdSession();
  const next: XrdSessionSnapshot = {
    wavelength:
      typeof partial.wavelength === 'number' && Number.isFinite(partial.wavelength) && partial.wavelength > 0
        ? partial.wavelength
        : existing?.wavelength ?? 1.5406,
    system: partial.system ?? existing?.system ?? 'FCC',
    latticeParams: partial.latticeParams ?? existing?.latticeParams,
    hklInput: partial.hklInput !== undefined ? partial.hklInput : existing?.hklInput,
    peaksText: partial.peaksText !== undefined ? partial.peaksText : existing?.peaksText,
    probeHkl: partial.probeHkl ?? existing?.probeHkl,
    materialLabel: partial.materialLabel !== undefined ? partial.materialLabel : existing?.materialLabel,
    source: partial.source,
    updatedAt: Date.now(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(XRD_SESSION_STORAGE_KEY, JSON.stringify(next));
      if (partial.wavelength && partial.wavelength > 0) {
        window.localStorage.setItem('xrd_default_wavelength', next.wavelength.toString());
      }
      window.dispatchEvent(new CustomEvent<XrdSessionSnapshot>(XRD_SESSION_EVENT, { detail: next }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function subscribeXrdSession(
  handler: (snapshot: XrdSessionSnapshot) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (evt: Event) => {
    const custom = evt as CustomEvent<XrdSessionSnapshot>;
    if (custom.detail) handler(custom.detail);
  };
  const onStorage = (evt: StorageEvent) => {
    if (evt.key === XRD_SESSION_STORAGE_KEY && evt.newValue) {
      const parsed = readXrdSession();
      if (parsed) handler(parsed);
    }
  };
  window.addEventListener(XRD_SESSION_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(XRD_SESSION_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

/** Format Bragg autosave snapshot safely for one-click import even before first live publish. */
export function readLegacyBraggSnapshot(): {
  wavelength?: number;
  system?: CrystalSystem;
  hklInput?: string;
  peaksText?: string;
  materialLabel?: string;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem('xrd_bragg_autosave') ||
      window.localStorage.getItem('xrd_bragg_current');
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const wl = parseFloat(saved?.wavelength);
    return {
      wavelength: Number.isFinite(wl) && wl > 0 ? wl : undefined,
      system: saved?.crystalSystem ? normalizeToCrystalSystem(saved.crystalSystem) : undefined,
      hklInput: typeof saved?.rawHKL === 'string' && saved.rawHKL.trim() ? saved.rawHKL : undefined,
      peaksText: typeof saved?.rawPeaks === 'string' && saved.rawPeaks.trim() ? saved.rawPeaks : undefined,
      materialLabel: saved?.materialName || saved?.sampleId || undefined,
    };
  } catch {
    return null;
  }
}
