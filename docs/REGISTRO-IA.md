# Registro de Uso de Modelos e Ferramentas de IA — Zeladoria IFPI

Este documento declara de forma transparente quais ferramentas e modelos de IA foram utilizados no desenvolvimento do **Zeladoria IFPI**, em quais tarefas atuaram, quais limitações foram observadas e quais decisões foram revisadas ou corrigidas por pessoas.

---

## 1. Ferramentas e Modelos Utilizados

| Fase / Commit | Ferramenta / Modelo | Tarefa Assistida | Verificação Aplicada |
|---|---|---|---|
| **Aula 08 (`e80ab90`)** | Assistente de IA via esteira de prompts | Estruturação inicial da tríade documental (`README.md`, `ESPECIFICACAO-MVP.md` em BDD e `AGENTS.md`). | Revisão pela equipe do escopo, corte da Lista Proibida e alinhamento à LGPD. |
| **Aula 08 (`2278cc2`)** | **OpenCode** | Auditoria técnica da especificação para identificar lacunas de critérios de aceite. | Aprovação humana dos limites mínimos de caracteres (`titulo >= 5`, `descricao >= 10`, `sala_bloco >= 3`). |
| **Aulas 09–10 (`c036b93`, `cdf602f`, `aba7594`, `6d3a552`)** | **Antigravity** (agente de codificação) | Criação do script DDL `supabase/schema.sql`, cliente Supabase, arquitetura RESTful em 4 camadas (`repositories`, `controllers`, `routes`, `server`) e primeiros testes de contrato. | Execução real de `smoke-test`, conferência das constraints `CHECK`/RLS e validação da semântica HTTP (`201` + `Location`, `204` sem corpo). |
| **Aula 12 (`7f95ed2`)** | **Antigravity** | Implementação da validação de título mínimo (`>= 5` caracteres) seguindo o ciclo RED → GREEN. | Execução de `npm test` antes e depois + leitura de `git diff`. |
| **Consolidação Final (`795b915`, `42f47b6`, `c855e0f`, entrega final)** | **Antigravity** · **Gemini 4 Neon (High)** | 1) Criação do modo local em memória com seed fictício para reprodutibilidade sem segredos;<br>2) Experimento comparativo controlado (Condição A vs. Condição B) para `src/domain/regrasChamados.js`;<br>3) Integração das regras RF-02/RF-03/RF-04 na API, interface Web enxuta (`public/`) e expansão da suíte para 27 testes;<br>4) Revisão da documentação final e relatórios. | Execução real de `npm test` (27/27 verdes), auditoria de código linha a linha, revisão de privacidade/segredos (`git status`, `git ls-files`) e teste HTTP das rotas estáticas e da API. |

---

## 2. Limitações Observadas na Prática

1. **Alucinação de requisitos e *over-engineering* sem contexto estruturado (Condição A do experimento):**
   - Quando solicitado por prompt direto (sem `AGENTS.md` e sem testes RED), o modelo gerou 273 linhas inventando termos fora do domínio (`"explosao"`, `"vazamento de gas"`, `"alagamento"`), atribuiu criticidade base incorreta para `estrutura` (`'media'` em vez de `'baixa'`), ordenou datas em ordem crescente em vez de decrescente, retornou `boolean` em vez de `{ valido, motivo }` e **aceitou silenciosamente categorias inválidas**, violando o Princípio do Oráculo (apenas 3/14 testes passaram).
2. **Falso positivo sutil por busca de substring (detectado em revisão humana mesmo após 14/14 verdes):**
   - Na implementação da Condição B (`42f47b6`), todos os 14 testes passaram na 1ª tentativa. Porém, na inspeção humana do código, observou-se que incluir o termo isolado `'curto'` com `String.prototype.includes()` classificaria `"cabo curto na extensão"` como `'critica'` (falso positivo de curto-circuito).
3. **Dependência acoplada de credenciais e lacuna de RLS herdada da Aula 09:**
   - O código inicial da Aula 09 encerrava a aplicação com erro caso `.env.local` não existisse (impedindo outra pessoa de rodar o projeto ou testes sem conta no Supabase) e o `schema.sql` só liberava `SELECT` e `INSERT`, deixando `PUT` e `DELETE` bloqueados por RLS.
4. **Dado real no seed inicial:**
   - O seed de exemplo gerado anteriormente em `supabase/schema.sql` continha um nome real no campo `solicitante_nome`, em desacordo com a diretriz de usar apenas dados fictícios na entrega final.

---

## 3. Decisões Revisadas e Aprovadas por Pessoas

- **Definição de escopo e recorte do MVP:** a equipe decidiu manter o foco estrito no fluxo principal (RF-01 a RF-04) e criar uma interface Web enxuta em HTML/CSS/JS puro sem novas dependências, evitando inflar a arquitetura.
- **Reprodutibilidade sem segredos:** decisão de adotar persistência dual (`chamadosMemoryRepository` com seed fictício em `npm run demo` e fallback automático + `chamadosSupabaseRepository` opcional), garantindo que o professor execute e teste o sistema imediatamente após o clone.
- **Correção de falso positivo na triagem (RF-02.8):** revisão humana removeu o termo solto `'curto'` em favor de `'curto-circuito'` / `'curto circuito'` (adicionando também `'disjuntor'`) e registrou o caso de borda `"cabo curto"` na suíte automatizada (`test/regras.test.js`).
- **Correção de privacidade e RLS no `schema.sql`:** substituição do nome real no seed por `"Laboratório de Redes (Demo)"` e inclusão de `GRANT UPDATE, DELETE` + políticas RLS correspondentes.
- **Desenho e validação do Experimento Comparativo:** escolha de manter o modelo fixo e variar exclusivamente o processo (prompt direto vs. ciclo verificável da Aula 12), registrando apenas métricas realmente observadas sem estimar ou fabricar custos/tokens.
