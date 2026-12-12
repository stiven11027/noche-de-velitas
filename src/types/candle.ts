export type CandleShape = 'classic' | 'square' | 'heart' | 'star' | 'lantern' | 'spiral' | 'chalice';

export type CandleColorId =
  | 'amber'
  | 'crimson'
  | 'ivory'
  | 'emerald'
  | 'sky'
  | 'violet'
  | 'rose';

export type ScenePhase = 'path' | 'lighting' | 'tree';

export interface CandleData {
  id: string;
  name: string;
  wish: string;
  shape: CandleShape;
  color: CandleColorId;
  isMine: boolean;
  isLit: boolean;
  pathOrder: number;
  createdAt: string;
}

export interface CandleColorOption {
  id: CandleColorId;
  label: string;
  waxHex: string;
  waxShadeHex: string;
  glowHex: string;
  ringClass: string;
}

export interface CandleShapeOption {
  id: CandleShape;
  label: string;
  subtitle: string;
}

export const CANDLE_COLORS: CandleColorOption[] = [
  {
    id: 'amber',
    label: 'Dorado Miel',
    waxHex: '#F59E0B',
    waxShadeHex: '#B45309',
    glowHex: '#FCD34D',
    ringClass: 'ring-amber-400',
  },
  {
    id: 'crimson',
    label: 'Rojo Nochebuena',
    waxHex: '#DC2626',
    waxShadeHex: '#991B1B',
    glowHex: '#FB7185',
    ringClass: 'ring-red-400',
  },
  {
    id: 'ivory',
    label: 'Blanco Marfil',
    waxHex: '#F8FAFC',
    waxShadeHex: '#CBD5E1',
    glowHex: '#FDE68A',
    ringClass: 'ring-slate-200',
  },
  {
    id: 'emerald',
    label: 'Verde Esmeralda',
    waxHex: '#10B981',
    waxShadeHex: '#047857',
    glowHex: '#6EE7B7',
    ringClass: 'ring-emerald-400',
  },
  {
    id: 'sky',
    label: 'Azul Medianoche',
    waxHex: '#38BDF8',
    waxShadeHex: '#0369A1',
    glowHex: '#BAE6FD',
    ringClass: 'ring-sky-400',
  },
  {
    id: 'violet',
    label: 'Violeta Adviento',
    waxHex: '#A855F7',
    waxShadeHex: '#6B21A8',
    glowHex: '#E9D5FF',
    ringClass: 'ring-purple-400',
  },
  {
    id: 'rose',
    label: 'Rosa Aurora',
    waxHex: '#F43F5E',
    waxShadeHex: '#BE123C',
    glowHex: '#FDA4AF',
    ringClass: 'ring-rose-400',
  },
];

export const CANDLE_SHAPES: CandleShapeOption[] = [
  {
    id: 'classic',
    label: 'Clásica',
    subtitle: 'Cilindro tradicional con gotas de cera',
  },
  {
    id: 'square',
    label: 'Cuadrada',
    subtitle: 'Cuerpo recto con bordes suaves',
  },
  {
    id: 'heart',
    label: 'Corazón',
    subtitle: 'Una luz encendida con amor',
  },
  {
    id: 'lantern',
    label: 'Farol',
    subtitle: 'Vela resguardada en farolillo de papel',
  },
  {
    id: 'spiral',
    label: 'Espiral',
    subtitle: 'Cuerpo torneado en hélice festiva',
  },
  {
    id: 'chalice',
    label: 'Cáliz',
    subtitle: 'Base esculpida con copa luminosa',
  },
];

export function getColorOption(id: CandleColorId): CandleColorOption {
  return CANDLE_COLORS.find((c) => c.id === id) ?? CANDLE_COLORS[0];
}

export function getShapeOption(id: CandleShape): CandleShapeOption {
  return CANDLE_SHAPES.find((s) => s.id === id) ?? CANDLE_SHAPES[0];
}
