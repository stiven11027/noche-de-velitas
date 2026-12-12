import React, { useEffect } from 'react';
import { CandleColorId, CandleShape } from '../types/candle';
import { PersonalizationWizard } from './PersonalizationWizard';
import { X } from 'lucide-react';

interface PersonalizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialName: string;
  initialWish: string;
  initialShape: CandleShape;
  initialColor: CandleColorId;
  isSaving: boolean;
  onSaveCandle: (payload: {
    name: string;
    wish: string;
    shape: CandleShape;
    color: CandleColorId;
    isMine: boolean;
  }) => Promise<void>;
}

export const PersonalizationModal: React.FC<PersonalizationModalProps> = ({
  isOpen,
  onClose,
  initialName,
  initialWish,
  initialShape,
  initialColor,
  isSaving,
  onSaveCandle,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#03050a]/88 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalize-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-[#11141c] border border-white/[.12] rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] shadow-[0_18px_48px_rgba(0,0,0,.42)]">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[.08] bg-[#0d1017] shrink-0">
          <div className="min-w-0">
            <h2
              id="personalize-modal-title"
              className="font-display text-base sm:text-lg font-semibold text-amber-100"
            >
              Diseña tu vela
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 leading-snug">
              Elige un nombre, una forma y un color
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Cerrar personalización"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-3.5 sm:p-5">
          <PersonalizationWizard
            key={`${initialName}-${initialShape}-${initialColor}-${isOpen ? 'open' : 'closed'}`}
            initialName={initialName}
            initialWish={initialWish}
            initialShape={initialShape}
            initialColor={initialColor}
            isSaving={isSaving}
            onSaveCandle={onSaveCandle}
            embeddedInModal={true}
          />
        </div>
      </div>
    </div>
  );
};
