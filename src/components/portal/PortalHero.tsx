import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  FolderKanban,
  Lightbulb,
  Lock,
  Unlock,
} from 'lucide-react';
import type { AccessScope, ProjectStage, PublicPortalSummary } from '../../types/portal';
import {
  LIVRO_DIGITAL_URL,
  PROJECT_STAGE_CAPTIONS,
  PROJECT_STAGE_LABELS,
  PROJECT_STAGE_ORDER,
  formatStageCountText,
} from '../../utils/portalProjects';

const HERO_VIDEO_SRC = '/assets/aistudio/Timelapseaeroporto_1__4cecb625.mp4';
const HERO_FALLBACK_IMG = '/src/assets/images/guarulhos_br_night_1796677279714.jpg';
const SHOW_HERO_INTRO_AND_ACTIONS = false;

interface PortalHeroProps {
  summary: PublicPortalSummary;
  unlockedScopes: AccessScope[];
  isMaster: boolean;
  onOpenStage: (stage: 'todos' | ProjectStage) => void;
  onOpenPublicIdea: () => void;
}

export const PortalHero: React.FC<PortalHeroProps> = ({
  summary,
  unlockedScopes,
  isMaster,
  onOpenStage,
  onOpenPublicIdea,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.defaultMuted = true;
    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback silencioso para navegadores com bloqueio de autoplay
      });
    }
  }, []);

  const livroDigitalUrl = summary.livroDigitalUrl || LIVRO_DIGITAL_URL;

  return (
    <section
      aria-label="Página inicial do Portal BAVGRU"
      className="relative flex-1 flex flex-col justify-center overflow-hidden bg-[#031914] text-white"
    >
      {/* Backdrop Fotográfico (somente fallback enquanto o vídeo carrega ou falha) e Vídeo de Guarulhos (GRU) */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none">
        {!imgFailed && (!videoReady || videoFailed) && (
          <img
            src={HERO_FALLBACK_IMG}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
          />
        )}
        {!videoFailed && (
          <video
            ref={videoRef}
            src={HERO_VIDEO_SRC}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            tabIndex={-1}
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => {
              setVideoReady(true);
              const video = videoRef.current;
              if (video && video.paused) {
                video.muted = true;
                video.play().catch(() => {});
              }
            }}
            onError={() => setVideoFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
        {/* Véu calibrado para contraste >= 4.5:1 */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#02241c]/90 via-[#022c22]/78 to-[#021914]/75" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#021f18]/92 via-transparent to-[#022c22]/40" />
      </div>

      {/* Conteúdo Principal da Página Inicial */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 lg:py-16">
        <div className="max-w-3xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1] text-balance">
            Portal de Projetos BAVGRU
          </h1>
          {SHOW_HERO_INTRO_AND_ACTIONS && (
            <>
              <p className="mt-4 text-sm sm:text-base text-emerald-50/90 leading-relaxed max-w-2xl">
                Central de gestão de ideias, projetos operacionais e iniciativas digitais da Base de
                Aviação de Guarulhos. Acompanhe o volume em andamento em cada etapa, envie sugestões
                ou acesse os sistemas publicados.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onOpenStage('todos')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-emerald-950 text-sm font-bold rounded-[4px] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap shrink-0"
                >
                  <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Acessar Painel de Projetos</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                <a
                  href={livroDigitalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-900/75 hover:bg-emerald-800/90 border border-white/20 text-white text-sm font-semibold rounded-[4px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap shrink-0"
                >
                  <BookOpenCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Abrir Livro de Ocorrência</span>
                  <ArrowUpRight className="w-4 h-4 text-emerald-200 shrink-0" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={onOpenPublicIdea}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold rounded-[4px] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap shrink-0"
                >
                  <Lightbulb className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Sugerir Nova Ideia</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Faixa Pública dos 5 Estágios do Funil com Contadores Reais */}
        <div className="mt-10 sm:mt-12 pt-6 border-t border-white/15">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs text-emerald-100/80">
            <span className="font-mono-report tabular-nums">
              {summary?.total ?? 0} iniciativas no funil BAVGRU · selecione uma etapa para consultar
            </span>
            <span>
              {isMaster
                ? 'Sessão com Senha Mestra ativa'
                : unlockedScopes.length > 0
                  ? `${unlockedScopes.length} ${unlockedScopes.length === 1 ? 'seção liberada' : 'seções liberadas'} nesta sessão`
                  : 'Seções internas protegidas por código de acesso'}
            </span>
          </div>

          <div
            data-testid="portal-kpi-strip"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4"
          >
            {PROJECT_STAGE_ORDER.map((stage) => {
              const count = summary?.byStage?.[stage] ?? 0;
              const unlocked = isMaster || unlockedScopes.includes(stage);
              return (
                <button
                  key={stage}
                  type="button"
                  data-testid={`hero-stage-card-${stage}`}
                  onClick={() => onOpenStage(stage)}
                  className="group text-left px-4 py-3.5 rounded-[4px] border bg-emerald-950/60 border-white/15 hover:bg-emerald-900/75 hover:border-amber-400/75 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-100 truncate">
                        {PROJECT_STAGE_LABELS[stage]}
                      </span>
                      {unlocked ? (
                        <Unlock
                          className="w-3.5 h-3.5 text-amber-300 shrink-0"
                          aria-label="Seção desbloqueada"
                        />
                      ) : (
                        <Lock
                          className="w-3.5 h-3.5 text-emerald-200/55 group-hover:text-amber-300 transition-colors shrink-0"
                          aria-label="Seção restrita"
                        />
                      )}
                    </div>

                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl sm:text-3xl font-bold font-mono-report tabular-nums text-white leading-none">
                        {count}
                      </span>
                      <span className="text-xs font-medium text-amber-300/95 truncate">
                        {formatStageCountText(stage, count).replace(/^\d+\s+/, '')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-emerald-200/80">
                    <span className="truncate">{PROJECT_STAGE_CAPTIONS[stage]}</span>
                    <ArrowRight
                      className="w-3 h-3 text-emerald-200/60 group-hover:text-amber-300 transition-colors shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
