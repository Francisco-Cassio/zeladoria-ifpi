const CATEGORIAS_PERMITIDAS = new Set([
  'eletrica',
  'climatizacao',
  'rede_ti',
  'projetor_av',
  'mobiliario',
  'estrutura'
]);

const PALAVRAS_CRITICAS = {
  eletrica: [
    'curto-circuito',
    'curto circuito',
    'choque',
    'faisca',
    'queimado',
    'fumaca',
    'incendio',
    'pane total',
    'sem energia',
    'fio desencapado',
    'disjuntor'
  ],
  climatizacao: [
    'pingando',
    'vazando',
    'vazamento',
    'inoperante',
    'sem refrigerar',
    'nao liga',
    'nao gela',
    'queimado',
    'curto-circuito',
    'curto circuito'
  ],
  rede_ti: [
    'sem internet',
    'sem rede',
    'inoperante',
    'paralis',
    'fora do ar',
    'sem conexao'
  ],
  projetor_av: [
    'curto-circuito',
    'choque',
    'faisca',
    'queimado',
    'fumaca'
  ]
};

const PESO_CRITICIDADE = {
  critica: 3,
  media: 2,
  baixa: 1
};

const STATUS_PERMITIDOS = new Set([
  'aberto',
  'em_atendimento',
  'resolvido',
  'cancelado'
]);

const TRANSICOES_PERMITIDAS = {
  aberto: new Set(['em_atendimento', 'cancelado']),
  em_atendimento: new Set(['resolvido', 'cancelado']),
  resolvido: new Set(),
  cancelado: new Set()
};

function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function classificarCriticidade(chamado) {
  if (!chamado || typeof chamado !== 'object') {
    throw new Error('Categoria invalida: chamado ausente ou malformado.');
  }

  const { categoria, titulo, descricao } = chamado;

  if (typeof categoria !== 'string' || !CATEGORIAS_PERMITIDAS.has(categoria)) {
    throw new Error(`Categoria invalida: ${String(categoria)}`);
  }

  if (categoria === 'mobiliario' || categoria === 'estrutura') {
    return 'baixa';
  }

  const textoCompleto = `${normalizarTexto(titulo)} ${normalizarTexto(descricao)}`;
  const termosCriticos = PALAVRAS_CRITICAS[categoria] ?? [];

  if (termosCriticos.some((termo) => textoCompleto.includes(termo))) {
    return 'critica';
  }

  return 'media';
}

export function ordenarChamados(chamados) {
  if (!Array.isArray(chamados)) {
    throw new TypeError('Lista de chamados invalida: esperado um array.');
  }

  return [...chamados].sort((a, b) => {
    const pesoA = PESO_CRITICIDADE[a?.criticidade] ?? 0;
    const pesoB = PESO_CRITICIDADE[b?.criticidade] ?? 0;

    if (pesoB !== pesoA) {
      return pesoB - pesoA;
    }

    const dataA = Date.parse(a?.created_at ?? '') || 0;
    const dataB = Date.parse(b?.created_at ?? '') || 0;

    return dataB - dataA;
  });
}

export function validarTransicaoStatus(statusAtual, novoStatus) {
  if (!STATUS_PERMITIDOS.has(statusAtual)) {
    return {
      valido: false,
      motivo: `Status atual invalido: '${String(statusAtual)}'.`
    };
  }

  if (!STATUS_PERMITIDOS.has(novoStatus)) {
    return {
      valido: false,
      motivo: `Novo status invalido: '${String(novoStatus)}'.`
    };
  }

  if (statusAtual === novoStatus) {
    return { valido: true };
  }

  if (TRANSICOES_PERMITIDAS[statusAtual].has(novoStatus)) {
    return { valido: true };
  }

  return {
    valido: false,
    motivo: `Transicao de status nao permitida: '${statusAtual}' -> '${novoStatus}'.`
  };
}
