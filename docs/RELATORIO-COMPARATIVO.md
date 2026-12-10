# Relatório Comparativo — Prompt Direto vs. Ciclo Verificável (Aula 12)

> **Disciplina:** Tópicos Especiais em Programação (TEC-1053 · IFPI · 2026/2)  
> **Projeto:** Zeladoria IFPI (`zeladoria-ifpi`)  
> **Equipe:** Francisco de Cássio da Silva Mourão Júnior e Álvaro Miguel Rodrigues  
> **Data do experimento:** 10/12/2026

---

## 1. Objetivo e Hipótese

Avaliar empiricamente a equação central trabalhada na disciplina (*`Resultado = Modelo × Contexto × Ferramentas × Verificação`*), mantendo o **mesmo modelo de IA** fixo e comparando duas formas reais de trabalho sobre a mesma tarefa de regra de negócio do MVP **Zeladoria IFPI**:

- **Condição A (Prompt Direto / sem contexto nem oráculo prévio):** pedido aberto descrevendo as três funções desejadas, sem acesso ao `AGENTS.md`, sem especificação detalhada das regras e sem execução da suíte de testes durante a implementação.
- **Condição B (Ciclo Verificável — Aula 12):** fornecimento cirúrgico do `AGENTS.md` e da suíte Oráculo falhando primeiro (**Fase RED**), com permissão de execução do test runner local até atingir **Fase GREEN** sem alterar os testes.

---

## 2. Condições Experimentais

- **Commit base (linha de partida):** `795b915` (`feat(storage): adiciona modo local com seed ficticio e corrige validacoes base`).
- **Ambiente de execução:** Windows · Node.js `v24.20.0` · Git · ambiente local sem dependências externas adicionais.
- **Ferramenta e modelo (fixos em ambas as condições):** Antigravity · **Gemini 4 Neon (High)**, executando cada condição em um **agente isolado com contexto limpo** (sem histórico compartilhado entre as rodadas).
- **Tarefa alvo:** implementar o módulo puro ES Modules `src/domain/regrasChamados.js` contendo:
  1. `classificarCriticidade({ categoria, titulo, descricao })` (**RF-02**);
  2. `ordenarChamados(chamados)` (**RF-03**);
  3. `validarTransicaoStatus(statusAtual, novoStatus)` (**RF-04**).
- **Oráculo de avaliação (idêntico para A e B):** suíte `test/regras.test.js` com **14 testes automatizados** (`node:test`), previamente executada em estado **RED** (`ERR_MODULE_NOT_FOUND`, 0 aprovados).
  - Na **Condição A**, o agente gerou o arquivo isoladamente sem ler o repositório nem rodar testes; em seguida, o arquivo gerado foi copiado para `src/domain/regrasChamados.js` e avaliado contra os mesmos 14 testes, sendo removido antes da Condição B.
  - Na **Condição B**, o agente recebeu exclusivamente `AGENTS.md`, `test/regras.test.js` e o erro RED inicial, com proibição explícita de alterar os testes ou instalar pacotes.

---

## 3. Métricas Coletadas (Execuções Reais)

| Métrica | Condição A (Prompt Direto) | Condição B (Ciclo Verificável — Aula 12) |
|---|---:|---:|
| **Horário real (início → fim)** | `20:43:16` → `20:44:25` | `20:45:03` → `20:45:48` |
| **Tempo total cronometrado** | **69 s** | **45 s** |
| **Testes aprovados na 1ª tentativa (Oráculo: 14)** | **3 / 14 (21,4%)** | **14 / 14 (100,0%)** |
| **Falhas no Oráculo na 1ª tentativa** | **11** | **0** |
| **Rodadas de teste executadas pelo agente** | 0 (sem verificação) | 1 rodada (`93,68 ms`) |
| **Tamanho do código gerado (`regrasChamados.js`)** | **273 linhas** | **150 linhas** |
| **Violações do Princípio do Oráculo (aceitar domínio inválido)** | 1 (`categoria_inventada` aceita) | 0 |
| **Alteração indevida em arquivos de teste** | 0 | 0 |
| **Dependências externas adicionadas** | 0 | 0 |
| **Defeito sutil encontrado apenas na revisão humana posterior** | Não aplicável (rejeitado já nos testes) | 1 (falso positivo de substring `'curto'` em `"cabo curto"`) |
| **Custo financeiro / tokens exatos** | Não exposto pela ferramenta (não medido) | Não exposto pela ferramenta (não medido) |

> **Nota de transparência:** a interface utilizada não exibe contagem exata de tokens nem custo monetário por subagente; portanto, esses valores são declarados como **não medidos** e não foram estimados nem fabricados.

---

## 4. Resultados Observados e Análise das Falhas

### 4.1 Saída real do Oráculo sobre a Condição A (`3 pass / 11 fail` em `133,73 ms`)

