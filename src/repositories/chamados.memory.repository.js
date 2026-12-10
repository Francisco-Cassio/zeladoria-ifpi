import { randomUUID } from 'node:crypto';

const SEED_FICTICIO = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    created_at: '2026-11-20T10:00:00.000Z',
    titulo: 'Ar-condicionado pingando sobre bancada lateral',
    descricao: 'Equipamento split da parede esquerda esta gotejando continuamente sobre a bancada 03 durante as aulas praticas.',
    sala_bloco: 'CTC-B3-18',
    categoria: 'climatizacao',
    criticidade: 'critica',
    status: 'aberto',
    solicitante_nome: 'Laboratorio de Redes (Demo)'
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    created_at: '2026-11-20T11:30:00.000Z',
    titulo: 'Projetor multimidia com mau contato no cabo HDMI',
    descricao: 'Projetor liga normalmente, mas perde o sinal de video ao conectar notebooks na mesa do docente.',
    sala_bloco: 'CTC-B2-07',
    categoria: 'projetor_av',
    criticidade: 'media',
    status: 'em_atendimento',
    solicitante_nome: 'Coordenacao ADS (Demo)'
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    created_at: '2026-11-20T12:15:00.000Z',
    titulo: 'Cadeira com apoio de braco solto na fileira B',
    descricao: 'Uma cadeira da segunda fileira apresenta parafuso frouxo no apoio lateral, sem impedir o uso da sala.',
    sala_bloco: 'CTC-B1-04',
    categoria: 'mobiliario',
    criticidade: 'baixa',
    status: 'aberto',
    solicitante_nome: 'Turma ADS IV (Demo)'
  }
];

let chamados = SEED_FICTICIO.map((item) => ({ ...item }));

export const chamadosMemoryRepository = {
  resetSeed() {
    chamados = SEED_FICTICIO.map((item) => ({ ...item }));
  },

  async create(dados) {
    const registro = {
      id: randomUUID(),
      created_at: new Date().toISOString(),
      titulo: dados.titulo,
      descricao: dados.descricao,
      sala_bloco: dados.sala_bloco,
      categoria: dados.categoria || 'estrutura',
      criticidade: dados.criticidade || 'media',
      status: dados.status || 'aberto',
      solicitante_nome: dados.solicitante_nome ?? null
    };
    chamados.push(registro);
    return { ...registro };
  },

  async findAll(filtros = {}) {
    let lista = chamados.map((item) => ({ ...item }));
    if (filtros.categoria) lista = lista.filter((c) => c.categoria === filtros.categoria);
    if (filtros.status) lista = lista.filter((c) => c.status === filtros.status);
    if (filtros.criticidade) lista = lista.filter((c) => c.criticidade === filtros.criticidade);
    lista.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return lista;
  },

  async findById(id) {
    const encontrado = chamados.find((c) => c.id === id);
    return encontrado ? { ...encontrado } : null;
  },

  async update(id, dados) {
    const idx = chamados.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    chamados[idx] = { ...chamados[idx], ...dados };
    return { ...chamados[idx] };
  },

  async remove(id) {
    const idx = chamados.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    chamados.splice(idx, 1);
    return true;
  }
};
