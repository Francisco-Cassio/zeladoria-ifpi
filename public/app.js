const API_BASE = '/api/v1/chamados';

const form = document.getElementById('form-chamado');
const feedback = document.getElementById('feedback');
const listaEl = document.getElementById('lista-chamados');
const storageBadge = document.getElementById('storage-badge');

const filtroCategoria = document.getElementById('filtro-categoria');
const filtroStatus = document.getElementById('filtro-status');
const filtroCriticidade = document.getElementById('filtro-criticidade');

const LABELS_CATEGORIA = {
  climatizacao: 'Climatização',
  eletrica: 'Elétrica',
  rede_ti: 'Rede / TI',
  projetor_av: 'Projetor / AV',
  mobiliario: 'Mobiliário',
  estrutura: 'Estrutura'
};

const LABELS_STATUS = {
  aberto: 'Aberto',
  em_atendimento: 'Em atendimento',
  resolvido: 'Resolvido',
  cancelado: 'Cancelado'
};

function mostrarFeedback(mensagem, tipo = 'sucesso') {
  feedback.textContent = mensagem;
  feedback.className = `feedback ${tipo}`;
  feedback.hidden = false;
}

function escaparHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatarData(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

async function carregarStatusServidor() {
  try {
    const res = await fetch('/api/v1/health');
    const data = await res.json();
    storageBadge.textContent =
      data.storage === 'supabase'
        ? 'Persistência: Supabase (PostgreSQL)'
        : 'Modo Demonstração (Dados Fictícios em Memória)';
  } catch {
    storageBadge.textContent = 'API indisponível';
  }
}

function atualizarKpis(chamados) {
  document.getElementById('kpi-total').textContent = chamados.length;
  document.getElementById('kpi-criticos').textContent = chamados.filter((c) => c.criticidade === 'critica').length;
  document.getElementById('kpi-atendimento').textContent = chamados.filter((c) => c.status === 'em_atendimento').length;
  document.getElementById('kpi-resolvidos').textContent = chamados.filter((c) => c.status === 'resolvido').length;
}

function criarBotoesAcao(chamado) {
  const botoes = [];
  if (chamado.status === 'aberto') {
    botoes.push(`<button class="btn-action primary" data-acao="status" data-id="${chamado.id}" data-status="em_atendimento">Iniciar atendimento</button>`);
    botoes.push(`<button class="btn-action danger" data-acao="status" data-id="${chamado.id}" data-status="cancelado">Cancelar</button>`);
  } else if (chamado.status === 'em_atendimento') {
    botoes.push(`<button class="btn-action primary" data-acao="status" data-id="${chamado.id}" data-status="resolvido">Marcar resolvido</button>`);
    botoes.push(`<button class="btn-action danger" data-acao="status" data-id="${chamado.id}" data-status="cancelado">Cancelar</button>`);
  } else {
    botoes.push(`<span class="terminal-note">Estado terminal (RF-04)</span>`);
  }
  botoes.push(`<button class="btn-action" data-acao="remover" data-id="${chamado.id}">Excluir</button>`);
  return botoes.join('');
}

function renderizarLista(chamados) {
  atualizarKpis(chamados);
  if (chamados.length === 0) {
    listaEl.innerHTML = '<div class="empty-state">Nenhum chamado encontrado com os filtros atuais.</div>';
    return;
  }

  listaEl.innerHTML = chamados
    .map(
      (c) => `
      <article class="card">
        <div class="card-top">
          <h3>${escaparHtml(c.titulo)}</h3>
          <div class="badges">
            <span class="badge badge-${escaparHtml(c.criticidade)}">${escaparHtml(c.criticidade)}</span>
            <span class="badge badge-status">${escaparHtml(LABELS_STATUS[c.status] || c.status)}</span>
          </div>
        </div>
        <p class="card-desc">${escaparHtml(c.descricao)}</p>
        <div class="card-meta">
          <span><strong>Sala:</strong> ${escaparHtml(c.sala_bloco)}</span>
          <span><strong>Categoria:</strong> ${escaparHtml(LABELS_CATEGORIA[c.categoria] || c.categoria)}</span>
          <span><strong>Aberto em:</strong> ${formatarData(c.created_at)}</span>
          ${c.solicitante_nome ? `<span><strong>Relator:</strong> ${escaparHtml(c.solicitante_nome)}</span>` : ''}
        </div>
        <div class="card-actions">${criarBotoesAcao(c)}</div>
      </article>
    `
    )
    .join('');
}

async function carregarChamados() {
  const params = new URLSearchParams();
  if (filtroCategoria.value) params.set('categoria', filtroCategoria.value);
  if (filtroStatus.value) params.set('status', filtroStatus.value);
  if (filtroCriticidade.value) params.set('criticidade', filtroCriticidade.value);

  const url = params.toString() ? `${API_BASE}?${params.toString()}` : API_BASE;
  const res = await fetch(url);
  if (!res.ok) {
    mostrarFeedback('Erro ao consultar chamados na API.', 'erro');
    return;
  }
  const chamados = await res.json();
  renderizarLista(chamados);
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  feedback.hidden = true;

  const payload = {
    titulo: form.titulo.value,
    sala_bloco: form.sala_bloco.value,
    categoria: form.categoria.value,
    descricao: form.descricao.value,
    solicitante_nome: form.solicitante_nome.value || undefined
  };
  if (form.criticidade.value) {
    payload.criticidade = form.criticidade.value;
  }

  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    mostrarFeedback(data.erro || 'Falha ao cadastrar chamado.', 'erro');
    return;
  }

  mostrarFeedback(
    `Chamado registrado com sucesso! Criticidade atribuída: ${data.criticidade.toUpperCase()} (ID ${data.id.slice(0, 8)}...).`,
    'sucesso'
  );
  form.reset();
  await carregarChamados();
});

listaEl.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('button[data-acao]');
  if (!btn) return;
  const { acao, id, status } = btn.dataset;

  if (acao === 'status') {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const data = await res.json();
    if (!res.ok) {
      mostrarFeedback(data.erro || 'Erro ao atualizar status.', 'erro');
      return;
    }
    mostrarFeedback(`Status atualizado para "${LABELS_STATUS[data.status] || data.status}".`, 'sucesso');
    await carregarChamados();
  }

  if (acao === 'remover') {
    const res = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' });
    if (res.status !== 204) {
      mostrarFeedback('Erro ao remover chamado.', 'erro');
      return;
    }
    mostrarFeedback('Chamado removido com sucesso (HTTP 204).', 'sucesso');
    await carregarChamados();
  }
});

[filtroCategoria, filtroStatus, filtroCriticidade].forEach((el) => {
  el.addEventListener('change', carregarChamados);
});

document.getElementById('btn-recarregar').addEventListener('click', carregarChamados);
document.getElementById('btn-limpar-filtros').addEventListener('click', () => {
  filtroCategoria.value = '';
  filtroStatus.value = '';
  filtroCriticidade.value = '';
  carregarChamados();
});

await carregarStatusServidor();
await carregarChamados();
