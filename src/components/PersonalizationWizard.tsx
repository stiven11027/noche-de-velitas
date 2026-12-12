import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Flame } from 'lucide-react';
import { CandleColorId, CandleShape, CANDLE_COLORS, CANDLE_SHAPES } from '../types/candle';
import { CandleSvg } from './CandleSvg';

interface PersonalizationWizardProps {
  initialName: string;
  initialWish: string;
  initialShape: CandleShape;
  initialColor: CandleColorId;
  isSaving: boolean;
  embeddedInModal?: boolean;
  onSaveCandle: (payload: { name: string; wish: string; shape: CandleShape; color: CandleColorId; isMine: boolean }) => Promise<void>;
}

const shapeIds: CandleShape[] = ['classic', 'square', 'heart'];
const colorIds: CandleColorId[] = ['amber', 'rose', 'sky', 'emerald', 'violet'];

export const PersonalizationWizard: React.FC<PersonalizationWizardProps> = ({ initialName, initialWish, initialShape, initialColor, isSaving, embeddedInModal = false, onSaveCandle }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(initialName && initialName !== 'Mi Vela Principal' ? initialName : 'Stiven');
  const [wish, setWish] = useState(initialWish || 'Que tu luz nunca se apague.');
  const [shape, setShape] = useState<CandleShape>(shapeIds.includes(initialShape) ? initialShape : 'classic');
  const [color, setColor] = useState<CandleColorId>(colorIds.includes(initialColor) ? initialColor : 'amber');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const selectedShape = useMemo(() => CANDLE_SHAPES.find((item) => item.id === shape), [shape]);
  const selectedColor = useMemo(() => CANDLE_COLORS.find((item) => item.id === color), [color]);

  const next = () => {
    if (step === 1 && !name.trim()) { setErrorMsg('Escribe el nombre que llevará tu vela.'); return; }
    setErrorMsg(null);
    setStep((value) => (value === 1 ? 2 : 3));
  };

  const saveCandle = async () => {
    if (!name.trim()) { setStep(1); setErrorMsg('Escribe el nombre que llevará tu vela.'); return; }
    await onSaveCandle({ name: name.trim(), wish: wish.trim() || 'Que tu luz nunca se apague.', shape, color, isMine: true });
  };

  return (
    <div className={embeddedInModal ? 'flex flex-col gap-3.5 sm:gap-5' : 'flex flex-col h-full bg-[#111827] border border-white/10 rounded-xl p-4 sm:p-5 gap-3.5 sm:gap-5'}>
      <div className="flex items-center justify-between gap-2">
        <div><p className="text-[10px] text-amber-300/80">Personalización</p><h3 className="text-sm sm:text-base font-semibold text-white">Paso {step} de 3</h3></div>
        <div className="flex gap-1.5" aria-label={`Paso ${step} de 3`}>{[1, 2, 3].map((item) => <span key={item} className={`h-1.5 w-8 rounded-full ${item <= step ? 'bg-amber-400' : 'bg-white/15'}`} />)}</div>
      </div>

      <div className="flex flex-col items-center justify-center py-3 sm:py-5 px-3 rounded-xl bg-gradient-to-b from-[#130C12] via-[#0F090E] to-[#090609] border border-amber-200/15">
        <p className="text-[10px] font-medium text-amber-200/80 mb-1">Una luz especial</p>
        <div className="relative flex flex-col items-center transition-[transform,opacity] duration-200 ease-out animate-preview-change" key={`${shape}-${color}`}>
          <CandleSvg shape={shape} color={color} isLit size="md" showNameInside name={name || 'Tu Nombre'} />
        </div>
        <p className="mt-1 text-[11px] text-slate-400">{selectedShape?.label} · {selectedColor?.label}</p>
      </div>

      {step === 1 && <section className="space-y-2"><label htmlFor="candle-name" className="block text-xs font-medium text-slate-300">1. Nombre para tu vela</label><input id="candle-name" type="text" maxLength={26} autoFocus value={name} onChange={(event) => { setName(event.target.value); setErrorMsg(null); }} placeholder="Ej. Stiven" className="w-full px-3.5 py-2.5 text-base bg-[#090D16] border border-amber-300/25 rounded-lg text-amber-50 placeholder:text-slate-500 focus:outline-none focus:border-amber-400" /><p className="text-[11px] text-slate-500">Este nombre permanecerá grabado en la vela hasta la punta del árbol.</p>{errorMsg && <p className="text-xs text-rose-400" role="alert">{errorMsg}</p>}</section>}

      {step === 2 && <section className="space-y-2"><p className="text-xs font-medium text-slate-300">2. Elige la forma de tu vela</p><div className="grid grid-cols-3 gap-2">{shapeIds.map((id) => { const option = CANDLE_SHAPES.find((item) => item.id === id); return <button key={id} type="button" onClick={() => setShape(id)} className={`flex min-h-[122px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-[transform,background-color,border-color] duration-150 ${shape === id ? 'border-amber-400 bg-amber-400/10 -translate-y-0.5' : 'border-white/10 bg-white/[.03] hover:border-white/25'}`} aria-pressed={shape === id}><CandleSvg shape={id} color={color} isLit size="sm" /><span className="text-xs font-semibold text-amber-100">{option?.label}</span><span className="text-[10px] text-slate-500">{id === 'classic' ? 'Tradicional' : id === 'square' ? 'Recta y firme' : 'Con amor'}</span></button>; })}</div></section>}

      {step === 3 && <section className="space-y-3"><p className="text-xs font-medium text-slate-300">3. Elige el color de tu luz</p><div className="grid grid-cols-2 sm:grid-cols-5 gap-2">{colorIds.map((id) => { const option = CANDLE_COLORS.find((item) => item.id === id); return <button key={id} type="button" onClick={() => setColor(id)} className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-center transition-[transform,background-color,border-color] duration-150 ${color === id ? 'border-amber-400 bg-amber-400/10 -translate-y-0.5' : 'border-white/10 bg-white/[.03]'}`} aria-pressed={color === id}><span className="h-6 w-6 rounded-full ring-2 ring-white/10" style={{ backgroundColor: option?.waxHex }} /><span className="text-[10px] text-slate-200">{option?.label.split(' ')[0]}</span></button>; })}</div><div className="rounded-lg border border-white/[.08] bg-white/[.03] px-3 py-2 text-[11px] text-slate-400"><span className="text-slate-500">Tu vela:</span> {name || 'Tu nombre'} · {selectedShape?.label} · {selectedColor?.label}</div><label htmlFor="candle-wish" className="block text-xs font-medium text-slate-300">Tu deseo (opcional)</label><textarea id="candle-wish" maxLength={120} rows={2} value={wish} onChange={(event) => setWish(event.target.value)} className="w-full px-3.5 py-2.5 text-sm bg-[#090D16] border border-amber-300/25 rounded-lg text-amber-50 placeholder:text-slate-500 focus:outline-none focus:border-amber-400" /></section>}

      <div className="flex items-center justify-between gap-3 pt-1">{step > 1 ? <button type="button" onClick={() => setStep((value) => (value === 3 ? 2 : 1))} className="inline-flex items-center gap-1 px-3 py-2 text-xs text-slate-300 hover:text-white"><ArrowLeft className="w-3.5 h-3.5" /> Atrás</button> : <span />}{step < 3 ? <button type="button" onClick={next} className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-amber-500 text-slate-950 rounded-lg hover:bg-amber-400">Siguiente <ArrowRight className="w-4 h-4" /></button> : <button type="button" onClick={() => void saveCandle()} disabled={isSaving} className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-amber-500 text-slate-950 rounded-lg hover:bg-amber-400 disabled:opacity-60"><Flame className="w-4 h-4" /> {isSaving ? 'Guardando...' : 'Encender mi vela'}</button>}</div>
      {step === 3 && <p className="text-center text-[11px] text-slate-500"><Check className="inline w-3.5 h-3.5 text-emerald-400" /> Lista para encender</p>}
    </div>
  );
};
