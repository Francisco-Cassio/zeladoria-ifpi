import { chamadosController } from '../controllers/chamados.controller.js';

/**
 * Tabela declarativa de rotas RESTful para o recurso /api/v1/chamados
 */
export const ROTAS_CHAMADOS = [
  { method: 'POST', pattern: /^\/api\/v1\/chamados$/, handler: chamadosController.criar },
  { method: 'GET', pattern: /^\/api\/v1\/chamados$/, handler: chamadosController.listar },
  { method: 'GET', pattern: /^\/api\/v1\/chamados\/([^/]+)$/, paramNames: ['id'], handler: chamadosController.obterPorId },
  { method: 'PUT', pattern: /^\/api\/v1\/chamados\/([^/]+)$/, paramNames: ['id'], handler: chamadosController.atualizar },
  { method: 'DELETE', pattern: /^\/api\/v1\/chamados\/([^/]+)$/, paramNames: ['id'], handler: chamadosController.remover }
];

export function despacharRotaChamados(method, pathname, { query, body }, resHelper) {
  for (const rota of ROTAS_CHAMADOS) {
    if (rota.method !== method) continue;
    const match = pathname.match(rota.pattern);
    if (!match) continue;
    const params = {};
    if (rota.paramNames) {
      rota.paramNames.forEach((name, idx) => {
        params[name] = decodeURIComponent(match[idx + 1]);
      });
    }
    return rota.handler({ params, query, body }, resHelper);
  }
  return null;
}
