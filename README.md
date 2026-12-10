# Zeladoria IFPI (`zeladoria-ifpi`)

> **Trabalho Final — Tópicos Especiais em Programação (TEC-1053 · IFPI · 2026/2)**  
> *"Para alunos e servidores do IFPI que sofrem com demora no reparo de salas e laboratórios, construímos um sistema web verificável de chamados de manutenção com triagem determinística de criticidade e controle de status, substituindo avisos informais em grupos de mensagens."*

---

## Equipe (ADS IV — IFPI Campus Teresina Central)

- **Francisco de Cássio da Silva Mourão Júnior** — [@Francisco-Cassio](https://github.com/Francisco-Cassio)
- **Álvaro Miguel Rodrigues** — [@alvaro-miguel](https://github.com/alvaro-miguel)

---

## 1. Problema e Escopo do Fluxo Principal

No cotidiano do **IFPI Campus Teresina Central**, defeitos em salas e laboratórios (ar-condicionado pingando, tomadas em curto, projetores sem sinal, laboratórios sem rede) costumam ser relatados informalmente, gerando perda de histórico, duplicidade e falta de priorização.

### Fluxo principal implementado (Entrada → Regra de Negócio → Resultado Observável)
1. **Entrada (RF-01):** Registro estruturado de chamado via interface Web (`/`) ou `POST /api/v1/chamados` com validação *Fail Fast* de título (5–120 caracteres), descrição (10–500 caracteres), sala/bloco (3–30 caracteres) e categoria do domínio fechado.
2. **Regra de Negócio (RF-02, RF-03 e RF-04):**
   - **Triagem determinística (`classificarCriticidade`):** se a criticidade for omitida, o sistema classifica automaticamente em `critica`, `media` ou `baixa`; se informada manualmente, o **Princípio do Oráculo** rejeita qualquer valor fora do conjunto permitido (`HTTP 400`).
   - **Priorização (`ordenarChamados`):** `GET /api/v1/chamados` ordena automaticamente os chamados por criticidade (`critica > media > baixa`) e data mais recente, com filtros por `categoria`, `status` e `criticidade`.
   - **Ciclo de atendimento (`validarTransicaoStatus`):** `PUT /api/v1/chamados/:id` impõe a máquina de estados (`aberto → em_atendimento | cancelado`; `em_atendimento → resolvido | cancelado`; `resolvido` e `cancelado` são estados terminais; mesma transição preservada para idempotência).
3. **Resultado observável:** Chamados persistidos (em memória com seed fictício para demonstração imediata ou no Supabase/PostgreSQL), listados em ordem de urgência na tela Web e validáveis por 27 testes automatizados.

### Fora do escopo (Lista Proibida do MVP 1)
- Upload de fotos, áudios ou vídeos;
- Planta baixa 3D ou geolocalização GPS indoor;
- Chat em tempo real entre alunos e equipe de manutenção;
- Integração direta com SUAP, almoxarifado ou controle financeiro;
- Aplicativo mobile nativo ou autenticação multi-nível.

> **Privacidade e LGPD:** nenhum dado pessoal real (CPF, telefone, e-mail) nem credencial (`.env`, chaves de API) está incluído no repositório. Todos os dados de demonstração são fictícios.

---

## 2. Pré-requisitos

- **Node.js** `v20+` (desenvolvido e validado em `Node.js v24.20.0`)
- **npm** (acompanha o Node.js)
- *(Opcional)* Conta/projeto no **Supabase** caso deseje executar com persistência em nuvem em vez do modo demonstração local.

---

## 3. Como Configurar e Executar

### Instalação
```bash
git clone https://github.com/Francisco-Cassio/zeladoria-ifpi.git
cd zeladoria-ifpi
npm install
```

### Opção A — Modo Demonstração Local (sem credenciais, dados fictícios pré-carregados)
Ideal para avaliação rápida e demonstração offline:
```bash
npm run demo
```
- O servidor sobe em `http://localhost:3000` já populado com **3 chamados fictícios** (`src/repositories/chamados.memory.repository.js`), sem exigir `.env.local` nem acesso externo.
- Abra `http://localhost:3000/` no navegador para testar o fluxo completo (abrir chamado com triagem automática, filtrar, avançar status e excluir) ou consulte a API em `http://localhost:3000/api/v1/chamados`.

> **Observação:** mesmo executando `npm start` sem `.env.local` configurado, o sistema detecta a ausência de credenciais e entra automaticamente em modo demonstração local com dados fictícios.

### Opção B — Modo Nuvem com Supabase (PostgreSQL + RLS)
1. Copie o template de variáveis sem segredos:
   ```bash
   cp .env.example .env.local
   ```
   *(No Windows PowerShell: `Copy-Item .env.example .env.local`)*
2. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no arquivo `.env.local` (ignorado pelo `.gitignore`).
3. Execute o script idempotente [supabase/schema.sql](supabase/schema.sql) no **SQL Editor** do Supabase para criar a tabela `public.chamados_manutencao`, constraints `CHECK`, políticas RLS (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) e o seed fictício.
4. Inicie o servidor:
   ```bash
   npm start
   ```
   *(Opcional)* Teste de conexão direta com Supabase: `npm run smoke-test`.

---

## 4. Como Executar os Testes Automatizados

Os testes executam **100% localmente** (em modo memória com reset de seed fictício a cada execução, sem necessidade de credenciais ou internet):

```bash
npm test
```

A suíte executa **27 testes automatizados** (`node:test` + `node:assert/strict`) divididos em:
- [test/regras.test.js](test/regras.test.js): **15 testes unitários** das regras de negócio (RF-02 triagem determinística + revisão de falso positivo, RF-03 ordenação/imutabilidade, RF-04 máquina de estados).
- [test/contrato.test.js](test/contrato.test.js): **12 testes de contrato HTTP RESTful** (códigos `200`, `201` + `Location`, `204` sem corpo, `400`, `404`, filtros, triagem automática e bloqueio de transições inválidas).

Saída real da execução e análise de limites em [docs/EVIDENCIAS-TESTES.md](docs/EVIDENCIAS-TESTES.md).

---

## 5. Exemplos Rápidos da API RESTful

- **Health check (informa o backend ativo):**
  ```bash
  curl http://localhost:3000/api/v1/health
  ```
- **Criar chamado com triagem automática (RF-01 + RF-02):**
  ```bash
  curl -X POST http://localhost:3000/api/v1/chamados \
    -H "Content-Type: application/json" \
    -d '{"titulo":"Curto-circuito na tomada 04","descricao":"Tomada soltou faisca ao conectar computador no laboratorio.","sala_bloco":"CTC-B3-18","categoria":"eletrica"}'
  ```
- **Listar chamados ordenados por criticidade (RF-03):**
  ```bash
  curl "http://localhost:3000/api/v1/chamados?status=aberto"
  ```
- **Atualizar status respeitando a máquina de estados (RF-04):**
  ```bash
  curl -X PUT http://localhost:3000/api/v1/chamados/<UUID> \
    -H "Content-Type: application/json" \
    -d '{"status":"em_atendimento"}'
  ```

---

## 6. Documentação e Entregas do Trabalho Final

| Documento | Conteúdo |
|---|---|
| [ESPECIFICACAO-MVP.md](ESPECIFICACAO-MVP.md) | Problema, requisitos funcionais (RF-01 a RF-04), critérios de aceitação BDD e contrato RESTful |
| [AGENTS.md](AGENTS.md) | Regras de contexto e guardrails para trabalho assistido por IA |
| [docs/EVIDENCIAS-TESTES.md](docs/EVIDENCIAS-TESTES.md) | Execução real dos 27 testes automatizados e análise de limites da verificação |
| [docs/REGISTRO-IA.md](docs/REGISTRO-IA.md) | Modelos e ferramentas utilizados, tarefas, limitações observadas e revisões humanas |
| [docs/RELATORIO-COMPARATIVO.md](docs/RELATORIO-COMPARATIVO.md) | Experimento comparativo controlado (Condição A vs. Condição B) com métricas reais e limites |
| [supabase/schema.sql](supabase/schema.sql) | DDL idempotente PostgreSQL com constraints `CHECK`, políticas RLS e seed fictício |

---

## 7. Limitações Conhecidas

1. **Sem autenticação de usuários nesta versão:** tanto o modo demonstração quanto as políticas RLS atuais não exigem login (`auth.uid()`), ficando previsto para a próxima iteração.
2. **Persistência volátil no modo demonstração:** no modo `npm run demo`, os dados ficam em memória e retornam ao seed fictício de 3 registros ao reiniciar o processo.
3. **Triagem por vocabulário determinístico:** a classificação automática RF-02 usa regras e termos explícitos sem depender de API paga de LLM em runtime; descrições muito fora do vocabulário mapeado caem no nível padrão da categoria (`media` ou `baixa`) e podem ser ajustadas manualmente.
4. **Sem testes automatizados de interface (E2E em navegador):** a camada de domínio e a API HTTP são cobertas por 27 testes automatizados, enquanto a interface Web (`public/`) foi validada por conferência funcional e verificação HTTP das rotas estáticas.
