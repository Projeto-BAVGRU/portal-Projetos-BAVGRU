import React, { useEffect, useState } from 'react';
import { Check, Database, KeyRound, Loader2, Shield, Trash2, X } from 'lucide-react';
import type { AccessScope } from '../../types/portal';
import { ACCESS_SCOPE_LABELS } from '../../utils/portalProjects';
import {
  deleteAccessCodeAdminApi,
  fetchAccessCodesAdminApi,
  upsertAccessCodeAdminApi,
  type AdminAccessCodesResponse,
} from '../../utils/portalApiClient';

interface AccessCodesAdminModalProps {
  isOpen: boolean;
  token: string | null;
  onClose: () => void;
  onUpdated: (message: string) => void;
}

const ORDERED_SCOPES: AccessScope[] = [
  'master',
  'ideia',
  'planejamento',
  'desenvolvimento',
  'teste',
  'operacao',
  'dashboard',
];

export const AccessCodesAdminModal: React.FC<AccessCodesAdminModalProps> = ({
  isOpen,
  token,
  onClose,
  onUpdated,
}) => {
  const [data, setData] = useState<AdminAccessCodesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [inputs, setInputs] = useState<Partial<Record<AccessScope, string>>>({});
  const [savingScope, setSavingScope] = useState<AccessScope | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCodes = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAccessCodesAdminApi(token);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar códigos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && token) {
      loadCodes();
    }
  }, [isOpen, token]);

  if (!isOpen) return null;

  const handleSaveScope = async (scope: AccessScope) => {
    if (!token) return;
    const raw = (inputs[scope] || '').trim();
    if (raw.length < 4) {
      setError('Informe um código com pelo menos 4 caracteres.');
      return;
    }
    setSavingScope(scope);
    setError(null);
    try {
      await upsertAccessCodeAdminApi(token, scope, raw);
      setInputs((prev) => ({ ...prev, [scope]: '' }));
      await loadCodes();
      onUpdated(`Código de "${ACCESS_SCOPE_LABELS[scope]}" salvo com segurança.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar código.');
    } finally {
      setSavingScope(null);
    }
  };

  const handleRemoveScope = async (scope: AccessScope) => {
    if (!token || scope === 'master') return;
    setSavingScope(scope);
    setError(null);
    try {
      await deleteAccessCodeAdminApi(token, scope);
      await loadCodes();
      onUpdated(`Código individual de "${ACCESS_SCOPE_LABELS[scope]}" removido.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao remover código.');
    } finally {
      setSavingScope(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-codes-modal-title"
    >
      <div className="bg-white w-full max-w-2xl rounded-[4px] border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="access-codes-modal-title" className="text-base font-bold">
                Administração de Códigos de Acesso
              </h2>
              <p className="text-xs text-emerald-100/80">
                Configure senhas individuais por seção e gerencie a Senha Mestra Geral
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar administração de códigos"
            className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-[4px] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-[4px] text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {loading && !data ? (
            <div className="py-10 flex items-center justify-center text-sm text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Carregando configuração...</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-[4px]">
              {ORDERED_SCOPES.map((scope) => {
                const info = data?.scopes?.[scope];
                const isLockedByEnv = Boolean(info?.lockedByEnv);
                const isSaving = savingScope === scope;
                return (
                  <div
                    key={scope}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">
                        {ACCESS_SCOPE_LABELS[scope]}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {isLockedByEnv
                          ? 'Definida pela variável PORTAL_MASTER_CODE no servidor'
                          : info?.configured
                            ? 'Código ativo configurado (armazenado com hash seguro)'
                            : scope === 'master'
                              ? 'Sem senha mestra configurada'
                              : 'Sem código próprio (somente Senha Mestra libera)'}
                      </div>
                    </div>

                    {!isLockedByEnv && (
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={inputs[scope] || ''}
                          onChange={(e) =>
                            setInputs((prev) => ({ ...prev, [scope]: e.target.value }))
                          }
                          placeholder={info?.configured ? 'Novo código...' : 'Definir código...'}
                          className="w-40 h-9 px-2.5 text-xs bg-slate-50 focus:bg-white border border-slate-300 rounded-[4px] focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveScope(scope)}
                          className="inline-flex items-center gap-1 h-9 px-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold rounded-[4px] cursor-pointer whitespace-nowrap"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <KeyRound className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                          )}
                          <span>Salvar</span>
                        </button>
                        {scope !== 'master' && info?.configured && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleRemoveScope(scope)}
                            aria-label={`Remover código de ${ACCESS_SCOPE_LABELS[scope]}`}
                            className="p-2 text-slate-400 hover:text-red-600 rounded-[4px] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Guia discreto de conexão com Supabase */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-[4px] text-xs text-slate-700 space-y-1.5">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-800" aria-hidden="true" />
              <span>
                Persistência:{' '}
                {data?.storageMode === 'supabase'
                  ? 'Conectado ao Supabase (PostgreSQL)'
                  : 'Modo de Pré-visualização (Memória do Servidor)'}
              </span>
            </div>
            {data?.storageMode === 'supabase' ? (
              <p className="text-slate-600 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  Todos os projetos, marcos, riscos, diários e códigos estão sendo gravados
                  diretamente no seu banco Supabase.
                </span>
              </p>
            ) : (
              <p className="text-slate-600 leading-relaxed">
                Para ativar a persistência definitiva no seu projeto <strong>Supabase</strong>,
                configure <code>SUPABASE_URL</code> e <code>SUPABASE_SERVICE_ROLE_KEY</code> nas
                variáveis secretas do servidor e execute o arquivo <code>supabase/schema.sql</code>{' '}
                uma única vez no SQL Editor do Supabase.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
