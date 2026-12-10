# Especificação Técnica do MVP — Zeladoria IFPI

Documento normativo de requisitos funcionais e contratos comportamentais (**BDD — Behavior-Driven Development**) do projeto **Zeladoria IFPI**.

---

## RF-01: Registro de Chamado de Manutenção (RF-CORE)

- **Ator:** Aluno, Docente ou Técnico-Administrativo do IFPI.
- **Entradas:**
  - `titulo` (`VARCHAR(120)`, obrigatório): Resumo objetivo do problema com comprimento entre **5 e 120 caracteres úteis** após `trim()` (ex.: `"Ar-condicionado pingando"`).
  - `descricao` (`TEXT`, obrigatório): Relato técnico mensurável do defeito contendo obrigatoriamente entre **10 e 500 caracteres úteis** após `trim()`.
  - `sala_bloco` (`VARCHAR(30)`, obrigatório): Identificação padronizada do local no campus com **3 a 30 caracteres úteis** após `trim()` (ex.: `"CTC-B3-18"`, `"CTC-B2-07"`).
  - `categoria` (`VARCHAR(30)`, obrigatório): Categoria técnica pertencente estritamente ao conjunto `('climatizacao', 'eletrica', 'rede_ti', 'mobiliario', 'projetor_av', 'estrutura')`.
  - `solicitante_nome` (`VARCHAR(80)`, opcional): Nome ou identificação institucional do relator (máximo de 80 caracteres).
- **Regras de Negócio (Refinadas após Auditoria Técnica):**
  1. Todos os campos obrigatórios devem ser validados no cliente (*Fail Fast*) antes do envio e garantidos no banco via `NOT NULL` e constraints `CHECK` de comprimento mínimo (`char_length(trim(titulo)) >= 5`, `char_length(trim(descricao)) >= 10` e `char_length(trim(sala_bloco)) >= 3`).
  2. A coluna `categoria` deve ser validada no PostgreSQL por constraint `CHECK` aceitando exclusivamente os 6 valores oficiais do domínio.
  3. Todo registro criado recebe automaticamente `id` do tipo `UUID` (`gen_random_uuid()`) e `created_at` do tipo `TIMESTAMPTZ` (`now()`).
- **Saída Observável:**
  - **Na interface/terminal:** Retorno estruturado `{ sucesso: true, dados: { id, created_at, ... } }` confirmando a gravação em até 3 segundos.
  - **No banco de dados (Supabase):** Nova linha persistida na tabela `public.chamados_manutencao`.
- **Cenário de Sucesso (BDD):**
  - **Dado que** o usuário preenche `titulo = "Projetor sem sinal HDMI"` (23 caracteres), `descricao = "Projetor da bancada central liga a lâmpada mas não reconhece cabo HDMI"` (70 caracteres), `sala_bloco = "CTC-B3-18"` e `categoria = "projetor_av"`,
  - **Quando** confirma o envio do chamado de manutenção,
  - **Então** o sistema valida os comprimentos mínimos, persiste o registro no Supabase com `UUID` gerado e `status = "aberto"`, e retorna `{ sucesso: true }` com os dados gravados.
- **Cenário de Falha (BDD):**
  - **Dado que** o usuário tenta enviar o chamado com `descricao = "Ruim"` (menos de 10 caracteres úteis), `sala_bloco` vazio ou `categoria = "outros_aleatorio"`,
  - **Quando** solicita o cadastro do chamado,
  - **Então** o sistema bloqueia a operação (no cliente ou via `CHECK constraint` do PostgreSQL) e retorna mensagem de erro explícita sem persistir linha inválida.

---

## RF-02: Triagem e Classificação de Criticidade (Princípio do Oráculo)

