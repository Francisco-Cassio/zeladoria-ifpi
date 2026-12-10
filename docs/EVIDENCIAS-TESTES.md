# Evidências de Testes e Análise de Limites — Zeladoria IFPI

- **Data da execução registrada:** 10/12/2026
- **Ambiente:** Windows · Node.js `v24.20.0` · npm
- **Comando executado:** `npm test` (`node --test test/*.test.js`)
- **Persistência usada nos testes:** Modo memória com seed fictício resetado no `before()` (offline, determinístico e sem credenciais)

---

## 1. Cobertura de Regras de Negócio

| Arquivo | Quantidade | O que valida |
|---|---:|---|
| [test/regras.test.js](../test/regras.test.js) | 15 | **RF-02** (triagem determinística de criticidade, validação de domínio fechado e prevenção de falso positivo `"cabo curto"`), **RF-03** (ordenação por criticidade + data decrescente e imutabilidade do array), **RF-04** (máquina de estados de status, bloqueio de saltos/reaberturas e idempotência de `PUT`) |
| [test/contrato.test.js](../test/contrato.test.js) | 12 | Contrato HTTP RESTful (`/api/v1/chamados`, `/api/v1/chamados/:id`, `/api/v1/health`): `200`, `201` + header `Location`, `204` sem corpo, `400` (payload vazio, título curto, criticidade alucinada, UUID malformado, transição inválida), `404` (UUID inexistente), filtros por query string e triagem automática via `POST` |
| **Total** | **27** | **27 aprovados · 0 falhas** |

---

## 2. Saída Real da Execução (`npm test`)

```text
> zeladoria-ifpi@1.0.0 test
> node --test test/*.test.js

✔ 1. GET /api/v1/chamados deve retornar 200 OK e um array JSON ordenado por criticidade (RF-03) (26.0983ms)
✔ 2. POST /api/v1/chamados com dados validos deve retornar 201 Created e header Location (Roy Fielding) (7.5638ms)
✔ 3. GET /api/v1/chamados/:id deve retornar 200 OK para recurso existente (9.2745ms)
✔ 4. POST /api/v1/chamados com payload vazio deve retornar 400 Bad Request (sem explodir 500) (3.8764ms)
✔ 5. POST /api/v1/chamados com criticidade alucinada deve ser barrado com 400 Bad Request (Principio do Oraculo) (3.5804ms)
✔ 6. GET /api/v1/chamados/:id para UUID inexistente deve retornar 404 Not Found (1.7638ms)
✔ 7. POST /api/v1/chamados deve rejeitar chamado com titulo menor que 5 caracteres com status 400 (Aula 12 - RF-01) (4.4907ms)
✔ 8. POST /api/v1/chamados sem criticidade deve aplicar triagem deterministica automatica (RF-02) (3.2244ms)
✔ 9. GET /api/v1/chamados deve suportar filtros por categoria e status (RF-03) (3.8728ms)
✔ 10. PUT /api/v1/chamados/:id deve aplicar transicoes validas e bloquear salto aberto -> resolvido (RF-04) (25.1566ms)
✔ 11. DELETE /api/v1/chamados/:id deve retornar 204 No Content sem corpo e remover recurso (14.6794ms)
✔ 12. GET /api/v1/chamados/:id com UUID malformado deve retornar 400 e /api/v1/health deve retornar 200 (31.9521ms)
✔ RF-02.1: eletrica com risco de curto-circuito ou choque deve ser critica (1.867ms)
✔ RF-02.2: climatizacao inoperante ou pingando em laboratorio deve ser critica (0.1611ms)
✔ RF-02.3: rede_ti sem internet paralisando aula pratica deve ser critica (0.107ms)
✔ RF-02.4: projetor_av com falha parcial deve ser media (0.1086ms)
✔ RF-02.5: eletrica sem risco ou pane total deve ser media (0.1392ms)
✔ RF-02.6: mobiliario e estrutura devem ser classificadas como baixa (0.1019ms)
✔ RF-02.7: categoria fora do dominio oficial deve lancar erro (Oraculo) (0.4656ms)
✔ RF-02.8: revisao humana - termo "cabo curto" nao deve disparar falso positivo de curto-circuito (0.149ms)
✔ RF-03.1: deve ordenar por criticidade (critica > media > baixa) e desempate por created_at mais recente (0.8445ms)
✔ RF-03.2: ordenarChamados nao deve mutar o array original recebido (0.2652ms)
✔ RF-04.1: aberto pode transitar para em_atendimento ou cancelado (0.161ms)
✔ RF-04.2: aberto nao pode pular direto para resolvido sem passar por atendimento (0.1504ms)
✔ RF-04.3: em_atendimento pode ir para resolvido ou cancelado, mas nao voltar para aberto (0.1174ms)
✔ RF-04.4: resolvido e cancelado sao estados terminais (so permitem manter o mesmo status) (0.0955ms)
✔ RF-04.5: status fora do conjunto permitido deve ser rejeitado (0.103ms)
ℹ tests 27
ℹ suites 0
ℹ pass 27
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 356.1397
```

### Verificação complementar das rotas estáticas da Interface Web (`public/`)
Verificação HTTP real contra o servidor em memória:
```text
/ 200 text/html; charset=utf-8
/styles.css 200 text/css; charset=utf-8
/app.js 200 application/javascript; charset=utf-8
/api/v1/health 200 application/json; charset=utf-8
/api/v1/chamados 200 application/json; charset=utf-8
```

---

## 3. Análise de Limites da Verificação

Conforme discutido nas Aulas 12 e 13, **uma suíte 100% verde prova conformidade com os cenários codificados, não ausência absoluta de defeitos**. Os limites explícitos desta verificação são:

1. **Testes isolados em memória não exercitam políticas RLS reais do PostgreSQL:**
   - Para garantir que qualquer avaliador execute `npm test` offline e sem segredos, os testes rodam contra `chamadosMemoryRepository`.
   - Erros específicos de rede, políticas RLS do Supabase ou constraints SQL (`CHECK`) só são validados em execução real com `.env.local` configurado (via `npm run smoke-test` ou `npm start`).
2. **Triagem determinística depende de vocabulário mapeado (RF-02):**
   - Os testes comprovam o comportamento nos termos previstos e evitam falsos positivos já descobertos (como `"cabo curto"` em `RF-02.8`), mas não esgotam variações linguísticas, erros de digitação (ex.: `"curto sirquito"`) ou ironias no relato.
3. **Sem testes automatizados de concorrência nem de interface em navegador (E2E):**
   - Não foram testadas atualizações simultâneas (`PUT` concorrente no mesmo `id`) nem interações DOM em navegador headless (ex.: Playwright). A interface em `public/` foi verificada por inspeção de código, validação HTTP dos arquivos estáticos e conferência funcional no navegador.
4. **Cobertura de bordas de tamanho e codificação:**
   - Embora o controller valide limites máximos (`titulo <= 120`, `descricao <= 500`, `sala_bloco <= 30`, `solicitante_nome <= 80`) e tipos não-string, a suíte automatizada concentra os testes nos principais casos do contrato REST e regras de negócio, podendo receber novos testes de fronteira (ex.: exatamente 5, 120, 10 e 500 caracteres) em iterações futuras.
