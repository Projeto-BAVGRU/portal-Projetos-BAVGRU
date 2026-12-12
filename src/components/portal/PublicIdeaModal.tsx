import React, { useState } from 'react';
import { Check, Lightbulb, Loader2, Send, X } from 'lucide-react';
import type { ProjectArea } from '../../types/portal';
import { PROJECT_AREAS } from '../../utils/portalProjects';
import { submitPublicIdea } from '../../utils/portalApiClient';

interface PublicIdeaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted: (codigo: string) => void;
}

export const PublicIdeaModal: React.FC<PublicIdeaModalProps> = ({
  isOpen,
  onClose,
  onSubmitted,
}) => {
  const [titulo, setTitulo] = useState('');
  const [area, setArea] = useState<ProjectArea>('Gestão & Turno');
  const [resumo, setResumo] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [autor, setAutor] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successCode, setSuccessCode] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleResetAndClose = () => {
    setTitulo('');
    setArea('Gestão & Turno');
    setResumo('');
    setObjetivo('');
    setAutor('');
    setError(null);
    setSuccessCode(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (titulo.trim().length < 4) {
      setError('Informe um título com pelo menos 4 caracteres.');
      return;
    }
    if (resumo.trim().length < 12) {
      setError('Descreva o problema ou proposta com pelo menos 12 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPublicIdea({
        titulo: titulo.trim(),
        area,
        resumo: resumo.trim(),
        objetivo: objetivo.trim(),
        autor: autor.trim(),
      });
      setSuccessCode(res.codigo);
      onSubmitted(res.codigo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar sua sugestão.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-idea-modal-title"
    >
      <div className="bg-white w-full max-w-xl rounded-[4px] border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Lightbulb className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="public-idea-modal-title" className="text-base font-bold truncate">
                Caixa Pública de Sugestão de Ideias
              </h2>
              <p className="text-xs text-emerald-100/80">
                Envie propostas de melhoria ou novos sistemas para avaliação da BAVGRU
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Fechar janela de sugestão"
            className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-[4px] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {successCode ? (
          <div className="p-6 text-center">
            <div className="w-12 h-12 mx-auto rounded-[4px] bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Check className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              Sugestão registrada com sucesso
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Sua proposta entrou na fila de triagem da seção <strong>Ideias</strong> com o
              protocolo:
            </p>
            <div className="mt-3 inline-block px-4 py-2 bg-slate-100 border border-slate-200 rounded-[4px] font-mono-report text-base font-bold text-emerald-950">
              {successCode}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              O contador público de ideias na página inicial já foi atualizado.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setTitulo('');
                  setResumo('');
                  setObjetivo('');
                  setSuccessCode(null);
                }}
                className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                Enviar outra ideia
              </button>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                Concluir
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-[4px] text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="public-idea-title"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Título da Ideia *
              </label>
              <input
                id="public-idea-title"
                type="text"
                required
                maxLength={120}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex.: Checklist rápido de inspeção de bico de abastecimento"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="public-idea-area"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Área Operacional *
                </label>
                <select
                  id="public-idea-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value as ProjectArea)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  {PROJECT_AREAS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="public-idea-author"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Seu Nome ou Equipe (opcional)
                </label>
                <input
                  id="public-idea-author"
                  type="text"
                  maxLength={80}
                  value={autor}
                  onChange={(e) => setAutor(e.target.value)}
                  placeholder="Ex.: João Silva · Turno B"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="public-idea-summary"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Qual problema resolve ou como funciona? *
              </label>
              <textarea
                id="public-idea-summary"
                required
                rows={3}
                maxLength={1000}
                value={resumo}
                onChange={(e) => setResumo(e.target.value)}
                placeholder="Descreva a dor operacional atual e como a ideia pode ajudar na rotina da base..."
                className="w-full p-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label
                htmlFor="public-idea-goal"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Benefício Esperado (opcional)
              </label>
              <textarea
                id="public-idea-goal"
                rows={2}
                maxLength={1000}
                value={objetivo}
                onChange={(e) => setObjetivo(e.target.value)}
                placeholder="Ex.: Ganho de tempo no pátio, redução de falhas de preenchimento ou maior segurança..."
                className="w-full p-3 text-sm bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-[4px] transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4 text-amber-300" aria-hidden="true" />
                )}
                <span>Enviar Sugestão</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