- **Ator:** Sistema de Triagem Determinística (`src/domain/regrasChamados.js`) validado pela API e pelo Banco Relacional (Oráculo).
- **Entradas:**
  - `criticidade` (`VARCHAR(20)`, opcional na requisição `POST` — se omitida, calculada automaticamente por `classificarCriticidade()`; obrigatória no banco com padrão `'media'`): Nível de urgência pertencente estritamente a `('baixa', 'media', 'critica')`.
- **Regras de Negócio (Refinadas após Auditoria Técnica e Revisão Humana):**
  1. **Princípio do Oráculo:** Mesmo que um modelo de IA ou cliente externo tente classificar a urgência com termos subjetivos ou alucinados (ex.: `"super_urgente"`, `"urgencia_alucinada_999"`), a API (`400 Bad Request`) e o PostgreSQL (`CHECK (criticidade IN ('baixa', 'media', 'critica'))`) bloqueiam a gravação.
  2. **Triagem determinística (`classificarCriticidade`):** normaliza acentos e caixa do `titulo` e `descricao`, valida a `categoria` contra o domínio oficial (lançando erro *Fail Fast* se inválida) e aplica:
     - `'critica'`: falhas de `eletrica` com termos de risco/pane (`curto-circuito`, `curto circuito`, `choque`, `faisca`, `queimado`, `fumaca`, `incendio`, `pane total`, `sem energia`, `fio desencapado`, `disjuntor`), `climatizacao` inoperante/vazando (`pingando`, `vazando`, `inoperante`, `sem refrigerar`, `nao liga`, `nao gela`), `rede_ti` paralisando aula (`sem internet`, `sem rede`, `inoperante`, `paralis`, `fora do ar`, `sem conexao`), ou `projetor_av` com risco elétrico (`curto-circuito`, `choque`, `faisca`, `queimado`, `fumaca`);
     - `'media'`: demais falhas parciais de `projetor_av`, `climatizacao`, `rede_ti` ou `eletrica` sem risco/paralisação total (evitando falsos positivos como `"cabo curto"`);
     - `'baixa'`: ajustes pontuais de `mobiliario` ou `estrutura`.
- **Saída Observável:**
  - **Na interface/API:** Chamado salvo com a coluna `criticidade` preenchida com um dos 3 valores determinísticos e exibido com selo visual correspondente.
  - **No banco de dados (Supabase):** Constraint `chamados_criticidade_oraculo` ativa bloqueando qualquer valor fora da lista permitida.
- **Cenário de Sucesso (BDD):**
  - **Dado que** um chamado da categoria `"eletrica"` relata `"Curto-circuito na tomada do laboratorio"` sem informar `criticidade` manualmente,
  - **Quando** o registro é enviado via `POST /api/v1/chamados`,
  - **Então** o sistema aplica `classificarCriticidade()`, atribui `criticidade = 'critica'` e retorna `HTTP 201 Created`.
- **Cenário de Falha (BDD):**
  - **Dado que** uma saída alucinada ou requisição malformada envia `criticidade = "urgencia_alucinada_999"`,
  - **Quando** tenta inserir o registro na API ou na tabela `chamados_manutencao`,
  - **Então** a operação é rejeitada (`HTTP 400 Bad Request` / violação de `CHECK constraint`) e nenhuma linha inválida é gravada.

---

## RF-03: Listagem e Consulta Pública de Chamados

- **Ator:** Comunidade acadêmica (Alunos, Docentes e Equipe de Manutenção).
- **Entradas:**
  - Requisição `GET /api/v1/chamados` com filtros opcionais `?categoria=`, `?status=` e `?criticidade=`.
- **Regras de Negócio:**
  1. Os registros retornados devem conter `id`, `titulo`, `descricao`, `sala_bloco`, `categoria`, `criticidade`, `status`, `solicitante_nome` e `created_at`.
  2. **Ordenação prioritária (`ordenarChamados`):** os chamados são retornados ordenados primeiro por criticidade (`critica` > `media` > `baixa`) e, em caso de empate, por `created_at` mais recente primeiro, sem mutar a coleção original.
  3. No Supabase, a política RLS (`Permitir leitura publica`) autoriza `SELECT` para a fase MVP 1.
