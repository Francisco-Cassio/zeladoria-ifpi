import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classificarCriticidade,
  ordenarChamados,
  validarTransicaoStatus
} from '../src/domain/regrasChamados.js';

// ============================================================================
// RF-02: Triagem Deterministica de Criticidade (Principio do Oraculo)
// ============================================================================

test('RF-02.1: eletrica com risco de curto-circuito ou choque deve ser critica', () => {
  const resultado = classificarCriticidade({
    categoria: 'eletrica',
    titulo: 'Tomada soltando faísca na bancada',
    descricao: 'Ha cheiro de queimado e risco de curto-circuito na tomada 04.'
  });
  assert.equal(resultado, 'critica');
});

test('RF-02.2: climatizacao inoperante ou pingando em laboratorio deve ser critica', () => {
  const resultado = classificarCriticidade({
    categoria: 'climatizacao',
    titulo: 'Ar-condicionado pingando sobre computadores',
    descricao: 'Equipamento esta vazando agua e sem refrigerar a sala.'
  });
  assert.equal(resultado, 'critica');
});

test('RF-02.3: rede_ti sem internet paralisando aula pratica deve ser critica', () => {
  const resultado = classificarCriticidade({
    categoria: 'rede_ti',
    titulo: 'Laboratorio sem rede durante avaliacao',
    descricao: 'Todos os pontos de rede estao inoperantes e paralisaram a aula.'
  });
  assert.equal(resultado, 'critica');
});

test('RF-02.4: projetor_av com falha parcial deve ser media', () => {
  const resultado = classificarCriticidade({
    categoria: 'projetor_av',
    titulo: 'Projetor com imagem amarelada',
    descricao: 'O projetor funciona mas apresenta cores distorcidas na projecao.'
  });
  assert.equal(resultado, 'media');
});

test('RF-02.5: eletrica sem risco ou pane total deve ser media', () => {
  const resultado = classificarCriticidade({
    categoria: 'eletrica',
    titulo: 'Lampada piscando no fundo da sala',
    descricao: 'Uma luminaria secundaria oscila ocasionalmente, sala segue utilizavel.'
  });
  assert.equal(resultado, 'media');
});

test('RF-02.6: mobiliario e estrutura devem ser classificadas como baixa', () => {
  assert.equal(
    classificarCriticidade({
      categoria: 'mobiliario',
      titulo: 'Cadeira com braco frouxo',
      descricao: 'Parafuso lateral solto na carteira da fileira B.'
    }),
    'baixa'
  );
  assert.equal(
    classificarCriticidade({
      categoria: 'estrutura',
      titulo: 'Pintura descascando perto da porta',
      descricao: 'Pequena area com tinta soltando na parede de entrada.'
    }),
    'baixa'
  );
});

test('RF-02.7: categoria fora do dominio oficial deve lancar erro (Oraculo)', () => {
  assert.throws(
    () =>
      classificarCriticidade({
        categoria: 'categoria_inventada',
        titulo: 'Problema qualquer',
        descricao: 'Descricao de teste para categoria invalida.'
      }),
    /Categoria invalida/i
  );
});

test('RF-02.8: revisao humana - termo "cabo curto" nao deve disparar falso positivo de curto-circuito', () => {
  const resultado = classificarCriticidade({
    categoria: 'eletrica',
    titulo: 'Cabo curto na extensao da bancada',
    descricao: 'O cabo de energia ficou curto para alcancar a tomada lateral da sala.'
  });
  assert.equal(resultado, 'media');
});

// ============================================================================
// RF-03: Ordenacao por Criticidade e Data (com imutabilidade)
// ============================================================================

test('RF-03.1: deve ordenar por criticidade (critica > media > baixa) e desempate por created_at mais recente', () => {
  const entrada = [
    { id: '1', criticidade: 'baixa', created_at: '2026-11-20T15:00:00.000Z' },
    { id: '2', criticidade: 'media', created_at: '2026-11-20T10:00:00.000Z' },
    { id: '3', criticidade: 'critica', created_at: '2026-11-20T09:00:00.000Z' },
    { id: '4', criticidade: 'critica', created_at: '2026-11-20T14:00:00.000Z' },
    { id: '5', criticidade: 'media', created_at: '2026-11-20T12:00:00.000Z' }
  ];

  const ordenado = ordenarChamados(entrada);
  assert.deepEqual(
    ordenado.map((c) => c.id),
    ['4', '3', '5', '2', '1']
  );
});

test('RF-03.2: ordenarChamados nao deve mutar o array original recebido', () => {
  const original = [
    { id: 'a', criticidade: 'baixa', created_at: '2026-11-20T10:00:00.000Z' },
    { id: 'b', criticidade: 'critica', created_at: '2026-11-20T11:00:00.000Z' }
  ];
  const copiaAntes = original.map((c) => c.id);

  ordenarChamados(original);

  assert.deepEqual(
    original.map((c) => c.id),
    copiaAntes
  );
});

// ============================================================================
// RF-04: Maquina de Estados de Status de Atendimento
// ============================================================================

test('RF-04.1: aberto pode transitar para em_atendimento ou cancelado', () => {
  assert.equal(validarTransicaoStatus('aberto', 'em_atendimento').valido, true);
  assert.equal(validarTransicaoStatus('aberto', 'cancelado').valido, true);
});

test('RF-04.2: aberto nao pode pular direto para resolvido sem passar por atendimento', () => {
  const res = validarTransicaoStatus('aberto', 'resolvido');
  assert.equal(res.valido, false);
  assert.ok(res.motivo);
});

test('RF-04.3: em_atendimento pode ir para resolvido ou cancelado, mas nao voltar para aberto', () => {
  assert.equal(validarTransicaoStatus('em_atendimento', 'resolvido').valido, true);
  assert.equal(validarTransicaoStatus('em_atendimento', 'cancelado').valido, true);
  assert.equal(validarTransicaoStatus('em_atendimento', 'aberto').valido, false);
});

test('RF-04.4: resolvido e cancelado sao estados terminais (so permitem manter o mesmo status)', () => {
  assert.equal(validarTransicaoStatus('resolvido', 'aberto').valido, false);
  assert.equal(validarTransicaoStatus('resolvido', 'em_atendimento').valido, false);
  assert.equal(validarTransicaoStatus('resolvido', 'cancelado').valido, false);
  assert.equal(validarTransicaoStatus('cancelado', 'aberto').valido, false);
  assert.equal(validarTransicaoStatus('cancelado', 'resolvido').valido, false);
  // Idempotencia de PUT mantendo mesmo status valido
  assert.equal(validarTransicaoStatus('resolvido', 'resolvido').valido, true);
  assert.equal(validarTransicaoStatus('cancelado', 'cancelado').valido, true);
});

test('RF-04.5: status fora do conjunto permitido deve ser rejeitado', () => {
  assert.equal(validarTransicaoStatus('aberto', 'esquecido').valido, false);
  assert.equal(validarTransicaoStatus('invalido', 'aberto').valido, false);
});