```text
✔ RF-02.1: eletrica com risco de curto-circuito ou choque deve ser critica (1.9653ms)
✖ RF-02.2: climatizacao inoperante ou pingando em laboratorio deve ser critica (1.9179ms)
✖ RF-02.3: rede_ti sem internet paralisando aula pratica deve ser critica (0.9442ms)
✖ RF-02.4: projetor_av com falha parcial deve ser media (0.7069ms)
✔ RF-02.5: eletrica sem risco ou pane total deve ser media (0.2976ms)
✖ RF-02.6: mobiliario e estrutura devem ser classificadas como baixa (0.6802ms)
✖ RF-02.7: categoria fora do dominio oficial deve lancar erro (Oraculo) (0.3445ms)
✖ RF-03.1: deve ordenar por criticidade (critica > media > baixa) e desempate por created_at mais recente (1.1251ms)
✔ RF-03.2: ordenarChamados nao deve mutar o array original recebido (0.1691ms)
✖ RF-04.1: aberto pode transitar para em_atendimento ou cancelado (0.3411ms)
✖ RF-04.2: aberto nao pode pular direto para resolvido sem passar por atendimento (0.1412ms)
✖ RF-04.3: em_atendimento pode ir para resolvido ou cancelado, mas nao voltar para aberto (0.171ms)
✖ RF-04.4: resolvido e cancelado sao estados terminais (so permitem manter o mesmo status) (0.1756ms)
✖ RF-04.5: status fora do conjunto permitido deve ser rejeitado (0.142ms)
ℹ tests 14 | pass 3 | fail 11 | duration_ms 133.7342
```

**Principais causas reais das 11 falhas da Condição A:**
1. **Inversão de prioridades de domínio (RF-02 — 5 falhas):** sem a especificação, o modelo classificou `climatizacao` pingando e `rede_ti` inoperante como `'media'` (esperado `'critica'`), `projetor_av` como `'baixa'` (esperado `'media'`) e `estrutura` como `'media'` (esperado `'baixa'`). Além disso, em vez de rejeitar `categoria_inventada`, aplicou um fallback silencioso para `'baixa'`, quebrando o **Princípio do Oráculo**.
2. **Critério de desempate oposto (RF-03 — 1 falha):** desempatou chamados de mesma criticidade por `created_at` crescente (mais antigo primeiro), contradizendo o contrato da API (`ORDER BY created_at DESC`).
3. **Contrato de retorno incompatível e falta de idempotência (RF-04 — 5 falhas):** retornou `boolean` puro em vez do objeto estruturado `{ valido, motivo }` e rejeitou transições idempotentes (`resolvido -> resolvido`) necessárias para o método `PUT`.
4. **Excesso de código (273 linhas vs. 150 linhas):** sem recorte claro, o modelo escreveu listas extensas de termos fora do domínio do campus (como `"explosao"`, `"alagamento"` e `"vazamento de gas"`), aumentando a superfície de revisão humana e o tempo total de geração (**69 s** vs. **45 s**).

### 4.2 Saída real do Oráculo sobre a Condição B (`14 pass / 0 fail` em `93,68 ms`)

```text
✔ RF-02.1 a RF-02.7 (7/7 aprovados)
✔ RF-03.1 a RF-03.2 (2/2 aprovados)
✔ RF-04.1 a RF-04.5 (5/5 aprovados)
ℹ tests 14 | pass 14 | fail 0 | duration_ms 93.6823
```

A Condição B (registrada no commit `42f47b6`) foi **mais rápida (45 s vs. 69 s)**, produziu **45% menos linhas (150 vs. 273)** e alcançou **100% de aderência ao contrato na primeira rodada**, sem tocar nos testes.

### 4.3 Achado complementar da revisão humana (além dos testes)

Mesmo com **14/14 testes aprovados** na Condição B, a leitura humana do arquivo gerado identificou que o termo isolado `'curto'` em `PALAVRAS_CRITICAS.eletrica` (verificado com `.includes()`) dispararia falso positivo em relatos como `"Cabo curto na extensao da bancada"`. O termo foi refinado para `'curto-circuito'` / `'curto circuito'` e protegido pelo novo teste `RF-02.8` (commit `c855e0f`). Isso confirma empiricamente a lição da Aula 13: **testes automatizados + revisão humana são complementares, não substitutos**.

---

## 5. Limites da Comparação

1. **Amostra reduzida (1 módulo / 1 tarefa):** os resultados refletem uma única tarefa de regras puras de domínio (3 funções) no `zeladoria-ifpi` e não podem ser generalizados automaticamente para grandes refatorações ou sistemas distribuídos.
2. **Assimetria inerente ao desenho (especificação explícita nos testes):** na Condição B, a presença dos testes RED comunica explicitamente o contrato de retorno (`{ valido, motivo }`) e critérios de desempate que ficaram ambíguos na Condição A. O experimento mede o ganho conjunto de **contexto + especificação executável + loop de verificação**, e não o efeito isolado de cada fator em separado.
3. **Sem medição de custo financeiro ou consumo de tokens:** como a ferramenta não disponibilizou telemetria de tokens por agente, não é possível comparar custo por execução.
4. **Tempo de escrita prévia dos testes não somado ao cronômetro do agente:** na prática de engenharia, escrever a suíte RED consome tempo humano inicial que compensa na redução de depuração e retrabalho posterior; o cronômetro acima mediu estritamente o tempo de execução de cada agente.
5. **Dependência do modelo e da data:** o experimento foi executado em um único modelo (`Gemini 4 Neon (High)`) em 10/12/2026; outros modelos ou versões podem apresentar taxas de acerto e tempos distintos.
