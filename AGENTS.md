# AGENTS.md — Diretrizes de Governança para Agentes de IA

Este documento define regras específicas e verificáveis para qualquer agente de codificação (Antigravity, OpenCode, Cursor, Copilot) que opere no repositório `zeladoria-ifpi`.

---

## 1. Comandos Oficiais do Projeto
- **Executar todos os testes (offline, sem segredos):** `npm test`
- **Executar em modo demonstração (dados fictícios em memória):** `npm run demo`
- **Executar em modo padrão (usa Supabase se `.env.local` configurado, senão memória):** `npm start`
- **Smoke test direto no Supabase (requer `.env.local`):** `npm run smoke-test`

---

## 2. Guardrails Inegociáveis de Verificação (Aulas 12 e 14)
- **Não modifique testes apenas para fazê-los passar.** A suíte em `test/*.test.js` e o schema em `supabase/schema.sql` constituem o **Oráculo** do projeto.
- **Não instale novas dependências ou pacotes externos sem autorização explícita da equipe humana.** O servidor HTTP, roteamento, interface web e testes utilizam apenas módulos nativos do Node.js (`node:http`, `node:test`, `node:assert`, `node:crypto`), mantendo `@supabase/supabase-js` como única dependência.
- **Não afirme que executou testes se não executou o comando real no terminal.** Toda mudança de regra de negócio deve seguir o ciclo RED → implementação cirúrgica → GREEN → auditoria de `git diff`.
- **Não altere requisitos, contratos BDD ou colunas de `ESPECIFICACAO-MVP.md` sem aprovação prévia da equipe.**

---

## 3. Implementação Incremental e Escopo
- Trabalhe em **pequenos lotes (um requisito ou correção por vez)** com commits semânticos e atômicos.
- **Proibido adicionar funcionalidades da Lista Proibida do `README.md`** (upload de mídia, planta 3D/GPS, chat em tempo real, integração SUAP, app mobile nativo, painel multi-nível).

---

## 4. Blindagem Estrita de Credenciais, Segredos e LGPD
- **PROIBIÇÃO CRÍTICA:** Nunca inserir URLs reais do Supabase, chaves `anon`, chaves `service_role`, senhas ou tokens no código-fonte, em testes, em documentação ou no histórico Git.
- Manter `.env`, `.env.local`, `.env.*.local` e `*.env` listados no `.gitignore`. Apenas `.env.example` (com placeholders genéricos) pode ser versionado.
- **Minimização de Dados (LGPD — Art. 6º, III):** Os chamados registram apenas dados patrimoniais/ambientais (`titulo`, `descricao`, `sala_bloco`, `categoria`, `criticidade`, `status` e identificação funcional opcional). Nunca solicitar ou incluir CPF, telefone pessoal, e-mail pessoal, fotos ou nomes reais em seeds/exemplos.

---

## 5. Princípio do Oráculo e Arquitetura RESTful
- **Domínios fechados:**
  - `categoria`: `climatizacao`, `eletrica`, `rede_ti`, `mobiliario`, `projetor_av`, `estrutura`
  - `criticidade`: `baixa`, `media`, `critica`
  - `status`: `aberto`, `em_atendimento`, `resolvido`, `cancelado`
- **Semântica HTTP estrita (`/api/v1/chamados`):**
  - `POST /api/v1/chamados` → `201 Created` + header `Location: /api/v1/chamados/:id`.
  - `GET /api/v1/chamados` → `200 OK` com array JSON ordenado por criticidade (`critica > media > baixa`) e `created_at` decrescente.
  - `GET /api/v1/chamados/:id` → `200 OK`, `400 Bad Request` (UUID inválido) ou `404 Not Found`.
  - `PUT /api/v1/chamados/:id` → idempotente; valida transições de status (`aberto -> em_atendimento | cancelado`, `em_atendimento -> resolvido | cancelado`; `resolvido` e `cancelado` são terminais); retorna `200 OK`, `400 Bad Request` ou `404 Not Found`.
  - `DELETE /api/v1/chamados/:id` → `204 No Content` **sem corpo** (ou `404 Not Found`).
  - Payloads inválidos devem retornar `400 Bad Request` com `{ "erro": "..." }` (nunca `200` com erro nem `500` não tratado).
- **Arquitetura em camadas:** `domain` (regras puras) + `services` → `repositories` → `controllers` → `routes` → `server` (+ `public/` estático).
- **Ambiguidade:** diante de qualquer conflito entre código, testes e especificação, pare e consulte a equipe humana antes de assumir valores silenciosos.