- **Saída Observável:**
  - Lista de chamados priorizada na interface Web (`/`) e retornada em JSON pela API (`GET /api/v1/chamados`).
- **Cenário de Sucesso (BDD):**
  - **Dado que** existem chamados cadastrados com criticidades `'baixa'`, `'media'` e `'critica'`,
  - **Quando** o cliente consulta `GET /api/v1/chamados`,
  - **Então** a API retorna `HTTP 200 OK` com os chamados críticos no topo e desempate pelo mais recente.
- **Cenário de Falha (BDD):**
  - **Dado que** um cliente consulta `GET /api/v1/chamados/nao-e-um-uuid` ou um UUID inexistente,
  - **Quando** a API processa a requisição,
  - **Então** retorna `HTTP 400 Bad Request` para UUID malformado e `HTTP 404 Not Found` para UUID inexistente.

---

## RF-04: Controle de Status de Atendimento

- **Ator:** Equipe de Zeladoria / Manutenção do Campus.
- **Entradas:**
  - `status` (`VARCHAR(20)`, obrigatório, padrão `'aberto'`): Estado atual do chamado no fluxo de atendimento, atualizado via `PUT /api/v1/chamados/:id`.
- **Regras de Negócio:**
  1. Todo novo chamado nasce obrigatoriamente com `status = 'aberto'` se não informado.
  2. Os únicos valores válidos são `('aberto', 'em_atendimento', 'resolvido', 'cancelado')`, reforçados pela API e por `CHECK` no PostgreSQL.
  3. **Máquina de estados (`validarTransicaoStatus`):**
     - `'aberto'` → `'em_atendimento'` ou `'cancelado'` (bloqueia salto direto `aberto -> resolvido`);
     - `'em_atendimento'` → `'resolvido'` ou `'cancelado'` (bloqueia regressão `em_atendimento -> aberto`);
     - `'resolvido'` e `'cancelado'` são **estados terminais** (não permitem reabertura nem alteração para outro estado);
     - Manter o mesmo status válido é permitido para preservar a **idempotência** do método `PUT`.
- **Saída Observável:**
  - Status atualizado via `PUT /api/v1/chamados/:id` (`HTTP 200 OK`) e refletido na interface Web com botões apenas para transições válidas.
- **Cenário de Sucesso (BDD):**
  - **Dado que** um chamado está em `status = 'aberto'`,
  - **Quando** a equipe atualiza para `'em_atendimento'` e posteriormente para `'resolvido'`,
  - **Então** ambas as transições são aceitas com `HTTP 200 OK`.
- **Cenário de Falha (BDD):**
  - **Dado que** um chamado está em `status = 'aberto'` e tenta-se pular direto para `'resolvido'` (ou reabrir um chamado `'resolvido'`),
  - **Quando** o `PUT /api/v1/chamados/:id` chega à API,
  - **Então** a API bloqueia a operação com `HTTP 400 Bad Request` e mensagem explicativa preservando o estado anterior.

---

## Limitações Declaradas do MVP 1

1. **Autenticação Ausente na Fase 1:** As políticas de RLS no Supabase permitem operações públicas no MVP e o modo demonstração opera em memória (dados resetam ao reiniciar o servidor). Vínculo por usuário (`auth.uid()`) é próximo passo fora deste recorte.
2. **Triagem Baseada em Regras Determinísticas:** A triagem RF-02 usa vocabulário determinístico auditável (sem chamada paga a LLM externo em tempo de execução), garantindo previsibilidade e execução offline, mas limitada a sinônimos não mapeados.
3. **Sem Anexos Multimídia:** O relato é 100% textual para garantir baixo consumo de banda na rede acadêmica e conformidade imediata com a LGPD.
4. **Escopo Local:** Focado nas salas e laboratórios do IFPI Campus Teresina Central.

---

## Stack Tecnológica

