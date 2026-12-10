import { chamadosRepository } from '../repositories/chamados.repository.js';
import {
  classificarCriticidade,
  ordenarChamados,
  validarTransicaoStatus
} from '../domain/regrasChamados.js';

export const CATEGORIAS_VALIDAS = [
  'climatizacao',
  'eletrica',
  'rede_ti',
  'mobiliario',
  'projetor_av',
  'estrutura'
];
export const CRITICIDADES_VALIDAS = ['baixa', 'media', 'critica'];
export const STATUS_VALIDOS = ['aberto', 'em_atendimento', 'resolvido', 'cancelado'];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

export const chamadosController = {
  async criar(req, res) {
    try {
      const {
        titulo,
        descricao,
        sala_bloco,
        categoria,
        criticidade,
        status = 'aberto',
        solicitante_nome
      } = req.body || {};

      if (
        !isNonEmptyString(titulo) ||
        !isNonEmptyString(descricao) ||
        !isNonEmptyString(sala_bloco) ||
        !isNonEmptyString(categoria)
      ) {
        return res.status(400).json({
          erro: 'Campos obrigatorios: titulo, descricao, sala_bloco e categoria (todos texto).'
        });
      }

      const tituloLimpo = titulo.trim();
      const descricaoLimpa = descricao.trim();
      const salaLimpa = sala_bloco.trim();

      if (tituloLimpo.length < 5 || tituloLimpo.length > 120) {
        return res.status(400).json({
          erro: 'O titulo do chamado deve ter pelo menos 5 caracteres uteis e no maximo 120 (RF-01).'
        });
      }

      if (descricaoLimpa.length < 10 || descricao.length > 500 || salaLimpa.length < 3 || salaLimpa.length > 30) {
        return res.status(400).json({
          erro: 'Comprimento invalido: descricao (10 a 500) e sala_bloco (3 a 30).'
        });
      }

      if (solicitante_nome !== undefined && solicitante_nome !== null) {
        if (typeof solicitante_nome !== 'string' || solicitante_nome.trim().length > 80) {
          return res.status(400).json({
            erro: 'solicitante_nome deve ser texto com no maximo 80 caracteres.'
          });
        }
      }

      if (!CATEGORIAS_VALIDAS.includes(categoria)) {
        return res.status(400).json({
          erro: `Categoria invalida. Validas: ${CATEGORIAS_VALIDAS.join(', ')}`
        });
      }

      // RF-02: Se criticidade for omitida/vazia, aplica triagem deterministica; se enviada, valida pelo Oraculo.
      const criticidadeFinal =
        criticidade === undefined || criticidade === null || criticidade === ''
          ? classificarCriticidade({
              categoria,
              titulo: tituloLimpo,
              descricao: descricaoLimpa
            })
          : criticidade;

      if (!CRITICIDADES_VALIDAS.includes(criticidadeFinal)) {
        return res.status(400).json({
          erro: `Criticidade invalida (Oraculo). Validas: ${CRITICIDADES_VALIDAS.join(', ')}`
        });
      }

      if (!STATUS_VALIDOS.includes(status)) {
        return res.status(400).json({
          erro: `Status invalido. Validos: ${STATUS_VALIDOS.join(', ')}`
        });
      }

      const novo = await chamadosRepository.create({
        titulo: tituloLimpo,
        descricao: descricaoLimpa,
        sala_bloco: salaLimpa,
        categoria,
        criticidade: criticidadeFinal,
        status,
        solicitante_nome:
          typeof solicitante_nome === 'string' && solicitante_nome.trim()
            ? solicitante_nome.trim()
            : null
      });

      // Roy Fielding (2000): 201 Created acompanhado do header Location com a URI canônica
      res.setHeader('Location', `/api/v1/chamados/${novo.id}`);
      return res.status(201).json(novo);
    } catch (err) {
      return res.status(500).json({ erro: `Erro ao persistir chamado: ${err.message}` });
    }
  },

  async listar(req, res) {
    try {
      const lista = await chamadosRepository.findAll(req.query || {});
      return res.status(200).json(ordenarChamados(lista));
    } catch (err) {
      return res.status(500).json({ erro: `Erro ao listar chamados: ${err.message}` });
    }
  },

  async obterPorId(req, res) {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ erro: 'ID invalido: informe um UUID valido.' });
      }
      const chamado = await chamadosRepository.findById(id);
      if (!chamado) {
        return res.status(404).json({ erro: 'Chamado nao encontrado.' });
      }
      return res.status(200).json(chamado);
    } catch (err) {
      return res.status(500).json({ erro: `Erro ao consultar chamado: ${err.message}` });
    }
  },

  async atualizar(req, res) {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ erro: 'ID invalido: informe um UUID valido.' });
      }

      const payload = req.body || {};
      const camposPermitidos = [
        'titulo',
        'descricao',
        'sala_bloco',
        'categoria',
        'criticidade',
        'status',
        'solicitante_nome'
      ];
      const atualizacao = {};
      for (const chave of camposPermitidos) {
        if (payload[chave] !== undefined) {
          atualizacao[chave] = payload[chave];
        }
      }

      if (Object.keys(atualizacao).length === 0) {
        return res.status(400).json({ erro: 'Corpo da requisicao nao pode ser vazio ou sem campos validos.' });
      }

      if (atualizacao.titulo !== undefined) {
        if (!isNonEmptyString(atualizacao.titulo) || atualizacao.titulo.trim().length < 5 || atualizacao.titulo.trim().length > 120) {
          return res.status(400).json({ erro: 'O titulo deve ter entre 5 e 120 caracteres uteis.' });
        }
        atualizacao.titulo = atualizacao.titulo.trim();
      }

      if (atualizacao.descricao !== undefined) {
        if (!isNonEmptyString(atualizacao.descricao) || atualizacao.descricao.trim().length < 10 || atualizacao.descricao.length > 500) {
          return res.status(400).json({ erro: 'A descricao deve ter entre 10 e 500 caracteres.' });
        }
        atualizacao.descricao = atualizacao.descricao.trim();
      }

      if (atualizacao.sala_bloco !== undefined) {
        if (!isNonEmptyString(atualizacao.sala_bloco) || atualizacao.sala_bloco.trim().length < 3 || atualizacao.sala_bloco.trim().length > 30) {
          return res.status(400).json({ erro: 'sala_bloco deve ter entre 3 e 30 caracteres uteis.' });
        }
        atualizacao.sala_bloco = atualizacao.sala_bloco.trim();
      }

      if (atualizacao.categoria !== undefined && !CATEGORIAS_VALIDAS.includes(atualizacao.categoria)) {
        return res.status(400).json({ erro: 'Categoria invalida.' });
      }
      if (atualizacao.criticidade !== undefined && !CRITICIDADES_VALIDAS.includes(atualizacao.criticidade)) {
        return res.status(400).json({ erro: 'Criticidade invalida.' });
      }
      if (atualizacao.status !== undefined && !STATUS_VALIDOS.includes(atualizacao.status)) {
        return res.status(400).json({ erro: 'Status invalido.' });
      }

      const existente = await chamadosRepository.findById(id);
      if (!existente) {
        return res.status(404).json({ erro: 'Chamado nao encontrado.' });
      }

      if (atualizacao.status !== undefined) {
        const verificacao = validarTransicaoStatus(existente.status, atualizacao.status);
        if (!verificacao.valido) {
          return res.status(400).json({ erro: verificacao.motivo });
        }
      }

      const atualizado = await chamadosRepository.update(id, atualizacao);
      return res.status(200).json(atualizado);
    } catch (err) {
      return res.status(500).json({ erro: `Erro ao atualizar chamado: ${err.message}` });
    }
  },

  async remover(req, res) {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ erro: 'ID invalido: informe um UUID valido.' });
      }
      const existente = await chamadosRepository.findById(id);
      if (!existente) {
        return res.status(404).json({ erro: 'Chamado nao encontrado.' });
      }
      await chamadosRepository.remove(id);
      // REST estrito: 204 No Content sem corpo!
      return res.status(204).end();
    } catch (err) {
      return res.status(500).json({ erro: `Erro ao remover chamado: ${err.message}` });
    }
  }
};
