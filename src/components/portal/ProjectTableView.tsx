import React from 'react';
import { Copy, Eye, Pencil } from 'lucide-react';
import type { PortalProject } from '../../types/portal';
import { PROJECT_STAGE_LABELS, formatShortDateBR } from '../../utils/portalProjects';

interface ProjectTableViewProps {
  projects: PortalProject[];
  onOpenDetails: (project: PortalProject) => void;
  onCopyUrl?: (url: string) => void;
}

export const ProjectTableView: React.FC<ProjectTableViewProps> = ({
  projects,
  onOpenDetails,
  onCopyUrl,
}) => {
  return (
    <div className="w-full bg-white overflow-x-auto">
      <table className="w-full text-left border-collapse min-w-[960px]">
        <thead>
          <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            <th className="py-3 px-4 border-r border-slate-200 whitespace-nowrap w-16">REG.</th>
            <th className="py-3 px-4 border-r border-slate-200 whitespace-nowrap w-28">DATA</th>
            <th className="py-3 px-4 border-r border-slate-200 whitespace-nowrap">PROJETO</th>
            <th className="py-3 px-4 border-r border-slate-200 whitespace-nowrap">ÁREA</th>
            <th className="py-3 px-4 border-r border-slate-200 whitespace-nowrap">RESPONSÁVEL</th>
            <th className="py-3 px-4 border-r border-slate-200 whitespace-nowrap">PREVISÃO</th>
            <th className="py-3 px-4 border-r border-slate-200 text-center whitespace-nowrap w-28">
              ESTÁGIO
            </th>
            <th className="py-3 px-4 border-r border-slate-200 whitespace-nowrap">LINK DO APP</th>
            <th className="py-3 px-4 text-center whitespace-nowrap w-44">AÇÕES</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-[13px] bg-white">
          {projects.map((project, index) => {
            const displayHost = project.url
              ? project.url.replace(/^https?:\/\//, '').replace(/\/$/, '')
              : null;

            return (
              <tr
                key={project.id}
                className="border-b border-slate-200 hover:bg-slate-50/60 transition-colors"
              >
                <td className="py-3.5 px-4 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap tabular-nums">
                  #{index + 1}
                </td>

                <td className="py-3.5 px-4 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap tabular-nums">
                  {formatShortDateBR(project.atualizadoEm)}
                </td>

                <td className="py-3.5 px-4 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap">
                  {project.titulo.toUpperCase()}
                </td>

                <td className="py-3.5 px-4 border-r border-slate-200 font-semibold text-slate-900 whitespace-nowrap">
                  {project.area}
                </td>

                <td className="py-3.5 px-4 border-r border-slate-200 text-slate-600 whitespace-nowrap">
                  {project.responsavel}
                </td>

                <td className="py-3.5 px-4 border-r border-slate-200 text-slate-600 whitespace-nowrap">
                  {project.previsao}
                </td>

                <td className="py-3.5 px-4 border-r border-slate-200 text-center font-bold text-[#b45309] whitespace-nowrap">
                  {PROJECT_STAGE_LABELS[project.stage]}
                </td>

                <td className="py-3.5 px-4 border-r border-slate-200 whitespace-nowrap">
                  {project.url ? (
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#b45309] hover:text-[#92400e] hover:underline"
                    >
                      {displayHost}
                    </a>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                <td className="p-0 h-[48px] w-44 align-stretch">
                  <div className="grid grid-cols-3 h-full min-h-[48px]">
                    {project.url ? (
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Abrir aplicativo (${project.url})`}
                        aria-label={`Abrir aplicativo ${project.titulo}`}
                        className="flex items-center justify-center bg-[#00995d] hover:bg-[#007e4c] text-white transition-colors"
                      >
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenDetails(project)}
                        title="Visualizar registro"
                        aria-label={`Visualizar ${project.titulo}`}
                        className="flex items-center justify-center bg-[#00995d] hover:bg-[#007e4c] text-white transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenDetails(project)}
                      title="Detalhes / editar registro"
                      aria-label={`Editar ${project.titulo}`}
                      className="flex items-center justify-center bg-[#ffcc00] hover:bg-[#eab308] text-slate-900 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (project.url && onCopyUrl) {
                          onCopyUrl(project.url);
                        } else {
                          onOpenDetails(project);
                        }
                      }}
                      title={project.url ? `Copiar link (${project.url})` : 'Abrir detalhes'}
                      aria-label={
                        project.url ? `Copiar link de ${project.titulo}` : `Detalhes de ${project.titulo}`
                      }
                      className="flex items-center justify-center bg-[#4f46e5] hover:bg-[#4338ca] text-white transition-colors cursor-pointer"
                    >
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
