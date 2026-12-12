import React, { useEffect } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import type { ProjectStage, PublicPortalSummary } from '../../types/portal';
import {
  PROJECT_STAGE_CAPTIONS,
  PROJECT_STAGE_LABELS,
  formatStageCountText,
} from '../../utils/portalProjects';

interface RestrictedAccessModalProps {
  target: 'todos' | ProjectStage | null;
  summary: PublicPortalSummary;
  onClose: () => void;
}

export const RestrictedAccessModal: React.FC<RestrictedAccessModalProps> = ({
  target,
  summary,
  onClose,
}) => {
  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const sectionTitle =
    target === 'todos' ? 'Painel de Projetos BAVGRU' : PROJECT_STAGE_LABELS[target];

  const sectionSubtitle =
    target === 'todos'
      ? 'Gestão completa do portfólio e das etapas do funil'
      : PROJECT_STAGE_CAPTIONS[target];

  const publicCountLabel =
    target === 'todos'
      ? `${summary.total} ${summary.total === 1 ? 'iniciativa' : 'iniciativas'}`
      : formatStageCountText(target, summary.byStage[target] ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restricted-access-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white w-full max-w-lg rounded-[4px] border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Lock className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="restricted-access-modal-title" className="text-base font-bold">
                Acesso Restrito
              </h2>
              <p className="text-xs text-emerald-100/80">
                Seção protegida do Portal BAVGRU
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar aviso de acesso restrito"
            className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-[4px] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-[4px] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-snug">{sectionTitle}</p>
              <p className="text-xs text-slate-500 mt-0.5 leading-snug">{sectionSubtitle}</p>
            </div>
            <span className="shrink-0 px-2.5 py-1 bg-emerald-950 text-amber-300 font-mono-report tabular-nums text-xs font-semibold rounded-[4px]">
              {publicCountLabel}
            </span>
          </div>

          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-slate-600 leading-relaxed">
              Esta é uma seção restrita do Portal de Projetos BAVGRU. O acesso ao conteúdo
              detalhado depende de autorização interna e encontra-se bloqueado no momento.
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold rounded-[4px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