- **Linguagem / Runtime:** JavaScript (ES Modules) / Node.js (v20+ / testado em v24.20.0)
- **Interface Web:** HTML5 + CSS3 + JavaScript vanilla (`public/`), sem frameworks ou CDNs externos
- **Arquitetura da API RESTful:** Camadas `domain` + `services` -> `repositories` -> `controllers` -> `routes` -> `server` (`node:http` nativo)
- **Persistência Dual:** Modo demonstração em memória com seed fictício (`npm run demo` / fallback automático sem segredos) e persistência em nuvem via **Supabase (PostgreSQL 15+ + RLS)** quando `.env.local` estiver configurado
- **Testes Automatizados:** `node:test` + `node:assert/strict` nativos (`npm test`)
- **Gerenciamento de Segredos:** Variáveis de ambiente isoladas em `.env.local` (não versionado) com template documentado em `.env.example`

---

## Contrato de Comunicação da API RESTful (Aula 10)

### 1. Tabela de Endpoints RESTful (`/api/v1/chamados`)

| Método HTTP | URI (Substantivo no Plural) | Operação / Semântica | Seguro (Safe) | Idempotente | Status Sucesso | Status de Erro Esperados |
|---|---|---|---|---|---|---|
| `POST` | `/api/v1/chamados` | Criar novo chamado de manutenção (retorna header `Location: /api/v1/chamados/:id`) | Não | Não | `201 Created` | `400 Bad Request`, `422 Unprocessable Entity`, `500 Internal Server Error` |
| `GET` | `/api/v1/chamados` | Listar chamados cadastrados (suporta filtro opcional `?categoria=` ou `?status=`) | Sim | Sim | `200 OK` | `500 Internal Server Error` |
| `GET` | `/api/v1/chamados/:id` | Consultar chamado específico por `UUID` | Sim | Sim | `200 OK` | `400 Bad Request`, `404 Not Found`, `500 Internal Server Error` |
| `PUT` | `/api/v1/chamados/:id` | Atualizar dados/status ou criticidade de um chamado existente | Não | Sim | `200 OK` | `400 Bad Request`, `404 Not Found`, `500 Internal Server Error` |
| `DELETE` | `/api/v1/chamados/:id` | Remover chamado por `UUID` (resposta sem corpo) | Não | Sim | `204 No Content` | `404 Not Found`, `500 Internal Server Error` |

### 2. Modelos JSON de Payload

#### Requisição `POST /api/v1/chamados` (`Content-Type: application/json`)
```json
{
  "titulo": "Ar-condicionado sem refrigerar no laboratório",
  "descricao": "Aparelho central liga o ventilador, mas o compressor desarma após 5 minutos de aula.",
  "sala_bloco": "CTC-B3-18",
  "categoria": "climatizacao",
  "criticidade": "critica",
  "solicitante_nome": "Discente ADS IV"
}
```

#### Resposta de Sucesso `HTTP/1.1 201 Created`
- **Header obrigatório:** `Location: /api/v1/chamados/408547db-7579-473f-8f2a-45fdfa30c8a8`
```json
{
  "id": "408547db-7579-473f-8f2a-45fdfa30c8a8",
  "created_at": "2026-11-20T09:33:51.903317+00:00",
  "titulo": "Ar-condicionado sem refrigerar no laboratório",
  "descricao": "Aparelho central liga o ventilador, mas o compressor desarma após 5 minutos de aula.",
  "sala_bloco": "CTC-B3-18",
  "categoria": "climatizacao",
  "criticidade": "critica",
  "status": "aberto",
  "solicitante_nome": "Discente ADS IV"
}
```

#### Resposta de Erro de Validação `HTTP/1.1 400 Bad Request`
```json
{
  "erro": "Campos obrigatorios invalidos ou violacao de contrato: verifique titulo (>=5 chars), descricao (10 a 500 chars), sala_bloco, categoria e criticidade."
}
```
