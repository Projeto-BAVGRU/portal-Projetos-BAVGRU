import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lightbulb,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type {
  AccessScope,
  AuthStatusResponse,
  ProjectStage,
  PublicPortalSummary,
} from '../../types/portal';
import {
  ACCESS_SCOPE_LABELS,
  PROJECT_STAGE_LABELS,
  formatStageCountText,
} from '../../utils/portalProjects';

interface RestrictedSectionGateProps {
  requestedScope: AccessScope;
  authStatus: AuthStatusResponse;
  summary: PublicPortalSummary;
  onUnlock: (code: string, requestedScope: AccessScope) => Promise<void>;
  onBootstrapMaster: (masterCode: string) => Promise<void>;
  onBackHome: () => void;
  onOpenPublicIdea: () => void;
}

export const RestrictedSectionGate: React.FC<RestrictedSectionGateProps> = ({
  requestedScope,
  authStatus,
  summary,
  onUnlock,
  onBootstrapMaster,
  onBackHome,
  onOpenPublicIdea,
}) => {
  const [code, setCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFirstRunSetup =
    !authStatus.masterConfigured && !authStatus.configuredScopes.includes(requestedScope);

  const isStage =
    requestedScope === 'ideia' ||
    requestedScope === 'planejamento' ||
    requestedScope === 'desenvolvimento' ||
    requestedScope === 'teste' ||
    requestedScope === 'operacao';

  const sectionTitle = isStage
    ? PROJECT_STAGE_LABELS[requestedScope as ProjectStage]
    : requestedScope === 'dashboard'
      ? 'Dashboard Executivo & Matriz de Priorização'
      : 'Portfólio Completo BAVGRU';

  const sectionPublicMetric = isStage
    ? formatStageCountText(
        requestedScope as ProjectStage,
        summary.byStage[requestedScope as ProjectStage] ?? 0
      )
    : `${summary.total} iniciativas no funil completo`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = code.trim();
    if (trimmed.length < 4) {
      setError('Informe um código com pelo menos 4 caracteres.');
      return;
    }

    if (isFirstRunSetup && trimmed !== confirmCode.trim()) {
      setError('A confirmação da senha mestra não coincide.');
      return;
    }

    setLoading(true);
    try {
      if (isFirstRunSetup) {
        await onBootstrapMaster(trimmed);
      } else {
        await onUnlock(trimmed, requestedScope);
      }
      setCode('');
      setConfirmCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código inválido.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Acesso restrito ao Portal BAVGRU"
      className="w-full max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16"
    >
      <div className="mb-5">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-950 hover:text-emerald-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Voltar à Página Inicial</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-[4px] overflow-hidden">
        <div className="bg-emerald-950 text-white px-6 py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isFirstRunSetup ? (
                <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                {isFirstRunSetup ? 'Configuração Inicial da Senha Mestra' : 'Seção de Acesso Restrito'}
              </h2>
            </div>
            <span className="text-xs font-mono-report tabular-nums text-amber-300 shrink-0">
              {sectionPublicMetric}
            </span>
          </div>
          <p className="mt-1.5 text-xs sm:text-sm text-emerald-100/85">
            {sectionTitle}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {isFirstRunSetup ? (
            <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
              <p>
                Nenhuma <strong>Senha Mestra</strong> foi cadastrada ainda neste portal. Defina a
                senha mestra inicial abaixo para desbloquear todas as seções, o Dashboard Executivo
                e a administração dos códigos individuais por etapa.
              </p>
              <p className="text-xs text-slate-500">
                A senha é protegida no servidor com hash criptográfico e poderá ser alterada ou
                sobrescrita pela variável de ambiente <code>PORTAL_MASTER_CODE</code> a qualquer
                momento.
              </p>
            </div>
          ) : (
            <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
              <p>
                <strong>Esta é uma seção restrita do Portal BAVGRU</strong> que depende de um código
                de acesso autorizado para <strong>{ACCESS_SCOPE_LABELS[requestedScope]}</strong> ou
                da <strong>Senha Mestra Geral</strong>.
              </p>
              <p className="text-xs text-slate-500">
                Atualmente existem <strong className="font-mono-report">{sectionPublicMetric}</strong>{' '}
                nesta área. Caso ainda não possua credencial, solicite o código da sua etapa à
                coordenação da BAVGRU ou contribua enviando uma nova sugestão na Caixa Pública.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-[4px] text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="restricted-access-code"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {isFirstRunSetup
                  ? 'Nova Senha Mestra Geral (mínimo 4 caracteres)'
                  : 'Código de Acesso da Seção ou Senha Mestra'}
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="restricted-access-code"
                  type={showCode ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={
                    isFirstRunSetup
                      ? 'Defina a senha mestra do administrador...'
                      : 'Digite o código de acesso ou senha mestra...'
                  }
                  className="w-full h-11 pl-9 pr-10 text-sm bg-slate-50 focus:bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  aria-label={showCode ? 'Ocultar código' : 'Mostrar código'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showCode ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {isFirstRunSetup && (
              <div>
                <label
                  htmlFor="restricted-confirm-code"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Confirmar Senha Mestra
                </label>
                <input
                  id="restricted-confirm-code"
                  type={showCode ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  value={confirmCode}
                  onChange={(e) => setConfirmCode(e.target.value)}
                  placeholder="Repita a senha mestra..."
                  className="w-full h-11 px-3 text-sm bg-slate-50 focus:bg-white border border-slate-300 rounded-[4px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-[4px] transition-colors cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4 text-amber-300" aria-hidden="true" />
              )}
              <span>
                {isFirstRunSetup ? 'Ativar Senha Mestra e Entrar' : 'Desbloquear Acesso'}
              </span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Tem uma sugestão de melhoria para a base? Não precisa de código.
            </span>
            <button
              type="button"
              onClick={onOpenPublicIdea}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-emerald-950 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>Enviar Ideia na Caixa Pública</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
