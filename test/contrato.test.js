import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../src/server.js';
import { setStorageMode } from '../src/repositories/chamados.repository.js';
import { chamadosMemoryRepository } from '../src/repositories/chamados.memory.repository.js';

let baseUrl = '';
let idCriado = '';

before(async () => {
  setStorageMode('memory');
  chamadosMemoryRepository.resetSeed();
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('1. GET /api/v1/chamados deve retornar 200 OK e um array JSON ordenado por criticidade (RF-03)', async () => {
  const res = await fetch(`${baseUrl}/api/v1/chamados`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body), 'O corpo da resposta deve ser um array');
  assert.ok(body.length >= 3, 'Deve retornar os chamados ficticios do seed');
  assert.equal(body[0].criticidade, 'critica', 'Chamados criticos devem aparecer primeiro');
});

test('2. POST /api/v1/chamados com dados validos deve retornar 201 Created e header Location (Roy Fielding)', async () => {
  const payload = {
    titulo: 'Teste Contrato REST - Projetor Sala B2-07',
    descricao: 'Validando criacao via endpoint RESTful com status 201 Created e header Location.',
    sala_bloco: 'CTC-B2-07',
    categoria: 'projetor_av',
    criticidade: 'media',
    solicitante_nome: 'Suite de Teste Automatizado'
  };

  const res = await fetch(`${baseUrl}/api/v1/chamados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  assert.equal(res.status, 201);
  const location = res.headers.get('location');
  const body = await res.json();

  assert.ok(body.id, 'O registro criado deve possuir UUID');
  assert.equal(body.status, 'aberto', 'Novo chamado deve iniciar como aberto (RF-04)');
  assert.equal(location, `/api/v1/chamados/${body.id}`, 'Header Location deve apontar para a URI do novo recurso');
  idCriado = body.id;
});

test('3. GET /api/v1/chamados/:id deve retornar 200 OK para recurso existente', async () => {
  const res = await fetch(`${baseUrl}/api/v1/chamados/${idCriado}`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.id, idCriado);
});

test('4. POST /api/v1/chamados com payload vazio deve retornar 400 Bad Request (sem explodir 500)', async () => {
  const res = await fetch(`${baseUrl}/api/v1/chamados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.ok(body.erro, 'Deve retornar mensagem explicativa na chave erro');
});

test('5. POST /api/v1/chamados com criticidade alucinada deve ser barrado com 400 Bad Request (Principio do Oraculo)', async () => {
  const res = await fetch(`${baseUrl}/api/v1/chamados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      titulo: 'Teste Oraculo Criticidade Invalida',
      descricao: 'Tentando enviar uma criticidade inventada fora do schema.',
      sala_bloco: 'CTC-B3-18',
      categoria: 'eletrica',
      criticidade: 'urgencia_alucinada_999'
    })
  });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.erro, /Criticidade invalida/i);
});

test('6. GET /api/v1/chamados/:id para UUID inexistente deve retornar 404 Not Found', async () => {
  const res = await fetch(`${baseUrl}/api/v1/chamados/00000000-0000-0000-0000-000000000000`);
  assert.equal(res.status, 404);
});

test('7. POST /api/v1/chamados deve rejeitar chamado com titulo menor que 5 caracteres com status 400 (Aula 12 - RF-01)', async () => {
  const payloadInvalido = {
    titulo: 'Oi',
    descricao: 'Descricao valida com mais de vinte caracteres para o teste.',
    sala_bloco: 'CTC-B3-18',
    categoria: 'eletrica',
    criticidade: 'media'
  };

  const res = await fetch(`${baseUrl}/api/v1/chamados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payloadInvalido)
  });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.ok(body.erro, 'Deve retornar propriedade erro no JSON');
  assert.match(body.erro, /pelo menos 5 caracteres/i);
});

test('8. POST /api/v1/chamados sem criticidade deve aplicar triagem deterministica automatica (RF-02)', async () => {
  const res = await fetch(`${baseUrl}/api/v1/chamados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      titulo: 'Curto-circuito na tomada do laboratorio',
      descricao: 'Tomada soltou faisca ao ligar computador na bancada central.',
      sala_bloco: 'CTC-B3-18',
      categoria: 'eletrica'
    })
  });

  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.criticidade, 'critica', 'Triagem RF-02 deve classificar risco eletrico como critica');
});

test('9. GET /api/v1/chamados deve suportar filtros por categoria e status (RF-03)', async () => {
  const res = await fetch(`${baseUrl}/api/v1/chamados?categoria=projetor_av&status=em_atendimento`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.length >= 1);
  for (const item of body) {
    assert.equal(item.categoria, 'projetor_av');
    assert.equal(item.status, 'em_atendimento');
  }
});

test('10. PUT /api/v1/chamados/:id deve aplicar transicoes validas e bloquear salto aberto -> resolvido (RF-04)', async () => {
  // Tentativa invalida: aberto -> resolvido direto
  const resInvalida = await fetch(`${baseUrl}/api/v1/chamados/${idCriado}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'resolvido' })
  });
  assert.equal(resInvalida.status, 400);
  const erroBody = await resInvalida.json();
  assert.match(erroBody.erro, /Transicao de status nao permitida/i);

  // Transicao valida: aberto -> em_atendimento
  const resAtendimento = await fetch(`${baseUrl}/api/v1/chamados/${idCriado}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'em_atendimento' })
  });
  assert.equal(resAtendimento.status, 200);
  const bodyAtendimento = await resAtendimento.json();
  assert.equal(bodyAtendimento.status, 'em_atendimento');

  // Transicao valida: em_atendimento -> resolvido
  const resResolvido = await fetch(`${baseUrl}/api/v1/chamados/${idCriado}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'resolvido' })
  });
  assert.equal(resResolvido.status, 200);
  const bodyResolvido = await resResolvido.json();
  assert.equal(bodyResolvido.status, 'resolvido');

  // Tentativa invalida: estado terminal resolvido -> aberto
  const resReabrir = await fetch(`${baseUrl}/api/v1/chamados/${idCriado}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'aberto' })
  });
  assert.equal(resReabrir.status, 400);
});

test('11. DELETE /api/v1/chamados/:id deve retornar 204 No Content sem corpo e remover recurso', async () => {
  const resDelete = await fetch(`${baseUrl}/api/v1/chamados/${idCriado}`, {
    method: 'DELETE'
  });
  assert.equal(resDelete.status, 204);
  const textoCorpo = await resDelete.text();
  assert.equal(textoCorpo, '', 'Resposta 204 nao deve conter corpo');

  const resConsulta = await fetch(`${baseUrl}/api/v1/chamados/${idCriado}`);
  assert.equal(resConsulta.status, 404);
});

test('12. GET /api/v1/chamados/:id com UUID malformado deve retornar 400 e /api/v1/health deve retornar 200', async () => {
  const resIdInvalido = await fetch(`${baseUrl}/api/v1/chamados/nao-e-um-uuid`);
  assert.equal(resIdInvalido.status, 400);

  const resHealth = await fetch(`${baseUrl}/api/v1/health`);
  assert.equal(resHealth.status, 200);
  const health = await resHealth.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.storage, 'memory');
});
