# Toba — Patch Notes

> Cada patch novo entra no final deste arquivo.

# Toba — versão reorganizada

## Antes de publicar (2 minutos, não pule)
1. No app **atual**, abra o portal → ⚙️ → exporte o backup geral (guarde o `.json`).
2. Publique esta pasta **no mesmo repositório do GitHub**, sem mudar o nome do repositório nem o endereço.
   Os dados ficam no navegador e estão presos ao endereço do site: se o endereço mudar, o app abre "vazio".
3. Os nomes dos arquivos HTML continuam iguais, então links e favoritos antigos funcionam.

## O que mudou
```
index.html                      portal
manifest.webmanifest, sw.js     instalar como app + abrir offline
assets/  icons/
TobaBank/    TobaBank-Index / -Gastos / -Investimento / -Raxador .html
             css/ (bank-base + 1 por módulo)   js/ (bank-core + 1 por módulo)
TobaHealth/  TobaHealth-Index / -Pesagem / -Treinos .html
             css/ (health-base + 1 por módulo) js/ (health-core + 1 por módulo)
```
- Cada módulo agora tem só o próprio código. O que é comum fica em `*-core.js` e `*-base.css`.
- As chaves do `localStorage` e o formato dos dados **não mudaram**.
- Na primeira abertura é criada uma cópia dos dados antigos em `TOBA_HEALTH_DB_PRE_REFACTOR_BACKUP` e `TOBA_BANK_DB_PRE_REFACTOR_BACKUP` (uma vez só).

## Bugs corrigidos
- Toba Health: "Apagar Tudo" não dava para confirmar (o aviso ficava escondido atrás do pop-up).
- Toba Health: a Pesagem e o Treinos tinham versões diferentes do código (o IMC antigo só era limpo pela Pesagem).
- Portal: "Adicionar Gasto Rápido" apontava para `TobaBank.html`, que não existe mais.
- Bank: Chart.js agora usa versão fixa (antes pegava sempre a "mais nova").

## Pequenas mudanças de uso
- Pesagem: ⚙️ abre um menu (Perfil, Balança, **Dados & Backup**). Backup/apagar saiu de dentro do Perfil.
- Treinos: ⚙️ abre direto Dados & Backup.
- Bank: Investimentos e Raxador também têm ⚙️ → Dados & Backup. Em Gastos, o backup ficou em "Configurações → Backup e Zona de Perigo".

## Instalar como app
- **Android (Chrome):** menu ⋮ → *Instalar app*.
- **iPhone (Safari):** Compartilhar → *Adicionar à Tela de Início*.
- Atenção no iPhone: o app instalado tem armazenamento **separado** do Safari. Se instalar, importe seu backup dentro do app instalado.
- Depois de publicar uma atualização, feche e abra o app uma vez para ela aparecer.

---

## Patch 2 (Treinos + modo escuro)
**Arquivos que mudaram** (se você só quiser atualizar esses): `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `TobaHealth/css/health-base.css`, `TobaBank/css/bank-base.css` e o `<head>` de todas as páginas `.html` (index.html, hubs, módulos).

1. **Modo escuro forçado:** todas as páginas agora declaram `color-scheme: dark` (meta + CSS). Isso avisa o Chrome que o app já é escuro, para ele não aplicar o "Auto Dark Mode". Não consegui reproduzir o problema do seu amigo aqui; se continuar, peça para ele desligar em `chrome://flags` → *Auto Dark Mode for Web Contents*, ou me diga o navegador.
2. **Histórico mensal:** começa fechado. Cada mês é um card com o resumo; tocando nele abre o **Hall do Herói do mês** (mesmos cards do Hall geral) e a lista de treinos daquele mês.
3. **Registros de treino:** novo card com ícone do tipo de treino, informações em "etiquetas" e botões de editar/excluir em traço fino, sem fundo branco.
4. **Treinos do mês:** o bloco grande do Saitama virou um card pequeno ("570 reps" com a divisão embaixo).
5. **Peso levantado:** carga × séries × repetições dos treinos com carga (hoje, o treino personalizado). Aparece no mês, no Hall de cada mês e no Hall geral, onde abre a escala de comparações (gatos, Fuscas, elefantes, Boeings 747, Titanics...). Também tem o gráfico da semana.

---

## Patch 3 (Hall dos Heróis, barras e Treino de Força)
**Arquivos novos/alterados:** `TobaHealth/js/forca.js` (NOVO), `TobaHealth/js/treinos.js`, `TobaHealth/js/health-core.js`, `TobaHealth/css/treinos.css`, `TobaHealth/TobaHealth-Treinos.html`, `sw.js`.

1. **Hall dos Heróis:** os cards ficam dentro de um painel mais escuro e as caixinhas ficam mais claras (também no Hall de cada mês).
2. **Barras:** a distância (cidades) e o peso levantado mostram todas as barras. Ao passar de 100%, o valor vira "12×" e aparece a frase ("Você já foi de São Paulo ao Rio de Janeiro 11 vezes", "Você já levantou 600 gatos").
3. **Treino de força** (Registrar treino → 💪 Treino de força):
   - Escolha o **grupo muscular** (Peito, Costas, Ombros, Bíceps, Tríceps, Quadríceps, Posterior de coxa, Glúteos, Panturrilha, Abdômen) e depois o **exercício** (59 no catálogo).
   - Cada exercício tem séries com repetições e carga. Ele já vem com os valores da última vez.
   - **Salvar treino** guarda o modelo (Treino A, B, C...). Ao abrir de novo, é só tocar nele; o app mostra "feito N×" e a data da última vez.
   - O treino registrado entra no histórico com os exercícios, entra no "Peso levantado" e guarda o grupo muscular de cada exercício (base do futuro mapa de calor).
   - Os dados novos ficam no mesmo banco (`strengthRoutines`), então entram no backup. Bancos antigos continuam funcionando.

---

## v1.18 — Hall do Herói em páginas

**Arquivos novos/alterados:** `TobaHealth/js/hall.js` (NOVO), `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `TobaHealth/TobaHealth-Treinos.html`, `sw.js`, `PATCH-NOTES.md` (era o `LEIA-ME.md`), `CLAUDE.md`.

1. **Sem pop-up:** Energia, Distância, Peso levantado e Saitama agora abrem como página inteira, com botão **‹ Voltar** (volta ao Hall geral ou ao resumo do mês, de onde você veio).
2. **Menos poluição:** cada tela tem um resumo com número grande e uma frase do Toba, depois **🏅 Conquistado** (cards compactos com a frase e uma piada) e **🎯 Próximos desafios** (só 3 barras; o resto fica em "Ver os outros N desafios").
3. **Energia:** 12 comidas (brigadeiro, pão de queijo, cerveja, temaki, coxinha, pizza, pastel, açaí, Big Mac, feijoada, X-tudo e rodízio de japonês).
4. **Distância:** ganhou Buenos Aires e Lisboa. **Saitama:** layout compacto.
5. **Histórico mensal** agora abre já aberto: cada mês é um clique para o resumo do mês.
6. **Notas de versão:** o `LEIA-ME.md` virou este `PATCH-NOTES.md`; cada patch novo entra aqui no final.

**Dados:** nenhuma mudança no banco. As telas novas só leem os treinos que já existem.

**Como testar:** Treinos → Hall do Herói → tocar em Energia, Distância, Peso levantado e Saitama: cada um abre como página, e o **‹ Voltar** retorna para onde você estava. Repetir pelo resumo de um mês no Histórico mensal. Depois de publicar, feche e abra o app uma vez (o `sw.js` mudou para `toba-v2`).

**Commit sugerido:** `v1.18 - Hall do Heroi em paginas (sem pop-up) e patch notes`

---

## v1.19 — Rendimento dos investimentos com retiradas

**Arquivos novos/alterados:** `TobaBank/js/investimento.js`, `TobaBank/TobaBank-Investimento.html`, `PATCH-NOTES.md`, `CLAUDE.md`

1. **Retiradas agora contam no rendimento:** antes o app comparava o saldo só com o total de aportes, ignorando o que foi retirado. Ex.: Caixinha com R$ 52.000 aportados, R$ 8.650 retirados e saldo de R$ 52.028 aparecia com +0,05%; agora mostra **Investido R$ 43.350** e **Rendimento +R$ 8.678 (+20,02%)**.
2. **Card do investimento:** "Aportado" virou **"Investido"** (aportes − retiradas) e o Rendimento mostra o valor em R$ e o %, embaixo.
3. **Projeção 12 meses:** passa a ser o **ganho estimado nos próximos 12 meses** sobre o saldo atual. A taxa considera quando cada aporte e retirada aconteceu (dinheiro que entrou ontem não "puxa" a média pra baixo).
4. **Saldo atual:** último saldo que você informou + aportes − retiradas lançados depois dele. Antes, um aporte feito depois da última atualização de saldo não aparecia no saldo.
5. **Resumo do topo, gráficos e histórico mensal** usam a mesma conta. "Total Aportado (Ativos)" virou "Total Investido (Ativos)".

**Dados:** Nenhuma mudança no banco. Retiradas novas não criam mais um registro de saldo automático (eles eram calculados errado quando havia aportes depois); os registros automáticos antigos continuam guardados, só não entram mais na conta.

**Como testar:** abrir Investimentos → card da Caixinha: Investido = aportes − retiradas e Rendimento = Saldo − Investido. Fazer uma retirada: Saldo e Investido caem o mesmo valor e o Rendimento em R$ não muda. Conferir os gráficos (Patrimônio e Projeção) e o Histórico mensal.

**Commit sugerido:** `v1.19 - Rendimento dos investimentos considera retiradas`

---

## v1.20 — Correção: encerrar/resgatar investimento

**Arquivos novos/alterados:** `TobaBank/js/investimento.js`, `PATCH-NOTES.md`.

1. **Confirmar Retirada volta a funcionar:** na janela **Resgatar / Finalizar** dos Investimentos, o botão **Confirmar Retirada** não salvava: a página recarregava e o investimento continuava como "rendimento ativo". Agora o **Resgate Total** encerra o investimento (ele vai para os encerrados com valor bruto, IR e data) e o **Resgate Parcial** registra a retirada.
2. **Valor Líquido no Bolso atualiza na hora:** o texto verde agora recalcula enquanto você digita o valor bruto ou o imposto (antes ficava parado no valor sugerido).

**Dados:** nenhuma mudança no banco. Os campos gravados (`isFinished`, `closeAmount`, `closeDate`, `irAmount`, `withdrawals`, `balanceLogs`) são os mesmos de antes.

**Como testar:** Toba Bank → Investimentos → num rendimento ativo, abrir **Resgatar / Finalizar** → **Resgate Total** → mudar o valor bruto e o IR e ver o texto verde mudar junto → **Confirmar Retirada**: o investimento sai dos ativos e aparece nos encerrados. Repetir com **Resgate Parcial** num outro investimento e conferir que a retirada aparece e a página não recarregou.

**Commit sugerido:** `v1.20 - Corrige Confirmar Retirada e valor liquido ao encerrar investimento`

---

## v1.21 — Proteção dos dados e correções de bugs

**Arquivos novos/alterados:** `TobaBank/js/bank-metrics.js` (NOVO), `TobaBank/js/bank-core.js`, `TobaBank/js/gastos.js`, `TobaBank/js/investimento.js`, `TobaBank/js/raxador.js`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/TobaBank-Investimento.html`, `TobaHealth/js/health-core.js`, `TobaHealth/js/pesagem.js`, `index.html`, `sw.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Formulários conferidos:** todos os formulários e botões do app estão ligados (conferido tela por tela). O botão de retirada da janela do investimento volta a mostrar o nome certo ("Efetuar Saque" no cofrinho).
2. **Texto digitado não quebra mais a tela no Bank:** um gasto chamado `Pizza <b>` aparece exatamente assim, sem deixar o resto em negrito. Vale para gastos, parcelas, gastos fixos, investimentos e Raxador (nome do rolê, participantes, descrições).
3. **Health protegido como o Bank:** se os dados salvos vierem estragados, o app avisa ("Dados protegidos") e não grava nada por cima do original. Para sair disso: importar um backup ou Apagar Tudo. O Health também ganhou um auto-backup: a versão anterior dos dados fica guardada a cada gravação.
4. **IDs antigos não somem mais:** no Bank, editar ou apagar um item com ID numérico (bancos antigos) falhava em silêncio. Agora funciona em todos os 33 lugares. Na Pesagem, editar um registro com ID em texto não faz mais a pesagem sumir.
5. **Card do Toba Bank no portal = tela de Gastos:** os dois usam a mesma conta (arquivo novo `bank-metrics.js`). A "Sobra Prevista" do card podia ser diferente da tela de Gastos no mês em que o controle começou; agora bate.
6. **Outros bugs encontrados na varredura:**
   - Cofrinho: apagar um **saque** pelo histórico não apagava nada. Corrigido.
   - Investimentos: tocar em "Atualizar saldo" com o campo vazio zerava o saldo do investimento. Agora pede o valor.
   - Investimentos: aporte/retirada com a data apagada agora usam a data de hoje (antes gravavam sem data).
   - Raxador: participante com apóstrofo no nome (ex.: D'Ávila) travava a divisão por porcentagem. Nomes repetidos ("Ana, Ana") viram um só. Tirar da lista alguém que já tem gastos agora pede confirmação. Editar um gasto pago por alguém que saiu da lista não troca mais o pagador sozinho.
   - Bank: se a memória do navegador encher, o app avisa que não salvou (antes parecia salvo e sumia ao recarregar).
   - Restaurar backup do Bank não trava mais antes de recarregar, e o backup automático não é trocado por um banco estragado.
   - Health: importar por engano o backup do Bank ou o backup geral apagava todas as pesagens e treinos. Agora o arquivo é recusado.
   - Portal: importar por engano o backup de um módulo no backup geral agora é recusado (antes gravava lixo no navegador).
   - Gasto antigo sem categoria não quebra mais a lista (aparece como "Outros").

**Dados:** campo nenhum mudou. Chave nova `TOBA_HEALTH_DB_AUTO_BACKUP` (cópia automática do Health, como a do Bank); bancos e backups antigos continuam funcionando e entram no backup geral normalmente.

**Como testar:**
- Gastos: lançar um gasto `Pizza <b>` e ver o texto aparecer igual na lista. Conferir que Orçamento/Dia, Cofre, Gastos Mês e Sobra Prevista do card no portal batem com a tela de Gastos.
- Investimentos: abrir um investimento → Atualizar saldo com o campo vazio (deve pedir o valor). Num cofrinho, apagar um saque pelo histórico.
- Raxador: criar um rolê com `Ana, D'Ávila`, lançar um gasto e desmarcar/mudar a % de cada um.
- Health (no console do navegador, em `localhost`): `localStorage.setItem("TOBA_HEALTH_DB", "{quebrado")` e recarregar a Pesagem: aparece "Dados protegidos" e o valor continua `{quebrado` depois de tentar salvar. Depois, importar um backup volta ao normal.
- Exportar → importar o backup do Bank, do Health e o geral.
- Depois de publicar, feche e abra o app uma vez (o `sw.js` mudou para `toba-v3`).

**Commit sugerido:** `v1.21 - Protecao dos dados do Health, escape de texto no Bank, IDs e card do portal`

---

## v1.22 — Cara nova padronizada e base comum para os próximos apps

**Arquivos novos/alterados:** `assets/toba-common.js` (NOVO), `assets/toba-common.css` (NOVO), `assets/portal.js` (NOVO), `assets/portal.css` (NOVO), `_molde-app/` (NOVO: `README.md`, `TobaMolde-Index.html`, `TobaMolde-Modulo.html`, `js/molde-core.js`, `js/modulo.js`, `css/molde-base.css`), `index.html`, `sw.js`, `TobaBank/TobaBank-Index.html`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/TobaBank-Investimento.html`, `TobaBank/TobaBank-Raxador.html`, `TobaBank/css/bank-base.css`, `TobaBank/css/gastos.css`, `TobaBank/css/investimento.css`, `TobaBank/css/raxador.css`, `TobaBank/js/bank-core.js`, `TobaBank/js/gastos.js`, `TobaBank/js/investimento.js`, `TobaBank/js/raxador.js`, `TobaHealth/TobaHealth-Index.html`, `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/css/health-base.css`, `TobaHealth/css/pesagem.css`, `TobaHealth/css/treinos.css`, `TobaHealth/js/health-core.js`, `TobaHealth/js/pesagem.js`, `TobaHealth/js/treinos.js`, `TobaHealth/js/forca.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Tudo com a mesma cara:** portal, Bank e Health agora têm o mesmo cabeçalho. O `‹` à esquerda sempre sobe um nível (tela → hub do app → Toba Solutions), o nome do app e da tela ficam no meio, e o "+" e a ⚙️ ficam sempre à direita. Botões, cards, quadradinhos de números e espaçamentos vêm de um estilo só.
2. **⚙️ igual em todo lugar:** a engrenagem abre "Configurações" com os ajustes da tela (orçamento no Gastos, perfil e balança na Pesagem, card do Bank e ordem dos apps no portal) e, no fim, o item de menu **💾 Dados & Backup**. Ele abre uma folha própria com Baixar backup, Restaurar backup e a Zona de perigo (Apagar tudo), todos no mesmo estilo de menu.
3. **Um jeito só de avisar:** acabaram os `alert`/`confirm`/`prompt` do navegador (eram 22 no Bank e 10 no portal). Todo aviso e confirmação usa a janelinha do Toba. Editar gasto fixo agora abre uma folha de edição de verdade (antes eram 3 `prompt` seguidos).
4. **Botão principal acima do teclado:** em todas as folhas de cadastro (gasto, parcela, retirada, pesagem, treino, rolê...), o botão de salvar fica preso no rodapé. O "Confirmar Retirada" não some mais atrás do teclado.
5. **"Salvo ✓" e telas vazias:** depois de gravar aparece um aviso rápido "Salvo ✓". Listas vazias mostram o que fazer ("Nenhum gasto ainda, toque em + Gasto").
6. **Do S24 ao S24+:** textos, abas e quadradinhos revisados em 360px e 384px para não quebrar em 2 linhas (ex.: "Livre hoje", "Parcelas/dia", abas "Mês · Parcelas · Fixos · Meses", métricas da balança com nome curto, resumo do mês nos Treinos).
7. **Telas repaginadas:**
   - Gastos: "Sobra prevista" em destaque com 4 quadradinhos; histórico de meses virou aba.
   - Investimentos: resumo da carteira em quadradinhos e cards mais limpos.
   - Pesagem: peso atual com a variação contra a pesagem anterior; o comparativo de cada métrica abre como tela com o `‹` no cabeçalho.
   - Treinos: o resumo do mês em quadradinhos; "+ Treino" no cabeçalho; os tipos de treino viraram uma lista mais enxuta.
   - Portal: logo em uma linha só, card do Bank com os mesmos nomes do Gastos ("Livre hoje", "Cofre", "Sobra").
8. **Base para Kitchen, Routine e Tasks:** o código repetido entre Bank e Health (datas, dinheiro, avisos, janelas, backup) virou um arquivo só (`assets/toba-common.js`). Nenhum `onclick=` no HTML: os botões chamam funções registradas, e um nome errado aparece no console em vez de quebrar em silêncio (o que derrubou o Confirmar Retirada). A pasta `_molde-app/` é um app de exemplo pronto: copiar, trocar o nome e seguir o passo a passo do `README.md` dela.

**Dados:** "Nenhuma mudança no banco." Nenhuma chave nem campo mudou; os backups do Bank, do Health e o geral continuam no mesmo formato (os antigos importam normalmente). O app de exemplo do molde usa a chave `TOBA_MOLDE_DB` só se você abrir as páginas dele.

**Como testar:**
- Abrir cada tela no celular (ou no DevTools em 360px e 384px) e conferir que nada quebra em 2 linhas.
- Investimentos: abrir um investimento → Retirada, digitar o valor com o teclado aberto e tocar em "Confirmar Retirada".
- Gastos: lançar um gasto (aparece "Salvo ✓"), editar um gasto fixo tocando nele, apagar algo (confirmação do Toba, não do navegador).
- Pesagem: ⚙️ → Sua balança → desmarcar uma métrica; editar uma pesagem antiga e salvar: o valor escondido continua lá quando você remarcar.
- Treinos: registrar uma caminhada e um treino de força; abrir Hall do Herói → um detalhe → voltar duas vezes pelo `‹`.
- ⚙️ de cada app → Dados & Backup: baixar backup → Apagar tudo → Restaurar. No portal: backup geral baixar/restaurar.
- Abrir `_molde-app/TobaMolde-Modulo.html` para ver o molde funcionando.
- Depois de publicar, feche e abra o app uma vez (o `sw.js` mudou para `toba-v4`).

**Commit sugerido:** `v1.22 - Base comum (toba-common), visual padronizado, avisos do Toba e molde de app novo`

---

## v1.23 — Flexão conta no peso levantado

**Arquivos alterados:** `TobaHealth/js/treinos.js`, `TobaHealth/js/forca.js`, `TobaHealth/js/hall.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Peso levantado sem academia:** flexão, agachamento e abdominal agora contam no "Peso levantado" (Treinos e Hall do Herói). Cada repetição soma uma parte do seu peso: flexão ~64%, agachamento ~70%, abdominal ~30%. O peso usado é o da pesagem mais recente até o dia do treino (sem pesagem: 75 kg). Vale também para os treinos antigos, porque é só conta: nada é gravado. No Treino de força, Flexão, Barra fixa (~95%), Mergulho (~90%), Abdominais (~30%) e o novo "Agachamento (peso do corpo)" (~70%) também somam o peso do corpo à carga. Cada um desses exercícios tem grupo muscular (flexão → peito, agachamento → quadríceps, abdominal → abdômen), pronto para o futuro mapa de calor.

**Dados:** "Nenhuma mudança no banco." É só cálculo na hora de mostrar; o exercício novo "Agachamento (peso do corpo)" entra no catálogo com id novo, sem mexer nos existentes.

**Como testar:**
- Treinos: o "Levantado" do mês agora soma as flexões, agachamentos e abdominais do Saitama, inclusive nos treinos antigos.
- Hall do Herói → Peso levantado: o rodapé explica a conta (64/70/30%).
- Treino de força: registrar Flexão 2×10 com 0 kg e conferir que o levantado não fica zerado.

**Commit sugerido:** `v1.23 - Flexao, agachamento e abdominal contam no peso levantado (com grupo muscular)`

---

## v1.24 — Janelas no meio da tela

**Arquivos alterados:** `assets/toba-common.css`, `_molde-app/README.md`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Janelas no meio da tela:** todas as janelas (Configurações, cadastro de gasto, pesagem, treino, gráficos, backup...) abrem centralizadas, como uma caixa, em vez de grudadas no fundo da tela do celular. O botão de salvar continua preso no rodapé da caixa, então o teclado não esconde ele.
2. **Respiro no ⚙️:** o título "💾 Dados" das Configurações ganhou o mesmo espaço que os outros títulos (não fica mais colado nos cards de cima).

**Dados:** "Nenhuma mudança no banco."

**Como testar:**
- Abrir a ⚙️ na Pesagem: a janela aparece no meio e o "DADOS" tem espaço igual ao "PESAGEM".
- Treinos → + Treino → Caminhada: tocar num campo, o teclado sobe e o "Salvar treino" continua visível.
- Gastos → + Gasto e Investimentos → Retirada: mesmo teste do teclado.

**Commit sugerido:** `v1.24 - Janelas centralizadas e espaco no titulo Dados das configuracoes`

---

## v1.25 — Resumo do treino de força, antebraço e remada baixa

**Arquivos novos/alterados:** `TobaHealth/js/forca.js`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `TobaHealth/TobaHealth-Treinos.html`

1. **Resumo do treino:** ao tocar em **Registrar treino** no treino de força, abre uma tela de resumo feita para tirar print e mandar no GymRats: peso levantado no treino (com a comparação divertida, tipo "≈ 2,9 hipopótamos"), exercícios, séries, repetições, tempo e calorias, quanto você levantou a mais ou a menos que da última vez naquele mesmo treino (A, B, C...) e os grupos musculares.
2. **Recordes pessoais (PR):** o resumo mostra em destaque cada exercício em que você bateu o seu recorde — maior carga, ou mais repetições com a mesma carga — comparando com todo o seu histórico, com o "antes" embaixo. Exercícios feitos pela primeira vez aparecem como 🆕.
3. **Rever o resumo depois:** os treinos de força no histórico ganharam o botão 🏆, que abre o resumo daquele dia.
4. **Observações mais visíveis:** no histórico, a observação do treino agora aparece com 📝, num quadrinho e com letra mais clara (antes era um texto cinza miúdo embaixo da lista de exercícios).
5. **Antebraço:** novo grupo muscular com 5 exercícios: rosca de punho (flexão), rosca de punho inversa (extensão), rosca inversa (pegada pronada), rosca Zottman e rolo de punho.
6. **Remada baixa:** agora tem as duas versões, **Remada baixa normal (polia)** e **Remada baixa unilateral (polia)**. Os treinos antigos com "Remada baixa (polia)" continuam contando como a normal.

**Dados:** Nenhuma mudança no banco. O resumo e os recordes são calculados na hora a partir dos treinos que já existem.

**Como testar:** Treinos → + Treino → Treino de força → abrir um treino salvo, aumentar a carga de um exercício e tocar em Registrar treino: deve abrir o resumo com o recorde em destaque. Tocar em Fechar (ou no ‹) volta para Treinos. Abrir o mês no Histórico mensal → botão 🏆 de um treino de força. Editar um treino e salvar não abre o resumo. Conferir o grupo Antebraço e as duas remadas baixas em Costas.

**Commit sugerido:** `v1.25 - Resumo do treino de forca com recordes, antebraco e remada baixa unilateral`

---

## v1.26 — App sempre pega a versão nova depois de publicar

**Arquivos novos/alterados:** `sw.js`, `CLAUDE.md`

1. **Atualização sem "meio a meio":** logo depois de publicar, o celular podia abrir a página nova junto com arquivos antigos guardados pelo navegador (o GitHub Pages deixa cada arquivo guardado por até 10 minutos). Era isso que fazia o resumo do treino da v1.25 não aparecer. Agora o app sempre confere com o site se cada arquivo mudou antes de usar o guardado; offline continua funcionando igual.

**Dados:** Nenhuma mudança no banco.

**Como testar:** depois de publicar, feche e abra o app no celular uma vez (ou recarregue a página). Registre um treino de força: o resumo deve aparecer.

**Commit sugerido:** `v1.26 - Service worker sempre confere a versao nova dos arquivos`

---

## v1.27 — Iniciar treino: modo ao vivo com régua e timer de descanso

**Arquivos novos/alterados:** `TobaHealth/js/sessao.js` (NOVO), `TobaHealth/css/sessao.css` (NOVO), `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/treinos.js`, `assets/toba-common.js`, `assets/toba-common.css`, `sw.js`, `CLAUDE.md`

1. **▶ Iniciar treino:** botão novo no topo de Treinos. Você escolhe um dos seus treinos salvos (A, B, C...) ou começa um **treino livre**, adicionando exercícios do catálogo na hora.
2. **Treino ao vivo:** cronômetro do treino no topo, um exercício por vez, bolinhas mostrando quantos faltam (toque numa para pular direto), botões Anterior / Pular / Próximo e **➕ Exercício extra** no meio do treino. Cada série já vem com o que você fez da última vez naquele exercício; é só ajustar e tocar em **✓ Série feita**. Dá para pôr ou tirar série, e mexer na carga da série atual já ajusta as próximas que estavam iguais.
3. **Sem teclado para reps e carga:** uma régua de arrastar para o lado (reps de 1 a 50, carga de 0 a 300 kg com traço maior a cada 5 kg). O número do meio fica destacado e o celular vibra de leve a cada valor. No PC funciona arrastando com o mouse, com a rodinha ou com as setas. Cargas com meio quilo da última vez (ex.: 62,5 kg) aparecem arredondadas (63 kg).
4. **Timer de descanso anti-reels:** ao marcar a série começa o descanso (90 s, com atalhos 60/90/120/180 s e −15 s / +15 s), com contagem grande e anel de progresso. Ao zerar, o celular vibra e manda você largar o reels. Se passar muito do tempo aparece, em vermelho, o **tempo perdido no feed**; se você sair do app e voltar, leva uma bronca ("Te peguei no reels, né? 👀"). O timer conta pelo relógio, então continua certo mesmo se a tela apagar ou você trocar de app. O painel do timer pode ser minimizado (▾).
5. **Tela acesa:** durante o treino o app pede para a tela não apagar (onde o navegador permite). Se apagar mesmo assim, nada se perde.
6. **Não perde o treino:** se o app fechar, a tela apagar ou a página recarregar, ao abrir Treinos aparece **"Treino em andamento → Continuar / Descartar"**.
7. **Finalizar treino:** pede (opcional) calorias e observação, e permite **salvar como modelo** (treino livre) ou **atualizar o modelo** com o que você fez hoje. Salva como um treino de força normal (só as séries marcadas ✓, com a duração do cronômetro) e abre o resumo com os recordes. **Cancelar treino** pede confirmação antes de jogar fora.

**Dados:** Nada muda em `TOBA_HEALTH_DB` (treinos e modelos continuam no mesmo formato). O treino em andamento fica numa chave nova e temporária, `TOBA_HEALTH_ACTIVE_SESSION`, apagada ao finalizar ou descartar. Bancos e backups antigos continuam funcionando; o backup geral do portal já leva essa chave junto, se houver treino aberto.

**Como testar:**
- No PC (VS Code): `python -m http.server 8080`, abrir `http://localhost:8080/TobaHealth/TobaHealth-Treinos.html` (de preferência com o DevTools no modo celular, 360 e 384 px).
- Iniciar treino → Treino A: conferir que as séries vêm com a última vez. Arrastar as réguas com o mouse, usar a rodinha e as setas ‹ ›.
- Marcar ✓ uma série: o timer aparece. Testar 60/120 s, −15 s / +15 s, ▾ minimizar e Pular descanso.
- Recarregar a página (F5) no meio: aparece "em andamento" → Continuar volta igual, com o timer certo.
- Pular um exercício, adicionar um exercício extra, pôr e tirar série, Finalizar → conferir o resumo e o treino no Histórico. Treino livre + "Salvar como modelo" vira um treino salvo novo.
- Cancelar treino → confirma → some o aviso de em andamento.
- **No celular** (depois de publicar): arrastar as réguas com o dedo (a página não pode rolar junto; deve vibrar no Android), marcar uma série, sair para o Instagram por uns 2 minutos e voltar (bronca + tempo perdido), deixar a tela apagar no meio e conferir o cronômetro, fechar o app e reabrir (Continuar).

**Commit sugerido:** `v1.27 - Iniciar treino: modo ao vivo com regua de arrastar e timer de descanso`

---

## v1.28 — Notificações: fim do descanso e lembretes na agenda

**Arquivos novos/alterados:** `assets/toba-common.js`, `assets/toba-common.css`, `TobaHealth/js/sessao.js`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/js/gastos.js`, `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/js/pesagem.js`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/treinos.js`, `sw.js`, `CLAUDE.md`

1. **"⏱ Descanso acabou!" fora do app:** no treino ao vivo, se o descanso acabar enquanto você está em outro app (reels...), chega uma notificação na barra do celular. Tocar nela volta para o treino. Na 1ª vez que abrir o treino ao vivo, o app pede permissão para notificar. Se a tela ficar apagada por muito tempo, o celular pode congelar o app e o aviso atrasar; a vibração e a bronca na volta continuam iguais.
2. **Lembrete de gastos na agenda:** em Gastos → ⚙️ → **🔔 Lembretes → Lembrete de gastos**. Já vem com **08:00, 14:00 e 22:00, todo dia**, com o aviso "Gastou algo hoje? Põe no Toba!". Dá para mudar os horários e os dias antes de criar.
3. **Lembrete de pesagem** (Pesagem → ⚙️) e **lembrete de treino** (Treinos → ⚙️, que agora tem a seção 🔔 Lembretes): você escolhe o horário e os dias da semana.
4. **Como os lembretes funcionam:** o botão **📅 Criar na agenda** baixa um arquivo de agenda (.ics). Abra o arquivo e toque em Adicionar: quem avisa é o **calendário do celular**, no horário certo, mesmo com o app fechado e sem internet. Criar de novo o mesmo lembrete substitui o anterior (na maioria das agendas); para tirar, apague o evento na agenda.

**Dados:** Nenhuma mudança no banco. Os lembretes ficam na agenda do celular, não no Toba.

**Como testar:**
- No PC: `python -m http.server 8080` → Gastos → ⚙️ → Lembrete de gastos → Criar na agenda: deve baixar `toba-lembrete-gastos.ics`. Abrir no Outlook/Calendário do Windows mostra os 3 eventos diários. Testar também Pesagem e Treinos, desmarcando todos os dias (tem que pedir para escolher um).
- Larguras 360 e 384 px: os 7 dias cabem numa linha.
- **No celular** (depois de publicar): criar o lembrete de gastos e abrir o arquivo baixado (no S24 abre no Samsung Calendar; no iPhone, toque no arquivo e em "Adicionar tudo"). Conferir na agenda que repete todo dia.
- Treino ao vivo: iniciar, aceitar a permissão, marcar uma série com descanso de 60 s, ir para outro app e esperar a notificação. Tocar nela e conferir que volta para o treino.

**Commit sugerido:** `v1.28 - Notificacao do fim do descanso e lembretes na agenda (gastos 08h/14h/22h, pesagem e treino)`

---

## v1.29 — Treinos com destaque e página de cada treino

**Arquivos alterados:** `assets/toba-common.css`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Quadradinhos com destaque:** os quadradinhos que ficam soltos na tela (não dentro de um card) agora são mais escuros que o fundo, igual aos do Toba Bank. Nos Treinos, cada número ganhou cor: calorias em dourado, distância em azul, Saitama em coral e levantado em verde.
2. **Cards do histórico com contraste:** os treinos do mês (Histórico mensal → um mês) também ficaram mais escuros que o fundo, com a borda acendendo ao tocar e um "Ver o treino ›" no canto.
3. **Página "Como foi o treino":** tocar em qualquer treino do histórico abre a página dele: tipo, data e dia da semana, grupos musculares, peso levantado em destaque (com a comparação divertida), tempo, energia, distância (com min/km), flexões/abdominais/agachamentos e, no treino de força, cada exercício série por série (reps e carga), quanto cada exercício levantou e 🏅 nos recordes. Embaixo: **🏆 Ver resumo com recordes** (força), **Editar** e **Excluir**. O `‹` volta para o mês. Os botões 🏆, lápis e lixeira do card continuam funcionando direto.

**Dados:** "Nenhuma mudança no banco."

**Como testar:**
- Treinos: os quadradinhos do mês têm fundo mais escuro e números coloridos (360 e 384 px).
- Histórico mensal → Outubro → tocar no "Treino A": abre a página com as séries. Tocar em Ver resumo e voltar pelo `‹` duas vezes (página → mês).
- Na página, Editar e salvar: a página atualiza. Excluir: confirma e volta para o mês.
- Tocar na lixeira do card (sem abrir a página): só pergunta se quer excluir.
- Conferir que Gastos, Investimentos e o portal continuam com os quadradinhos como antes.

**Commit sugerido:** `v1.29 - Quadradinhos com destaque nos Treinos e pagina de detalhe de cada treino`

---

## v1.30 — Mapa de calor dos músculos (1ª versão)

**Arquivos alterados:** `TobaHealth/js/hall.js`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `TobaHealth/TobaHealth-Treinos.html`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Boneco no card do mês:** cada mês do Histórico mensal mostra um bonequinho (frente e costas) com os músculos que você treinou pintados de verde: quanto mais forte o verde, mais repetições naquele grupo. Do lado aparecem os 3 mais treinados e uma zoeira com quem ficou de fora ("Costas pedindo socorro 🆘", "Panturrilha de férias 🏖️"...).
2. **Mapa de calor na página do mês:** abaixo do Hall do mês, o boneco grande e um ranking com barra por grupo. Tocar num músculo mostra "Peito: 68 reps · 3.877 kg · último há 2 dias".
3. **Músculos do treino:** a página "Como foi o treino" também mostra o boneco só daquele treino.
4. **Como mede:** repetições por grupo muscular (kg puro faria a perna sempre ganhar), comparando com o grupo mais treinado do período. Conta os treinos de força e as flexões, agachamentos e abdominais do Saitama. Caminhada, bike e elíptico ainda não pintam o boneco.

**Dados:** "Nenhuma mudança no banco." É só cálculo em cima dos treinos que já existem.

**Como testar:**
- Treinos → Histórico mensal: o card do mês mostra o boneco e os mais treinados (360 e 384 px).
- Abrir o mês: seção "🔥 Mapa de calor"; tocar no peito e nas costas (aparece o aviso embaixo).
- Abrir um treino de força: "🔥 Músculos do treino" com só os grupos dele.

**Commit sugerido:** `v1.30 - Mapa de calor dos musculos no historico, no mes e no treino`

---

## v1.31 — Todo treino pinta o mapa de calor, do verde ao vermelho

**Arquivos alterados:** `TobaHealth/js/hall.js`, `TobaHealth/css/treinos.css`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Caminhada, bike e elíptico contam:** cada km vira "repetições equivalentes" nos músculos que a atividade trabalha. Sem distância, o app estima pelo tempo.
   - Caminhada / corrida, por km: panturrilha 12, quadríceps 6, glúteos 4, posterior 3.
   - Bike, por km: quadríceps 5, panturrilha 2, glúteos 2.
   - Elíptico, por km: quadríceps 6, glúteos 4, panturrilha 4, posterior 2.
2. **Todo exercício conta:** os km do Treino Saitama e do treino personalizado (futebol, trilha...) entram como caminhada/corrida. Personalizado sem distância não diz o músculo, então espalha um pouco no corpo todo.
3. **Ranking sem corte:** "Posterior de coxa" aparece como "Posterior" no ranking, para caber numa linha.
4. **Do verde ao vermelho:** o mapa agora muda de cor conforme o quanto você treinou cada músculo no período: verde clarinho (pouco) → verde → amarelo → laranja → vermelho (pegando fogo 🔥, o mais treinado). A página do mês tem a legenda "pouco → pegando fogo" embaixo do boneco, e as barras do ranking seguem as mesmas cores.

**Dados:** "Nenhuma mudança no banco." É só cálculo; vale também para os treinos antigos.

**Como testar:** Treinos → Histórico mensal: num mês com caminhada, a panturrilha e o quadríceps aparecem pintados. Abrir uma caminhada ("Ver o treino"): "🔥 Músculos do treino" mostra as pernas. Tocar na panturrilha mostra as reps. O músculo mais treinado do mês fica vermelho.

**Commit sugerido:** `v1.31 - Todo treino conta no mapa de calor (caminhada, bike, eliptico, km do Saitama) e cores do verde ao vermelho`

---

## v1.32 — Correções visuais: fim das janelas e mapa de calor

**Arquivos alterados:** `assets/toba-common.css`, `TobaHealth/js/hall.js`, `PATCH-NOTES.md`.

1. **Último item da janela não fica mais colado na borda:** em "Registrar treino" o "Treino personalizado" e no "Treino de força" o "Montar treino do zero" encostavam no fim da janela. Era a folha achando que tinha um rodapé fixo (o botão "Salvar treino", que fica escondido até escolher o tipo) e tirando o respiro de baixo. Agora o respiro só some quando o rodapé está aparecendo de verdade. Conferi todas as janelas do portal, Bank e Health em 360 px.
2. **"Frente" e "Costas" abaixo dos pés:** no mapa de calor, os rótulos ficavam atrás dos pés do boneco. Agora ficam embaixo, em todo lugar onde o mapa aparece (card do mês, página do mês e página do treino).

**Dados:** "Nenhuma mudança no banco."

**Como testar:**
- Treinos → + Treino: rolar até o fim, o "Treino personalizado" tem espaço embaixo. Tocar em Treino de força: o "Montar treino do zero" também.
- Abrir um cadastro com botão de salvar (gasto, pesagem, caminhada): o botão continua preso embaixo.
- Mapa de calor no card do mês e na página do mês: "FRENTE" e "COSTAS" aparecem inteiros, abaixo dos pés.

**Commit sugerido:** `v1.32 - Respiro no fim das janelas e rotulos do mapa de calor abaixo dos pes`


## v1.33 — Mapa de calor da vida no Hall do Herói

**Arquivos alterados:** `TobaHealth/js/hall.js`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `PATCH-NOTES.md`.

1. **Quadradinho "🔥 Mapa de calor da vida" no Hall do Herói:** logo abaixo do Treino Saitama, um mapa do boneco somando todos os treinos da vida (força, peso do corpo, caminhada, corrida, bike, elíptico e km do Saitama). Do lado vem o veredito do shape.
2. **Triângulo ou retângulo:** compara as repetições de tronco (peito, costas, ombros, bíceps, tríceps, antebraço e abdômen) com as de perna. Se um lado tem mais de 1,3× o outro: 🔻 Triângulo invertido (tronco manda) ou 🔺 Triângulo (perna manda). Senão: ▭ Retângulo. Mostra também o % de cada lado.
3. **Página do mapa da vida:** tocar no quadradinho abre o resumo do shape e o mapa músculo por músculo, com o ranking e o toque em cada músculo mostrando reps, kg e o último treino.

**Dados:** "Nenhuma mudança no banco." Só cálculo em cima dos treinos já salvos.

**Como testar:**
- Treinos → 🏆 Hall do Herói: o quadradinho do mapa aparece por último, com o veredito e o % de tronco e perna.
- Tocar nele: abre "🔥 Mapa de calor da vida" com o resumo e o mapa. Tocar num músculo mostra o resumo dele.
- Hall de um mês específico: o quadradinho não aparece (é só da vida toda).

**Commit sugerido:** `v1.33 - Mapa de calor da vida no Hall do Heroi (triangulo ou retangulo)`

---

## v1.34 — App Android (APK) com gastos automáticos pelas notificações

**Arquivos novos/alterados:** `TobaAndroid/` (NOVO: projeto do app Android e `TobaAndroid/README.md` com o passo a passo), `assets/toba-common.js`, `TobaBank/js/gastos.js`, `TobaBank/js/bank-core.js`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/css/gastos.css`, `TobaHealth/js/sessao.js`, `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/TobaHealth-Treinos.html`, `CLAUDE.md`

1. **Toba como app Android:** a pasta `TobaAndroid` gera um APK que abre o site do Toba dentro dele. Patch no site continua chegando sozinho no app; só precisa gerar APK de novo quando mudar a parte do Android (raro). Passo a passo (gerar, instalar, levar os dados) no `TobaAndroid/README.md`.
2. **Gastos automáticos:** com o app instalado e o acesso às notificações ligado (Gastos → ⚙️ → 🤖 Gastos automáticos), toda notificação de compra do Google Wallet, Samsung Wallet ou dos principais bancos vira um aviso "💸 R$ 25,90 · PADARIA". Ao abrir o Gastos, a compra já entra como gasto à vista, com a data da compra e a categoria da última vez que você usou aquela loja (ou um palpite: Uber → Uber/App, iFood/padaria → Alimentação, posto → Combustível, mercado, farmácia, streaming...; senão "Outros"). Uma janela mostra o que entrou, e dá para editar ou apagar no histórico como qualquer gasto.
3. **Não entra repetido:** a mesma compra avisada pela carteira e pelo banco conta uma vez só, e um gasto já lançado nunca entra de novo. Recebimentos, Pix recebido, estornos, cashback e avisos de fatura são ignorados.
4. **🧾 O que o Toba leu:** mostra as últimas notificações com R$ e o que aconteceu com cada uma. Se o seu banco aparecer "fora da lista", toque em **Ler este app**.
5. **Lembretes de verdade no app:** em Gastos, Pesagem e Treinos (⚙️ → 🔔 Lembretes), o botão vira **🔔 Ligar lembrete**: o próprio Toba avisa nos horários (ex.: 08:00, 14:00, 22:00 "Gastou algo hoje? Põe no Toba!"), mesmo com o app fechado e depois de reiniciar o celular. Tem **Desligar**. No navegador continua indo pela agenda (.ics).
6. **Descanso no horário certo:** no app, o fim do descanso do treino ao vivo é avisado pelo Android na hora exata, mesmo com a tela apagada ou no Instagram, e a tela fica acesa durante o treino.
7. **Backup no app:** "Baixar backup" grava em `Downloads/Toba` (no app não existe o download do navegador).

**Dados:** Os gastos lançados pelo app ganham um campo opcional novo, `notifId` (texto), em `transactions`. Ele só serve para não lançar a mesma notificação duas vezes; gastos antigos e manuais não têm o campo, e bancos/backups antigos continuam funcionando igual. A fila de compras lidas, os lembretes e o descanso agendado ficam guardados na parte Android do app, fora do `localStorage`. **Atenção:** o app tem armazenamento separado do Chrome; na 1ª vez, leve os dados pelo backup geral do portal (passo 3 do README).

**Como testar:**
- No PC (site): abrir Gastos, Pesagem e Treinos: nada muda no navegador (a seção 🤖 não aparece, os lembretes continuam criando a agenda), sem erros no console.
- Gerar o APK pelo Android Studio (README, passo 1) e instalar no S24.
- No app: levar os dados pelo backup geral, ligar o acesso às notificações (e a "configuração restrita", se pedir) e pôr a bateria do Toba em "Sem restrições".
- Fazer uma compra com o celular → conferir o aviso "💸" → abrir o Gastos → o gasto entra. Abrir de novo → não duplica. Ver em 🧾 O que o Toba leu.
- Ligar o lembrete de gastos com um horário daqui a 2 minutos, fechar o app e esperar o aviso. Desligar depois.
- Treino ao vivo: marcar uma série, apagar a tela e esperar o aviso do fim do descanso.
- Gastos → ⚙️ → Dados & Backup → Baixar backup → conferir o arquivo em Downloads/Toba.

**Commit sugerido:** `v1.34 - App Android (APK) com gastos automaticos pelas notificacoes e lembretes nativos`

---

## v1.35 — Livre hoje cobra o estouro de ontem, ? no mapa de calor e categorias novas no Gastos

**Arquivos novos/alterados:** `TobaBank/js/bank-metrics.js`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/hall.js`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `TobaBank/js/categorias.js` (NOVO), `TobaBank/js/bank-core.js`, `TobaBank/js/gastos.js`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/css/gastos.css`, `sw.js`, `CLAUDE.md`

1. **Estourou, paga amanhã:** o "💵 Livre hoje" agora carrega a dívida. Orçamento de 150 e gastou 300 hoje? Amanhã você começa em −150, e somando os 150 do dia o Livre hoje mostra R$ 0,00. Segura um dia sem gastar e no outro volta pros 150. Estourou mais? A dívida vai passando de dia em dia até ser paga. O Toba não é só controle, é economia 💪
2. **Sobra não vira crédito:** gastou menos que o orçamento? O dia seguinte começa normal; a sobra vai pro 🐷 Cofre do mês, como sempre.
3. **Só dentro do mês:** a dívida conta a partir do início do controle e zera na virada do mês, junto com o cofre.
4. **Portal junto:** o card do Toba Bank no portal usa a mesma conta, então o "Livre hoje" de lá bate com o do Gastos.
5. Isso nunca tinha funcionado assim (desde a v1.04 o Livre hoje era só "orçamento do dia − gasto de hoje"); não foi um patch que quebrou.
6. **Botão ? no mapa de calor:** do lado do título do mapa (página do mês, página do treino e "Mapa de calor da vida" do Hall do Herói) tem um ? redondinho. Tocar abre o "🔥 Manual do boneco", no jeito Toba: o que as cores querem dizer (vermelho é o campeão do período, não lesão), o que entra na conta (força, peso do corpo/Saitama, caminhada, bike e elíptico) e por que conta reps e não kg.
7. **Modelos de shape explicados:** quais músculos são tronco e quais são perna, a regra do 1,3× (uns 57% do total) e o que é 🔻 Triângulo invertido, 🔺 Triângulo e ▭ Retângulo.
8. **Como equilibrar:** caçar os músculos cinzas, o que treinar se virou 🔻 ou 🔺, e o lembrete de que a meta é o boneco colorido por igual, não tudo vermelho. A dica embaixo do mapa ficou mais curta e aponta pro ?.
9. **Categorias novas no Gastos:** 21 categorias que fazem sentido, em 6 grupos: 🏡 Casa (Moradia, Contas, Casa), 🍔 Comida & rolê (Mercado / Feira, Comida fora, Rolês & bares), 🎮 Lazer (Viagens, Assinaturas, Games), 🚗 Transporte (Combustível, Uber / Estacionamento, Carro), 🧍 Você (Saúde, Pets, Cuidados, Roupas, Estudos, Presentes) e 📦 Resto (💸 Taxas & juros, que é nova, Investimentos e Outros).
10. **Adeus select cinza:** tocar em Categoria (novo gasto, editar gasto, editar compra parcelada, gasto fixo) abre a gaveta "🏷️ Onde foi parar o dinheiro?" com botões grandes de emoji, 3 por linha, e o escolhido aceso. O gráfico e as listas mostram emoji + nome curto, sem quebrar linha no S24.
11. **O passado vem junto:** na 1ª abertura, todo gasto, parcelado e fixo antigo troca sozinho para a categoria nova (Alimentação → Comida fora, Lazer → Rolês & bares, Transporte - Manutenção/IPVA → Carro...). Categoria que não estava na lista vira 📦 Outros, e o nome antigo fica guardado.
12. **Categoria da compra parcelada:** o "✏️ Editar compra parcelada" ganhou o campo Categoria (antes não dava pra trocar depois de lançar). Muda a categoria de todas as parcelas, inclusive as que já passaram.
13. **Gastos automáticos do app** já chutam nas categorias novas, e agora estacionamento, Zona Azul, Sem Parar/pedágio caem em Uber / Estacionamento e tarifa, anuidade, juros e IOF em Taxas & juros.

**Dados:** Livre hoje e mapa de calor: nenhuma mudança no banco, é só conta. Categorias: o campo `category` de `transactions`, `installments`, `config.fixedExpenses` e das cópias de fixos dos meses passa a guardar um código curto (`"mercado"`, `"uber"`...) em vez do texto antigo. A troca acontece no load (rodar de novo não muda nada), o texto antigo fica num campo opcional novo, `oldCategory`, e antes da 1ª troca o banco inteiro é copiado uma vez para a chave nova `TOBA_BANK_DB_PRE_CATEGORIES_BACKUP` (nunca sobrescrita). Backups antigos continuam importando: passam pela mesma troca. Essa conversão fica no código de vez (é pequena, e sem ela backup antigo importado voltaria com categoria desconhecida).

**Como testar:**
- Abrir o Gastos: se ontem você gastou mais que o orçamento líquido do dia, o Livre hoje aparece menor (ou vermelho). Ex.: 18/10 com R$ 341,04 gastos e R$ 123,64/dia → em 19/10 o Livre hoje começa em −R$ 93,76.
- Num dia em que ontem ficou abaixo do orçamento, o Livre hoje continua o valor cheio.
- Abrir o portal e conferir que o "Livre hoje" do card bate com o do Gastos.
- Console sem erros nas duas telas.
- Treinos → tocar num mês do histórico: no "🔥 Mapa de calor" aparece o ? à direita do título. Tocar abre o Manual do boneco; rolar até o fim e fechar no ✕. O ? também aparece em "🔥 Músculos do treino" (página do treino) e em "🔥 Músculo por músculo" (Hall do Herói → mapa da vida).

- Gastos: abrir com os dados de sempre. O gráfico "📊 Gastos por categoria" e os lançamentos já aparecem com as categorias novas (emoji + nome), inclusive nos meses fechados e nos fixos.
- Tocar em + Gasto → Categoria: abre a gaveta, escolher uma, salvar. Editar um gasto antigo: a gaveta abre com a categoria dele acesa.
- Fixos → Novo gasto fixo e editar um fixo: mesma gaveta.
- Parcelas → tocar numa parcela → Categoria mostra a atual; trocar, salvar e conferir no gráfico.
- Console: `localStorage.getItem("TOBA_BANK_DB_PRE_CATEGORIES_BACKUP")` tem a cópia de antes. Recarregar a página duas vezes não muda nada.
- ⚙️ → importar um backup antigo do Bank: volta com as categorias novas.

**Commit sugerido:** `v1.35 - Livre hoje carrega o estouro do dia anterior, botao ? no mapa de calor e categorias novas no Gastos`

---

## v1.36 — Treino do Saitama ao vivo e tela sempre acesa

**Arquivos novos/alterados:** `TobaHealth/js/sessao-saitama.js` (NOVO), `TobaHealth/js/sessao.js`, `TobaHealth/css/sessao.css`, `TobaHealth/TobaHealth-Treinos.html`, `sw.js`, `CLAUDE.md`

1. **Acabou a injustiça com quem não puxa ferro:** no "▶ Iniciar treino" agora tem o card **👊 Treino do Saitama**, logo no topo, antes dos Treinos A/B/C.
2. **Contador de bolso:** a tela mostra três quadradões (💪 Flexão, 🔥 Abdominal, 🦵 Agachamento) com o total do dia e uma barrinha até os 100 do careca. Não tem ordem: fez 20 flexões, toca no quadrado da flexão e soma. Chegou nos 100, o quadrado fica dourado e o careca aprova 💯.
3. **Quanto soma cada toque:** fileira **+1 · +5 · +10 · +20**. O app lembra o último que você usou.
4. **↩ Desfazer** tira o último toque (dedo gordo acontece), e o "Hoje no treino" mostra as últimas levas com o horário.
5. **Descanso automático:** ligado, cada toque já começa o mesmo timer de descanso do treino de força (anel, 60/90/120/180 s, ±15 s), com frases novas do Saitama. Desligado, vira só contador. Tem também o botão **⏱ Descansar** pra puxar um descanso na mão. O app lembra a escolha.
6. **Finalizar:** pergunta os km (se correu ou caminhou), calorias e observações e salva como um Treino do Mestre Saitama normal, com o tempo do cronômetro. Abre direto a página "Como foi o treino". Hall do Herói, mapa de calor e peso levantado contam igual a antes.
7. **Fechou o app no meio?** O treino fica guardado e aparece "⏸ Treino do Saitama em andamento" com Continuar/Descartar, igual o de força.
8. **🔆 Manter a tela acesa no treino:** a tela já ficava acesa no treino ao vivo de força. Agora tem um interruptor no fim da tela do treino (força e Saitama), ligado por padrão. Desligou, a tela pode apagar sozinha; a escolha vale pros próximos treinos.

**Dados:** Nenhuma mudança no banco: o treino salvo é um treino `saitama` no mesmo formato do formulário. O treino em andamento (chave temporária `TOBA_HEALTH_ACTIVE_SESSION`) ganhou os campos opcionais `kind` e `saitama`; treino de força em andamento de antes continua abrindo normal. Chave nova só de preferência de tela: `toba_health_live_prefs` (tela acesa, passo, descanso automático e tempo do descanso do Saitama); sem ela, vale o padrão.

**Como testar:**
- Treinos → ▶ Iniciar treino → 👊 Treino do Saitama. Tocar 3× em Flexão: mostra 30 e o descanso começa.
- Trocar pra +20, tocar em Agachamento, depois ↩ Desfazer: volta o último toque.
- Desmarcar "Descanso automático" e tocar num quadrado: soma sem abrir o timer.
- Recarregar a página: aparece "⏸ Treino do Saitama em andamento"; ▶ Continuar volta com os números.
- 🏁 Finalizar → pôr 2,5 km → Salvar: abre "Como foi o treino" com as reps e os km; no mês, o quadradinho 👊 Saitama soma.
- Começar um treino de força livre: a folha de finalizar continua com nome e "Salvar como modelo", sem o campo de km.
- No celular: com "🔆 Manter a tela acesa" ligado a tela não apaga durante o treino; desligado, apaga no tempo normal.

**Commit sugerido:** `v1.36 - Treino do Saitama ao vivo com contador e interruptor de tela acesa`

---

## v1.37 — Card do Health com números, Configurador de cards e conserto do modo offline

**Arquivos novos/alterados:** `index.html`, `assets/portal.js`, `assets/portal.css`, `TobaHealth/js/health-metrics.js` (NOVO), `sw.js`, `CLAUDE.md`

1. **🧩 Configurador de cards:** na ⚙️ do portal, os ajustes de card agora ficam num menu só, **Configurador de cards**, com um item por app (Toba Bank e Toba Health). Quando chegarem mais apps com números no card, eles entram ali sem encher a ⚙️.
2. **🥗 Card do Toba Health com dado de verdade:** igual ao card do Bank, ele pode ser **Simples** ou **Com números**. Em ⚙️ → Configurador de cards → **Toba Health** você marca o que aparece: peso atual (com a setinha vs a pesagem anterior), peso no mês (quanto subiu/desceu desde a última pesagem do mês passado), treinos no mês, km no mês, treinos na semana, calorias, tempo treinado, reps do Saitama e gordura. Padrão: peso, peso no mês, treinos e km. Tem botão 🙈 pra esconder o peso e atalhos pra Treinos e Pesagem. Quem ainda não tem pesagem nem treino vê o card normal, sem um monte de "--".
3. **🐛 Tela quebrada offline:** sem internet, se um JS ou CSS não estivesse guardado no celular, o app entregava a página do portal no lugar dele e a tela quebrava sem aviso. Agora só página cai no portal; arquivo faltando dá erro normal.

**Dados:** Nenhuma mudança nos bancos. O portal só **lê** o `TOBA_HEALTH_DB` (do mesmo jeito que já lia o do Bank). Uma chave nova de preferência de tela: `toba_health_card_config` (o que o card do Health mostra); sem ela, vale o padrão. O backup geral já leva ela.

**Como testar:**
- ⚙️ → Configurador de cards: aparecem Toba Bank e Toba Health; o do Bank abre igual antes.
- Card do Health: peso e setinha batem com a tela da Pesagem; treinos e km do mês batem com os quadradinhos do Treinos.
- Configurador → Toba Health: ligar "Reps do Saitama" e "Gordura", recarregar: continuam ligados. Tocar 🙈 Esconder no card: peso vira "** kg".
- Registrar um treino e voltar pelo ‹: o card já mostra o treino novo.
- Aba anônima (sem dados): portal abre sem erro no console, card do Health com a frase de sempre.
- Offline: com o app aberto uma vez, DevTools → Application → Service Workers deve mostrar `toba-v10`; em Network marcar Offline e recarregar: tudo abre igual.

**Commit sugerido:** `v1.37 - Card do Health com numeros, configurador de cards e fallback offline so pra paginas`

---

## v1.38 — Correção: APK não compilava e passo a passo de instalação

**Arquivos novos/alterados:** `TobaAndroid/app/src/main/res/values/colors.xml`, `TobaAndroid/INSTALAR.md` (NOVO), `TobaAndroid/README.md`, `CLAUDE.md`

1. **APK volta a compilar:** um comentário no arquivo de cores do app Android tinha dois hífens seguidos, o que não é permitido nesse tipo de arquivo. O Android Studio parava com "A string '--' não é permitida nos comentários". Só o comentário mudou; as cores são as mesmas.
2. **Guia:** o `CLAUDE.md` passa a citar a versão certa (v1.34) do campo novo dos gastos automáticos.
3. **Passo a passo para outras pessoas instalarem o app:** `TobaAndroid/INSTALAR.md` explica, do zero, como instalar o APK pelo cabo USB (no Brasil o Play Protect bloqueia abrir o APK direto no celular), levar os dados do Chrome, ligar os gastos automáticos, atualizar depois, e o que fazer em cada erro. O `README.md` do app foi corrigido com esse caminho.

**Dados:** Nenhuma mudança no banco.

**Como testar:** no Android Studio, **Build → Rebuild Project** e depois **Build → Generate Signed App Bundle / APK** sem erros. Ler o `TobaAndroid/INSTALAR.md` no VS Code (pré-visualização do Markdown) e conferir os passos.

**Commit sugerido:** `v1.38 - Corrige build do APK e passo a passo de instalacao pelo cabo USB`

---

## v1.39 — Notificação do treino ao vivo, régua até 999 kg e carga por halter

**Arquivos novos/alterados:** `TobaHealth/js/sessao.js`, `TobaHealth/js/treinos.js`, `TobaHealth/js/forca.js`, `TobaHealth/js/health-core.js`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/css/treinos.css`, `assets/toba-common.js`, `assets/toba-common.css`, `TobaAndroid/app/build.gradle`, `TobaAndroid/app/src/main/java/br/com/toba/app/` (`Notifier.java`, `TobaBridge.java`, `TobaStore.java`, `Alarms.java`, `AlarmReceiver.java`), `CLAUDE.md`

1. **🏋️ Notificação fixa do treino (app Android):** enquanto um treino ao vivo estiver aberto, a barra mostra "Treino X em andamento" com o tempo correndo, mesmo com o app fechado (o Android conta o tempo a partir da hora de início). Se você arrastar ela para fora, ela volta. Some quando o treino é finalizado ou descartado, e volta sozinha se o celular reiniciar no meio do treino. No navegador não existe essa notificação.
2. **👆 Tocar na notificação abre o treino:** vai direto para a tela do treino ao vivo, com séries feitas e cronômetro do jeito que estavam. O aviso de "descanso acabou" também abre direto o treino agora.
3. **📏 Régua de carga até 999 kg:** a régua de kg do treino ao vivo vai de 0 a 999 (antes parava em 300) e continua de 1 em 1, parando certinho no valor. Ela só desenha os números perto do centro, então fica leve. A régua de repetições continua de 1 a 50.
4. **⚖️ Tipo de carga do exercício:** embaixo do nome do exercício (no treino ao vivo e na página de um treino) aparece o chip **⚖️ Total**. Tocando nele você escolhe:
   - **Carga anotada:** "Total" (barra, máquina, peso do corpo) ou "Por halter / mão" (o peso conta 2×).
   - **Unilateral:** um lado de cada vez, reps por lado (as reps contam 2×). Com halter e unilateral juntos conta 2× (um halter por vez), não 4×.
   Vale para todos os treinos daquele exercício, inclusive os antigos: o Hall do Herói, o resumo, a página do treino, os gráficos e o mapa de calor recalculam na hora.

**Dados:** campo novo opcional `exerciseSettings` dentro do `TOBA_HEALTH_DB` (`{ "supino-reto-halter": { load: "perHand", unilateral: false } }`). Banco ou backup antigo sem ele = todo exercício "Total / bilateral", ou seja, os números antigos não mudam até você editar. O app Android guarda o treino em andamento só nas preferências dele (`workout`), nunca no `localStorage`.

**APK novo:** versão 1.1 (versionCode 2). Precisa gerar e instalar de novo para ter a notificação (itens 1 e 2). Sem o APK novo o site funciona normal, só sem a notificação.

**Como testar:**
- Navegador (`python -m http.server 8080`): Treinos → Iniciar treino → a régua de kg vai até 999, não passa de 0, e as teclas Home/End vão às pontas.
- Tocar no chip ⚖️ de um exercício de halter → "Por halter" → Salvar: o chip muda e os kg levantados da página do treino e do Hall dobram para aquele exercício. Voltar para "Total" desfaz.
- Abrir `TobaHealth-Treinos.html?live=1` com um treino em andamento: abre direto no treino.
- No celular com o APK novo: iniciar treino → notificação com cronômetro; fechar o app e esperar: o tempo continua certo; tocar → abre o treino; arrastar para fora → volta; finalizar ou descartar → some.

**Commit sugerido:** `v1.39 - Notificacao fixa do treino ao vivo, regua de kg ate 999 e tipo de carga por halter/unilateral`

---

## v1.40 — Perfil do jogador: XP, nível, streak e conquistas

**Arquivos novos/alterados:** `assets/toba-player.js` (NOVO), `assets/toba-player.css` (NOVO), `Toba-Perfil.html` (NOVO), `assets/perfil.js` (NOVO), `assets/perfil.css` (NOVO), `index.html`, `assets/portal.js`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/health-metrics.js`, `TobaHealth/js/forca.js`, `TobaHealth/js/hall.js`, `TobaHealth/js/treinos.js`, `TobaHealth/js/sessao.js`, `TobaHealth/js/sessao-saitama.js`, `sw.js`, `CLAUDE.md`

1. **🎮 Perfil do jogador no portal:** card novo no topo com avatar, nível, título, barra de XP e o 🔥 do streak. Tocar abre a página do perfil.
2. **✨ XP por treino, já contando o passado:** todo treino dá XP (base + minutos + séries + repetições do Saitama + km). Recordes pessoais, conquistas e marcos de streak dão bônus. Na primeira abertura o Toba conta todos os seus treinos antigos e mostra "Você já é nível X". O XP é recalculado dos treinos, então nunca duplica, e apagar um treino tira o XP dele.
3. **📈 Níveis e títulos:** cada nível pede um pouco mais de XP que o anterior. Os títulos vão de 🐣 Frango de Academia até 👊 Saitama, passando pelas classes C, B, A e S de herói. A tabela completa está no perfil.
4. **🔥 Streak "dias + meta semanal":** conta os dias seguidos e não apaga enquanto toda semana (seg a dom) tiver pelo menos 3 dias de treino. A meta dá para mudar na ⚙️ do perfil. Bônus em 7, 30, 100 e 365 dias, e o recorde de streak fica guardado. Aparece no portal, no perfil e numa faixa no topo do Treinos.
5. **🏅 55 conquistas:** treinos, peso levantado (do gato ao Titanic), distância (do Rio à volta ao mundo), calorias, Saitama, mapa de calor, recordes, streak e pesagens. As bloqueadas aparecem em cinza com a barra de progresso; as lendárias ficam como "???". Tocar mostra o detalhe.
6. **🎉 Comemorações:** ao salvar ou finalizar um treino sobe um "+XP" com a barra enchendo, depois a medalha das conquistas novas e, se subir de nível, uma tela cheia de level up com confete e o que foi desbloqueado. Som e vibração são opcionais (⚙️ do perfil).
7. **🎁 Recompensas:** títulos especiais ganhos em conquistas, avatares, molduras (bronze, prata, ouro, diamante, em chamas) e cores do avatar, liberados por nível ou conquista.
8. **Por dentro:** o catálogo de exercícios, as escalas do Hall e a conta do peso levantado foram para o `health-metrics.js`, para o portal e o Treinos darem exatamente o mesmo número. Os números do Treinos e do Hall não mudam.

**Dados:**
- Chave nova `TOBA_PLAYER_DB` (+ `TOBA_PLAYER_DB_AUTO_BACKUP`) com só a meta do streak, as recompensas escolhidas e o que já foi comemorado. O XP em si não é gravado: vem dos treinos.
- Preferência nova `toba_player_prefs` (som e vibração).
- O `TOBA_HEALTH_DB` não mudou. Bancos e backups antigos funcionam igual; o backup geral do portal já leva o perfil. Perfil ilegível não é sobrescrito: fica uma cópia em `TOBA_PLAYER_DB_CORRUPT_<data>`.

**Como testar:**
- `python -m http.server 8080` e abrir `http://localhost:8080/` com dados (restaurar um backup geral): aparece a tela "Perfil de jogador liberado" uma vez só; recarregar não repete.
- Portal: o card do jogador mostra nível, XP e streak; tocar abre o perfil.
- Perfil: conferir conquistas (tocar numa bloqueada e numa liberada), equipar um avatar/moldura/cor/título, abrir "De onde veio seu XP" e a "Tabela de níveis". Na ⚙️: mudar a meta (o streak recalcula), ligar e desligar som/vibração, "Ver a tela de level up".
- Treinos: faixa 🔥 no topo. Registrar um treino → "+XP" subindo; fazer 100/100/100 no Saitama → medalha "Dia do careca". O kg levantado do Hall continua igual ao de antes.
- Apagar o treino de teste: o XP volta, sem aviso.
- Aba anônima (sem dados): portal abre com nível 1, sem erro no console.
- Backup geral: exportar → importar → o perfil continua igual.
- APK: nada muda no app Android; ele abre o site novo normalmente.

**Commit sugerido:** `v1.40 - Perfil do jogador com XP, nivel, streak semanal e conquistas`

---

## v1.41 — Toba Routine: tarefas com XP e notificações que cobram

**Arquivos novos/alterados:** `TobaRoutine/TobaRoutine-Index.html` (NOVO), `TobaRoutine/js/routine-core.js` (NOVO), `TobaRoutine/js/routine-metrics.js` (NOVO), `TobaRoutine/js/routine-alerts.js` (NOVO), `TobaRoutine/js/routine.js` (NOVO), `TobaRoutine/css/routine-base.css` (NOVO), `assets/toba-player.js`, `assets/perfil.js`, `assets/portal.js`, `assets/portal.css`, `index.html`, `Toba-Perfil.html`, `TobaHealth/TobaHealth-Treinos.html`, `manifest.webmanifest`, `sw.js`, `CLAUDE.md`, `TobaAndroid/README.md`, `TobaAndroid/app/build.gradle`, `TobaAndroid/app/src/main/java/br/com/toba/app/` (`TobaBridge.java`, `TobaStore.java`, `Alarms.java`, `AlarmReceiver.java`, `Notifier.java`)

1. **⚡ Toba Routine saiu do "em breve":** o card do portal agora abre o app e mostra como está o dia ("✅ 2/5 hoje · ⏰ 1 atrasada"). Tem também um atalho "Rotina de hoje" no ícone do app.
2. **📋 Tarefas:** cada tarefa tem nome, emoji, quando (todo dia, dias da semana, um dia do mês ou "quando der", sem agenda), horário opcional e dificuldade. Na primeira abertura aparecem sugestões (lavar banheiro, regar plantas, passear com o cachorro, dormir na hora certa e outras). Apagar uma tarefa tira ela da lista, mas o histórico e o XP que ela já deu ficam.
3. **✅ Tela de hoje:** um toque no círculo marca como feita, com "+XP" subindo e a barra do nível andando. Tocar de novo desmarca, e o XP sai junto. As atrasadas dos últimos 7 dias aparecem logo abaixo e valem metade do XP. As tarefas "quando der" têm o botão **Fiz agora**.
4. **🔥 Streak por tarefa e histórico:** cada tarefa tem o 🔥 de vezes seguidas e o recorde. O histórico mostra os últimos 14 dias, com ✨ nos dias perfeitos.
5. **☕😐🧘 Dificuldade:**
   - Fácil, "Café com leite": 10 XP.
   - Médio, "Não fez mais que sua obrigação": 25 XP.
   - Difícil, "Monge tibetano da proatividade": 60 XP.
   - Teto de 250 XP de rotina por dia. Para comparar, um treino comum dá entre 100 e 200 XP.
6. **😈 Cobranças zoeiras:** tarefa com horário avisa na hora e, se continuar sem fazer, cobra de novo depois de 30 min e de 2 h, cada vez mais debochado. São no máximo 3 avisos por tarefa por dia, e dá para desligar a cobrança em cada tarefa. As frases mudam pela dificuldade e pelo assunto (banheiro, planta, cachorro, dormir, lixo, louça, roupa, água, remédio). Marcar a tarefa cancela as cobranças. Tocar na notificação abre o Routine com a tarefa destacada.
7. **🏅 Conquistas da rotina no Perfil do jogador:** 10 novas, entre elas "Adulto funcional", "Sono de bebê" (7 dias seguidos dormindo na hora), "Hábito de ferro/titânio/vibranium" (7/30/100 seguidas), "Dia perfeito", "Monge tibetano" e "CEO da própria vida". O XP das tarefas entra no mesmo perfil dos treinos, e o extrato do perfil ganhou a linha "✅ Rotina".

**Onde a cobrança funciona:**
- **App Android (APK 1.2):** avisa no horário e cobra com o app fechado. A notificação tem o botão **✅ Feito**, que marca sem abrir o app. Os avisos dos próximos 3 dias são refeitos sempre que você abre o portal ou o Routine; se passar mais de 3 dias sem abrir o Toba, os avisos param até a próxima abertura.
- **Navegador (site/PWA):** não existe aviso agendado com o site fechado, porque o Toba não tem servidor e os navegadores não deixam agendar notificação. Com o portal ou o Routine abertos (ou recém-minimizados), o Toba avisa e cobra normalmente. Fora isso, as tarefas do dia e as atrasadas aparecem quando você abrir. Opção: dentro da tarefa, **📅 Pôr na agenda do celular**; a agenda avisa no horário, mas não sabe quando você fez.
- **APK antigo (1.1):** o Routine funciona, mas mostra um aviso pedindo o APK novo para as cobranças.

**APK novo:** versão 1.2 (versionCode 3). Precisa gerar e instalar de novo para as cobranças e o botão Feito. Sem ele, o resto do site funciona normal.

**Dados:**
- Chave nova `TOBA_ROUTINE_DB` (+ `TOBA_ROUTINE_DB_AUTO_BACKUP`) com as tarefas e o histórico (formato no `CLAUDE.md`, seção 3.10). Entra sozinha no backup geral do portal, e o Routine tem backup próprio na ⚙️.
- O XP não é gravado: o perfil recalcula a partir do histórico.
- Nada muda no `TOBA_HEALTH_DB` nem no `TOBA_PLAYER_DB`.
- O app Android guarda os avisos e os "Feito" pendentes nas preferências dele (`task_alerts`, `task_done`), nunca no `localStorage`.

**Como testar:**
- Navegador (`python -m http.server 8080`):
  - Portal → card Toba Routine → aparecem as sugestões → Adicionar.
  - Marcar uma tarefa: "+XP" e a conquista "Adulto funcional". Desmarcar: o XP volta, sem aviso.
  - Criar tarefa semanal, mensal e "quando der": conferir que aparecem só nos dias certos (aba Tarefas).
  - Para ver atrasadas: no console, `routineDb.tasks.forEach(t => t.createdAt = "2026-10-12"); saveRoutineDb(); renderRoutine()`.
  - Avisos: ⚙️ → Permitir notificações; criar tarefa para daqui a 2 minutos e deixar a aba aberta.
  - Perfil e Treinos: o XP total é o mesmo do portal; a categoria "✅ Rotina" aparece nas conquistas.
  - Backup: ⚙️ do Routine → baixar → apagar tudo → restaurar. Backup geral do portal: exportar/importar.
- APK 1.2: Android Studio → Rebuild → gerar o APK assinado → instalar por cima.
  - Criar tarefa para daqui a 2 minutos e fechar o app: chega "🐕 Passear com o cachorro". Sem tocar, chega "😒 Ainda não: …" 30 min depois.
  - Tocar em **✅ Feito**: vira "✅ Anotado!" e as próximas cobranças não chegam. Abrir o Routine: a tarefa está marcada e o XP entrou.
  - Tocar na notificação (sem o Feito): abre o Routine com a tarefa destacada.
  - Reiniciar o celular: os avisos continuam agendados.

**Commit sugerido:** `v1.41 - Toba Routine com tarefas, XP por dificuldade e cobrancas por notificacao`

## v1.42 — Toba Routine vira hub: Rotina + Task (o Toba acha o dia), tarefa que expira e "Amanhã"

**Arquivos novos:** `TobaRoutine/TobaRoutine-Rotina.html` (NOVO), `TobaRoutine/TobaRoutine-Task.html` (NOVO), `TobaRoutine/js/routine-plan.js` (NOVO), `TobaRoutine/js/task.js` (NOVO)

**Arquivos alterados:** `TobaRoutine/TobaRoutine-Index.html` (agora é o hub), `TobaRoutine/css/routine-base.css`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-alerts.js`, `TobaRoutine/js/routine.js`, `assets/toba-player.js`, `assets/perfil.js`, `sw.js`, `manifest.webmanifest`, `CLAUDE.md`

### Parte 1: tarefa que expira e "Amanhã"

1. **↪️ "Se não fizer, passa pro dia seguinte":** opção nova dentro de cada tarefa (não aparece nas "quando der").
   - **Ligada (padrão):** igual era antes. Não fez no dia, vira atrasada e vale metade do XP.
   - **Desligada:** a tarefa expira à meia-noite. Não aparece nas atrasadas, não conta no "⏰ atrasadas" do portal e não dá mais pra marcar o dia que passou. Serve pra coisa tipo "😴 Dormir na hora certa": dormir às 3 da manhã não é dormir na hora 😂
   - Na lista, a tarefa que expira mostra **⌛ só hoje** (tela de hoje) e **⌛** (aba Tarefas).
2. **🌅 Amanhã:** a tela de hoje mostra, depois das atrasadas, as tarefas agendadas pra amanhã (com o dia da semana). É só pra ver o que vem: não dá pra marcar antes do dia, mas tocar abre a tarefa pra editar.
3. **😴 Sugestão "Dormir na hora certa"** já vem com a opção desligada para quem adicionar agora.

**Cobranças:** tarefa que expira não cobra depois da meia-noite. Ex: dormir às 23:00 avisa às 23:00 e 23:30; a de +2 h (01:00) não vai. Um "✅ Feito" da notificação tocado depois da meia-noite nessa tarefa é ignorado (o dia dela já acabou).

**XP e streak (nada muda no que já foi feito):**
- `computePlayer()`/`calcRoutinePlayer` continuam iguais: o XP de tudo que já está no histórico é o mesmo, inclusive atrasadas antigas de uma tarefa que agora você desligou.
- O 🔥 por tarefa já quebrava quando um dia passava sem fazer, então a regra é a mesma. Expirar não tira XP, só deixa de existir a chance de pegar a metade.
- Dia perfeito, conquistas e streak do jogador: sem mudança.

**Dados:**
- Campo novo `carryOver` em `TOBA_ROUTINE_DB.tasks[]` (formato no `CLAUDE.md`, seção 3.10). Tarefa sem o campo (todas as que já existem) vale `true`, ou seja, continua passando pro dia seguinte. **A sua "Dormir na hora certa" também**: abra ela e desligue a opção.
- Backup antigo importa normal (o campo ganha o padrão no `normalizeRoutineDb`).
- Nenhum arquivo novo, então o `sw.js` não mudou. Não precisa de APK novo.

**Como testar:**
- Routine → tocar na tarefa de dormir → desligar "↪️ Se não fizer, passa pro dia seguinte" → Salvar. A linha ganha "⌛ só hoje".
- Ver as atrasadas sumirem pra ela: no console, `routineDb.tasks.forEach(t => t.createdAt = "2026-10-15"); saveRoutineDb(); renderRoutine()`. Só as tarefas com a opção ligada aparecem em "⏰ Atrasadas".
- "🌅 Amanhã" aparece embaixo das atrasadas com as tarefas de amanhã (semanal só no dia certo).
- Perfil: o XP total é o mesmo de antes do patch.

### Parte 2: hub com módulos, Task e Meu dia fixo

1. **⚡ Hub do Routine:** igualzinho ao do Toba Bank. Abrir o Routine pelo portal agora mostra dois cards: **🔁 Rotina** (a tela de sempre, com Hoje / Tarefas / Histórico) e **🛠️ Task**. Embaixo, uma faixa **🆓 Seu tempo livre** com quanto sobra em cada dia da semana (tocar abre o Meu dia fixo).
   - Notificação, botão "Feito" e o atalho "Rotina de hoje" continuam abrindo direto a Rotina (até as notificações já agendadas no celular).
2. **🛠️ Task (tarefas não rotineiras):** pintar o quarto, fazer as marmitas, consertar a privada, ler um livro...
   - **+ Task:** nome, emoji, quanto tempo leva no total, se dá pra fazer em pedaços, se é pesada e prazo (opcional).
   - **Chute do Toba:** escreveu "Pintar o quarto"? Ele já chuta 6h e pesada. "Ler o livro" vira 8h em pedaços. É só ajustar se ele viajou.
   - Salvou, o Toba já abre a sugestão: **"OLHA PAI, MELHOR SÁBADO 24/10, TU TÁ COM 15H30 LIVRE"**, com mais duas opções (e quanto o dia já tem de sono, trampo, rotina...). Um toque em **Agendar** e pronto.
   - **Em pedaços:** ele monta o plano (pedaço pequeno em dia de trampo, até 3× maior na folga), evitando dia que já tem outra task.
   - **Não cabe inteira em nenhum dia?** Ele avisa e oferece **🍕 Fatiar em pedaços**.
   - Tocar numa task abre o detalhe: progresso, os dias marcados (✕ tira um dia), **escolher o dia na mão**, **🔮 Remarcar**, **✅ Já terminei** e **↩ Ainda não acabou**.
   - Furou o dia marcado? Ela volta pra **📥 Fila** com "🙈 furou dd/mm" e a Rotina avisa pra reagendar.
3. **Tasks na Rotina:** a tela de hoje ganhou **🛠️ Tasks de hoje** (marcar ali vale igual) e o **🌅 Amanhã** mostra as tasks de amanhã também.
4. **🕰️ Meu dia fixo** (⚙️ de qualquer página do Routine): 😴 sono, 💼 trabalho, 🚌 transporte (minutos de ida + volta, só nos dias presenciais) e **➕ Outro bloco fixo** (faculdade, inglês...). Cada um com seus dias da semana. Mais o **🚿 respiro** por dia (padrão 1h30, porque precisamos tomar banho). A folha mostra o livre de cada dia enquanto você mexe. Enquanto não salvar, o Toba usa um chute (9h–18h, dorme 23h30) e avisa.
5. **⏱️ Quanto tempo leva** nas tarefas da Rotina (opcional): entra na conta do tempo livre. Sem preencher, vale o chute pela dificuldade (☕ 15 min, 😐 30, 🧘 1h).
6. **XP da Task:** 20 XP por hora feita (mínimo 15, até 150 por vez), **fora** do teto de 250 XP/dia da rotina, pra pintar o quarto valer a pena. Aparece como "🛠️ Tasks" no extrato do Perfil.
7. **Conquistas novas:** 🛠️ Resolvedor (1ª task), 🧰 Faz-tudo (10), 🧱 Pedreiro de fim de semana (task de 4h+) e 🏗️ Empreiteiro (50, com título).

**Dados (parte 2):**
- Tudo no mesmo `TOBA_ROUTINE_DB`, só campos novos: `dayPlan` (Meu dia fixo), `oneoffs` (as tasks e seus dias) e `tasks[].minutes` (opcional). Formato no `CLAUDE.md`, seção 3.10.
- Banco ou backup antigo abre normal: ganha o dia fixo padrão e a lista de tasks vazia. `tasks` e `log` não mudaram, então o XP da rotina é o mesmo.
- O XP da task é calculado das sessões feitas (nada de XP gravado), igual ao resto.
- Arquivos novos → `sw.js` foi pra `toba-v13`. Não precisa de APK novo.

**Como testar (parte 2):**
- Portal → Toba Routine: abre o hub com Rotina, Task e o 🆓 Seu tempo livre.
- ⚙️ → 🕰️ Meu dia fixo: mudar o fim do trabalho, adicionar um bloco "Inglês" seg/qua 19h–21h, respiro 1h. Ver o livre por dia mudar na hora → Salvar.
- Task → + Task → "Pintar o quarto": o chute vira 6h pesada → Salvar e achar o dia → deve sugerir sábado ou domingo → Agendar.
- + Task → "Ler o livro": em pedaços → plano de vários dias → Agendar tudo.
- + Task de 20h sem pedaços → "não cabe" → 🍕 Fatiar em pedaços.
- Tocar numa task → Escolher o dia na mão = hoje → Rotina mostra em "🛠️ Tasks de hoje" → marcar → +XP e conquista Resolvedor.
- Abrir `TobaRoutine/TobaRoutine-Index.html?task=qualquer` → cai na Rotina (notificação antiga).
- Perfil → extrato com "🛠️ Tasks".

**Commit sugerido:** `v1.42 - Routine vira hub com Rotina e Task, dia fixo e sugestao do melhor dia, tarefa que expira e lista de amanha`

---

## v1.43 — Card do Toba Routine com números e nasce o Toba Kitchen 🍳

**Arquivos novos:** `TobaKitchen/TobaKitchen-Index.html` (NOVO), `TobaKitchen/TobaKitchen-Receitas.html` (NOVO), `TobaKitchen/TobaKitchen-Semana.html` (NOVO), `TobaKitchen/css/kitchen-base.css` (NOVO), `TobaKitchen/js/kitchen-recipes.js` (NOVO), `TobaKitchen/js/kitchen-core.js` (NOVO), `TobaKitchen/js/receitas.js` (NOVO), `TobaKitchen/js/semana.js` (NOVO)

**Arquivos alterados:** `index.html`, `assets/portal.js`, `assets/portal.css`, `TobaRoutine/js/routine-metrics.js`, `sw.js`, `CLAUDE.md`

### Parte 1: card do Toba Routine personalizável

1. **⚡ Card do Routine com números:** igual aos do Bank e do Health. ⚙️ do portal → 🧩 Configurador de cards → **⚡ Toba Routine**. Dá pra escolher:
   - ✅ **Tarefas de hoje** (feitas/total), 🆓 **Tempo livre na semana** (de hoje até domingo, o mesmo número do hub do Routine), 📆 **Tarefas feitas no mês** e 🛠️ **Tasks em aberto** (ligados por padrão).
   - ⏳ Tempo livre hoje, 📅 Feitas na semana, 🌅 Agendadas pra amanhã, ⏰ Atrasadas, 🔥 Maior sequência (e de qual tarefa) e ⭐ XP da rotina no mês (desligados, é só marcar).
   - 🔗 **Atalhos Rotina e Task** direto no card.
   - **Simples** volta pro card de antes (a frase + a linha "✅ 1/2 hoje · ⏰ atrasadas").
   - Quem não tem nenhuma tarefa vê a frase do card e os atalhos, sem um monte de zero.
2. **🎯 Toba Tasks (em breve) saiu do portal:** virou o módulo Task do Routine na v1.42, então o card fantasma foi de base. 🪦

### Parte 2: Toba Kitchen (beta) 🍳

O card do Kitchen no portal agora abre o app de verdade, com dois módulos:

1. **📖 Livro de Receitas**
   - **11 receitas de exemplo** já carregadas: ovos mexidos, tapioca de queijo, tapioca com abacate, panqueca de banana, frango com batata-doce, feijoada, onigiri de atum, espaguete alho e óleo, omelete, brigadeiro de panela e a mousse de maracujá do Maracujeba 🍮. As receitas ficam no código (a gente vai acrescentando por aqui).
   - **Categorias:** ☕ Café da manhã, 🍛 Almoço, 🥪 Lanche da tarde, 🌙 Janta e 🍰 Sobremesa (uma receita pode estar em mais de uma), mais a busca por nome ou ingrediente.
   - **🧺 O que tem aí na geladeira?** Marca os ingredientes que você tem e a aba **🍳 Dá pra fazer** responde: **"Você tem tudo pra fazer o Onigiri de atum!"**, **"Dá pra fazer, mas falta o tomate"** ou "faltam o tomate e a cebola". Sal, açúcar, óleo, azeite e temperos o Toba já conta que você tem. O que você marcou fica guardado.
   - **Receita aberta:** tempo, calorias por porção (estimativa), quantas vezes você já fez, **porções com − e +** (as quantidades se ajustam sozinhas), ingredientes com ✅ no que você tem em casa, dica e o passo a passo.
   - **👨‍🍳 Modo cozinha:** um passo por vez em letra grande, bolinhas de progresso (✓ nos feitos), **timer nos passos que pedem** ("Leva a batata pro forno · 30 min") que vibra e avisa quando acaba, 🧺 pra espiar os ingredientes no meio e **🔆 manter a tela acesa** (ligado por padrão, igual ao treino ao vivo). Minimizou ou fechou? Volta de onde parou.
   - **Contador:** terminou o modo cozinha (ou tocou em **✅ Já fiz (+1)**), conta mais uma. O hub mostra o placar: receitas feitas, no mês, quantas diferentes já testou e a mais feita.
2. **📅 Programação da Semana**
   - Semana de segunda a domingo (‹ › troca de semana). Em cada dia, **➕ Receita** e escolhe (dá pra filtrar por refeição). Também dá pra mandar uma receita pra semana direto do livro: **📅 Pôr na semana**.
   - Tocar numa receita do dia: trocar a refeição, porções, **👨‍🍳 Cozinhar agora** (abre o modo cozinha), **✅ Fiz / comi** (conta no contador e fica ✅ no dia), ver a receita ou tirar do dia.
   - **🛒 Lista de compras:** junta tudo da semana, soma as quantidades (2 receitas com alho = alho somado) e separa por seção do mercado (🥬 Hortifruti, 🥩 Açougue, 🧀 Frios, 🥫 Mercearia). O que você marcou no 🧺 vai pra **🏠 Já tem em casa** e os básicos pra **🧂 confere se tem**. Vai marcando no mercado (fica salvo por semana) e **📤 Mandar lista** manda pro WhatsApp (ou copia).
   - Cada dia mostra as calorias aproximadas (1 porção de cada receita).

**Dados:**
- Bancos/chaves novas, nada antigo mudou: `TOBA_KITCHEN_DB` (+ `TOBA_KITCHEN_DB_AUTO_BACKUP`) com `cooked`, `pantry`, `plan` e `shopping`; `toba_kitchen_live` (modo cozinha em andamento) e `toba_kitchen_prefs` (tela acesa); `toba_routine_card_config` (o card do Routine). Formatos no `CLAUDE.md` (3.2 e 3.11).
- As receitas não ficam no banco, só o id delas. Por isso o id de uma receita nunca muda.
- O ⚙️ do Kitchen tem backup só do Kitchen (`toba_kitchen_backup_*.json`) e "apagar tudo" (apaga contador/programação/despensa, as receitas continuam). O backup geral do portal já leva tudo.
- Kitchen ainda não dá XP nem fala com o Health/Routine (ver abaixo).
- Arquivos novos → `sw.js` foi pra `toba-v14`. Não precisa de APK novo (a tela acesa usa o `keepScreenOn` que o APK já tem).

**Como testar:**
- Portal: ⚙️ → 🧩 Configurador de cards → ⚡ Toba Routine → ligar tudo. Conferir "Livre semana" com a soma dos dias no hub do Routine (de hoje até domingo) e "Hoje" com a tela da Rotina. Trocar pra Simples = card de antes. O card "Toba Tasks" sumiu.
- Portal → 🍳 Toba Kitchen → 📖 Livro → 🧺 O que tem aí? → marcar ovo, queijo, tapioca → aba Dá pra fazer: tapioca de queijo em "Tem tudo", omelete com "falta o tomate".
- Abrir Frango com batata-doce → + porção (quantidades sobem) → 👨‍🍳 Modo cozinha → passo 3 → ▶️ Começar o timer → minimizar e voltar (continua contando) → ir até o fim → 🍽️ Terminei! → contador 1×.
- 📅 Semana → ➕ Receita na terça (feijoada) e na quarta (frango) → 🛒 Lista de compras → marcar uns itens → 📤 Mandar lista.
- Tocar na feijoada → ✅ Fiz / comi → fica ✅ e o hub conta +1.
- ⚙️ do Kitchen → baixar backup → apagar tudo → restaurar.

**Ideias pro próximo (não liguei, só deixei o dado pronto):** "comi" virar ✅ de uma tarefa do Routine e as calorias da receita (`kcal` por porção, já em todas) aparecerem no Toba Health ("EITA PAI, 480 KCAL, BORA TREINAR"); XP por receita feita; cadastrar receita pelo app.

**Commit sugerido:** `v1.43 - Card do Routine com numeros, Toba Kitchen com livro de receitas, modo cozinha e programacao da semana com lista de compras`

---

## v1.44 — Conquistas da 🍳 Cozinha no Perfil do jogador

**Arquivos alterados:** `assets/toba-player.js`, `assets/perfil.js`, `Toba-Perfil.html`, `index.html`, `TobaHealth/TobaHealth-Treinos.html`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/TobaKitchen-Semana.html`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/semana.js`, `CLAUDE.md`

Categoria nova no Perfil com 14 conquistas (receita feita não dá XP sozinha; o XP vem da medalha: bronze 50, prata 150, ouro 400, lendária 1000):

| | Conquista | Como pega |
|---|---|---|
| 🍳 | Adeus, miojo (bronze) | 1ª receita feita |
| 👨‍🍳 | Cozinheiro de respeito (prata) | 10 receitas |
| 🔪 | Chef de cozinha (ouro) | 50 receitas · título **👨‍🍳 Chef Toba** |
| 🏆 | MasterChef Toba (lendária) | 100 receitas · título **🏆 MasterChef** |
| 📖 | Zerou o livro (ouro) | fez todas as receitas do livro. Chegou receita nova? Tranca de novo até fazer ela (DLC de comida) |
| 🍽️ | Cardápio completo (prata) | café, almoço, lanche, janta e sobremesa |
| 🌞 | Rango o dia inteiro (ouro) | café, almoço e janta no mesmo dia |
| 🩹 | Gambiarra gourmet (bronze) | fez faltando 1 ingrediente |
| 🧪 | Cientista maluco (ouro) | 10 gambiarras · título **🧪 Rei da Gambiarra** |
| 🏠 | Prato da casa (bronze) | a mesma receita 5 vezes |
| 🫘 | Paciência de feijoada (prata) | receita de 2 h ou mais |
| 🐜 | Formiga (bronze) | 5 sobremesas |
| 🌙 | Larica da madrugada (bronze) | terminou uma receita entre 0h e 5h |
| 📅 | Semana no controle (prata) | 7 receitas da programação feitas na mesma semana |

- **Gambiarra:** na hora de contar a receita (fim do modo cozinha, ✅ Já fiz ou ✅ Fiz / comi), se pelo seu 🧺 faltava exatamente 1 ingrediente o Toba pergunta: **"Pelo seu 🧺 faltava o tomate 🍅. Fez sem mesmo? 😂"** → **Fiz sem! 🩹** ou **Não, eu tinha**. Sem nada marcado no 🧺 ele não pergunta.
- Contou a receita = comemoração de conquista/level up ali mesmo no Kitchen.

**Dados:**
- Campo opcional novo `cooked[].improvised` (o ingrediente que faltou). Nada muda no Perfil (`TOBA_PLAYER_DB`): as conquistas são calculadas do `TOBA_KITCHEN_DB`, igual às outras. Desfazer uma receita tira a conquista (e o XP) se ela dependia dela.
- `kitchen-recipes.js` agora carrega em todas as páginas que mostram o Perfil (portal, Perfil, Treinos, Rotina, Task, Kitchen), pro XP bater em todas.
- Nenhum arquivo novo, então o `sw.js` não mudou. Não precisa de APK novo.

**Como testar:**
- Kitchen → 🧺 marcar só ovo e queijo → abrir Omelete → ✅ Já fiz → "faltava o tomate" → Fiz sem! → +XP com 🍳 Adeus, miojo e 🩹 Gambiarra gourmet.
- Perfil → categoria 🍳 Cozinha. O XP tem que ser o mesmo no portal, Perfil, Treinos, Rotina e Task.
- Desfazer a receita (📜 Vezes que você fez → ↩ Desfazer): as duas conquistas trancam de novo e o XP volta.

**Commit sugerido:** `v1.44 - Conquistas da cozinha no perfil do jogador (14 medalhas e a gambiarra gourmet)`

---

## v1.45 — Músculos que trabalham junto, Task com dia preferido e o "pisou na jaca" do Bank

**Arquivos alterados:** `TobaHealth/js/health-metrics.js`, `TobaHealth/js/hall.js`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/css/treinos.css`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/task.js`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/css/routine-base.css`, `TobaBank/js/bank-metrics.js`, `TobaBank/js/gastos.js`, `TobaBank/TobaBank-Gastos.html`, `sw.js`, `CLAUDE.md`

1. **Mapa de calor mais esperto (ideia do Rafa com o Maracujeba):** nenhum exercício trabalha um músculo só. Os 68 exercícios do catálogo foram revisados e cada um divide o esforço entre os músculos que trabalham de verdade. Exemplos:
   - Flexão: 55% peito, 15% tríceps, 10% ombro, 10% costas, 10% abdômen (pedido era 60/20/20 com bíceps; ficou tríceps porque flexão empurra, quem puxa é o bíceps).
   - Agachamento: 50% quadríceps, 25% glúteo, 10% posterior, 5% panturrilha, 5% abdômen, 5% costas (lombar). **A parte de trás da coxa agora pega** 🦵
   - Barra fixa: 55% costas, 20% bíceps, 10% antebraço, 10% abdômen, 5% ombro. Supino: peito + tríceps + ombro. Terra: costas, posterior, glúteo, quadríceps e antebraço. E por aí vai.
2. **O peso conta, mas comparado com o normal:** cada exercício tem uma **carga normal** (o que um cara comum de 30 anos faz 10 reps: supino 60 kg, rosca 25 kg, leg press 150 kg, flexão ~48 kg do corpo...). Cada rep vale **sua carga ÷ carga normal** (entre 0,25× e 2×). Assim 200 kg no leg press (1,33×) e 25 kg na rosca (1×) pesam parecido, e a perna não fica vermelha só porque o número de kg é maior. Série sem carga anotada vale 0,5×. O ranking e o toque no músculo mostram **pts** (1 pt = 1 rep na carga normal).
3. **"?" do mapa reescrito:** explica a conta em 3 passos com o exemplo do leg press x rosca. O Hall do Herói (tronco x perna) usa a mesma conta.
4. **Task: "📅 Melhor fazer quando?"** no lugar do "É pesada": 🎲 Tanto faz, 🛋️ No FDS (fim de semana ou folga sem trampo) ou 💼 Na semana. O Toba sugere primeiro os dias que você escolheu; se não couber em nenhum, aí ele oferece os outros. Task antiga marcada como pesada vira "No FDS" sozinha.
5. **Rotina: tarefa de 0 min.** No "⏱️ Quanto tempo leva" tem "0 min (não ocupa tempo)", pra coisa tipo dormir às 23h, tomar remédio... Ela não come o tempo livre do dia na hora do Toba encaixar uma task.
6. **Bank: "Eita pai, pisou na jaca."** Com o 💵 Livre hoje negativo aparece uma faixa vermelha em cima do card: "Economize por X dias pra voltar pro verdin 🤑". X = quantos dias seguidos **sem gastar nada** (a partir de amanhã) até o Livre ficar positivo, pela mesma regra da dívida que passa de um dia pro outro. Se nem zerando dá antes do mês acabar (a dívida some na virada), a faixa avisa que só a virada salva.

**Dados:**
- Mapa de calor e Bank: só cálculo, nada gravado. O XP do Perfil não muda (ele não usa o mapa).
- `TOBA_ROUTINE_DB`: campo novo opcional `oneoffs[].when` (`"any"`, `"weekend"`, `"weekday"`); sem ele, vale `heavy` (pesada = `"weekend"`). Ao salvar, `heavy` acompanha (`when === "weekend"`) pra leitor antigo. `tasks[].minutes` agora aceita `0` (não ocupa tempo); ausente continua sendo o chute pela dificuldade. Backups antigos continuam importando igual.
- `sw.js` VERSION `toba-v15` (nenhum arquivo novo, só pra renovar o cache). Não precisa de APK novo.

**Como testar:**
- Treinos → abrir um treino do Saitama → "🔥 Músculos do treino": costas, posterior e glúteo agora pintam; tocar no posterior mostra os pts. Um treino de força com leg press 200 kg + rosca 25 kg fica com quadríceps e bíceps parecidos. Tocar no **?** mostra a conta com exemplo.
- Task → ➕ → escolher 💼 Na semana → Salvar e achar o dia: as opções são dias de semana. Com 🛋️ No FDS, sábado/domingo primeiro. Escrever "Faxina geral" no nome já marca No FDS.
- Rotina → ✏️ numa tarefa → ⏱️ "0 min (não ocupa tempo)" → salvar e reabrir: continua 0. O tempo livre do hub não muda com ela.
- Gastos → lançar um gasto maior que o Livre hoje → aparece a faixa com X dias. Exemplo: Livre de R$ 100/dia e gastou R$ 250 hoje = -R$ 150 → 2 dias. Apagar o gasto → a faixa some. Card do portal continua batendo.

**Commit sugerido:** `v1.45 - Mapa de calor com esforco dividido entre musculos e peso levantado, task com dia preferido, tarefa de 0 min e aviso do pisou na jaca no Gastos`

---

## v1.46 — Agenda do Toba Routine: o seu dia em 24 h, estilo Outlook 📅

**Arquivos novos/alterados:** `TobaRoutine/TobaRoutine-Agenda.html` (NOVO), `TobaRoutine/js/agenda.js` (NOVO), `TobaRoutine/css/agenda.css` (NOVO), `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/TobaRoutine-Index.html`, `TobaRoutine/css/routine-base.css`, `sw.js`, `CLAUDE.md`

1. **Tocar no "🆓 Seu tempo livre" agora abre a Agenda** (antes abria o Meu dia fixo, que já mora na ⚙️). Tocar no card abre a semana; tocar num dia (Qua, Sáb...) abre direto aquele dia.
2. **Visão 📆 Dia e 🗓️ Semana**, com as 24 horas: sono (listrado roxo, com "⏰ acorda" e "😴 dorme"), trabalho, transporte, blocos fixos (curso, faculdade...) e as rotinas com horário no horário delas, lado a lado quando batem. Linha vermelha marca a hora de agora. ‹ › ou arrastar o dedo pro lado troca de dia/semana; o botão **Hoje** volta.
3. **Rotina sem horário e sessão de task** não têm hora marcada, então ficam na faixa **📌 Sem horário** no topo do dia (tipo o "dia inteiro" do Outlook). Na semana elas aparecem como emojis em cima de cada dia. O Toba não inventa hora que você não marcou: se quiser ela no calendário, é só pôr horário na tarefa.
4. **Transporte** não tem horário no dia fixo, só minutos: a agenda põe metade antes do trabalho (ida) e metade depois (volta). Dia sem trabalho = vai pro "sem horário".
5. **Brechas verdes:** o que sobra sem nada marcado aparece pontilhado em verde ("🆓 brecha de 2h"). O "🆓 Livre" lá em cima é o mesmo número do Hub, que também desconta o sem horário e o respiro, por isso pode ser menor que a soma das brechas.
6. Feita ✅ fica apagadinha; a que passou do dia sem fazer fica com borda vermelha 🙈. Configurar o dia continua na ⚙️ → Meu dia fixo (também dá pra abrir pela ⚙️ da Agenda).

**Dados:** Nenhuma mudança no banco. A Agenda só lê o `TOBA_ROUTINE_DB` (função nova `calcRoutineDayAgenda` em routine-metrics.js, só cálculo). `sw.js` VERSION `toba-v16` (3 arquivos novos no PRECACHE). Não precisa de APK novo.

**Como testar:**
- Hub do Routine → tocar no texto do card "Seu tempo livre" → abre a Semana desta semana, com hoje em amarelo e a linha vermelha na hora atual.
- Voltar → tocar em "Sáb" → abre o Dia do sábado. ‹ › troca de dia; "Hoje" volta pra hoje.
- Uma rotina com horário (ex.: 19h30, 1 h) aparece no bloco certo; uma sem horário aparece no "📌 Sem horário". Marcar como feita na Rotina e voltar: fica com ✅.
- ⚙️ → Meu dia fixo → mudar a hora de dormir → salvar: a agenda redesenha na hora.
- Testar em 360px e 384px: nada passa da tela.
- Rotina (com alguma atrasada): deslizar o card pra esquerda até o meio → ele sai e aparece "Desfazer". Tocar em Desfazer → volta. Deslizar só um pouquinho e soltar → volta pro lugar sem marcar. Rolar a tela passando o dedo em cima dos cards → rola normal.
- Rotina → 📜 Histórico → o dia mostra 🗑️ na tarefa descartada → tocar → "Trazer de volta?" → ela volta pras atrasadas.
- APK 1.3: tarefa com horário que já notificou ontem → no app, deslizar ela pra lá → a notificação some da barra e não vem mais cobrança dela.
- APK (qualquer versão) → fazer uma compra no cartão → a notificação "💸" do Toba aparece → tocar → abre o Gastos com a lista de pendentes. Nada entrou no mês ainda. Lançar uma (mudando a categoria), descartar outra, conferir que o card some quando acabar.
- Portal (no app): com pendente, aparece a faixa amarela; tocar abre a lista.
- **Simular notificação repetida/antiga (APK 1.3):** com uma compra recente na barra do celular, reinicie o celular (o Samsung Wallet costuma postar de novo o que estava na barra). No 🧾 O que o Toba leu, a repetição aparece como "♻️ Repetida · Mesma notificação de novo" e não vira pendente. Pra ver uma "antiga": desligue a internet/modo avião, faça um pagamento por aproximação, espere 6 h e reconecte; ela chega nas pendentes com "⏳". Dá pra mandar o log pelo 📋 Copiar tudo.

**Commit sugerido:** `v1.46 - Agenda do Toba Routine com visao de dia e semana em 24h, aberta pelo tempo livre do hub`

---

## v1.47 — Hall dos Heróis no Perfil, marcos novos, manadas, exercícios novos, atrasada deslizando pro lixo e compras do cartão pra aprovar

**Arquivos novos/alterados:** `TobaHealth/js/hall-shared.js` (NOVO), `assets/perfil-hall.js` (NOVO), `TobaHealth/js/health-metrics.js`, `TobaHealth/js/hall.js`, `TobaHealth/js/treinos.js`, `TobaHealth/js/forca.js`, `TobaHealth/js/sessao.js`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/css/treinos.css`, `Toba-Perfil.html`, `assets/perfil.js`, `assets/perfil.css`, `assets/toba-player.js`, `assets/toba-player.css`, `assets/toba-common.css`, `sw.js`, `CLAUDE.md`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-alerts.js`, `TobaRoutine/js/agenda.js`, `TobaRoutine/css/routine-base.css`, `TobaBank/js/gastos.js`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/css/gastos.css`, `index.html`, `assets/portal.js`, `assets/portal.css`, `TobaAndroid/app/src/main/java/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/src/main/java/br/com/toba/app/PurchaseListener.java`, `TobaAndroid/app/src/main/java/br/com/toba/app/TobaStore.java`, `TobaAndroid/app/src/main/java/br/com/toba/app/Notifier.java`, `TobaAndroid/app/build.gradle`

**🏋️ Exercícios novos**
1. **Cadeira adutora** (fecha as pernas, parte de dentro da coxa), **Leg press 90°** (o vertical) e **Leg press 180°** (o horizontal). Os três já entram certinho no mapa de calor e no peso levantado.
2. **A adutora aparece em dois lugares:** em Glúteos, do lado da abdutora, e em Quadríceps. No mapa de calor ela pinta a coxa (frente e trás) e um pouco o glúteo. O boneco não ganhou peça nova, então "Corpo completo" e "Não pula perna" continuam iguais.
3. **Leg press 90° e 180°:** você empurra o peso todo (no 45° a rampa alivia uns 30%), então 100 kg neles já é carga "normal" de esforço, contra 150 kg no 45°.

**🏆 Hall dos Heróis mudou pro Perfil do jogador**
4. **Agora mora no 🎮 Perfil**, logo abaixo do seu nível. No Treinos saiu o Hall da vida toda. O Hall de cada mês (no 📜 Histórico mensal) continua lá, igualzinho.
5. **Cara nova:** vitrine dourada com o peso levantado da vida em número gigante ("291 t = 1 Airbus A380 🛬"), uma barra do marco atual até o próximo e "faltam X t pro próximo". Embaixo, 4 cards: 🌍 Distância, 🔥 Energia (em coxinhas, rodízios...), 👊 Saitama e 🔥 Mapa de calor.
6. **Toque num card e abre a página dele:** número que conta do zero, o **🎯 Próximo marco** pulsando e **🪜 a escada toda** (o que você já levantou aceso com "3×", o próximo piscando e os bem distantes recolhidos em "🔒 Mais N marcos lá em cima"). O ‹ e o voltar do celular voltam pro Perfil.
7. **Marco batido nos últimos 7 dias** ganha o selo brilhante **NOVO!**. Animações desligam sozinhas se o celular estiver com "reduzir movimento".

**💪 10 marcos novos de peso levantado** (com o peso real de cada coisa)
8. 🪖 Tanque Leopard 2 (62 t), 🚛 Rodotrem carregado (74 t), 🐋 Baleia-azul (110 t), 🛬 Airbus A380 vazio (277 t), 🛫 Boeing 747 lotado (397 t), 🚀 Foguete Falcon 9 (549 t), 🚄 Trem-bala japonês (715 t), ⛏️ BelAZ, o maior caminhão do mundo carregado (810 t), 🐉 Foguete Longa Marcha 5 (870 t) e 🗿 Pedra da Grávida de Baalbek (1.000 t). Cada um vira conquista: os 3 primeiros são prata (+150 XP) e o resto ouro (+400). A baleia libera o avatar 🐋. Nada de argentinossauro: aqui é Brasil.

**🐘 Conquistas novas: Manadas & multidões** (categoria nova no Perfil)
9. 13 conquistas de coisa pesada em bando, com a conta na descrição: 🐈 Gateiro profissional (50 gatos), 🐕 Abrigo de caramelos (100), 🦁 Bando do Rei Leão (20), 🚇 Vagão do metrô às 18h (300 pessoas), 🚗 Estacionamento de Fuscas (50), 🐘 Manada de elefantes (10), 🐂 Passando a boiada (300 bois), 🛶 Arca de Noé (2 de cada bicho), 🐳 Família de baleias (5), 🚌 Garagem de ônibus (50), 🪖 Desfile de 7 de Setembro (12 tanques), 🏟️ Maracanã lotado (78.838 torcedores) e ✈️ Pátio de aeroporto (20 jumbos lotados).
10. Bloqueadas aparecem como **❓ ???**, mas com dica e barra de progresso. Valem metade do XP normal (bronze 25, prata 75, ouro 200, lendária 500), porque é o mesmo peso que já dá os marcos.
11. **Recompensas:** avatar 🐂 (boiada), moldura nova **Arquibancada** verde e amarela (Maracanã) e os títulos 🐘 Dono da Manada, 🛶 Capitão Noé, 🪖 General do Supino, 🏟️ Levanta Arquibancada e ✈️ Controlador de Pátio.
12. Tudo vale pros treinos que você já registrou: se já levantou o suficiente, a medalha cai na hora em que abrir o app.

**🗑️ Rotina: deixar pra lá uma atrasada**
13. **Deslize o card da atrasada pro lado** (dedo ou mouse): o fundo vermelho mostra "🗑️ Deixar pra lá" e, passando de um terço da largura, o card sai voando. Soltou antes? Ele volta pro lugar. Rolar a tela pra cima e pra baixo continua normal, e o deslize nunca marca a tarefa como feita sem querer.
14. Some **só aquela ocorrência**: a tarefa continua na rotina e cai normal nos próximos dias. Sai também do "⏰ X atrasadas" do topo e do card do Routine no portal.
15. **Desfazer** numa barrinha embaixo por 5 segundos. Depois disso, no **📜 Histórico** toque no 🗑️ do dia pra trazer de volta.
16. Não dá XP e **quebra o 🔥 da tarefa**, igual a não fazer.
17. As cobranças que ainda iam tocar pra ela são canceladas. No APK novo (1.3), a notificação que já estava na barra do celular também some.
18. **Histórico novo:** nos "📅 Últimos 14 dias" cada tarefa aparece com a situação: ✅ feita, ⏰ atrasada, ⌛ expirou (as "só no dia"), 🗑️ deixou pra lá e 💤 perdida (passou dos 7 dias sem fazer). Na Agenda, a deixada pra lá aparece com 🗑️ em vez de 🙈.

**🤖 Bank: compras do cartão agora esperam sua aprovação**
19. **O "bug" das compras de vários dias:** eram compras de verdade. O app lê a notificação na hora, mas só lançava quando você abria o Gastos; ficou uns dias sem abrir, entrou tudo junto. Mesmo assim, fechamos uma brecha: se o Samsung Wallet (ou outro app) reenviar uma notificação antiga, ela não vira compra nova (APK 1.3).
20. **Nada entra sozinho no mês.** As compras lidas ficam num card amarelo no topo do Gastos: "🤖 3 compras do cartão esperando você". Tocar abre a lista com valor, loja, data, app de origem, categoria sugerida e o texto original da notificação.
21. **✅ Lançar** abre o formulário já preenchido, pra você mudar descrição, valor, categoria ou data antes de salvar. **❌ Descartar** tira da lista e ela não volta mais. Com 2 ou mais, aparece **✅ Lançar todas**.
22. **Avisos:** "⚠️ Parece repetida" quando já tem gasto ou outra pendente com o mesmo valor, loja e dia (só avisa, você decide). "⏳ Notificação antiga reenviada" quando o app mandou a notificação mais de 6 h depois da compra.
23. **No portal** (app Android) aparece a faixa "🤖 N compras do cartão esperando aprovação", que leva direto pra lista. Tocar na notificação "💸" do Toba também abre a lista.
24. Fechou o app no meio? Nada se perde: a compra só sai da fila do celular depois que o gasto foi gravado ou você descartou. Gastos que já tinham entrado sozinhos antes continuam como estão.
25. **🧾 O que o Toba leu** (Gastos → ⚙️) ganhou o botão **📋 Copiar tudo**, com o texto bruto de cada notificação, pra mandar quando algo vier estranho.

**Dados:**
- `TOBA_ROUTINE_DB`: campo novo opcional `skipped: [{ id, taskId, date, at }]` (as atrasadas deixadas pra lá). Banco e backup antigos abrem com a lista vazia. Nada mais muda na rotina: o XP continua saindo só do log.
- Os exercícios novos são só catálogo, com IDs novos (`cadeira-adutora`, `leg-press-90`, `leg-press-180`).
- Hall, marcos e conquistas são só cálculo. O XP vem dos treinos, como sempre. As conquistas que você já tinha **continuam com o mesmo nível e XP**: o nível delas passou a ser fixado pelo id, então marco novo no meio da lista não mexe nas antigas.
- `sw.js` VERSION `toba-v17` (2 arquivos novos no PRECACHE).
- `TOBA_BANK_DB`: nenhuma mudança. As compras pendentes moram na fila do app Android (como antes); o gasto lançado continua levando `notifId`.
- **APK novo (1.3, versionCode 4)**: tira da barra a notificação de uma atrasada deixada pra lá (`clearTaskNotice`), dá id estável pras compras lidas (a mesma notificação reenviada não vira compra de novo), usa a hora original da compra como data, marca as reenviadas com atraso e abre a lista de pendentes ao tocar na notificação "💸". **Com o APK 1.2 o site novo funciona**: as compras vão pras pendentes do mesmo jeito, só sem essas proteções. E o APK 1.3 com um site antigo em cache continua lançando como antes, sem quebrar.

**Como testar:**
- Treinos → Treino de Força → Montar treino → Glúteos: tem "Cadeira adutora". Em Quadríceps: adutora, "Leg press 90°" e "Leg press 180° (horizontal)". No treino ao vivo (➕ exercício), a mesma coisa.
- Treinos: o botão "🏆 Hall do Herói" sumiu. 📜 Histórico mensal → tocar num mês → o Hall do mês e as páginas dele (energia, distância, peso, Saitama) continuam abrindo.
- Perfil → 🏆 Hall dos Heróis: os números contam do zero, a barra enche. Tocar na vitrine abre a escada do peso, e no fim as 🐘 Manadas. Tocar numa manada abre a medalha (bloqueada = ???). ‹ volta pro Perfil, e o voltar do celular também.
- Perfil → Conquistas: a categoria "🐘 Manadas & multidões" aparece. O XP total das medalhas antigas não mudou (compare a aba "📜 De onde veio seu XP" com antes).
- Testar em 360px e 384px: nada passa da tela.

**Commit sugerido:** `v1.47 - Hall dos Herois no Perfil, 10 marcos novos de peso, manadas e multidoes, adutora e leg press 90 e 180, deslizar pra deixar atrasada pra la, compras do cartao pendentes pra aprovar`

---

## v1.48 — Semana copiada, receitas do Bertoba, card do Routine com tarefas e filtro de categoria no Gastos

**Arquivos alterados:** `TobaKitchen/TobaKitchen-Semana.html`, `TobaKitchen/js/semana.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/css/kitchen-base.css`, `Toba-Perfil.html`, `assets/perfil.css`, `index.html`, `assets/portal.js`, `assets/portal.css`, `TobaRoutine/js/routine-metrics.js`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/js/gastos.js`, `TobaBank/css/gastos.css`, `CLAUDE.md`

1. **📋 Copiar da semana anterior (Kitchen → Semana):** botão novo embaixo dos números. Copia as receitas da semana passada pro mesmo dia, mesma refeição e mesmas porções (o café de sempre, sem programar tudo de novo). O que já está igual nesta semana é pulado, então tocar duas vezes não duplica. Se a semana já tem coisa, ele pergunta antes.
2. **Folha "➕ Receita" não fecha mais a cada receita:** toca no onigiri, no café, no que quiser, e ela continua aberta até o ✕. As que já estão no dia ficam **contornadas de amarelo** com "✓ no dia: 🍛 Almoço". Tocou numa amarela? Tira do dia (a que já foi feita fica, por causa do contador). Aparece um aviso rápido a cada toque.
3. **Autor das receitas:** cada receita mostra quem escreveu (🤖 Cloba ou 👨‍🍳 Bertoba), na lista e embaixo do nome da receita. Dá pra buscar "bertoba" no livro.
4. **Tapioca proteica de queijo (do Bertoba):** 100 g de goma + 1 ovo virando massaroca, frigideira untada com um fio de óleo, timer de 2 min, vira, mais 1,5 min, RANGO. Com 30 g de queijo na hora de virar (QUEIJO, sim). 🧀 Mesma receita de antes: contador e programação continuam valendo.
5. **Panqueca de banana com aveia e whey (do Bertoba):** igual à de antes + 1 scoop de whey de chocolate, água se ficar viscosa demais e a manha de tirar do fogo por uns segundos (ou usar panela boa) até conseguir virar. Ingrediente novo: Whey de chocolate.
6. **⚙️ Configurações do Perfil arrumada:** meta do streak, som e vibrar agora são linhas iguais, com o controle alinhado na direita (antes os quadradinhos ficavam tortos colados no texto).
7. **Portal sem "Beta":** saiu o selo dos cards do Health, Routine e Kitchen.
8. **Tarefas de hoje no card do Routine:** no configurador de cards (⚡ Card do Toba Routine) tem a opção nova **📋 Tarefas de hoje no card (marca dali)**. Ligada, o card lista as tarefas do dia com o horário; tocar marca como feita (com o XP e a comemoração de sempre) e tocar de novo desmarca. Vale no card simples e no com números. Mais de 8 tarefas: mostra as que faltam primeiro e "+ N na Rotina".
9. **Filtro por categoria no Gastos:** toca numa categoria em "📊 Gastos por categoria" (ex: ⛽ Combustível) e os "💸 Lançamentos do mês" mostram só ela, com o total e a contagem (2/30). As outras categorias ficam apagadinhas. Toca de novo na mesma ou em "✕ Limpar" pra ver tudo.

**Dados:**
- `TOBA_KITCHEN_DB`: nenhuma mudança de formato. Copiar a semana só cria entradas novas em `plan` (id novo). Ids das receitas não mudaram (`tapioca-queijo`, `panqueca-banana`); ingrediente novo `whey-chocolate` e unidade nova `scoop` só no catálogo. Campo novo opcional `author` nas receitas do código (sem ele = Cloba).
- `toba_routine_card_config`: campo novo opcional `todayList` (ausente = desligado).
- `TOBA_ROUTINE_DB`: sem campo novo. O card do portal grava no `log` do mesmo jeito da Rotina, copiando o valor anterior no auto-backup antes; se o banco estiver ilegível, não grava nada.
- `TOBA_BANK_DB`: nenhuma mudança (o filtro é só de tela). `sw.js`: sem arquivo novo, VERSION continua `toba-v17`.

**Como testar:**
- Kitchen → Semana: com receitas na semana passada, aparece "📋 Copiar da semana anterior (N)". Toca e confere os dias. Toca "➕ Receita", escolhe 2 ou 3: a folha fica aberta, as escolhidas ficam amarelas; toca numa amarela e ela sai.
- Livro de receitas: tapioca e panqueca com "👨‍🍳 Bertoba"; as outras com "🤖 Cloba". Modo cozinha da tapioca: o passo 4 tem timer de 1:30.
- Perfil → ⚙️: as três linhas alinhadas.
- Portal → ⚙️ → Configurar cards → Routine → ligar "📋 Tarefas de hoje". Marcar uma no card, abrir a Rotina e ver que ficou ✅ lá também; desmarcar.
- Gastos: tocar em uma categoria, conferir a lista filtrada e o "✕ Limpar".
- Testar em 360px e 384px.

**Commit sugerido:** `v1.48 - Copiar semana anterior e folha de receitas que fica aberta no Kitchen, receitas do Bertoba, configuracoes do perfil alinhadas, tarefas de hoje no card do Routine e filtro por categoria no Gastos`

---

## v1.49 — 📅 Toba Calendar no Routine, rotina que conclui e edita pela Agenda e filtro do Gastos mais claro

**Arquivos novos/alterados:** `TobaRoutine/TobaRoutine-Calendar.html` (NOVO), `TobaRoutine/js/calendar.js` (NOVO), `TobaRoutine/css/calendar.css` (NOVO), `TobaRoutine/js/routine-events.js` (NOVO), `TobaRoutine/js/routine-task-sheet.js` (NOVO), `TobaRoutine/TobaRoutine-Index.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/js/agenda.js`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-alerts.js`, `TobaRoutine/css/agenda.css`, `TobaRoutine/css/routine-base.css`, `TobaBank/js/gastos.js`, `TobaBank/css/gastos.css`, `sw.js`, `CLAUDE.md`

1. **📅 Calendar (módulo novo no Routine):** pra coisa que tem dia marcado mas não é rotina nem task: a cirurgia do dia 04/11, o churrasco do Maracujeba, a viagem. Card novo no Hub (mostra o próximo: "🔜 🏥 Cirurgia em 13 dias"). A página tem o mês em grade (os dias com evento mostram o emoji, ‹ › ou arrastar troca de mês), a lista do dia tocado com "➕ Evento nesse dia", **🔜 Próximos** e **📜 Já foi**.
2. **Evento com hora ou dia inteiro:** com hora (começa/termina; terminou antes de começar = passou da meia-noite, tipo churras das 14h às 2h) ou **🌞 Dia inteiro**, que pode durar vários dias ("Até"). Escreveu "cirurgia", "churrasco", "dentista", "aniversário"... o Toba chuta o emoji. Tem 📝 observação (ex: jejum de 8 h).
3. **🚫 Dia tomado:** evento de dia inteiro pode marcar o dia como tomado (cirurgia, viagem e mudança já vêm marcados). Nesse dia o livre fica zerado e o Toba **não sugere task** pra ele.
4. **Na Agenda:** evento com hora aparece rosa no horário dele (tocar abre pra editar); dia inteiro fica na faixa **📅 Eventos** no topo do dia (na semana, o emoji em cima do dia). Botão **+ Evento** na Agenda já nasce no dia que está na tela. O tempo livre do Hub e da Agenda desconta os eventos com hora.
5. **🔔 Avisos:** véspera às 20h ("Amanhã: 🏥 Cirurgia") e no dia 1 h antes (ou às 8h, se for dia inteiro), com a observação junto. No app Android vão com os avisos da rotina (o "✅ Feito" ali vale como "ciente"); no navegador, só com o Toba aberto. Dá pra desligar por evento.
6. **Rotina clicável na Agenda:** na visão Dia, tocar numa tarefa da rotina (a plantinha com horário errado, por exemplo) abre a bolinha pra **concluir** ali mesmo (XP e comemoração de sempre; tocar de novo desmarca) e o **✏️ Editar tarefa**, a mesma folha da Rotina. Atrasada vale metade, igual na Rotina; dia que ainda não chegou não deixa marcar. Na Semana, tocar no dia abre o Dia.
7. **Filtro de categoria do Gastos:** agora a faixa mostra em cima a categoria (⛽ Combustível) e embaixo "R$ 501,41 em 2 compras". O botão virou **✕ Limpar filtro** (não parece mais que vai apagar os gastos 😅).

**Dados:**
- `TOBA_ROUTINE_DB`: campo novo opcional `events` (lista de eventos: nome, emoji, dia, hora/fim ou dia inteiro com "até", dia tomado, aviso, observação). Banco e backup antigos sem ele abrem com a lista vazia (`normalizeRoutineEvents`). Eventos não dão XP: Perfil e card do portal não mudam (só o "livre" do card, que agora desconta evento com hora).
- Marcar pela Agenda grava no `log` do mesmo jeito da Rotina (a regra foi pra uma função só, `routineToggleOccurrence`). A folha de editar tarefa saiu do HTML da Rotina e agora é posta pelo JS (`routine-task-sheet.js`), igualzinha.
- `TOBA_BANK_DB`: nenhuma mudança (o filtro é só tela).
- `sw.js` VERSION `toba-v18` (5 arquivos novos no PRECACHE). Não precisa de APK novo.

**Como testar:**
- Hub do Routine → card 📅 Calendar → + Evento → "Cirurgia no joelho" (vira 🏥 e já marca 🚫 Dia tomado com 🌞 Dia inteiro) → dia 04/11 → Salvar. O dia aparece com 🏥 no mês e em 🔜 Próximos; o Hub mostra a contagem.
- + Evento → "Churrasco" no sábado, 14h às 02h → aparece rosa na Agenda do sábado e um pedacinho no domingo até 02h. O livre do sábado no Hub diminui.
- Task → uma task inteira grande → 🔮 Dia? → o dia da cirurgia nunca aparece.
- Agenda → Dia de hoje → tocar numa rotina com horário → bolinha marca (XP sobe), tocar de novo desmarca → ✏️ Editar tarefa → muda o horário → salva e ela pula pro horário novo. Na Rotina, a mesma tarefa aparece feita/desfeita igual.
- Rotina → tocar numa tarefa → a folha de editar continua igual (salvar, apagar, 📅 Pôr na agenda do celular).
- Agenda → tocar no evento → editar/apagar.
- Gastos → tocar numa categoria → faixa com "⛽ Combustível" / "R$ X em N compras" e "✕ Limpar filtro".
- ⚙️ → baixar backup do Routine → Apagar tudo → importar → eventos voltam. Importar um backup antigo (sem eventos) → abre normal.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.49 - Toba Calendar no Routine (eventos com dia marcado, dia tomado, avisos), rotina que conclui e edita pela Agenda e filtro de categoria do Gastos mais claro`

---

## v1.50 — ⏭ Nova série automática, careca que confere o dia todo e panqueca com avocado

**Arquivos alterados:** `TobaHealth/js/sessao.js`, `TobaHealth/js/sessao-saitama.js`, `TobaHealth/css/sessao.css`, `TobaHealth/TobaHealth-Treinos.html`, `assets/toba-player.js`, `TobaKitchen/js/kitchen-recipes.js`, `CLAUDE.md`

1. **⏭ Nova série automática:** caixinha nova no timer de descanso do treino ao vivo (força e Saitama), com explicação curta. Ligada, quando o timer zera o descanso fecha sozinho e já é a próxima série: sem ficar contando "perdidos no feed" e sem precisar tocar em "Bora pra próxima série". Feita pra quem já começa nos 3 segundos finais 😎. Vem desligada; a escolha fica guardada no aparelho.
2. **👊 Conquistas do careca olham o dia:** "Dia do careca" agora vale com 100 flexões, 100 abdominais e 100 agachamentos **no mesmo dia** (pode ser em mais de um treino do Saitama). "Careca completo" pede isso + **10 km de Caminhada / Corrida no mesmo dia** (treinos de caminhada/corrida do dia somam). Km antigos que já estavam dentro de um Saitama continuam contando, então nenhuma conquista some.
3. **Fim do treino do Saitama sem os km:** a folha de finalizar não pergunta mais "correu / caminhou?". No lugar, um aviso: a caminhada/corrida entra como **exercício próprio** (➕ Registrar treino › 🚶 Caminhada / Corrida, que tem distância, tempo e calorias) e vale pro Careca completo no mesmo dia. O formulário manual do Saitama continua com o campo de km (pra editar treinos antigos).
4. **🥞 Panqueca do Bertoba com avocado:** passo novo no fim: meio avocado amassado no garfo com uma pitadinha de sal, por cima da panqueca pronta. Ingrediente novo "Avocado" (entra na lista de compras e no 🧺). kcal da porção foi de ~450 pra ~570.

**Dados:**
- `toba_health_live_prefs`: campo novo opcional `autoNext` (ausente = desligado). Nada muda no `TOBA_HEALTH_DB`.
- Treino do Saitama feito ao vivo grava `distanceKm: null` (os outros campos iguais). Treinos antigos não mudam.
- Kitchen: ingrediente novo `avocado`; o id da receita (`panqueca-banana`) e os outros ids não mudaram. O passo novo entrou no fim, então um modo cozinha aberto não se perde.
- XP/conquistas continuam recalculados na hora (nada gravado); só a regra do careca mudou de "mesmo treino" pra "mesmo dia".
- `sw.js` sem mudança (nenhum arquivo novo). Não precisa de APK novo.

**Como testar:**
- Treinos → ▶ Treino ao vivo → Saitama → toca num quadrado (descanso começa) → marca **⏭ Nova série automática** no timer → no −15s até zerar: o painel fecha sozinho com "⏭ Próxima leva! 👊". Desmarca e vê que volta a esperar o toque. Mesmo teste num treino de força (✓ numa série).
- Finalizar o Saitama → aparece o aviso 🚶 no lugar do campo de km; salvar sem nenhuma rep pede pelo menos uma leva.
- Num dia de teste: Saitama com 100/100/100 → ganha "Dia do careca". Registrar 🚶 Caminhada / Corrida de 10 km no mesmo dia → "Careca completo" 🦲 aparece no Perfil. Com 6 km + 4 km no mesmo dia também vale.
- Kitchen → Receitas → Panqueca de banana → avocado e pitada de sal nos ingredientes e o passo final. Semana com a panqueca → avocado na lista de compras (Hortifruti).
- Testar em 360px e 384px (o timer ficou um pouco mais alto).

**Commit sugerido:** `v1.50 - Nova serie automatica no descanso, conquistas do Saitama pelo dia com caminhada/corrida de 10 km e avocado na panqueca do Bertoba`

---

## v1.51 — 🏁 Toba Racing (combustível e km/l), balança que pula de campo certo, Amigo da balança destravado, média no filtro do Gastos e receitas em ordem alfabética

**Arquivos novos:** `TobaRacing/TobaRacing-Index.html`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/css/racing-base.css`, `TobaRacing/js/racing-metrics.js`, `TobaRacing/js/racing-core.js`, `TobaRacing/js/combustivel.js`

**Arquivos alterados:** `index.html`, `assets/portal.js`, `assets/toba-common.js`, `assets/toba-player.js`, `sw.js`, `TobaHealth/js/health-core.js`, `TobaHealth/js/health-metrics.js`, `TobaHealth/js/pesagem.js`, `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/css/pesagem.css`, `TobaBank/js/gastos.js`, `TobaBank/css/gastos.css`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/semana.js`, `CLAUDE.md`

1. **🏁 Toba Racing (app novo, Beta):** card novo no portal (depois do Routine). Primeiro módulo: **⛽ Combustível**. Em cada parada você anota data, **odômetro**, litros, preço por litro e total (preencheu 2 dos 3, o Toba faz a conta do outro), o combustível (gasolina, etanol, diesel) e se **encheu o tanque**. O km/l sai de **tanque cheio a tanque cheio** (o jeito certo: km rodados ÷ litros colocados), com abastecimento parcial no meio entrando na conta. A tela mostra:
   - **Último tanque** em destaque com o selo 🟢 **Pé leve** / 🟡 **Na média** / 🔴 **Pé de chumbo** (comparado com a sua média, margem de 3%);
   - média geral, **custo por km**, gasto do mês e a **autonomia** (com o tamanho do tanque cadastrado em ⚙️ › 🚗 Meu carro);
   - **gráfico do histórico de km/l** (verde = média ou melhor, vermelho = abaixo, linha tracejada = média);
   - **🌽 Etanol ou ⛽ gasolina?**: até quanto o etanol compensa com o preço da última gasolina (regra dos 70% até ter um tanque cheio de cada; depois usa o rendimento do SEU carro);
   - lista dos abastecimentos com o km/l de cada tanque.
   Esqueceu de anotar uma parada? Marca "🙈 Teve abastecimento antes deste que eu não anotei" e aquele trecho sai da conta. O Toba recusa odômetro repetido ou que não bate com a data. Hub com "Abastecer agora" (já abre a folha). Por enquanto **não dá XP**.
2. **⚖️ Balança: formato do visor e pulo de campo certo:** na ⚙️ › Métricas da balança, cada campo (e o **peso**) ganhou o **Visor**: escolha como o número aparece na balança (`00,00`, `0,00`, `000`...). O pulo automático pro próximo campo segue isso. E o bug do "digito 919 e já troca" era a máscara contando o **zero da frente** ("0,91" + 9 contava 4 dígitos): consertado. O pulo também não para mais no campo de data/hora, e os campos sem vírgula (pontuação, metabolismo, visceral, idade) agora pulam também. Editar uma pesagem sem mexer num campo mantém o valor exatamente como estava.
3. **🏆 "Amigo da balança" destravado:** a pesagem grava data **e hora**, e o Perfil só aceitava data pura, então todas as pesagens contavam 0. Agora contam pelo dia (as antigas também, na hora). O mesmo bug deixava o card do Health no portal sem o peso: consertado junto.
4. **📊 Média por compra no filtro do Gastos:** tocar numa categoria mostra dois quadradinhos: **Total no mês** ("em 3 compras") e **Média por compra** em dourado.
5. **🍳 Receitas em ordem alfabética:** no Livro de Receitas, no "🧺 O que tem aí?" (desempate) e na escolha de receita da Semana.

**Dados:**
- Chave nova `TOBA_RACING_DB` (+ `TOBA_RACING_DB_AUTO_BACKUP`), formato no CLAUDE.md seção 3.12. Entra sozinha no backup geral do portal; ⚙️ do Racing tem backup só dele (`toba_racing_backup_*.json`).
- `TOBA_HEALTH_DB`: campos novos opcionais `metricsOrder[].digits` e `weightFormat` (bancos e backups antigos ganham o padrão no load). `metricsOrder[].type` agora pode ser trocado pela ⚙️ (valores de sempre: int/dec1/dec2). Nenhuma pesagem é regravada.
- XP/conquistas continuam calculados na hora: quem já tem 10 pesagens ganha o "Amigo da balança" ao abrir o Perfil.
- `sw.js`: 6 arquivos novos no PRECACHE, VERSION `toba-v19`. Não precisa de APK novo.

**Como testar:**
- Portal → card 🏁 Toba Racing → Combustível → + Abastecer: odômetro, litros (4 dígitos pula pro preço), preço (5,899 pula pro total, que já vem calculado). Faça um tanque cheio, depois um parcial e outro cheio: aparece o km/l, o gráfico (a partir de 2 tanques) e o selo. Tentar um odômetro menor que o anterior com data posterior → aviso "Viagem no tempo?". ⚙️ › 🚗 Meu carro → tanque 50 → aparece a Autonomia.
- Pesagem → ⚙️ Métricas da balança → Visor do peso `00,00`, Massa Óssea `0,00` → Nova pesagem: digitar 9195 só pula no 4º número; 330 na óssea pula no 3º. Editar uma pesagem antiga e salvar sem mexer → valores iguais.
- Perfil → ⚖️ Amigo da balança mostra "N de 10" com as suas pesagens.
- Gastos → tocar em ⛽ Combustível nas categorias → quadradinhos de total e média.
- Kitchen → Receitas e Semana › ➕ Receita: lista de A a Z.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.51 - Toba Racing com controle de combustivel e historico de km/l, visor da balanca com pulo de campo certo, Amigo da balanca contando pesagens, media por compra no filtro do Gastos e receitas em ordem alfabetica`

---

## v1.52 — 📟 Visor da balança bonitão e hub do Racing só com módulos

**Arquivos alterados:** `TobaHealth/js/pesagem.js`, `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/css/pesagem.css`, `TobaRacing/TobaRacing-Index.html`, `TobaRacing/css/racing-base.css`, `CLAUDE.md`

1. **📟 Visor da balança sem cara de robô:** na ⚙️ › Métricas da balança, o "Visor" de cada campo virou um botãozinho com o número em verde de display. Tocar abre uma folha de quadradinhos no estilo da gaveta de categorias do Gastos ("Onde foi parar o dinheiro?"), separada em 🔢 Sem vírgula / ☝️ 1 casa / ✌️ 2 casas, cada um com um exemplo (`00,00` → ex: 23,50). Sai o seletor nativo do Android.
2. **🏁 Hub do Racing só com módulos:** saiu o card "Abastecer agora" (era a mesma coisa do "+ Abastecer" do Combustível). O hub fica igual aos outros apps, um card por módulo, pronto pros próximos (Drive, Mario Kart...).

**Dados:** Nenhuma mudança no banco. `sw.js` sem mudança (nenhum arquivo novo).

**Como testar:**
- Pesagem → ⚙️ Métricas da balança → tocar no Visor do peso e de uma métrica → folha de quadradinhos, o atual marcado em verde → escolher outro → o botão muda e a Nova pesagem pula de campo no formato novo.
- Racing → Hub mostra só o card ⛽ Combustível + o placar.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.52 - Visor da balanca com folha de quadradinhos e hub do Racing so com os modulos`

---

## v1.53 — 🛒 Modo lista de compras com itens avulsos

**Arquivos novos/alterados:** `TobaKitchen/TobaKitchen-Compras.html` (NOVO), `TobaKitchen/js/compras.js` (NOVO), `TobaKitchen/TobaKitchen-Index.html`, `TobaKitchen/TobaKitchen-Semana.html`, `TobaKitchen/js/semana.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/css/kitchen-base.css`, `sw.js`, `CLAUDE.md`

1. **🛒 Lista de compras virou módulo:** card novo no hub do Kitchen ("N itens pra pegar no mercado"). A lista saiu de dentro da Semana e ganhou página própria; o botão 🛒 da Semana continua lá e abre a lista daquela semana (dá pra trocar de semana pelas setinhas).
2. **➕ Itens avulsos:** botão **+ Item** pra pôr qualquer coisa além das receitas (papel higiênico, ração do Killua e do Gon, café pra V60...), com quantidade opcional e categoria em quadradinhos. A folha fica aberta pra pôr vários seguidos e já chuta a categoria pelo nome ("ração" → 🐾 Pets, "detergente" → 🧽 Limpeza). Nome repetido não duplica.
3. **🔤 Categorias em ordem alfabética:** avulsos e ingredientes das receitas aparecem juntos na mesma categoria, em ordem alfabética dentro de cada uma, com "N pra pegar" no título. Categorias novas: 🥖 Padaria, 🥤 Bebidas, 🧽 Limpeza, 🧴 Higiene, 🐾 Pets e 📦 Outros.
4. **🧹 Comprou, tirou:** avulso marcado continua na lista (vale pra qualquer semana) até tocar no ✕ ou em "🧹 Tirar avulsos comprados". O que sai fica em "↺ Já comprou antes" no + Item: um toque e volta pra lista. "📤 Mandar lista" já leva os avulsos com a quantidade.

**Dados:** campos novos opcionais no `TOBA_KITCHEN_DB`: `extras` (itens avulsos) e `extrasRecent` (já comprou antes). Bancos e backups antigos ganham listas vazias ao abrir/importar; nada do que já existia muda (os marcados das receitas continuam em `shopping` por semana). `sw.js`: 2 arquivos novos no PRECACHE, VERSION `toba-v20`. Não precisa de APK novo.

**Como testar:**
- Kitchen → Hub: card 🛒 Lista de compras com a contagem.
- Lista → + Item → "Papel higiênico" (cai em Higiene sozinho), "12 rolos" → Pôr na lista → "Ração" → Pôr na lista → ✕. Os dois aparecem nas categorias certas, misturados em A–Z com os ingredientes das receitas.
- Marcar um avulso → aparece "🧹 Tirar avulsos comprados (1)" → tirar → + Item mostra ele em "↺ Já comprou antes" → tocar volta pra lista.
- Trocar de semana pelas setas: avulsos continuam; os ingredientes mudam conforme a programação.
- Semana → 🛒 Lista de compras (N pra pegar) abre a lista daquela semana.
- ⚙️ → baixar backup → importar de volta (e um backup antigo da v1.52): nada some.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.53 - Lista de compras virou modulo do Kitchen com itens avulsos por categoria em ordem alfabetica`

---

## v1.54 — 🧺 Lista de compras de tocar e escolher (sem digitar item por item)

**Arquivos alterados:** `TobaKitchen/TobaKitchen-Compras.html`, `TobaKitchen/js/compras.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/css/kitchen-base.css`, `CLAUDE.md`

1. **🧺 Escolher, no estilo do "O que tem aí?":** sai a folha "+ Item" de digitar item por item. A lista ganhou a aba **🧺 Escolher**: o básico do mercado já vem pronto em chips por categoria, em ordem alfabética (uns 90 itens + todos os ingredientes das receitas): é só ir tocando. Tocou = entra na lista, tocou de novo = sai. Tem busca no topo. O que já vem das receitas da semana aparece com 🍳 (não duplica).
2. **✍️ Outros:** não achou? Digita no Outros e ele vira chip. Depois de comprado e tirado da lista, o chip continua lá pra marcar de novo com um toque (se o nome tiver cara de categoria, tipo "ração" ou "detergente", ele vai pra categoria certa).
3. **🛒 Aba Lista:** a lista de antes (por categoria, A–Z, marcando no mercado). Lista vazia abre direto no 🧺 Escolher. Avulso que você já tinha posto na v1.53 continua lá (e acende o chip dele se tiver no catálogo).

**Dados:** item escolhido pelo chip grava `itemId` (opcional) no `extras` que já existia desde a v1.53; `extrasRecent` agora guarda só os digitados no Outros. Nada é apagado nem regravado; avulsos da v1.53 continuam funcionando. `sw.js` sem mudança (nenhum arquivo novo).

**Como testar:**
- Kitchen → 🛒 Lista de compras: com a lista vazia abre direto no 🧺 Escolher.
- Tocar em Café, Ração de gato, Detergente, Papel higiênico → ficam acesos; tocar de novo → apaga. Ingrediente de receita da semana aparece com 🍳 e não entra duas vezes.
- ✍️ Outros → "Filtro da V60" → ➕ → chip novo aceso.
- 🛒 Lista → tudo por categoria em A–Z. Marcar o filtro → "🧹 Tirar comprados da lista" → volta no 🧺 Escolher: o chip do filtro continua lá, apagado.
- Setas da semana na Lista: os escolhidos continuam, os ingredientes mudam conforme a programação.
- ⚙️ → baixar backup → importar de volta: nada some.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.54 - Lista de compras com catalogo de itens pra tocar por categoria e Outros digitado`

---

## v1.55 — 🌎 Toba Turism chegou com o 📍 Toba Places (listas de lugares pra visitar)

**Arquivos novos/alterados:** `TobaTurism/TobaTurism-Index.html` (NOVO), `TobaTurism/TobaTurism-Places.html` (NOVO), `TobaTurism/js/turism-metrics.js` (NOVO), `TobaTurism/js/turism-core.js` (NOVO), `TobaTurism/js/places.js` (NOVO), `TobaTurism/css/turism-base.css` (NOVO), `index.html`, `assets/portal.js`, `manifest.webmanifest`, `sw.js`, `CLAUDE.md`

1. **🌎 Toba Turism no portal:** app novo com card próprio (mostra quantos lugares faltam e quantos já foram visitados). O hub tem dois módulos: **📍 Toba Places** e **✈️ Toba Travel (SOON)**, cinza e trancado por enquanto.
2. **📍 Toba Places, as listas:** monta listas tipo "☕ Cafés por SP", "🍺 Bares", "🌄 Mirantes". Ideias rápidas, emoji e cidade são tudo chip de tocar (digitar só se quiser mudar o nome). Com listas em mais de uma cidade aparece o filtro por cidade.
3. **Lugar novo sem digitar:** no Google Maps, abre o lugar › Compartilhar › Copiar e no Toba toca **📋 Colar do Maps**: ele pega o nome, o endereço e o link sozinho 🪄. Depois é tocar no **por que entrou** (📸 Vi no insta, 🗣️ Indicação, 💑 Date, 💸 Barato...) e, se quiser, escrever uma anotação ("pedir o pão de queijo").
4. **Compartilhar direto do Maps pro Toba:** com o Toba instalado pelo Chrome (Adicionar à tela inicial), o Toba aparece na lista do "Compartilhar" do Google Maps e já abre o "Lugar novo" preenchido, escolhendo a lista com um toque. (No app Android TobaAndroid ainda não, usa o Colar do Maps.)
5. **🗺️ e ✅ em cada lugar:** 🗺️ abre o lugar no Google Maps (sem link, ele busca pelo nome + cidade). ✅ = "Fui!": toca na nota (🔥 Top demais, 👍 Bom, 😐 Ok, 💩 Nem vale) e o lugar vai pro "Já fui" com a data.
6. **Ver a lista no Maps:** **🧭 Roteiro** escolhe até 10 lugares e abre o caminho no Google Maps saindo de onde você está. **🎲 Sorteia** escolhe o rolê de hoje entre os "Quero ir".
7. **📤 Mandar / 📥 Colar lista:** manda a lista inteira pelo WhatsApp (com os links). Quem recebe toca em **📥 Colar lista que te mandaram** e ela entra no celular dele. É assim que a lista da Milena chega no celular do Rafa (e vice-versa), já que cada celular tem seus dados.
8. **⚙️** com backup, restaurar e apagar tudo do Turism, igual aos outros apps.

**Dados:** chave nova `TOBA_TURISM_DB` (+ `TOBA_TURISM_DB_AUTO_BACKUP`), formato na seção 3.13 do `CLAUDE.md`. Nenhum banco existente foi mexido; o backup geral do portal já leva a chave nova. `sw.js` foi pra `toba-v21` (arquivos novos no cache offline). O `manifest.webmanifest` ganhou `share_target` (o Compartilhar do Maps); pode precisar reinstalar o atalho da tela inicial pra aparecer. APK sem mudança.

**Como testar:**
- Portal → card 🌎 Toba Turism → hub: Toba Travel cinza com 🔒 mostra "Em breve" ao tocar.
- Toba Places vazio → tocar em "☕ Cafés" → nome "Cafés por SP" → Salvar: abre a lista.
- No Google Maps copiar um lugar (Compartilhar › Copiar) → + Lugar → 📋 Colar do Maps → nome, endereço e link preenchidos → tocar 📸 Vi no insta → Salvar.
- 🗺️ abre o Maps; ✅ → 🔥 Top demais → vai pro "✅ Já fui" com a data de hoje.
- 🧭 Roteiro com 2+ lugares → abre o caminho no Maps. 🎲 Sorteia → "Abrir no Maps".
- 📤 Mandar → colar o texto em 📥 Colar lista (na tela das listas) num navegador anônimo → a lista aparece igualzinha, tudo em "Quero ir".
- ⚙️ → baixar backup → apagar tudo → importar: volta tudo. Backup geral do portal também.
- Card do portal: "📌 N lugares pra ir · ✅ N já visitados".
- Testar em 360px e 384px.

**Commit sugerido:** `v1.55 - Toba Turism com o Toba Places: listas de lugares com link do Maps, anotacoes, nota de quem ja foi, roteiro e lista pra mandar`

---

## v1.56 — 🗺️ Toba Places turbinado: mapa no app, roteiro arrumado, tipo do lugar, custo-benefício e conquistas do Places e do Racing

**Arquivos novos/alterados:** `TobaTurism/js/places-map.js` (NOVO), `TobaTurism/TobaTurism-Places.html`, `TobaTurism/TobaTurism-Index.html`, `TobaTurism/js/places.js`, `TobaTurism/js/turism-metrics.js`, `TobaTurism/js/turism-core.js`, `TobaTurism/css/turism-base.css`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/js/racing-metrics.js`, `TobaRacing/js/combustivel.js`, `assets/toba-player.js`, `Toba-Perfil.html`, `TobaHealth/TobaHealth-Treinos.html`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/TobaKitchen-Semana.html`, `index.html`, `sw.js`, `CLAUDE.md`

1. **🧭 Roteiro consertado:** antes o app do Google Maps abria só o último lugar. Agora o link vai no formato que o app entende e todas as paradas entram, na ordem que você tocou (até 10).
2. **🗺️ Mapa dentro do Toba:** botão **🗺️ Mapa** na lista mostra todos os lugares como pinos (mapa escuro do OpenStreetMap, grátis, sem chave). Toca no pino: nome, tipo, nota e botões 🗺️ Maps / ✅ Fui / ✏️. **📍 Perto de mim** mostra onde você está.
3. **Pino sozinho:** link comprido do Maps já traz a posição. Senão, ao salvar o Toba procura o endereço (ou nome + cidade) no OpenStreetMap. Não achou? Toca no nome em "Sem pino" e depois no mapa onde fica. Na folha do lugar tem **📍 Ajustar no mapa**.
4. **Colar só o link:** o "Copiar link" do Google Maps manda só o link curto, sem o nome (e o Google não deixa site nenhum ler o nome desse link). Agora o Toba avisa "Veio só o link!" e já leva pro campo do nome. O jeito que traz nome + endereço: no Maps, **Compartilhar › Toba** (Toba instalado pelo Chrome).
5. **Tipo do lugar:** 38 tipos em chips, em **🍽️ Comer & beber** (brasileira, italiana, pizza, japonesa, árabe, churrasco, café, boteco, drinks...) e **🎡 Passeios** (parque, museu, mirante, show, teatro, praia, trilha...). Lista ☕ já sugere Café, lista 🍕 sugere Pizza etc. Na lista aparece filtro por tipo, e o 🎲 Sorteia respeita o filtro.
6. **✅ Fui! completo:** além da nota, **💰 Custo-benefício** (🤑 Valeu cada real / 👌 Preço justo / 💸 Caro pelo que é) e **🔁 E voltaria?** (Iria de novo / Não volto). 🔥 já sugere "iria de novo" e 💩 sugere "não volto". No "Já fui" tem filtro **🔁 Iria de novo**.
7. **🏆 Conquistas do Places e do Racing no Perfil:** 15 de 🌎 Rolês (Caderninho aberto, Saiu de casa!, Rolezeiro, Cilada Bino!, Maratona de rolê, Zerou a lista, Paladar sem fronteiras, Atlas humano...) e 13 de 🏁 Pista (Pit stop inaugural, Pé na estrada, Cientista do km/l, Pé de pluma, Movido a milho, Doeu no bolso, Caminhoneiro honorário...). Comemoram na hora no Places e no Combustível. Quem já tinha lugar/abastecimento anotado ganha as que já merecia.
8. **Nome na tela:** virou **Toba Tourism** (inglês certo). Pastas, arquivos e o banco continuam `TobaTurism`, então nada some.
9. **📤 Mandar** leva o tipo e o custo-benefício/iria de novo; o 📥 Colar lista traz o tipo junto.

**Dados:** no `TOBA_TURISM_DB`, cada lugar ganhou campos opcionais `kind`, `value`, `again`, `lat`, `lng` e `geoMiss` (ver 3.13 do `CLAUDE.md`). Lugares e backups da v1.55 abrem normal (sem tipo e sem pino; link comprido já vira pino). Conquistas novas não gravam nada além do "já comemorei" do Perfil. `sw.js` foi pra `toba-v22` (places-map.js e Leaflet no cache offline). Leaflet fixado em `leaflet@1.9.4`. APK sem mudança.

**Como testar:**
- Places → uma lista com 3 lugares → 🧭 Roteiro → tocar nos 3 → Abrir no Maps: o app mostra as 3 paradas.
- 🗺️ Mapa: pinos aparecem (os sem pino: 🔎 Achar pinos, ou toca no nome em "Sem pino" e depois no mapa). Toca num pino → ✅ Fui.
- No Maps, "Copiar link" de um lugar → + Lugar → 📋 Colar do Maps → avisa "Veio só o link" e o cursor vai pro nome.
- + Lugar numa lista ☕ → tipo Café já vem marcado. Trocar pra 🎡 Passeios → Parque.
- ✅ Fui → 🔥 + 🤑 → já marca 🔁 Iria de novo → Riscar: aparece a comemoração da conquista "Saiu de casa!".
- Perfil → conquistas → seções 🏁 Pista e 🌎 Rolês.
- Combustível → salvar um abastecimento → conquista "Pit stop inaugural" (se ainda não tinha).
- ⚙️ → backup → apagar tudo → importar: tudo volta. Backup antigo da v1.55 importa normal.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.56 - Toba Places com mapa no app, roteiro com todas as paradas, tipo do lugar, custo-beneficio e iria de novo, conquistas do Places e do Racing e nome Toba Tourism`

---

## v1.57 — 🏘️ Toba Places: mapa com a chave da CARTO e bairro/região dos lugares

**Arquivos alterados:** `TobaTurism/js/places-map.js`, `TobaTurism/js/places.js`, `TobaTurism/js/turism-metrics.js`, `TobaTurism/js/turism-core.js`, `TobaTurism/TobaTurism-Places.html`, `TobaTurism/css/turism-base.css`, `CLAUDE.md`

1. **🗺️ Mapa voltou:** a CARTO passou a pedir chave e o mapa aparecia cinza com "API KEY REQUIRED". Agora usa a chave grátis do Rafa (5 milhões de quadradinhos por mês, sobra muito). Continua o estilo escuro (Dark Matter).
2. **🏘️ Bairro / região:** campo novo na folha do lugar, logo depois do link. Digita ("Pinheiros", "Zona Sul") ou toca num chip dos bairros que você já usou (os da mesma cidade primeiro).
3. **Bairro sozinho:** com Compartilhar › Toba o bairro sai do endereço do Maps. Quando o Toba acha o pino no OpenStreetMap, ou quando você põe o pino tocando no mapa, ele preenche o bairro se estiver vazio (nunca troca um que você escreveu).
4. **Onde aparece:** no card do lugar (🏘️ em verde), no balão do pino no mapa, na lista do 🧭 Roteiro (ajuda a montar rolê no mesmo bairro) e no 🎲 Sorteia.
5. **Filtro por bairro:** na lista, chips 🏘️ com quantos lugares cada bairro tem. O 🎲 Sorteia respeita o filtro.
6. **Busca melhor:** lugar sem endereço agora procura "nome, bairro, cidade" no Google Maps e na busca do pino.
7. **📤 Mandar / 📥 Colar lista** levam o bairro numa linha 🏘️.

**Dados:** no `TOBA_TURISM_DB`, cada lugar ganhou o campo opcional `region` (texto, "" = sem; ver 3.13 do `CLAUDE.md`). Lugares e backups antigos abrem normal, sem bairro. `sw.js` sem mudança (nenhum arquivo novo). APK sem mudança.

**Importante sobre a chave:** ela fica visível no código do site (todo mapa de site funciona assim). Pra ninguém usar a sua cota, no painel da CARTO (link "Go to your dashboard" do e-mail) limita a chave ao domínio `moenda.github.io`. Depois de limitar, abre o 🗺️ Mapa no app instalado: se sumir no APK, tira o limite.

**Como testar:**
- Places → lista → 🗺️ Mapa: o mapa escuro aparece sem "API KEY REQUIRED" (se ainda aparecer, puxa pra atualizar: a CARTO segura um pouco no cache).
- + Lugar → digita "Pinheiros" no 🏘️ → Salvar. + Lugar de novo: o chip 🏘️ Pinheiros aparece pra tocar.
- Compartilhar › Toba de um lugar do Maps: o bairro já vem preenchido.
- 🗺️ Mapa → toca no nome em "Sem pino" → toca no mapa: aparece "🏘️ Nome: Bairro" e o card ganha o bairro.
- Com 2 bairros na lista: chips 🏘️ de filtro aparecem; 🎲 Sorteia só sorteia do bairro escolhido.
- 📤 Mandar → copia → 📥 Colar lista em outro celular: o bairro vem junto.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.57 - Toba Places com mapa usando a chave da CARTO e bairro/regiao dos lugares com chips, filtro e preenchimento automatico`

---

## v1.58 — 🌍 Toba Places: pino não vai mais parar em Portugal

**Arquivos alterados:** `TobaTurism/js/places-map.js`, `CLAUDE.md`

1. **Bug:** lugar salvo só com o link curto do Maps (sem endereço) era procurado como "Nome, São Paulo", e o OpenStreetMap achava a freguesia **São Paulo de Lisboa** 🇵🇹. O pino ia pra Portugal e o mapa abria mostrando o oceano.
2. **Busca presa na cidade:** agora o Toba acha o centro da cidade da lista e só procura numa área de ~65 km em volta dele. Resultado a mais de 80 km da cidade é jogado fora (aí o lugar fica "sem pino" e você toca no mapa).
3. **Pino perdido aparece:** no 🗺️ Mapa, pino a mais de 80 km da cidade da lista aparece embaixo como **🌍 longe**. Toca em **🔎 Achar** que ele procura de novo (já preso na cidade), ou toca no nome e depois no mapa.
4. **Mapa enquadra direito:** o pino perdido não entra mais no "enquadrar", então o mapa abre na cidade, não no Atlântico.
5. Lista de viagem (ex.: cidade "Lisboa") funciona igual: a busca fica presa em Lisboa.
6. **❔ no mapa:** botão novo na barra do 🗺️ Mapa explicando de onde vem cada pino (link comprido, link curto, Compartilhar › Toba, bairro) e o que fazer com "❔ sem pino", "🌍 longe" e pino no lugar errado.

**Sobre pegar o endereço do link:** o link curto (`maps.app.goo.gl`) não dá pra abrir de dentro do site pra ler o endereço, porque o Google bloqueia (só com um servidor nosso). O link comprido (o do PC, com `@-23.5,-46.6` no meio) já traz o ponto exato, e **Compartilhar › Toba** traz o endereço.

**Dados:** nada novo gravado (o centro da cidade fica só na memória). `sw.js` sem mudança. APK sem mudança.

**Como testar:**
- Lista de SP com um lugar que caiu em Portugal → 🗺️ Mapa: o mapa abre em SP e embaixo aparece "📌 Nome 🌍 longe" → 🔎 Achar 1 pino → pino volta pra SP (ou fica "sem pino" pra você tocar no mapa).
- + Lugar só com o link curto e o nome → Salvar → 🗺️ Mapa: o pino cai em SP.
- 🗺️ Mapa → ❔: abre a explicação com o nome da cidade da lista.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.58 - Toba Places busca o pino so perto da cidade da lista e mostra pino perdido longe pra achar de novo, com ajuda no botao do mapa`

---

## v1.59 — ☁️ Conta Toba: login e o teu Toba inteiro na nuvem

**Arquivos novos/alterados:** `assets/toba-cloud.js` (NOVO), `assets/toba-common.css`, `index.html`, `sw.js`, `CLAUDE.md`, e todas as páginas (`Toba-Perfil.html`, `TobaBank/*.html`, `TobaHealth/*.html`, `TobaKitchen/*.html`, `TobaRacing/*.html`, `TobaRoutine/*.html`, `TobaTurism/*.html`) ganharam a linha do `toba-cloud.js`.

1. **Botão ☁️ no portal (ao lado da ⚙️) e "☁️ Conta Toba" na ⚙️ de todos os apps:** cria conta com e-mail e senha ou entra com Google (no navegador). Esqueci a senha manda o e-mail zoeiro.
2. **Teu Toba inteiro vai pra nuvem:** Bank, Health, Routine, Kitchen, Racing, Tourism, Perfil e as preferências dos cards. Entrou num celular novo, no PC ou no app Android = tudo aparece. Cada pessoa tem o banco dela.
3. **Local primeiro:** o celular continua sendo a casa dos dados. Sem internet tudo funciona e sobe quando a rede volta. Sem conta, o Toba fica igualzinho era.
4. **Sobe sozinho:** gravou qualquer coisa, uns 2 segundos depois já tá na nuvem. Mudou em outro aparelho? Ao abrir, o Toba puxa e recarrega a tela ("☁️ Atualizado com a nuvem").
5. **Nada se perde:** no primeiro login baixa um backup geral e guarda na nuvem uma cópia "antes da nuvem". Se este aparelho e a nuvem tiverem dados diferentes, o Toba pergunta com qual ficar (📱 ou ☁️, com tamanho e data). Mudou nos dois lugares sem internet? O mais novo ganha e o outro vira cópia guardada. Ainda tem 1 cópia por dia de cada app (7 dias) em ☁️ › 🕰️ Versões guardadas, pra baixar e restaurar pelo portal.
6. **Chips "Vai pra nuvem":** desliga um app e ele fica só neste aparelho (ex.: Bank).
7. **App Android:** funciona sem APK novo. Lá dentro entra com e-mail e senha (o Google não deixa login dentro de app). Entrou com Google no Chrome? ☁️ › "🔑 Criar senha pro app".

**Dados:** Nenhuma mudança no formato dos bancos. Chave nova `toba_cloud_state` (estado da conta deste aparelho, ver CLAUDE.md 3.2 e 4.2). Ao descer dados da nuvem, o valor anterior do aparelho vai pro `<CHAVE>_AUTO_BACKUP` de sempre. Backups antigos continuam importáveis; importar backup com a conta ligada sobe o importado pra nuvem.

**Como testar:**
- Antes de tudo: portal ⚙️ › Dados & Backup › Baixar backup (seguro morreu de velho).
- No Firebase, em Authentication › Configurações › Domínios autorizados, adiciona também `127.0.0.1` (o Live Server) pra testar local.
- Portal › ☁️ › Criar conta. Tem que baixar o `toba_backup_antes_da_nuvem_...json` e aparecer "✅ Tudo na nuvem". No console do Firebase › Firestore aparece `users/<teu id>/apps/TOBA_BANK_DB` etc.
- Muda um gasto, espera 3 s: o `at` do app no Firestore muda.
- Abre em outro navegador/aba anônima, entra com a mesma conta: tudo aparece (se pedir "Com qual eu fico?", escolhe ☁️).
- ☁️ › 🕰️ Versões guardadas: tem "Antes da nuvem" e "Cópia do dia".
- Sem conta (aba anônima): o Toba abre igual era e o Firebase não é baixado.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.59 - Conta Toba com login (e-mail/senha e Google) e todos os apps salvos na nuvem do Firebase, local primeiro, com copias de seguranca e escolha em conflito`

---

## v1.60 — 🗺️ Toba Places: mapa colorido e botão claro/escuro

**Arquivos alterados:** `TobaTurism/js/places-map.js`, `TobaTurism/css/turism-base.css`, `CLAUDE.md`

1. **Mapa colorido:** o estilo escuro da CARTO ficava todo preto e não dava pra ler rua nem nome. Agora o padrão é o **Voyager** (colorido, com ruas, parques e nomes bem visíveis), com a mesma chave da CARTO.
2. **🌙 / ☀️ na barra do mapa:** troca na hora entre o colorido e o escuro. O Toba lembra a escolha nesse celular.

**Dados:** nada novo no banco. A escolha do estilo fica só no navegador (`toba_turism_map_style`), não vai pra nuvem. `sw.js` sem mudança. APK sem mudança.

**Como testar:**
- Places → lista → 🗺️ Mapa: mapa colorido, dá pra ler as ruas. (Se aparecer o antigo, puxa pra atualizar.)
- Toca em 🌙: fica escuro e o botão vira ☀️. Fecha e abre de novo: continua escuro. Toca em ☀️: volta o colorido.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.60 - Toba Places com mapa colorido da CARTO por padrao e botao pra trocar claro/escuro`

---

## v1.61 — 🤝 Toba dos amigos: visita o Toba da tropa e compara troféus estilo PS5

**Arquivos novos/alterados:** `Toba-Amigos.html` (NOVO), `assets/toba-social.js` (NOVO), `assets/amigos.js` (NOVO), `assets/amigos.css` (NOVO), `assets/toba-player.js`, `assets/toba-player.css`, `assets/perfil.css`, `Toba-Perfil.html`, `index.html`, `sw.js`, `CLAUDE.md`

1. **@username:** em 📤 Compartilhar meu Toba tu escolhe teu nome na tropa (tipo **@Bertoba**). Ninguém mais pega o mesmo. Dá pra trocar quando quiser.
2. **Adicionar Toba de um amigo / Compartilhar meu Toba:** botões novos no Perfil. Digita o @ do amigo (ou abre o link que ele mandou) e ele recebe o pedido em 🔔. Aceitou, um vê o Toba do outro. Desfazer corta o acesso dos dois na hora.
3. **Comparador de troféus estilo PS5:** Você x amigo lado a lado com 🏆 total, 💎🥇🥈🥉 e % do álbum. Cada troféu mostra ✅ + data dos dois lados, ⚡ em quem pegou primeiro, e filtros Só eu / Só ele / Os dois / Ninguém. Troféu secreto continua secreto até TU pegar ("ele já tem 👀").
4. **📊 Duelo:** nível, XP, XP do mês, treinos, kg levantado, km, streak, tarefas, pratos, abastecidas, lugares... cada linha dá 👑 pra quem tem mais, com placar no topo.
5. **👤 Toba dele:** o perfil do amigo (avatar, título, nível, XP e os números que ele mostra).
6. **Privacidade:** o amigo vê só um **resumo** (nível, troféus e totais), nunca teus dados. Tu escolhe os apps que aparecem; ⚖️ peso vem desligado; 💰 **Bank nunca aparece** (nem tem botão pra isso).
7. **👻 Maracujeba fantasma:** exemplo de mentira pra ver o comparador sem ter amigo ainda (só na tua tela).
8. **🤝 Troféus de Amizade (9 novos):** Vitrine aberta, Primeiro parça, Tropa formada, Bonde do Toba, Tobalândia, X1 marcado, Amassou no placar, Rei da tropa e um secreto 🤫.
9. **❔ em tudo:** ajuda no jeito Toberson no topo da página, no username, no que os amigos veem, nos troféus, no placar e no Adicionar.
10. **Portal:** faixa "🤝 Toba dos amigos" embaixo do card do jogador, com bolinha vermelha quando tem pedido de amizade.

**Dados:** nenhum banco `TOBA_*` mudou. Chave nova só deste aparelho: `toba_social_state` (cache do teu @, do que aparece e dos fatos que viram troféu de Amizade; não vai pra nuvem). Na nuvem: `usernames/`, `profiles/{uid}` (a vitrine), `profiles/{uid}/friends/` e `profiles/{uid}/requests/`. **Precisa publicar as regras novas do Firestore** (arquivo `firestore.rules` mandado junto). `sw.js` toba-v24. APK sem mudança.

**Como testar:**
- **Antes:** Firebase console › Firestore › Regras › cola o `firestore.rules` novo › Publicar. Sem isso dá "A nuvem recusou".
- Perfil › 📤 Compartilhar meu Toba › escolhe @Bertoba › 🚀 Ligar. Tem que aparecer o @ grandão e o link.
- Aba anônima › cria conta `rnardocci13+teste@gmail.com` › Perfil › ➕ Adicionar › `bertoba`. Aparece "⏳ Esperando @Bertoba aceitar".
- Na tua aba › 🔄: aparece 🔔 Pedidos › ✅ Aceitar. Toca no amigo: 🏆 Troféus, 📊 Duelo e 👤 Toba dele.
- 👻 Ver exemplo: abre o comparador contra o fantasma sem conta de teste.
- Perfil › 🏅 Conquistas: categoria 🤝 Amizade com os troféus novos.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.61 - Toba dos amigos com username, pedidos de amizade, comparador de trofeus estilo PS5, duelo de numeros, trofeus de amizade e ajuda`


---

## v1.62 — 🧱 Perfil personalizável, 👻 Cloba fantasma e Toba dos amigos por módulo

**Arquivos novos/alterados:** `Toba-Perfil.html`, `assets/perfil.js`, `assets/perfil.css`, `assets/toba-player.js`, `assets/toba-player.css`, `Toba-Amigos.html`, `assets/amigos.js`, `assets/amigos.css`, `assets/toba-social.js`, `assets/toba-cloud.js`, `assets/toba-common.css`, `index.html`, `TobaKitchen/js/kitchen-recipes.js`, `TobaTurism/TobaTurism-Places.html`, `TobaRoutine/js/routine-events.js`, `sw.js`, `CLAUDE.md`

1. **🧱 Personalizar:** as Recompensas saíram do fim do Perfil e viraram um bloquinho de lego no canto do card principal (tocar no avatar também abre). Abre uma tela com o teu card ao vivo em cima e 5 abas: Título, Avatar, Moldura, Cor e **Fundo**, cada uma com quantas tu já liberou.
2. **Muito mais recompensa:** 40 avatares (🐒 🐸 🐧 🦦 🐻 🦈 🥷 🐉 👽 🦄 👑 por nível; 🚀 🚢 🔥 🧠 🧘 🧑‍🍳 🍕 🏎️ 🌽 🧭 🤜 🏆 👻 por conquista), 20 molduras (Neon, Esmeralda, Rubi, Galáxia, Gamer RGB, Lendária, Toalha de mesa, Bandeirada, Passaporte, Tropa, Ectoplasma...) e 19 cores, com gradientes (Pôr do sol, Oceano, Vaporwave, Ouro branco, Brasil, Matrix, Ecto). A cor agora pinta também o aro da moldura Simples.
3. **🖌️ Fundo (NOVO) + ✨ ULTIMATE EDITION:** fundo do círculo do avatar que também dá o brilho do card do Perfil. 13 normais (Noite, Floresta, Vinho, Pôr do sol, Oceano, Menta, Uva, Lava, Estrada, Praia, Piquenique, Maracanã) e 6 ULTIMATE (Aurora e Ouro líquido mexendo, Galáxia com estrelinha, Holográfico, Vibranium e Ectoplasma).
4. **Automático continua igual:** quem nunca escolheu nada não muda de cara sozinho. As peças novas só entram se tu escolher.
5. **Perfil só com o teu:** os dois botões gigantes de amigo sumiram do meio do Perfil. Agora tem um **🤝 Amigos** pequenininho lá em cima, do lado da ⚙️ (com a bolinha de pedido). E o card principal ganhou respiro antes dos quadradinhos.
6. **👻 Cloba fantasma:** o exemplo do comparador agora é o Cloba. Sem amigo ainda, a lista mostra "Adiciona teu primeiro amigo: o Cloba fantasma": abre o ➕ Adicionar com `cloba` e ele aceita na hora (funciona até sem conta e sem internet). Ele **copia o teu Toba e mexe um pouco**: kg levantado e peso um tiquinho pra mais, troféus um pouco a menos, o resto pra cima ou pra baixo. Muda uma vez por dia. Fica na tua lista até tu mandar ele embora no 👻 Toba do Cloba. Nada dele vai pra nuvem.
7. **Caça-fantasma** agora fala do Cloba (o troféu é o mesmo, quem já tem continua tendo).
8. **📊 Duelo por módulo:** cada app num card com o emoji dele na frente: 🎮 Toba Perfil, 🥗 Toba Health, ⚡ Toba Routine, 🍳 Toba Kitchen, 🏁 Toba Racing e 🌎 Toba Tourism, cada um com placarzinho próprio, e o 👑 Placar geral em cima somando tudo.
9. **🔥 Mapa de calor dos dois:** no 🥗 Toba Health aparece o boneco teu do lado do boneco do amigo (vida toda), com uma zoeira de quem treina mais músculo. Amigo que ainda não atualizou o Toba aparece "⏳ aparece quando atualizar".
10. **Toba dos amigos mais limpo:** botões ➕ Adicionar Toba e 📤 Meu Toba pequenos no topo; os avisos de "entra na conta / liga teu Toba social / sem internet" viraram uma linha só; a aba do amigo virou **👤 Toba dele(a)**.
11. **☁️ Conta Toba refinada:** "Tudo na nuvem · agora" virou **"Sincronizado agora"** (ou "há 5 min") num cartão com o 🔄 do lado; os chips dos apps foram pra "☁️ O que vai pra nuvem" (abre e fecha); atalho pro 🤝 Toba dos amigos; Sair da conta separado lá embaixo.
12. **🕰️ Versões guardadas sem poluição:** separado por dia (Hoje, Ontem, sex 31/10...), com filtro por app em cima, uma linha compacta por app, e as 5 "🧩 Preferências" do mesmo dia viraram **uma linha só** (baixa tudo num arquivo). A etiqueta só aparece quando não é a cópia do dia (⚔️ conflito, 🧳 antes da nuvem, 🗑️ antes de apagar).
13. **Só nome fictício nos exemplos:** username de exemplo virou @ClobaMonstro, o `@cloba` é reservado pro fantasma, "Como te chamam?" sugere Cloba, o Places sugere "o Cloba viu no insta", o evento de exemplo é "Churrasco da tropa", a mousse virou "Mousse de maracujá da tropa" e as receitas proteicas são do "👨‍🍳 Chef da Casa". Gon e Killua continuam (são os brabo).

**Dados:** `TOBA_PLAYER_DB.equipped` ganhou o campo opcional `bg` (fundo escolhido, `""` = padrão); perfil antigo e backup antigo abrem igual. `toba_social_state` ganhou `ghost: { at }` (o Cloba na lista, só neste aparelho). A vitrine na nuvem (`profiles/{uid}`) ganhou `look.bg` e `heat` (níveis 1 a 5 do mapa de calor por músculo, só se Treinos estiver ligado); amigo com versão antiga só ignora. Regras do Firestore **sem mudança**. Ids de receita e de conquista não mudaram. `sw.js` toba-v25. APK sem mudança.

**Como testar:**
- Perfil: botão **🤝 Amigos** no topo, card com respiro antes dos quadradinhos e nada de botão gigante de amigo.
- Toca no 🧱 (ou no avatar) › passa pelas 5 abas › equipa um fundo (Noite, por exemplo): o card ganha o brilho; ‹ volta pro Perfil.
- Toba dos amigos sem amigo: card "Adiciona teu primeiro amigo: o Cloba fantasma" › ➕ com `cloba` › abre o X1 na hora e o troféu Caça-fantasma (se ainda não tinha).
- 📊 Duelo: cards por app com emoji + mapa de calor dos dois no 🥗 Toba Health.
- ☁️ Conta: "Sincronizado agora" com o 🔄 do lado › 🕰️ Versões guardadas: por dia, filtro em cima, uma linha de 🧩 Preferências por dia.
- Tentar pegar o username `cloba`: tem que recusar.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.62 - Perfil com Personalizar (fundos ultimate, mais avatares/molduras/cores), Cloba fantasma, duelo por modulo com mapa de calor, Conta Toba e versoes guardadas mais limpas`

## v1.63 — 🎉 Temporadas do mundo no Toba e troféus mais claros no X1

**Arquivos alterados:** `assets/toba-player.js`, `assets/toba-player.css`, `assets/perfil.js`, `assets/perfil.css`, `assets/amigos.js`, `assets/amigos.css`, `assets/toba-social.js`, `sw.js`, `CLAUDE.md`

1. **📊 Duelo antes dos 🏆 Troféus:** no Toba do amigo (e do Cloba) a ordem das abas agora é Duelo, Troféus, Toba dele(a), e abre direto no Duelo.
2. **Troféus sem confusão:** cada categoria mostra quantos troféus tem em disputa (**"8 troféus"**) e embaixo uma **barrinha de % pra cada um**, estilo PS5: "Você 3/8 · 38%" e "Cloba 2/8 · 25%". Quem tá na frente fica verde com 👑. Sumiu o "3 x 2 / 8".
3. **🎉 Temporadas (NOVO):** 18 festas do mundo no calendário do Toba: 🎆 Ano Novo, 🧧 Ano Novo Chinês, 🎭 Carnaval, 🥧 Dia do Pi, ☘️ St. Patrick's, 🐰 Páscoa, 🌱 Dia da Terra, 🛸 May the 4th, 🔥 Arraiá (junho todo), 💘 Dia dos Namorados, 🎸 Dia do Rock, 🕹️ Dia do Gamer, 🥨 Oktoberfest, 🪁 Dia das Crianças, 🎃 Halloween (outubro todo), 💀 Día de Muertos, 🪔 Diwali e 🎄 Natal (dezembro). Páscoa e Carnaval são calculados todo ano.
4. **Troféu "Participou do ... AAAA"** (prata, +150 XP): usou o Toba na festa (treino, tarefa, receita, abastecida, rolê ou só abriu o app) e leva. Vale pra trás também: quem treinou em outubro de 2026 já ganha o do Halloween 2026. Festa que passou sem troféu some do álbum (não pesa no %), e as próximas aparecem uns 45 dias antes.
5. **Itens de temporada no 🧱 Personalizar:** seção 🎉 Temporadas em cada aba. 28 avatares (🥳 🍾 🧧 🏮 🎭 🥁 🥧 🍀 🐰 🥚 🌳 🛸 🤠 🎣 💘 🎸 🕹️ 🥨 🪁 🧸 🎃 🦇 🧛 💀 🪔 🎅 ⛄ 🦌), 8 molduras (Fogos, Confete, Ovo de Páscoa, Sabre de luz, Bandeirinhas, Teia de aranha, Cempasúchil, Pisca-pisca), 10 cores (Champanhe, Lanterna, Sapucaí, Trevo, Chocolate, Paixão, Quentão, Abóbora, Diwali, Natal) e 10 fundos ULTIMATE com efeito animado por cima do card: **❄️ neve caindo** no Natal, 🦇 morcegos voando com 🎃 no Halloween, 🎆 fogos no Réveillon, confete na Sapucaí, 🏮 lanternas subindo, 🥚 ovos pipocando na Páscoa, bandeirinhas balançando no Arraiá, estrelas piscando no May the 4th, 🌼 flores no Día de Muertos e 🪔 lamparinas no Diwali. Ganhou o troféu de qualquer ano, o item é teu pra sempre.
6. **Chamadinha no Perfil:** em dia de festa aparece um botão tipo "💀 Día de Muertos no Toba!" embaixo do card, que abre o Personalizar direto nas Temporadas. Item bloqueado explica em que festa libera.
7. **Amigo de roupa de festa:** o 👤 Toba dele(a) também mostra o fundo e o efeito que o amigo equipou (neve caindo no card do parça).

**Dados:** `TOBA_PLAYER_DB` ganhou o campo opcional `seasons` (`{ "muertos-2026": "2026-11-02" }`: o dia em que abriu o Toba na festa); perfil e backup antigos abrem igual. Ids de conquista/recompensa antigos não mudaram. Vitrine e regras do Firestore **sem mudança** (troféu de festa vai no `ach` como qualquer outro). `sw.js` toba-v26. APK sem mudança.

**Como testar:**
- Perfil: hoje (02/11) aparece "💀 Día de Muertos no Toba!" e o troféu Participou do Día de Muertos 2026. Quem treinou em outubro também ganha o do Halloween 2026 (e Dia das Crianças/Oktoberfest se treinou nesses dias).
- Toca no botão da festa › abre o 🖌️ Fundo nas Temporadas › equipa o 💀 Altar de muertos e vê as flores no card. Os outros ficam com 🔒 e falam em que festa liberam.
- 🏆 Conquistas: categoria 🎉 Sazonais, com 🪔 Diwali e 🎄 Natal 2026 já aparecendo como próximas.
- Toba dos amigos › Cloba: abre no 📊 Duelo; 🏆 Troféus com "N troféus" e as duas barrinhas de %.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.63 - Temporadas do mundo (trofeus e itens sazonais com neve, morcego, fogos), duelo antes dos trofeus e trofeus com barrinha de %`

---

## v1.64 — 📈 Balança com período e tendência + 🎉 botão de Temporada no Perfil

**Arquivos alterados:** `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/js/pesagem.js`, `TobaHealth/css/pesagem.css`, `Toba-Perfil.html`, `assets/perfil.js`, `assets/perfil.css`, `CLAUDE.md`

### 📈 Toba Health: evolução da balança
1. **Escolhe o período:** em cima do gráfico agora tem os botões **Últimas 5, Últimas 10, 1 mês, 3 meses, 6 meses e Tudo**. Tocou, o gráfico, a média, o "vs Média" e a lista mudam na hora. O Toba lembra o último período escolhido (começa nas Últimas 10).
2. **Gráfico novo:** linha com área degradê e animação, pesagens espaçadas pelo calendário de verdade, datas embaixo, a última pesagem destacada e, com muitos pontos, só os rótulos do começo, do fim, do maior e do menor (nada de número encavalado).
3. **📏 Linha de tendência:** a reta tracejada mostra pra onde o bicho tá indo de verdade, sem o drama de uma pesagem só. Branca quando tá indo bem, vermelha quando tá indo mal, azul quando tá parado.
4. **🗣️ Papo reto do Cloba:** um card embaixo do gráfico fala da tua tendência no período escolhido: "🧘 Estável há 3 meses, pai. Tá ótimo 👌", "🚨 Subindo +0,9% nas últimas 10. Fudeu, a gordura tá aí 💩", "🔥 Derretendo", "🎢 Sanfona" (sobe e desce mas fica no mesmo lugar) e o ritmo por mês. Vale pra toda métrica: peso, IMC, gordura, músculo, água, visceral etc. (pra músculo, subir é bom e o card fica verde).
5. **Registros do período:** a lista embaixo mostra todas as pesagens do período, cada uma com a setinha ▲▼ de quanto mudou da anterior.

### 🎉 Perfil: Temporada e como pegou
6. **Chega de aviso fixo:** o aviso "Día de Muertos no Toba! Troféu na conta · ver itens" saiu de baixo do card do Perfil. No lugar tem um botãozinho **🎉 Temporada** no canto esquerdo do card (espelho do Personalizar), com o emoji da festa rolando ou da próxima. Tem troféu de festa pra pegar agora? Aparece um pontinho vermelho piscando.
7. **Telona da Temporada:** o botão abre uma tela grande com a festa (rolando agora ou a próxima): emojizão, nome e ano, as datas, quanto falta pra acabar ou começar, o troféu (com a data em que tu pegou) e tudo que ela libera, separado em avatares, molduras, cores e fundos. Item liberado dá pra equipar ali mesmo. Embaixo, o **📅 Calendário do ano** com todas as festas e as datas: ✅ pegou, 🔴 agora, "em N dias", 💨 passou. Tocar numa festa do calendário mostra ela lá em cima. O ‹ e o voltar do celular fecham a tela.
8. **Como pegou (sem poluir):** no 🧱 Personalizar (e na telona da Temporada), **segura o dedo** num item liberado e aparece um balãozinho com como ele foi ganho e a data: "⬆️ Chegou no nível 20 · 📅 12/09/2026", "🏅 Conquista: ..." ou "🎉 Participou do Halloween 2026". Tocar normal continua equipando; segurar não equipa. O texto de ajuda de cada aba ganhou o lembrete "Segura num liberado pra ver como pegou. 👆".

**Dados:** Nenhuma mudança no banco. Só uma preferência nova deste aparelho, `toba_health_compare_prefs` (`{ period }`), com o período escolhido; ausente = Últimas 10. Tendência e frases são só cálculo. `sw.js` sem mudança (nenhum arquivo novo). A telona da Temporada e o balão do Perfil só leem o que o Perfil já calcula (a data do nível vem do XP acumulado dos treinos e tarefas).

**Como testar:**
- Toba Health › Pesagem › toca em Gordura: troca entre os 6 períodos e vê gráfico, média e lista mudando.
- Período sem pesagem (ex.: 1 mês sem pesar): aparece "🦗 Nada nesse período" em vez de quebrar.
- Com só 2 pesagens no período: card "🤏 Só 2 pesagens"; com 1, o aviso de que o gráfico precisa de 2.
- Abre Peso, IMC e Músculo também; sai e volta: o período escolhido continua.
- Perfil: o aviso embaixo do card sumiu e o botão 🎉 Temporada aparece no canto esquerdo. Abre: festa atual ou a próxima (hoje, 03/11, é o 🪔 Diwali, de 06/11 a 10/11), com datas, troféu e itens.
- Toca no 🎃 Halloween no calendário: ✅ "Já passou, e tu pegou", com os itens liberados. Toca num item e ele é equipado.
- Personalizar: segura num item liberado e vê o balão com o "como pegou" e a data; solta e o item NÃO é trocado. Segurar num bloqueado não faz nada (tocar continua mostrando como liberar).
- Testar em 360px e 384px.

**Commit sugerido:** `v1.64 - Balanca com periodo, linha de tendencia e papo reto do Cloba; botao de Temporada no Perfil com tela da festa e segurar no item pra ver como pegou`

## v1.65 — 🧭 Toba Drive no celular + balança sabe pra que lado é bom + ✍️ "Como foi a visita?" no Places

**Arquivos novos:** `TobaDrive/TobaDrive-Index.html`, `TobaDrive/TobaDrive-Navegar.html`, `TobaDrive/css/drive-base.css`, `TobaDrive/css/navegar.css`, `TobaDrive/js/drive-metrics.js`, `TobaDrive/js/drive-core.js`, `TobaDrive/js/drive-route.js`, `TobaDrive/js/navegar.js` (todos NOVOS)

**Arquivos alterados:** `index.html`, `assets/portal.js`, `assets/toba-cloud.js`, `sw.js`, `TobaHealth/js/pesagem.js`, `TobaTurism/TobaTurism-Places.html`, `TobaTurism/js/places.js`, `TobaTurism/js/places-map.js`, `TobaTurism/js/turism-core.js`, `TobaTurism/css/turism-base.css`, `CLAUDE.md`

### 🧭 Toba Drive (app novo): GPS com voz no celular
1. **Card novo no portal:** 🧭 Toba Drive, com hub próprio (🧭 Navegar + 🚘 Android Auto "SOON") e painel de km no mês, viagens, chegadas e favoritos. O card do portal mostra as viagens e os km do mês.
2. **Escolher o destino sem digitar muito:** busca de endereço (resultados mais perto de você primeiro, com a distância), chips dos ⭐ Favoritos, chips das listas do 📌 **Toba Places** (toca na lista e no lugar; lugar sem pino vira busca pelo nome), 🕘 Recentes e 🗺️ Escolher no mapa tocando.
3. **Prévia da rota:** mapa com a rota laranja, distância, tempo e hora de chegada. Botões ☆ Favoritar (🏠 Casa, 💼 Trampo... com emoji), ↗️ Maps (abre o mesmo destino já navegando no Google Maps ou no Waze) e 🚀 Partiu.
4. **Navegando:** faixa verde em cima com a seta, a distância e a manobra ("Vire à direita na Avenida X"), "Depois:" quando a próxima vem colada, mapa seguindo o carro (arrastou? 🎯 volta), embaixo a chegada, quanto falta e a velocidade.
5. **Voz em pt-BR:** "Partiu!" com a primeira manobra e a hora de chegada, aviso de longe, "Em 300 metros, vire à direita..." e na hora da manobra. 🔊/🔇 no painel. Chegou: "Você chegou. Nunca foi sorte!" 🙏
6. **Recalculando:** saiu da rota, o Cloba refaz sozinho a partir de onde você está (no máximo a cada 12 s).
7. **Tela acesa:** navegando, a tela não apaga (o navegador não deixa site usar o GPS com a tela apagada, então deixa o Toba aberto no suporte).
8. **⚙️ do Navegar:** voz, tela acesa, 💸 fugir de pedágio e 🗣️ testar a voz. Mapa claro/escuro no 🌙/☀️.
9. **Histórico:** cada viagem (chegou, ou rodou 300 m+) guarda destino, data e km rodados de verdade pelo GPS.
10. **Limites de agora:** no app Toba (APK) o GPS ainda não está liberado (aparece um aviso pra abrir pelo Chrome; o ↗️ Maps/Waze funciona). Android Auto só aceita app Android nativo: fica pro APK novo. A rota vem de servidores gratuitos do OpenStreetMap (Valhalla, e o OSRM se o primeiro cair), sem chave.

### 🧭 Toba Health: cada número com o sentido certo
1. **Basal subir agora é bom:** o Metabolismo Basal estava sendo tratado como gordura (subiu = vermelho, "🚨 Subindo, fica de olho"). Agora subir é verde, a tendência fica branca e o Cloba solta "🔥 Fornalha subindo". Cair fica vermelho ("🥶 Esfriando"), lembrando que se foi porque secou é normal.
2. **Pensado número por número:** uma tabela só (`METRIC_GOOD_DIRECTION`) decide pra que lado é bom, e ela manda nas cores do **vs Média**, do **vs Anterior**, nas setinhas ▲▼ da lista, na cor da linha de tendência e no papo do Cloba:
   - ⬇️ **Cair é bom:** Peso, IMC, Gordura, Gordura Visceral, Idade Corporal.
   - ⬆️ **Subir é bom:** Pontuação, Massa Muscular, Água, Metabolismo Basal, Proteína, Massa Óssea.
   - Proteína já estava certa (cair = vermelho) e continua assim.
3. **Papo reto do Cloba com frase própria pra cada número:** antes Água, Ossos e Pontuação ganhavam a frase do músculo ("vira pudim 🍮") e Visceral/Idade a frase genérica. Agora cada um tem título e piada próprios: 💧 Hidratando / 🌵 Secando, 🧱 proteína, 🦴 Wolverine, ⏪ Rejuvenescendo / 👴 Envelhecendo, 🧹 Despejando a visceral, ⭐ nota da balança etc.
4. **Chega de "-0,0%" vermelho:** diferença que arredonda pra zero (ex.: proteína 16,63 vs média 16,66) aparece como **0,0 (0%)** cinza, empate. Mesma coisa nas setinhas da lista (vira "=").
5. **Rótulos do gráfico sem encavalar:** duas pesagens coladas (ex.: duas no mesmo dia) não viram mais "16,7%16,7%". Rótulo que bateria em outro desce pra baixo da bolinha; se for o mesmo número ou ainda bater, some. A última pesagem, a primeira, a maior e a menor têm prioridade.

### ✍️ Toba Places: "Como foi a visita?" depois de ir no lugar
1. **Comentário de quem já foi:** no ✏️ Editar lugar, marcou ✅ Já fui, aparece embaixo do "E voltaria?" o campo **✍️ Conta aí, como foi a visita?** pra escrever do jeito que quiser (até 500 letras). É separado da **Anotação**, que continua sendo o lembrete de antes de ir ("pedir o pão de queijo").
2. **Frases prontas pra tocar (fast UI):** embaixo do campo tem chips tipo 😋 Comida top, ☕ Café bom, 🐢 Demorou, ⏳ Fila grande, 👥 Lotado, 📸 Instagramável, 💸 Saiu caro... Tocar acrescenta no texto, tocar de novo tira. Dá pra misturar com o que digitou.
3. **No ✅ Fui rápido também:** a folha do "✅ Fui! Riscar da lista" ganhou o mesmo campo (opcional), então dá pra contar como foi na hora de riscar.
4. **Aparece no card:** o lugar que já foi mostra o comentário em itálico com a barrinha verde-água, embaixo da nota (até 3 linhas; o resto aparece no ✏️). Também aparece no balão do 🗺️ Mapa.
5. **📤 Mandar:** o texto pro WhatsApp leva o comentário numa linha ✍️ nos lugares que você já foi. O 📥 Colar lista ignora essa linha (lá tudo entra como "quero ir").

**Dados:**
- Toba Drive: banco novo `TOBA_DRIVE_DB` (favoritos, recentes e viagens) com `TOBA_DRIVE_DB_AUTO_BACKUP`, entra na ☁️ Conta (`TOBA_CLOUD_KEYS`) e no backup geral. Preferências só do aparelho em `toba_drive_prefs`. Só **lê** o `TOBA_TURISM_DB`. Detalhes no CLAUDE.md 3.14.
- Balança: Nenhuma mudança no banco nem nas preferências. É só cálculo e texto.
- Places: campo novo opcional `review` em cada lugar do `TOBA_TURISM_DB` (texto até 500, `""` = sem). Banco e backups antigos abrem normal (o `normalizeTurismDb` põe `""`). Voltar o lugar pra 📌 Quero ir e salvar limpa o comentário, igual já fazia com a nota e o custo-benefício.
- `sw.js` com os 8 arquivos novos no `PRECACHE` e `VERSION` `toba-v27`.

**Como testar:**
- **Toba Drive (no celular, pelo Chrome):** portal › 🧭 Toba Drive › Navegar. Deixa a localização. Busca um endereço ou toca num lugar do Toba Places › confere a prévia › ☆ Favoritar como 🏠 Casa › 🚀 Partiu. Dá uma volta no quarteirão: a voz fala as manobras, a faixa muda, saindo da rota ele recalcula. Chegando, aparece "🏁 Chegou, piloto!" e o hub/portal contam a viagem. Testa o ↗️ Maps com Google Maps e Waze. No PC dá pra simular o GPS no DevTools (⋮ › More tools › Sensors › Location).
- Toba Health › Pesagem › Metabolismo Basal (Tudo): se o basal subiu, vs Média/vs Anterior positivos ficam **verdes**, tendência branca e o card do Cloba verde "Fornalha subindo".
- Proteína (Últimas 5): queda fica vermelha; se a diferença pra média for menor que 0,05, aparece "0,0 (0%)" cinza. O começo do gráfico mostra um "16,7%" só, sem encavalar.
- Abre Água, Gordura Visceral, Idade Corporal, Massa Óssea e Pontuação: cada uma com frase própria e cor no sentido da lista acima.
- Peso, IMC e Gordura continuam iguais (cair = verde).
- Toba Tourism › uma lista › toca num lugar ✅ › rola até "✍️ Conta aí, como foi a visita?", escreve e toca em umas frases prontas (toca de novo numa pra ver sair) › Salvar. O card mostra o comentário.
- Num lugar 📌, toca no ✅ do lado › escolhe a nota › escreve/toca frases › "✅ Fui! Riscar da lista". O card já aparece com o comentário.
- Edita um lugar ✅, troca pra 📌 Quero ir e salva: o comentário some junto com a nota.
- 🗺️ Mapa: abre o pino de um lugar ✅ com comentário e vê o ✍️ no balão.
- 📤 Mandar: confere a linha ✍️.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.65 - Toba Drive no celular (GPS com voz, rota, recalculo, favoritos, destinos do Places, Maps/Waze), balanca com o sentido certo de cada numero e comentario de como foi a visita no Places`

---

## v1.66 — 🚦 Mapas e rotas do TomTom com trânsito ao vivo + 🧭 Navegar dentro do Toba Racing + ✨ Fundo do Perfil sem pisca-pisca

**Arquivos novos/alterados:** `assets/toba-maps.js` (NOVO), `assets/perfil.css`, `TobaDrive/TobaDrive-Navegar.html`, `TobaDrive/TobaDrive-Index.html`, `TobaDrive/js/drive-route.js`, `TobaDrive/js/drive-metrics.js`, `TobaDrive/js/navegar.js`, `TobaDrive/css/navegar.css`, `TobaRacing/TobaRacing-Index.html`, `TobaRacing/css/racing-base.css`, `TobaTurism/TobaTurism-Places.html`, `TobaTurism/js/places-map.js`, `index.html`, `assets/portal.js`, `sw.js`, `CLAUDE.md`

### 🧭 O Toba Drive agora mora no 🏁 Toba Racing
1. **Sem card próprio no portal:** o Navegar virou módulo do Toba Racing, do lado do ⛽ Combustível (com o 🚘 Android Auto SOON embaixo).
2. **Hub do Racing com "🧭 Na estrada":** km do mês, viagens, chegadas e favoritos, igual ao antigo hub do Drive. O card do Racing no portal mostra "🧭 X km navegados".
3. **Nada se perde:** favoritos, recentes e viagens continuam no mesmo lugar. O ‹ do Navegar volta pro hub do Racing, e quem tinha o atalho antigo do Toba Drive cai direto no Racing.

### 🚦 TomTom no Navegar
1. **Mapa do TomTom:** claro ou escuro no 🌙/☀️ de sempre.
2. **Rota com trânsito ao vivo:** o tempo e a chegada já contam o trânsito de agora. Na prévia aparece "🚦 Trânsito ao vivo: +7 min de lentidão" (laranja quando passa de 5 min) e os trechos parados ficam pintados na linha da rota (amarelo lento, laranja/vermelho parado).
3. **Camada de trânsito no mapa:** botão 🚦 em cima (e no painel navegando) liga/desliga as ruas coloridas pelo trânsito. Atualiza sozinha a cada 3 min.
4. **Desvio esperto:** navegando, a cada 5 min o Cloba confere o trânsito. Achou caminho 3 min+ mais rápido, troca e avisa na voz; senão só acerta o horário de chegada.
5. **Plano B automático:** se o TomTom recusar (chave errada ou cota grátis acabou), o Toba desliga ele por 6 h nesse celular e volta pro mapa da CARTO e pras rotas do OpenStreetMap (a prévia avisa "sem trânsito ao vivo"). Sem internet não desliga nada.

### 🗺️ Toba Places com o mapa do TomTom
1. O 🗺️ Mapa das listas usa o TomTom (claro ou escuro no 🌙/☀️), com o mesmo plano B da CARTO.

### 💸 Plano grátis (sem cartão)
- Por mês: 200 mil quadradinhos de mapa, 200 mil de trânsito e 20 mil rotas. Pra durar: mapa já visto fica guardado no celular (até 3000 quadradinhos, abre até offline), trânsito só atualiza com a tela à vista e no máximo 400 rotas TomTom por dia por celular (passou disso, vai de OpenStreetMap até o dia virar).

### ✨ Fundo do Perfil sem pisca-pisca
1. **Fim do retângulo piscando no card:** nos Fundos que "respiram" (🎉 **Arraiá**, 👻 **Ectoplasma** e 🪔 **Festa das luzes**), o brilho atrás do card perdia o desfoque no meio da animação e virava um bloco com quina, piscando nos cantos e nas bordas a cada 1 ou 2 segundos. Agora o brilho fica sempre desfocado e a "respiração" é só ele acendendo e apagando de leve, liso.
2. **Vale em todo lugar que mostra o card:** Perfil do jogador, prévia do 🧱 Personalizar, telona da 🎉 Temporada e o Toba dos amigos.
3. **Cantos sempre arredondados:** o card agora corta de verdade tudo que passa da borda arredondada, então bandeirinhas, emojis subindo, morcegos, neve e confete não escapam mais pelos cantos no celular.
4. **Conferidos todos os Fundos animados:** Aurora, Ouro líquido, Holográfico, Sapucaí e Neve caindo já mantinham o desfoque (eles só mexem as cores) e continuam iguais. As molduras que piscam de propósito (Pisca-pisca, Fogos, Sabre) seguem piscando, é o charme delas. 😎
5. **"Reduzir movimento"** do celular continua parando a animação desses Fundos.

**Dados:** Nenhuma mudança no `TOBA_DRIVE_DB` nem no `TOBA_TURISM_DB`. Preferência nova `traffic` no `toba_drive_prefs` (ausente = ligado) e chave nova `toba_tomtom_state` (só deste aparelho: se o TomTom tá desligado e quantas rotas pediu hoje). `sw.js` com `assets/toba-maps.js` no `PRECACHE`, `VERSION` `toba-v28` e um cache à parte pros quadradinhos do mapa (`toba-tiles-v1`).

**Como testar:**
- Portal: não tem mais card do Toba Drive; o 🏁 Toba Racing mostra "🧭 X km navegados" se rodou no mês.
- 🏁 Toba Racing › 🧭 Navegar › escolhe um destino: mapa do TomTom (embaixo aparece "© TomTom"), prévia com a linha 🚦 Trânsito ao vivo. Toca no 🚦 pra ligar/desligar as ruas coloridas. Troca 🌙/☀️.
- 🚀 Partiu e roda: voz em pt-BR nas manobras. O ‹ volta pro Racing.
- Toba Tourism › uma lista › 🗺️ Mapa: mapa do TomTom.
- Plano B: no DevTools › Network › bloqueia `api.tomtom.com` e recarrega: mapa vira CARTO e a rota vem "do OpenStreetMap". (Pra religar o TomTom na hora: Application › Local Storage › apaga `toba_tomtom_state`.)
- Perfil: no 🧱 Personalizar, escolha o Fundo **Arraiá** (ou Ectoplasma / Festa das luzes) e fique olhando o card do Perfil uns segundos no celular: o brilho só pulsa suave, sem quina aparecendo nem canto piscando. Troque pra Altar de muertos, Neve e Sapucaí e confira que as animações seguem rodando dentro do card.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.66 - TomTom com transito ao vivo no Navegar e no Places, Toba Drive dentro do Toba Racing e fundo do Perfil sem pisca-pisca`

---

## v1.67 — 🎨 Carango no mapa + ⚡ conquistas do Navegar (DANDANDAN MAX TOBASTEN)

**Arquivos alterados:** `TobaDrive/TobaDrive-Navegar.html`, `TobaDrive/js/navegar.js`, `TobaDrive/js/drive-metrics.js`, `TobaDrive/js/drive-route.js`, `TobaDrive/js/drive-core.js`, `TobaDrive/css/navegar.css`, `assets/toba-player.js`, `TobaRacing/TobaRacing-Index.html`, `TobaRacing/css/racing-base.css`, `Toba-Perfil.html`, `Toba-Amigos.html`, `TobaHealth/TobaHealth-Treinos.html`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/TobaKitchen-Semana.html`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaTurism/TobaTurism-Places.html`, `CLAUDE.md`

### 🎨 Navegar do teu jeito
1. **Botão 🎨 Personalizar** na tela do Navegar (embaixo do "Escolher no mapa"): escolhe o **carango** que anda no mapa no lugar da seta e a **cor da linha da rota** (Cone, Azul, Verde, Rosa, Roxo, Neon).
2. **11 carangos:** ➤ Seta clássica, 🚗 Carrinho e 🐢 Modo Marginal já vêm liberados. Os outros saem nas conquistas novas: 🏍️ Motoca, 🚕 Táxi, 🚓 Viatura, 🚌 Busão, 🛻 Picape, 🏎️ Max Tobasten, 🚀 Foguete e 🛸 OVNI. Tocar num 🔒 mostra qual conquista libera.
3. **O carango vira pro lado que tu anda** (indo pro leste ele olha pra direita, pro oeste pra esquerda). A seta clássica continua girando com o rumo.

### ⚡ Conquistas do Navegar (🏁 Pista, no Perfil)
1. **⚡ DANDANDAN MAX TOBASTEN** (Ouro, título "⚡ Max Tobasten"): chegar **10% antes do previsto** numa rota de 10 min ou mais. **🏆 Tobasten pentacampeão** (Lendária): 5 vezes.
2. **⏱️ Relógio suíço:** chegar certinho no previsto (3% pra mais ou pra menos).
3. **🧭 Largada no GPS** (1ª chegada), **🗺️ GPS de carne e osso** (10), **🛰️ Satélite particular** (50).
4. **🛣️ Cem conto de asfalto** (100 km navegados) e **🌎 Mil e uma rotas** (1.000 km).
5. **🌙 Corujão do asfalto** (saiu entre 22h e 5h) e **🏖️ Destino: praia** (uma viagem de 80 km+).
6. **Avatares novos:** ⚡ (Max Tobasten) e 🛸 (Satélite particular).
7. **Na hora:** chegou, o Perfil confere e comemora ali mesmo no Navegar. O fim da viagem mostra "previsto X, fez em Y" e o selo **⚡ DANDANDAN MAX TOBASTEN!** quando rolar.
8. Só viagem que **chegou** conta (encerrar no meio não vale). As de tempo só valem pras viagens daqui pra frente, porque as antigas não guardavam a previsão.

### 🏁 Hub do Racing
1. **🧭 Navegar primeiro**, depois o ⛽ Combustível. O resumo "🧭 Na estrada" também subiu pra cima do "🏆 Seu pit stop".

**Dados:** Campo novo opcional `etaS` em cada viagem do `TOBA_DRIVE_DB` (previsão da rota em segundos na hora do 🚀 Partiu). Viagens e backups antigos abrem normal (sem `etaS` = fora das conquistas de tempo). Preferências novas `vehicle` e `routeColor` no `toba_drive_prefs` (só deste aparelho). Conquistas são calculadas, nada gravado no `TOBA_PLAYER_DB` além do que já era. Toda página com o Perfil agora carrega `TobaDrive/js/drive-metrics.js` (sem ele o XP não fecha e nada é comemorado).

**Como testar:**
- 🏁 Toba Racing: Navegar em cima, Combustível embaixo.
- Navegar › 🎨 Personalizar › escolhe 🐢 e cor Rosa › escolhe um destino: a tartaruga aparece no lugar da seta e a rota fica rosa. Toca num 🔒 pra ver a conquista.
- No PC (DevTools › Sensors › Location), faz uma navegação curta até chegar: aparece a 🧭 Largada no GPS e a 🏍️ Motoca destrava no 🎨.
- Perfil › Conquistas › 🏁 Pista: as 10 novas aparecem (trancadas com a dica).
- Testar em 360px e 384px.

**Commit sugerido:** `v1.67 - Navegar com carango e cor da rota personalizaveis, conquistas do Navegar (DANDANDAN MAX TOBASTEN) e Navegar primeiro no Racing`

## v1.68 — 🏎️ Navegar MODO JOGO (PATCH ULTRA FODA) + 📈 Gráfico da balança equalizado

> 🚨🚨🚨 **PATCH ULTRA FODA NOTES** 🚨🚨🚨
> O Navegar do Toba Racing deixou de ser GPS e virou **JOGO DE CORRIDA**. Mapa deitado girando com o carango, velocímetro estilo Forza com a placa da via, o Cloba no banco do carona falando besteira, fantasma pra bater, card pra esfregar na cara da tropa e 7 conquistas novas. Nunca foi sorte, Cloba. Nunca foi sorte. 🙏

**Arquivos alterados (Navegar):** `TobaDrive/TobaDrive-Navegar.html`, `TobaDrive/js/drive-game.js` (**novo**), `TobaDrive/js/navegar.js`, `TobaDrive/js/drive-metrics.js`, `TobaDrive/js/drive-route.js`, `TobaDrive/css/navegar.css`, `assets/toba-player.js`, `TobaTurism/js/places.js`, `sw.js`, `CLAUDE.md`

### 🎮 CLOBA MODERN UI UX STYLE
1. **Mapa de jogo:** no 🚀 Partiu o mapa **deita em 3D**, **gira junto com o carango** (pra frente é sempre pra cima, igual jogo) e o carango fica lá embaixo vendo a estrada vir. Névoa no horizonte, faixa da manobra de vidro escuro com neon laranja.
2. **Zoom sozinho:** devagar chega pertinho (rua por rua), acelerou e ele abre pra tu ver mais estrada.
3. **🌙 Noite automática:** o Toba sabe a hora que o sol nasce e se põe **onde tu tá** e troca o mapa claro/escuro sozinho no meio da viagem. Saiu do Navegar, volta o estilo que tu escolheu.
4. Mexeu no mapa com o dedo? Ele endireita pra ver de cima. Toca no ↗️ pra voltar pro modo jogo.
5. Tudo dá pra desligar em ⚙️: **🎮 Mapa de jogo** e **🌙 Mapa escuro sozinho à noite**.

### 🏎️ Velocímetro estilo Forza
1. **Dialzão** no canto com a velocidade do carro em km/h, e do lado a **placa redonda com o limite da via** (vem do TomTom junto com a rota).
2. **Passou do limite?** O dial fica **vermelho pulsando** e as bordas da tela ficam vermelhas. Ficou passando um tempinho, o Cloba reclama na voz (só quando a próxima manobra tá longe, nunca em cima de uma curva).
3. **📸 Radares** aparecem no mapa e o Cloba avisa **400 m antes**.
4. Via sem limite conhecido: some a placa, fica só o dial.

### 🤡 Cloba copiloto (DNA quinta série)
1. Piadinha na voz e num balão amarelo na tela: na largada, no trânsito ("Mais parado que fila de banco no quinto dia útil"), no radar ("Sorria... ou melhor, não!"), no limite ("Ô Toretto, aqui é 50! Multa não dá XP."), quando recalcula ("O Cloba nunca se perde. Só faz turismo."), quando tá voando antes do previsto (**"Ritmo de MAX TOBASTEN, DANDANDAN!"**) e de vez em quando nas retas longas ("Pavê ou pá comê?").
2. **Educado:** no máximo uma piada a cada 4 minutos, nunca em cima de manobra. Instrução de caminho sempre vem primeiro.
3. Cansou? ⚙️ › **🤡 Cloba copiloto** desliga (as instruções continuam).

### 👻 Ghost race
1. Fez uma rota que **já fez antes** (mesma saída e mesmo destino)? O teu **melhor tempo vira um fantasma** e aparece um chip no canto: **👻 −1:30 na frente** (verde) ou **+0:45 atrás** (vermelho), atualizando a viagem inteira.
2. O Cloba narra: passou o fantasma, ficou pra trás...
3. Chegou mais rápido que o recorde = **👻 Fantasma derrotado!** no fim da viagem.
4. Só conta pra viagens daqui pra frente (as antigas não guardavam de onde saíram).

### 📸 Resumo da viagem (pra tropa)
1. O fim da viagem ganhou **média e máxima**, a linha do fantasma e as **conquistas que tu destravou nessa viagem**, em chip.
2. Botão **📤 Tropa:** monta um **card bonitão** (1080×1350, formato de story) com o desenho do caminho, distância, tempo, média, máxima e o selo MAX TOBASTEN / fantasma. No celular abre o compartilhar (WhatsApp, Insta...); no PC baixa a imagem.

### 🔗 Integração Toba
1. **⛽ Posto perto:** botão novo do lado do "🗺️ No mapa". Lista os postos num raio de 4 km, toca e navega.
2. **Tanque na reserva?** Se tu usa o ⛽ Combustível com tanque cheio + litros do tanque, o Navegar faz a conta (autonomia − km navegados desde o último tanque cheio) e mostra um aviso com botão de posto quando tá acabando. É chute: só conta o que tu andou pelo Navegar.
3. **📍 Toba Places:** chegou num lugar da lista que ainda tava "Quero ir"? O fim da viagem mostra **✅ Marcar "Fui" no Toba Places**, que abre o Places já na avaliação do lugar.

### 🏆 Conquistas novas (🏁 Pista)
1. **👻 Exorcista** (Prata): bateu o próprio fantasma. Destrava o carango **👻 Fantasma** no 🎨.
2. **🔦 Caça-fantasmas** (Ouro, título "🔦 Caça-fantasmas"): 10 fantasmas.
3. **📸 Sorria, você NÃO foi filmado** (Prata): 10 radares dentro do limite.
4. **😇 Pé de anjo** (Prata): 20 min+ de viagem sem ficar vermelho nenhuma vez.
5. **⛽ Pit stop guiado** (Bronze): foi num posto pelo ⛽ Posto perto.
6. **📍 Do mapa pro rolê** (Bronze): chegou num lugar do Places navegando.
7. **📤 Influencer do asfalto** (Bronze): mandou o resumo pra tropa.

### 🐛 Corrigido
1. **Barrinha cheia em conquista trancada:** as conquistas do Navegar apareciam com a barrinha de progresso **lotada** pra quem ainda não tinha viagem (a conta dava "não-número" e virava 100%). Agora começa zerada e enche certinho.

**Dados (Navegar):** `TOBA_DRIVE_DB` ganha campos novos **opcionais** em cada viagem: `startLat`/`startLng` (de onde saiu, pro fantasma), `maxKmh`, `radars`, `cleanSpeed`, `fuelStop`, `placeId`, `ghostWin` e `shared`. Viagens e backups antigos abrem normal (sem esses campos = fora das conquistas novas). Preferências novas `copilot`, `gameView` e `autoNight` no `toba_drive_prefs` (só deste aparelho, tudo ligado por padrão). `toba_tomtom_nospeed` (deste aparelho) desliga o pedido de limite de velocidade se o TomTom recusar. Radares e postos vêm do OpenStreetMap (Overpass, sem chave). O "Fui" do Places continua gravado **pelo próprio Places** (o Navegar só abre ele com `?fui=`). Conquistas calculadas, nada novo no `TOBA_PLAYER_DB`. `sw.js` → **toba-v29** (arquivo novo `drive-game.js` no cache).

**Como testar (Navegar):**
- ⚠️ Limite de velocidade, radar e posto foram testados com dados de mentira (o TomTom e o Overpass não abrem daqui). Se a placa do limite nunca aparecer, me manda print do console.
- Navegar › escolhe um destino › 🚀 Partiu: o mapa deita e gira com o carango, dial do velocímetro embaixo à esquerda com a placa do limite.
- No PC (DevTools › Sensors › Location), muda a localização rápido pra simular velocidade alta: dial e bordas vermelhas, balão "Ô Toretto...".
- Faz a mesma rota 2 vezes: na segunda aparece o 👻 com o tempo do recorde.
- Chega no destino: fim da viagem com média/máxima e chips das conquistas; 📤 Tropa abre o compartilhar (ou baixa a imagem no PC).
- ⛽ Combustível com litros do tanque e tanque cheio: se a conta der reserva, aparece o aviso no Navegar. ⛽ Posto perto lista postos.
- Escolhe um lugar "Quero ir" do Places no Navegar e chega: "✅ Marcar Fui" abre o Places na avaliação.
- Perfil › Conquistas › 🏁 Pista: as 7 novas trancadas com a **barrinha zerada**.
- ⚙️ desliga 🤡, 🎮 e 🌙: volta o Navegar da v1.67.
- Testar em 360px e 384px.

---

### 📈 Toba Health: gráfico da balança

**Arquivos alterados (balança):** `TobaHealth/js/pesagem.js`, `TobaHealth/css/pesagem.css`, `TobaHealth/TobaHealth-Pesagem.html`, `CLAUDE.md`

1. **Períodos novos:** em cima do gráfico agora é **2 semanas, 1 mês, 3 meses, 6 meses, 1 ano e Tudo** (saíram o Últimas 5 e Últimas 10). Começa em 3 meses; quem tinha Últimas 5/10 salvo cai nos 3 meses.
2. **Gráfico equalizado:** cada pesagem ganha o mesmo espaço, não importa se foi ontem ou há 2 meses. 30 pesagens no mês = 30 colunas certinhas, com um risquinho no pé de cada uma. Acabou o gráfico torto com 5 bolinhas espremidas num canto e uma reta gigante no outro.
3. **🟠 Buraco no calendário:** onde ficou muito tempo sem pesar, o trecho fica laranjinha, com divisória tracejada e o tamanho do buraco ("↔ 2 meses", "↔ 3 sem"). No máximo 2 por gráfico, só os maiores.
4. **Datas embaixo das bolinhas:** até 4 datas espalhadas, cada uma embaixo da própria pesagem. Se o período vira o ano, mostra "jun/26".
5. **Tendência honesta:** a linha tracejada e o 🗣️ Papo reto do Cloba continuam calculados pelo tempo de verdade (ritmo por mês igualzinho). No gráfico ela aparece no valor dela em cada pesagem, então no buraco do calendário ela dá o degrauzinho do tempo que passou. Cores por métrica da v1.65 (basal subir = bom etc.) sem mudança.
6. **❔ Como ler o gráfico:** botãozinho no canto do card do gráfico. O Cloba explica do jeito dele: períodos, uma bolinha por pesagem, o "↔ buraco", a linha de tendência e que cada número da balança tem o lado bom dele (basal subir é bom, gordura descer é toperson).

**Dados:** Nenhuma mudança no `TOBA_HEALTH_DB`. A preferência `toba_health_compare_prefs` agora aceita `"2w"`, `"1m"`, `"3m"`, `"6m"`, `"1y"` e `"all"`; valor antigo (`"5"`/`"10"`) vira `"3m"` sozinho. `sw.js` sem mudança por causa da balança (a subida pra toba-v29 é do Navegar).

**Como testar (balança):**
- Toba Health › Pesagem › toca em Metabolismo Basal › Tudo: as pesagens ficam espaçadas por igual e aparece o trecho laranja "↔ 2 meses" entre junho e agosto.
- Passa por 2 semanas, 1 mês, 3 meses, 6 meses e 1 ano: título "📈 Último mês · N pesagens" etc., média e lista mudando junto.
- O card do Cloba e o "Ritmo: +X por mês" batem com antes (mesma conta).
- Toca no ❔ do gráfico: abre o "📈 Como ler o gráfico"; explica o laranja do buraco e o lado bom de cada número.
- Período sem pesagem: "🦗 Nada nesse período" continua.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.68 - Navegar modo jogo (mapa 3D girando, velocimetro com limite da via, Cloba copiloto, fantasma, resumo pra tropa, posto e Places, 7 conquistas, barrinha zerada) + grafico da balanca equalizado com periodos 2 semanas a 1 ano`

---

## v1.69 — 🏙️ MAAAAPBOX: Navegar com mapa 3D de verdade, prédios e luz de dia, amanhecer, pôr do sol e noite

> 🚨 O Navegar trocou de motor. Saiu o mapa em foto deitada na marra, entrou o **Mapbox**: prédios em 3D, nome de rua em pé, câmera de jogo de verdade e o céu mudando com a hora. A rota, o trânsito e a placa do limite continuam vindo do TomTom.

**Arquivos alterados:** `TobaDrive/js/drive-map.js` (**novo**), `TobaDrive/js/navegar.js`, `TobaDrive/js/drive-game.js`, `TobaDrive/js/drive-route.js`, `TobaDrive/js/drive-metrics.js`, `TobaDrive/css/navegar.css`, `TobaDrive/TobaDrive-Navegar.html`, `assets/toba-maps.js`, `sw.js`, `CLAUDE.md`

### 🏙️ Mapa 3D (Mapbox)
1. **Prédios em 3D** e nomes de rua sempre em pé (antes eles deitavam junto com o mapa).
2. **Modo jogo de verdade:** navegando, a câmera inclina 60° e gira com o carango, que fica lá embaixo vendo a rua vir. Acabou a borda do mapa aparecendo no horizonte.
3. **🚦 Trânsito só na rota:** no mapa 3D a cidade não fica mais pintada de verde. O trânsito aparece **só na linha da rota** (amarelo lento, vermelho parado, vinho travado), com o trânsito ao vivo do TomTom. O 🚦 liga e desliga essas cores.
4. **Mexeu no mapa com o dedo** (arrastar, girar ou inclinar)? Ele para de seguir. O 🎯 volta pro modo jogo.

### 🌅 Luz do mapa
1. O botão do canto (onde era o 🌙) agora roda as luzes: **🌗 Automático → 🌅 Amanhecer → ☀️ Dia → 🌇 Pôr do sol → 🌙 Noite**.
2. **🌗 Automático** (o padrão) olha a hora do sol **onde tu tá**: amanhecer perto do nascer do sol, pôr do sol perto do pôr, noite depois disso. Muda sozinho no meio da viagem.

### 🗺️ Plano B: mapa clássico
1. Se o celular não tiver WebGL, se o Mapbox recusar o token ou se não abrir em 12 s, o Navegar volta sozinho pro **mapa clássico** (o da v1.68, TomTom em imagem). Recusa do token desliga o Mapbox por 6 h neste aparelho.
2. ⚙️ › **🏙️ Mapa 3D com prédios (Mapbox)** desligado = mapa clássico sempre. Na tela de escolher destino a troca vale na hora.
3. O mapa clássico continua igualzinho: 🌙/☀️, camada 🚦 da cidade e o truque do mapa deitado.

**Dados:** Nada muda no `TOBA_DRIVE_DB`. Preferências novas no `toba_drive_prefs` (só deste aparelho): `map3d` (ligado por padrão) e `mapLight` (`auto`, `dawn`, `day`, `dusk` ou `night`; padrão `auto`). `toba_mapbox_state` (deste aparelho) guarda até quando o Mapbox fica desligado depois de uma recusa. Token **público** do Mapbox em `TOBA_MAPBOX_TOKEN` (`assets/toba-maps.js`). O Mapbox GL JS 3.7.0 vem do jsdelivr só quando o mapa 3D abre (fica no cache do celular). `sw.js` → **toba-v30** (arquivo novo `drive-map.js`).

**Grátis do Mapbox (nov/2026):** 50 mil aberturas de mapa por mês na web. Uma abertura = cada vez que o mapa do Navegar abre. Sugestão: no painel do Mapbox (account.mapbox.com › Tokens › o token › URL restrictions), limitar a `moenda.github.io`.

**Como testar:**
- ⚠️ O Mapbox de verdade não abre daqui: testei com um mapa de mentira no lugar do estilo deles (e com o token recusado, pra ver o plano B). Se o mapa ficar preto ou cair no clássico, me manda print do console.
- Navegar › escolhe um destino: mapa do Mapbox com o logo dele no canto, acima do card.
- 🚀 Partiu: mapa inclina, prédios em pé, rota com amarelo/vermelho só onde tem trânsito.
- Toca no botão da luz 5 vezes: 🌗 → 🌅 → ☀️ → 🌇 → 🌙, com o aviso do nome.
- Arrasta o mapa navegando: para de seguir; 🎯 volta.
- ⚙️ desliga 🏙️ Mapa 3D: volta o mapa da v1.68.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.69 - Navegar com Mapbox 3D (predios, camera de jogo, transito so na rota, luz amanhecer/dia/por do sol/noite automatica) e mapa classico de plano B`

---

## v1.70 — 📈 Toba Investimentos repaginado (ritmo por mês, gráficos novos, prévia do Leão 🦁) + 🧭 Navegar com carango 3D, trânsito ao vivo de verdade e velocímetros Need for Speed

### 📈 Investimentos

**Arquivos alterados:** `TobaBank/TobaBank-Investimento.html`, `TobaBank/css/investimento.css`, `TobaBank/js/investimento.js`, `TobaBank/js/bank-core.js`, `CLAUDE.md`

1. **🏁 Já resgatados virou sanfona:** lá no fundo agora é uma linha só ("🏁 Já resgatados 23 · +R$ 1.887,98") que começa fechada. Abriu? Lista compacta por ano (com total do ano), uma linha por investimento: nome, período, dias, % de IR que pagou e o lucro. Toca na linha e abre o detalhe, agora com dias, rendimento por mês e quanto a tabela de IR cobraria nesse prazo. A busca continua lá dentro.
2. **📅 Rendimento por mês na carteira:** o resumo ganhou "Ritmo por mês" (quanto a carteira rende por mês no ritmo atual) e "🧾 IR se sacar tudo hoje" (toca no ❔ pra ver a tabela). Cada investimento ganhou três quadradinhos: 📅 Por mês (R$ e % a.m.), 🚀 12 meses e 🧾 IR hoje. Cofrinho mostra a faixa do IR e quando ela cai.
3. **🧾 Prévia do imposto de renda:** tabela regressiva de verdade (até 180 dias 22,5%, até 360 dias 20%, até 720 dias 17,5%, depois 15%), contando o prazo de **cada aporte** (o mais antigo sai primeiro) e o IOF quando tem menos de 30 dias. Mostra "⏳ segura mais X dias e cai pra Y%" com quanto economiza. Ao 🏁 Finalizar, o campo "IR retido" já vem preenchido pela tabela (antes era 15% fixo) e recalcula quando muda o valor bruto ou a data; se digitar o valor do banco, toca na dica pra voltar pra prévia. LCI, LCA, poupança: marque **🛡️ Isento de IR** (no 📜 Extrato do investimento ou ao criar).
4. **Tela do investimento nova:** em cima o saldo grandão + "Líquido hoje" (já sem o IR), investido, quanto rendeu e por mês. Embaixo abas 🔄 Saldo / ➕ Aporte / 🪙 Retirar / 📜 Extrato no lugar das sanfonas. Campo de valor grande, botões rápidos +100 / +500 / +1 mil / +5 mil, Hoje / Ontem pra data, e prévia ao vivo ("rendeu +R$ 98 em 30 dias ≈ +R$ 98/mês", "investido vai de X → Y"). Cofrinho ganhou ➕ Base. Criar investimento também tem os botões rápidos e o 🧾 Paga IR / 🛡️ Isento.
5. **📊 Gráficos novos (4 abas):** ⏪ **Evolução** agora usa os saldos que você lançou de verdade no fim de cada mês (antes era uma curva inventada pra trás pela taxa) e ganhou o período "Tudo"; 📅 **Por mês** = barras do rendimento de cada mês (longo prazo + cofrinhos), linha da média, "este mês / média / melhor mês" e a lista mês a mês que abre o detalhe por investimento (o botão "📅 Mês a mês" no topo abre direto aqui, substituindo o antigo 📜 Histórico); 🏆 **Ranking** = quem rende mais por mês, bruto e depois do IR (pódio 🥇🥈🥉); 🔮 **Futuro** ganhou "💸 colocando todo mês" (nada / 500 / 1 mil / 2 mil / 5 mil), a linha do que você colocou e o líquido no bolso já com IR estimado.

**Dados:** campo novo **opcional** `irExempt` (true/false) em cada investimento do `TOBA_BANK_DB`, preenchido como `false` no load quando falta (banco e backups antigos continuam funcionando; ausente = paga IR). Todo o resto (IR, ritmo por mês, gráficos) é só cálculo, nada gravado. Saldos, aportes, retiradas e resgatados continuam exatamente como estavam.

**Como testar:**
- Investimentos: o fim da tela tem a sanfona 🏁 fechada com o total; abre, confere os anos e toca numa linha.
- Toca num investimento: abas, botões +500/+1 mil, Hoje/Ontem; digita um saldo novo e vê a prévia do rendimento. Lança e confere que o card atualiza igual antes.
- 📜 Extrato › marca 🛡️ Isento num LCI/LCA: IR hoje vira "Isento".
- 🏁 Finalizar › Resgate total: o IR já vem pela tabela; muda o valor bruto e vê recalcular.
- 📊: as 4 abas, "Tudo" na Evolução, "1 mil" no Futuro. 📅 Mês a mês abre direto no Por mês.
- Testar em 360px e 384px.

### 🧭 Navegar (Toba Racing)

**Arquivos novos/alterados:** `TobaDrive/js/drive-models.js` (NOVO), `TobaDrive/js/drive-map.js`, `TobaDrive/js/navegar.js`, `TobaDrive/js/drive-game.js`, `TobaDrive/js/drive-route.js`, `TobaDrive/js/drive-metrics.js`, `TobaDrive/css/navegar.css`, `TobaDrive/TobaDrive-Navegar.html`, `assets/toba-player.js`, `sw.js` (versão `toba-v31`), `CLAUDE.md`

1. **🚗 Carango dentro do mapa, não mais colado por cima:** antes ele era uma bolinha laranja flutuando em cima dos prédios. Agora a **seta virou uma seta 3D de verdade** deitada na rua, e tem carro novo pra todo mundo: **🏎️ Toba GT 3D**, um esportivo com aerofólio, faróis e lanternas acesos, pintado na cor da rota. Os dois somem atrás dos prédios igual carro de verdade. Os emojis (🚗 🚕 🐢 ...) ficam em pé no chão com sombra.
2. **Carango anda EM CIMA da linha:** navegando, ele gruda na rota (se o GPS tá até uns 25 m dela) virado pro sentido da rua, e desliza de uma leitura do GPS pra outra em vez de pular. A câmera do modo jogo segue ele.
3. **🎨 Trocar o carango no meio da rota:** botão 🎨 novo no painel de baixo, do lado do 🚦. Carango, cor da rota e velocímetro trocam na hora, sem parar a navegação.
4. **🚦 Trânsito ao vivo de verdade:** o mapa agora mostra o trânsito da cidade inteira (amarelo = lento, vermelho = pesado, vinho = parado), por cima das ruas e da tua rota, atualizando a cada 3 minutos. E o "Trânsito ao vivo: caminho livre" que aparecia sempre foi consertado: ele só contava acidente e bloqueio; agora compara o tempo com o trânsito de agora com o tempo de rua vazia, então mostra "+X min de lentidão no caminho" de verdade.
5. **🏁 Velocímetros desbloqueáveis estilo Need for Speed:** 9 skins no 🎨, com arco que enche e ponteiro nos analógicos: 🟠 Toba e ⚪ HUD limpo (liberados), 📟 Painel do Uno, 🇯🇵 Drift Tóquio, 💜 Underground, 🔵 Nitro, ⬛ Fibra de carbono, 🥇 Max Tobasten e 🌈 Lendário. Os trancados saem nas conquistas do Navegar.
6. **🏆 3 conquistas novas (🏁 Pista):** 🌃 **Underground** (5 navegações saindo entre 22h e 5h, destrava o 💜), 🔵 **Nitro no tanque** (500 km navegados, destrava o 🔵) e 🧘 **Motorista de comercial** (5 viagens de 20 min+ sem passar do limite, destrava o ⬛).
7. **🧹 Mapa antigo aposentado no Navegar:** saiu o mapa clássico (Leaflet com TomTom/CARTO em imagem) e as opções ⚙️ "Mapa 3D" e "Mapa escuro à noite". Fica só o Mapbox 3D (a luz 🌗 continua no botão de cima). Se o mapa não abrir (sem internet, navegador sem 3D), aparece um aviso e a navegação segue com voz, faixa da manobra e velocímetro; o ↗️ abre no Maps/Waze. O 🗺️ Mapa do Toba Places não mudou.

**Dados:** nenhuma mudança no `TOBA_DRIVE_DB` (viagens, favoritos e recentes intactos). Só a preferência deste aparelho (`toba_drive_prefs`) ganhou `speedo` (velocímetro escolhido) e perdeu `mapStyle`, `autoNight` e `map3d` do mapa clássico. Conquistas novas são calculadas das viagens que já existem: quem já tem 5 saídas de madrugada ou 500 km destrava na hora.

**Como testar (Navegar):**
- Abre o Navegar, escolhe um destino: a seta 3D aparece na rua onde tu tá; o 🚦 liga/desliga as linhas de trânsito da cidade.
- A linha "🚦 Trânsito ao vivo" no card da prévia: em horário de pico deve mostrar "+X min de lentidão".
- 🚀 Partiu: a seta anda em cima da linha; toca no 🎨 do painel, escolhe 🏎️ Toba GT 3D e troca a cor da rota (o GT muda de cor junto) e o velocímetro.
- Perfil › 🏁 Pista: as 3 conquistas novas aparecem.
- Desliga a internet antes de abrir o mapa: aparece o aviso e o resto continua.
- Testar em 360px e 384px.

**Commit sugerido:** `v1.70 - Investimentos repaginados (resgatados em sanfona, rendimento por mes, previa do IR pela tabela regressiva, tela de aporte nova e graficos com evolucao real, por mes, ranking e futuro com aporte mensal) + Navegar com carango 3D na rua, troca de skin no meio da rota, transito ao vivo da cidade, velocimetros desbloqueaveis e mapa antigo aposentado`

---

## v1.71 — 📈 Investimentos mais enxuto + 🧭 Navegar sem carro do Godzilla, luz do mapa no 🎨 e farol aceso

### 📈 Investimentos

**Arquivos alterados:** `TobaBank/TobaBank-Investimento.html`, `TobaBank/js/investimento.js`, `TobaBank/css/investimento.css`

1. **Sem botões rápidos:** saíram o +100 / +500 / +1 mil / +5 mil e o Hoje / Ontem do Saldo, Aporte, Retirar e do Novo investimento. Fica só o valor e a data (que já vem com hoje).
2. **Resgatado mais limpo:** a frase dos pacotes de café no detalhe do investimento resgatado saiu. Fica só o "Lucro no bolso".

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir um investimento › abas Saldo / Aporte / Retirar: só o campo do valor e a data. + Investimento: idem. Já resgatados › tocar numa linha: sem a frase do café.

### 🧭 Navegar (Toba Racing)

**Arquivos alterados:** `TobaDrive/js/drive-map.js`, `TobaDrive/js/navegar.js`, `TobaDrive/TobaDrive-Navegar.html`, `sw.js` (versão `toba-v32`), `CLAUDE.md`

1. **Adeus, carro do Godzilla 🦖:** o carango 3D (seta e Toba GT) agora tem sempre o mesmo tamanho na tela, em qualquer zoom. Antes, dando zoom pra fora, ele crescia até cobrir o bairro.
2. **🌗 Luz do mapa no 🎨:** o Personalizar ganhou "Luz do mapa" (Auto, Amanhecer, Dia, Pôr do sol, Noite) no topo. Dá pra trocar no meio da rota, sem encerrar a navegação.
3. **Carango aceso de noite + 💡 farol:** no pôr do sol, na noite e no amanhecer o Toba GT acende de vez (não fica mais quase preto) e joga um facho de farol amarelinho no chão na frente dele, girando junto. Os emojis de carro também ganham farol.
4. **🚦 Trânsito que dá pra ver (estilo Google):** a rota virou um **risco fino** na cor do 🎨 e o trânsito vai **por baixo, numa faixa larga**: 🟢 verde livre, 🟡 amarelo lento, 🔴 vermelho pesado, vinho parado (o âmbar antigo, fino e quase da cor da rota, sumia). Os trechos parados que o TomTom manda também viram faixa larga por baixo do risco.

**Dados:** Nenhuma mudança no banco (a luz escolhida continua no `toba_drive_prefs` deste aparelho, igual ao botão 🌗).

**Como testar (Navegar):** 🚀 Partiu › 🎨 › Luz do mapa › 🌙 Noite: o GT fica claro e com farol no chão. Dá zoom pra fora e pra dentro com os dedos: o carango fica do mesmo tamanho. Troca pra ☀️ Dia: farol some. Com o 🚦 ligado: risco fino da rota com a faixa verde/amarela/vermelha larga por baixo, e as outras ruas coloridas também.

**Commit sugerido:** `v1.71 - Investimentos sem botoes rapidos de valor/data e sem a frase do cafe no resgatado + Navegar com carango de tamanho fixo, luz do mapa no Personalizar, farol aceso de noite e transito verde/amarelo/vermelho largo por baixo do risco da rota`

## v1.72 — 🧭 Navegar: trânsito sem o verde e busca que acha o número da casa

**Arquivos alterados:** `TobaDrive/js/drive-map.js`, `TobaDrive/js/drive-route.js`, `sw.js` (versão `toba-v33`), `CLAUDE.md`

1. **🚦 Tchau, verde:** o trânsito livre (verde) saiu de novo, porque a cidade inteira ficava verde. Continua só 🟡 amarelo lento, 🔴 vermelho pesado e vinho parado, largo por baixo do risco fino da rota.
2. **🔎 Rua + número:** "Rua dos Otonis 570" agora acha a casa certa, e não só a rua. Quando a busca tem número, o Navegar procura primeiro no TomTom e depois no Mapbox e só aceita o resultado que tem aquele número. Se nenhum dos dois achar (ou estiver sem cota), cai na busca de sempre.

**Dados:** Nenhuma mudança no banco.

**Como testar:** Navegar › buscar "Rua dos Otonis 570": aparece "Rua dos Otonis, 570 · Vila Clementino · São Paulo" e o pino cai na porta. Buscar só o nome de um lugar (ex.: um café): continua igual. 🚀 Partiu com o 🚦 ligado: rua livre sem cor, só amarelo/vermelho.

**Commit sugerido:** `v1.72 - Navegar sem o verde do transito e busca de endereco com numero da casa (TomTom e Mapbox antes do Nominatim)`

## v1.73 — 🧭 Navegar: trânsito colado na rota, botão 3D/2D, Cloba lá em cima, 🏁 Cheguei e radares com limite

**Arquivos alterados:** `TobaDrive/TobaDrive-Navegar.html`, `TobaDrive/css/navegar.css`, `TobaDrive/js/drive-map.js`, `TobaDrive/js/drive-route.js`, `TobaDrive/js/drive-game.js`, `TobaDrive/js/navegar.js`, `sw.js` (versão `toba-v34`), `CLAUDE.md`

1. **🚦 Trânsito de verdade na rota:** antes a faixa larga era a rua inteira do mapa, então a pista do lado (tipo a expressa da 23 de Maio) ficava amarelona e parecia a rota, enquanto a rota de verdade ficava sem cor. Agora o Navegar confere, de 8 em 8 metros da rota, qual rua do trânsito está colada nela e indo no **mesmo sentido**, e pinta a faixa larga só embaixo do risco da rota. As outras ruas continuam com trânsito, mas numa **linha fininha e meio apagada**. Continua sem o verde (v1.72): só 🟡 lento, 🔴 pesado e vinho parado.
2. **3D / 2D no mapa:** botão redondo à direita, acima do velocímetro. **3D** = câmera de jogo inclinada; **2D** = vista de cima, ainda girando com o carro. É a mesma opção do 🎮 Mapa de jogo das configurações.
3. **🤡 Cloba lá em cima:** o balão do copiloto saiu de baixo (onde o olho fica no mapa) e foi pra logo embaixo da manobra. Se tiver o "Depois:", ele desce um tiquinho.
4. **🏁 Cheguei:** faltando até 1,5 km, aparece o botão verde **Cheguei** do lado do Encerrar (que vira só ✕). Conta como chegada de verdade: histórico, conquistas, fantasma e o "Já fui" do Places. Bom pra quando estaciona na rua do lado.
5. **📸 Radares do OpenStreetMap:** já existiam desde v1.68, mas eram bolinhas que sumiam quando a rota era redesenhada (trocar cor no 🎨, trânsito, desvio). Agora são **plaquinhas com o limite** (ou 📸 quando o OSM não diz o limite) numa camada própria do mapa, que não some. A busca pega também os radares mapeados como `enforcement=maxspeed` (com o limite da relação), tenta 2 espelhos do Overpass se o principal estiver lotado e **guarda no celular por 7 dias** (a volta pra casa nem pergunta de novo). O aviso diz o limite ("Radar em 300 metros... Limite de 50.") e, no começo, um toast conta quantos radares tem no caminho.

**Dados:** Nenhuma mudança no banco. Novo `localStorage["toba_drive_radar_cache"]` (radares por caixa, só deste aparelho, até 15 caixas, 7 dias): conveniência, pode apagar.

**Como testar:** 🚀 Partiu com o 🚦 ligado num horário de pico: a rota (risco fino) ganha a faixa amarela/vermelha larga só onde ELA está lenta, e as ruas do lado ficam com linha fina. Toca no **2D** e no **3D** no mapa. Espera uma piada do Cloba: aparece embaixo da manobra. Perto do destino: 🏁 Cheguei, e o resumo da viagem aparece como chegada. Rota que passa por radar conhecido: plaquinha com o limite e o aviso a 400 m.

**Commit sugerido:** `v1.73 - Navegar com transito casado na rota (faixa larga so na rota, fino nas outras ruas), botao 3D/2D no mapa, Cloba la em cima, botao Cheguei e radares do OSM com limite e cache`

---

## v1.74 — ☁️ Conta: tchau botão do Google, olá 🔑 criar senha

**Arquivos que mudaram:** `assets/toba-cloud.js`, `sw.js` (cache `toba-v35`), `CLAUDE.md` (seção 4.2), `PATCH-NOTES.md`.

1. **Sem login com Google:** o Rafa desligou o Google no Firebase (no APK o Google não deixa entrar de dentro do app, e quem tentava "Criar conta" com o mesmo Gmail levava "esse e-mail já tem conta"). O botão saiu da tela de entrar, em todo lugar. Agora é só e-mail + senha.
2. **🔑 Esqueci / criar senha:** o antigo "🤡 Esqueci a senha" ganhou nome novo e um aviso embaixo: quem entrava com Google digita o Gmail e toca nele. Chega o link do Firebase, escolhe a senha e entra. **É a mesma conta, com os mesmos dados** (mesmo uid na nuvem).
3. **"Esse e-mail já tem conta" no Criar conta:** em vez de travar, a tela volta sozinha pro **Entrar** (com o e-mail já digitado) e explica pra tocar no 🔑. Senha errada também lembra do 🔑.
4. **☁️ Conta logada com Google:** o item virou **🔑 Criar senha** (some quando a conta já tem senha).

**Dados:** Nenhuma mudança no banco nem nas chaves. Conta e dados na nuvem continuam onde estavam.

**Como testar:** Sai da conta (ou abre no APK) › ☁️ Conta › Entrar: não tem mais botão do Google. Digita o Gmail › 🔑 Esqueci / criar senha › abre o e-mail, cria a senha › Entrar com e-mail + senha: aparecem teus dados de sempre. Teste extra: Criar conta com esse mesmo Gmail cai no Entrar com o aviso do 🔑.

**Commit sugerido:** `v1.74 - Conta sem login com Google (so e-mail e senha), botao Esqueci/criar senha pra conta antiga do Google e aviso quando o e-mail ja tem conta`

---

## v1.75 — 🚘 Toba no Android Auto: o 🧭 Navegar foi pro painel do carango (APK 1.4)

**Arquivos novos/alterados:** `TobaAndroid/app/build.gradle` (versionCode 5 / versionName 1.4, Car App Library, pasta `auto`), `TobaAndroid/build.gradle`, `TobaAndroid/app/src/main/AndroidManifest.xml`, `TobaAndroid/app/auto/br/com/toba/auto/` (NOVO: `TobaCarAppService.java`, `TobaCarSession.java`, `HomeScreen.java`, `SearchScreen.java`, `RecentScreen.java`, `PreviewScreen.java`, `NavEngine.java`, `MapRenderer.java`, `Maneuvers.java`, `Voice.java`, `NavService.java`, `TobaApi.java`, `Route.java`, `Place.java`, `Geo.java`, `AutoStore.java`), `TobaAndroid/app/src/main/res/xml/automotive_app_desc.xml` (NOVO), `TobaAndroid/app/src/main/res/drawable/ic_turn_*.xml` (NOVOS, 10 ícones de manobra), `TobaAndroid/README.md` (seção 6), `CLAUDE.md` (seções 1, 2, 3.14 e 4.1), `PATCH-NOTES.md`.

1. **O Toba aparece no Android Auto:** na tela do carro, ícone de apps → **Toba**. Abre o mapa com o carango no meio, seguindo o rumo, de dia claro e de noite escuro (vai junto com o farol do carro).
2. **Buscar e Recentes:** busca pelo TomTom (o mesmo do Navegar do site), já perto de onde você está, com a distância de cada resultado. O teclado só abre com o carro parado (regra do Android Auto); andando, use os **Recentes** (os últimos 12 destinos).
3. **Prévia da rota:** antes de sair, o mapa mostra a rota inteira, o tempo, os km e quanto o trânsito tá comendo ("🚦 +8 min de trânsito" ou "✅ caminho livre"). **Bora!** começa.
4. **Navegando:** cartão da próxima manobra com seta, nome da rua e distância, a manobra seguinte embaixo, chegada prevista colorida pelo trânsito (verde, amarelo, vermelho) e a voz do Toba em pt-BR que abaixa a música ("Em 400 metros, vire à direita na Rua Augusta"). Saiu da rota? "Recalculando. Calma que o Cloba acha outro caminho." Chegou: **🏁 Chegou! Nunca foi sorte, Cloba. Nunca foi sorte.** Botões **Parar** e **Mudo/Som**.
5. **🧪 Simular:** na prévia, o botão **Simular** dirige sozinho a 50 km/h pela rota. Dá pra testar tudo no PC (DHU) ou parado na garagem.
6. **Funciona com a tela do celular apagada:** enquanto tem rota, aparece a notificação "🧭 Navegar no Android Auto" e o GPS segue firme.
7. **"Ok Google, navegar até ... com o Toba":** o Android Auto pode mandar o destino pelo Assistente (em app de fora da loja às vezes o Google não oferece; aí é pelo Buscar).
8. **Sem chave nova no APK:** o carro lê as chaves do TomTom e do Mapbox do próprio site. Trocou a chave lá? O carro pega sozinho.

**Dados:** Nenhuma mudança nos bancos do site (`TOBA_DRIVE_DB` e o resto continuam iguais, nada é apagado). O que é do carro fica numa gaveta nova do próprio app no celular (`toba_auto`: recentes, mudo e um diário das viagens do carro). Os ⭐ favoritos, os km navegados e as conquistas do Navegar do site ainda não conversam com o carro (fica pra um próximo patch, pela ponte do app). APK novo: **1.4** (versionCode 5), instala **por cima** do 1.3 com a mesma chave `.jks`, sem perder nada.

**Como testar:** gerar o APK 1.4 assinado (README do TobaAndroid, seção 1) e instalar por cima. No celular: Android Auto → tocar 10× em "Versão" → ⋮ → Configurações do desenvolvedor → **Fontes desconhecidas**. **No PC:** SDK Manager → SDK Tools → "Android Auto Desktop Head Unit Emulator"; Android Auto → ⋮ → Iniciar servidor da unidade principal; `adb forward tcp:5277 tcp:5277` e abrir o `desktop-head-unit.exe` (passo a passo na seção 6.2 do README). No DHU: Toba → libera a localização no celular → Buscar "padaria" → escolher → Simular: o carango anda, a voz fala as manobras e no fim chega com o 🏁. **No Peugeot:** plugar o celular, Toba no menu de apps, Buscar parado → Bora!.

**Commit sugerido:** `v1.75 - Android Auto no APK 1.4: Navegar na tela do carro com busca TomTom, recentes, previa da rota com transito, manobra com voz, recalculo, chegada, simulador e mapa Mapbox dia/noite`

---

## v1.76 — 📍 GPS liberado no app Toba (APK 1.5)

**Arquivos que mudaram:** `TobaAndroid/app/src/main/java/br/com/toba/app/MainActivity.java`, `TobaAndroid/app/build.gradle` (versionCode 6 / versionName 1.5), `TobaAndroid/app/auto/br/com/toba/auto/NavEngine.java`, `TobaDrive/js/navegar.js`, `TobaDrive/TobaDrive-Navegar.html`, `sw.js` (cache `toba-v36`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **GPS dentro do app:** o Navegar e o Toba Places agora pegam a localização no APK. Antes o WebView negava calado e aparecia "Sem permissão de localização" mesmo com a permissão do Android liberada. Agora o app libera o GPS pro site do Toba (só pro nosso endereço) e, se a permissão do Android faltar, pede na hora.
2. **Tchau aviso do APK:** o "No app Toba (APK) o GPS ainda não tá liberado" saiu de vez do Navegar. No app, o erro de permissão ensina o caminho certo (Configurações › Apps › Toba › Permissões), não o cadeado do Chrome.
3. **Android Auto:** se a localização foi liberada no celular com o carro já aberto, o GPS liga sozinho na hora de traçar a rota (antes só ligava ao reabrir a tela).

**Dados:** Nenhuma mudança nos bancos nem nas chaves. Nada é apagado.

**Como testar:** gerar o APK 1.5 assinado e instalar por cima (`adb install -r`). Abrir o Toba › Racing › 🧭 Navegar: o carango aparece onde você está, sem o aviso amarelo. Toba Places › mapa: o ponto azul aparece. No carro: Android Auto › Toba › Buscar › destino › Bora!.

**Commit sugerido:** `v1.76 - GPS liberado no app Toba (APK 1.5): WebView libera a localizacao pro Navegar e pro Places, aviso do APK so em versao antiga e Android Auto liga o GPS ao tracar a rota`

## v1.77 — 🧭 Navegar: pedidos da Milena (todo carango em 3D, rota que não morre no bloqueio, 🏁 Cheguei no finalzinho e bolinha de skin)

**Arquivos que mudaram:** `TobaDrive/js/drive-models.js`, `TobaDrive/js/drive-metrics.js`, `TobaDrive/js/drive-map.js`, `TobaDrive/js/navegar.js`, `TobaDrive/js/drive-game.js`, `TobaDrive/js/drive-route.js`, `TobaDrive/TobaDrive-Navegar.html`, `TobaDrive/css/navegar.css`, `TobaAndroid/app/auto/br/com/toba/app/MainActivity.java` e `TobaBridge.java` (mudaram de pasta, ver abaixo), `TobaAndroid/app/auto/br/com/toba/auto/NavService.java`, `TobaAndroid/app/build.gradle` (versionCode 7 / versionName 1.6), `sw.js` (cache `toba-v37`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Todo carango em 3D:** acabou o emoji de lado no mapa (o "carro de F1 de lado" que a Milena zoou). Cada carango do 🎨 virou modelo 3D de verdade, igual o Toba GT: 🚗 Carrinho, 🐢 tartaruga com casco, 🏍️ Motoca com piloto, 🚕 Táxi amarelo com plaquinha acesa, 🚓 Viatura preta e branca com giroflex, 🚌 Busão, 🛻 Picape com caçamba, 🏎️ Max Tobasten (F1 de roda de fora com as asas), 🚀 Foguete com fogo atrás, 🛸 OVNI com cúpula acesa e 👻 Fantasma. Pintados na cor da rota (menos os de cor de fábrica), farol de noite nos que têm farol, todos do mesmo tamanho na tela.
2. **Rota não morre mais com o celular bloqueado:** a viagem em andamento fica guardada no aparelho a cada 5 segundos. Se o app recarregar (celular caiu, bloqueou, o Android fechou), ao abrir o Navegar de novo a rota volta sozinha daqui até o destino, com o mesmo começo de viagem, os km e o caminho ("🔄 Rota de volta, piloto!"). Desbloqueou a tela: o GPS liga de novo na hora. Viagem esquecida por mais de 3 h vira "encerrada" no histórico com os km que rodou (nada se perde).
3. **APK 1.6, rota rodando com a tela apagada:** no 🚀 Partiu o app liga um aviso fixo "🧭 Navegando no Toba" (serviço do Android), não pausa a página, manda o GPS do celular pra ela e fala as manobras com a voz do Android enquanto a tela está apagada. Se o Android matar a página por falta de memória, a janela reabre sozinha e a rota volta.
4. **🏁 Cheguei só no finalzinho:** aparece faltando 250 m (era 1,5 km).
5. **Bolinha de skin:** em cima do 3D/2D tem uma bolinha com o carango atual; cada toque troca pro próximo carango destravado, sem abrir o 🎨.

**Dados:** Chave nova `toba_drive_active` (só deste aparelho, fora da nuvem): viagem em andamento, apagada quando a viagem termina. O `TOBA_DRIVE_DB` não mudou de formato. Nada é apagado. Antes, sair da página no meio da rota encerrava a viagem na hora; agora ela fica guardada e volta.

**APK 1.6 (um passo antes de gerar):** o `MainActivity.java` e o `TobaBridge.java` mudaram de casa pra `TobaAndroid/app/auto/br/com/toba/app/` (mesmo pacote; lá o Cloba consegue editar direto, sem `.novo`). **Apague os dois antigos**, senão dá "duplicate class":
`Remove-Item TobaAndroid\app\src\main\java\br\com\toba\app\MainActivity.java, TobaAndroid\app\src\main\java\br\com\toba\app\TobaBridge.java`
Depois Generate Signed APK (mesma chave) e `adb install -r`. Sem o APK novo o site já guarda e devolve a rota; o APK é o que segura GPS e voz com a tela apagada.

**Como testar:** Navegar › destino › 🚀 Partiu: tocar na bolinha em cima do 2D/3D e ver os carangos 3D trocando (os trancados pulam). No caminho, bloquear o celular uns minutos: no APK 1.6 aparece "🧭 Navegando no Toba" na barra e a voz segue; desbloqueando, o mapa está no lugar certo. Fechar o app pelo multitarefa no meio da rota e abrir o Navegar de novo: volta pra rota. Chegando: o 🏁 Cheguei só aparece nos últimos 250 m.

**Commit sugerido:** `v1.77 - Navegar: todo carango em 3D, rota volta sozinha depois do celular bloquear (APK 1.6 segura GPS e voz com a tela apagada), Cheguei so nos ultimos 250 m e bolinha de skin`

## v1.78 — 🚘 Android Auto clean estilo Waze (mapa 3D, velocidade + placa da rua) e rota junta carro ↔ celular

**Arquivos que mudaram:** `TobaDrive/TobaDrive-Auto.html` (novo), `TobaDrive/css/auto-map.css` (novo), `TobaDrive/js/auto-map.js` (novo), `TobaDrive/js/navegar.js`, `TobaDrive/js/drive-route.js`, `sw.js` (cache `toba-v38`), `TobaAndroid/app/auto/br/com/toba/auto/` (`WebMap.java`, `CarMap.java` e `DriveSync.java` novos; `NavEngine.java`, `HomeScreen.java`, `TobaCarSession.java`, `Route.java`, `TobaApi.java`, `Maneuvers.java`, `MapRenderer.java`, `AutoStore.java`), `TobaAndroid/app/auto/br/com/toba/app/MainActivity.java` e `TobaBridge.java`, `TobaAndroid/app/src/main/res/drawable/ic_map_3d.xml`, `ic_map_2d.xml`, `ic_map_skin.xml` (novos), `TobaAndroid/app/build.gradle` (versionCode 8 / versionName 1.7), `TobaAndroid/README.md`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Mapa 3D clean na tela do carro:** saiu o mapa de "páginas amarelas". Agora é o mesmo Mapbox 3D do Navegar (prédios, modo noturno que segue o farol do carro), com o carro em seta seguindo a rua e o zoom acompanhando a velocidade.
2. **Tchau quadradão preto:** a manobra virou uma pílula pequena em cima à esquerda (seta + distância + rua) e a chegada uma pílula embaixo (hora, minutos, km, cor do trânsito). Os cartões grandes do Android Auto não aparecem mais.
3. **Velocidade do carro + placa da rua:** bolinha com os km/h embaixo à esquerda e, do lado, a plaquinha redonda do limite da rua (quando a TomTom sabe). Passou do limite: a bolinha fica vermelha.
4. **2D/3D e 🎨 skin com 1 toque:** dois botões no canto do mapa. A skin troca a cor da rota (Toba, Céu, Neon, Clean, Max Tobasten) e fica guardada.
5. **Trânsito só na rota:** nada de rua inteira pintada de verde. Só os trechos lentos da SUA rota, em amarelo/vermelho, e só pra frente do carro.
6. **Rota junta, estilo Waze:** começou a rota no carro, o 🧭 Navegar do celular abre a mesma rota sozinho (calado, quem fala é o carro). Deu Partiu no celular com o carro conectado, o carro sai navegando ("📱 Rota do celular"). Parou ou chegou de um lado, o outro encerra junto. Dá pra ir de tela do celular apagada.
7. **Plano B:** sem internet pro mapa 3D (ou se ele não carregar em 25 s), volta o mapa de imagens antigo com os cartões do Auto, pra nunca ficar sem rota.

**O que não dá pra tirar:** a faixa de botões do próprio Android Auto (Parar e Mudo/Som, do lado direito) e o cantinho dos botões do mapa (2D/3D e 🎨) são desenhados pelo carro, não pelo Toba. No plano B os cartões do Auto voltam.

**Dados:** Nenhuma mudança nos bancos nem chave nova do site. No app, duas preferências novas do carro em `toba_auto` (`map3d` e `skin`). Nada é apagado.

**APK 1.7:** Generate Signed APK (mesma chave) e **instalar por cima pelo KingInstaller** (não pelo adb, senão o Toba some do carro). O site também precisa subir (página nova `TobaDrive-Auto.html`): sem o push o carro cai no plano B.

**Como testar:** DHU no PC (README do TobaAndroid seção 6.2) › Toba: mapa 3D escuro sem cartão preto. Buscar › destino › Simular: pílula da manobra em cima, velocidade + placa embaixo, trânsito só na rota. Tocar 🧊 (vira 2D) e 🎨 (troca a cor). Com a rota rodando no carro, abrir o 🧭 Navegar no celular: mesma rota. Encerrar no celular: o carro para. Dar Partiu no celular: o carro segue.

**Commit sugerido:** `v1.78 - Android Auto clean estilo Waze (mapa 3D do Toba, velocidade + placa da rua, 2D/3D e skin, transito so na rota) e rota junta entre carro e celular (APK 1.7)`

## v1.79 — 🚘 Android Auto: o 🎨 troca a luz do mapa (Auto, Amanhecer, Dia, Entardecer, Noite)

**Arquivos que mudaram:** `TobaDrive/js/auto-map.js`, `TobaAndroid/app/auto/br/com/toba/auto/CarMap.java`, `TobaAndroid/app/build.gradle` (versionCode 9 / versionName 1.8), `sw.js` (cache `toba-v39`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **🎨 = luz do mapa:** o botão do carro agora passa por Auto (dia ou noite pelo farol do carro), Amanhecer, Dia, Entardecer e Noite, igual a 🌗 do Navegar do celular. Antes ele trocava a cor da rota.
2. **Rota sempre azul:** a linha da rota fica num azul só, em qualquer luz.
3. **Painel acompanha:** no Entardecer e na Noite as pílulas ficam escuras; no Amanhecer e no Dia, claras.

**Dados:** Nenhuma mudança. A escolha continua na mesma preferência `skin` do `toba_auto` (quem estava na skin 2 cai no Dia, por exemplo).

**APK:** o mapa muda só com o push do site. O APK 1.8 só corrige o nome no aviso do botão (o 1.7 ainda fala "🎨 Neon" etc.); pode gerar junto com a próxima mexida no app, sempre pelo KingInstaller.

**Como testar:** DHU › Toba › Buscar › destino › Simular. Tocar no 🎨 várias vezes: o mapa passa por amanhecer, dia, entardecer e noite, a rota fica azul.

**Commit sugerido:** `v1.79 - Android Auto: botao de skin troca a luz do mapa (auto, amanhecer, dia, entardecer, noite) e a rota fica sempre azul`

## v1.80 — 🚘 Android Auto: prévia com 2–3 rotas, ⭐ favoritos, botões em ícone, limite da rua sempre, faixas, 📸 radares e trânsito em volta

**Arquivos que mudaram:** `TobaDrive/js/auto-map.js`, `TobaDrive/css/auto-map.css`, `TobaDrive/TobaDrive-Auto.html`, `TobaDrive/js/drive-core.js`, `assets/toba-common.js`, `sw.js` (cache `toba-v40`), `TobaAndroid/app/auto/br/com/toba/auto/` (`FavScreen.java` novo; `PreviewScreen.java`, `HomeScreen.java`, `NavEngine.java`, `Route.java`, `TobaApi.java`, `CarMap.java`, `WebMap.java`, `AutoStore.java`, `DriveSync.java`), `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/src/main/res/drawable/ic_car_*.xml` (7 novos), `TobaAndroid/app/build.gradle` (versionCode 9 / versionName 1.8), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Prévia com 2 ou 3 caminhos:** o TomTom manda até 2 alternativas (mesma 1 rota da cota). Cada uma numa linha curtinha: "19 min · via Av. 23 de Maio" e "12 km · 🟢 livre · ⚡ mais rápida" (ou "+4 min"). Tocar numa troca a rota azul no mapa; as outras ficam cinza. O Simular continua. A fonte do cartão é do Android Auto (não dá pra mudar), por isso o texto encurtou.
2. **⭐ Favoritos no carro:** os favoritos do 🧭 Navegar do celular aparecem no botão ⭐ do carro. O site manda a lista pro app toda vez que abre uma página no app e quando mexe no Navegar.
3. **Botões em ícone:** em cima 🔍 Buscar, ⭐ Favoritos, 🕘 Recentes e 🔇 Mudo (navegando: ✖️ Parar e 🔇 Mudo). Na direita: 2D/3D, 🎯 Centralizar e 🎨 Luz do mapa. O Android Auto esconde os da direita quando ninguém mexe.
4. **Limite da rua sempre:** sem rota (ou em trecho que a rota não sabe), o app pergunta o limite da rua pro TomTom pela posição do carro (a cada 15 s / 120 m andando, trava de 1200 por dia). A bolinha da velocidade fica vermelha passando do limite.
5. **Rua atual:** pílula embaixo, do lado da chegada, com o nome da rua onde o carro tá.
6. **Faixas:** chegando numa saída/conversão onde o TomTom tem o dado, aparece embaixo da manobra a fileira de faixas, com as que servem acesas.
7. **📸 Radares:** os mesmos radares do OpenStreetMap do Navegar (cache de 7 dias, sem chave nem API nova). No mapa com a plaquinha do limite; a 450 m de um radar na frente aparece "📸 50 · 300 m" embaixo da manobra e a voz avisa uma vez.
8. **Rota por trás dos prédios + mais fina:** a rota, o trânsito e a seta aparecem meio transparentes quando um prédio tapa. Rota e seta mais finas. 🏁 bandeirinha no destino.
9. **Trânsito em volta:** as ruas lentas em volta aparecem fininhas em amarelo, vermelho e vinho (verde nunca). Na rota continua o trânsito do TomTom por cima do azul.

**Dados:** Nenhuma mudança nos bancos do site. No app, `toba_auto` ganhou `favs` (cópia dos ⭐ do site, quem manda é o site) e a trava `limits_day`/`limits_n`. O mapa do carro lê e grava o mesmo cache de radares do Navegar (`toba_drive_radar_cache`). Nada é apagado.

**APK 1.8 (precisa):** Generate Signed APK (mesma chave) e **instalar por cima pelo KingInstaller**. Sem o APK novo o site já mostra rota fina, bandeirinha, trânsito em volta e radares; os ícones, favoritos, prévia com 3 rotas, limite sem rota, faixas e rua atual vêm com o 1.8. Depois de instalar, abrir o Toba no celular uma vez (manda os ⭐ pro carro).

**Como testar:** DHU › Toba: ícones em cima; ⭐ lista os favoritos do Navegar. 🔍 › destino: 2–3 caminhos, tocar troca a rota no mapa. Simular: limite da rua, rua atual embaixo, faixas antes das saídas, 📸 nos radares, ruas lentas em amarelo/vermelho em volta, 🏁 no destino. Parado sem rota: a placa do limite aparece.

**Commit sugerido:** `v1.80 - Android Auto: previa com 2-3 rotas, favoritos do Navegar, botoes em icone, limite da rua sempre, rua atual, faixas, radares, transito em volta e rota por tras dos predios (APK 1.8)`

## v1.81 — 🚘 Android Auto: parte de baixo do mapa repaginada (minutos grandes, barrinha, placa grudada, rua no meio) e 🤡 piadinhas do Cloba na viagem

**Arquivos que mudaram:** `TobaDrive/TobaDrive-Auto.html`, `TobaDrive/css/auto-map.css`, `TobaDrive/js/auto-map.js`, `TobaDrive/js/drive-map.js`, `sw.js` (cache `toba-v41`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Chegada mais clara:** em vez da hora grandona (que parecia cronômetro), agora vem **32 min** grande, na cor do trânsito, e "28 km · chega 01:21" pequeno do lado.
2. **Barrinha de progresso:** embaixo da chegada, enchendo até o destino.
3. **Velocidade + placa num bloco só:** a plaquinha do limite fica grudada em cima da bolinha da velocidade, tipo Waze.
4. **Rua atual no meio:** a pílula da rua foi pro meio, embaixo da seta. Em tela estreita ela desliza pro lado da chegada pra não encavalar.

5. **🤡 Cloba no carro:** piadinha falada (e num balão embaixo da manobra) nos marcos da viagem, uma vez cada: partiu, metade do caminho, faltam 10 min ("segura o xixi que tá chegando!"), faltam 5, último quilômetro, trânsito parado, viagem de mais de 1 h e, se passar 12 km/h do limite, uma bronca (no máximo a cada 5 min). Nunca fala em cima de manobra (espera ela ficar a mais de 400 m) e o 🔇 cala ele também.

6. **🧭 Navegar do celular igual ao carro:** a rota e o trânsito também aparecem meio transparentes atrás dos prédios no mapa 3D do celular.

O velocímetro continua na esquerda: os botões do Android Auto ficam sempre na direita e ele ficaria por baixo deles.

**Dados:** Nenhuma mudança.

**APK:** não precisa, é só o site (a voz usa a ponte `say` que já veio no APK 1.8). Depois do push, fechar o Toba no celular e abrir de novo pro carro pegar a página nova.

**Como testar:** DHU › Toba › 🔍 › destino › Simular: embaixo à esquerda a bolinha com a placa grudada, "XX min" grande e a barrinha andando; a rua atual no meio embaixo.

**Commit sugerido:** `v1.81 - Android Auto: chegada com minutos grandes e barrinha de progresso, placa do limite grudada na velocidade, rua atual no meio, piadinhas do Cloba nos marcos da viagem e rota aparecendo atras dos predios no Navegar do celular`

## v1.82 — 🚘 Android Auto: ícones da direita novos (3D/2D escrito e 🧭 bússola) e 📸 radar da pista do outro lado não avisa mais

**Arquivos que mudaram:** `TobaAndroid/app/src/main/res/drawable/ic_map_3d.xml`, `ic_map_2d.xml` e `ic_car_center.xml`, `TobaAndroid/app/auto/br/com/toba/auto/HomeScreen.java`, `TobaAndroid/app/build.gradle` (versionCode 10 / versionName 1.9), `TobaDrive/js/auto-map.js`, `TobaDrive/js/drive-route.js`, `sw.js` (cache `toba-v42`), `PATCH-NOTES.md`.

1. **Ícone do 2D/3D:** saiu o mapinha dobrado (que ficava tronxo). Agora o botão vem escrito **3D** ou **2D**, mostrando o modo de agora; tocar troca.
2. **Centralizar = 🧭 bússola** (era a mira). A 🎨 paleta da luz do mapa continua.
3. **📸 Radar só da tua pista:** antes o carro avisava radar que tava na mão contrária (ou na rua do lado) só por estar perto e mais ou menos na frente. Agora, com rota, só avisa radar a até 18 m da linha da rota e na frente do carro; sem rota, só o que tá na frente e no máximo 12 m pro lado. No mapa os radares continuam todos aparecendo.
4. **Mesmo conserto no 🧭 Navegar do celular:** o radar "da rota" era tudo a até 40 m da linha (pegava a pista do outro sentido); agora é até 18 m.

**Dados:** Nenhuma mudança.

**APK 1.9:** precisa pros ícones (moram no app). Generate Signed APK e instalar por cima **pelo KingInstaller**. O conserto do radar é só site: vale com o push, mesmo no APK 1.8.

**Como testar:** DHU › Toba › tocar no mapa: na direita "3D", 🧭 e 🎨. Simular numa avenida de mão dupla com radar só de um lado: no sentido sem radar a voz fica quieta.

**Commit sugerido:** `v1.82 - Android Auto: botao 3D/2D escrito e bussola no centralizar (APK 1.9); radar da pista do outro sentido nao avisa mais (carro e celular)`

## v1.83 — Pacote da lista do Rafa (5 patches num commit só)

**Arquivos que mudaram:** `TobaBank/js/gastos.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/routine-alerts.js`, `assets/toba-cloud.js`, `assets/toba-common.css`, `CLAUDE.md`, `sw.js` (cache `toba-v43`), `PATCH-NOTES.md`.

### 💳 Gastos: parcelas do mês entram nas categorias
1. **Gastos por categoria** agora soma as compras à vista **e as parcelas do mês** de cada categoria (igual o histórico dos meses já fazia). Ex.: Cuidados = Shampoo 36,00 + Kérastase 37,99 + Pomada 29,95 = **R$ 103,94**. A % de cada barra é sobre o total variável do mês (à vista + parcelas).
2. **Filtro da categoria:** o "Total no mês" e a "Média" contam as parcelas também ("em 1 compra + 2 parcelas", média "por lançamento").
3. Com filtro ligado, a sanfona **Parcelas do mês** também mostra só as da categoria (contador "2/12"). Categoria que só tem parcela no mês agora aparece nas barras e dá pra filtrar.

**Dados:** Nenhuma mudança (é só conta na tela).

**Como testar:** Gastos › Mês › tocar em 🧴 Cuidados: barra e quadradinho com R$ 103,94, Parcelas do mês mostrando Kérastase e Pomada.

### ☁️ Aviso de "sem Conta Toba = sem backup"
1. **No portal**, quem usa o Toba **sem Conta Toba** (e já tem algum dado) vê um aviso pequeno logo abaixo do cabeçalho: *"Teu Toba tá sem backup · Sem conta, tudo mora só neste navegador: limpou os dados do site, foi pro saco. 💩"*, com o botão **☁️ Criar Conta Toba** (abre a ☁️ já em "Criar conta").
2. **✕** esconde por 30 dias (toast "te lembro daqui a 30 dias"). Entrou na conta, o aviso some na hora; saiu da conta, ele volta. Aparelho zerado (sem nenhum dado) não vê aviso.
3. A tela de login da ☁️ agora fala a real: "Sem conta, continua tudo só neste aparelho: se limpar os dados do navegador, some junto."
4. **Conferido:** os 8 bancos sobem pra nuvem (Bank, Health, Routine, Kitchen, Racing, Tourism, Drive e Perfil) + as preferências dos cards. Ficam só no aparelho (de propósito, são ajustes de tela): as escolhas do 🧭 Navegar (voz, carango, luz, velocímetro), o período do gráfico da Pesagem, o estilo do mapa do Places, cache de radar e o treino/receita em andamento.

**Arquivos:** `assets/toba-cloud.js` (`tobaCloudRenderNag`, `tobaCloudHasLocalData`, ações `tobaCloudNagCreate`/`tobaCloudNagLater`), `assets/toba-common.css` (`.tc-nag*`).

**Dados:** Nenhuma mudança nos bancos. Campo novo `nagUntil` dentro do `toba_cloud_state` (só o toba-cloud grava).

**Como testar:** aba anônima com algum dado (ou sair da conta) › portal mostra o aviso › ☁️ Criar Conta Toba abre o cadastro › ✕ some e não volta ao recarregar. Logado: nada de aviso.

### ✅ Routine: "Feito" da notificação conta assim que abre o app
1. **O BO:** o "✅ Feito" tocado na notificação do APK ficava numa fila do Android, e só a página da **Rotina** lia essa fila. Abrindo o app no portal (ou no hub do Routine, Perfil, Task, Agenda), a tarefa aparecia como não feita e o XP não vinha até entrar na Rotina.
2. **Agora:** a leitura da fila mudou pro `routine-metrics.js` (`routineAbsorbNativeDone`), que roda em **toda tela** que carrega ele: no load (antes do portal/hub desenharem) e toda vez que o app volta pra frente (`visibilitychange`/`pageshow`). Entra no log do mesmo jeito de antes e solta o "+XP" com o nome da tarefa.
3. **Mais seguro:** banco ilegível ou ainda vazio = não grava e **não tira da fila** (antes um "feito" de tarefa que o banco ainda não tinha, tipo com a nuvem descendo, era descartado). Tarefa que não aparece fica na fila até 30 dias; evento do Calendar continua virando "ciente".
4. Na Rotina nada muda pro usuário: `importNativeRoutineDone()` só chama a regra nova e redesenha.

**Dados:** Nenhuma mudança de formato (entrada no `log` igual à de antes; o anterior vai pro `TOBA_ROUTINE_DB_AUTO_BACKUP`). Não precisa de APK novo.

**Como testar:** no celular, tocar "✅ Feito" numa notificação do Routine (ex. 🧴 Skin care diurno), abrir o app no portal: o card do Routine já mostra feita e aparece o "+XP ... pela notificação". No navegador do PC nada muda (sem ponte, a fila é vazia).

### 🧭 Toba Drive: tudo dentro do Racing, sem "Navegar" e sem SOON
1. **Pasta nova:** o Drive saiu da raiz e foi pra `TobaRacing/TobaDrive/`. A tela principal virou `TobaDrive.html` (era `TobaDrive-Navegar.html`), `js/navegar.js` virou `js/drive.js` e `css/navegar.css` virou `css/drive.css`. Todos os links, o `sw.js` e os `<script>` do `drive-metrics.js` (portal, Perfil, Amigos, Places, Racing, Treinos, Rotina, Task, Agenda, Receitas e Semana) apontam pro lugar novo. **Dados:** nenhuma chave do localStorage mudou (`TOBA_DRIVE_DB`, `toba_drive_prefs`, `toba_drive_active`...), então favoritos, viagens e conquistas ficam onde estão.
2. **Nome:** na tela é **🧭 Toba Drive** em todo canto (card do Racing, cabeçalho, conquistas `dv-*`, avisos, notificação do Auto). Nada de "Navegar".
3. **Racing:** saiu o card 🚘 **Android Auto SOON** (o Auto já abre sozinho no carro). A dica do "Na estrada" agora fala que no app a tela pode apagar.
4. **📌 Do Toba Places:** em vez de chips soltos, um **card por lista** (emoji, nome, "📌 3 pra ir · ✅ 2 · cidade" e quantos lugares). Tocou, abre um **popup** com "📌 Quero ir" e "✅ Já fui" (mais perto em cima quando tem GPS, distância na direita, nota do rolê nos que já foi). Tocou no lugar, a rota sai na hora; 🔎 = sem pino, procura pelo nome.
5. **🏎️ Toba GT 3D** saiu da lista de carangos: carrão de corrida é prêmio do MAX TOBASTEN. Quem estava com ele volta pra ➤ seta sozinho.
6. **Toba dos amigos:** o duelo do 🏁 Toba Racing ficava 0 x 0 pra quem só navega. Agora conta também **🧭 Km no Toba Drive**, **🛣️ Viagens** e **🏁 Chegadas** (mesma conta do card do Racing). Amigo com versão velha aparece "--" até abrir o Toba atualizado.
7. **APK 2.0 (versionCode 11):** o mapa do carro (`WebMap.java`) abre o endereço novo `TobaRacing/TobaDrive/TobaDrive-Auto.html`; textos "Navegar" do carro viraram "Toba Drive".

**Arquivos:** `TobaRacing/TobaDrive/**` (novo lugar), `TobaRacing/TobaRacing-Index.html`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/css/racing-base.css`, `index.html`, `Toba-Perfil.html`, `Toba-Amigos.html`, `TobaTurism/TobaTurism-Places.html`, `TobaHealth/TobaHealth-Treinos.html`, `TobaRoutine/TobaRoutine-{Agenda,Rotina,Task}.html`, `TobaKitchen/TobaKitchen-{Receitas,Semana}.html`, `assets/toba-social.js` (`socialDriveNumbers`, stats `driveKm`/`driveTrips`/`driveArrived`), `assets/amigos.js`, `assets/toba-player.js` (só textos), `assets/portal.js`, `assets/toba-maps.js` (comentários), `TobaAndroid/app/build.gradle`, `TobaAndroid/app/auto/**` (`WebMap.URL` + textos), `TobaAndroid/README.md`.

**⚠️ Antes do commit:** apagar a pasta antiga **`TobaDrive/` da raiz** (`git rm -r TobaDrive` ou apagar no Explorer). A IA não consegue apagar arquivo no PC. Depois do push, gerar o **APK 2.0** e instalar **pelo KingInstaller** (o APK 1.9 ainda procura o mapa do carro no endereço velho; sem o 2.0 o carro cai no mapa de imagens).

**Como testar:** Racing › 🧭 Toba Drive (sem card SOON) › 📌 Do Toba Places › tocar numa lista › popup › tocar num lugar = rota. 🎨 sem o Toba GT 3D. Toba dos amigos › duelo do Racing com Km no Toba Drive / Viagens / Chegadas. No carro (DHU), depois do APK 2.0: mapa 3D abre normal.

**Commit sugerido:** `v1.83 - Gastos: parcelas do mes somam nas categorias e no filtro + Feito da notificacao do Routine conta em qualquer tela + Toba Drive dentro do Racing (sem Navegar, sem SOON, listas do Places em popup, APK 2.0) (+ demais patches da lista)`

---

## v1.84 — 🧘 Alongamento em casa (10/20 min com bonequinho) e 🚶 Caminhada / Corrida repaginada com GPS

**Arquivos novos/alterados:** `TobaHealth/js/sessao-alongamento.js` (NOVO), `TobaHealth/js/sessao-caminhada.js` (NOVO), `TobaHealth/css/alongamento.css` (NOVO), `TobaHealth/css/caminhada.css` (NOVO), `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/treinos.js`, `TobaHealth/js/sessao.js`, `TobaHealth/js/health-metrics.js`, `TobaHealth/js/hall-shared.js`, `assets/toba-player.js`, `sw.js` (arquivos novos no PRECACHE, versão toba-v44), `CLAUDE.md`

1. **🧘 Alongamento de 10 ou 20 min:** pino no dente e sem Saitama? Bora esticar. ▶ Iniciar treino › Alongamento 10 min (10 posições) ou 20 min (16 posições, com aquecimento e quadril). Um exercício por vez com **bonequinho desenhado** de cada posição (a parte que estica fica verde), como fazer, dica, timer redondo igual ao do Saitama, "Prepara..." de 5 s antes de cada um e troca de lado sozinha (o bonequinho espelha). ⏸ Pausar, ‹ Voltar, Pular ⏭, 🏁 Terminar agora. 🔊 Voz avisando a troca (dá pra fazer com o celular no chão) e vibração. Dica fixa: mandíbula solta e dente sem encostar 🦷.
2. **Alongamento vale igual treino:** XP, sequência 🔥, conquistas de treino, Hall do Herói e mapa de calor (pinta de leve o que esticou). 3 troféus novos: 🧘 Elástico de escritório (1), 🪢 Borracha escolar (10) e 🦒 Homem-elástico (30, com título). Dá pra anotar um que fez fora do app em + Treino › 🧘 Alongamento.
3. **🚶 Caminhada / Corrida ao vivo com GPS:** ▶ Iniciar treino › Caminhada (ou Corrida) ao vivo. Trajeto desenhado no mapa (o mesmo mapa do Toba Places, não gasta a cota do Mapbox do Drive), km grandão, ritmo agora e médio, kcal estimada pelo seu peso, aviso a cada km, ⏸ pausa (não liga o risco por cima). No fim escolhe Caminhada ou Corrida, ajusta km/tempo/kcal e salva. No app (APK 1.6+) o GPS continua com a tela apagada (mesmo esquema do Toba Drive); no navegador tem que ficar com o Toba aberto.
4. **Três jeitos de registrar:** em + Treino › 🚶 Caminhada / Corrida tem o botão 📡 Gravar agora com GPS, ou anota uma que já fez: ✍️ Na rua ou 🏃 Esteira (com inclinação), 🚶 Caminhada ou 🏃 Corrida.
5. **Origem dos dados (⌚ relógio):** campo novo "Origem" (✍️ Anotei na mão / ⌚ Relógio). Já deixa pronto o futuro import do Galaxy Watch pelo Health Connect (vai marcar a origem e não duplicar). Por enquanto é só anotar que veio do relógio.
6. **📜 Histórico de caminhadas:** atalho 🚶 Caminhadas embaixo do ▶ Iniciar treino. Total de km, este mês, a mais longa, o melhor ritmo e a lista com **mapinha do trajeto** de cada uma (desenhado pelo Toba, abre até sem internet). Na página do treino: mapa do trajeto, ⏱️ km por km (o melhor em verde) e a hora que saiu. Card do histórico mensal também mostra o mapinha e o ritmo.
7. 2 troféus novos de distância: 🛰️ Rastreado pelo satélite (1ª caminhada com GPS) e 🗺️ Cartógrafo de bairro (10).

**Dados:** Treino novo `type: "stretch"` com `stretch: { plan, held }` (segundos por posição). No treino `walking` entram campos opcionais `mode`, `source`, `track` (trajeto compactado, ~2 KB no máximo), `splits`, `startTime` e `incline`: caminhada antiga sem eles continua igual (vira "Na rua / Anotei na mão"), e editar um treino agora **mantém** esses campos escondidos (trajeto não some). Treino em andamento (`TOBA_HEALTH_ACTIVE_SESSION`) ganhou `kind: "stretch"` e `"walk"`; `toba_health_live_prefs` ganhou `stretchVoice`. Nada renomeado, backups antigos importam normal.

**Como testar:** Treinos › ▶ Iniciar treino › Alongamento 10 min: confere o bonequinho, o "Prepara", a troca de lado, pausar/pular/voltar e salvar (aparece no histórico com 🧘, a sequência conta e o Perfil dá o troféu Elástico de escritório). Depois ▶ › Caminhada ao vivo no celular (GPS liberado), anda um quarteirão, ⏸/▶, 🏁 Finalizar e salva: abre a página com o mapa e o km por km. + Treino › 🚶 › 🏃 Esteira com inclinação e Origem ⌚. Atalho 🚶 Caminhadas mostra tudo com mapinha. Editar a caminhada do GPS e salvar: o mapa continua lá.

**Commit sugerido:** `v1.84 - Alongamento de 10/20 min com timer e bonequinho (vale XP, sequencia e trofeu) + Caminhada/Corrida com GPS ao vivo, esteira, origem do relogio e historico com mapinha`

## v1.85 — 📍 Compartilhar do Google Maps › Toba de volta (agora no APK 2.1) e 📋 Colar do Maps que cola de verdade no app

**Arquivos alterados:** `TobaAndroid/app/src/main/AndroidManifest.xml`, `TobaAndroid/app/auto/br/com/toba/app/MainActivity.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/build.gradle` (**APK 2.1, versionCode 12**), `TobaAndroid/README.md`, `TobaTurism/js/places.js`, `sw.js` (toba-v45), `CLAUDE.md`

1. **Toba de volta no Compartilhar do Maps:** não tinha quebrado, o Compartilhar caía no Toba instalado pelo Chrome (share_target do site) e o APK nunca tinha se cadastrado ali. Agora o APK aparece em Maps › Compartilhar › **Toba** e abre direto o 📍 Lugar novo do Toba Places com nome, endereço e link preenchidos (mesmo esquema do Chrome). Funciona com o app aberto ou fechado; reabrir pelos Recentes não abre o Lugar novo de novo.
2. **📋 Colar do Maps no app:** a janela do APK bloqueava a leitura da área de transferência (por isso só aparecia "Segura o dedo no campo › Colar"). A ponte ganhou `clipboardText()` e o botão cola com 1 toque. O Android 12+ mostra o aviso "Toba colou da área de transferência": é normal. No navegador segue igual; APK antigo avisa "APK 2.1 cola sozinho".

**Dados:** nada muda no `TOBA_TURISM_DB`. Ponte `version()` = 9.

**Como testar:** gerar o APK 2.1 (Generate Signed APK, chave de sempre) e instalar **pelo KingInstaller** por cima (nunca desinstalar). No Google Maps abre um lugar › Compartilhar › Toba: abre o Places com o Lugar novo preenchido, salva. Depois no Maps › Copiar link, abre o Toba › Places › + › 📋 Colar do Maps: o link entra e pede o nome ("Copiar link" só manda o link curto). Se o Toba não aparecer na lista do Compartilhar, toca em "Editar"/lápis da lista e procura o Toba (o Android às vezes esconde app novo).

**Commit sugerido:** `v1.85 - Compartilhar do Google Maps pro Toba Places no APK 2.1 (ACTION_SEND) + Colar do Maps le a area de transferencia pelo app`

---

## v1.86 — 📜 Gastos: filtro de categoria também no histórico dos meses
**Arquivos:** `TobaBank/js/gastos.js`, `assets/toba-common.js`, `assets/toba-common.css`, `CLAUDE.md`, `sw.js` (versão toba-v46)

1. **Meses passados filtram igual ao mês atual:** abre um mês na aba 📜 Meses e toca numa categoria do 📊 Categorias. A barra dela fica destacada (as outras apagadinhas) e o mês mostra só os 💸 Lançamentos e as 💳 Parcelas daquela categoria, com o contador "2/5" em cada seção.
2. **Parcelas entram na conta:** a faixa do filtro do mês (💸 Total no mês + 📊 Média) soma as compras à vista **e** as parcelas daquele mês da categoria ("2 compras + 1 parcela", média "por lançamento"), mesma regra da v1.83 na tela inicial. As barras de categoria do histórico já somavam as parcelas desde antes.
3. Cada mês tem o próprio filtro; tocar de novo na categoria ou em ✕ Limpar filtro tira. A sanfona do mês continua aberta quando filtra.
4. **🏷️ Versão na ⚙️:** embaixo do Dados & Backup (em todo app) aparece em amarelinho pequeno "APK 2.1 · Patch v1.86". Assim dá pra ver na hora se o celular tá com o APK novo e o site atualizado. No navegador aparece "Site · Patch v1.86".

**Dados:** nada gravado, é só tela (`historyCategoryFilter` em memória, um por mês).

**Como testar:** Gastos › 📜 Meses › abrir um mês com parcela › tocar na categoria da parcela: aparece só ela + as compras à vista dela, e o Total soma tudo. ✕ Limpar filtro volta tudo. Abre a ⚙️ de qualquer app: embaixo do backup tem "APK 2.1 · Patch v1.86" (se aparecer APK 2.0, o APK novo ainda não foi instalado).

**Commit sugerido:** `v1.86 - Gastos: filtro de categoria tambem no historico dos meses (lancamentos + parcelas, total e media somando as parcelas) + versao do APK e do patch na engrenagem`

---

## v1.87 — 🏠 Treinos em casa: HIIT, Tabata, cardio sem pulo, força e abdômen (junto com Saitama e alongamento)

**Arquivos novos/alterados:** `TobaHealth/js/sessao-casa.js` (NOVO), `TobaHealth/css/casa.css` (NOVO), `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/health-metrics.js`, `TobaHealth/js/sessao.js`, `TobaHealth/js/treinos.js`, `TobaHealth/js/hall-shared.js`, `assets/toba-player.js`, `assets/toba-common.js` (Patch v1.87), `sw.js` (arquivos novos no PRECACHE, versão toba-v47), `CLAUDE.md`

1. **🏠 Seção Treinos em casa:** no ▶ Iniciar treino agora tem um bloco só pra treino sem equipamento, separado em 🔥 HIIT e cardio, 💪 Força e abdômen (com o Treino do Saitama) e 🧘 Alongamento (10 e 20 min). O atalho embaixo do ▶ virou **🏠 Em casa** e abre só essa seção. No + Treino os tipos também ficaram em grupos: 💪 Força, 🏠 Treinos em casa e 🚶 Cardio.
2. **5 treinos novos montados:** 🔥 HIIT 10 min (40 s / 20 s: polichinelo, agachamento com salto, escalador, skipping e burpee, 2 voltas), ⚡ Tabata 4 min (8 tiros de 20 s / 10 s), 🤫 Cardio sem pulo 15 min (zero impacto, dá pra fazer de madrugada no apê), 💪 Força em casa 20 min (agachamento, flexão, afundo, mergulho na cadeira, ponte e prancha, 3 voltas) e 🍫 Abdômen 10 min.
3. **Treino ao vivo com timer de intervalo:** timer redondo laranja no 🔥 Vai!, azul no 😮‍💨 Descansa (já mostrando o próximo), "Volta 1/2", como fazer e dica de cada exercício, e um **bonequinho que se mexe** (alterna as duas posições do movimento). 🔊 Voz falando "Vai! Agachamento", "Descansa, próximo..." e o **3-2-1** antes de cada tiro (dá pra fazer sem olhar a tela), vibração, ⏸ Pausar, ‹ Voltar, Pular ⏭, 🏁 Terminar agora. Fechou o app no meio? Volta de onde parou.
4. **Vale igual treino:** XP, sequência 🔥, Hall e **mapa de calor por exercício** (flexão pinta peito/tríceps, ponte pinta glúteo...). Calorias estimadas pelo seu peso e pela intensidade do treino. Dá pra anotar um que fez fora do app em + Treino › 🏠 HIIT, Tabata e circuitos.
5. **4 troféus novos:** 🏠 Academia na sala (1), 🛋️ O vizinho de baixo reclamou (10), 🏡 Personal de si mesmo (30, com título 🏠 Rato de Sala) e 🎛️ Cardápio completo (fez os 5 treinos em casa).

**Dados:** Treino novo `type: "home"` com `home: { plan, done }` (segundos feitos por exercício; anotado na mão não tem `done`). Treino em andamento (`TOBA_HEALTH_ACTIVE_SESSION`) ganhou `kind: "home"`; `toba_health_live_prefs` ganhou `homeVoice`. Editar o treino mantém o `home`. Nada renomeado, alongamento/Saitama antigos e backups antigos continuam iguais.

**Como testar:** Treinos › 🏠 Em casa › Tabata 4 min: confere o Prepara de 10 s, o 3-2-1 falado, o boneco mexendo no Vai!, o descanso azul mostrando o próximo, pausar/pular/voltar, e salvar no fim (abre a página com os exercícios e o mapa de calor; o Perfil dá o troféu Academia na sala). Fecha o app no meio de um treino e abre de novo: aparece "em andamento" e o ▶ Continuar volta no ponto. + Treino › 🏠 HIIT, Tabata e circuitos › anota um Força em casa 20 min e edita depois: continua com o plano. ⚙️ mostra "Patch v1.87".

### ⌚ ⌚ Toba Health › Relógio: passos, sono e calorias do Galaxy Watch (APK 2.2)

**Arquivos novos/alterados:** `TobaHealth/TobaHealth-Relogio.html` (NOVO), `TobaHealth/js/relogio.js` (NOVO), `TobaHealth/css/relogio.css` (NOVO), `TobaHealth/TobaHealth-Index.html`, `TobaHealth/js/health-core.js`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java` (NOVO), `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/auto/br/com/toba/app/MainActivity.java`, `TobaAndroid/app/src/main/AndroidManifest.xml`, `TobaAndroid/app/build.gradle` (**APK 2.2, versionCode 13**), `TobaAndroid/README.md`, `assets/toba-common.js` (Patch v1.87), `sw.js` (toba-v47), `CLAUDE.md`

1. **Módulo novo ⌚ Relógio no Toba Health:** o Galaxy Watch manda pro Samsung Health, que manda pro Health Connect do Android, e o Toba lê de lá. Na tela: anel dos 👟 passos de hoje com a meta, 🔥 calorias do dia, ⚡ calorias ativas, 📏 distância e ❤️ batimento em repouso.
2. **😴 Sono da última noite:** quanto dormiu, que horas deitou e acordou, % da meta, cochilos e a barrinha das fases (profundo, leve, REM, acordado).
3. **🤡 Papo reto do Cloba** comentando o sono e os passos do dia.
4. **📊 Evolução** de 7 ou 30 dias (passos, sono ou calorias) com a linha da meta, média, melhor dia e quantos dias bateu a meta (barra dourada = meta batida).
5. **📜 Dia a dia:** toca num dia e vê tudo dele, inclusive os exercícios que o relógio registrou (caminhada, corrida, musculação...).
6. **🎯 Metas** (⚙️ › Metas): passos por dia e horas de sono, tocando nos botões prontos. Padrão 8.000 passos e 7h30.
7. **Puxa sozinho** ao abrir o Relógio e ao voltar pro app (se fez mais de 10 min), ou no 🔄 do cabeçalho. Na 1ª vez pega os últimos 30 dias. ⚙️ › Puxar os últimos 30 dias relê tudo; ⚙️ › 🔐 Permissões do Health Connect abre as chavinhas do Toba.
8. **Só leitura:** o Toba nunca escreve nada no Health Connect. No navegador (PC) o Relógio mostra o que já veio do celular pela ☁️ Conta.

**Dados:** campo novo **opcional** `watch` dentro do `TOBA_HEALTH_DB` (`{ v, goals, days: { "AAAA-MM-DD": { steps, kcal, activeKcal, distanceM, hrAvg, hrMin, hrMax, restHr, sleep, ex, at } } }`), então vai junto no backup do Health e na ☁️. Banco e backups antigos continuam iguais (sem o campo = Relógio vazio). Puxar de novo troca os números do dia pelos do Health Connect; o que não veio fica como estava. Chave nova só deste aparelho: `toba_health_watch_state` (`{ pulledAt }`, quando puxou). Ponte do APK `version()` = 10.

**Como testar:**
1. Android Studio: **Sync Gradle** › Build › **Generate Signed APK** (chave de sempre) e confere no `TobaAndroid\app\release\output-metadata.json` o **versionCode 13 / versionName 2.2**.
2. Instala **pelo KingInstaller** por cima (nunca desinstalar, senão perde os dados do app).
3. No **Samsung Health** › ⋮ › Configurações › **Health Connect**: libera ele **escrever** passos, sono, calorias, frequência cardíaca e exercícios.
4. Toba › Health › ⌚ Relógio › **Ligar o Health Connect** › marca tudo › Permitir. Em uns segundos aparecem os passos de hoje, a noite de ontem e os últimos 30 dias.
5. ⚙️ de qualquer app tem que mostrar "APK 2.2 · Patch v1.87".

**Commit sugerido:** `v1.87 - Treinos em casa: secao nova com HIIT, Tabata, cardio sem pulo, forca e abdomen ao vivo (timer de intervalo, voz 3-2-1, bonequinho que se mexe, mapa de calor e 4 trofeus) junto com Saitama e alongamento + Toba Health: modulo Relogio (passos, sono, calorias e coracao do Galaxy Watch pelo Health Connect, APK 2.2)`

---

## v1.88 — ▶️ "Vi no Shorts" no Toba Places

O Rafa não tem insta nem TikTok, só YouTube: agora o "Por que entrou na lista?" tem o chip **▶️ Vi no Shorts**, e ele vem **primeiro** na fileira (um toque e pronto).

- Vale no ➕ lugar novo, no ✏️ editar, no filtro da lista (aparece quando algum lugar da lista tiver ele) e no 📤 Mandar / 📥 Colar lista (a linha "▶️ Vi no Shorts" é reconhecida).
- O exemplo do campo de nota agora fala "o Cloba viu no Shorts". 😎
- ⚙️ de qualquer app mostra "Patch v1.88".

**Dados:** só uma key nova `shorts` em `TURISM_TAGS` (turism-metrics.js). Nada foi renomeado nem apagado: lugares, listas e backups antigos continuam iguais. Celular com versão velha que receber um lugar com `shorts` só não mostra o chip (key desconhecida é ignorada, sem regravar).

**Arquivos:** `TobaTurism/js/turism-metrics.js`, `TobaTurism/TobaTurism-Places.html`, `assets/toba-common.js`, `CLAUDE.md`, `PATCH-NOTES.md`. Sem APK novo.

**Como testar:** Toba Tourism › Places › abre uma lista › ➕ › o primeiro chip do "Por que entrou" é ▶️ Vi no Shorts › salva › o lugar mostra o chip e o filtro da lista ganha ele.

### ▶ Treinos: Iniciar treino com 3 portas

**Arquivos:** `TobaHealth/js/sessao.js`, `TobaHealth/js/sessao-casa.js`, `TobaHealth/css/casa.css`, `TobaHealth/TobaHealth-Treinos.html`, `CLAUDE.md`

1. **Menos lotado:** o ▶ Iniciar treino agora abre só com 3 portas: 🏠 Treinos em casa, 🚶 Caminhada / Corrida e 💪 Treinos customizados (os teus Treino A, B, C + o Treino livre). Toca numa e a lista dela aparece ali mesmo, com **‹ Iniciar treino** pra voltar. Quem só usa o customizado não precisa mais descer a lista inteira.
2. Dentro do 🏠 continua tudo da v1.87 (HIIT e cardio, Força e abdômen com o Saitama, Alongamento). O atalho **🏠 Em casa** embaixo do ▶ abre direto essa porta.

**Dados:** nenhuma mudança no banco (só tela).

**Como testar:** Treinos › ▶ Iniciar treino: aparecem as 3 portas. 💪 Customizados mostra teus treinos salvos e o Treino livre; ‹ volta. 🚶 mostra Caminhada / Corrida ao vivo. 🏠 Em casa (atalho) abre já na porta de casa.

### ⌚ Relógio: 🩺 diagnóstico e aviso quando o Samsung Health não manda os dados

**Arquivos:** `TobaHealth/js/relogio.js`, `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/css/relogio.css`, `CLAUDE.md`. Sem APK novo.

1. **🩺 Diagnóstico** (⚙️ do Relógio): mostra, de cada tipo (passos, sono, calorias, ativas, distância, batimentos, repouso, exercícios), se tá liberado, quantos dias vieram na última leitura ou o erro, e de qual app veio o sono/treino.
2. **Aviso na tela:** quando chega só o ❤️ e a 🔥 (aquele 1.565 kcal igual todo dia, que é só o basal que o próprio Health Connect calcula), aparece o passo a passo pra liberar o **Samsung Health** a escrever passos e sono no Health Connect, com o botão 🩺 Ver o que veio.

**Dados:** nada no `TOBA_HEALTH_DB`. O `toba_health_watch_state` (só deste aparelho) ganhou `diag` com o resumo da última leitura.

**Como testar:** Relógio › 🔄 › ⚙️ › 🩺 Diagnóstico: cada linha diz ✅ N dias, 🤷 nada no Health Connect, 🔒 sem permissão ou 💥 o erro.

**Commit sugerido:** `v1.88 - Toba Places: chip Vi no Shorts (YouTube) no por que entrou na lista + Treinos: Iniciar treino com 3 portas (em casa, caminhada, customizados) + Relogio: diagnostico do que veio do Health Connect e aviso quando o Samsung Health nao manda passos e sono`

## v1.89 — 🩻 Raio-X: treinos do relógio sem duplicar, 📥 histórico do Samsung Health e APK 2.3

O ⌚ Relógio virou **🩻 Raio-X** (primeiro card do Toba Health, que ficou com 3 módulos: Raio-X, Pesagem & Bioimpedância, Treinos & Cargas).

### ⌚ Treinos do relógio sem duplicar

Fez a academia, anotou no Toba, e o relógio também gravou? Agora não duplica:

1. No Raio-X aparece **⌚ Treinos do relógio** com cada exercício dos últimos 30 dias que ainda não tem destino:
   - **🔗 Mesclar com [treino]**: o Toba acha o treino do mesmo dia (horário perto ou mesmo tipo; se for o único do dia, é ele; se tiver vários, você escolhe).
   - **➕ Virar treino**: cria o treino no Treinos (caminhada, bike, elíptico ou "outro"), e vale XP e troféu.
   - **🙈 Ignorar**.
2. **O teu treino manda.** Mesclar nunca mexe em nome, tipo, séries, kg, reps, nota nem trilha do GPS. O relógio só completa o que estava **vazio** (tempo, kcal, km) e guarda o batimento.
3. Na página do treino aparece **⌚ Dados do relógio** (FC média e máx., tempo e kcal do relógio, passos) e o botão **🔗 Desmesclar**, que devolve o treino como era e o exercício volta pra lista.
4. Exercício resolvido não volta nunca, nem com "Puxar os últimos 30 dias". O treino conta uma vez só.

### 📥 Histórico do Samsung Health

O Samsung não reenvia o passado pro Health Connect, então agora dá pra puxar pelo export dele: Samsung Health › ☰ › Configurações › **Baixar dados pessoais**, e no Raio-X › ⚙️ › **📥 Importar histórico do Samsung Health** › escolhe os CSVs (pode marcar a pasta toda, o resto é ignorado).

- Entra passos, distância, calorias (repouso + ativas), batimento do dia (média, mín., máx.), sono com fases (profundo, leve, REM, acordado) e os treinos (com kcal, km e FC).
- O que já veio do relógio pelo Health Connect **continua mandando**: o histórico só preenche dia e campo vazio. Importar de novo não muda nada. Nada é apagado.
- Caminhada que o relógio detectou sozinho fica no dia, mas não enche a lista de ⌚ Treinos do relógio.
- Gráfico ganhou **1 ano** (média de cada mês).

### 📱 APK 2.3 (versionCode 14)

- Cada exercício do Health Connect vem com kcal, km, passos e FC média/máx. do horário dele (é isso que o 🔗 Mesclar usa). Com o APK 2.2 o mesclar funciona, mas só com o tempo.
- O "Escolher arquivos" deixa marcar **vários** de uma vez (pro histórico do Samsung).

**Dados:** tudo opcional e novo, nada renomeado nem apagado. `TOBA_HEALTH_DB.watch.days[].ex[]` ganhou `kcal`, `activeKcal`, `distanceM`, `steps`, `hrAvg`, `hrMax` e `auto`; `watch.handled` (o que já foi mesclado/criado/ignorado) e `watch.samsungImport` (resumo). Treino ganhou `watch` (o que o relógio mediu + `filled`, os campos que ele completou). Celular com versão velha só ignora esses campos; se editar um treino mesclado por lá, perde o selo ⌚ (os números do treino ficam). `sw` toba-v48.

**Arquivos:** `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-samsung.js` (novo), `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Index.html`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `TobaAndroid/app/auto/br/com/toba/app/MainActivity.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/build.gradle`, `TobaAndroid/README.md`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

**Como testar:** Toba Health: o 1º card é 🩻 Raio-X. Faz um treino com o relógio e anota o mesmo no Treinos › Raio-X › 🔄 › ⌚ Treinos do relógio › 🔗 Mesclar › abre o treino no Treinos: aparece ⌚ Dados do relógio com o batimento, e tuas séries/kg iguais. 🔗 Desmesclar: volta como era. Raio-X › ⚙️ › 📥 Importar › escolhe os CSVs › 📥 Importar: o gráfico de 1 ano e o Dia a dia mostram os anos antigos.

**Commit sugerido:** `v1.89 - Toba Health: Relogio vira Raio-X, treinos do relogio com mesclar/virar treino/ignorar sem duplicar (desmesclar na pagina do treino), importar historico do Samsung Health (CSV) e grafico de 1 ano + APK 2.3 (stats por exercicio do Health Connect e escolher varios arquivos)`

## v1.90 — 🩻 Raio-X: 🙈 Ignorar com confirmação e desfazer, e apagou no relógio o Toba segue

1. **🙈 Ignorar agora é um botão escrito** (era só o macaquinho) e **pergunta antes** ("Ignorar esse treino? sai da lista e não conta XP nem troféu"). Logo depois aparece **↩️ Desfazer**, e o ⚙️ ganhou **🙈 Treinos do relógio ignorados** pra voltar qualquer um.
2. **Apagou no relógio, o Toba segue:** no 🔄, exercício que sumiu do Health Connect sai do dia no Raio-X. Se ele já tinha virado treino (ou estava mesclado), aparece **🗑️ Sumiu do relógio** perguntando: 🗑️ Apagar do Toba (ou 🔗 Desmesclar) / 👍 Manter. Nunca apaga treino sem perguntar. Só vale pros dias que o 🔄 leu (o normal é os últimos dias; ⚙️ › Puxar os últimos 30 dias confere o mês).
3. **Hub do Toba Health em ordem nova:** 🩻 Raio-X, 🏋️ Treinos & Cargas, ⚖️ Pesagem & Bioimpedância.
4. **⚙️ do Raio-X organizada:** ☁️ Conta (Conta Toba, 🎯 Metas) · ⌚ Relógio (🙈 Treinos ignorados, 🩺 Diagnóstico, 🔐 Permissões do Health Connect, 🔄 Puxar os últimos 30 dias) · 💾 Dados (📥 Importar histórico do Samsung Health, Dados & Backup).
5. **📜 Mês a mês** no lugar do Dia a dia: cada mês mostra o consolidado (👟 passos no mês e por dia, 😴 sono médio por noite, 🔥 kcal no mês, 🏃 treinos do relógio, 🏆 dias na meta). Toca no mês e abre o dia a dia dele (o mês atual já vem aberto).
6. **🔬 CLOBA RAIO LASER X:** cada quadrado da tela (👟 passos no anel, 😴 sono, 🔥 calorias, ⚡ ativas, 📏 distância, ❤️ coração) abre uma análise própria, igual a da balança:
   - período 7 / 30 / 90 dias / 1 ano, com **média**, **vs período anterior** (▲▼ %) e **total** ou **melhor dia**;
   - gráfico por dia (até 30 dias), por semana (90) ou por mês (1 ano), com linha da meta e da média;
   - 🤡 Papo reto do Cloba daquele assunto (subiu/caiu, quanto falta pra meta, alerta de sono curto, batimento subindo...);
   - 🎯 dias na meta e sequência atual (passos e sono);
   - 🛏️ **Como você dorme**: horário médio de deitar e acordar, regularidade (± min), cochilos e fases médias (profundo, leve, REM, acordado);
   - 💓 **Batimento**: base (menor do dia), pico e pico por dia;
   - 🔬 **Raio laser** (último ano): cruza um assunto com o outro. Ex.: quantos passos você dá depois de dormir 7h+ x menos de 6h, quanto dorme depois de dia com treino ou na meta de passos, fim de semana x semana, kcal em dia de treino;
   - 📅 média por dia da semana (melhor e pior dia), 🏆 recordes da vida toda (melhor dia, melhor mês, maior sequência) e a lista dos dias do período.
7. **⌚ "Vai mesclar com o relógio?" no fim do treino** (ideia do Rafa): no ▶ treino ao vivo (Salvar treino) e no ➕ registrar treino aparece **⌚ Completar com o relógio**. Marcou, pode salvar sem tempo/kcal: o treino fica "⌚ esperando o relógio" e no próximo 🔄 do Raio-X ele **mescla sozinho** com o exercício do relógio daquele horário (mesmas regras do 🔗 Mesclar: teus dados mandam). Se tiver dois iguais no dia e não der pra saber qual, ele espera e o 🔗 Mesclar da lista pergunta. A escolha fica lembrada no aparelho. Só aparece pra quem já usa o relógio.
8. **🐛 Editar um treino de força** (💪 formulário de força) não perde mais o ⌚ dos dados do relógio nem o horário.

**Dados:** novos e opcionais: `TOBA_HEALTH_DB.watch.gone` (treino cujo exercício sumiu do relógio, esperando tua resposta), `ex[].imp` (exercício que veio do 📥 import do Samsung, o 🔄 não tira) e `workouts[].watchPending` (`{ at }`, treino esperando o relógio). Treino ao vivo de força agora grava `startTime`. Chave local nova `toba_health_watch_pending_pref` (só a última escolha do ⌚, neste aparelho). Nada renomeado. Sem APK novo (o 2.3 da v1.89 serve). O 🔄 agora relê sempre a última semana (era a partir de 2 dias antes do último dia). `sw` toba-v49.

**Arquivos:** `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-samsung.js`, `TobaHealth/js/relogio-analise.js` (novo), `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Index.html`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/treinos.js`, `TobaHealth/js/sessao.js`, `TobaHealth/js/forca.js`, `TobaHealth/css/treinos.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

**Como testar:** Raio-X › ⌚ Treinos do relógio › 🙈 Ignorar: pergunta antes; confirma e aparece ↩️ Desfazer. ⚙️ › 🙈 Treinos do relógio ignorados › ↩️ Voltar. Vira um treino do relógio, apaga ele no Samsung Health, 🔄 no Raio-X: aparece 🗑️ Sumiu do relógio com Apagar do Toba / Manter. Toca no anel de passos, no card do sono ou em qualquer quadrado: abre a 🔬 análise. Treinos › ➕ › marca ⌚ Completar com o relógio › salva sem número › Raio-X › 🔄: o treino ganha tempo, kcal e batimento sozinho.

**Commit sugerido:** `v1.90 - Raio-X: ignorar treino do relogio com confirmacao, desfazer e lista de ignorados + treino apagado no relogio some do Raio-X e pergunta se apaga o treino do Toba + hub do Health na ordem Raio-X, Treinos, Pesagem + configuracoes do Raio-X organizadas (Conta, Relogio, Dados) + mes a mes com total consolidado + analise aprofundada de cada quadrado (Cloba Raio Laser X) + completar treino com o relogio ao salvar (mescla sozinho no sync)`

## v1.91 — 🌍 Troféus de distância contam o dia a dia do relógio (e agora dá pra ir até a 🌕 Lua) + 🔥 Calorias sem o basal

1. **Os km do dia a dia do 🩻 Raio-X entram nos troféus de distância** (São Paulo → Rio ... volta ao mundo), inclusive o histórico importado do Samsung. Ninguém ia chegar no Japão só com treino lançado.
2. **Só troféu, nunca XP:** andar até a padaria não é treino. O XP por km continua só dos treinos.
3. **Sem contar duas vezes:** no dia que tem treino de 🚶 caminhada/corrida (ou km antigo no Saitama), conta o maior dos dois: o relógio menos os km desse treino, nunca negativo. 🚴 Bike e elíptico não são passo, então seguem contando por fora, só pelo treino.
4. **🌕 Até a Lua** (384.400 km, lendária, título 🌕 Astronauta de Chinelo), só pra zueira.
5. A data de desbloqueio respeita o dia em que a soma passou da meta (quem tem o histórico importado ganha os troféus com a data antiga certa).
6. **🔥 Calorias do Raio-X agora são as ⚡ ativas** (pedido do Rafa: com o basal, uns 1.700 kcal parado todo dia, o gráfico ficava reto). Os quadrados 🔥 Calorias e ⚡ Ativas viraram **um só**, na linha toda: número grande = ativas, embaixo "⚡ ativas · total 2.450". O gráfico 📊 Evolução, o 📜 Mês a mês ("kcal ativas no mês") e o dia a dia seguem a mesma conta.
7. **➕ Somar o basal** na 🔬 análise das calorias: liga e tudo (quadrado, gráficos, média, vs anterior, recordes, raio laser) volta pro total com basal; desliga e volta pras ativas. Fica lembrado no aparelho. A folha do dia continua mostrando as duas.

**Dados:** nada novo gravado. A conta lê `TOBA_HEALTH_DB.watch.days[].distanceM` na hora (`calcWatchExtraKm` em health-metrics.js) e soma em `stats.watchKm` do `computePlayer`; a métrica dos destinos virou `s.km + s.watchKm`. Ids das conquistas antigas iguais. Telas de treino (Hall do mês, 📍 Distância) continuam só com km de treino. Chave local nova `toba_health_watch_kcal_basal` ("1" = somando o basal; só a escolha, neste aparelho). A análise `data-metric="active"` saiu (virou a `kcal`). Sem APK novo, sem `sw` novo.

**Arquivos:** `TobaHealth/js/health-metrics.js`, `assets/toba-player.js`, `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/css/relogio.css`, `assets/toba-common.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

**Como testar:** Perfil › troféus 🌍 Distância: a barrinha do Rio em diante já soma os km do relógio (com o histórico do Samsung importado, vários destinos devem estar liberados). O XP não muda. A última da lista é 🌕 Até a Lua. Raio-X: o quadrado 🔥 Calorias mostra as ativas e o total embaixo; toca nele › ➕ Somar o basal: os números sobem pro total; toca de novo e volta.

**Commit sugerido:** `v1.91 - Trofeus de distancia contam os km do dia a dia do relogio (Raio-X e historico do Samsung), so trofeu sem XP, sem contar duas vezes a caminhada do treino + trofeu Ate a Lua + Raio-X: calorias mostram so as ativas (um quadrado so) com botao Somar o basal na analise`

## v1.92 — 📈 Recorde do dia a dia do relógio conta pros troféus de recorde

1. **Dia que você andou mais conta como recorde** (pedido do Rafa: "eu não faço academia"). Passou o **melhor dia de passos dos últimos 365 dias** = 1 recorde pro 📈 Superou a si mesmo, 🚀 Viciado em recorde e 🏆 Máquina de recordes. Se os passos não bateram mas a **distância do dia** bateu a melhor do último ano, também vale. Um recorde por dia no máximo (passo e km andam juntos).
2. **Por que 365 dias e não "o melhor da vida"** (escolha do Rafa): com o histórico do Samsung, um dia de 66 mil passos de jan/2024 travava o recorde da vida toda pra sempre. Com 1 ano a régua anda, mas continua difícil (no teste com o export deram 3: ago, set e out/2025). Só conta se o último ano tiver metade dos dias com dado, pra não sair recorde do nada no começo.
3. **Sem XP próprio:** recorde de treino continua +30 XP; o do relógio só soma na contagem dos troféus (o troféu dá o XP dele quando libera). Entra na ordem das datas, então o histórico importado libera com a data antiga certa.

**Dados:** nada novo gravado. `calcWatchDayRecords` (health-metrics.js) lê `TOBA_HEALTH_DB.watch.days[].steps/distanceM` na hora; o `computePlayer` soma em `stats.records` e põe um evento `kind: "record"` com `xp: 0` e ícone ⌚ (fica fora da lista de XP do Perfil). Sem APK novo, sem `sw` novo.

**Arquivos:** `TobaHealth/js/health-metrics.js`, `assets/toba-player.js`, `assets/toba-common.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

**Como testar:** Perfil › 📈 Recordes: com o histórico do Samsung importado, o 📈 Superou a si mesmo já deve estar liberado (3 recordes do relógio no teste com o teu export). Anda mais que o teu melhor dia do último ano, 🔄 no Raio-X: a barrinha do 🏆 Máquina de recordes sobe 1. O XP de treino não muda.

**Commit sugerido:** `v1.92 - Recorde do dia a dia do relogio (melhor dia de passos ou distancia dos ultimos 365 dias) conta pros trofeus de recorde, sem XP proprio`

## v1.93 — 👟 Passos sem contar duas vezes (celular + relógio) + APK 2.4, 📅 análise por Semana/Mês/Semestre/Ano e 🗑️ Sumiu do relógio sem repetir

1. **🐛 Passos a mais no Raio-X** (achado do Rafa: relógio e Samsung Health com 6.499, Toba com 8.698). O Samsung Health grava o dia inteiro num registro só (relógio + celular já juntos) e o próprio Android ("S24+ de Rafael") grava os passos do celular em pedacinhos. O Health Connect somava os dois.
2. **APK 2.4: uma fonte só por dia.** Passos, distância, calorias e ativas agora são somados por app separado, e o Toba fica com **o maior do dia**. Com relógio, sai o Samsung Health; sem relógio, sai o celular. Funciona pra qualquer usuário sem mexer em nada no Health Connect. Vale também pros números de cada treino do relógio (kcal/km/passos da sessão).
3. **Conserta o passado:** na primeira leitura com o APK novo, o 🔄 relê os últimos 30 dias, e os dias somados a mais voltam pro número certo.
4. **🩺 Diagnóstico mostra de onde veio:** "👟 Passos: Samsung Health + o próprio celular" e o aviso de que o Toba usa só um.
5. **🐛 🗑️ Sumiu do relógio voltava toda vez que abria** (print do Rafa, mesmo depois de responder). Agora respondeu (🔗 Desmesclar, 🗑️ Apagar ou 👍 Manter) = nunca mais pergunta daquele exercício, e o card só aparece se o treino ainda tá ligado a ele (mesclado com ele ou nascido dele). Treino já desmesclado não pergunta.
6. **📅 Análise com períodos fechados** (pedido do Rafa: "quero escolher Agosto/26 ou 2025 inteiro"): na 🔬 análise de cada quadrado, os botões viraram **Semana · Mês · Semestre · Ano** (de calendário: semana de segunda a domingo, mês cheio, 1º/2º semestre, ano de janeiro a dezembro). Embaixo, **‹ Novembro 2026 ›** pra andar pra trás/frente, e tocando no nome abre a lista pra pular direto (vai até o 1º dia com dado). O **vs Anterior** compara com o período anterior do mesmo tipo (out/26, 1º sem/26, 2024...), pela média por dia, então o período atual ainda pela metade compara justo. Gráfico: por dia na semana e no mês, média por semana no semestre, média por mês no ano.

**Dados:** nada novo no `TOBA_HEALTH_DB`; os dias relidos trocam o número de passos/km/kcal pelo certo. `TOBA_HEALTH_DB.watch.goneDone` (`{ chave: quando respondeu }`, opcional: 🗑️ Sumiu do relógio já respondido). `toba_health_watch_state` ganhou `oneSource: 1` (já releu os 30 dias com o APK 2.4) e `diag.sources`. Ponte: `version()` = 12 e o `healthRead` manda `sources` ({ steps, kcal, activeKcal, distance: [pacotes] }). APK antigo continua funcionando como antes (somando).

**APK 2.4 (versionCode 15):** `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java` (`origins`, `byDayOneSource`, `putOneSource` com `addDataOriginsFilter`), `TobaBridge.java` (version 12), `app/build.gradle`. Sync Gradle › Generate Signed APK › instala pelo **KingInstaller** por cima (nunca desinstalar).

**Arquivos:** `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/build.gradle`, `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/css/relogio.css`, `assets/toba-common.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

**Como testar:** Raio-X › responde os cards 🗑️ Sumiu do relógio › fecha e abre de novo: não voltam. Toca em 👟 passos › Mês › ‹ até Agosto 2026 (ou escolhe na lista) › Ano › ‹ 2025. Instala o APK 2.4 › ⚙️ mostra "APK 2.4 · Patch v1.93" › Raio-X › 🔄: os passos de hoje batem com o Samsung Health. ⚙️ › 🩺 Diagnóstico: aparece "👟 Passos: Samsung Health + o próprio celular".

**Commit sugerido:** `v1.93 - Raio-X: passos, distancia e calorias de uma fonte so por dia (sem somar celular + Samsung Health), rele 30 dias na 1a vez e diagnostico mostra os apps + APK 2.4 + Sumiu do relogio nao repete depois de respondido + analise com Semana, Mes, Semestre e Ano fechados escolhendo o periodo`

## v1.94 — 🩻 RAIO ULTRA X: stress, Energy Score, HRV, oxigenação, temperatura, respiração, andares e ronco (+ APK 2.5)

Pedido do Rafa: "coloca as coisa que dá pra puxar: stress, HRV, oxigenação, temp, energy, andares, ronco. RAIO ULTRA X".

1. **📥 Histórico do Samsung lê 8 coisas novas** (mesmo ZIP/pasta de sempre, na ⚙️ do Raio-X): 😰 **stress** (média do dia, pico, hora do pico, horas no alto), 🔋 **Energy Score**, 💓 **HRV** (e FC de repouso), 🫁 **oxigenação** do sono (média e a menor), 🌡️ **temperatura da pele** de noite, 😮‍💨 **respiração** no sono, 🪜 **andares** e 😪 **ronco**. As da noite vão pro dia em que acordou. Leitura torta (HRV de 222 ms, stress 0) fica de fora.
2. **🧬 Corpo por dentro** no Raio-X, embaixo do sono: um quadradinho pra cada (só aparece o que tem dado), com o último valor, a seta ▲▼ contra a tua média dos 30 dias antes (verde = bom, vermelho = ruim) e a faixa (😌 tranquilo, 💪 bom, ✅ no teu normal...). Toca e abre a análise.
3. **🔬 Análise de cada uma** (com Semana/Mês/Semestre/Ano da v1.93):
   - **🎚️ Faixas:** barra de quantos dias caíram em cada faixa (stress tranquilo/normal/puxado/alto; Energy baixo/ok/bom/top; oxigenação boa/ok/de olho...).
   - **⏰ Hora do aperto** (stress): em que hora do dia o stress costuma estourar, quantas horas por dia no alto e o maior do período.
   - **📏 O teu normal** (HRV, temperatura, respiração): esses números variam de pessoa pra pessoa, então compara com os teus 60 dias antes do período.
   - **🔬 Raio laser** cruzando tudo: sono × stress, sono × Energy, treino × HRV, passos × stress, fim de semana, dia da semana... e o 🤡 Cloba comentando cada métrica (também no papo reto da tela principal quando o Energy tá baixo, o HRV caiu ou o stress subiu).
   - **ℹ️** de uma linha explicando o que é cada número.
4. **APK 2.5 (versionCode 16):** HRV, oxigenação, respiração e andares vêm **ao vivo** do Health Connect no 🔄 (o celular pede 4 permissões novas: "🔒 Faltou liberar" › Liberar). Medida das 18h em diante conta pra noite do dia seguinte. Andares de uma fonte só (igual passos). Na 1ª leitura com as permissões novas, relê 30 dias. Stress, Energy, temperatura e ronco o Samsung **não manda** pro Health Connect: esses só pelo 📥 histórico (dá pra baixar de novo de tempos em tempos).

**Dados:** campos novos opcionais no dia de `TOBA_HEALTH_DB.watch.days`: `hrv`, `spo2`, `spo2Min`, `resp`, `floors` (APK 2.5 ou import) e `stress`, `stressMax`, `stressPeak`, `stressHigh`, `energy`, `temp`, `snoreMin` (só import; o 🔄 nunca apaga). `toba_health_watch_state.bodyRead: 1` = já releu 30 dias com as permissões novas. Ponte: `version()` = 13. APK antigo segue funcionando sem as métricas ao vivo.

**APK 2.5 (versionCode 16):** `HealthReader.java` (`PERMS` + `nightly` + andares), `TobaBridge.java` (version 13), `app/build.gradle`, `AndroidManifest.xml` (4 permissões de leitura). Sync Gradle › Generate Signed APK › instala pelo **KingInstaller** por cima (nunca desinstalar).

**Arquivos:** `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-samsung.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Relogio.html`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/build.gradle`, `TobaAndroid/app/src/main/AndroidManifest.xml`, `assets/toba-common.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

**Como testar:** Raio-X › ⚙️ › 📥 Histórico do Samsung › escolhe o ZIP de novo: a lista mostra ✅ stress, energy, oxigenação, temperatura, respiração, andares, ronco. Volta: aparece 🧬 Corpo por dentro. Toca no 😰 Stress › Ano: faixas, ⏰ Hora do aperto, raio laser. Toca no 💓 HRV: 📏 O teu normal. Instala o APK 2.5 › ⚙️ mostra "APK 2.5 · Patch v1.94" › Raio-X › 🔒 Faltou liberar › Liberar (HRV, oxigenação, respiração, andares) › 🔄 › 🩺 Diagnóstico mostra quantos dias vieram de cada.

**Commit sugerido:** `v1.94 - Raio Ultra X: stress, Energy Score, HRV, oxigenacao, temperatura da pele, respiracao, andares e ronco (import do Samsung + APK 2.5 ao vivo), secao Corpo por dentro e analise de cada uma com faixas, hora do aperto, teu normal e raio laser`

---

## v1.95 — Commit com vários patches (cada um na sua seção abaixo)

### 🏷️ Toba Bank: ajustar a categoria das compras pra aprovar

**Arquivos alterados:** `TobaBank/js/gastos.js`, `TobaBank/js/categorias.js`, `TobaBank/css/gastos.css`, `assets/toba-common.js` (Patch v1.95 na ⚙️), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **🏷️ Ajustar categoria:** na folha "🤖 compras pra aprovar", cada compra mostra a categoria num botão. Tocou, abrem chips das categorias que você mais usa (a atual em verde). Um toque troca e fecha. "🏷️ Todas…" abre a gaveta completa de categorias.
2. **Mesma loja vai junto:** ajustou uma compra do "RAINHA DO MERCA"? As outras pendentes da mesma loja que você ainda não mexeu trocam junto (o aviso mostra "+1 da mesma loja").
3. **Lançar e Lançar todas** gravam com a categoria que está em cada compra (antes o Lançar todas ia sempre com o palpite). E como antes, a próxima compra na mesma loja já vem com a categoria que você usou.

**Dados:** Nenhuma mudança no banco. A categoria escolhida fica só na tela até lançar (a compra pendente continua morando só na fila do app).

**Como testar:** no APK, com compras pendentes: Gastos › card 🤖 › toca "🏷️ Ajustar categoria" numa compra › toca 🛒 Mercado › a linha muda pra 🛒 Mercado / Feira › "Lançar todas" › no histórico a compra aparece em Mercado. "🏷️ Todas…" › escolhe qualquer uma › volta pra lista já trocada. ⚙️ mostra "Patch v1.95".

**Commit sugerido:** `v1.95 - Compras do cartao pra aprovar com botao Ajustar categoria (chips rapidos, mesma loja vai junto) + Hall do mes compara km e Saitama com o mes anterior + Raio-X com visao do dia (hoje x ontem x 7 dias, semana x semana passada, ta melhorando?) e ajuda em cada metrica do Corpo por dentro + Raio-X escolhe o basal da balanca ou do relogio e mostra a balanca`

### 🆚 Toba Health: histórico do mês compara com o mês passado

**Arquivos alterados:** `TobaHealth/js/hall.js`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **🌍 Quilometragem x mês passado:** no Hall de um mês (Treinos › histórico › mês), a página de distância não mede mais as cidades (Rio, Buenos Aires, Manaus...), que num mês só não dá. Agora é você contra o mês anterior: total de km, e A pé / De bike / Elíptico quando tem mais de um tipo. Cada barra mostra a % do mês passado e "faltam X pra bater outubro"; bateu, fica verde com 🏆.
2. **👊 Saitama x mês passado:** abdominais, flexões, agachamentos e distância contra o mês anterior, em vez da meta de 3 anos do careca (109.500 reps).
3. **📆 Mesmo ponto do mês:** no mês que está rolando, aparece "No mesmo ponto de outubro (até o dia 7) você tinha X". Comparar mês pela metade com mês fechado era injusto.
4. **Card do mês:** a barra "Volta na Terra" virou "🆚 Contra outubro", e o card do Saitama mostra quantas reps teve no mês passado.
5. **Hall dos Heróis do Perfil não mudou:** lá continuam as cidades, a volta na Terra e a meta do careca, somando a vida toda.

**Dados:** Nenhuma mudança no banco.

**Como testar:** Treinos › histórico › Novembro › toca no card 🌍 Distância: título "Quilometragem x mês passado", barra contra outubro. Volta › card 👊 Treino Saitama: as 4 barras contra outubro. Abre Outubro: compara com setembro (se setembro foi zero, aparece "estreia"). Perfil › Hall dos Heróis: cidades e careca como antes.

### 🩻 Toba Health: Raio-X remodelado com a visão do dia

**Arquivos novos/alterados:** `TobaHealth/js/relogio-dia.js` (NOVO), `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Relogio.html`, `sw.js` (PRECACHE + `toba-v50`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **📆 O Raio-X agora é o dia:** lá em cima tem ‹ Hoje ›. Volta pra ontem, anteontem ou qualquer dia (toca no nome do dia e abre o calendário, ou arrasta o anel pro lado). Tudo embaixo muda junto. "↩️ Voltar pra hoje" aparece quando você sai de hoje.
2. **👟 Andamento:** dentro do anel aparece "ontem fechou X" (ou ✅ já passou ontem). Embaixo, hoje mostra o ritmo ("no ritmo de agora, fecha em ~9.800"); dia que já passou mostra a posição ("🏅 2º melhor dia dos últimos 30").
3. **📊 Hoje x ontem x 7 dias:** ativas, distância, batimento e andares, cada um com uma barrinha e dois risquinhos (⎮ branco = ontem, ⎮ amarelo = tua média dos 7 dias). Embaixo, as duas comparações em verde (melhor) ou vermelho (pior), cada uma no sentido certo (batimento descer é bom). Hoje, que ainda tá rolando, mostra "faltam X pra ontem" em vez de % (comparar meio dia com dia inteiro era injusto).
4. **😴 Sono do dia:** a noite que acabou naquele dia, com ▲▼ contra a noite anterior e contra as 7 noites, e "deitou 40 min mais tarde que o normal".
5. **🧬 Corpo por dentro com ❔:** cada quadradinho tem um ❔. Abre a explicação do Cloba: 🤔 o que é, ↕️ se subir ou descer é bom (com as faixas), 🛠️ como melhorar e 📍 o teu número x o teu normal. O botão 🔬 Ver análise leva direto pra análise. Os quadrados mostram o dia escolhido.
6. **🗓️ Tua semana:** os 7 dias da semana em barrinhas (amarelo = meta batida, risquinho = meta), o sono embaixo de cada dia, e a semana até agora contra a semana passada até o mesmo dia (passos por dia, sono por noite, dias na meta). Toca num dia e ele abre.
7. **📈 Tá melhorando?:** passos, sono, ativas, batimento, HRV, stress, Energy e respiração: últimos 7 dias contra os 7 antes, com 📈 melhorando / ➡️ estável / 📉 piorando, a linhazinha das últimas 8 semanas e o aviso "3 semanas seguidas melhorando". O título resume ("😎 5 de 8 melhorando").
8. **🔬 Análise com aba Dia:** Dia / Semana / Mês / Semestre / Ano. O Dia mostra o número grande, ▲▼ contra ontem, 7 dias e 30 dias, os 14 dias até ali com o dia aceso, o 🤡 do dia e os detalhes (a noite: deitou/acordou/profundo; stress: pico e horas no alto; batimento: repouso/menor/maior; oxigênio: menor da noite). Abre sempre no dia escolhido na tela, e trocar o dia ali muda a tela também.
9. **Menos poluição:** o "📊 Evolução" (7 dias / 30 dias / 1 ano) saiu da tela principal (a análise de cada número faz isso melhor). No 📜 Mês a mês, tocar num dia abre ele na tela.

**Dados:** Nenhuma mudança no banco. O dia escolhido fica só na tela.

**Como testar:** Health › 🩻 Raio-X: aparece "Hoje" com ‹ ›. Toca ‹: vira "Ontem" e tudo muda (anel, comparações, sono, corpo, semana). Arrasta o anel pro lado. Toca no "Ontem ▾": abre o calendário. Toca no ❔ do 😰 Stress: explicação › 🔬 Ver análise: abre no Dia. Troca pra Semana/Mês: continua igual antes. Desce: 🗓️ Tua semana (toca num dia) e 📈 Tá melhorando?. Em 360 px (S24) nada pode quebrar linha feio. ⚙️ mostra "Patch v1.95".

### ⚖️ Toba Health: Raio-X escolhe o basal da balança ou do relógio

**Arquivos novos/alterados:** `TobaHealth/js/relogio-balanca.js` (NOVO), `sw.js` (PRECACHE), `CLAUDE.md`, `PATCH-NOTES.md`. (O `TobaHealth-Relogio.html`, o `#watchScale` e as chamadas já vieram no patch do Raio-X remodelado.)

1. **🔥 Basal de onde?** Na análise das 🔥 Calorias, com o ✅ Somando o basal ligado, aparecem dois chips: **⚖️ Balança** e **⌚ Relógio**, cada um com o número. Com ⚖️, cada dia soma as ⚡ ativas do relógio + o basal da pesagem mais recente até aquele dia (o do Health Connect é uma conta genérica por peso e idade). O quadrado 🔥 mostra "⚡ 400 + ⚖️ basal 1.812". Fica lembrado no aparelho. Padrão: ⚖️ se tiver alguma pesagem com basal.
2. **⚖️ Balança no Raio-X:** depois do 🧬 Corpo por dentro, a última pesagem com peso, gordura, músculo, basal, água e visceral, cada um com ▲▼ contra a pesagem anterior (verde = lado bom). Toca e abre a ⚖️ Pesagem. O 🤡 compara o basal da balança com o do relógio e cobra quando a balança fica 14+ dias parada.
3. **Zepp Life:** não dá pra puxar automático (não exporta e não aparece no Health Connect, só Google Fit). A pesagem continua anotada à mão na ⚖️ Pesagem.

**Dados:** Nenhuma mudança no banco: só lê as pesagens. Chave nova só no aparelho: `toba_health_basal_source`.

**Como testar:** Health › 🩻 Raio-X: desce até ⚖️ Balança (aparece a pesagem de 01/11, 91,05 kg). Toca num quadrado: abre a Pesagem. Volta, toca no 🔥 Calorias › liga ➕ Somar o basal: aparecem ⚖️ Balança / ⌚ Relógio. Troca entre os dois: o gráfico e os números mudam. Com ⌚ fica igual era antes.

---

## v1.96 — Commit com vários patches (cada um na sua seção abaixo)

### ✅ Toba Bank: compras pra aprovar sem tela repetida

**Arquivos alterados:** `TobaBank/js/gastos.js`, `TobaBank/css/gastos.css`, `assets/toba-common.js` (Patch v1.96 na ⚙️), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **✏️ Ajustar nome:** cada compra mostra o nome num botão. Tocou, vira campo de texto ali mesmo (Enter ou ✓ grava). As outras pendentes da mesma loja que você ainda não renomeou trocam junto, e se a categoria ainda não foi escolhida, ganha o palpite do nome novo.
2. **🏷️ Ajustar categoria:** agora abre direto a lista completa de categorias (saiu o menuzinho de chips embaixo). Mesma loja continua indo junto.
3. **✅ Lançar direto:** lança na hora com o nome e a categoria que estão na compra, sem abrir o formulário de gasto (era a tela repetida). Aparece um aviso "✅ R$ 55,00 · Santa Paula (🛒 Mercado)". Lançou a última, a folha fecha sozinha.

**Dados:** Nenhuma mudança no banco. O gasto lançado é igual ao de antes (com `notifId`, a compra só sai da fila do app depois de gravar).

**Como testar:** no APK, com compras pendentes: Gastos › card 🤖 › "✏️ Ajustar nome" › digita "Santa Paula" › Enter › "🏷️ Ajustar categoria" › abre a gaveta › Mercado › "✅ Lançar": não abre formulário, aparece o aviso e a compra está no histórico com o nome e a categoria novos. ⚙️ mostra "Patch v1.96".

**Commit sugerido:** `v1.96 - Compras pra aprovar: Ajustar nome e Ajustar categoria (lista completa) na propria compra e Lancar direto sem abrir o formulario + Raio-X com Hall dos Recordes (top 3 de tudo), mes a mes fechado 6 por vez e ajuda sem Ver analise dentro da analise + Treinos em casa com tela de abertura (Iniciar + Papo do Cloba) + Kitchen com secao de Chas: blends por partes, conta do pote em gramas ou colheres, xicaras e ervas na lista de compras`

### 🏆 Toba Health: Hall dos Recordes no Raio-X + mês a mês mais limpo

**Arquivos novos/alterados:** `TobaHealth/js/relogio-recordes.js` (NOVO), `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Relogio.html`, `sw.js` (PRECACHE + `toba-v51`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **🏆 Botão de recordes no anel:** no canto do anel dos passos tem um troféu. Se o dia que você tá vendo entrou em algum top 3, ele brilha e mostra "🆕 2 top 3".
2. **Hall dos Recordes:** troféu dourado no topo, **pódio dos passos** (🥈 🥇 🥉 com os degraus), as maiores **sequências** na meta de passos e de sono, e o **top 3 de cada**: distância, calorias ativas, andares, maior noite, sono profundo, HRV, Energy Score, coração mais calmo (repouso mais baixo) e dia mais zen (menor stress). Embaixo, a semana e o mês com mais passos. Recorde dos últimos 7 dias ganha "🆕 fresquinho", e o 🤡 comenta.
3. **Sempre / Este ano / 30 dias:** troca o período dos recordes. Tocar num dia abre ele no Raio-X; tocar no título de um card abre a análise daquele número.
4. **📜 Mês a mês:** começa tudo fechado, só com o resumo (toca no mês pra abrir os dias). Mostra os últimos 6 meses, e o botão lá embaixo é "⬇️ Mostrar próximos 6 meses".
5. **❔ dentro da análise:** aberto de dentro da análise de um número, o ❔ agora só tem o Fechar (o 🔬 Ver análise só aparece quando abre lá da tela do Raio-X).

**Dados:** Nenhuma mudança no banco. O período escolhido nos recordes fica só na tela.

**Como testar:** Raio-X › toca no 🏆 do canto do anel: pódio, sequências, top 3 de cada. Troca pra "30 dias": tudo recalcula. Toca num dia de um top 3: volta pro Raio-X naquele dia. Desce no 📜 Mês a mês: 6 meses fechados + "Mostrar próximos 6 meses". Abre a análise do 😰 Stress › ❔ Entenda: só Fechar. Na tela do Raio-X, o ❔ do quadradinho continua com 🔬 Ver análise. ⚙️ mostra "Patch v1.96".

### 🏠 Toba Health: Treinos em casa com ▶ Iniciar e ❔ Papo do Cloba

**Arquivos:** `TobaHealth/js/sessao-casa.js`, `TobaHealth/css/casa.css`, `TobaHealth/TobaHealth-Treinos.html`

1. **Não começa mais direto:** tocar num treino em casa (HIIT, Tabata, Sem pulo, Força, Abdômen) abre uma tela de abertura com o resumo (⏱️ minutos, 🔁 voltas, 🔥 tempo de tiro / 😮‍💨 descanso, ⚡ kcal estimada), a lista dos exercícios com o bonequinho e o aviso de quais têm pulo. O timer só começa no botão **▶ Iniciar** lá embaixo (e ainda tem os 10 s de Prepara). ‹ Treinos em casa volta pra lista. Vale também pros botões "Fazer agora" do + Treino › 🏠.
2. **❔ Papo do Cloba:** o ❔ da abertura explica o treino no estilo Cloba (o porquê daquele treino), como o timer funciona (Prepara, Vai!, Descansa, voltas, voz 3-2-1, pausar/pular) e cada exercício com o bonequinho, como fazer e a dica.

**Dados:** nenhuma mudança no banco (só tela).

**Como testar:** Treinos › ▶ Iniciar treino › 🏠 › HIIT 10 min: abre a abertura e o treino NÃO começa. Toca no ❔: aparece o Papo do Cloba com os 5 exercícios. Bora 👊 fecha, ▶ Iniciar HIIT 10 começa o Prepara. + Treino › 🏠 › ⚡ Tabata 4 também abre a abertura.

### 🍵 Toba Kitchen: sessão de Chás nas Receitas

**Arquivos novos/alterados:** `TobaKitchen/js/chas.js` (NOVO), `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/compras.js`, `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/css/kitchen-base.css`, `sw.js` (PRECACHE do chas.js, versão continua `toba-v51`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Chip 🍵 Chás no Livro de Receitas:** fica logo depois do "📚 Todas". Tocando nele a lista vira a dos teus blends, com a busca procurando por nome ou erva.
2. **➕ Novo blend por partes:** nome, carinha (emoji), "pra quê" (🌙 Dormir, 😌 Relaxar, ⚡ Energia, 💧 Desinchar...) e as ervas em chips pra tocar (hibisco, mulungu, cavalinha, moringa, uva passa, cranberry, camomila, gengibre, canela em pau e mais umas 25). Cada erva entra com 1 parte e ajusta no − / + (dá até meia parte). A barrinha colorida mostra a proporção e a % de cada uma. Erva que não tá na lista vai no "✍️ Outra" e vira chip pros próximos blends.
3. **🫙 Montar o pote:** escolhe quanto quer fazer (30/50/100/200/500 g, ou em colheres de sopa, ou digita) e o Toba diz quanto pôr de cada erva. Ex.: chá pra dormir 3 mulungu + 1 hibisco + 1 uva passa + 1 cranberry em 120 g = 60 g + 20 + 20 + 20. Lembra o último pote de cada blend.
4. **☕ Tomei uma xícara (+1):** contador de xícaras por blend (total, do mês e as últimas com ↩ Desfazer). "☕ Na xícara" mostra o teu jeito de preparar (anotado no ✏️ Editar).
5. **🛒 Ervas na lista:** um toque põe as ervas do blend na lista de compras, na seção nova **🍵 Chás e ervas** (que também aparece no 🧺 Escolher da lista pra marcar por chip). Erva que já tá na lista não duplica.
6. **🤖 Ideias pra começar:** 7 blends prontos (o chá pra dormir da casa, camomila zen, desincha, mata-gripe, hibisco gelado, bom dia e moringa). "Usar" abre já preenchido pra ajustar e salvar. Aviso do Cloba: mulungu, valeriana e passiflora dão sono de verdade.

**Dados:** campos novos opcionais no `TOBA_KITCHEN_DB`: `teas` (blends: nome, emoji, pra quê, ervas com as partes, modo de preparo e o último pote) e `teaBrews` (xícaras tomadas). Banco e backup antigos continuam funcionando (entram vazios) e sincronizam na Conta Toba junto com o resto do Kitchen. Receitas, contador, programação e lista não mudam.

**Como testar:** Receitas › chip 🍵 Chás › "Usar" no Chá pra dormir › ajusta as partes › 💾 Salvar. Na tela do blend: troca o pote pra 200 g e pra 🥄 Colheres, toca "☕ Tomei uma xícara" (contador sobe, ↩ Desfazer tira), "🛒 Ervas na lista" e confere na Lista de compras a seção 🍵 Chás e ervas. ✏️ Editar › 🗑️ Apagar blend some com ele. ⚙️ mostra "Patch v1.96".

---

## v1.97 — Commit com vários patches (cada um na sua seção abaixo)

### 🧘👊 Toba Health: tela de abertura também no Alongamento e no Saitama

**Arquivos:** `TobaHealth/js/sessao-casa.js`, `TobaHealth/js/sessao-alongamento.js`, `TobaHealth/css/casa.css`, `assets/toba-common.js` (Patch v1.97)

1. **🧘 Alongamento 10/20 min não começa mais direto:** abre a mesma tela de antes dos Treinos em casa, com ⏱️ minutos, quantas posições, 👉👈 troca de lado sozinho e ⚡ kcal, a lista de TODAS as posições na ordem com o bonequinho e o tempo de cada ("25 s cada lado"), e o **▶ Iniciar** embaixo. O ❔ abre o Papo do Cloba: pra que serve o plano, como funciona (Prepara de 5 s, Segura, troca de lado, voz) e cada posição com como fazer e a dica.
2. **👊 Treino do Saitama também:** abertura com a meta (🎯 100 de cada), o contador +1/+5/+10/+20, o descanso de 60 s, flexão/abdominal/agachamento com o bonequinho e o lembrete dos 🚶 10 km (treino à parte). O ❔ explica o contador, o ↩, o descanso automático, o Dia do careca e o Careca completo, e cada exercício.
3. Os botões "Fazer agora" do + Treino › 🧘 Alongamento também abrem a abertura. ‹ Treinos em casa volta pra lista.

**Dados:** nenhuma mudança no banco (só tela).

**Como testar:** Treinos › ▶ Iniciar treino › 🏠 › Alongamento 10 min: abre a lista das posições e NÃO começa; ❔ mostra o Papo do Cloba; ▶ Iniciar Alongamento 10 min começa o Prepara. Mesma coisa no 👊 Treino do Saitama (▶ Iniciar abre o contador). + Treino › 🧘 › ▶ 20 min abre a abertura do de 20. ⚙️ mostra "Patch v1.97".

**Commit sugerido:** `v1.97 - Tela de abertura com Iniciar e Papo do Cloba tambem no Alongamento e no Treino do Saitama + Chas prontos do Kitchen viram receita fixa (pra que serve + proporcao, sem editar)`

### 📗 Toba Kitchen: chás prontos viraram receita fixa

**Arquivos alterados:** `TobaKitchen/js/chas.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/css/kitchen-base.css`, `assets/toba-common.js` (Patch v1.97 na ⚙️), `sw.js` (`toba-v52`), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **📗 Receitas de chá (no lugar das "Ideias pra começar"):** os 7 chás prontos abrem como receita, sem a tela de alterar. Mostram **🎯 Pra que serve** (ex.: o chá pra dormir explica o mulungu como base calmante e a uva passa com o cranberry adoçando) e **⚖️ A receita**: cada erva com as partes, a % e o que ela faz ali.
2. **Continua tudo que importa:** 🫙 Montar o pote (gramas ou colheres), ☕ Tomei uma xícara (+1, conta separado por receita) e 🛒 Pôr as ervas na lista.
3. **Teus blends continuam editáveis:** os que você cria no ➕ Novo blend seguem com ✏️ Editar e 🗑️ Apagar. As receitas prontas agora aparecem sempre (antes sumiam quando você salvava uma com o mesmo nome).

**Dados:** nada novo no banco. As xícaras das receitas prontas entram no mesmo `teaBrews`, com `teaId` `"i-<receita>"` (ex.: `"i-dormir"`). Blend salvo antes pelo "Usar" continua como blend teu, editável.

**Como testar:** Receitas › 🍵 Chás › 📗 Chá pra dormir: abre direto com Pra que serve e a proporção, sem ✏️ Editar. Troca o pote pra 200 g (100 g mulungu + 33 g de cada), toca ☕ Tomei (o card ganha "1×") e 🛒 Pôr as ervas na lista. ➕ Novo blend continua com ✏️ Editar. ⚙️ mostra "Patch v1.97".

---

## v1.98 — 😴 Sono turbinado no Raio-X: a noite minuto a minuto, nota, prontidão, cochilos e toque na barra (+ APK 2.6 com o Samsung Health direto)

**Arquivos novos/alterados:** `TobaHealth/js/relogio-sono.js` (NOVO), `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-samsung.js`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Relogio.html`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/auto/br/com/toba/app/SamsungReader.java` (NOVO), `TobaAndroid/app/build.gradle`, `TobaAndroid/.gitignore`, `sw.js`, `assets/toba-common.js`, `CLAUDE.md`

1. **Toque na barrinha mostra o número:** em todo gráfico da análise do Raio-X (passos, sono, coração, stress...), tocar numa barra acende ela e escreve em cima o dia e o número. Quando a barra é um dia, aparece "Ver esse dia ›".
2. **😴 A tela da noite (aba Dia do Sono):** o número grande, quanto tempo ficou na cama, a eficiência (dormindo ÷ na cama) e a **🤡 Nota do Cloba** de 0 a 100. A nota soma tempo dormindo, profundo, REM, acordado, eficiência, tempo pra pegar no sono e horário, no estilo dos fatores do Oura. Se a nota do Samsung veio pelo 📥 import, ela aparece do lado.
3. **📈 14 noites empilhadas por fase:** cada barra mostra profundo, leve e REM. Tocar abre os números daquela noite: horário, fases e cochilo.
4. **🧭 A noite minuto a minuto:** o gráfico das fases pelo horário (hipnograma, igual o do Samsung), com batimento, oxigênio e respiração da noite embaixo, na mesma régua. Toca ou arrasta o dedo e o Cloba mostra o que rolava naquela hora: a fase, a FC, o oxigênio e a respiração. Embaixo, cada fase com a % e a faixa do **teu normal** dos últimos 30 dias.
5. **🫀 Corpo dormindo:** FC mais baixa, **📉 queda do batimento dormindo** (bom: 10%+, ideia do AutoSleep), HRV, oxigênio (com o tempo abaixo de 90%), respiração, temperatura da pele contra o teu normal e ronco. Tocar abre a análise de cada um.
6. **💤 Cochilos com horário:** cada cochilo com o horário, o tempo dormindo e as fases dele (cochilo fica fora da nota).
7. **🪟 Regularidade:** a janela deitou › acordou das 14 noites (com cochilo), nota do horário, **🏦 banco de sono** das 14 noites (cochilo conta) e a **🌙 hora de deitar sugerida** pra acordar no teu horário com a meta mais um pedaço da dívida (ideia do Whoop/Rise).
8. **🔬 Detalhes técnicos** (sanfona, fechada): latência, despertares, maior acordada, 1º profundo, maior bloco profundo, 1º REM, ciclos, meio do sono, HRV da noite, minutos abaixo de 90% e, do Samsung, eficiência e recuperação mental/física.
9. **Semana e Mês do Sono:** barras empilhadas por fase com toque, nota média, eficiência, tempo pra pegar no sono, despertares, cochilos e a janela deitou › acordou.
10. **Tela principal:** o card do 😴 ganhou o mini hipnograma e a nota da noite.
11. **APK 2.6 (versionCode 17):** manda a linha do tempo das fases de cada noite e, nas noites dos últimos 40 dias, o batimento, o oxigênio e a respiração de dentro da noite em blocos de 5 min. **Sem o APK 2.6 tudo funciona**, só que noite nova chega sem hipnograma e sem as curvas.
12. **Foco no automático (pedido do Rafa: "é foda ficar importando"):** a tela não pede pra importar nada. Tudo que ela mostra vem sozinho pelo 🔄 do relógio (APK 2.6). Se um dia o 📥 import for usado de novo, ele também guarda as fases pelo horário e a nota do Samsung (noite que já veio do Health Connect só ganha o que faltava).
13. **📱 Samsung Health direto, sem import (APK 2.6):** o que o Samsung não manda pro Health Connect o APK lê direto do Samsung Health pelo **Samsung Health Data SDK**, a cada 🔄: **🌡️ temperatura da pele** da noite (média do dia + curva dentro da noite, junto da FC/oxigênio/respiração), **🔋 Energy Score** e a **nota de sono do Samsung**. Precisa ligar uma vez o modo desenvolvedor de leitura: Samsung Health › ⋮ › Configurações › Sobre › 10 toques na versão › Developer mode › **Developer Mode for Data Read** (package name e access code em branco, são só pra parceria). Depois, no Toba, o botão **📱 Ligar o Samsung Health** (no fim da tela do sono ou no 🩺 Diagnóstico) pede as 3 leituras. O 🩺 Diagnóstico ganhou a parte "📱 Direto do Samsung Health" mostrando o que veio. Sem o modo dev ou sem permissão, o Health Connect segue igual (nada quebra).
14. **🔋 Prontidão do Cloba (ideia do Cloba, estilo Readiness do Oura / Recovery do Whoop):** logo abaixo do herói, uma nota de 0 a 100 de "como o corpo acordou" juntando a noite (35%), HRV (20%), banco de sono e FC em repouso (15% cada), temperatura da pele (10%) e o esforço de ontem (5%), sempre contra o **teu** normal. Diz o que fazer com o dia (🚀 pronto pra guerra / 💪 dia bom / 😐 vai no teu ritmo / 🪫 dia de recuperar), quem mais puxou pra baixo e mostra o Energy Score do Samsung do lado.
15. **🔍 O que mexe no teu sono (ideia do Cloba, o diferencial do Toba):** compara as noites dos últimos 90 dias depois de dia com treino/caminhada, com a meta de passos, com cochilo de tarde, deitando depois da meia-noite e noite de sexta/sábado. Mostra só o que tem 4+ noites de cada lado e diferença que importa (3+ pontos na nota ou 15+ min). Com menos de 14 noites, o Cloba avisa que tá juntando pista.
16. **🌍 Jet lag social** na 🪟 Regularidade: quanto o meio do sono do fim de semana foge do dos dias úteis (últimos 28 dias). E o 🤡 avisa quando a pele tá 0,5 °C+ mais quente que o teu normal.

**Dados:** Campos novos opcionais em `TOBA_HEALTH_DB.watch.days[dia].sleep`: `st` (fases no tempo, texto curto), `naps` (lista dos cochilos), `bk` + `hr`/`ox`/`rr` (curvas da noite), `hrLow`, `oxLowSec`, `hrvAvg` e, do import, `score`, `eff`, `lat`, `cyc`, `ment`, `phys`, `mov`. Noite antiga sem eles continua igual (aparece com a barra de fases e um aviso). O 🔄 do relógio não apaga o que só o import trouxe na mesma noite. Uma noite com tudo ocupa ~1 KB; as curvas só vêm das noites dos últimos 40 dias. Do SDK do Samsung (APK 2.6): `sleep.tp` (curva da temperatura da pele, 2 casas, mesmos blocos de `bk`), `sleep.score` (nota do Samsung) e `days[dia].temp`/`energy` (os mesmos campos que o import já usava; 🔄 sem o Samsung não apaga). `toba_health_watch_state.samsung` = { ok, granted } (só do aparelho). O `.aar` do SDK fica em `TobaAndroid/app/libs/` e **não vai pro git** (licença da Samsung; `.gitignore` novo).

**Como testar:** Raio-X › 😴 Sono › aba Dia. Tocar nas barras das 14 noites; tocar/arrastar no gráfico das fases; abrir 🔬 Detalhes técnicos; trocar pra Semana/Mês e tocar nas barras. Em outra métrica (👟 passos), tocar numa barra mostra o número. No celular: no Android Studio, **Sync Gradle** (puxa gson/coroutines do SDK do Samsung) e gerar o **APK 2.6** (o `samsung-health-data-api-1.1.0.aar` tem que estar dentro de `TobaAndroid/app/libs/`), instalar pelo **KingInstaller**, tocar no 🔄 e abrir a noite de hoje (o hipnograma e as curvas aparecem). Ligar o Developer Mode for Data Read no Samsung Health, tocar em **📱 Ligar o Samsung Health** e liberar: a 🌡️ curva da pele, o 🔋 Energy Score e a nota do Samsung chegam no próximo 🔄. Conferir no 🩺 Diagnóstico › 📱 Direto do Samsung Health.

**Commit sugerido:** `v1.98 - Raio-X: sono turbinado (hipnograma minuto a minuto com FC/oxigenio/respiracao/temperatura, nota e prontidao do Cloba, o que mexe no teu sono, cochilos com horario, regularidade com banco de sono, jet lag social e hora de deitar, detalhes tecnicos) + tocar na barra de qualquer grafico mostra o numero + APK 2.6 manda fases e curvas da noite e le temperatura da pele/Energy Score/nota de sono direto do Samsung Health (SDK)`

## v1.99 — 😴 Sono: 🤡 Papo reto do Cloba junta a prontidão e a 🌙 noite de hoje, explicações no ❔ e sem o banco

**Arquivos alterados:** `TobaHealth/js/relogio-sono.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/css/relogio.css`, `sw.js`, `assets/toba-common.js`, `CLAUDE.md`

Pedidos do Rafa olhando a v1.98 no celular (sem APK novo):

1. **🤡 Papo reto do Cloba numa seção só:** a 🔋 Prontidão e o Papo reto eram redundantes. Agora é um cartão só: o anel da prontidão com o que fazer com o dia e as peças (noite, HRV, FC em repouso, temperatura, esforço de ontem), depois o que o Cloba viu na noite e, no fim, a **🌙 E pra hoje à noite?**.
2. **🏦 Banco de sono fora:** saiu da conta da prontidão e do quadradinho da 🪟 Regularidade. A ideia boa dele virou dica no 🌙: a hora de deitar pra acordar no teu horário e, se a última semana ficou abaixo da meta, "dormiu Xh por noite, Yh abaixo da meta, hoje vale deitar um pouco mais cedo" (e avisa se tá piorando). A meta ganha no máximo +1h pra ir recuperando aos poucos. Prontidão agora: noite 40% + HRV 25% + FC em repouso 15% + temperatura 12% + esforço de ontem 8%.
3. **🔍 Pista do Cloba no 🌙:** se o "O que mexe no teu sono" achou algo que dá pra fazer hoje (caminhada, passos, deitar antes da meia-noite, pular o cochilo da tarde), vira uma dica com o número ("tua nota sobe 11 pontos depois de dia com caminhada").
4. **Explicações no ❔:** os textos fixos embaixo (conta da nota, conta da prontidão, legenda do "teu normal" nas fases, rodapé do 🔍, regularidade e jet lag) saíram da tela e foram pra um ❔ no título de cada seção (🤡 Papo reto, 🧾 Fatores, 🧭 A noite, 🔍 O que mexe, 🪟 Regularidade).
5. **🪟 Regularidade mais limpa:** quadradinhos 🎯 Horário · 🛏️/⏰ · **🌍 Fim de semana** (jet lag social); sem o banco e sem a caixa da hora de deitar (foi pro 🤡).
6. **Sem a nota do Samsung na tela:** quem manda é a Nota do Cloba (some do herói e dos 🔬 Detalhes). O Energy Score também saiu do cartão do 🤡. Os dados continuam guardados.
7. **Semana/Mês/Semestre/Ano do 😴:** o 🔬 Raio laser (confuso) saiu; no lugar entra o **🔍 O que mexe no teu sono**.
8. **Respiro** entre o cartão grande do sono e os quadradinhos vs ontem/7/30 dias.

**Dados:** nada novo, nada apagado.

**Como testar:** Raio-X › 😴 Sono › Dia: ver o 🤡 com a prontidão, as falas e o 🌙; tocar em cada ❔. Trocar pra Mês: no lugar do Raio laser aparece o 🔍 O que mexe no teu sono.

**Commit sugerido:** `v1.99 - Sono: Papo reto do Cloba junta prontidao + noite + E pra hoje a noite (hora de deitar e pista do Cloba), banco de sono fora da nota e da tela, explicacoes no botao de interrogacao, sem nota do Samsung, Raio laser do sono vira O que mexe no teu sono`

## v2.00 — ⏰ Hora de acordar no Raio-X: a hora de deitar conta com o teu despertador

**Arquivos alterados:** `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-sono.js`, `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/css/relogio.css`, `sw.js`, `assets/toba-common.js`, `CLAUDE.md`

Pedido do Rafa: "o Cloba manda eu dormir até 7h40, mas eu preciso acordar às 6h pra trabalhar; isso tem que entrar na conta, e dá pra ter um horário no dia de semana e outro no fim de semana".

1. **⏰ Hora de acordar na ⚙️ › 🎯 Metas:** chips pra **seg a sex** (05:00 a 09:00) e pra **sáb e dom** (06:00 a 11:00), mais **🆓 Livre** (sem despertador). Vai junto no backup/☁️ (`watch.goals.wakeWk` / `wakeWe`, em minutos).
2. **🌙 E pra hoje à noite? usa o despertador de amanhã:** sexta à noite já usa o de fim de semana, domingo à noite o de dia de semana. Fica "deita entre 21:45 e 22:15 pra acordar às 06:00 (teu despertador de dia de semana)". Sem despertador, usa a tua média de acordar nas manhãs do mesmo tipo (semana com semana, fim de semana com fim de semana), não mais a média geral.
3. **O Cloba explica a conta:** "com o despertador às 06:00, deitando no teu horário de dia de semana (00:24), só cabem ~5h10 de sono. É daí que a meta não fecha: o que manda é a hora de deitar". Se a hora certa tiver muito longe do teu normal (1h30+), ele sugere ir puxando 30 min por vez.
4. Sem despertador configurado, o 🌙 mostra o botão **⏰ Contar com o meu despertador**, que abre as Metas. O ❔ do 🤡 explica o despertador.

**Dados:** `TOBA_HEALTH_DB.watch.goals.wakeWk` / `wakeWe` (opcionais, minutos desde 0h; sem eles = Livre). Nada apagado.

**Como testar:** Raio-X › ⚙️ › 🎯 Metas › escolher 06:00 em seg a sex. Abrir 😴 Sono › Dia: o 🌙 passa a falar do despertador e a hora de deitar muda. Num sábado (ou mudando o dia pra sexta), usa o de fim de semana.

**Commit sugerido:** `v2.00 - Raio-X: hora de acordar (seg a sex e sab/dom) nas Metas; E pra hoje a noite calcula a hora de deitar pelo despertador do dia seguinte e o Cloba explica por que a meta nao fecha`

## v2.01 — 👟 Passos turbinados + 🤡 Papo reto geral no Raio-X (sono dentro do sono) + conserto do −NaN

**Arquivos novos/alterados:** `TobaHealth/js/relogio-passos.js` (NOVO), `TobaHealth/js/relogio-sono.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Relogio.html`, `sw.js`, `assets/toba-common.js`, `CLAUDE.md`

Pedidos do Rafa: "o papo reto tem tudo (coração e tal): fica no Raio-X geral e dentro de cada categoria o resumo dela", "no O que mexe no teu sono tá tudo −NaN" e "faz o REVAMP DOS PASSOS: análises fodas, comparativos, se baseia no do sono". Sem APK novo.

1. **Conserto do −NaN no 🔍 O que mexe no teu sono:** noite antiga do 📥 import sem horário de deitar/acordar fazia a conta do horário virar NaN e contaminar todas as médias. Agora noite sem horário fica fora só das contas de horário (e a Nota do Cloba ignora fator sem conta).
2. **🤡 Papo reto do Cloba geral (tela principal do Raio-X):** subiu pra logo depois do anel dos passos. Tem a **🔋 Prontidão** (anel + o que fazer com o dia + peças), as falas do dia (sono, passos, stress) e uma linha **🌙 Hoje: deita entre X e Y**. O Energy do Samsung saiu das falas; o HRV só vira fala quando não tem prontidão (ela já mostra).
3. **😴 Sono só com sono:** dentro do Sono o cartão vira **🤡 O Cloba sobre a noite** (as falas da noite + 🌙 E pra hoje à noite? completo, com despertador e pista). A prontidão saiu daqui (é do corpo todo).
4. **👟 Passos turbinados (aba Dia da análise dos Passos, no estilo do Sono):**
   - **Herói:** passos, km, kcal ativas, andares, anel da meta e **🔮 quanto fecha hoje**.
   - vs ontem/7/30 e os 14 dias com toque.
   - **🤡 O Cloba sobre os passos:** posição nos últimos 30, x teu normal, sequência, noite mal dormida, quanto veio do treino.
   - **🔥 Sequência e semana:** bolinhas seg a dom com ✓ na meta, dias seguidos (com recorde do ano), quantos na meta e a semana x semana passada até o mesmo dia.
   - **🧩 De onde vieram:** treino x dia a dia, com a lista dos treinos e os passos de cada.
   - **📏 Passada:** cm por passo x teu normal, kcal a cada 1.000 passos e km no mês.
   - **📅 Teu dia da semana:** média de cada dia nas últimas 12 semanas, com o dia mais ativo e o mais parado.
   - **🗓️ O mês até aqui:** total, dias na meta, x mês passado até o mesmo dia e 🔮 quanto fecha o mês.
   - **🔍 O que mexe nos teus passos (90 dias):** dormir 7h+ x menos de 6h, prontidão 70+, treino, dia depois de bater a meta, fim de semana e stress (só com 4+ dias de cada lado e diferença de 800+ passos ou 10%+).
   - Explicações todas no ❔.
5. **🔮 "Fecha em" mais honesto (também no anel da tela principal):** antes esticava o ritmo de agora (às 10h com 5.700 dava "fecha em 27.600"). Agora é o que já andou + o resto do dia no teu ritmo normal de 30 dias.
6. **Semana/Mês/... dos Passos:** o 🔬 Raio laser saiu e entrou o 🔍 O que mexe nos teus passos (igual o Sono).

**Dados:** nada novo, nada apagado.

**Como testar:** Raio-X: o 🤡 aparece logo embaixo do anel, com a prontidão. 😴 Sono › Dia: 🤡 O Cloba sobre a noite + 🌙. 👟 tocar no anel/Passos › Dia: as seções novas e os ❔. Trocar pra Mês: 🔍 no lugar do Raio laser. No 🔍 do Sono não aparece mais −NaN.

**Commit sugerido:** `v2.01 - Raio-X: Passos turbinados (fecha em honesto, sequencia e semana, de onde vieram, passada, dia da semana, mes com projecao, O que mexe nos teus passos) + Papo reto do Cloba geral com prontidao na tela principal e Cloba sobre a noite dentro do Sono + conserto do -NaN no O que mexe no teu sono`


---

## v2.02 — Commit com vários patches (cada um na sua seção abaixo)

### 🚘 Android Auto: UI FOXA CLOBA DRIVER (tudo maior, áudio em 3 modos, luz pelo horário, botão Y e a seta solta da rota)

**Arquivos alterados:** `TobaRacing/TobaDrive/TobaDrive-Auto.html`, `TobaRacing/TobaDrive/css/auto-map.css`, `TobaRacing/TobaDrive/js/auto-map.js`, `TobaAndroid/app/auto/br/com/toba/auto/` (`AutoStore.java`, `Voice.java`, `NavEngine.java`, `HomeScreen.java`, `PreviewScreen.java`, `CarMap.java`), `TobaAndroid/app/src/main/res/drawable/ic_car_alert.xml` (NOVO), `TobaAndroid/app/src/main/res/drawable/ic_car_routes.xml` (NOVO), `TobaAndroid/app/build.gradle` (**APK 2.7 / versionCode 18**), `CLAUDE.md`

Pedidos do Rafa depois da 1ª viagem com o Toba Auto: "tá mt pequeno as coisas, difícil de ler", "o velocímetro fonte pequena", "o nome da rua sumido", "com a tela dividida tbm ficou pequeno e o nome da rua descentraliza", "o tempo de chegada a gente faz em 2 linhas maior", modos de áudio Tudo / Só alerta / Silêncio, "a skin auto pode ser por horário ao invés do farol?", "aquele Y nos botões de cima que dá mais opção de rota" e "na 23 ele pediu pra eu sair pra faixa lateral, eu não saí, mas ele mostrava que eu tava na lateral".

1. **Tudo maior (régua = o cartão "🏁 Chegou em Casa!" do Android Auto, que o Rafa achou do tamanho certo):**
   - Manobra: seta 68 px, distância 38 px, rua 24 px em até 2 linhas.
   - Velocímetro 88 px com o número em 40 px; placa do limite 48 px.
   - Rua atual 24 px, faixas, radar, balão do 🤡 Cloba (22 px) e avisos, tudo maior.
2. **⏱️ Chegada em 2 linhas grandes** no canto de baixo à direita: **"22 min"** (cor do trânsito) em cima e **"🏁 22:19 · 10 km"** embaixo, com a barrinha até o destino.
3. **Rua atual sempre no meio, debaixo da seta:** cabe entre o velocímetro e a chegada (nome comprido fica um tico menor antes das reticências); se não couber, sobe pra cima deles, ainda no meio. A câmera agora sobe o carrinho pra cima do painel de baixo (a chegada não cobre mais a seta).
4. **Tela dividida (Spotify do lado):** layout próprio pra painel estreito: chegada em 3 linhas estreitas (min / 🏁 hora / km) pra rua caber no meio; o balão do Cloba fica por cima do velocímetro. Logo do Mapbox foi pro canto de cima à direita.
5. **🔊 Modos de áudio** (o botão do som agora roda os 3): **🔊 Tudo** → **⚠️ Só alertas** (radar, piadas do Cloba e a chegada; sem as manobras) → **🔇 Silêncio total**. Quem tava no 🔇 antigo continua no Silêncio.
6. **🎨 Luz Auto pelo horário** (no lugar do farol do carro): 5h–8h amanhecer, 8h–17h dia, 17h–19h30 entardecer, 19h30–5h noite. Troca sozinha na virada (confere a cada minuto). As luzes fixas (Amanhecer/Dia/Entardecer/Noite) seguem no 🎨.
7. **"Y" nos botões de cima (navegando):** abre até 3 caminhos daqui até o destino (com tempo, trânsito e "via"); tocar mostra no mapa e **Trocar** troca a rota sem encerrar a viagem (km, tempo e piadas continuam).
8. **Seta não gruda mais na rota quando você sai dela (caso da 23 de Maio):** antes ela grudava em qualquer coisa a menos de 45 m (a lateral corre a uns 20–40 m da principal). Agora: descolou mais de 18 m (ou a precisão do GPS, se for pior) a seta **solta** e mostra onde o carro tá de verdade; 4 leituras seguidas fora (~4 s), rumo virado 35°+ andando, ou muito longe de uma vez = **recalcula** (pode repetir depois de 8 s, era 12 s). O recálculo manda o rumo do carro pro TomTom, então segue pela pista onde você tá.
9. **Diário do carro:** viagem feita no botão Simular agora grava `sim: true` (pro histórico do site não contar teste do DHU).

**Dados:** nada apagado. Prefs novas em `toba_auto`: `audio` (0/1/2). `trips` ganhou `sim`.

**APK novo (2.7 / versionCode 18):** Android Studio › Sync Gradle › Build › Generate Signed APK (release, chave de sempre) › conferir `TobaAndroid/app/release/output-metadata.json` com `"versionCode": 18` e `"versionName": "2.7"` › instalar **pelo KingInstaller** (senão o Android Auto esconde o Toba). Nunca desinstalar. A parte do site (painel maior, chegada, rua, luz pelo horário) chega sozinha com o push; o resto (áudio, Y, seta solta) precisa do APK.

**Como testar:** DHU no PC (desktop-head-unit.exe) com um destino e **Simular**: painel grande, chegada embaixo à direita em 2 linhas, rua no meio debaixo da seta. Diminuir a janela do DHU pra simular a tela dividida. Botão do som: 🔊 → ⚠️ (só fala radar/piada/chegada) → 🔇. Botão Y: lista de caminhos, Trocar. 🎨 no Auto: luz conforme a hora. Na rua: sair da rota numa pista paralela e ver a seta soltar e recalcular em ~4 s.

### 🧭 Na estrada turbinado no Toba Racing + 🚘 rota feita só no Android Auto entra no histórico (APK 2.7)

**Arquivos novos/alterados:** `TobaRacing/js/racing-drive.js` (NOVO), `TobaRacing/TobaRacing-Index.html`, `TobaRacing/css/racing-base.css`, `TobaRacing/TobaDrive/TobaDrive.html`, `TobaRacing/TobaDrive/js/drive.js`, `TobaRacing/TobaDrive/js/drive-core.js`, `TobaRacing/TobaDrive/css/drive.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `TobaAndroid/app/auto/br/com/toba/auto/DriveSync.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`

Pedidos do Rafa: "fiz tudo pelo Android Auto e nem coloquei a rota no app: ele contabilizou?" e "clicou no Km abre o histórico dos meses, clicou em Viagens abre o histórico de viagens, clicou em Favoritos tem os favoritos e dá pra adicionar mais. Vou começar a usar o Drive todo dia".

1. **🚘 Rota só no Android Auto agora conta:** antes, viagem feita no carro sem o Toba aberto no Toba Drive do celular ficava só no diário do carro e não aparecia no app. Agora o app puxa esse diário sozinho (ao abrir qualquer tela do Toba, o hub do Racing e o Toba Drive, e logo que a rota do carro termina). Entra no km do mês, nas viagens, no 🏁 Chegou, nas conquistas e no duelo com os amigos. As viagens que o carro já tinha guardado antes deste patch também entram.
2. **Sem contar em dobro:** se o celular seguiu a mesma rota, fica uma viagem só (e se o celular entrou no meio do caminho, ela fica com o km do carro). Viagem de teste do botão Simular não entra.
3. **🧭 Na estrada (hub do Racing) com toque:** os 4 quadradinhos viraram botões.
   - **🛣️ Km no mês** → **Km mês a mês**: este mês x mês passado até o mesmo dia, mês passado, média por mês, 🏆 melhor mês e a lista de todos os meses com barrinha, viagens, 🏁 e tempo ao volante. Tocar num mês abre as viagens dele.
   - **🧭 Viagens** → lista das corridas por dia (Hoje, Ontem, sáb 7 nov...), com hora de saída e chegada, duração, km e se foi 🚘 no carro, 📱 no celular ou nos dois. Filtros: Todas, 📅 Este mês, 🏁 Chegou, 🚘 Do carro. Tocar abre média de velocidade, **🧭 Ir de novo** e **🗑️ Apagar** (viagem do carro apagada não volta no próximo import).
   - **🏁 Chegou** → a mesma lista já no filtro 🏁.
   - **⭐ Favoritos** → lista com quantas vezes tu foi em cada um. Tocar = já abre o Toba Drive indo pra lá. ✏️ troca nome/emoji ou tira. **📍 Onde eu tô** favorita o lugar atual pelo GPS (só escolhe o emoji e o nome). **🔍 Buscar lugar** abre o Toba Drive no modo favoritar: busca ou toca no mapa, o ⭐ abre sozinho e, salvou, volta pros Favoritos do hub. Os ⭐ continuam indo pro Android Auto.
4. **APK 2.7 (junto com o patch do Android Auto legível):** a ponte do app ganhou o `autoTrips` pro site ler o diário do carro. APK antigo: tudo funciona igual, só não puxa as viagens do carro.

**Dados:** `TOBA_DRIVE_DB.trips` ganha viagens com `source: "auto"` e `autoAt` (horário de saída no carro); viagem do celular que bateu com uma do carro ganha só o `autoAt`. Campo novo `autoSkip` (lista de viagens do carro apagadas). Banco e backups antigos seguem funcionando. Nada apagado.

**Como testar:** instalar o APK 2.7 (pelo KingInstaller, como sempre). Abrir o 🏁 Toba Racing: a viagem que tu fez só no carro aparece no 🛣️ Km e nas 🧭 Viagens com 🚘. Tocar em cada quadradinho do Na estrada. Em ⭐ Favoritos: 📍 Onde eu tô e 🔍 Buscar lugar. Na ⚙️ deve aparecer "APK 2.7 · Patch v2.02".

**Commit sugerido:** `v2.02 - Android Auto legivel + Na estrada do Racing com historico de km por mes, lista de viagens e favoritos, e rota feita so no Android Auto entra no historico (APK 2.7)`

## v2.03 — 🚘 Toba Auto mais quietinho: uma fala por manobra e por radar, radar da ponte calado, trânsito grossão e viagem que não parte no meio (APK 2.8)

**Arquivos alterados:** `TobaRacing/TobaDrive/js/auto-map.js`, `TobaRacing/TobaDrive/js/drive-core.js`, `TobaRacing/TobaDrive/js/drive.js`, `TobaRacing/js/racing-drive.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `TobaAndroid/app/auto/br/com/toba/auto/` (`NavEngine.java`, `AutoStore.java`, `Geo.java`), `TobaAndroid/app/build.gradle` (**APK 2.8 / versionCode 19**)

Pedidos do Rafa depois de usar o Toba Auto no dia a dia: linhas de trânsito mais grossas como no celular; "recalcular não pode começar viagem nova" (de manhã ficou 08:05–08:25 parada + 08:29–08:36); radar falando uma vez só, com número redondo e na distância pela velocidade; radar de uma ponte por cima avisando enquanto ele passava embaixo; manobra com uma fala só, pra interromper a música o mínimo possível (as piadas do Cloba ficam).

1. **🚦 Trânsito grossão no carro (igual ao Toba Drive do celular):** o amarelo/vermelho/vinho da rota virou uma faixa larga POR BAIXO do risco azul (aparece dos dois lados da rota); o trânsito das outras ruas também engrossou.
2. **🔁 Viagem não parte mais no meio:**
   - Recalcular continua sendo a MESMA viagem (só troca o desenho da rota, a chegada e o tempo). E agora é **calado**: o painel mostra "Recalculando", sem fala por cima da música.
   - Achado no código: se o pedido de rota do recálculo desse um erro estranho (não de internet), o "Recalculando" **ficava preso pra sempre**: a seta parava, a voz sumia e o jeito era encerrar e começar outra viagem. Agora erro de qualquer tipo solta o recálculo, e se o TomTom não responder em 25 s ele segue na rota velha e tenta de novo.
   - **Caiu e voltou pro mesmo destino?** Se a viagem do carro terminou SEM chegar (Android Auto reiniciou, tu encerrou, recálculo travou) e tu começa rota pro **mesmo destino** (até 250 m) em **até 15 min**, é a mesma viagem: mesmo horário de saída, km somados ("Voltei! Mesma viagem..."). No diário do carro fica uma linha só (grava por cima, com o mesmo horário de saída).
   - Mesma regra no histórico do app: viagem do celular ou do carro que continua a anterior (mesmo destino, ≤ 15 min, a anterior sem 🏁) gruda nela em vez de virar outra.
   - Viagem que chegou 🏁 ou foi pra outro lugar continua separada, como sempre.
3. **📸 Radar: UMA fala, número redondo:** "Radar a trezentos metros. Limite 60." (de 100 em 100, por extenso). Fala quando o radar fica a: **até 60 km/h → 200 m**, **60 a 120 km/h → 400 m**, **mais de 120 km/h → 500 m**. Depois disso só a plaquinha 📸 na tela (aparece a até 500 m).
4. **🌉 Radar da ponte não avisa mais quem passa embaixo:** antes bastava o radar estar a até 18 m da linha da rota. Agora ele também tem que estar na **mesma via e no mesmo sentido**: o app pega no OpenStreetMap a rua do radar (a via em que ele tá ou, se tá do lado da pista, a mais perto a até 15 m) e o sentido dele (`direction`) quando tem. Rua que cruza a rota (ponte/viaduto por cima, túnel por baixo) tem o rumo virado e fica fora. Radar sem rua conhecida segue a regra antiga. Cache novo só do carro (`toba_auto_radar_cache`, 7 dias); o do celular não mudou.
5. **🗣️ Manobra: UMA fala por manobra** na distância pela velocidade, número redondo:
   - **até 60 km/h → a uns 100 m**: "Em cem metros, vire à direita na Rua X."
   - **60 a 120 km/h → a 400 m**; **mais de 120 km/h → a 500 m**.
   - Só **saída de rodovia e rotatória** avisadas de longe ganham um "Agora." curtinho na hora (rotatória: "Agora, 2ª saída.").
   - Duas manobras coladas (menos de 150 m) vão numa fala só: "..., e logo depois, vire à esquerda".
   - Recalculou perto de uma curva que já foi falada? não repete.
   - Sem pré-aviso de chegada: quem fala é o "Chegou! Nunca foi sorte" de sempre.
   - Antes eram até 3 falas por manobra: de longe (350 m / 600 m / 1,2 km conforme a velocidade), perto (110 / 200 / 400 m) e "na hora" (uns 3 s antes), com distância quebrada tipo "350 metros".
   - Piadas do Cloba, "Bora!", chegada e o aviso de radar continuam iguais (os modos 🔊 / ⚠️ / 🔇 seguem valendo).

**Dados:** nada apagado e nada do histórico antigo mudou (as duas viagens de hoje de manhã continuam como estão; só viagem nova gruda). Campos novos opcionais nas viagens do `TOBA_DRIVE_DB.trips`: `autoAts` (outros horários de saída do carro que grudaram nessa viagem; antes o segundo apagava o primeiro do `autoAt`) e `joined` (quantos pedaços). Apagar uma viagem também pula os `autoAts` no import. Cache novo `toba_auto_radar_cache` (só cache de radar).

**APK novo (2.8 / versionCode 19):** Android Studio › **Sync Gradle** › Build › **Generate Signed APK** (release, chave de sempre) › conferir `TobaAndroid/app/release/output-metadata.json` com `"versionCode": 19` e `"versionName": "2.8"` › instalar **pelo KingInstaller** (senão o Android Auto esconde o Toba). Nunca desinstalar. Sem o APK novo: trânsito grosso, radar (1 fala, ponte) e a viagem do app grudando já chegam com o push; as falas de manobra, o recálculo calado/destravado e a viagem do carro continuando precisam do APK.

**Como testar:** DHU no PC com destino e **Simular** (50 km/h): cada curva fala uma vez a ~100 m ("Em cem metros, ..."); trânsito da rota em faixa larga por baixo do azul. Encerrar no meio e começar de novo pro mesmo destino: "Voltei! Mesma viagem" e no 🧭 Viagens do Racing fica uma viagem só (Simular não entra no histórico, então teste de verdade na rua). Na rua: radar fala uma vez, "trezentos/quatrocentos metros"; passar embaixo de ponte com radar sem aviso. Na ⚙️: "APK 2.8 · Patch v2.03".

**Commit sugerido:** `v2.03 - Toba Auto: uma fala por manobra e por radar (distancia pela velocidade, numero redondo), radar da ponte filtrado por via e sentido, transito mais grosso, recalculo calado e viagem que cai e volta pro mesmo destino continua a mesma (APK 2.8)`

---

## v2.04 — Commit com vários patches

### 🔊 Voz e ⌚ relógio nos treinos

**Arquivos novos/alterados:** `TobaHealth/js/treinos-relogio.js` (NOVO), `TobaHealth/js/relogio.js`, `TobaHealth/js/treinos.js`, `TobaHealth/js/sessao.js`, `TobaHealth/js/sessao-alongamento.js`, `TobaHealth/js/sessao-casa.js`, `TobaHealth/js/sessao-saitama.js`, `TobaHealth/js/sessao-caminhada.js`, `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/css/treinos.css`, `TobaAndroid/app/auto/br/com/toba/app/MainActivity.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/build.gradle`, `sw.js`, `assets/toba-common.js`, `CLAUDE.md`

1. **🔊 Voz muda no Alongamento (e no Treinos em casa):** não foi o APK 2.8. A voz do celular só "acordava" depois de usar o 🧭 Drive ou a 🚶 Caminhada; abriu o alongamento direto = mudo, mesmo com tudo no máximo. No **APK 2.9** a voz nasce junto com o app, fala no volume de mídia e abaixa a música enquanto fala. Ganhou botão **🔊 Testar a voz** no treino; com APK antigo aparece o aviso pra instalar o 2.9. (Saitama, força e caminhada não têm voz, nunca tiveram.)
2. **⌚ "Vai mesclar com o relógio?" em todo treino:** antes só a 💪 força tinha. Agora o fim do 🧘 Alongamento, 🏠 Treinos em casa, 👊 Saitama e 🚶 Caminhada também têm, e já vem marcado (o Toba lembra se desmarcar). Todo treino ao vivo grava o horário de início, pra mesclar com o exercício certo do relógio.
3. **Mesclou = vale o número do relógio:** tempo, kcal e km do relógio passam a valer no lugar do que o formulário chutou. Quer outro número? ✏️ Editar. 🔗 Desmesclar devolve o que tava antes. Treino mesclado antes deste patch com número diferente ganha o botão **⌚ Usar os números do relógio** na página do treino (nada foi trocado sozinho).
4. **⌚ Treinos do relógio saíram do 🩻 Raio-X e foram pro 🏋️ Treinos:** a lista com 🔗 Mesclar / ➕ Virar treino / 🙈 Ignorar (e o 🗑️ Sumiu do relógio) fica logo embaixo do ▶ Iniciar treino, com o botão **⌚ Sincronizar** pra puxar do relógio na hora (e ao abrir o Treinos ele já puxa sozinho se faz mais de 10 min). Os ignorados foram pra ⚙️ do Treinos › ⌚ Relógio.

**Dados:** nada apagado. Campo novo opcional `workout.watch.prev` (o que o treino tinha antes de mesclar). Treinos ao vivo ganham `startTime`. Mesclas antigas continuam iguais.

**APK novo (2.9 / versionCode 20):** Android Studio › **Sync Gradle** › Build › **Generate Signed APK** (release, chave de sempre) › conferir `TobaAndroid/app/release/output-metadata.json` com `"versionCode": 20` e `"versionName": "2.9"` › instalar **pelo KingInstaller**. Nunca desinstalar. Sem o APK novo, tudo do relógio já chega com o push; só a voz precisa do 2.9.

**Como testar:** ▶ Iniciar treino › 🏠 › 🧘 Alongamento › 🔊 Testar a voz (tem que falar "Teste de voz do Cloba"). Terminar: aparece "⌚ Vai mesclar com o relógio?" marcado. No 🏋️ Treinos: ⌚ Sincronizar puxa e o alongamento fica com o tempo/kcal do relógio. No 🩻 Raio-X a caixinha de treinos não aparece mais. Na ⚙️: "APK 2.9 · Patch v2.04".

**Commit sugerido (esta parte):** `v2.04 - voz dos treinos liga sozinha (APK 2.9), mesclar com o relogio em todo treino e valendo o numero do relogio, treinos do relogio sairam do Raio-X e foram pro Treinos com Sincronizar`

### 🔥 Caloria ativa e 😤 Stress turbinados + 🏅 Nota do Dia do Cloba

**Arquivos novos/alterados:** `TobaHealth/js/relogio-horas.js` (NOVO), `TobaHealth/js/relogio-calorias.js` (NOVO), `TobaHealth/js/relogio-stress.js` (NOVO), `TobaHealth/js/relogio-nota.js` (NOVO), `TobaHealth/js/health-metrics.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-samsung.js`, `TobaHealth/css/relogio.css`, `TobaHealth/TobaHealth-Relogio.html`, `assets/toba-player.js`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `sw.js`

Pedido do Rafa: "se vc fosse um humano tentando melhorar, sem tomar a canetada do Ozempic, querendo uma vida melhor, O QUE VC ADICIONARIA? O MELHOR DE TODA ANÁLISE".

1. **APK 2.9 traz o dia em 24 horas:** calorias ativas, passos e batimento de cada hora dos últimos 35 dias (Health Connect, uma fonte por dia igual aos passos). Na 1ª leitura com o APK novo o Raio-X relê o mês sozinho.
2. **😤 Tensão do Cloba (stress sem import):** o Samsung não manda o stress pro Health Connect nem pelo SDK dele, então o Cloba calcula pelo batimento: hora em que tu tava parado, acordado e longe de treino, com o coração acima do teu repouso = tensão (0 a 100). Nos dias que têm o stress do Samsung importado, ele acerta a régua pra bater com o do Samsung. Dia com o stress do Samsung continua com o dele (o import passa por cima da estimativa). Tudo automático, sem ZIP.
3. **🔥 Calorias (aba Dia):** só as ATIVAS. Herói com 🎯 **meta que anda contigo** (teu normal dos 28 dias + 10%), 🔮 quanto fecha hoje, 🛋️ **dia sofá** (abaixo da metade do teu normal pra essa hora; também aparece no 🤡 Papo reto da tela principal), 🕐 **tuas horas de fogo** (hora a hora + mapa de calor de 8 semanas), 🧩 treino x dia a dia, 🍔 **em comida de verdade** (coxinha, pão francês, latinha, PF... e quantos passos teus pagam cada uma), 📈 **as últimas 4 semanas** (ritmo de subida/descida) e 🔍 o que mexe nas tuas calorias (sono, treino, stress, carro, fim de semana).
4. **😤 Stress (aba Dia):** herói com a origem (📥 Samsung ou ≈ Tensão do Cloba), pico e horas no 70+, 🕐 **hora a hora** + mapa de 8 semanas (a tua hora do aperto), 📅 dia da semana, 🔗 **sono e treino x stress**, 🚗 **no trânsito** (cruza as viagens do 🧭 Toba Drive com o batimento: tensão no carro x fora e as viagens mais tensas), 🔍 o que mexe no teu stress.
5. **🌬️ Respirar 1 min:** botão no 😤 Stress. 6 respirações (4 s puxa, 6 s solta) com bolinha que enche e vibração. Conta quantas fez e se ajuda no stress do dia seguinte.
6. **🏅 Nota do Dia do Cloba (0 a 100):** no topo do 🤡 Papo reto da tela principal. 😴 sono 30 + 👟 passos 25 + 🔥 ativas 20 + 😤 stress 15 + 🏃 se mexer de propósito 10. Tocar abre o porquê da nota, onde tá o ponto mais fácil de subir, sequência de dias 70+ e os 14 dias.
7. **9 troféus novos (categoria 🩻 Raio-X):** 🏅 Nota de respeito (dia 70+), 🔗 Semana redonda (7 seguidos), 🌟 Dia de capa de revista (90+), 📚 Aluno nota 7 (50 dias), 💎 Mês de vitrine (30 seguidos, título), 💯 Gabaritou o Cloba (100, misterioso), 🌬️ Primeiro suspiro / 🫁 Pulmão de monge / 🧘 Dalai Cloba (1/10/50 respirações). Só dia fechado conta. Sem XP por dia (só o XP normal de conquista).

**Dados:** campos novos opcionais em `TOBA_HEALTH_DB.watch.days[dia]`: `hk`/`hs`/`hh` (24 números: kcal ativas, passos e FC média por hora; só os últimos 60 dias, o resto é podado) e `stressSrc: "hr"` quando `stress`/`stressMax`/`stressPeak`/`stressHigh` foram calculados pelo batimento. `watch.breaths = [{ at, s }]` (respirações, até 1.000). Backup antigo continua funcionando.

**APK:** o mesmo 2.9 (versionCode 20) da parte de cima: Sync Gradle › Generate Signed APK › instalar pelo KingInstaller.

**Como testar:** 🩻 Raio-X › 🔄 › tela principal com a 🏅 Nota do Dia no 🤡 (tocar abre a folha) › tocar no 🔥 e no 😤 do 🧬 (aba Dia) › 🌬️ Respirar 1 min até o fim › Perfil › troféus 🩻 Raio-X. Sem o APK 2.9 as seções de hora a hora mostram o aviso do APK.

**Commit sugerido (esta parte):** `v2.04 - calorias ativas e stress turbinados, tensao pelo batimento (APK 2.9), respirar 1 min, Nota do Dia do Cloba e trofeus`

## v2.05 — Toba Auto: rota grossona com trânsito por cima, barrinha que não zera e paradas no caminho

**Arquivos alterados:** `TobaRacing/TobaDrive/js/auto-map.js`, `TobaAndroid/app/auto/br/com/toba/auto/WebMap.java`, `TobaAndroid/app/auto/br/com/toba/auto/CarMap.java`, `TobaAndroid/app/build.gradle`, `TobaRacing/TobaDrive/js/drive-map.js`, `TobaRacing/TobaDrive/js/drive-metrics.js`, `TobaRacing/js/racing-drive.js`, `TobaRacing/TobaDrive/js/drive-core.js` (só comentário), `assets/toba-common.js`, `sw.js`, `CLAUDE.md`

Pedidos do Rafa: "ainda tá pequeno as linhas, eu só vejo a azul, não vejo quando tá amarelo embaixo (no auto)" + "quando eu troco de rota ele recalcula e zera a barrinha" + "fiz 2 paradas até em casa hoje, posto e mercado, tem como mesclar?".

1. **🛣️ Rota grossona no carro:** a linha azul ficou uns 2x mais grossa no zoom que o carro usa (contorno 19 px, risco 13 px; era 11/7). Os outros caminhos da prévia (cinza) engrossaram junto.
2. **🚦 Trânsito POR CIMA do azul:** o trânsito da rota agora pinta a própria rota de 🟡 amarelo / 🔴 vermelho / 🟥 vinho (estilo Waze), com o contorno escuro em volta. Antes (v2.03) era uma faixa por baixo e o azul tampava quase tudo. Continua sem verde. O trânsito das ruas em volta também engrossou.
3. **📊 Barrinha não volta pro 0:** trocou de rota no botão Y ou recalculou pro MESMO destino? A barrinha continua de onde tava (rodado na viagem ÷ rodado + o que falta na rota nova). Desligou o carro e ligou de novo = começa do zero (do jeito que o Rafa achou certo).
4. **⛽ Parada no caminho = mesma viagem (automático):** a regra da v2.03 era "caiu e voltou pro mesmo destino em até 15 min sem ter chegado = mesma viagem". Agora vai até **1 hora**: parou no posto ou no mercado no meio da rota pra casa e seguiu pra casa = UMA viagem, com "⛽ 1 parada" e o tempo parado fora da média de km/h. Vale pras viagens novas; o que já tá no histórico não é mexido sozinho.
5. **🔗 Juntar viagens na mão:** no Racing › 🧭 Na estrada › Viagens, toca numa viagem: aparece **🔗 Juntar com a anterior (nome)** quando tem uma viagem que terminou até 4 h antes. Junta numa só (km somados, destino e 🏁 da última, a primeira vira "parada no caminho"). Errou? **✂️ Separar de novo** devolve as viagens do jeitinho que eram. Serve pro caso de botar o posto/mercado como destino (aí a 1ª viagem "chegou" e não junta sozinha).
6. **📸 Radar curtinho no ⚠️ Só alertas:** no áudio "Só alertas" o carro fala só **"Radar em trezentos metros."**, sem o limite. No 🔊 Tudo continua igual ("Radar a trezentos metros. Limite 60."). Precisa do **APK 3.0**.
7. **🌅 Amanhecer saiu da luz do mapa** (Rafa: "ninguém usa, é feioso"): no 🎨 do carro e no 🌗 do Toba Drive do celular sobram Auto, Dia, Entardecer/Pôr do sol e Noite. O Auto do carro agora é 6h–17h dia, 17h–19h30 entardecer, 19h30–6h noite; o Auto do celular (pelo sol) vira noite antes do sol nascer e dia depois. Quem tava no Amanhecer cai no Dia (carro) ou no Auto (celular). No APK 2.9 o 🎨 do carro ainda passa pelo "Amanhecer", mas mostra o Dia; no 3.0 ele pula.
8. **🤡 Mais piadas do Cloba no carro** (Rafa: "tô rachando o bico"): +27 falas novas na partida, metade, 10 min, 5 min, último km, trânsito, excesso de velocidade e viagem longa (Diablo, V60, respawn, baliza...). E as piadas agora seguem a VIAGEM: trocou de rota ou recalculou, o "Partiu!" não repete e a "metade" é da viagem inteira. Só site, vale com o push.

**Dados:** nada apagado. Campos novos opcionais em `TOBA_DRIVE_DB.trips[]`: `stops`, `stopMs`, `stopNames`, `parts` (pedaços originais de um 🔗 Juntar). Viagem juntada guarda todos os `autoAt`/`autoAts`, então o import do carro não traz os pedaços de volta. Backup antigo continua funcionando.

**APK novo (3.0 / versionCode 21), só por causa do item 6:** Android Studio › **Sync Gradle** › Build › **Generate Signed APK** (release, chave de sempre) › conferir `TobaAndroid/app/release/output-metadata.json` com `"versionCode": 21` e `"versionName": "3.0"` › instalar **pelo KingInstaller** (nunca desinstalar) › testar no DHU. Os itens 1 a 5 são do site e já valem com o push, mesmo no APK 2.9 (com o 2.9 o radar segue falando o limite em qualquer modo). No carro, se ainda vier a linha fininha, desliga e liga o Auto pra página recarregar.

**Como testar:** DHU › rota com trânsito (ou Simular) › a rota tem que estar grossa e os trechos lentos amarelos/vermelhos POR CIMA do azul. Botão Y › Trocar: a barrinha da chegada não volta pro 0. Racing › 🧭 Na estrada › Viagens › toca na viagem de casa de hoje › 🔗 Juntar com a anterior (2x pra posto + mercado) › ✂️ Separar de novo volta as 3. Áudio ⚠️ Só alertas + Simular perto de um radar: fala "Radar em ... metros" sem limite; 🔊 Tudo fala com limite. Na ⚙️: "APK 3.0 · Patch v2.05".

**Commit sugerido:** `v2.05 - Toba Auto com rota grossa e transito por cima do azul, barrinha da chegada nao zera ao trocar de rota, parada no caminho vira a mesma viagem e Juntar/Separar viagens no historico do Racing, radar curto no modo so alertas sem amanhecer na luz do mapa e mais piadas do Cloba (APK 3.0)`

---

## v2.06 — Commit com vários patches (cada um na sua seção abaixo)

### 💳 Toba Bank: compra parcelada direto na aprovação + respiro no card

**Arquivos alterados:** `TobaBank/js/gastos.js`, `TobaBank/css/gastos.css`, `assets/toba-common.js` (Patch v2.06 na ⚙️), `sw.js` (toba-v61), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **💳 Compra parcelada?:** cada compra pra aprovar ganhou um botão "💳 À vista · Compra parcelada?". Tocou, aparecem chips À vista, 2x … 12x. Escolheu 3x, o botão fica dourado com "💳 3x de R$ 91,45" e o ✅ Lançar já manda pra aba de parcelas (a 1ª parcela no mês da compra). O valor da notificação conta como o total da compra.
2. **Palpite sozinho:** se a notificação do banco fala "em 10x" ou "10 parcelas", a compra já chega marcada como 10x (dá pra voltar pra À vista).
3. **Lançar todas** respeita o parcelado de cada uma e avisa quantas são parceladas.
4. **Respiro embaixo:** o card da última compra não fica mais colado na borda da folha (os botões Descartar/Lançar ganharam espaço).

**Dados:** compra parcelada lançada daqui ganha `notifId` (opcional) no item de `installments`, igual o gasto à vista, pra nunca entrar duas vezes. Bancos e backups antigos continuam funcionando.

**Como testar:** no APK com uma compra pendente: Gastos › card 🤖 › "Compra parcelada?" › 3x › ✅ Lançar: aparece "✅ R$ ... em 3x" e a compra está na aba Parcelas (Parcela 1 de 3). Com uma só compra, embaixo do card tem espaço antes da borda. ⚙️ mostra "Patch v2.06".

**Commit sugerido:** `v2.06 - Compras pra aprovar com Compra parcelada (2x a 12x, palpite pelo texto do banco) e respiro embaixo do card + Toba Auto com a propria linha da rota amarela, vermelha ou vinho no transito + Treinos com elastico (Corpo todo, Um elastico so, Costas e Biceps, dos videos do Rafa) com cor por exercicio, kg levantado e trofeus + ...`

### 🚦 Toba Auto: a própria rota muda de cor no trânsito

**Arquivos alterados:** `TobaRacing/TobaDrive/js/auto-map.js`, `CLAUDE.md`

Ideia do Rafa: "e se ao invés de colocar a faixa de trânsito embaixo, a faixa do trajeto azul VIRA AMARELO E VERMELHO quando tiver trânsito? CAPISCE??"

1. **Uma linha só:** a linha azul da rota no carro muda de cor sozinha nos trechos com trânsito: 🟡 amarelo (lento), 🔴 vermelho (pesado), 🟥 vinho (parado/fechado). Livre = azul, com o contorno escuro em volta. Estilo Google Maps.
2. **Saiu a faixa separada de trânsito** (a de baixo da v2.03 e a de cima da v2.05). Era uma camada a mais, e o Rafa seguia vendo só azul.
3. Vale navegando e na prévia de caminhos. O que já passou some junto (trim), igual antes. O trânsito das ruas em volta (Mapbox) continua por baixo, igual.

**De onde vem o trânsito:** dos trechos TRAFFIC que a TomTom manda junto com a rota (o mesmo dado de sempre). Rua sem atraso pra TomTom fica azul. Recalculou ou trocou de rota = cores novas.

**Dados:** nada muda no banco. **APK:** não precisa, é só site (continua o APK 3.0). Depois do push, desliga e liga o Auto pra página do carro recarregar.

**Como testar:** DHU › rota em horário de trânsito › os trechos lentos aparecem pintados NA PRÓPRIA linha, sem faixa extra.

### 🟣 Toba Health: treinos com elástico (o dia do puxa)

**Arquivos alterados:** `TobaHealth/js/health-metrics.js`, `TobaHealth/js/sessao-casa.js`, `TobaHealth/css/casa.css`, `assets/toba-player.js`, `CLAUDE.md`

Pedido do Rafa: comprou o kit Super Band Odin Fit (verde, preto, roxo, azul) porque o Saitama só empurra e as costas e o bíceps ficam de fora. Os exercícios vêm dos vídeos que ele mandou.

1. **4 treinos novos na seção 💪 Força e abdômen** (▶ Iniciar treino › 🏠), em cima do Saitama, com a mesma tela de abertura, ❔ Papo do Cloba, voz, timer, ⌚ mesclar com o relógio, XP e sequência dos outros:
   - 🧍 **Corpo todo com elástico 22 min** (o vídeo do Roman, na ordem): supino deitado, remada sentada, desenvolvimento, rosca direta, tríceps, agachamento e abdominal sentado. O tríceps do vídeo é preso na porta: virou **tríceps acima da cabeça** (pisa numa ponta, sem porta).
   - 🎯 **Um elástico só 16 min** (o vídeo "What can you do with just one band?", 2 voltas): remada curvada, supino deitado, rosca martelo, tríceps acima da cabeça, encolhimento (trapézio), agachamento com desenvolvimento, abdominal com elástico e coice de glúteo (troca de perna na metade).
   - 🦍 **Costas com elástico 17 min** (o vídeo de costas): remada sentada, face pull sentado, remada curvada, crucifixo invertido e terra.
   - 🥬 **Bíceps com elástico 13 min**: rosca direta, remada com um braço (a voz avisa "troca de lado" na metade), rosca martelo e rosca inversa.
   - O "Força em casa 20 min" continua lá (desceu na lista).
2. **Cor de cada exercício:** cada exercício com elástico tem um chip "🟣 Roxo · 18 kg". Tocou, vai pra próxima cor (do leve pro forte, e dá a volta). Vale na abertura e no meio do treino (no vídeo ele sobe o peso a cada série: é só tocar no chip na volta 2 e 3). O Toba lembra a última cor de cada exercício. O bonequinho desenha o elástico na cor escolhida, e a voz fala a cor ("Próximo: remada sentada, elástico roxo") no descanso pra dar tempo de trocar.
3. **🎨 Meus elásticos** (botão ✏️ Ajustar na abertura): já vem com o kit Odin Fit do Rafa pelo anúncio do Mercado Livre, do mais leve pro mais forte: 🔵 azul 4,5–16 kg (conta 10), 🟣 roxo 14–27 (20,5), ⚫ preto 18–36 (27) e 🟢 verde 23–57 (40). Dá pra mudar a ordem (toca nos 4 do leve pro forte) e o kg de cada um.
4. **💪 Kg levantado:** repetições (pelo tempo: uns 10 a 12 por tiro) × kg do elástico. Nos que também levantam o corpo soma a fatia do peso do corpo, igual o Saitama: agachamento e agachamento com desenvolvimento 70%, terra 50%, abdominais 30%, coice 15% (puxada, remada e rosca não levantam o corpo). Entra no card "Peso levantado" do treino e soma nos troféus do Kg levantado (gato, Fusca, baleia... partiu Lua 🌕).
5. **Como tava o peso?** No fim: 😴 Leve demais / 👌 No ponto / 💀 Pesadão. Leve demais = no próximo treino cada exercício já começa uma cor acima; pesadão = uma abaixo. A abertura avisa.
6. **📅 Dia de quê?** Embaixo do título 💪 aparece a dica: "Último foi 👊 Saitama: hoje é dia de 🟣 elástico" (e vice-versa). É só dica: não mexe em sequência, Hall dos Heróis nem nas conquistas do Saitama.
7. **Conquistas novas:** 🪢 Estilingue humano (1º treino com elástico), 🏹 Arqueiro de apê (10), 🦍 Costas de gorila (30, título), 🌈 Arco-íris de borracha (usou as 4 cores), 🎒 Kit completo (os 4 treinos) e ☯️ Empurra e puxa (Saitama num dia e elástico no dia seguinte, 10 vezes). O "Cardápio completo" continua contando só os 5 sem equipamento.

**Dados:** o treino continua `type: "home"` (planos novos `el-corpo`, `el-um`, `el-costas`, `el-biceps`). Campos novos opcionais em `home`: `bands` (cor de cada exercício), `levels` (1 = mais leve), `kg` (kg de cada um na hora) e `feel` ("leve"/"certo"/"pesado"). Prefs novas no `toba_health_live_prefs`: `elasticOrder`, `elasticKg`, `elasticPick`. Treino antigo e backup antigo continuam iguais. Mudar o kg depois não mexe nos treinos já salvos.

**Como testar:** ▶ Iniciar treino › 🏠 › 💪 Força e abdômen › 🧍 Corpo todo com elástico › ✏️ Ajustar (toca as 4 cores na ordem, muda um kg) › toca num chip de cor › ▶ Iniciar › no meio troca a cor no chip › 🏁 Terminar agora › "Leve demais" › Salvar. A página do treino mostra a cor e o kg de cada exercício e o 💪 Peso levantado. Abre de novo o Corpo todo: as cores subiram uma. Testado no Playwright em 360 px (sem voz real e sem celular).

## v2.07 — Commit com vários patches (cada um na sua seção abaixo)

### 🚦 Toba Auto: trânsito AO VIVO pintando a rota

**Arquivos alterados:** `TobaRacing/TobaDrive/js/auto-map.js`, `assets/toba-common.js` (Patch v2.07), `sw.js` (toba-v62), `CLAUDE.md`

Rafa testou a v2.06 no carro: "funcionou pintar o risco azul de amarelo, mas só em uma parte; chegando em casa não funcionou. Não sei se é porque tava amarelo na pista do lado ou se é um trânsito que apareceu depois que a rota startou".

**Por quê:** era o trânsito que apareceu depois. A TomTom só manda os trechos lentos na hora de traçar (ou recalcular) a rota; depois disso o risco não sabia de mais nada. O amarelo da pista do lado são as listrinhas de trânsito das ruas em volta (Mapbox), que atualizam sozinhas e às vezes são o sentido contrário.

1. **Rota repinta sozinha:** a cada 20 s o risco olha as listrinhas de trânsito do Mapbox que passam EM CIMA da tua rota, até 6 km pra frente, e pinta de 🟡/🔴/🟥 o que tiver lento. O Mapbox atualiza o trânsito a cada 2 min, então trânsito novo aparece no risco sem recalcular.
2. **Só o teu sentido:** a listrinha tem que estar colada na rota (até 14 m) e no mesmo sentido (até 35°). Pista contrária e rua paralela ficam de fora. Pedacinho de menos de 40 m é ignorado (ruído).
3. **TomTom + Mapbox juntos:** vale a cor mais forte entre o trânsito da TomTom (na hora da rota) e o do Mapbox (ao vivo).

**Dados:** nada muda no banco. **APK:** não precisa, é só site (continua o APK 3.0). Não gasta consulta da TomTom. Depois do push, desliga e liga o Auto pra página do carro recarregar.

**Como testar:** DHU ou carro › rota passando por avenida com listrinha amarela/vermelha no teu sentido › em até ~20 s o risco fica da cor dela; listrinha só na pista contrária não pinta o risco. Na ⚙️: "APK 3.0 · Patch v2.07".

**Commit sugerido:** `v2.07 - Toba Auto: rota repinta sozinha com o transito ao vivo do Mapbox no mesmo sentido + Gastos com risquinho do ritmo do orcamento na barra (onde devia estar hoje, excesso listrado de vermelho, acima/abaixo em R$) e explicacao no ? do card`

### 📍 Gastos: risquinho do ritmo do orçamento na barra

**Arquivos alterados:** `TobaBank/TobaBank-Gastos.html`, `TobaBank/js/gastos.js`, `TobaBank/js/bank-metrics.js`, `TobaBank/css/gastos.css`, ``CLAUDE.md`, `PATCH-NOTES.md`.

Ideia do Rafa: "se na barrinha dos gastos tivesse um risquinho mostrando onde eu deveria estar se fosse cumprir o orçamento... tipo fudeu tenho que economizar".

1. **📍 Risquinho branco** na barra "R$ X gastos de R$ orçamento" do card Sobra prevista: marca onde o gasto total **devia estar hoje** pra fechar o mês no orçamento.
2. **Conta (coerente com o resto do card):** fixos e parcelas do mês já entram inteiros na barra desde o dia 1, então entram inteiros no risco também; o resto anda o orçamento livre do dia (orçamento diário − fixos/dia − parcelas/dia, o mesmo que enche o 🐖 Cofre) × dias passados. Por isso o risco não começa no 0%: com fixos e parcelas pesados ele já nasce lá na frente. A diferença (gasto − risco) é exatamente o Cofre do mês com o sinal trocado.
3. **Passou do risco:** a barra fica laranja até o risco e o pedaço além dele fica **listrado de vermelho** (o excesso). Antes do risco a barra fica verde. Passou do orçamento inteiro = vermelho, igual antes. Sem orçamento cadastrado, volta o semáforo antigo (65%/85%) e o risco some.
4. **Legenda embaixo da barra:** "📍 Devia estar em R$ X" + "🔥 R$ Y acima" (vermelho) ou "😎 R$ Y abaixo" (verde).
5. **❔ do card** ganhou o bloco "📍 O risquinho branco da barra" com a conta passo a passo (fixos + parcelas + livre/dia × dias = devia estar; gastou de verdade; acima/abaixo). **Ideia extra:** tocar na barra também abre essa explicação.

**Dados:** nada muda no banco. `calcBankMonthSummary` ganhou `ritmoHoje` e `ritmoDiff` (só cálculo; o portal não usa). **APK:** não precisa, continua o 3.0.

**Como testar:** Gastos › aba Mês: aparece o risquinho branco na barra e a legenda embaixo. Com o mês estourado (ex.: bike ergométrica 😂) o pedaço depois do risco fica listrado de vermelho e a legenda diz "🔥 R$ ... acima", o mesmo valor do Cofre do mês (negativo). Toca na barra ou no ❔: no fim da folha tem a explicação do risquinho. ⚙️ mostra "Patch v2.07". Testado no Playwright em 360 px (acima e abaixo do ritmo).

**Commit sugerido (da v2.07 inteira):** `v2.07 - Toba Auto: rota repinta sozinha com o transito ao vivo do Mapbox no mesmo sentido + Gastos com risquinho do ritmo do orcamento na barra (onde devia estar hoje, excesso listrado de vermelho, acima/abaixo em R$) e explicacao no ? do card`

---

## v2.08 — 📱 Toba Screen: o Raio-X do teu dedão (APK 3.1)

**Arquivos novos/alterados:** `TobaHealth/TobaHealth-Screen.html` (NOVO), `TobaHealth/js/screen-core.js` (NOVO), `TobaHealth/js/screen.js` (NOVO), `TobaHealth/css/screen.css` (NOVO), `TobaHealth/TobaHealth-Index.html`, `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/js/health-core.js`, `TobaHealth/js/health-metrics.js`, `assets/toba-player.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `TobaAndroid/app/auto/br/com/toba/app/ScreenReader.java` (NOVO), `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/src/main/AndroidManifest.xml`, `TobaAndroid/app/build.gradle`

1. **📱 Toba Screen no Toba Health:** card novo no hub. Lê o teu tempo de tela direto do Android (o mesmo dado do Bem-estar digital): tempo por app, desbloqueios, notificações e cada vez que a tela acendeu. Libera uma vez em **Acesso ao uso › Toba** e pronto: vem tudo sozinho, sem importar nada.
2. **Tela do dia (‹ Hoje ›):** tempo de tela com o anel da 🎯 meta, 🔮 quanto fecha no teu ritmo, ontem/7 dias "até essa hora" (comparação justa) e média de 30 dias, 🌅 1ª pegada, 🌙 última, ⏱️ maior sessão e 🔁 de quanto em quanto tempo tu pega o celular.
3. **🤡 Papo reto do Cloba:** quem comeu teu dia, se vai estourar a meta, quanto foi diversão, o maior mergulho, celular na cama e de madrugada.
4. **🏆 Ranking dos apps** com ícone, barra, % do dia e 🔔 notificações. Tocar no app abre a ficha dele: 14 dias, a hora que tu mais usa, porta de entrada, cutucadas, maior sessão, **🎯 limite por dia** (o risquinho na barra; passou, fica vermelho) e **🏷️ categoria** (se o Toba chutou errado).
5. **🧩 Pra onde foi o tempo:** categorias (vídeo, social, jogos, mapas, grana, Toba...) e 🍿 Diversão x 🛠️ Útil x 😐 Neutro, comparando com os 7 dias antes.
6. **🕐 Hora a hora** (tempo ou desbloqueios) com o teu normal tracejado e a hora fora da curva em vermelho.
7. **🗺️ Mapa de calor das horas:** dia da semana x hora, média de 8 semanas, com a 🚨 zona vermelha (as 3 horas mais pesadas), o dia mais pesado e mais leve e a missão do Cloba pra cortar.
8. **🗓️ Mapa do mês:** um quadradinho por dia (mais forte = mais tela, com as horas escritas), ✓ verde no dia dentro da meta, ‹ › pros meses, média x mês passado até o mesmo dia, dias na meta, dia mais leve e pior dia. Tocar mostra, tocar de novo abre o dia.
9. **😴 Celular x sono** (cruza com o sono do 🩻 Raio-X): quanto antes de dormir tu largou o celular, quanto depois de acordar pegou, quantas vezes acendeu a tela de madrugada, as 14 noites e quanto sono a mais tu tem nas noites com 30 min+ sem celular.
10. **🧠 Raio-X do vício:** ⚡ checadas (menos de 1 min), 🕳️ mergulhos (20 min+) e o buraco negro da semana, 🚪 porta de entrada (o app que tu abre no automático depois de desbloquear) e 🔔 quem mais te cutuca.
11. **📈 Tá melhorando?** (7 dias x 7 antes, semana x semana passada, 8 semanas e dia da semana) e **🧮 Tua vida em tela** (dias por ano no celular, em livros, filmes, km e cafés na V60, e quanto ganha cortando 30 min).
12. **⚙️:** 🎯 Meta de tela (🧠 automática = teu normal −10%, ou fixa), 🔐 Acesso ao uso e 🩺 Diagnóstico.
13. **🏆 Troféus 📱 Toba Screen** no Perfil: Raio-X do dedão, Dentro da meta, Mão leve, Semana no controle, Tocou grama, Cama é pra dormir, Café antes da tela, Monge digital, Noite analógica, Semana desintoxicada e um lendário secreto.
14. **Leitura calada:** abrir o hub do Health ou o 🩻 Raio-X também lê o tempo de tela (o Android só guarda uns 7 a 10 dias de detalhe, assim não perde dia).
15. **APK 3.1** (versionCode 22): `ScreenReader` lê o Acesso ao uso e manda pro site.

**Dados:** campo novo opcional `TOBA_HEALTH_DB.screen` (`goal`, `limits`, `apps`, `days` por dia; formato no CLAUDE.md 3.5). Vai junto no backup do Health e na ☁️. Banco/backup antigo sem ele abre normal. Dias com mais de 90 dias ficam só com o resumo (pra não pesar). Ícones dos apps ficam à parte em `toba_screen_icons` (só no aparelho). `saveHealthDb` aceita `{ silent: true }` (leitura calada sem o "Salvo ✓").

**Como testar:** gerar o APK 3.1 (Sync Gradle, Generate Signed APK) e instalar pelo KingInstaller. Health › 📱 Toba Screen › 🔓 Abrir as Configurações › Toba › Permitir › voltar: puxa sozinho os últimos dias. Conferir o ranking com o Bem-estar digital, tocar num app, trocar a categoria, pôr um limite, ver o mapa do mês e o de calor (precisa de 7 dias). No navegador aparece o que veio pela ☁️.

**Commit sugerido:** `v2.08 - Toba Screen no Toba Health: tempo de tela pelo Acesso ao uso (APK 3.1) com ranking dos apps, limite e categoria por app, hora a hora, mapa de calor das horas, mapa do mes, celular x sono, raio-x do vicio, tendencia, vida em tela e trofeus de detox`

---

## v2.09 — Commit com vários patches (cada um na sua seção abaixo) · APK 3.2

### 🚴 Toba Health: km da bike ergométrica (o relógio não mede, você digita)

**Arquivos alterados:** `TobaHealth/js/relogio.js`, `TobaHealth/js/treinos.js`, `TobaHealth/css/treinos.css`, `assets/toba-player.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`

1. **📏 "A bike marcou __ km" no ⌚ Treinos do relógio:** chegou a bike ergométrica! O Galaxy Watch grava a pedalada sem distância, mas a bike mostra. Agora o cartão do treino do relógio (aquele com 🔗 Mesclar / ➕ Virar treino / 🙈 Ignorar) ganha um campinho de km quando o relógio não mandou distância (bike, elíptico, esteira, caminhada/corrida). Digita (vírgula ou ponto, tanto faz) e toca em Mesclar ou Virar treino: o km vai junto pro treino. Pode digitar e tocar direto no botão, sem sair do campo.
2. **📏 Pôr os km depois:** treino de bike, elíptico ou caminhada que ficou sem km (já sincronizado, mesclado sozinho ou anotado à mão) mostra "🚴 Quantos km a bike marcou?" na página do treino, com ✅ Salvar. Pra trocar um km que já tá lá, ✏️ Editar como sempre.
3. **Os km da bike contam na distância:** somam no total de km, no XP de km do treino (mesma regra da caminhada, com o mesmo teto por treino), no recorde de maior distância e nos troféus de destino 🌍 (SP→Rio, Buenos Aires... até a Lua). No Hall já aparecem separados em "🚴 De bike". O treino que vira treino pelo relógio com tipo bike ergométrica agora se chama **Bike ergométrica**.
4. **4 troféus novos 🚴 (Distância):** Saiu do cabide (1º pedal com km), Ciclovia da Paulista (100 km), Serra do Rio do Rastro (500 km) e Tour de France de pijama (3.500 km, título "🚴 Pogačar da Sala").

**Dados:** campo novo opcional `TOBA_HEALTH_DB.watch.manualKm = { "início-fim-tipo": km }` (o km digitado na caixinha, fica fora do `ex` do dia porque o Health Connect reescreve o dia a cada 🔄). `workout.watch.manualKm` = km que a pessoa anotou no exercício do relógio (só mostra "📏 Você anotou" nos ⌚ Dados do relógio). O km em si vai no `distanceKm` de sempre. Bancos e backups antigos continuam iguais.

**Como testar:** pedalar com o relógio (ou ter um treino de bike na caixinha ⌚ Treinos do relógio) › digitar os km no campinho › ➕ Virar treino (ou 🔗 Mesclar) › abrir o treino: 📍 Distância com o km. Abrir um treino de bike sem km › "Quantos km a bike marcou?" › ✅ Salvar. Conferir na ⚙️ "Patch v2.09" e os troféus 🚴 na aba de conquistas.

### 🤡 Toba Drive / Auto: avisos de tempo sem repeteco + piadas novas do Cloba (APK 3.2)

**Arquivos alterados:** `TobaRacing/TobaDrive/js/auto-map.js`, `TobaRacing/TobaDrive/js/drive.js`, `TobaAndroid/app/auto/br/com/toba/auto/NavEngine.java`, `TobaAndroid/app/build.gradle` (versionCode 23 / versionName 3.2), `CLAUDE.md`

1. **⏱️ Avisos de tempo escalonados (ideia da Milena):** numa viagem de 22 min o Cloba falava a metade (11 min) e logo em seguida "faltam 10". Agora o carro monta o plano de avisos pela duração da viagem, no começo dela, e nunca fala dois colados:
   - até ~17 min: só a metade (de 12 min pra cima);
   - 18 a 34 min: **metade + faltando 5**;
   - 35 min a 1h15: **metade + 10 + 5**;
   - 1h40 a 2h30: **metade + 30 + 10 + 5**;
   - 3 h: **faltam 2 h + metade + 1 h + 30 + 10 + 5** (viagem grande ganha mais marcos).
   O marco fixo que cai perto da metade sai (folga de 1/5 da viagem, entre 4 e 20 min). Se o trânsito fizer os minutos pularem, falou um aviso = os outros a menos de 4 min dele são pulados, e o "Último quilômetro" espera 2 min depois do "faltam 5". Continua uma fala por marco, nunca em cima de manobra, então a música é interrompida menos ainda.
2. **🤡 Piadas novas nos marcos:** marcos novos "faltam 2 horas", "falta 1 hora" e "meia hora", e mais piadas na partida, metade, 10, 5, último quilômetro e trânsito.
3. **🏁 Chegada com piada (pedido do Rafa):** em vez de sempre "Nunca foi sorte", a chegada sorteia uma de 20 piadas ("Tô aqui chocado com a habilidade do motora.", "Voou na rota, pai!", "Missão cumprida. Pode pegar o loot..."), sem repetir a última. O lema continua no sorteio. Vale no **Android Auto** (precisa do APK 3.2) e no **Toba Drive do celular** (só site; com o 🤡 Cloba copiloto desligado o celular fala só "Nunca foi sorte!").

**Dados:** nada muda no banco.

**APK 3.2 (versionCode 23):** só a piada da chegada do Auto mora no Java. Sync Gradle › Generate Signed APK (chave de sempre) › conferir `output-metadata.json` (versionCode 23) › instalar **pelo KingInstaller** (adb push + KingInstaller, nunca desinstalar). Sem o APK novo, os avisos de tempo e as piadas dos marcos já valem no carro (são do site); só a chegada segue falando o lema.

**Como testar:** DHU + Simular uma rota de uns 20 min: fala a metade e depois só o "faltam 5" (sem "faltam 10"). Rota de 40 min: metade, 10 e 5. Chegar no destino: piada nova no lugar do "Nunca foi sorte". No celular, Toba Drive até o destino: "Você chegou em ... " + piada.

**Commit sugerido:** `v2.09 - Km da bike ergometrica (campo de km no treino do relogio e na pagina do treino, km contam na distancia e trofeus, 4 trofeus de bike) + Toba Drive/Auto com avisos de tempo escalonados sem repeticao (metade + 10 + 5 pela duracao), piadas novas e chegada com piada variada (APK 3.2)`

## v2.10 — 🔬 Raio-X do treino + filtro 🤖 automáticos · APK 3.3

### 🔬 Toba Health: Raio-X do treino ("se eu fosse humano, o que eu queria saber depois da malhação?")

**Arquivos novos:** `TobaHealth/js/treino-raiox.js`, `TobaHealth/css/treino-raiox.css`, `TobaAndroid/app/auto/br/com/toba/app/WorkoutReader.java`
**Arquivos alterados:** `TobaHealth/TobaHealth-Treinos.html`, `TobaHealth/js/treinos.js`, `TobaHealth/js/relogio.js`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/auto/br/com/toba/app/MainActivity.java`, `TobaAndroid/app/src/main/AndroidManifest.xml`, `TobaAndroid/app/build.gradle` (versionCode 24 / versionName 3.3), `assets/toba-common.js`, `sw.js`, `CLAUDE.md`

A página "Como foi o treino" virou análise completa, no estilo do Raio-X e do Toba Screen:

1. **⚡ Carga do treino:** quanto o treino pesou pro corpo (minutos em cada zona do coração × número da zona), de 🍃 Leve a 👹 MONSTRO, comparada com o teu normal daquele tipo. Treino sem relógio ganha carga estimada pelo tempo e o tipo. **🏅 Recordes** do treino (maior distância, ritmo mais rápido, km mais rápido, mais subida, coração mais eficiente...).
2. **🤡 Papo reto do Cloba:** resumo do treino, zonas, recuperação, deriva, recorde, eficiência, carga da semana e água.
3. **Números novos:** velocidade média e máxima, ritmo máximo, passos por minuto, cadência média e máxima, subida e altitude mínima/máxima, kcal por minuto e "queimou tipo 🍲 1 prato de feijoada".
4. **❤️ Coração no treino:** gráfico do batimento pintado pela cor da zona (igual ao do Samsung), com abas Velocidade, Cadência e Altitude; arrastar o dedo mostra tempo, batimento, velocidade, cadência e altitude daquele minuto. **5 zonas** com tempo e % (FC máx. = 220 − idade, usa a idade da ⚙️ da Pesagem; sem idade, botão 🎂). **🫀 Recuperação** (quanto o batimento caiu 1 e 2 min depois do fim), **📈 Deriva cardíaca** e FC mínima.
5. **🗺️ Por onde andou:** mapa do relógio (Leaflet, o mesmo do Places, sem gastar o Mapbox) pintado pela velocidade, com plaquinha de cada km. No Android 14 o Android pede um "sim" por treino: botão 🗺️ Mostrar o mapa. Sem internet vira um desenho do trajeto.
6. **⏱️ Km a km:** tempo e batimento de cada km, melhor km 🏁, o pedaço final, e se terminou mais rápido que começou (negative split).
7. **🫁 VO₂ máx.:** número, faixa da idade/sexo (Muito ruim → Superior, a de homens 30-39 é a mesma do Samsung), "🎂 teu fôlego tem cara de X anos" e a evolução.
8. **💧 Suor estimado** (chute do Cloba pelas kcal, o relógio não manda o suor) e quanto beber (150%).
9. **📊 Tu x tuas caminhadas** (ou pedaladas, treinos do Saitama...): cada número contra a média das últimas 10, posição ("1º de 13") e gráfico de barras dos últimos 10 com o teu normal tracejado. Automático só se compara com automático.
10. **🗓️ Carga da semana:** 7 dias contra a média das 4 semanas antes (✅ no ponto / 🔥 puxada / 🚨 subiu rápido demais, risco de lesão / 🛋️ leve).
11. ❔ em cada parte explica o número, no jeito do Cloba.
12. **Treinos antigos:** ao abrir o 🏋️ Treinos (e ao voltar pro app), o Toba completa calado até 12 treinos com relógio por vez, do mais novo pro mais velho, até onde o Health Connect guardou. Caminhada importada só do 📥 Samsung antes de existir no Health Connect fica só com o que já tinha.

### 🤖 Treinos automáticos (o relógio gravou sozinho)

1. A caminhada que o Samsung Health grava sozinho ("Caminhada (autom.)") vira **🤖 automático**: pelo jeito que foi gravada no Health Connect (APK 3.3) ou pelo nome. Os que já viraram treino são marcados ao abrir o Treinos.
2. Na lista **Treinos do mês** eles ficam **escondidos por padrão** com o botão "🤖 N automáticos escondidos · Mostrar" (toca de novo pra esconder; lembra a escolha neste aparelho). Continuam contando nos totais do mês, no Hall e nos troféus.
3. Chip 🤖 automático no card do treino e na caixinha ⌚ Treinos do relógio. Na página do treino: "🤖 Foi automático?" / "Não é" pra marcar ou desmarcar na mão.

**Dados:** campos novos opcionais em `TOBA_HEALTH_DB.workouts[]`: `auto`, `autoSet`, `watch.rec`, `watch.det` (resumo pequeno da análise, ver CLAUDE.md 3.5); `watch.days[].ex[]` ganha `rec` e `hcId`. As séries (batimento, velocidade, mapa) ficam fora do banco, em `localStorage.toba_health_ex_detail` (só deste aparelho, até 15 treinos; apagou = relê do Health Connect). Bancos e backups antigos continuam iguais.

**APK 3.3 (versionCode 24, ponte 18):** leitor novo do treino (`WorkoutReader.java`), permissões novas de velocidade, subida, VO₂ e mapa. Sync Gradle › Generate Signed APK (chave de sempre) › conferir `output-metadata.json` (versionCode 24) › instalar **pelo KingInstaller** (adb push + KingInstaller, nunca desinstalar) › abrir o 🩻 Raio-X ou o ⌚ do Treinos e liberar as permissões novas do Health Connect (velocidade, ganho de elevação, VO₂ máx.). Sem o APK novo, o Raio-X mostra carga estimada, comparativo, recordes, semana e papo; o "por dentro" (batimento minuto a minuto, zonas, mapa, km a km, VO₂) só com o 3.3.

**Como testar:** abrir um treino que veio do relógio › 🔬 Raio-X: carga, papo, gráfico (arrastar o dedo), zonas, recuperação, km a km, VO₂, comparativo (trocar as abas Km/Ritmo/Tempo...). Caminhada com mapa no Android 14: 🗺️ Mostrar o mapa › Permitir. Abrir um treino do Saitama: carga estimada + comparativo. Treinos do mês: "🤖 N automáticos escondidos · Mostrar". Conferir na ⚙️ "APK 3.3 · Patch v2.10".

**Commit sugerido:** `v2.10 - Raio-X do treino (carga, zonas, grafico do batimento, recuperacao, deriva, mapa, km a km, VO2, suor, comparativo, carga da semana, papo do Cloba) + filtro de treinos automaticos do relogio (APK 3.3)`

## v2.11 — ❔ com as faixas uma por linha + aviso do mapa que não sumia + 🩻 buracos do relógio explicados e 😤 Tensão sem inflar

**Arquivos alterados:** `TobaHealth/js/treino-raiox.js`, `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-sono.js`, `TobaHealth/js/relogio-horas.js`, `TobaHealth/js/relogio-stress.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/js/relogio-recordes.js`, `TobaHealth/js/relogio-nota.js`, `TobaHealth/css/relogio.css`, `assets/toba-common.js`, `sw.js`

1. **❔ mais fácil de ler (pedido do Rafa):** as explicações com faixas ("85+ excelente · 70-84 bom...") estavam tudo numa linha só. Agora ficam uma faixa por linha, com o número em negrito, igual ao ❔ das Zonas do coração. Vale no Raio-X do treino (⚡ Carga do treino, 🗓️ Carga da semana, 🫀 Recuperação, 📈 Deriva, 🗺️ Mapa) e no 🩻 Raio-X (Stress, Energy Score, Oxigênio, Passos, 🚦 O que fazer com o dia, 🏷️ Boa / Razoável / Atenção).
2. **🔓 "Falta liberar mapa" que não sumia:** no Android 15 o mapa dos treinos fica escondido em Health Connect › Toba › **Acesso adicional**, e o aviso aparecia até em treino sem GPS (bike, esteira). O mapa saiu desse aviso: ele só aparece como 🗺️ Mostrar o mapa nos treinos que têm mapa, com a dica de como liberar de vez.

**Dados:** nada muda no banco. Sem APK novo (segue 3.3).

**Como testar:** abrir um treino de bike: sem o card "Falta liberar mapa". Tocar no ❔ da ⚡ Carga do treino e da 🗓️ Carga da semana: uma faixa por linha. No 🩻 Raio-X, ❔ do Stress e do Energy Score idem. ⚙️ mostra "Patch v2.11".

### 🩻 Buracos do relógio (outra thread, mesmo commit)

O Rafa viu HRV e respiração parados em 08/11, "nada no Health Connect" no 🩺 Diagnóstico pra FC em repouso/HRV/respiração/andares, e o stress pulando o fim de semana (14 e 15/11).

**O que é do Samsung (não tem conserto do nosso lado):** o Samsung Health não grava FC em repouso, HRV, respiração nem andares no Health Connect, e o SDK do Samsung (1.1.0) não tem HRV, respiração nem stress. O que aparecia até 08/11 veio do 📥 import do Samsung (tabela do Energy Score: `shrv_value`/`shr_value`). Passos, sono, batimento, oxigênio e treino continuam chegando sozinhos.

**O que era nosso (consertado):**
1. **😤 Tensão do Cloba inflada:** a base da tensão era o "repouso" do import do Samsung quando tinha, e a menor FC do dia + 6 quando não tinha. Depois do último import a régua mudava (base uns 6-10 bpm mais baixa) e o stress pulava de ~40 pra ~75-80 ("12 h no 70+"). Agora a base é sempre a do relógio: a hora mais calma da madrugada (0h-9h), sem madrugada a menor do dia + 6. O ajuste com o stress do Samsung usa a mesma régua. Os dias de Tensão são recalculados no próximo 🔄.
2. **Dia sem stress diz o porquê:** "🕵️ Por quê: só 3 h deu pra medir (parado, acordado e longe de treino)...", relógio fora do pulso, ou sem o batimento hora a hora.
3. **🩺 Diagnóstico:** FC em repouso/HRV/respiração/andares sem nada agora dizem "🚫 o Samsung não manda" + explicação (não é bug nem permissão).
4. **💓 HRV e 😮‍💨 Respiração:** sem medida nos últimos 3 dias, aviso de que o Samsung não manda e de onde veio o último número.
5. **❤️ Batimento:** "💤 Repouso" sem o do Samsung mostra "≈ X bpm (madrugada)".
6. **💓 HRV e 🪜 Andares fora das análises (pedido do Rafa: "fica importando é mt chato"):** saíram do 🧬 Corpo por dentro (ficam 6 quadrados: Stress, Energy, Oxigênio, Respiração, Temp. pele, Ronco), da comparação 📊 hoje x ontem (andares), do 📈 Tá melhorando?, do 🏆 Hall dos Recordes, da 🔋 Prontidão do Cloba (a conta se ajusta sozinha sem o HRV), das falas do 🤡 Papo reto, do sono e do 📋 Tudo desse dia. Os números antigos continuam guardados no banco, só não aparecem.

7. **🏅 Nota do Dia virou análise de verdade (pedido do Rafa: "TEM COMO FAZER DETALHADINHO PAI? ANÁLISE CLOBÍSTICA"):** tocar na faixa da 🏅 no 🤡 Papo reto abre a tela de análise igual aos outros quadrados (Dia / Semana / Mês / Semestre / Ano), no lugar do popup.
   - **Dia:** o detalhe de QUALQUER dia (antes só o dia escolhido): nota, as 5 partes com pontos e "+X / −X vs teu normal" (30 dias antes), 🤡 ponto mais fácil, vs ontem / 7 / 30 dias, 🔥 em fila e recorde, 14 dias (tocar na barra › Ver esse dia).
   - **🗓️ Mapa do mês:** um quadradinho por dia (seg a dom), cor pela faixa (🌟 85+ dourado, 💪 70-84 verde, 🙂 50-69 azul, 🛋️ < 50 coral) com a nota dentro, média e dias 70+ do mês; tocar abre o dia. Semestre/Ano mostram um mapinha por mês.
   - **🔍 Por que a nota sobe ou desce (90 dias):** 🎉 Fim de semana x dia útil (quanto cada parte puxa em pontos, com os números de verdade: "8h13 no sáb/dom x 6h11 na semana", "treinou 100% dos dias x 17%") e a fala do Cloba; ⚖️ Dia redondo (70+) x dia fraco (< 55): o que separa um do outro; 🕳️ Onde a nota vaza: pontos perdidos por dia em média, parte por parte, com a dica da pior.
   - Mais o de sempre da análise: faixas, 📅 dia da semana, recordes e a lista de dias.

**Dados:** nada novo no banco. Só os `stress*` com `stressSrc: "hr"` (Tensão) são recalculados; stress do Samsung (import) fica igual.

**Como testar:** 🩻 Raio-X › 🔄 › 😰 Stress: os dias depois de 08/11 voltam pra perto do teu normal; abrir 14 ou 15/11 e ver o "🕵️ Por quê". ⚙️ › 🩺 Diagnóstico: "🚫 o Samsung não manda" nas 4 linhas. 😮‍💨 Respiração: aviso do Samsung. 🧬 Corpo por dentro com 6 quadrados, sem HRV e andares. Tocar na 🏅 Nota do Dia: abre a análise; tocar num quadradinho do 🗓️ Mapa do mês abre o dia; aba Mês/Semestre e o 🔍 Por que a nota sobe ou desce.

**Commit sugerido:** `v2.11 - Explicacoes (?) com as faixas uma por linha + aviso de liberar mapa so nos treinos com mapa + Raio-X: Tensao do Cloba sem inflar (base pela madrugada), dia sem stress explica o motivo, diagnostico avisa o que o Samsung nao manda, HRV e andares fora do Raio-X + Nota do Dia com analise completa (mapa do mes, por que sobe ou desce)`

---

## v2.12 — ⚡ Carga do mês semana a semana + 🔁 Repetições no lugar do Saitama + 📊 comparativo do treino repaginado + 🗺️ cadê o mapa

**Arquivos novos/alterados:** `TobaHealth/js/treino-mes.js` (NOVO), `TobaHealth/css/treino-mes.css` (NOVO), `TobaHealth/js/treino-raiox.js`, `TobaHealth/css/treino-raiox.css`, `TobaHealth/js/treinos.js`, `TobaHealth/js/hall.js`, `TobaHealth/css/treinos.css`, `TobaHealth/TobaHealth-Treinos.html`, `assets/perfil-hall.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`

1. **⚡ Carga no resumo do mês e no Hall do mês (pedido do Rafa: "gostei da carga da semana, mas ela muda toda hora que muda o treino"):** quadradinho novo **⚡ Carga da semana** no resumo do mês (pontos da semana de segunda a domingo, ✅/🔥/🚨 e "teu ponto" em pontos, com as barrinhas das semanas do mês) e **⚡ Carga** no Hall de cada mês. Tocar abre a página **⚡ Carga do mês**:
   - número do mês x mês passado (e x o mesmo dia do mês passado);
   - 🤡 **Papo reto**: quanto falta pra semana entrar no ponto, traduzido em minutos de caminhada ou treinos de elástico/Saitama do teu próprio ritmo, e o que fazer na **semana que vem** (pega leve / aperta 10% / mira X–Y pts);
   - 📊 **gráfico semana a semana** com a **faixa verde = teu ponto** (0,8 a 1,25x a média das 4 semanas antes) e as 4 semanas antes do mês apagadinhas pra contexto;
   - lista das semanas (toca e vê os treinos de cada uma, com a carga de cada treino);
   - 🔥 semanas seguidas no ponto, semanas sem zerar e 🏆 semana recorde;
   - 📅 **melhor dia da semana** (média das últimas 8 semanas) e dia do sofá;
   - 🧩 de onde vem a carga (caminhada, Saitama, elástico, bike...) com dica;
   - 🫀 **leve x forte (80/20)** pelo tempo nas zonas do coração;
   - 🛌 treino x folga (dias treinando, maior sequência sem folga) e 🏋️ os 3 treinos mais pesados do mês.
2. **🔁 Repetições no lugar do card do Saitama (pedido do Rafa):** no resumo do mês e no Hall do mês, o 👊 Saitama virou **🔁 Repetições** (Saitama + elástico + força). Tocar mostra quanto foi de cada (barra colorida), contra o mês passado, Saitama por exercício e elástico por exercício, e se tá alternando dia Saitama / dia elástico. O card separado do Saitama saiu do Hall do mês.
3. **Elíptico some quando é zero:** no card 🌍 Distância do Hall do mês (ficam A pé e De bike) e no Hall dos Heróis do Perfil.
4. **📊 "Tu x tuas treinos do Saitama" virou "📊 Esse treino x teu normal" (Rafa: "tô confuso, não consigo entender"):** frase do Cloba resumindo no topo ("Comparado com tuas 4 caminhadas anteriores: 26% mais longe e 76% mais pesado. Ponto fraco: 20% mais lento"), "teu normal" = média dos treinos ANTERIORES do mesmo tipo, cada linha diz em palavras e cor (verde melhor, vermelho pior, cinza igual) com 🥇🥈🥉, **tocar na linha troca o gráfico** (sem a fileira de chips), números em cima das barras e legenda do amarelo/cinza/tracejado. ❔ novo explicando tudo.
5. **🗓️ Semana desse treino:** o card do treino mudou de nome e mostra as datas ("de 10/11 a 16/11"), deixando claro que cada treino olha a semana dele. Botão **⚡ Ver a carga de cada semana do mês ›** abre a página nova (o ‹ volta pro treino).
6. **🗺️ Cadê o mapa? (Rafa: "o relógio tá sincronizado mas não puxa o mapa da caminhada por nada"):** o treino de 02/11 é de antes do Samsung começar a mandar os treinos pro Health Connect (~06/11; por isso a carga dele é "estimada": o Health Connect não tem nem o batimento minuto a minuto dele). Agora caminhada na rua sem mapa diz o porquê em vez de sumir calada: 📭 treino antigo/do import, 🛰️ chegou sem trajeto (GPS do relógio desligado, automático ou o Samsung não repassou) ou 🫙 veio vazio, com o erro do Android quando tiver. ❔ "Cadê o mapa?".

**Dados:** nada novo no banco. Só `workouts[].watch.det.rErr` (texto do erro do mapa, quando o Android manda um) nos treinos lidos de novo do relógio. A ⚡ carga é a mesma do Raio-X do treino (sem relógio continua estimada).

**Como testar:** Treinos › resumo do mês: 🔁 Repetições e ⚡ Carga da semana; tocar em cada um (o ‹ volta pro Treinos). Histórico mensal › Novembro: sem Elíptico e sem o card do Saitama, com 🔁 e ⚡ lado a lado. Abrir uma caminhada: "📊 Esse treino x teu normal", tocar nas linhas troca o gráfico; "🗓️ Semana desse treino" › ⚡ Ver a carga... e ‹ volta pro treino. Abrir a caminhada de 02/11: card 🗺️ explicando o 📭. ⚙️ mostra "Patch v2.12".

**Commit sugerido:** `v2.12 - Carga do mes semana a semana (faixa ideal, melhor dia, sequencias, 80/20, folga, papo com recomendacao) + Repeticoes (Saitama x elastico) no lugar do card do Saitama + Eliptico some quando zero + comparativo do treino repaginado + aviso de por que o mapa nao veio`

## v2.13 — ✋ Elástico com lado esquerdo e direito (tempo cheio em cada lado)

**Arquivos alterados (parte do elástico):** `TobaHealth/js/health-metrics.js`, `TobaHealth/js/sessao-casa.js`, `TobaHealth/css/casa.css`, `assets/toba-common.js` (só `TOBA_PATCH_VERSION`), `sw.js` (VERSION), `CLAUDE.md`, `PATCH-NOTES.md`.

1. **✋ Um lado de cada vez com o tempo inteiro (Rafa: "os mesmos 45 segundos que tenho pro supino tenho pros 2 braços no tríceps"):** o treino com elástico é por tempo, e o exercício de um lado só agora vira **dois blocos com o tempo cheio**: ✋ **esquerdo** (40/45 s do plano), 🔄 **Troca de lado** (6 s, com 3-2-1 falado) e ✋ **direito**. Antes era um bloco só com "troca de lado" na metade (20 s pra cada lado).
   - Sempre lado a lado: **Tríceps acima da cabeça** (virou um braço por vez, a outra mão segura o cotovelo), **Remada com um braço** e **Coice de glúteo**.
   - **Roscas (direta, martelo, inversa):** botão **👐 Dois juntos / ✋ Um braço por vez** em cada rosca na abertura do treino. O Toba lembra a escolha (pref `homeSplit`).
2. **🔊 Voz:** "Vai! Tríceps acima da cabeça, lado esquerdo", na virada "Troca de lado. Agora o direito" e "Vai! Lado direito". No descanso antes já avisa "começa pelo lado esquerdo".
3. **Tela ao vivo:** selo ✋ Lado esquerdo/direito, bonequinho espelha no lado direito, "Depois: Rosca direta · ✋ direito". Na rosca um braço por vez aparece a dica de qual mão puxa.
4. **Reps e 💪 Kg levantado por lado:** cada lado conta os segundos dele, então as reps (e o kg) somam os dois braços. Fim do treino e página do treino mostram "✋ E 2min / D 2min".
5. **Planos mais longos:** Corpo todo 22 → **24 min**, Um elástico 16 → **19 min**, Bíceps 13 → **15 min** (com as roscas juntas; com ✋ o ~min da abertura já mostra o tempo de verdade). Costas não muda.

**Dados:** treino salvo ganha `home.split` (roscas feitas um braço por vez; lista vazia = nenhuma) e `home.sides` (`{ exerciseId: { L: s, R: s } }`). `home.done` continua a soma dos dois lados. Treino **antigo** (sem `home.split`) e treino ao vivo começado antes do patch seguem a linha do tempo velha (nada muda no kg/troféu de quem já tinha). Anotado na mão com plano novo grava `split: []` (conta o tempo cheio de cada lado).

**Como testar:** ▶ Iniciar › 🏠 › Bíceps com elástico: tocar 👐 na Rosca direta (vira ✋ e o ~min sobe), ▶ Iniciar e ver o ✋ Lado esquerdo → 🔄 Troca de lado → ✋ Lado direito com voz. Terminar e conferir "E / D" e o kg levantado. Abrir um treino de elástico antigo: mesmos números de antes.

**Commit sugerido:** `v2.13 - Elastico com lado esquerdo e direito (tempo cheio em cada lado, roscas juntas ou um braco por vez, voz na troca)`

### v2.13 (mesmo commit) — 🖼️ Página inicial com visões: ▦ Quadradinho, ☰ Linha e ⭐ Meu painel

**Arquivos novos/alterados (parte da página inicial):** `assets/portal-views.js` (NOVO), `assets/portal.js`, `assets/portal.css`, `index.html`, `sw.js` (cache do arquivo novo), `CLAUDE.md`, `_molde-app/README.md`.

1. **Rafa: "com mt módulo as linhas são grandes e eu preciso ficar descendo".** A ⚙️ › 🎛️ Painel ganhou **🖼️ Visão da página inicial** com 4 botões (um toque troca e o Toba lembra):
   - **▦ Quadradinho (padrão):** 3 apps por linha, ícone grande, nome e 1 número (o primeiro do Configurador de cards). Bolinha azul = Beta, 🤖N vermelho no Bank = compras do cartão esperando aprovação. Os 7 apps cabem numa tela.
   - **☰ Linha:** uma linha enxuta por app com até 3 números em chips; a frase zoeira só aparece em app sem número.
   - **⭐ Meu painel:** quadrinhos com os números que tu escolhe de qualquer app (💵 Livre hoje, ⚖️ Peso, ✅ Tarefas hoje, 🏁 km/l...) + barrinha com os atalhos de todos os apps + ✏️ Escolher os números. Até 8, na ordem em que foram escolhidos. Tocar num quadrinho abre o app dele.
   - **🃏 Completo:** os cards de antes, com Gasto rápido, lista de tarefas e o 🙈.
2. **⭐ Números do Meu painel** (na ⚙️ e no ✏️ da página): chips por app, toca liga/desliga.
3. **Ordem dos apps / esconder** vale nas 4 visões. O **Configurador de cards** manda nos números da Linha e do Quadradinho (Simples = sem número) e o 🙈 esconder valores/peso vale também nelas.
4. **Módulo novo fica fácil:** o card no `index.html` já vira linha, quadradinho e atalho do dock sozinho; número = 1 entrada em `PORTAL_APP_STATS` (ver `_molde-app/README.md`).

**Dados:** nada muda nos bancos dos apps. Preferência nova de UI `toba_portal_view` (`{ view, pins }`), que o backup geral já pega.

**Como testar:** abrir o Toba: vem no ▦ Quadradinho. ⚙️ › Painel › tocar ☰ Linha, ⭐ Meu painel e 🃏 Completo (a página muda atrás da folha). No ⭐ Meu painel: ✏️ Escolher os números, ligar 📍 Km no mês e ver o quadrinho novo. 🔀 Ordem dos apps: esconder um app some nas 4 visões. Configurador › Bank em Simples: o Bank fica sem número no Quadradinho. ⚙️ mostra "Patch v2.13".

**Commit sugerido (junto com o resto da v2.13):** `... + pagina inicial com visoes Quadradinho, Linha, Meu painel e Completo (escolha na engrenagem)`

### v2.13 (mesmo commit) — 🧭 Toba Drive e 🚘 Auto: sem pulo no viaduto, limite de 3 fontes com ✏ correção, 😇 conquista justa e chegada mais certa (APK 3.4)

**Arquivos alterados (parte do Drive):** `TobaRacing/TobaDrive/js/drive-metrics.js`, `drive.js`, `drive-game.js`, `drive-route.js`, `drive-core.js`, `TobaRacing/TobaDrive/TobaDrive.html`, `css/drive.css`, `assets/toba-common.js`, `TobaAndroid/app/auto/br/com/toba/auto/RouteSnap.java` (NOVO), `LimitMatch.java` (NOVO), `NavEngine.java`, `Route.java`, `TobaApi.java`, `AutoStore.java`, `DriveSync.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/build.gradle` (**APK 3.4**, versionCode 25), `CLAUDE.md`. Radares: `TobaRacing/TobaDrive/js/drive-radar.js` (NOVO), `js/auto-map.js`, `TobaDrive-Auto.html`, `sw.js` (arquivo novo na lista, segue toba-v68).

1. **🌉 Viaduto (Rafa: "to na Imigrantes e vou subir pra Bandeirantes, embaixo do viaduto ele marca que to em cima").** No trevo a rota passa embaixo do viaduto, dá a volta na alça e sobe **por cima do mesmo lugar**. O Toba pegava o pedaço da rota mais perto, e embaixo do viaduto o pedaço de cima tá a 0 m: o carango pulava pra cima, voltava pra alça e subia de novo, e o **limite trocava junto**. Agora, no celular e no carro, um pedaço da rota só vale se:
   - **o rumo bate** com o do GPS (até 60°, andando a 15 km/h ou mais);
   - **fica perto de onde tu tava**: no máximo uns 40 m pra trás e, pra frente, o que dá pra andar desde a última leitura.
   Pulo de verdade (túnel, GPS que voltou longe) só vale depois de 3 leituras seguidas concordando. No teste do trevo, a conta velha errava 7 de 7 leituras perto do viaduto e a nova não errou nenhuma.
2. **🐢 Limite de 3 fontes (Rafa: "tem mt velocidade de rua errada").** Antes era só a TomTom. Agora vale, nessa ordem: **✏ tua correção**, depois a **TomTom**, e o **OpenStreetMap** (placa `maxspeed` das vias da rota, a mesma fonte grátis dos radares) só onde a TomTom não sabe (Rafa escolheu a TomTom como principal). O OSM só vale quando a via dele mais perto (até 15 m) corre no **mesmo sentido**, assim a marginal do lado não empresta o limite pra tua pista. As vias ficam guardadas no celular por 14 dias (o caminho de todo dia não pergunta de novo).
3. **✏ Corrigir o limite:** navegando **no celular**, **toca no velocímetro** (no Android Auto não tem toque no mapa; a correção feita no celular vai pro carro). Abre "✏ Limite daqui" mostrando o que a TomTom diz, o que o OpenStreetMap diz e qual tá valendo. Um toque no número certo (20 a 120, ou 🤷 sem placa) grava pra **rua inteira nesse sentido**, no celular e no **Android Auto**. Placa com borda laranja = limite da tua correção. ↩️ tira a correção.
4. **Limite firme:** o número novo só aparece depois de uns 30 m (ou 3 s) no trecho novo, pra não ficar piscando na divisa.
5. **😇 Pé de anjo / 🧘 Motorista de comercial mais justos (Rafa: "nunca vou conseguir a conquista").** Antes, 3 s acima do limite já matava a viagem, e um pulo de limite errado bastava. Agora: só conta estouro de **4 s seguidos** (igual o Cloba reclamando) e nunca nos **8 s depois do limite trocar** (tempo pra frear). E as viagens do **Android Auto passam a contar**: o carro grava o tempo dentro do limite (antes não mandava nada, então pelo carro a conquista nunca vinha).
6. **⏱️ Chegada mais certa (Rafa: "o Waze sempre mostra uns minutos depois do Toba e normalmente tá mais certo").**
   - **Tempo de cada trecho:** a TomTom manda o tempo com trânsito até cada manobra, e o Toba jogava isso fora: o "falta X min" era uma regra de três pela distância. Rodovia livre no começo deixava a parte travada do fim "rápida" demais. Agora conta trecho por trecho (exemplo do teste: 10 km com 8 km de rodovia em 5 min e 2 km travados em 15 min; no km 8 a conta velha dizia "faltam 4 min" e a nova diz 15).
   - **Trânsito a cada 5 min no carro também:** igual ao celular, pergunta de novo pra TomTom. Caminho 3 min+ mais rápido = troca e avisa; senão só acerta a chegada.
   - **🧠 Fator Rafa:** com as tuas viagens que chegaram (celular e carro), o Toba aprende quanto tu costuma levar a mais (ou a menos) que a TomTom: mediana das últimas 20 com previsão de 5 min+, sem o tempo parado. Precisa de 3 viagens e vale de -15% a +35%. Aparece na prévia ("🧠 Fator Rafa: a TomTom diz 22 min, mas tu costuma levar 12% a mais"). As conquistas de tempo (⏱️ previsão do Partiu) continuam com o número da TomTom.
7. **📸 Radares certos (Rafa: "tinha lugar que tem radar mas não tem e lugar que não tinha radar mas tem").** Antes o radar vinha só do OpenStreetMap, que é mapa colaborativo: radar tirado fica lá anos e radar novo demora pra alguém marcar.
   - **Base oficial nova:** o **Pardal** (dados abertos, ODbL) junta os radares da **CET-SP**, do **DER-SP** (rodovias, Imigrantes e Bandeirantes inclusive), do **Inmetro**, ANTT, PRF e do OSM, atualizado todo dia. São ~5.200 radares no estado de SP, com o **sentido que o radar fiscaliza** e marcado quando tá **desligado**. Radar desligado **some** (mesmo que o OSM ainda tenha) e radar oficial que o OSM não tinha **entra**. O arquivo (~230 KB) baixa a cada 3 dias e serve o celular e o carro. Fora de SP (ou sem internet e sem cópia) segue o OpenStreetMap como antes.
   - **Sentido:** radar com sentido conhecido só avisa se bate com o rumo da rota (radar da pista do outro lado fica quieto).
   - **✏ Marcar radar:** navegando no celular, **toca no velocímetro** (a mesma folha do limite, agora "✏ Limite e radar daqui"). **📸 Tem radar aqui** põe um radar onde tu tá, nesse sentido. **🚫 Esse radar não existe** tira o próximo radar avisado (até 500 m na frente ou o que acabou de passar). ↩️ tira tuas marcações dali. Vale no celular **e no 🚘 Android Auto** sem APK novo (o carro lê o mesmo banco do Toba Drive).

**Dados:** `TOBA_DRIVE_DB.radarFixes` (NOVO, opcional): `[{ id: "rf-..", kind: "add"|"del", lat, lng, head, limit?, street, at }]`, até 300; cópia do Pardal em `toba_radar_pardal_sp` (só do aparelho). `TOBA_DRIVE_DB.limitFixes` (NOVO, opcional): `[{ id: "lf-..", lat, lng, head, kmh (-1 = sem limite), way? (via do OSM), street, at }]`, até 300. Banco antigo vira `[]` no `normalizeDriveDb`. Viagens do carro (APK 3.4) trazem `limitS`/`overS`/`eta` e entram com `cleanSpeed` e `etaS`; viagens antigas não mudam. Cache novo só do aparelho: `toba_drive_osm_cache`. Ponte nova `TOBA_NATIVE.autoTuning(json)` (`version()` 19), e o site checa se existe.

**APK:** precisa do **APK 3.4** (versionCode 25) pro carro: Sync Gradle → Generate Signed APK → instalar pelo **KingInstaller** (adb push + KingInstaller, como sempre). Sem o APK novo, o celular já ganha tudo; o carro segue como antes.

**Como testar:** Toba Drive navegando: tocar no velocímetro → aparecem TomTom / OpenStreetMap / Tua correção → tocar 40 → placa vira 40 com borda laranja; ↩️ volta. Prévia de uma rota depois de 3+ viagens que chegaram: linha 🧠 Fator Rafa. No carro (DHU ou no Peugeot): passar no trevo Imigrantes → Bandeirantes e ver a seta e o limite sem pular pra pista de cima. Radar: na folha do velocímetro, 🚫 no próximo radar → some do mapa no celular e, na próxima vez que o carro carregar aquela região, no Auto também; 📸 põe um radar com a plaquinha. ⚙️ mostra "APK 3.4 · Patch v2.13".

**✅ Commit sugerido da v2.13 INTEIRA (enxuto, use este no lugar dos de cima):** `v2.13 - Elastico com lado E/D, pagina inicial com visoes, Toba Drive/Auto sem pulo no viaduto, limite e radar certos com correcao, chegada mais precisa (APK 3.4)`

## v2.14 — Commit com vários patches (cada um na sua seção abaixo) · APK 3.5

### v2.14 (mesmo commit) — 🗺️ Mapa da caminhada do relógio direto do Samsung Health (APK 3.5)

**Arquivos alterados (parte do mapa):** `TobaAndroid/app/auto/br/com/toba/app/SamsungReader.java`, `TobaAndroid/app/auto/br/com/toba/app/WorkoutReader.java`, `TobaHealth/js/treino-raiox.js`, `TobaHealth/js/relogio.js`, `PATCH-NOTES.md`. (versionCode/versionName/`version()` 20 e sw/`TOBA_PATCH_VERSION` subidos pela thread do Auto, mesmo APK 3.5.)

1. **O BO (Rafa, volta com o dog 25/11: "no Toba fala que não tem mapa, mas olha no Health"):** o Samsung Health mostra o trajeto no app dele, mas manda a caminhada pro Health Connect **sem a rota** (`hasRoute` falso, nem o "sim" por treino aparece). Não era GPS desligado nem permissão do Android.
2. **🗺️ Conserto (APK 3.5):** quando o Health Connect não dá o mapa, o 🔬 Raio-X do treino pede o trajeto **direto do Samsung Health** pelo SDK dele (o mesmo da 🌡️ temperatura da pele, só leitura, sem import). Acha a sessão do Samsung com o horário mais perto (até 20 min) e manda os pontos no mesmo formato do Health Connect, então o mapa colorido, a subida pelo mapa e tudo que já existia funciona igual.
3. **Liberar uma vez:** o SDK pede duas leituras novas, **Exercício** e **Localização do exercício**. Na página da caminhada sem mapa aparece **🗺️ Liberar o mapa no Samsung Health** (usa a mesma tela do 📱 Ligar o Samsung Health). Liberou = as caminhadas que ficaram sem mapa puxam de novo sozinhas. O 🩺 Diagnóstico ganhou a linha 🗺️ mapa dos treinos.
4. **Treinos já guardados:** caminhada na rua sem mapa pergunta de novo pro Samsung quando abre (ou no completar calado), uma vez. Se nem o Samsung tem trajeto, o aviso diz isso (GPS do relógio desligado). APK velho: o aviso manda instalar o 3.5.

**Dados:** `workouts[].watch.det` ganha `rS` ("ok" | "perm" | "none" | "err"), `rSrc` ("samsung") e `rSErr`, todos opcionais. Mapa no mesmo cache `toba_health_ex_detail` (`route`). Ponte: `healthWorkout` pode devolver `routeSrc: "samsung"` / `routeSamsung: "perm" | "none"` e `errors.routeSamsung`; `samsungStatus` lista também `"exercise"` e `"map"`. Nada de método novo na ponte.

**APK:** **APK 3.5** (versionCode 26, ponte 20, junto com a thread do Auto): Sync Gradle → Generate Signed APK → **KingInstaller**. Compilado aqui só com javac (SamsungReader/WorkoutReader/HealthReader contra o SDK 1.1.0 do Samsung).

**Como testar:** instalar o APK 3.5 → 🏋 Treinos → abrir a caminhada de 25/11 (18:42) → card 🗺️ Liberar o mapa no Samsung Health → ligar Exercício e Localização do exercício → voltar → o mapa aparece pintado por ritmo (ou abre o treino de novo). ⚙️ mostra "APK 3.5 · Patch v2.14".

### v2.14 (mesmo commit) — ⭐ Meu painel virou mostrador de relógio: quadradinhos ＋ que tu monta

**Arquivos alterados (parte do painel):** `assets/portal-views.js`, `assets/portal.css`, `index.html`, `CLAUDE.md`, `assets/toba-common.js` (`TOBA_PATCH_VERSION` v2.14) e `sw.js` (toba-v69; se a thread do Auto já subiu, é o mesmo número).

1. **Rafa: "igual aqueles app do watch que monta a interface, quadradinhos com um +, clica e escolhe o que é".** O ⭐ Meu painel agora é um **molde** com quadradinhos. Quadradinho vazio mostra **＋** tracejado: toca e escolhe o que vai ali.
2. **O que dá pra pôr num quadradinho:** qualquer **número** de qualquer app (os mesmos de antes: 💵 Livre hoje, ⚖️ Peso, ✅ Tarefas hoje, 📊 Média km/l...), um **📱 atalho de app** (ícone grande, abre o app) ou um **✨ extra**: 🕐 Relógio (hora e dia, anda sozinho) e 🤖 Pra aprovar (compras do cartão esperando, abre o Gastos).
3. **✏️ Montar o painel** (botão embaixo, ou **segura um quadradinho** meio segundo, igual no relógio): os quadradinhos tremem com um ✏️, aparecem os **moldes** com miniatura e o ✔ Pronto.
   - **Moldes:** ▦ Clássico (8 médios), 🌟 Destaque (1 grandão + 2 médios + 6 pequenos), ⌚ Mostrador (comprido + pequenos + médios), 🔳 Mini (9 pequenos), ☰ Faixas (5 compridos).
   - Toca num quadradinho pra **trocar** ou **🗑️ deixar vazio**. Escolher algo que já tá em outro quadradinho (marcado com #N na folha) **troca os dois de lugar**: é assim que reordena.
   - Molde menor só **guarda** os que sobram; voltando pra um maior eles reaparecem.
4. **⚙️ › Painel › ⭐ Montar o Meu painel** leva direto pro painel já no modo de montar (e mostra o molde e quantos quadradinhos tão montados).
5. A barrinha de atalhos dos apps continua embaixo.

**Dados:** nada muda nos bancos dos apps. `toba_portal_view` ganha `layout` e `slots` (ver CLAUDE.md). Quem já tinha números escolhidos na v2.13 vê eles nos primeiros quadradinhos do molde Clássico, sem perder nada.

**Como testar:** ⚙️ › Painel › ⭐ Meu painel. Tocar num ＋ → 🕐 Relógio. Segurar um quadradinho → trocar o molde pra 🌟 Destaque → tocar no grandão → escolher um número que já tava em outro (troca de lugar) → ✔ Pronto. Trocar pra ☰ Faixas e voltar: nada some. ⚙️ mostra "Patch v2.14".

**Commit sugerido (parte do painel):** `... + Meu painel montavel estilo relogio (moldes, quadradinhos +, atalhos e relogio)`

### v2.14 (mesmo commit) — 📍 Marcar radar e limite pelo Android Auto, corrigir no celular (APK 3.5)

**Arquivos alterados (parte do Auto):** `TobaAndroid/app/auto/br/com/toba/auto/HomeScreen.java`, `ReportScreen.java` (NOVO), `NavEngine.java`, `AutoStore.java`, `DriveSync.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/src/main/res/drawable/ic_car_report.xml` (NOVO), `TobaAndroid/app/build.gradle` (versionCode 26 / versionName 3.5), `TobaRacing/TobaDrive/TobaDrive.html`, `TobaRacing/TobaDrive/js/drive.js`, `TobaRacing/TobaDrive/js/drive-core.js`, `TobaRacing/TobaDrive/css/drive.css`, `assets/toba-common.js`, `CLAUDE.md`, `PATCH-NOTES.md`.

1. **Rafa: "achei que aparecia um botão do Waze... clica, marca atualizar radar ou atualizar velocidade da via, mas aparece no celular pra atualizar porque é mais seguro".** Agora tem: **📍 botão de pino com "!"** no Toba do carro.
   - **Navegando:** fica na faixa de cima, do lado do 🔊 som.
   - **Sem rota:** fica no lado do mapa (embaixo do 3D/2D, 🎯 e 🎨).
2. **Um toque = marcou.** O lugar é gravado NA HORA do toque (o carro segue andando): posição (grudada na rota quando tem rota), sentido, tua velocidade, o limite que a placa do Toba mostrava e a rua. Aí abre uma listinha: **📸 Radar**, **🚦 Limite da via** ou **📍 Só marcar**. Não escolheu em 8 s? fecha sozinha e fica "📍 conferir". **Sem voz nenhuma** (só o aviso escrito "📍 Marcado! Confere no celular depois 👊"): a música não para.
3. **No celular:** abre o 🧭 Toba Drive e aparece **📍 Marcados no carro** (com o número em vermelho) em cima da busca. Toca num:
   - **👀 Street View** e **🗺️ Ver no Maps** do lugar exato, pra conferir a placa/radar com calma.
   - **🚦 Qual é a placa daqui?** chips 20…120 e 🤷: vira a ✏ correção de limite (a mesma do velocímetro: ganha da TomTom e do OSM, vale no celular e no carro).
   - **📸 Radar daqui:** lista os radares a até 400 m no teu sentido (Pardal + tuas marcações), cada um com **🚫 Não existe**; e **📸 Tem radar aqui** (onde tu marcou).
   - **✅ Tava certo, tirar da lista.**
   Resolveu, sai da lista (e não volta do carro).

**Dados:** `TOBA_DRIVE_DB.reports` (NOVO, opcional): `[{ at, kind: "radar"|"limit"|"check", lat, lng, head, kmh, limit, street, nav }]`, até 60; `TOBA_DRIVE_DB.reportSkip` (NOVO, opcional): `at` dos resolvidos, até 100. Banco antigo vira `[]` no `normalizeDriveDb`. No carro: prefs `toba_auto › reports` (até 60), apagadas depois que o site guarda. Ponte nova `TOBA_NATIVE.autoReports()` / `autoReportsDone(json)` (`version()` 20); o site checa se existe (APK velho = lista nunca aparece, nada quebra).

**APK:** **APK 3.5** (versionCode 26, ponte 20, junto com o mapa do relógio): Sync Gradle → Generate Signed APK → **KingInstaller** (adb push + KingInstaller, como sempre). Java checado aqui só com javac contra stubs (ReportScreen/AutoStore/DriveSync); HomeScreen/NavEngine revisados à mão. Build real no Android Studio.

**Como testar:** DHU ou no Peugeot. Sem rota: botão 📍 no lado do mapa → toca → aparece a lista → 🚦 Limite da via → aviso "🚦 Limite marcado!". Com rota: 📍 na faixa de cima → toca e não escolhe nada → fecha em 8 s. No celular: abrir o 🧭 Toba Drive → "📍 Marcados no carro 2" → abrir o do limite → tocar 40 → some da lista e a placa daquele trecho vira 40 (celular e carro). Abrir o do radar → 🚫 Não existe num radar da lista. ⚙️ mostra "APK 3.5 · Patch v2.14".

**Commit sugerido (parte do Auto):** `... + botao 📍 no Android Auto pra marcar radar/limite e corrigir no celular (APK 3.5)`

## v2.15 — 🗺️ Limite só da TomTom (celular e Android Auto) · APK 3.6

Rafa testou a v2.14: "ainda tá mostrando a velocidade do OSM ao invés do TomTom" e pediu "deixa só o TomTom, mais confiável".

**Arquivos alterados:** `TobaRacing/TobaDrive/js/drive-route.js`, `drive-metrics.js`, `drive-game.js`, `drive.js`, `TobaAndroid/app/auto/br/com/toba/auto/NavEngine.java`, `TobaAndroid/app/build.gradle` (**APK 3.6**, versionCode 27), `assets/toba-common.js` (Patch v2.15), `sw.js` (toba-v70), `CLAUDE.md`.

1. **🐛 Por que o celular mostrava o OSM:** desde a v1.68, se a TomTom respondesse um erro 400 numa rota, o Toba achava que a culpa era do pedido de limite e **desligava o limite da TomTom pra sempre naquele celular** (chave `toba_tomtom_nospeed`). Só que o 400 quase sempre é "não achei caminho" (destino estranho, ponto no meio do mato). Bastou acontecer uma vez: a TomTom parou de mandar limite no celular e sobrou só o OpenStreetMap. O Android Auto nunca gravou essa trava, por isso no carro vinha certo. Agora o 400 tenta sem limite **só naquele pedido**, e a trava velha é apagada sozinha.
2. **🗺️ Só TomTom:** o limite do OpenStreetMap saiu do celular e do carro. Vale **✏ tua correção** e, sem correção, a **TomTom**. Onde a TomTom não sabe, fica sem placa (melhor sem placa que placa errada). A folha "✏ Limite e radar daqui" não mostra mais a linha do OpenStreetMap. Os **radares** continuam iguais (Pardal + OSM + tuas marcações).
3. Correção ✏ antiga que tinha sido gravada "pela via do OSM" continua valendo, só que pelo trecho mais perto + o pedaço com o mesmo limite da TomTom em volta (até 400 m).

**APK:** o celular já fica certo sem APK novo (é site). Pro carro largar o OSM precisa do **APK 3.6** (versionCode 27): Sync Gradle → Generate Signed APK → `adb push` → **KingInstaller**.

**Como testar:** Toba Drive navegando: tocar no velocímetro → só aparecem 🗺️ TomTom e ✏ Tua correção; numa rua que antes mostrava o número do OSM, a placa agora é a da TomTom. ⚙️ mostra "Patch v2.15".

**Commit sugerido:** `v2.15 - Limite de velocidade so da TomTom (celular e Auto), sem o OpenStreetMap, e conserto da trava que desligava o limite da TomTom no celular (APK 3.6)`

## v2.16 — ⚙ do Toba Drive repaginada + ✏ Minhas correções

Rafa: "olha como tá as opções do Toba Drive, tá bem zuado, bem feio" e "queria ter um Minhas correções e dá pra editar ou apagar de lá, agora que o TomTom voltou quero resetar pra ver como tá".

**Arquivos alterados:** `TobaRacing/TobaDrive/TobaDrive.html`, `js/drive.js`, `css/drive.css`, `assets/toba-common.js` (Patch v2.16), `sw.js` (toba-v71), `CLAUDE.md`. Sem APK novo (segue 3.6).

1. **⚙ bonita:** os quadradinhos laranja soltos viraram um **cartão** igual ao da Conta e do Dados, uma linha por opção com ícone, nome, explicação curtinha e **chavinha liga/desliga** laranja: 🔊 Voz, 🤡 Cloba copiloto, 🔆 Tela acesa, 💸 Fugir de pedágio, 🎮 Mapa de jogo. O 🗣️ Testar a voz ficou um link discreto embaixo.
2. **✏ Minhas correções** (⚙ › Correções, mostra quantas tem): lista as **correções de limite** (plaquinha com o número) e os **radares marcados** (📸 tem / 🚫 não tem), mais nova primeiro, com rua, sentido e data.
   - **🗺️** abre o lugar no Google Maps (pra lembrar onde foi).
   - **✏** (limite) abre os números ali mesmo pra trocar.
   - **🗑️** apaga uma.
   - Embaixo: **Apagar todos os limites**, **Apagar todos os radares** e **☢️ Apagar tudo e voltar pro mapa puro** (com confirmação). Vale no celular e no 🚘 Android Auto.

**Como testar:** Toba Drive › ⚙ → cartão com chavinhas; "Minhas correções" mostra "N limites · N radares" → abre a lista → ✏ troca o número, 🗑️ apaga, "Apagar todos os limites" → volta a valer só a TomTom. ⚙ mostra "Patch v2.16".

**Commit sugerido:** `v2.16 - Configuracoes do Toba Drive em cartao com chavinhas + Minhas correcoes (editar, apagar e apagar tudo de limite e radar)`

## v2.17 — ⭐ PIMP MY HOME: home de widgets coloridos por app

Rafa: "olha esses card com a mesma cor do fundo... a gente não quer aquele menu com 499 itens pra tu escolher, a gente quer C U S T O M I Z A Ç Ã O" e "deixa as cores combinando, moderno". Aprovou o mock clicável antes.

**Arquivos:** `assets/portal-widgets.js` (NOVO), `assets/portal-views.js`, `assets/portal.js` (1 linha), `assets/portal.css` (bloco v2.17 no fim), `index.html` (folha `#widgetModal` + script), `assets/toba-common.js` (Patch v2.17), `sw.js` (toba-v72 + portal-widgets.js no cache), `CLAUDE.md`. Sem APK novo.

1. **⭐ Meus widgets** (a visão ⭐ da ⚙️ › Painel): cada widget é de um app e tem a **cor do app** (Bank verde, Routine âmbar, Health verde salada, Fit roxo, Kitchen terracota, Racing vinho, Tourism azul, Extras grafite). Todas com a mesma luz e saturação, só muda o tom, então combinam. Dá pra trocar cada um pra **🌑 Escuro com borda** na cor do app.
2. **＋ Widget → escolhe o APP → galeria** com os widgets prontos daquele app, já com teus dados de verdade, e os tamanhos **Pequeno / Médio / Grandão**. "＋ Botar na home" e pronto.
3. **👆 Ao tocar, abre…** em cada widget: o Livre hoje vai direto pro 💸 Gastos (ou Lançar gasto, Compras pra aprovar, Investimentos…), o Tempo de tela pro 🩻 Raio-X, as Calorias pros 🏋️ Treinos, a Lista de compras pra 🛒 Compras. Os **ícones de baixo continuam indo pro menu do app**.
4. **Mexe ali mesmo:** marca a tarefa de hoje (✅ igual ao card do Routine, com XP) e o item da lista de compras (🛒, mesmo marcado da página Compras) sem abrir nada.
5. **Modo montar:** segura um widget (ou ✏️ Montar a home) → tudo treme, **⠿ arrasta** pra mudar de lugar, **✕** tira (com ↩ Desfazer), tocar abre a **⚙️ config**: tamanho, ao tocar abre, o que mostrar (ex.: barra do mês e sobra no Livre hoje, top apps no Tempo de tela, esconder as feitas), cor e ⬆️⬇️.
6. **Widgets:** 🏦 Livre hoje (+ barra do mês com o risquinho do ritmo e a sobra), Gasto do mês, Cofre, Pra aprovar, Gasto rápido · ⚡ Tarefas de hoje, Hoje (anel), Sequência, Rotina da semana, 📱 Tempo de tela (hoje x ontem + top apps) · 🫀 Passos, Sono, Peso (+ tendência) · 🏋️ Calorias (anel + dias de treino da semana), Treinos · 🍳 Lista de compras, Cozinha hoje · 🏁 Km no mês, Consumo, Última viagem (chegou X min antes do previsto) · 🌎 Próximo rolê (um lugar da lista, muda todo dia), Lugares · ✨ Relógio, Atalho de app, 🔢 Número (qualquer número dos apps, os do painel antigo).
7. **Nada se perde:** quem tinha o painel de quadradinhos da v2.14 ganha os widgets equivalentes (Livre hoje, tarefas, relógio, peso, atalhos, números) na primeira vez. Os quadradinhos seguem gravados.
8. Já aponta pro **🏋️ Toba Fit** (card `toba-fit`, `TobaFit/TobaFit-Treinos.html`) e pro **📱 Screen no Routine** (`TobaRoutine/TobaRoutine-Screen.html`) da divisão do Health que vai no mesmo commit.

**Como testar:** ⚙️ › Painel › ⭐ Meus widgets → home colorida. Toca no Livre hoje → abre o Gastos. Toca no círculo de uma tarefa → marca (+XP). Segura um widget → modo montar, ⠿ arrasta, ✕ tira, ↩ Desfazer. ＋ Widget → 🫀 Health → galeria → Pequeno/Médio → Botar na home. Toca num widget no modo montar → troca "Ao tocar, abre…" pro 🩻 Raio-X. ⚙️ mostra "Patch v2.17".

## v2.17 (parte 2) — 🫀 Toba Health enxuto + 🏋️ Toba Fit novo + 📱 Toba Screen no Routine

Rafa: "o Toba Health precisa passar por um revamp... health é saúde, mas dentro tem o de tela, o negócio da academia, as receitas e bioimpedância... tá muito amplo e o ícone é uma salada". Mesmo commit dos widgets da home (Patch v2.17).

**Arquivos novos:** `TobaFit/TobaFit-Index.html`, `TobaFit/TobaFit-Treinos.html`, `TobaFit/js/fit-core.js`, `TobaFit/js/fit-hub.js`, `TobaFit/css/fit-base.css`, `TobaRoutine/TobaRoutine-Screen.html`, `TobaRoutine/js/screen-routine.js`, `TobaRoutine/css/screen-routine.css`.
**Arquivos alterados:** `index.html`, `assets/portal.js`, `assets/amigos.js`, `assets/toba-cloud.js`, `assets/perfil.js`, `assets/perfil-hall.js`, `assets/toba-common.js` (Patch v2.17), `manifest.webmanifest`, `sw.js` (toba-v72), `TobaHealth/TobaHealth-Index.html`, `TobaHealth-Relogio.html`, `TobaHealth-Pesagem.html`, `TobaHealth-Treinos.html` e `TobaHealth-Screen.html` (viraram redirecionadores), `TobaHealth/css/health-base.css`, `TobaHealth/js/health-core.js`, `TobaHealth/js/treinos.js`, `TobaRoutine/TobaRoutine-Index.html`, `CLAUDE.md`.

1. **🫀 Toba Health** (tchau salada 🥗): só o corpo por dentro. No hub ficam o **🩻 Raio-X** (sono, passos, calorias, batimento, corpo por dentro) e o **⚖️ Pesagem & Bioimpedância**. Card da página inicial com coração, frase nova e atalhos 🩻 Raio-X e ⚖️ Pesagem.
2. **🏋️ Toba Fit** (app novo, cor coral): Treinos & Cargas (força, elástico, Saitama, treino em casa, caminhada, alongamento, ⌚ treinos do relógio, 🔬 Raio-X do treino) + atalho pro 🏆 Hall dos Heróis (no Perfil) + resumo do mês no hub. Card próprio na página inicial, nascendo logo depois do Health, com os números de treino que antes ficavam no card do Health (mesmas chavinhas: ⚙ › Cards › "Toba Health e Toba Fit", agora separadas em 🫀 e 🏋️).
3. **📱 Toba Screen foi pro ⚡ Routine** (tempo de tela é hábito): card novo no hub do Routine. Continua lendo sozinho quando tu abre o Health ou o Raio-X.
4. **🍳 Receitas e chás** já moravam no Kitchen: nada mudou lá.
5. **Nada se perde:** links velhos, favoritos, o atalho "Treinos" do ícone e a notificação do treino ao vivo (`?live=1`) caem na página nova sozinhos. No 🤝 duelo dos amigos o Health virou 🫀 (peso) e nasceu o 🏋️ Fit (treinos + mapa de calor). Na ⚙ da Conta o chip "Health" virou "🫀 Health + Fit" (mesmo banco).

**Dados:** Nenhuma mudança no banco. Treinos, tempo de tela, pesagens e relógio continuam no `TOBA_HEALTH_DB` (mesma chave, mesmo Firebase, mesmo backup). XP, conquistas e Hall iguais. A config do card (`toba_health_card_config`) é a mesma: os números de treino só aparecem no card do Fit.

**APK:** nenhum APK novo (o APK abre o Raio-X pelo caminho de sempre).

**Como testar:** página inicial → card 🫀 Toba Health (peso + atalhos Raio-X/Pesagem) e logo depois o 🏋️ Toba Fit (treinos/km). Abrir o Fit → Treinos & Cargas → ‹ volta pro hub do Fit. Abrir `TobaHealth/TobaHealth-Treinos.html` direto → vai sozinho pro Fit. ⚡ Routine → 📱 Toba Screen → ‹ volta pro Routine. Perfil/Hall e duelo dos amigos com 🫀 e 🏋️. ⚙ mostra "Patch v2.17".

**Commit sugerido (parte):** `... + Toba Health enxuto (coracao), Toba Fit novo com os treinos e Toba Screen no Routine`

---

## v2.18 — 🍦 ULTRA SESSÃO ICE TOBA NINJA CREAMi

**Arquivos novos/alterados:** `TobaKitchen/js/sorvetes.js` (NOVO), `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/TobaKitchen-Index.html`, `TobaKitchen/css/kitchen-base.css`, `assets/toba-player.js`, `assets/toba-common.js` (Patch v2.18), `sw.js` (toba-v73), `CLAUDE.md`.

1. **Chip 🍦 Sorvetes no Livro de Receitas** (logo depois do 🍵 Chás) e card próprio no hub do Kitchen: 18 receitas fit pra Ninja CREAMi. **11 proteicas** (baunilha clássica, chocolate trufado, pote monstro 50 g, morango, banana com canela, macaco fit, mocha da V60, açaí de tigela, mousse de maracujá, torta de limão, froyo de frutas vermelhas) e **7 só fruta** (sorbet de manga, abacaxi com hortelã, frutas vermelhas, morango, melancia, nice cream de banana e o Tropical do Cloba). Tudo com leite desnatado, whey, iogurte proteico e fruta, sem creme nem açúcar.
2. **kcal, proteína, carbo e gordura em toda receita**, por pote inteiro ou dividido em 2/3/4 porções, mais "g de proteína a cada 100 kcal" com a nota do Cloba. A conta sai dos ingredientes (cada ingrediente mostra o dele), nunca chutada. Filtros 💪 Proteicos / 🍓 Só fruta / 🧑‍🍳 Meus e ordem 💪 Mais proteína / 🔥 Menos kcal / A–Z.
3. **🌀 Como bater, passo a passo em toda receita** (toca pra riscar): bate a base, pote até a linha MAX, 24 h no freezer reto, 5–10 min fora e raspar a corcova, **Lite Ice Cream** (Sorbet pra fruta, Smoothie Bowl pro açaí), **Re-spin com 1–2 colheres de leite** (até 2×), Mix-in e o que fazer com a sobra.
4. **🍫 Mix-ins de um toque** (paçoca, chocolate 70%, morango, frutas vermelhas, banana, nibs, granola, pasta de amendoim): toca e o pote já mostra as calorias com o mix-in.
5. **🫙 Pote normal 470 ml ou Deluxe 710 ml**: escolhe uma vez e todas as quantidades e contas se ajustam (Deluxe = × 1,5).
6. **🧊 Congelei / 🍦 Comi**: "Congelei um pote" põe no freezer do Toba com a contagem das 24 h ("pronto sáb. 14:39"); no topo do chip aparecem os potes congelando e os prontos pra bater. "Comi" usa o pote do freezer (ou conta um novo), com desfazer.
7. **🧑‍🍳 Montar meu pote**: base pronta (proteica, chocolate ou sorbet) ou ingredientes por chip, − / + e quantidades de um toque, com kcal/proteína e a régua da linha MAX ao vivo. "✏️ Fazer minha versão" copia uma receita pronta (com os mix-ins marcados) pra tu mexer.
8. **📋 Rótulos**: põe a tabela do TEU whey, leite, iogurte e açaí e todas as contas passam a usar os números da tua marca.
9. **🌀 Guia da Ninja**: o caminho do pote fit, 🆘 "Deu ruim?" (farelento, cristal de gelo, sopa, corcova, chiclete, sem doce, giz, barulhão) com a solução, o que é cada programa, whey x caseína x iogurte e como deixar cremoso sem gordura (goma xantana, leite em pó, banana madura).
10. **🛒 Ingredientes na lista** de compras (seções do mercado, sem repetir o que já tá lá).
11. **7 troféus novos na 🍳 Cozinha do Perfil**: 🥶 Brain freeze, 🍨 Sorveteiro da quebrada (10), 🥷 Ninja do freezer (50, título "Ninja do Sorvete"), 🌈 Pote arco-íris (6 sabores), 🍓 Só fruta, juro (5 sorbets), 💪 Pote monstro (50 g de proteína) e 🧊 Semana gelada (5 potes na semana). Sem XP próprio, igual às receitas.

**Dados:** campos novos opcionais no `TOBA_KITCHEN_DB`: `ices` (potes montados), `icePints` (freezer e potes comidos), `iceLabels` (teus rótulos) e `iceSize` (tamanho do pote). Banco antigo abre normal (os campos nascem vazios no `normalizeKitchenDb`), backups antigos importam igual e nada existente mudou de nome. Mesmo Firebase e mesmo backup do Kitchen.

**APK:** nenhum APK novo.

**Como testar:** Kitchen → card 🍦 Sorvetes Ninja CREAMi (ou Receitas → chip 🍦 Sorvetes). Abrir a Baunilha → ver kcal/proteína, tocar em ÷ 2 porções e num mix-in → 🧊 Congelei → voltar e ver no 🧊 No freezer → 🍦 Comi. Trocar pra Pote Deluxe e ver as contas subirem. 🍦 Montar meu pote → Base proteica + morango → Salvar. ✏️ Rótulos → mudar a proteína do whey → contas mudam. Perfil → 🍳 Cozinha → 🥶 Brain freeze. ⚙ mostra "Patch v2.18".

**Commit sugerido:** `v2.18 - Sessao Sorvetes Ninja CREAMi no Kitchen: 18 receitas fit com kcal e proteina por pote, jeito certo de bater, freezer 24h, montar meu pote, rotulos, guia e 7 trofeus`

## v2.19 — Commit com vários patches

### 🚦 Toba Auto: trânsito da cidade só em volta da rota (o celular não esquenta)

**Arquivos alterados:** `TobaRacing/TobaDrive/js/auto-map.js`, `assets/toba-common.js` (Patch v2.19), `sw.js` (toba-v74).

1. **Pedido do Rafa:** "na tela de escolher a rota a cidade toda tá pintada com o trânsito… o celular fica quente". Na prévia o mapa do carro abre a cidade inteira e o Mapbox desenhava as listrinhas amarelas/vermelhas de TODA rua parada dela.
2. **Agora o trânsito das ruas só aparece num corredor em volta dos caminhos** (uns 400 a 800 m pra cada lado): na tela de escolher a rota = a rota escolhida + os caminhos cinzas; navegando = só a rota ativa. O resto da cidade fica limpo e o Mapbox desenha bem menos linha.
3. Como funciona: a rota marca quadradinhos de ~400 m (mais os vizinhos), que viram um polígono só no filtro `within` da camada `am-traffic` (`amUpdateTrafficArea` / `amCorridorRings`). Só recalcula quando o caminho muda (troca de rota, recálculo, abrir/fechar a prévia). Rota muito longa usa quadradinho maior sozinha.
4. **Não mudou:** a cor da própria linha azul (TomTom + trânsito ao vivo casado na rota a cada 20 s, v2.07) segue igual, porque o casamento lê a fonte e não a camada. Andando sem rota, o trânsito em volta do carro segue como era. Celular (🧭 Toba Drive) não mexido.

**APK:** nenhum APK novo (o mapa do carro é o site). Segue o APK 3.6.

**Como testar:** no carro (ou DHU), buscar um destino → na tela de escolher a rota só as ruas perto dos caminhos têm listrinha de trânsito; o centro longe da rota fica sem cor. Tocar em Bora! → só em volta da rota escolhida. ⚙ mostra "Patch v2.19".

---

### 🩻 Widget MONSTRO do Raio-X + 6 widgets novos na home

**Arquivos alterados:** `assets/portal-widgets.js`, `assets/portal.css`, `CLAUDE.md`. (Patch v2.19 e sw toba-v74 já subidos na seção do Auto acima.)

1. **Pedido do Rafa:** "queria um widget foda do raio x" + "aproveita e coloca mais". Na ⭐ Meus widgets → ＋ Widget:
2. **🫀 Raio-X do dia** (Médio ou Grandão, padrão Grandão): **anel triplo** estilo relógio (fora 👟 passos, meio 🔥 ativas, dentro 😴 sono) com a **Nota do dia do Cloba** no meio (verde 70+, vermelho abaixo de 50) e as 3 barras do lado. No Grandão ainda: ❤️ bpm médio, 💤 repouso, 😤 stress, 🔋 Energy e 🫁 oxigenação, **as notas dos últimos 7 dias** em barrinha e o **papo do Cloba** apontando a parte mais fraca do dia ("Faltam 1.800 passos. Volta no quarteirão já!"). Cada pedaço desliga no ⚙ do widget. A nota é a MESMA do Raio-X (`calcWatchDayScore`).
3. **🫀 Nota do dia** (Pequeno): anel da nota + "dia bom 😎" e ▲▼ x ontem.
4. **🫀 Coração** (Pequeno): bpm médio, repouso, mín–máx e o stress do dia.
5. **🫀 Passos da semana** (Médio): barrinha dos últimos 7 dias com a **linha tracejada da meta**, média/dia e "4/7 na meta".
6. **🫀 A noite** (Médio): quanto dormiu, que horas deitou → acordou, +/− da meta e a **faixa das fases** (profundo, leve, REM, acordado).
7. **🍳 Freezer de sorvete** (Pequeno ou Médio): potes da Ninja no freezer, quantos já tão prontos pra bater e quanto falta pro próximo (Médio mostra até 3 potes com a barrinha das 24 h). Toque abre o 🍦 Sorvetes (destino novo `sorvetes` no "Ao tocar, abre").
8. **✨ Papo do Cloba** (Médio): uma frase do Cloba por dia, muda à meia-noite.

**Dados:** nada novo gravado. Widgets novos são só keys novas no `toba_portal_view.widgets` (`hl_raiox`, `hl_nota`, `hl_coracao`, `hl_passos7`, `hl_noite`, `kt_sorvete`, `x_cloba`); os widgets que tu já tem não mudam.

**Como testar:** página inicial na ⭐ → ✏️ Montar → ＋ Widget → 🫀 Health → Raio-X do dia → Grandão → ＋ Botar na home. Conferir que a nota bate com a do 🩻 Raio-X. Tocar no widget → abre o Raio-X. ＋ Widget → 🍳 Kitchen → Freezer de sorvete (com um pote congelado aparece o tempo). ✨ Extras → Papo do Cloba.

**Commit sugerido:** `v2.19 - Toba Auto pinta o transito so em volta das rotas (menos processamento) + widget monstro do Raio-X na home (anel triplo com a nota do dia) e 6 widgets novos (nota, coracao, passos da semana, noite, freezer de sorvete, papo do Cloba)`

---

## v2.20 — Blindagem dos dados + Toba Auto frio + faxina (da ULTRA ANÁLISE CLOBA EDITION)

**Arquivos alterados:** `assets/toba-common.js`, `assets/toba-common.css`, `assets/portal.js`, `assets/portal-views.js`, `assets/toba-player.js`, `TobaBank/js/bank-core.js`, `TobaHealth/js/health-core.js`, `TobaRoutine/js/routine-core.js`, `TobaKitchen/js/kitchen-core.js`, `TobaRacing/js/racing-core.js`, `TobaTurism/js/turism-core.js`, `TobaRacing/TobaDrive/js/drive-core.js`, `TobaRacing/TobaDrive/js/auto-map.js`, `_molde-app/js/molde-core.js`, faxina em `TobaHealth/js/sessao-saitama.js`, `TobaHealth/js/sessao-alongamento.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaRacing/TobaDrive/js/drive-metrics.js`, `TobaRacing/TobaDrive/js/drive-radar.js`, `TobaRoutine/js/agenda.js`; `sw.js` (toba-v75), `CLAUDE.md`.

1. **🧭 O Toba Drive não apaga mais viagem antiga:** antes, depois da 500ª viagem, as mais velhas sumiam sem aviso e os km, as viagens e os troféus do Drive desciam (com 2–3 viagens por dia isso ia acontecer lá por abril). Agora fica tudo, pra sempre (cada viagem ocupa quase nada).
2. **💾 Salvar nunca mais falha por causa da cópia de segurança:** em Routine, Kitchen, Racing, Tourism e Drive, se a cópia automática não coubesse na memória, a tua mudança também não era salva. Agora a cópia é "se der, deu" em TODOS os apps (Bank, Health e Perfil também). E se a memória encher de vez, o Toba tira a cópia antiga (que é igual ao que já tava salvo) pra caber a mudança e avisa uma vez: "Memória quase cheia".
3. **♻️ Restaurar tudo sem parar no meio:** o "Restaurar backup" da página inicial grava primeiro os bancos de todos os apps, tudo ou nada. Se não couber, NADA muda e teus dados ficam como estavam. Preferências e cópias de segurança entram depois; o que não couber delas é pulado sem estragar os bancos. Backup antigo continua entrando igual.
4. **📦 Espaço usado (novo):** em qualquer app, ⚙️ → Dados & Backup → 📦 Espaço usado mostra quanto da memória do navegador o Toba usa (de ~10 MB), app por app: banco, cópias de segurança, cache e ajustes. Verde até 60%, amarelo até 80%, vermelho acima disso, com o papo do Cloba.
5. **🔋 Toba Auto frio:** o mapa do carro redesenhava 30 vezes por segundo SEMPRE, até parado no sinal. Agora:
   - **Parado = zero redesenho** (a câmera não é tocada; o mapa "dorme" e acorda na hora com o GPS novo).
   - **Andando = 20 por segundo** (era 30), só enquanto a seta desliza até a próxima posição do GPS.
   - **Trânsito ao vivo na rota:** antes recalculava a cada 20 s, sempre. Agora só calcula se a rota mudou, se andou 400 m (ele já olha 6 km pra frente) ou quando chega trânsito novo do Mapbox (a cada 2 min). Parado no congestionamento = 1 cálculo a cada 2 min.
   - O pedaço já rodado da rota some de 5 em 5 m (antes a cada GPS).
   - Rota, trânsito, radar, voz e cálculos continuam iguais.
6. **🕐 Relógio da página inicial:** só trabalha se tiver o quadradinho 🕐 na tela e a página à vista.
7. **🧹 Faxina:** saíram 6 pedaços de código que ninguém usava mais (as telas antigas de começar o Saitama e o Alongamento, uma conta de sorvete, uma conta de luz do mapa, uma tabela da Agenda e uma constante de radar). E o Routine (Rotina/Agenda) agora abre 100% sem internet (faltava um arquivo no cache).

**Dados:** nenhum campo novo e nenhuma chave renomeada. As viagens do Drive não são mais cortadas. As cópias `_AUTO_BACKUP` podem ser apagadas pelo próprio Toba só quando a memória enche (são cópia do valor anterior, não dado novo); as `_PRE_..._BACKUP` nunca. Backups antigos (de app e geral) continuam entrando.

**APK:** nenhum APK novo (o mapa do carro é o site). Segue o APK 3.6.

**Como testar:**
- ⚙️ → Dados & Backup → 📦 Espaço usado em qualquer app: aparece o total e a lista por app.
- Salvar algo no Routine/Kitchen/Racing/Tourism/Drive: "Salvo ✓" como sempre.
- Página inicial → ⚙️ → Dados & Backup → Baixar backup → Restaurar o mesmo arquivo: "Tudo de volta".
- No carro (ou DHU): parar no sinal e sentir o celular menos quente; andando, a seta continua lisinha e o trânsito segue pintando a rota.
- ⚙️ mostra "Patch v2.20".

**Commit sugerido:** `v2.20 - Blindagem dos dados (Drive sem corte de 500 viagens, copia de seguranca que nunca impede salvar, restaurar tudo ou nada, Espaco usado na engrenagem) + Toba Auto frio (parado nao redesenha, 20 quadros/s andando, transito so quando anda) + faxina`

---

## v2.21 — Faxina 2 da ULTRA ANÁLISE: Raio-X sem HRV/andares, conta de datas única, guia dividido e APK 3.7

**Arquivos novos/alterados:** `assets/toba-common.js`, `assets/toba-player.js`, `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-passos.js`, `TobaHealth/js/relogio-sono.js`, `TobaHealth/js/health-metrics.js`, `TobaHealth/js/screen-core.js`, `TobaHealth/js/treino-mes.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaRoutine/js/routine-metrics.js`, `sw.js`, `CLAUDE.md`, `docs/health.md` (NOVO), `docs/player.md` (NOVO), `docs/routine.md` (NOVO), `docs/kitchen.md` (NOVO), `docs/racing.md` (NOVO), `docs/turism.md` (NOVO), `docs/drive.md` (NOVO), `docs/android.md` (NOVO), `docs/cloud.md` (NOVO), `docs/ideias-futuro.md` (NOVO), `firebase/firestore.rules` (NOVO), `firebase/README.md` (NOVO), `.gitignore` (NOVO), `TobaAndroid/app/build.gradle`, `TobaAndroid/app/src/main/AndroidManifest.xml`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `TobaAndroid/README.md`, e os 7 Java que mudaram de pasta: `AlarmReceiver.java`, `Alarms.java`, `BootReceiver.java`, `Notifier.java`, `PurchaseListener.java`, `PurchaseParser.java`, `TobaStore.java` (de `TobaAndroid/app/src/main/java/br/com/toba/app/` pra `TobaAndroid/app/auto/br/com/toba/app/`).

1. **🩻 Raio-X sem as sobras de 💓 HRV e 🪜 Andares:** os quadrados já tinham saído na v2.11, mas ainda sobravam a análise, as explicações do ❔, as falas do Cloba, o "📏 O teu normal" do HRV, as linhas no 🩺 Diagnóstico e "X andares" no herói dos passos. Saiu tudo. O texto da 🔋 Prontidão agora diz a conta de verdade (sem HRV).
2. **📅 Uma conta só pra "dia + N":** o Toba tinha 7 cópias da mesma conta de somar dias (Perfil, Kitchen, Routine, Raio-X, Screen, Carga do mês e uma em UTC). Agora todas usam a `tobaAddDays` do toba-common. Testada em 5 mil datas (2015 a 2028) contra a conta antiga: zero diferença.
3. **🗑️ Chave lixo apagada:** o `toba_mapbox_state` (do mapa clássico do Drive, sem uso desde a v1.70) é apagado sozinho ao abrir qualquer tela.
4. **🧭 Routine offline:** confirmado, já tinha entrado na v2.20.
5. **🗂️ graphify-out fora do GitHub:** `.gitignore` novo na raiz. A pasta continua no PC, só para de subir pro site público (precisa do comando `git rm -r --cached graphify-out` uma vez, ver abaixo).
6. **📚 CLAUDE.md dividido:** passava do limite de tamanho (191 mil letras). Agora o CLAUDE.md tem as regras gerais (~68 mil) e uma tabela no topo apontando o guia de cada app em `docs/`. **Nada foi resumido nem cortado:** conferido linha por linha que todo o texto antigo está no CLAUDE.md ou num `docs/*.md`.
7. **☁️ Regras do Firestore no repo:** `firebase/firestore.rules` = cópia das regras publicadas no console (iguais às de sempre, nada muda na nuvem). Regra nova no CLAUDE.md: mudou a nuvem, muda esse arquivo e publica no console.
8. **💡 Ideia guardada:** a "fábrica de banco" única (`tobaCreateStore`) ficou anotada em `docs/ideias-futuro.md`, sem mexer em nada.
9. **📱 APK 3.7 (versionCode 28):** os 7 arquivos Java que moravam fundo demais (`src/main/java`) vieram pra `app/auto/` junto com os outros (agora o Cloba alcança todo o código do APK) e saíram as permissões de HRV e andares (o Samsung não manda nenhum dos dois pro Health Connect).

**Dados:** nenhuma mudança no banco. Os números de HRV/andares que já vieram do import continuam guardados (só não aparecem). A única chave apagada é a `toba_mapbox_state`, que ninguém lia. Backups antigos continuam entrando.

**APK:** precisa gerar o **APK 3.7** (sem ele o site funciona igual, só continua pedindo as duas permissões que não servem). Antes de gerar, apagar os 7 Java velhos de `TobaAndroid\app\src\main\java\br\com\toba\app\` (senão dá "duplicate class").

**Como testar:**
- 🩻 Raio-X: abrir, tocar nos quadrados do 🧬, abrir o ❔ de cada um e a análise: nada de HRV/andares, nenhum erro.
- 👟 Passos: o herói mostra km e ativas, sem andares.
- Perfil, Kitchen Semana, Rotina, Agenda e Carga do mês abrem com as datas certas (mesmos números de antes).
- APK 3.7: ⚙️ mostra "APK 3.7 · Patch v2.21"; 🩻 Raio-X › 🩺 Diagnóstico sem as linhas de HRV/andares; alarmes, compras lidas e Android Auto seguem funcionando.

**Commit sugerido:** `v2.21 - Faxina 2: Raio-X sem sobras de HRV e andares, conta de datas unica (tobaAddDays), chave lixo do Mapbox apagada, CLAUDE.md dividido em docs/ sem perder nada, regras do Firestore no repo, graphify-out fora do git e APK 3.7 (Java todo em app/auto, sem permissao de HRV/andares)`

## v2.22 — ⭐ Home: barra de apps editável, relógio sincroniza sozinho, puxar pra baixo sincroniza + "Ao tocar, abre…" voltou a funcionar

**O BO:** na ⚙ de cada widget, tocar numa opção do "👆 Ao tocar, abre…" não fazia nada. O botão usava `data-open`, que o `toba-common.js` reserva pra **abrir modal**: o clique ia procurar um modal chamado "screen"/"tasks"... e nunca chegava no `wgSetOpen`. Ou seja, desde a v2.17 nenhuma troca de destino era gravada 💩
E o widget **📱 Tempo de tela** ainda tinha o 🩻 Raio-X como destino padrão (sobra de quando o Screen morava no Health; na v2.17 ele foi pro Routine).

**Conserto** (`assets/portal-widgets.js`):
1. Botões do "Ao tocar, abre…" usam `data-dest` (com comentário no código: nunca `data-open`).
2. `rt_screen` abre o **📱 Toba Screen** por padrão; o Raio-X saiu das opções dele.

**Dados:** só o campo `open` do widget de Tempo de tela muda sozinho de Raio-X pra Toba Screen (ninguém conseguia ter escolhido o Raio-X de propósito, porque a troca nunca gravava). Resto dos widgets, tamanhos, cores e ordem ficam iguais.

**Como testar:**
- Home ⭐ › ✏️ Montar › toca no Tempo de tela: o ✓ tá no 📱 Toba Screen. Troca pra 📅 Agenda, toca ✔ Pronto, recarrega: tocar no widget abre a Agenda.
- Troca o destino de outro widget qualquer (ex.: Livre hoje › 📈 Investimentos) e confere que vale.
- ⚙️ mostra "Patch v2.22".

### Mais acertos nos widgets (mesmo patch)
- **⚡ Tarefas de hoje (grandão) sem buraco:** com "Esconder as feitas", se sobram até 3 tarefas ele encolhe pro tamanho médio sozinho (volta a ser grandão quando tiver mais). A escolha de tamanho gravada não muda.
- **🌑 Escuro com borda virou o padrão** de widget novo (e da home de quem ainda não montou). Os widgets que já tão na home ficam como estão: troca na ⚙ › 🎨 Visual.
- **🏋️ Treinos (médio):** o 3º quadrinho virou **🔁 repetições** do mês (Saitama + elástico + força, a mesma conta do 🔁 Repetições do Treinos via `calcWorkoutLift`), no lugar de "reps Saitama".
- **Título do Treinos médio:** "9 Treinos - 47% de aproveitamento em Novembro". Aproveitamento = dias com treino ÷ dias do mês até hoje. Título comprido esconde o "↗ Treinos" do canto pra caber inteiro (tocar no widget continua abrindo).

Testado em Playwright (widget com destino velho virou Toba Screen; trocar pra Tasks/Nada/Agenda grava e o link da home segue a escolha; nenhum modal abre por engano).

### 📱 Barra de apps editável + 🔄 a home sincroniza sozinha (mesmo patch)

**Arquivos novos/alterados:** `assets/portal-widgets.js`, `assets/portal-views.js`, `assets/portal.css`, `assets/portal-sync.js` (NOVO), `TobaHealth/TobaHealth-Sync.html` (NOVO), `TobaHealth/js/health-sync.js` (NOVO), `index.html`, `sw.js` (PRECACHE), `CLAUDE.md`, `docs/health.md`

1. **📱 Barra de apps virou widget:** a barrinha de ícones que ficava presa lá embaixo do ⭐ Meus widgets agora é o widget **Barra de apps** (✨ Extras). Na ⚙ dela tu escolhe **quais apps aparecem** (☑/☐), a **ordem** (⬆️⬇️) e o tamanho: **Barrinha** (fina, igual antes, com "Nome embaixo" opcional) ou **Grandão** (ícones grandes com nome, 4 por linha, estilo tela de celular). Mudar de lugar é igual aos outros widgets: ⠿ arrasta ou "Mais pra cima" (dá pra deixar lá no **topo** da home). Cada ícone abre o menu do app. Dá até pra ter duas barras.
2. **Ninguém perde nada:** quem já tinha a home montada ganha a Barra de apps sozinha no **fim** (onde a barrinha ficava), com os mesmos apps e a mesma ordem do 🔀 Ordem dos apps. Tirou a barra com ✕? Ela não volta sozinha (dá pra botar de novo pela galeria do ✨ Extras).
3. **⌚ Relógio sincroniza sozinho ao abrir a home** (no app do celular, com o Health Connect liberado): se o relógio foi puxado há mais de **15 min**, a home puxa calada e os widgets (🩻 Raio-X, passos, sono, coração, tempo de tela...) já aparecem com o número novo, sem abrir o Health. Aparece uma pilulazinha "⌚ Atualizando o relógio…" lá em cima enquanto puxa. Mesma coisa ao voltar pro app. Pra não gastar bateria: no máximo 1 vez a cada 15 min (conta junto com o Raio-X e o Treinos: se tu acabou de abrir o Raio-X, a home nem tenta). No navegador do PC não faz nada (lá o relógio vem pela ☁️).
4. **🔄 Puxar a tela pra baixo = sincronizar:** no topo da home, puxa pra baixo até aparecer "🔄 Solta pra sincronizar" e solta. Puxa o relógio e o tempo de tela **na hora** (sem esperar os 15 min), sincroniza a ☁️ Conta Toba e redesenha tudo. No fim aparece o resumo ("✅ ⌚ relógio em dia · 📱 tela em dia · ☁️ nuvem em dia"). Não atrapalha o ✏️ Montar nem as folhas abertas.
5. **Por baixo do capô:** quem puxa é uma página escondida (`TobaHealth-Sync.html`) com o **mesmo motor do Raio-X** (`relogio.js` + `screen-core.js`), aberta num iframe invisível que nasce, puxa e some. Nenhuma conta nova do relógio, nenhum APK novo.

**Dados:** nada muda no `TOBA_HEALTH_DB` (o relógio entra do mesmo jeito que pelo Raio-X). `toba_portal_view` ganha `appsBar: 1` (já ganhou a Barra de apps) e o widget `x_apps` com `opts.order`/`opts.off` (data-id dos cards) e `opts.names`. Chave nova `toba_portal_sync` = `{ at }` da última tentativa automática da home, só deste aparelho (conveniência, fora da nuvem). Backups antigos continuam funcionando: sem `appsBar` = ganha a barra no fim.

**Como testar:**
- Home ⭐: a barrinha continua lá embaixo, igual. ✏️ Montar › toca nela: desliga o 🎮 Games, sobe o ⚡ Routine, troca pra Grandão, "⬆️ Mais pra cima" até o topo, ✔ Pronto. Recarrega: ficou tudo. Toca num ícone: abre o menu do app.
- ✕ na barra, ✔ Pronto, recarrega: não volta. ＋ Widget › ✨ Extras › Barra de apps: volta.
- No celular (APK): fecha o app uns 15 min, abre: aparece "⌚ Atualizando o relógio…" e o widget de passos muda sozinho. Abre de novo logo em seguida: não puxa de novo.
- Puxa a home pra baixo no topo e solta: "🔄 Sincronizando…" e o resumo no fim.
- ⚙️ mostra "Patch v2.22".

Testado em Playwright com APK de mentira (Health Connect respondendo 9.876 passos): a home puxou sozinha 1 vez, gravou no `TOBA_HEALTH_DB` pelo motor do Raio-X e o widget mudou de 0 pra 9.876; recarregar não puxou de novo; puxar pra baixo puxou na hora. Barra: ligar/desligar, ordem, Grandão, topo, tirar sem voltar e galeria, sem erro no console.

**Commit sugerido:** `v2.22 - Home: barra de apps vira widget editavel (quais apps, ordem, tamanho e lugar, ate no topo), relogio sincroniza sozinho ao abrir a home (no max a cada 15 min) e puxar pra baixo sincroniza relogio, tela e nuvem + widgets: Ao tocar abre volta a gravar a escolha, Tempo de tela abre o Toba Screen, Tarefas sem buraco, Escuro com borda de padrao e Treinos com repeticoes e aproveitamento do mes`

### 🚘 Toba Auto: carango no lugar da seta (mesmo patch v2.22)

**Pedido do Rafa:** trocar a setinha do Android Auto por um carrinho girando com o rumo, de preferência o mesmo do Toba Drive do celular. Sem esquentar o celular.

**O que mudou** (`TobaRacing/TobaDrive/js/auto-map.js`, `TobaRacing/TobaDrive/TobaDrive-Auto.html`):
1. A tela do carro agora carrega o `drive-models.js` e desenha **o mesmo carango 3D do 🎨 do Toba Drive** (camada `am-car-model`), pintado na **cor da rota** escolhida lá. Lê o `toba_drive_prefs` (mesmo site dentro do mesmo app = mesmo localStorage) e **nunca grava nada**.
2. Quem tá na ➤ Seta clássica no celular ganha o 🚗 **Carrinho** no carro (o pedido era tirar a seta). Viatura, busão, F1, OVNI etc. vêm iguais ao celular.
3. Gira com o rumo, fica sempre do mesmo tamanho na tela (`AM_CAR_PX` 40 px, o do celular é 34) e acende de noite (`amCarGlow`, mesma regra do `driveModelGlow`).
4. Trocou o carango no 🎨 do celular com o carro ligado: troca na hora (evento `storage`) ou na próxima rota.
5. Se o Mapbox não aceitar modelo 3D, volta pra seta antiga sozinho.

**Celular frio (v2.20 intacta):** o carango só é girado quando a posição muda (parado = zero trabalho, o laço continua dormindo), sem sombra e sem farol no chão. O modelo tem poucas centenas de triângulos, coisa à toa perto dos prédios 3D.

**Sem APK novo:** é tudo do site, o APK que tá no celular (3.6 ou 3.7) pega sozinho (sw toba-v77 já cobre, `drive-models.js` já tava no PRECACHE).

**Como testar:** DHU ou carro › Simular uma rota: no lugar da seta aparece o carango do 🎨 do Toba Drive girando nas curvas. Troca o carango/cor no celular e confere no carro.

**Commit sugerido (juntar no do v2.22):** `Toba Auto com o carango 3D do Toba Drive no lugar da seta`

### 🏁 Toba Auto: velocímetro Need for Speed (mesmo patch v2.22)

**Pedido do Rafa:** "bora o velocímetro também, dá pra ele ir acelerando conforme o carro acelera? E manter a velocidade da via?"

**O que mudou** (`auto-map.js`, `auto-map.css`, `TobaDrive-Auto.html`):
1. A bolinha de velocidade do carro agora usa **a mesma skin do 🏁 Velocímetro do 🎨 do Toba Drive** (Toba, HUD limpo, Painel do Uno, Drift Tóquio, Underground, Nitro, Fibra de carbono, Max Tobasten, Lendário). Lê `toba_drive_prefs` › `speedo`, só leitura; trocou no celular, troca no carro na hora.
2. **Acelera junto com o carro:** o arco e o ponteiro deslizam até a velocidade nova em 0,9 s (≈ o tempo entre duas leituras do GPS, `@property --p` no CSS, sem laço em JS), e o número conta de 1 em 1 (`amSpeedCount`, passinhos de 90 ms; pulo grande anda mais rápido).
3. **Limite da via:** a placa continua grudada do lado e ganhou um **risquinho branco no arco** marcando o limite (`--q`). Passou do limite (+3 km/h): arco e borda ficam vermelhos (sem piscar).
4. Celular frio: nada de animação infinita no carro (o 🌈 Lendário fica parado aqui) e o contador só roda enquanto o número tá mudando.

**Sem APK novo.** **Como testar:** DHU ou carro › Simular: ponteiro e número sobem até ~50 km/h devagarinho, risquinho no limite. Troca o velocímetro no 🎨 do celular e confere no carro.

**Commit sugerido (juntar no do v2.22):** `Toba Auto com o velocimetro Need for Speed do Toba Drive, acelerando junto e com o limite da via no arco`

---

## v2.23 — 🗡️ TOBA RPG: o Toba virou RPG (Ficha, Boss da semana, Diário e o Cemitério dos Bosses)

**Arquivos novos/alterados:** `assets/toba-rpg.js` (NOVO), `assets/rpg-art.js` (NOVO), `assets/perfil-rpg.js` (NOVO), `assets/perfil-rpg.css` (NOVO), `Toba-Perfil.html`, `assets/perfil.js`, `assets/toba-player.js`, `assets/toba-common.js` (Patch v2.23), `sw.js` (toba-v78), `index.html`, `Toba-Amigos.html`, `TobaFit/TobaFit-Treinos.html`, `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/TobaKitchen-Semana.html`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/TobaDrive/TobaDrive.html`, `TobaTurism/TobaTurism-Places.html` (só carregam o `toba-rpg.js`), `CLAUDE.md`, `docs/player.md`

**Pedido do Rafa:** "c h e g o u o m o m e n t o. CAPRICHA CLOBINHA. VAMO FAZE NOSSO RPG" 🗡️

1. **Botão RPG no Perfil:** embaixo do 🎉 Temporada, um botão pixelado abre a telona do **TOBA RPG** com 3 abas. Quando tem boss derrotado esperando, ele fica marrom com um ❗ piscando.
2. **📜 Ficha:** teu boneco em **pixel art 16-bit original** (muda de roupa e de arma conforme a classe) num cenário pixel, com nível e XP do Perfil, PODER e **4 atributos de 1 a 99**: 💪 Força (reps do Saitama, elástico e força + kg levantado), 🦵 Vigor (passos do relógio + km de caminhada/bike), 🧠 Sabedoria (noite bem dormida + tarefas do Routine) e 💰 Ouro (dia dentro do ritmo do orçamento no Gastos). Cada um mostra "+N hoje" e "▲ na semana" e tem um ❔ com a conta.
3. **Classe automática** pelo maior atributo: ⚔️ Bárbaro, 🏹 Andarilho, 🔮 Mago, 💰 Mercador, 🛡️ Paladino (tudo parelho) ou 🐣 Aldeão (começando). Com 5 chegadas no 🧭 Toba Drive ganha o sobrenome **"do Asfalto"**.
4. **Nasce com o histórico:** tudo que já tava nos apps conta, desde o primeiro dia.
5. **👹 Boss da semana:** toda segunda nasce um boss (🗿 Golem de Concreto da Marginal, 🐲 Dragão do Sedentarismo, 🦑 Kraken do Sofá, 💀 Lich da Insônia, 🐍 Hidra da Procrastinação, 👺 Goblin do Pix) com desafio tirado da **tua média das 4 semanas antes**. Cada dia batido arranca um coração ❤️ da barra de vida. Matou = troféu no álbum + avatar do boss no 🧱 Personalizar. **Falhou não tira nada:** o boss foge e segunda tem outro.
6. **💥 BOSS DERROTADO:** o boss treme, pisca branco, **explode em pixels**, a tela treme, aparece "⚔️ BOSS DERROTADO", o baú de loot cai quicando, chove confete pixel e o Cloba solta a piada, com fanfarra 8-bit (respeita o 🔊 e o 📳 do Perfil). Passa uma vez por boss; dá pra ver de novo no "▶ Ver a explosão de novo".
7. **🏆 Cemitério dos Bosses:** bestiário com os 6 bosses (os que nunca caíram ficam de sombra ???) e uma lápide pra cada boss derrubado, com a data.
8. **📖 Diário:** XP de hoje e da semana, o que deu XP dia a dia (coisa repetida vira "×4"), atributos que subiram e a semana contra a passada, com zoeira do Cloba.
9. **❔ Papo do Cloba** no topo explicando tudo, um item por linha com o rótulo em negrito.
10. **Troféus novos (categoria 🗡️ Toba RPG):** um por boss + 1, 5, 10, 25 e 52 bosses + Bestiário completo (secreto). Títulos 🗡️ Caçador de Bosses e 👑 Rei dos Bosses. Avatares novos: 🗿 🐲 🦑 💀 🐍 👺 🗡️ 🫅.
11. **Celular frio:** a animação só existe na hora (é criada e apagada), o confete some em 5 s e o boneco/boss só balançam com a telona aberta.

**Fica pra depois:** equipamento com bônus, dungeon do mês, pets Killua e Gon, party com os amigos.

**Dados:** o RPG **só lê** Health, Routine, Bank e Drive, nunca muda nem apaga nada neles. Único campo novo: `TOBA_PLAYER_DB.rpg = { seenBoss: "AAAA-MM-DD" }` (opcional, segunda do último boss que já explodiu na tela; perfil e backups antigos sem ele continuam iguais). As conquistas `rpg-*` são calculadas como todas as outras (o XP delas entra no total do Perfil).

**Como testar:** abrir o 🎮 Perfil › botão **RPG** › Ficha (boneco, atributos, ❔), Boss (boss da semana, dias, cemitério; se já matou o desta semana, a explosão toca sozinha) e Diário. Conferir se o XP/troféus aparecem no álbum na categoria 🗡️ Toba RPG e os avatares novos no 🧱 Personalizar. ⚙️ deve mostrar "Patch v2.23". Sem APK novo.

**Commit sugerido:** `v2.23 - Toba RPG no Perfil: ficha com boneco pixel art, 4 atributos e classe, boss da semana com explosao, cemiterio dos bosses e diario`

---

## v2.24 — 🚑 Home voltou a rolar

**Arquivos alterados:** `assets/portal.css`, `assets/portal-sync.js`, `assets/toba-common.js` (Patch v2.24), `sw.js` (toba-v79)

1. **Home rolando de novo:** desde a v2.22 a página inicial não rolava (puxar pra baixo sincronizava, mas a tela não mexia; nos módulos rolava normal). Culpa de uma linha do puxar-pra-baixo: `overscroll-behavior-y: contain` no body. Como o body do Toba tem `overflow-x: hidden`, ele vira uma caixa de rolar sem nada pra rolar, e o `contain` impedia a rolagem de passar pra página. A linha saiu (o gesto já segura a página sozinho no JS).
2. **Puxar pra baixo mais esperto:** só começa se a página tá mesmo no topo (olha a janela, o html, o body e qualquer caixa rolável embaixo do dedo), então rolar de volta pra cima nunca vira sincronizar sem querer.

**Dados:** "Nenhuma mudança no banco."

**Como testar:** na home (qualquer visão), rola pra baixo até o fim e volta pra cima. No topo, puxa pra baixo e solta: aparece "🔄 Sincronizando…". ⚙️ mostra "Patch v2.24".

Testado em Playwright com toque de verdade (CDP): antes a home ficava em 0 px; agora desce 416 px e volta, e o puxar no topo segue sincronizando.

**Commit sugerido:** `v2.24 - Home volta a rolar (overscroll-behavior no body travava a pagina desde a v2.22) e puxar pra baixo so no topo de verdade`

---

## v2.25 — 🗡️ Toba RPG: atributos com conta de RuneScape (99 = um ano de grind) e caminhada 🤖 automática fora

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/perfil-rpg.js`, `assets/perfil-rpg.css`, `assets/rpg-art.js`, `assets/toba-player.js`, `assets/toba-player.css`, `assets/perfil.js`, `assets/perfil.css`, `assets/amigos.js`, `assets/toba-common.js` (Patch v2.25), `docs/player.md`, `CLAUDE.md`

**Pedido do Rafa:** "já tô lvl 86 de vigor e nem tô fazendo academia direito; as caminhadas automáticas tão contando como exercício e isso é errado. RuneScape é 1 ano pro 99 e o Toba 2 meses? Aí não. Não é pra ser chato, é pra fazer sentido."

1. **99 = um ano inteiro de dia monstro**, igual RuneScape: os atributos agora valem a **forma dos últimos 365 dias** (antes somava a vida toda, e anos de passos importados do Samsung jogavam o Vigor lá pra cima). O começo sobe rápido e o fim é grind. Parou de vez? O atributo vai caindo devagar, igual perder o shape.
2. **🤖 Caminhada automática fora:** treino que o relógio gravou sozinho não conta como exercício no RPG (nem Força nem Vigor). Os passos dela continuam valendo nos passos, que é o que eles são.
3. **📏 Régua pessoal** (Rafa: "não tem como a matemática do RPG ser com as informações da própria pessoa?"): nada de número chutado. O "dia monstro" de cada atributo agora é bater **o teu próprio dia top**, tirado do teu histórico inteiro:
   - **🦵 Vigor:** teu **dia parado** = passos que 30% dos teus dias não passam (até ali é rotina e não conta) e teu **dia top** = passos que só 5% dos teus dias passam. Do parado ao top vale 3/4 do dia monstro; o outro 1/4 é km de treino de propósito até o teu treino top de km.
   - **💪 Força:** treino do tamanho do teu treino top (só 10% dos teus treinos passam) = dia monstro cheio; metade = metade.
   - **🧠 Sabedoria:** 1/3 é sono pela **tua meta de sono** do Raio-X (bateu = cheio, até 1 h a menos = metade), 2/3 são tarefas até o teu dia top de tarefas.
   - **💰 Ouro** já era teu: o ritmo do teu orçamento.
   - Pouco dado ainda (menos de 14 dias de relógio/tarefa, 8 de treino) = régua padrão até juntar. O ❔ de cada atributo mostra os teus números ("Teu dia parado: 7.100 passos").
4. **Teto natural:** passar do teu dia top não dá ponto extra. Um dia absurdo não pula 10 níveis.
5. **❔ de cada atributo** explica a conta nova (o que conta, o que não conta, quanto é o 99 e a forma de 365 dias).
6. **📖 Ficha de cada boss** (pedido do Rafa: "devia dar pra clicar no boss pra ver sobre ele, não só na semana que ele tá ativo"): toca em qualquer boss do bestiário, num túmulo do Cemitério ou no nome do boss da semana e abre a ficha dele: desenho, história, atributo, como mata, loot, quantas semanas apareceu, placar de vitórias e fugas, 1ª e última vitória e como morreu. Boss que tu nunca derrubou aparece de sombra, mas a ficha já conta como enfrentar.
7. **🎟️ Ficha lendária e ✨ boss DOURADO** (ideia do Rafa: "derrotei 10 kraken? ganho 1 ficha de kraken dourado"): cada 10 vitórias contra **o mesmo boss** dão 1 ficha lendária **dele** (aparece 🎟️ no bestiário e na ficha do boss). Na semana em que ele for o boss, o botão dourado aparece no card: gastou a ficha (com confirmação, não volta), ele vira **dourado** até domingo, com pixel art de ouro e **dobro de dificuldade** (dobro de reps, de passos acima de 5.000, de km ou de tarefas; o 💀 Lich pede a meta de sono inteira e 2 noites a mais; o 👺 Goblin pede os 7 dias no ritmo).
8. **Boss agora dá XP:** 100 XP por boss derrotado (o histórico conta) e **200 no dourado**. Aparece no "📜 De onde veio seu XP" como 🗡️ Bosses do RPG. A explosão do dourado é toda em ouro com "✨ BOSS DOURADO DERROTADO", e o túmulo dele fica dourado no Cemitério.
9. **Troféus novos:** ✨ Midas da porrada (1º dourado, título "✨ Midas da Porrada") e 🏛️ Tesouro dos bosses (5 dourados).
10. **🌈 Boss RGB PISCANTE** (ideia do Rafa: "a cada 10 boss dourado vc tem 1 BOSS RGB PISCANTE, multiplica por 3x e tem que fazer os 7 dias da semana"): cada 10 bosses **dourados** derrotados (de qualquer tipo; por boss seriam 100 vitórias de um bicho só, uns 11 anos) dão 1 🌈 ficha RGB, que vale no boss de qualquer semana. RGB = **triplo da meta e os 7 dias da semana**, falhou um dia ele foge. Boss pisca arco-íris em degraus (só na tela do RPG), explosão "🌈 BOSS RGB DERROTADO", túmulo arco-íris, **300 XP** e o troféu **🌈 BOSS RGB PISCANTE**, primeiro do nível novo **RGB Ultra Rara** (2.500 XP, medalha com borda que pisca arco-íris, título "🌈 Lenda RGB", avatar 🌈). No 🤝 Amigos aparece a contagem 🌈.
11. **Ficha só quando dá:** o botão da 🎟️ ou da 🌈 só aparece se o boss turbinado ainda dá pra matar nos dias que sobram da semana. Senão o Toba avisa pra guardar pra segunda.

**Dados:** campos novos opcionais `TOBA_PLAYER_DB.rpg.golden` e `TOBA_PLAYER_DB.rpg.rgb` = listas das segundas-feiras em que a ficha lendária / a ficha RGB foi gasta (`["AAAA-MM-DD"]`). Perfil e backups antigos sem ele continuam iguais. O resto é cálculo: as fichas ganhas, os bosses, o XP e os troféus saem do histórico.

**Como testar:** Perfil › RPG › Ficha: os níveis descem pra algo que faz sentido (o ❔ de cada atributo mostra a tua régua: dia parado e dia top). ❔ do 🦵 Vigor mostra "Não conta: 🤖 caminhada automática". ⚙️ = Patch v2.25.

**Commit sugerido:** `v2.25 - Toba RPG: atributos pela forma dos ultimos 365 dias (99 = um ano de grind), caminhada automatica do relogio fora do RPG`

### 🤖 Caminhada (autom.) do relógio entra sozinha já como automática (APK 3.8)

**Arquivos alterados:** `TobaHealth/js/relogio.js`, `TobaHealth/js/treino-raiox.js`, `TobaAndroid/app/auto/br/com/toba/app/SamsungReader.java`, `TobaAndroid/app/auto/br/com/toba/app/HealthReader.java`, `TobaAndroid/app/auto/br/com/toba/app/TobaBridge.java`, `TobaAndroid/app/build.gradle` (APK 3.8, versionCode 29), `docs/health.md`, `docs/android.md`

**Pedido do Rafa:** "se o watch manda o (autom.) na caminhada, pq o Toba não consegue já colocar no auto? É foda eu adicionar como exercício, depois entrar no exercício e marcar automático."

1. **Por que não pegava:** o Toba já procurava o "(autom.)" no título e a marca de "gravado sozinho" do Health Connect (v2.10), e mesmo assim tu tinha que marcar na mão: ou seja, o Samsung manda a caminhada automática pro Health Connect **sem nenhuma das duas**. O "(autom.)" fica só dentro do Samsung Health. O APK 3.8 pergunta direto pro Samsung Health (o mesmo SDK do 🗺️ mapa dos treinos) se cada treino foi detectado sozinho.
2. **Entra sozinho:** treino que o relógio detectou sozinho (últimos 30 dias, 3 min ou mais) vira treino no 🏋️ Treinos **sozinho, já 🤖 automático**, no 🔄/⌚ Sincronizar ou quando a home puxa o relógio. Não passa mais pela caixinha ⌚ Treinos do relógio. Aparece o aviso "🤖 1 treino automático do relógio entrou sozinho".
3. **Os que já existem:** treino que tu já tinha virado com ➕ e não marcou vira 🤖 sozinho na próxima puxada. O que tu marcou ou desmarcou na mão fica do jeito que tu deixou. Nada é apagado.
4. **Treino de verdade continua de verdade:** caminhada que tu começou no relógio (o Samsung diz "não foi automática") nunca vira 🤖, mesmo com título estranho. Treino ao vivo do Toba com ⌚ Completar com o relógio continua pegando o exercício primeiro.
5. **🩺 Diagnóstico** (⚙️ do Raio-X) mostra "🤖 treinos automáticos" na parte 📱 Direto do Samsung Health.
6. Junto com o 🗡️ RPG de cima: o 🤖 fica fora da Força e do Vigor; os passos continuam valendo.

**Dados:** campo novo opcional `watch.days[dia].ex[].sa` (1 = o Samsung diz que o relógio detectou sozinho, 0 = diz que não) e `workouts[].watch.sa`. Usa o `workouts[].auto` que já existia desde a v2.10. Banco e backups antigos continuam iguais.

**Como testar:** Sync Gradle, gerar o APK 3.8 assinado e instalar pelo KingInstaller. No Samsung Health a permissão Exercício pro Toba já tem que estar ligada (é a do mapa). Abre o 🏋️ Treinos › ⌚ Sincronizar: a caminhada (autom.) de hoje entra sozinha e some da caixinha; na lista do mês ela fica escondida no "🤖 automáticos · Mostrar". ⚙️ = APK 3.8 · Patch v2.25.

**Commit sugerido (junto do RPG):** `v2.25 - Toba RPG com regua pessoal, boss dourado e boss RGB + caminhada automatica do relogio entra sozinha como automatica (APK 3.8)`


## v2.26 — ⚔️ Quests do Toba RPG: 11 troféus novos

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/toba-player.js`, `assets/toba-common.js` (Patch v2.26), `docs/player.md`

**Pedido do Rafa:** "uma sessão de achievement Quests RPG com vários troféus massa pro Perfil; vê se não falta mais."

Os troféus entram na seção **🗡️ Toba RPG** do álbum, junto dos que já tinham. Tudo calculado do histórico (o passado conta):

1. **📅 7 de 7** (prata): bateu a meta do boss nos 7 dias da semana. **🗓️ Calendário de sangue** (lendária): 10 semanas assim.
2. **🔥 Ninguém foge** (ouro): 4 semanas seguidas com o boss no chão. **☄️ Trimestre do terror** (lendária, título "☄️ Terror dos Bosses"): 12 seguidas. Boss que fugiu ou semana sem boss zera a sequência.
3. **🧪 Meio caminho do 99** (ouro): um atributo no 50. **💎 Capa do 99** (lendária, título "💎 Capa do 99", avatar 💎): um atributo no 99.
4. **🛡️ Paladino de verdade** (ouro): os 4 atributos parelhos (até 3 níveis de diferença) e todos no 30+.
5. **👑 Quatro noventa e nove** (🌈 RGB, título "👑 Max Total"): os 4 atributos no 99 no mesmo dia.
6. **🏆 Bestiário de ouro** (lendária): cada tipo de boss derrotado na versão ✨ dourada.
7. **🖥️ Setup completo** (🌈 RGB): 3 bosses RGB. **🦄 Arco-íris completo** (🌈 RGB, secreta, avatar 🌠): todo tipo de boss no RGB.
8. **🌈 BOSS RGB PISCANTE** agora aparece no álbum com a dica (antes ficava ???), pra virar quest de verdade.

**Dados:** nada novo gravado. Os níveis dos atributos dia a dia são recalculados (janela de 365 dias andando).

**Como testar:** Perfil › álbum › 🗡️ Toba RPG: os troféus novos aparecem com a barrinha de progresso. ⚙️ = Patch v2.26.

### ❔ Explicação em tudo no Toba RPG

**Arquivos alterados:** `assets/perfil-rpg.js`, `assets/perfil-rpg.css`

**Pedido do Rafa:** "todo bom RPG precisa de explicação: ? nos bosses (normal, dourada, RGB), ? das classes, ? do leveling, grind, máximo por dia. Texto bonito, emote, Cloba mode."

1. **❔ em cada título** (botãozinho pixel do lado), cada um abre uma explicação com blocos e um item por linha:
   - **🎭 Classes** (do lado da classe na Ficha): por que TU é aquela classe agora, como ela é escolhida sozinha, desempate, as 6 classes com a regra de cada uma (Paladino e Aldeão inclusos), o sobrenome "do Asfalto" e a roupa que muda.
   - **⭐ Nível do herói** (do lado do NV/PODER): NV = o mesmo do Perfil, de onde vem o XP, XP de boss normal/✨/🌈, o que é o PODER e a diferença entre atributo e XP.
   - **📈 Grind dos atributos** (do lado de ATRIBUTOS): dia monstro na tua régua, 99 = um ano, a curva em números (NV 10 ≈ 15 dias monstro, NV 50 ≈ 145, NV 80 ≈ 274, NV 99 = 365), o máximo por dia de cada atributo e a forma de 365 dias.
   - **👹 Bosses da semana** (título novo no topo da aba Boss): como nasce, corações, fuga, Goblin da meia-noite, e os 3 modos ⚔️ normal, ✨ dourado e 🌈 RGB (como ganha a ficha, como usa, como é), mais as regras da casa.
   - **🏆 Cemitério** e **📖 Diário do Herói** (título novo no topo do Diário).
2. O ❔ Papo do Cloba geral e o ? de cada atributo continuam iguais.

**Como testar:** Perfil › RPG: toca em cada ? pequeno da Ficha, do Boss e do Diário.

### 🏅 Álbum de troféus repaginado (sanfona por app)

**Arquivos alterados:** `assets/perfil.js`, `assets/perfil.css`, `docs/player.md`, `CLAUDE.md` (chave `toba_perfil_album` na tabela)

**Pedido do Rafa:** "como o toba cresceu muito precisava ver os troféu do perfil, encolher eles por categoria, dar uma repaginada e não perder a essência".

1. **📒 Álbum do Toba** no topo das 🏅 Conquistas: % grandão do álbum, barra, bolinhas de raridade (bronze/prata/ouro/lendária com quantas pegou de cada; 🌈 RGB só aparece depois de pegar uma), **🆕 Últimas que caíram** (as 4 mais recentes) e **🎯 Na boca do gol** (as 4 trancadas mais perto de cair; secreta nunca entra).
2. **Filtro** 📒 Todas / 🎯 Quase lá (trancadas com 50%+, da mais perto pra mais longe) / ✅ Pegas / 🔒 Faltam, e botão **▾ Abrir tudo / ▴ Fechar tudo**.
3. As 19 categorias agora ficam **agrupadas por app** (🏋️ Toba Fit, 🫀 Toba Health, ✅ Toba Routine, 🍳 Toba Kitchen, 🏁 Toba Racing, 🌎 Toba Tourism, 🎮 Jogo & tropa), cada uma numa **sanfona fechadinha** com: ícone, pegas/total, barrinha e **🎯 Próximo: nome + %**. Categoria fechada 100% fica com borda dourada e "💯 Coleção completa. Nunca foi sorte." Abrindo: bolinhas de raridade da categoria e os mesmos tiles de sempre (medalha, ???, barrinha, toque abre o detalhe).
4. O Toba lembra quais sanfonas ficaram abertas e o filtro (`toba_perfil_album`, só deste aparelho, conveniência).
5. **Só visual:** a lista, a ordem, os ids, o XP e o % das conquistas são os mesmos de antes (`state.achievements` do `computePlayer`); Personalizar, Temporada, RPG, comparador do 🤝 Amigos e comemorações não mudaram. Os troféus novos do RPG (seção de cima) caem sozinhos na sanfona 🗡️ Toba RPG. Categoria nova sem app no `PROFILE_ALBUM_GROUPS` cai em "🧩 Outros".

**Dados:** nada do jogo gravado. Só a chave nova de tela `toba_perfil_album` (`{ open: [cat], filter }`, fora da nuvem).

**Como testar:** Perfil › 🏅 Conquistas: abre/fecha as sanfonas, sai e volta (lembra), troca o filtro, toca num troféu (abre o detalhe de sempre), confere que o "X/Y" do card de cima bate com o de antes.

**Commit sugerido:** `v2.26 - Quests do Toba RPG (11 trofeus novos) + explicacao em tudo no RPG + album de trofeus em sanfona por app`

## v2.27 — 🎨 Toba RPG: todo ❔ no estilo "clobado"

**Arquivos alterados:** `assets/perfil-rpg.js`, `assets/toba-common.js` (Patch v2.27)

**Pedido do Rafa:** "2 menus tão clobados bonitinhos e 2 parecem bloco de notas. Coloca todos assim, lembra que é um jogo: explicação boa, simples, mas temática."

1. **❔ de cada atributo** (💪 🦵 🧠 💰) agora em blocos com título pixel amarelo e divisória: 📥 DE ONDE VEM, 📏 TUA RÉGUA, 🏔️ GRIND e 📊 TEU ATRIBUTO AGORA.
2. **Ficha do boss** (toque no bestiário, túmulo ou nome): ⚔️ COMO MATA, 🎁 LOOT (normal, ✨ e 🌈), 🎟️ FICHAS, 📊 PLACAR e 🪦 COMO MORREU.
3. **🤡 Papo do Cloba** geral em blocos (O QUE É, FICHA, BOSS DA SEMANA, FICHAS, E MAIS), e 🏆 Cemitério e 📖 Diário também ganharam títulos de bloco.
4. Um helper só (`rpgHelpHtml`) monta todos os ❔: `["#", "TÍTULO"]` = bloco, `[rótulo, texto]` = um item por linha. ❔ novo do RPG = mesmo formato.

**Como testar:** Perfil › RPG: toca no ? de cada atributo e num boss do bestiário. ⚙️ = Patch v2.27.

**Commit sugerido:** `v2.27 - Toba RPG: todo popup de ajuda em blocos no estilo do jogo`

## v2.28 — ⭐ Toba RPG: atributo em estrelas (99 que um humano pega) + 🎵 trilha 8-bit + sem "do Asfalto"

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/perfil-rpg.js`, `assets/perfil-rpg.css`, `assets/toba-common.js` (Patch v2.28), `docs/player.md`, `CLAUDE.md`

**Pedido do Rafa:** "pro 99 tenho que ter dia monstro todo dia? Ninguém pega 99. Pra chegar no 99: 50% do ano monstro, 40% top e 10% ok. Explicar como funciona, mas não igual uma bíblia." + "o 'do Asfalto' não encaixou no RPG" + "dá pra tocar uma música de RPG épica 8 bits no menu do RPG?"

1. **⭐ Estrelas:** todo dia cada atributo ganha de 0 a 3 estrelas comparando com o **teu dia normal**: ⭐ ok (fez o normal), ⭐⭐ top (passou do normal), ⭐⭐⭐ monstro (dia de herói).
2. **99 = 876⭐ no último ano**, que é exatamente o formato do Rafa: metade do ano ⭐⭐⭐, 40% ⭐⭐ e 10% ⭐. Só ⭐⭐ o ano todo já dá nível 86; só ⭐ dá 51.
3. **Régua que não dispara:** o "dia normal" é a mediana da tua vida toda (recorde não aumenta a meta) e tem teto. 🦵 passos: ⭐ = teu normal, ⭐⭐ = +30%, ⭐⭐⭐ = +60%, nunca acima de 14 mil; bike/elíptico 1 km = 1.000 passos. 💪 treino: ⭐⭐ = teu treino normal, ⭐ = metade, ⭐⭐⭐ = 1,5×. 🧠 sono na meta = 2 + tarefas no normal = 2 (4 = ⭐⭐⭐). 💰 no ritmo = ⭐, sem passar do orçamento do dia = ⭐⭐, até metade dele = ⭐⭐⭐.
4. **Ficha:** o chip de cada atributo mostra as estrelas de hoje ("⭐⭐⭐ hoje"); o ❔ de cada atributo mostra os TEUS números em 3 blocos curtos (⭐ TEUS DIAS, 🏔️ PRO 99, 📊 AGORA). ❔ do grind e Papo do Cloba reescritos no mesmo jeito.
5. **Sem "do Asfalto":** a classe é só Bárbaro, Andarilho, Mago, Mercador, Paladino ou Aldeão (o nome do herói já usa o título escolhido no 🧱 Personalizar).
6. **🎵 Trilha "Tema da Taverna do Cloba"** (composição original, 8-bit épico em ré menor) toca enquanto a telona do RPG está aberta. Botão 🔊/🔇 do lado do Papo do Cloba (fica salvo). Para na explosão do boss (volta no "Pegar o loot"), ao sair do RPG e com o app em segundo plano. Desligar o som das comemorações no Perfil também cala a trilha.

**Dados:** campo novo opcional `toba_player_prefs.rpgMusic` (false = trilha desligada). Nada gravado nos bancos: as estrelas são calculadas. Os níveis dos atributos mudam (conta nova), os troféus já ganhos ficam.

**Como testar:** Perfil › RPG: a música começa (🔊/🔇 desliga), o ❔ do 🦵 Vigor mostra "⭐ Ok: X passos (teu dia normal)". A classe não tem mais "do Asfalto". ⚙️ = Patch v2.28.

**Commit sugerido:** `v2.28 - Toba RPG: atributos em estrelas (99 = metade do ano monstro), trilha 8-bit original e sem do Asfalto`

## v2.29 — 🗣️ Toba RPG: ❔ que gente entende + estrela na unidade de cada atributo

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/perfil-rpg.js`, `assets/perfil-rpg.css`, `assets/toba-common.js` (Patch v2.29), `docs/player.md`

**Pedido do Rafa:** "'Pro 99: 876⭐ no último ano: metade do ano ⭐⭐⭐, quase todo resto ⭐⭐' — eu quase tive um AVC lendo isso" + "tua média de passos é X, bater a média dá 2 estrelas, superar em 10% dá 3: a ideia é a pessoa ter um motivo pra superar as metas" + "explica usando o ponto da própria skill" + "não escreve tudo junto, humanos precisam de oxigênio durante a leitura".

1. **Régua nova, igual pra todo atributo:** ⭐ chegou perto (80% da tua média), ⭐⭐ bateu a média, ⭐⭐⭐ passou 10% da média. A média é do teu histórico inteiro, sem os 10% de dias mais baixos e mais altos (recorde não mexe nela).
   - 🦵 Vigor: passos por dia (bike/elíptico: 1 km = 1.000 passos).
   - 💪 Força: pontos de treino (1 repetição = 1, cada 100 kg levantados = 1).
   - 🧠 Sabedoria: ⭐ dormiu a meta OU fez a média de tarefas, ⭐⭐ os dois, ⭐⭐⭐ os dois + 1 tarefa a mais.
   - 💰 Ouro: só o dia contra o orçamento do dia. ⭐ até 20% acima, ⭐⭐ dentro, ⭐⭐⭐ 10% abaixo.
2. **❔ de cada atributo na unidade dele:** TUA MÉDIA (o número), COMO GANHA ESTRELA (os 3 degraus com número), 📅 HOJE (quanto tu fez e "Falta 400 passos pra ⭐⭐"), PRO 99 ("metade dos dias 8.800+ passos, quase todo o resto 8.000+") e TEU NÍVEL (a barrinha embaixo do nome = quanto falta pro próximo, igual barra de XP).
3. **Nada de número mágico na tela:** sumiram o 876⭐, os %, a curva e o "NV 10 ≈ X⭐".
4. **Respiro:** em todo ❔ do RPG (atributos, Papo do Cloba, classes, nível, grind, bosses, cemitério, diário e ficha do boss) o rótulo fica em cima, o texto embaixo, uma ideia por linha e mais espaço entre os blocos.

**Dados:** nada gravado. As estrelas são calculadas, então os níveis dos atributos mudam com a régua nova; troféus já ganhos ficam.

**Como testar:** Perfil › RPG › ❔ do 🦵 Vigor: "Passos por dia: 8.000", "⭐⭐ Bateu a média: 8.000 passos", "Hoje: 6.000 passos, Falta 400 passos pra ⭐". ⚙️ = Patch v2.29.

**Commit sugerido:** `v2.29 - Toba RPG: ajuda em linguagem de gente, estrela na unidade de cada atributo (media = 2, +10% = 3)`

## v2.30 — 🎒 Toba RPG: Mochila com 30 itens + ⚔️ Batalha do Loot + 🥊 Treinar

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/perfil-rpg.js`, `assets/perfil-rpg.css`, `assets/rpg-batalha.js` (NOVO), `assets/toba-player.js`, `Toba-Perfil.html`, `sw.js` (toba-v80), `assets/toba-common.js` (Patch v2.30), `docs/player.md`

**Pedido do Rafa:** "ter um inventário... as moedas pra transformar o boss em dourado e RGB, mas também outros itens: item lendário remove 1 vida do boss, item que tira 5% do boss de hoje... uns 30 itens" + "toda semana tem o loot que dropa 3 itens... pra dropar tem que ser algo legal, não só o baú: aparece o boss, teu boneco, o boss solta uns poder, aparecem uns lugar na tela pra clicar, clicou rápido deu crítico... ULTRA BATALHA" + "um 'Loot da semana' que não inicia a luta direto, tem a explicação e as animações" + "um 'Treinar' pra eu testar, no final loot de mentirinha".

1. **🎒 Aba Mochila** no RPG (Ficha / Boss / Mochila / Diário):
   - 🎁 Loot da semana (baú brilhando, "!" na aba quando tem baú pra abrir) e 🥊 Treinar.
   - 🎟️ Fichas: as fichas douradas de cada boss e a 🌈 RGB moram aqui também.
   - 30 itens em 4 raridades (⚪ comum, 🔵 raro, 🟣 épico, 🟡 lendário). Item que nunca dropou aparece como ❓.
   - Toca no item: o que faz, quantos tem, história do Cloba e ✨ Usar agora.
2. **Itens no boss da semana** (1 por dia):
   - Comuns: desafio de hoje 5% menor.
   - Raros: 10% a 15% menor (alguns valem hoje e amanhã).
   - Épicos: refaz ONTEM com desconto, desconto até domingo, desafio 20–25% menor ou +50% de XP.
   - Lendários: arranca 1 ❤️ do boss na hora (ou revive ontem).
   - O 👺 Goblin não aceita desconto: nele só lendário.
   - O dia com item mostra o ícone no calendário do boss e o desafio de hoje com desconto.
3. **⚔️ Batalha do Loot** (1 vez por semana):
   - Abertura com a explicação Cloba mode, o boneco x o boss animados e o baú no meio. Só começa no ⚔️ COMEÇAR A LUTA.
   - 3, 2, 1, LUTA! 6 ondas: o boss grita o golpe ("DRAGÃO usou BAFO DE SOFÁ!"), o poder voa até a tela e vira alvo.
   - Tocou com o círculo amarelo = 💥 CRÍTICO (dano dobrado, tela pisca). Combo aumenta o dano.
   - Deixou passar = o poder acerta o boneco, perde 1 ❤️, tela treme.
   - Nota S/A/B/C → baú treme 3 vezes, abre com raios e os itens saem um a um, com som por raridade.
   - 2 itens garantidos; o 3º só com combo perfeito. Fugir conta como nota C.
   - Itens de batalha (até 2 por luta): Band-aid/Escudo (+❤️), Banana/Cronômetro (alvos mais lentos), Lupa (crítico mais fácil), Trevo (1º item mais raro), Ímã (3º item garantido).
   - Trilha 8-bit ORIGINAL da batalha ("Porrada na Taverna", mi menor, 156 BPM) + efeitos. Saiu do app, a luta pausa.
4. **🥊 Treinar:** a mesma luta quando quiser, com faixa "LOOT DE MENTIRINHA 🤡" e nada vai pra mochila.
5. **8 troféus novos:** 🎁 Abriu o baú, 🎒 Mochila de aventureiro (10), 🎯 Combo perfeito, 🎖️ Nota S, 💥 Cem críticos, 🌟 Brilho lendário, 🗡️ Golpe de item, 📦 Colecionador da taverna (os 30).
6. **❔ novos:** 🎁 Loot, 🎟️ Fichas, 🎒 Itens e o bloco 🎒 MOCHILA no Papo do Cloba (uma ideia por linha).

**Dados:** `TOBA_PLAYER_DB.rpg.loot = { segunda: { date, grade, hits, crits, misses, total, ko, perfect, items } }` e `rpg.used = [{ id, date, monday }]`. A mochila é calculada (dropou − usou). Os ids dos itens nunca mudam. Treino não grava nada.

**Como testar:** Perfil › RPG › 🎒 Mochila › 🥊 Treinar (luta inteira + loot de mentirinha). Depois 🎁 Loot da semana: a luta de verdade, os itens caem na mochila. Toca num item comum › Usar: o dia de hoje no 👹 Boss ganha o ícone e o desafio cai 5%. ⚙️ = Patch v2.30.

**Commit sugerido:** `v2.30 - Toba RPG: mochila com 30 itens, batalha do loot semanal com critico e treino`

## v2.31 — 🌀 Toba RPG: entrada da luta com vinheta, transição e trilha nova "Fúria do Boss"

**Arquivos alterados:** `assets/rpg-batalha.js`, `assets/perfil-rpg.css`, `assets/toba-common.js` (Patch v2.31), `docs/player.md`

**Pedido do Rafa:** "a música do menu fica, a música que começa quando abre o menu da batalha fica. Falta o som de intro de batalha com a animação que muda a tela, e a música da batalha já vem engatada nela, estilo tenso, batalhuda".

1. **🎺 Vinheta de entrada** (composição original, 2,6 s, sem grave de "navio buzinando"): corrida rápida em pares de oitava subindo meio-tom a meio-tom, 4 pancadas de acorde com meio-tom de tensão e virada de caixa crescendo. A música da luta entra no tempo 1.
2. **🌀 Transição de tela** (animação original): 3 flashes, 14 faixas pixeladas fecham a tela de lados alternados, o boss aparece girando no meio com "⚔️ <BOSS> TE ENCAROU!" e fica encarando a vinheta inteira; as faixas abrem colado na música.
3. **⚔️ Trilha nova da luta, "Fúria do Boss"** (composição original): mi menor harmônico, 172 BPM, baixo martelando com meio-tom, bumbo quebrado e caixa. Engata colada no fim da vinheta, sem pausa.
4. O resto fica igual: a música da Taverna no menu e a da tela de abertura do loot. Vale no 🎁 Loot da semana e no 🥊 Treinar. O relógio da luta só começa depois da transição.

**Dados:** nada novo.

**Como testar:** Perfil › RPG › 🎒 Mochila › 🥊 Treinar › ⚔️ COMEÇAR A LUTA: flash, faixas, boss encarando, vinheta e a música nova entrando junto do 3, 2, 1. ⚙️ = Patch v2.31.

**Commit sugerido:** `v2.31 - Toba RPG: vinheta e transicao de entrada da luta + trilha nova Furia do Boss`

## v2.32 — ☠️ Toba RPG: luta mais difícil, ULTIMATE do boss, efeito nos golpes e saída da luta

**Arquivos alterados:** `assets/rpg-batalha.js`, `assets/perfil-rpg.css`, `assets/toba-common.js` (Patch v2.32), `docs/player.md`

**Pedido do Rafa:** "acertei tudo crítico, dificulta: 1ª onda 3 hits, 2ª 3 mais rápido, 3ª 4 mais rápido, 4ª 5 mais mais rápido, a 6ª é a ULTIMATE SKILL do boss com 6 hits e animação foda. Animações na batalha, na entrada e na saída, efeito nas skills, PEW PEW PEW".

1. **📈 Luta mais difícil:** ondas de 3, 3, 4, 5, 5 e 6 alvos. Cada onda fecha o círculo mais rápido (1,3 s até 0,64 s) e solta os alvos mais colados. Crítico só no começo do círculo (32%, era 42%). Boss com 400 de vida (era 320): só acerto normal não derruba, tem que meter crítico.
2. **☠️ ULTIMATE do boss (6ª onda):** tela escurece, energia é sugada pro boss, ele cresce brilhando e grita o nome da ultimate (Goblin: "Black Friday do Abismo", Lich: "Madrugada Sem Fim" etc.), tremida, chuva de poder e 6 tiros roxos no mais rápido.
3. **✨ Efeito em cada golpe:** cada golpe do boss tem sua cor e animação (chuva, raio ou redemoinho), cada tiro faz PEW, cada toque tem corte (dourado em X no crítico), e o boss explode em pedaços no K.O.
4. **🚪 Saída da luta:** faixas fecham a tela com "🏆 VITÓRIA!" + fanfarra (ou "💨 FUGIU..." / "😵 DERROTA..." em cinza) e abrem no baú.
5. A explicação antes da luta fala da ☠️ 6ª onda.
6. Teste com robôs: tocando na hora = S; reflexo humano rápido sem errar = A; tocando tarde sem errar = B (boss sobra); errando muito = C.

**Dados:** nada novo.

**Como testar:** Perfil › RPG › 🎒 Mochila › 🥊 Treinar › ⚔️ COMEÇAR A LUTA. Na 6ª onda, a ULTIMATE. No fim, VITÓRIA e o baú. ⚙️ = Patch v2.32.

**Commit sugerido:** `v2.32 - Toba RPG: luta mais dificil com ULTIMATE do boss, efeito nos golpes, pew pew e saida da luta`

## v2.33 — 🎲 Toba RPG: loot rate no ❔ do Loot da semana

**Arquivos alterados:** `assets/perfil-rpg.js`, `assets/perfil-rpg.css`, `assets/toba-common.js` (Patch v2.33), `docs/player.md`

**Pedido do Rafa:** "no ? do loot tem como colocar o loot rate de cada categoria? sempre gostei disso nos jogos".

1. **🎲 LOOT RATE** no ❔ do 🎁 Loot da semana: tabela de drop estilo jogo, nota S/A/B/C nas linhas e Comum/Raro/Épico/Lendário nas colunas (cada uma na cor da raridade), lida direto de `RPG_DROP_ODDS` (mudou a chance, a tabela muda junto).
2. Embaixo, uma linha por ideia: como ler a tabela, 3º item nunca vem comum, 🍀 Trevo sobe 1 raridade do 1º item.

**Dados:** nada novo.

**Como testar:** Perfil › RPG › 🎒 Mochila › ❔ do 🎁 Loot da semana. ⚙️ = Patch v2.33.

**Commit sugerido:** `v2.33 - Toba RPG: loot rate de cada raridade no ? do loot`

---

## v2.33 (parte 2) — 🥛 Sorvetes com leite em pó

**Arquivos alterados:** `TobaKitchen/js/sorvetes.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/css/kitchen-base.css`, `sw.js` (toba-v81, vale pras duas partes da v2.33), `docs/kitchen.md`.

**Pedido do Rafa:** não usa 1 litro de leite na semana e não quer jogar fora: opção de leite em pó nos sorvetes, ajustando as receitas (e mais cremoso com menos água).

1. **🥛 Meu leite** no chip 🍦 Sorvetes, na receita aberta (em cima dos ingredientes) e no 🌀 Guia da Ninja: **🥛 Leite líquido**, **🥄 Leite em pó** (1¼ colher de sopa + 90 ml de água pra cada 100 ml de leite, igual leite pronto) ou **🍦 Em pó cremoso** (1¾ colher + 80 ml de água: menos água, base mais grossa, sorvete mais cremoso e com mais proteína). Fica salvo.
2. Ligado, **toda receita troca o leite desnatado por água + leite em pó** (marcados "🥛 no lugar do leite"), já somando com o pó que a receita tinha, e refaz kcal, proteína, a régua da linha MAX, a lista de compras (vai leite em pó, não caixinha) e o passo a passo ("dissolve o pó na água gelada primeiro", Re-spin com água).
3. Exemplo, Baunilha no pote de 470 ml: líquido 257 kcal / 37 g; em pó 267 kcal / 38 g; em pó cremoso 311 kcal / 42 g.

**Dados:** campo novo opcional `iceMilk` no `TOBA_KITCHEN_DB` (ausente = leite líquido). As receitas e os teus potes continuam gravados com leite líquido; a troca é só na hora de mostrar e contar, então dá pra ir e voltar sem perder nada.

**Como testar:** Kitchen → 🍦 Sorvetes → 🥛 Meu leite → 🍦 Em pó cremoso → abrir a Baunilha: água + leite em pó no lugar do leite e contas novas. 🛒 Ingredientes na lista → vai leite em pó. Voltar pra 🥛 Leite líquido → tudo como antes.

**Commit sugerido (as duas partes juntas):** `v2.33 - Toba RPG: loot rate no ? do loot + Sorvetes com leite em po`

---

## v2.33 (parte 3) — 🧩 Widgets da home sem espaço sobrando

**Arquivos alterados:** `assets/portal.css` (bloco v2.33 no fim). O `sw.js` (toba-v81) da parte 2 já leva o CSS novo pro celular.

**Pedido do Rafa** (print ao vivo): "já completei as tasks e fica o espaço vazio ali? e que que é esse espaço vazio do Health? o Screen Time acima da hora também tem um espacito. Pra que tanto espaço, Cloba? Seu espaçudo".

1. **Altura do conteúdo:** a linha dos widgets cresce com o que tem dentro (mínimo 132px) e o tamanho **Grandão** não trava mais em 2 linhas. ✅ Tarefas de hoje, 🩻 Raio-X do dia e 🛒 Lista de compras ficam do tamanho certo, sem buraco embaixo.
2. **📱 Tempo de tela:** o "3h19" sobe pra logo abaixo do título (antes ficava grudado embaixo, com um vão em cima). Mesmo jeito na semana dos 👟 Passos.
3. A prévia da galeria do ＋ Widget fica do mesmo tamanho que vai ficar na home.

**Como testar:** ✅ Tarefas de hoje Grandão: marca as tarefas e o card encolhe junto. 🩻 Raio-X do dia sem vão entre os chips (bpm, O₂, km) e o "Faltam X passos". 📱 Tempo de tela com o número logo abaixo do título.

**Commit sugerido (as três partes juntas):** `v2.33 - Toba RPG: loot rate no ? do loot + Sorvetes com leite em po + widgets da home sem espaco sobrando`

## v2.34 — 🚘 Toba Auto: carango desenhado no chão (estilo Waze), seta de volta e rota sempre azul

**O que o Rafa viu no carro (v2.22):** a rota passava POR CIMA do carrinho 3D, ele sumia atrás dos prédios, visto de trás parecia uma caixa, escolher a ➤ Seta clássica não voltava pra seta (o carro forçava o 🚗) e o texto do 🎨 dizia que a cor pintava a rota, mas no carro só pintava o carango.

**O que mudou:**
1. **Carango vira figurinha vista de cima**, desenhada no próprio auto-map.js (carro, táxi com placa, viatura com giroflex, picape com caçamba, F1, motoca, busão, tartaruga, foguete com fogo, OVNI, fantasma), com contorno branco igual à seta. Fica na mesma camada da seta, então **sempre por cima da rota e dos prédios**. Saiu o modelo 3D do carro (o `drive-models.js` não carrega mais na tela do carro).
2. **➤ Seta clássica = seta de verdade** no carro, na cor do 🎨.
3. **Rota do carro sempre azul**, com trânsito amarelo/vermelho/vinho (como já era). A cor do 🎨 só pinta o carango/seta.
4. 🎨 do Toba Drive no celular: título virou "🎨 Cor do carango (no celular pinta a rota também; no Android Auto a rota fica sempre azul)".

**Sem APK novo.** sw `toba-v82`, Patch v2.34.

**Como testar:** DHU ou carro › Simular: com a Seta clássica aparece a seta; troca pra Busão/Viatura no 🎨 do celular e o carro troca na hora, sem rota por cima e sem sumir atrás de prédio.

**Commit sugerido:** `v2.34 - Toba Auto: carango desenhado no chao estilo Waze (sem 3D), seta classica volta, rota sempre azul`

## v2.35 — 🏁 Toba Auto: velocímetro 10% maior

**Pedido do Rafa** (depois de dirigir com a v2.34): "dá pra aumentar uns 10% do velocímetro".

**O que mudou** (`TobaRacing/TobaDrive/css/auto-map.css`, só a tela do carro): velocímetro e placa do limite 10% maiores. Bolinha 88 → 97 px, número 40 → 44 px (HUD limpo 48 → 53, skins de ponteiro 28 → 31), placa 48 → 53 px. Na tela dividida (< 620 px) a bolinha vai de 80 → 88 px. Skins, ponteiro e risquinho do limite iguais.

**Sem APK novo.** sw `toba-v83`, Patch v2.35.

**Commit sugerido:** `v2.35 - Toba Auto: velocimetro 10% maior + Toba RPG: zona de combate, voltar nao derruba a luta e boss cai na ULTIMATE`

## v2.35 (parte 2) — ⚔️ Toba RPG: zona de combate, voltar sem querer e boss que cai na ULTIMATE

**Arquivos alterados:** `assets/rpg-batalha.js`, `assets/perfil-rpg.js`, `assets/perfil-rpg.css`, `assets/perfil.js`, `docs/player.md` (versão e sw já subidos na parte 1)

**Pedidos do Rafa:** "quando clico na esquerda da tela pra clicar no poder ele entende como voltar, pisca a tela anterior e volta no boss"; "limitar os poder a aparecer no centro da tela, meus dedos não têm 20 cm, tipo uma arena"; "pra matar tem que ser tudo crítico? não tô conseguindo matar... não é matar com folga, mas mata: tem que chegar no ultimate sempre em toda luta".

1. **⚔️ Zona de combate:** os alvos só nascem numa faixa no meio da tela (30% a 66% da altura da arena) e a ~88 px das bordas. A zona aparece desenhada (moldura tracejada dourada que pisca vermelho na ULTIMATE). Dá pra jogar com uma mão e a borda (onde mora o gesto de voltar do Android) fica livre.
2. **🔙 Voltar sem querer não derruba a luta:** a batalha ganha um passo no histórico. Durante a luta (e na entrada e na saída) o voltar do celular é ignorado. Na tela de abertura e no baú, o voltar fecha só a batalha e deixa o RPG aberto. Pra sair da luta continua o botão 🏳️.
3. **🛡️ Boss segura no osso até a ULTIMATE:** vida 300 (era 400) e crítico 20 (era 22). Antes da 6ª onda ele nunca passa de 20% da vida ("🛡️ SEGUROU NO OSSO PRA ULTIMATE!", barra com escudo dourado); a ULTIMATE sempre acontece e é nela que ele cai.
4. Robôs: tocando no instante = S (cai na ULTIMATE); acertando tudo sem nenhum crítico = A (cai no 4º alvo da ULTIMATE); reflexo humano com alguns críticos = A; 3 erros e zero crítico = B (sobra 52 de vida). Mata, mas não de graça.
5. ❔ da abertura da luta e do 🎁 Loot: zona de combate, 🛡️ vida do boss ("só cai na 6ª onda, acertando tudo nem precisa de crítico"), pra que serve o crítico e o 🔥 combo.

**Como testar:** Perfil › RPG › 🎒 Mochila › 🥊 Treinar. A zona aparece, o voltar do celular no meio da luta não faz nada, a barra do boss trava com 🛡️ e ele cai na ULTIMATE.

## v2.36 — Commit com vários patches · APK 3.9 (versionCode 30)

### 🏁 Toba Auto: tela de chegada nova (sem velocímetro pulando pro meio)

**O BO (Rafa):** no fim da viagem a tela do carro ficava doida: o velocímetro ia pro meio e aparecia o cartão "🏁 Chegou! Nunca foi sorte". Era o cartão NATIVO do Android Auto: ele ocupa a esquerda e o Auto encolhe a área livre do mapa, então tudo que mora no canto foi empurrado.

**O que mudou:**
1. **Java (APK 3.9):** com o mapa 3D, a chegada não mostra mais o cartão nativo (`HomeScreen.idleMessage`). O `NavEngine` manda pra página um resumo da chegada (`hud.arrive`: piada, km, minutos, 😇 Pé de anjo, destino), com a **mesma piada que o Cloba fala**.
2. **Tela de chegada nossa** (`auto-map.js` `amRenderArrive`, `auto-map.css`, `TobaDrive-Auto.html`): cartão grande "🏁 CHEGOU!" entrando com pulo e bandeira balançando, "em Casa", a piada do Cloba e o resumo (🛣️ km, ⏱️ min, 😇 Pé de anjo, 🧪 Simulado).
3. **Festinha sorteada** (nunca repete a anterior): 🎉 chuva de confete, 🎆 fogos, 🤡 Cloba dançando com 🎶. Viagem 😇 Pé de anjo ganha sempre o **🏆 MAX TOBASTEN** com troféu pulando e 🍾 espirrando ouro.
4. **Celular frio:** toda animação acaba sozinha em ~4,5 s; o cartão fica parado até o carro voltar pro normal (20 s) ou começar outra rota. O velocímetro fica no canto dele o tempo todo.
5. Tela dividida com o Spotify: cartão compacto (sem a linha do destino) pra não cobrir o velocímetro.

**APK velho (3.8 ou antes)** não manda o resumo: continua com o cartão nativo, nada quebra.

**Instalar:** Android Studio › Sync Gradle › Generate Signed APK (release) › conferir `output-metadata.json` (versionCode 30, versionName 3.9) › copiar pro celular e instalar **pelo KingInstaller** (senão o Auto esconde o Toba).

**Como testar:** DHU ou carro › Simular até o fim: aparece o cartão CHEGOU! com a piada que o Cloba falou, a festinha some em uns 4 s, o velocímetro não sai do canto e em 20 s o cartão some.

**Commit sugerido:** `v2.36 - Toba Auto: tela de chegada nova (CHEGOU, piada, resumo e festinha) sem o cartao nativo empurrar o velocimetro, APK 3.9`

## v2.37 — 🦵 Toba RPG: Vigor mais duro e sem esteira

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/perfil-rpg.js`, `assets/toba-common.js` (Patch v2.37), `sw.js` (toba-v85), `docs/player.md`

**Pedido do Rafa:** "tô achando que o vigor não tá tirando os 5k de passo mínimo, já tô lvl 78"; "se tirar 4k?"; "tem que dar pra atingir... meu medo é ter que subir a média 25% toda semana durante 1 ano pra pegar 99".

1. **Os primeiros 4.000 passos do dia não contam** no Vigor (é andar pela casa). Bike e elíptico contam inteiros (1 km = 1.000 passos).
2. **Régua do mês travada:** o "dia normal" é a MEDIANA do que passou de 4 mil, de todo o histórico de ANTES do mês. Só muda no dia 1. Cada dia ganha estrela pela régua do mês dele, então estrela ganha nunca some (melhorar não tira estrela de dia antigo).
3. **Estrelas mais duras:** ⭐ 90% do normal · ⭐⭐ +10% · ⭐⭐⭐ +25% (sempre do que passa de 4 mil).
4. **Sem esteira:** simulado 1 ano: andando igual ao teu normal ≈ nível 64; 25% a mais que o ano anterior ≈ 80; 50% a mais ≈ 91. O 99 pede mudar de vida, mas dá pra chegar porque a régua vem do passado e anda devagar.
5. ❔ do Vigor reescrito (como conta, régua do mês, estrelas em passos, hoje, pro 99) e o ❔ "Como o atributo sobe" avisa que o Vigor é mais duro. Força, Sabedoria e Ouro não mudaram.

**Dados:** nada novo (tudo calculado).

**Como testar:** Perfil › RPG › ❔ do 🦵 Vigor. O nível do Vigor deve cair um pouco. ⚙️ = Patch v2.37.

**Commit sugerido:** `v2.37 - Toba RPG: Vigor sem os primeiros 4 mil passos, regua do mes travada e estrelas mais duras`

## v2.38 — ✏ Toba Drive: limite por trecho no mapinha, radar com sentido e filtro do 80 · APK 4.0 (versionCode 31)

**Arquivos alterados:** `TobaRacing/TobaDrive/js/drive-fixmap.js` (NOVO), `TobaRacing/TobaDrive/js/drive.js`, `drive-metrics.js`, `drive-core.js`, `drive-radar.js`, `drive-game.js`, `auto-map.js`, `TobaRacing/TobaDrive/TobaDrive.html`, `css/drive.css`, `css/auto-map.css`, `TobaAndroid/app/auto/br/com/toba/auto/LimitMatch.java`, `Route.java`, `NavEngine.java`, `AutoStore.java` (comentário), `TobaAndroid/app/build.gradle` (4.0 / 31), `assets/toba-common.js` (Patch v2.38 + correção com trecho pro carro), `sw.js` (toba-v86 + drive-fixmap.js no PRECACHE), `docs/drive.md`, `docs/android.md`

**Pedido do Rafa:** Sherlock Clobhomes na Rua Jorge Valim (placa de verdade: 20 no começo, 30 no fim; o Toba mostrava 30→20→80→20). "quando eu marco uma rua... fico sem saber o que to alterando"; "tipo se eu marcar tem o mapinha la com o trecho?"; "refazer o do radar tbm, ter o sentido que tava andando... mostrar aonde foi marcado".

**O que achamos:** o culpado é a TomTom (manda 30 | 80 | 20 | 30 | 20 | 30 na rua; o 80 é um pedaço de uns 180 m na esquina). O OpenStreetMap nem tem limite lá e está desligado desde a v2.15. A HERE também serrilha 20/30: descartada.

1. **Filtro do "80":** pedaço da TomTom com 60+ em menos de 300 m, espremido entre ruas de até 40, vira o vizinho; pedacinho de menos de 40 m entre dois iguais vira o vizinho. No celular e no Auto. Tua ✏ correção nunca é filtrada.
2. **Letrinha na placa:** ✏ (laranja) = tua correção, T = TomTom. No velocímetro do celular e no Android Auto (APK 4.0).
3. **✏ Limite por trecho no mapinha:** tocou no velocímetro e escolheu o número? Abre um mapa com o trecho em roxo, do carro até onde a rua muda. ▶ e ■ arrastam pela rua de verdade, cinza com plaquinhas = o que a TomTom dizia, "Antes: 30 → 80 → 20" e ⇄ Vale nos dois sentidos. Vale em qualquer rota que passar por cima, aqui e no Auto.
4. **✏ Minhas correções:** mapão com todas (toca no roxo pra editar), desenhinho do trecho em cada linha, ✏ abre o mapinha pra mexer, e **✏ Marcar no mapa** pra corrigir de casa (dá zoom, toca no começo e no fim, o app traça pela rua).
5. **📍 Marcados no carro:** mapinha com o lugar marcado, a seta do teu sentido e os radares numerados com o sentido deles (🔴 teu, ⚪ outro, ⇄ os dois). Botões 📸 Tem, no meu sentido ➜ / ⇄ Tem, nos dois / 🚫 Não tem nada; tocar num 📸 do mapa deixa dizer que ele não existe. O número do limite abre o mapinha já com a rua da frente (o Auto 4.0 manda o pedaço da rota junto do 📍).
6. **Radar ⇄:** marcação de radar pode valer nos dois sentidos (também na folha do velocímetro).

**Dados:** `TOBA_DRIVE_DB.limitFixes[]` ganha `path`, `len`, `both`, `endStreet` (opcionais); `radarFixes[]` ganha `both`; `reports[]` ganha `ahead`. Correção velha (só ponto) segue valendo igual. APK velho ignora os campos novos.

**Como testar:** Toba Drive › ⚙ › ✏ Minhas correções › ✏ Marcar no mapa: marca a Jorge Valim (▶ no começo, ■ onde vira 30), 20, Salvar; repete com 30 no resto. Navega por lá: placa com ✏ e sem o 80. 📍 no carro e abre "Marcados no carro". APK: Sync Gradle, gerar o APK 4.0 assinado e instalar pelo **KingInstaller**; no Auto a placa ganha ✏/T. ⚙️ = APK 4.0 · Patch v2.38.

**Commit sugerido:** `v2.38 - Toba Drive: ✏ limite por trecho no mapinha, radar com sentido, filtro do 80 da TomTom e letrinha ✏/T, APK 4.0`

## v2.39 — 🛠️ Toba Drive: Correções e Customizações, carro sem abrir o mapa sozinho e placa do Auto do lado do velocímetro

**Arquivos alterados:** `TobaRacing/TobaDrive/js/drive-tools.js` (NOVO), `TobaRacing/TobaDrive/js/drive.js`, `drive-game.js`, `auto-map.js`, `TobaRacing/TobaDrive/TobaDrive.html`, `css/drive.css`, `css/auto-map.css`, `assets/toba-common.js` (Patch v2.39), `sw.js` (toba-v87 + drive-tools.js no PRECACHE), `docs/drive.md`, `docs/android.md`

**Pedido do Rafa:** tirar o T da placa; no Auto a placa ficava por cima do velocímetro ("o layout de antes tava perfeito, era só pra não ficar em cima do velocímetro"); com o celular no carro, abrir o Toba Drive não pode abrir o mapa com a rota do carro sozinho; e um lugar só pras correções e customizações, fácil de usar parado no farol.

1. **Placa sem o T:** a letrinha T (TomTom) saiu do velocímetro do celular e do Auto. O ✏ laranja da tua correção continua.
2. **Auto: placa do lado direito do velocímetro**, sem encostar no aro. O resto do layout ficou igual (velocímetro embaixo à esquerda, rua no meio, chegada embaixo à direita). Testado em tela em pé, deitada e dividida com o Spotify.
3. **Celular no carro não abre mais o mapa sozinho:** com o Auto navegando, o Toba Drive abre na tela normal com o cartão 🚘 "O carro tá navegando pra X", com **🛠️ Correções e Customizações** e **🧭 Acompanhar aqui** (o jeito antigo, só se tu tocar).
4. **🛠️ Correções e Customizações** (botão grande na tela do Drive, no cartão 🚘 e na ⚙): 4 quadradões
   - 🎨 **Carango e velocímetro**
   - ✏ **Limites** (Minhas correções e o mapinha de trecho)
   - 📸 **Radares no mapa** (NOVO): toca num 📸 pra dizer que não existe, toca num lugar vazio pra marcar um radar novo e escolhe o lado com as setas (ou ⇄ os dois). 🚫 que tu marcou dá pra desfazer.
   - 📍 **Marcados no carro**, com a lista embaixo
   Tudo vale aqui e no 🚘 Android Auto.
5. **Carangos novos no Auto** (Rafa: "parece uma sulfite amassada"): todos redesenhados com cara de 3D. Agora têm sombra no chão, lataria com degradê e reflexo no vidro. Também ganharam pneu, retrovisor, farol e lanterna acesos, o luminoso TÁXI e o giroflex aceso. Têm contorno branco com brilho pra não ficar apagado na tela do carro (pedido do Rafa) e são desenhados em 2x, mais nítidos.

**Dados:** nada novo (radar usa o mesmo `radarFixes`).

**Sem APK novo.**

**Como testar:** com o Auto navegando, abre o Toba Drive no celular: não vai pro mapa, aparece o cartão 🚘. Troca o carango no 🎨 e confere no DHU. 🛠️ › 📸 Radares: toca num radar › 🚫; toca no vazio › seta › 📸. No carro: placa do lado direito da bolinha, sem tampar o velocímetro e sem T. ⚙️ = Patch v2.39.

**Commit sugerido:** `v2.39 - Toba Drive: Correcoes e Customizacoes (radares no mapa), celular nao abre a rota do carro sozinho, placa do Auto do lado do velocimetro e sem o T, carangos novos com cara de 3D`

## v2.40 — 🏁 Toba Racing repaginado: hub com Raio-X do mês e estatísticas + Combustível com Raio-X, gráficos e as datas do gasto do mês

**Arquivos novos/alterados:** `TobaRacing/js/racing-stats.js` (NOVO), `TobaRacing/js/racing-hub.js` (NOVO), `TobaRacing/TobaRacing-Index.html`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/js/combustivel.js`, `TobaRacing/js/racing-metrics.js`, `TobaRacing/css/racing-base.css`, `TobaRacing/TobaDrive/js/drive-tools.js`, `sw.js` (toba-v88 + racing-stats.js e racing-hub.js no PRECACHE), `assets/toba-common.js` (Patch v2.40), `docs/racing.md`, `docs/drive.md`

**Pedido do Rafa:** "gostei de tudo, faz um revamp lá, estatística com combustível, TUDOOO"; "repaginar o hub do combustível também, gráficos, clicar no gasto do mês aparecer as datas que abasteceu (média 1 abastecimento a cada XX dias)" e "RAIO-X DOS COMBUSTÍVEL TAMBÉM". Inspiração: o Raio-X do Health.

**🏁 Hub do Racing**
1. **🩻 Raio-X do mês** (no topo): km, viagens, tempo ao volante, média, tempo no trânsito, combustível, km/l e radares, cada um contra o mês passado (no mês de agora, até o mesmo dia). ▲▼ verde = melhorou, vermelho = piorou. ‹ › anda pelos meses. Embaixo: quanto as viagens do Toba custaram de combustível e a frase do Cloba.
2. **🛠️ Correções e Customizações** virou card fixo: 🎨 Carango, ✏ Limites, 📸 Radares e 📍 Do carro abrem direto a ferramenta no Toba Drive.
3. **📊 Análises** (30 dias, 90 dias ou Tudo):
   - 🚦 **Trânsito**: tempo perdido, quanto da viagem é trânsito por horário de saída (barrinhas), pior e melhor horário, pior dia e a pior viagem.
   - 🏆 **Top rotas**: os 5 destinos mais repetidos com tempo médio; tocar abre recorde, pior vez, melhor e pior dia da semana, custo de cada ida e 🧭 Ir de novo.
   - 📸 **Radares e limites**: radares passados, % de viagem limpa, correções ✏, radares 🚫/📸 e a rua que mais pega.
   - 💸 **Custo por km**: R$ por km do combustível vezes os km das viagens, o ritmo por mês e quanto custa um tanque cheio.
   - 🔥 **Sequência e conquistas**: semanas seguidas com o carro na rua, recorde e as 3 conquistas da 🏁 Pista mais perto de destravar (álbum e XP do Perfil, junto do 🗡️ Toba RPG).
4. **❔ em cada bloco**: uma ideia por linha explicando a conta.

**⛽ Combustível**
5. **📅 Gasto no mês e ⏱️ Ritmo tocáveis**: abrem as paradas do mês com data, dia da semana e quantos dias depois da anterior, o "1 abastecimento a cada X dias" do mês e geral (últimas 10 paradas), a próxima prevista e o intervalo mais curto e mais longo. ‹ › troca o mês; tocar na parada abre pra editar.
6. **🩻 Raio-X do combustível**: gasto, litros, paradas, preço médio do litro, km/l, R$ por km e km rodados contra o mês passado, com a frase do Cloba e ❔.
7. **📈 Gráficos com abas**: 🏁 km/l por tanque, 💸 gasto por mês (12 meses, com a média) e 💲 preço do litro (últimos 20; laranja = gasolina, verde = etanol).
8. Quadradinhos novos: ⏱️ Ritmo e 🏆 Melhor tanque.

**Dados:** nada novo (tudo calculado, só leitura).

**Como testar:** abre o 🏁 Toba Racing: Raio-X no topo (hoje, dia 1, ele abre em novembro), ‹ › troca o mês, toca numa rota do 🏆, troca 30 dias / 90 dias / Tudo, toca no 📸 do 🛠️ (abre o Toba Drive já no mapa dos radares). No ⛽ Combustível toca no 📅 Gasto no mês e troca as abas do 📈. Testado em 360 e 384 px. ⚙️ = Patch v2.40.

**Commit sugerido:** `v2.40 - Toba Racing repaginado: hub com Raio-X do mes, transito, top rotas, radares, custo por km e sequencia + Combustivel com Raio-X, graficos e datas do gasto do mes`

## v2.41 — 🔎 Toba RPG: a conta de cada dia do boss + 15 itens de 🔥 desafio

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/perfil-rpg.js`, `assets/perfil-rpg.css`, `assets/rpg-batalha.js`, `assets/toba-player.js`, `assets/toba-common.js` (Patch v2.41), `sw.js` (toba-v89), `docs/player.md`

**Pedidos do Rafa:** "dava pra clicar no dia da semana pra ver o status do dia, mostrar a matemática e de onde vem" (ele não entendia por que o Kraken mostrava 3,1 se tinha andado 7 km) e "15 itens que diminuem o boss e 15 que aumentam e dão bônus extra: aumenta 30% do desafio diário, cumpriu? pode batalhar mais uma vez".

1. **🔎 Toca no dia da semana do boss** (todos os 6 bosses): abre "📅 SEG 30/11" com meta do dia, teu valor, resultado, itens do dia e "🧮 De onde vem". Kraken: km do relógio x km de treino (caminhada + bike/elíptico), vale o MAIOR, um não soma no outro, bike só ajuda somando com caminhada de treino, caminhada 🤖 não conta. Dragão: passos (bike não conta). Golem: repetições. Lich: sono da noite. Hidra: tarefas. Goblin: gasto x ritmo do orçamento. Embaixo dos dias: "🔎 Toca num dia pra ver a conta".
2. **🔥 15 itens de desafio** (os de desconto já eram 18): deixam o desafio de HOJE de 15% a 50% MAIOR. Bateu? Prêmio: ❤️ golpe que vale 2 ou 3 corações, ⚔️ +1 Batalha do Loot na semana, ou ✨ +25% a +100% de XP se o boss cair. 4 comuns, 5 raros, 4 épicos, 2 lendários (Coroa do Rei Teimoso e Meteoro na Mochila: +50%, prêmio duplo). Não vale no Goblin. Tem que usar ANTES de bater o dia.
3. **⚔️ Luta extra:** as lutas extras gravam em `rpg.loot["segunda#2"]`, `"#3"`... (normalizador aceita). A Mochila mostra "🔥 Luta extra liberada!" e o botão volta.
4. ❔ dos itens com o bloco 🔥 ITENS DE DESAFIO, ❔ do loot e a abertura da luta falam da luta extra. Troféu Colecionador agora pede TODOS os itens (45).

5. **🎟️ Fichas que dá pra pegar** (Rafa: "10 vitórias pra 1 ficha, 10 fichas pro RGB, são 100 bosses, 600 semanas"; "faz uma matemática tipo 1 ano pra completar todos os boss RGB"): ficha dourada = cada **3 vitórias contra QUALQUER boss** (era 10 contra o mesmo; Rafa escolheu 3) e vale em qualquer boss; ficha RGB = cada **2 dourados** (era 10). Simulado: jogador bom (ganha ~95% das semanas normais, 85% das douradas, 70% das RGB) fecha os 6 bosses em RGB em ~70 semanas; perfeito ~43; jogando normal ~2 anos e meio. O contador novo começa na semana de 30/11/2026 (o histórico antigo não vira pilha de ficha nova), mas as fichas que sobraram da regra velha continuam (Rafa: "conquista é conquista") e agora valem em qualquer boss; a dourada gasta no Kraken na semana de 30/11 sai dessa sobra. Mochila mostra uma pilha só de 🎟️; ❔ de fichas/bosses/cemitério com a regra nova e a meta "os 6 em RGB em pouco mais de 1 ano".

**Como testar:** Perfil › RPG › 👹 Boss › toca num dia. 🎒 Mochila › item de 🔥 desafio › Usar. 🎒 Mochila › 🎟️ Fichas. ⚙️ = Patch v2.41.

**Commit sugerido:** `v2.41 - Toba RPG: conta de cada dia do boss ao tocar + 15 itens de desafio com luta extra + ficha dourada a cada 3 vitorias e RGB a cada 2 dourados`

## v2.42 — 📡 Toba Racing: hub de volta pros módulos (Telemetria nova) e janelinhas mais escuras

**Arquivos novos/alterados:** `TobaRacing/TobaRacing-Telemetria.html` (NOVO), `TobaRacing/TobaRacing-Index.html`, `TobaRacing/js/racing-hub.js`, `TobaRacing/js/racing-drive.js`, `TobaRacing/css/racing-base.css`, `sw.js` (toba-v90 + Telemetria no PRECACHE), `assets/toba-common.js` (Patch v2.42), `docs/racing.md`

**Pedido do Rafa:** "são sempre módulos as coisas, mas o Racing não, o Racing já aparece tudo as info lá, estranho"; "Drive, Combustível, Raio-X Drive (precisamos de um nome melhor) e aí lá entra as coisas"; "você deixou as coisas com a mesma cor do fundo, as janelinhas são mais escuras, padrãozinho dos outros módulos".

1. **Hub só com módulos**, igual aos outros apps:
   - 🧭 **Toba Drive**
   - ⛽ **Combustível**
   - 📡 **Telemetria** (NOVO): o Raio-X do mês, o 🧭 Na estrada e todas as 📊 análises (trânsito, top rotas, radares e limites, custo por km, sequência e conquistas) moram aqui. No hub, o card mostra só o resumo do mês.
   - 🛠️ **Oficina**: as Correções e Customizações do Drive (carango, limites, radares e o 📍 do carro, com bolinha vermelha quando tem coisa pra conferir).
2. **Janelinhas mais escuras que a tela**: o Raio-X e os blocos das análises ganharam o fundo escuro dos outros apps; as caixinhas de dentro ficam mais claras.
3. O "⛽ Seu pit stop" saiu do hub (os mesmos números estão no Combustível).
4. O ⭐ Favoritar do Toba Drive e links antigos do hub (`#km`, `#trips`, `#favs`) caem na Telemetria.

**Dados:** nada novo.

**Como testar:** abre o 🏁 Toba Racing: só 4 cards. Toca no 📡 Telemetria: Raio-X, Na estrada e análises com as janelinhas escuras. Toca no 🛠️ Oficina: abre o Toba Drive na folha de Correções e Customizações. Testado em 360 e 384 px. ⚙️ = Patch v2.42.

**Commit sugerido:** `v2.42 - Toba Racing: hub so com modulos (Drive, Combustivel, Telemetria nova e Oficina) e janelinhas mais escuras no padrao`

## v2.43 — 🚴 Bike: vale metade no Toba RPG e aparece no Raio-X

**Arquivos alterados:** `assets/toba-rpg.js`, `assets/perfil-rpg.js`, `docs/player.md`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/css/relogio.css`, `docs/health.md`, `assets/toba-common.js` (v2.43), `sw.js` (toba-v91).

**Pedido do Rafa:** "bike não pode ser 1:1 pra deitar os boss não; 9 km a pé? 18 km na bike"; "faz nos 2, porque é fácil pedalar"; "no Raio-X coloca tipo 3,12 km a pé (barra azul) + 8 km bike (barra verde), porque aí fica tudo na mesma janelinha".

1. **🐙 Kraken:** 2 km pedalados = 1 km andado no km de treino (9 km a pé = 18 km de bike). Continua valendo o MAIOR entre o km do relógio e o km de treino, sem somar os dois.
2. **🦵 Vigor:** 1 km de bike = 500 passos (era 1.000).
3. **Elíptico** segue a bike (também é máquina e não dá passo no relógio).
4. **Conta do dia** (tocar no dia do Kraken) mostra "Bike/elíptico X km pedalados = Y km", e o ❔ do Kraken e do Vigor explicam a metade.
5. **🩻 Raio-X, 📏 Distância** no "📊 Hoje x ontem x 7 dias": em dia com bike ou elíptico mostra "3,12 km a pé + 8,0 km bike", com a barra azul (a pé, do relógio) + verde (km dos treinos de bike/elíptico do dia). As setinhas vs ontem e vs 7 dias continuam comparando só o a pé; o ❔ da distância explica o azul e o verde.

**Dados:** nada novo. O km gravado no treino continua o de verdade; só a conta do RPG usa a metade. Vale a partir da semana de 30/11/2026 (`RPG_RIDE_FROM`): boss vencido, estrela e ficha de antes ficam como estavam.

**Como testar:** Perfil > RPG > Kraken > toca no dia em que pedalou: a linha da bike mostra a metade. ❔ do 🦵 Vigor: "Vale metade: 1 km conta como 500 passos." No 🩻 Raio-X, num dia com bike, a linha 📏 Distância mostra o a pé em azul + a bike em verde.

**Commit sugerido:** `v2.43 - Bike vale metade no Toba RPG (Kraken 2 km = 1 km, Vigor 1 km = 500 passos) + Raio-X mostra a pe (azul) + bike (verde) na distancia`

## v2.44 — 🚘 Auto: placa do limite no pé do velocímetro + 💸 Toba Bank: investimento que paga renda todo mês

**Arquivos alterados:** `TobaRacing/TobaDrive/css/auto-map.css`, `docs/android.md`, `TobaBank/js/investimento.js`, `TobaBank/TobaBank-Investimento.html`, `CLAUDE.md`, `assets/toba-common.js` (v2.44), `sw.js` (toba-v92).

**Rafa pediu tudo num commit só**, então as duas mudanças do dia entram aqui.

### 🚘 Auto: placa do limite desceu pro pé do velocímetro

**Pedido do Rafa:** print do Android Auto com uma bolinha desenhada logo abaixo da placa "40": "tem como colocar o limite de velocidade ali?".

1. **Placa do limite** continua do lado DIREITO da bolinha do velocímetro, com a mesma folga, mas agora alinhada com o pé da bolinha (lá embaixo, perto do rodapé da tela) em vez do topo.
2. **Velocímetro e chegada** ficam onde estavam. O ✏ da correção continua no cantinho da placa.

**Sem APK:** o mapa do carro é a página do site (`TobaDrive-Auto.html`), então basta publicar e reabrir o Auto (o sw novo puxa o CSS).

**Como testar:** DHU ou carro, navegando numa rua com limite: a placa aparece à direita do velocímetro, com a base na mesma linha da base da bolinha.

### 💸 Toba Bank: investimento que paga renda todo mês

**Pedido do Rafa:** CDB 130% que deposita uns R$ 165 na conta a cada 30 dias ("tipo um salário mensal"). Lançando como Retirada, o Investido caía e o % ia pros 25%. Sem poluir a tela, que esse tipo de investimento é raro.

1. **💸 Foi renda:** no 🪙 Retirar de um investimento tem uma caixinha nova. Marcou, o pagamento conta como rendimento que caiu na conta e o **Investido não cai**.
2. **Rendeu de verdade:** o Rendeu (e o %) soma o que ainda tá lá dentro + a renda que já caiu. A folha mostra "💸 Já caiu na conta: R$ X" (só nos investimentos que têm renda).
3. **IR sem morder duas vezes:** o banco já tira o IR de cada pagamento, então o "IR hoje" e o Líquido hoje só olham o que ainda tá rendendo lá dentro.
4. **Converter o que já foi lançado:** no 📜 Extrato cada Retirada tem um 💸 do lado. Um toque vira Renda (e o 🪙 desfaz). Nada é apagado.
5. **Total da tela:** o lucro lá de cima também conta a renda recebida, batendo com o Rendeu de cada card.
6. **❔ do IR:** explica o 💸 com exemplo do Cloba.

**Dados:** campo novo opcional `isIncome: true` na retirada do investimento (`withdrawals`). Sem o campo = retirada normal, então bancos e backups antigos continuam iguais.

**Como testar:** abrir o investimento, 📜 Extrato, tocar no 💸 de cada retirada de renda: o Investido volta pro valor aplicado. Apagar os saldos lançados errado e lançar no 🔄 Saldo o valor que o banco mostra hoje (depois do último pagamento). Conferir Rendeu e Por mês.

**Commit sugerido:** `v2.44 - Auto: placa do limite no pe do velocimetro + Toba Bank: investimento que paga renda todo mes (Foi renda no Retirar, Investido nao cai)`

## v2.45 — 🍦 Toba Sorvete: só leite líquido ou em pó + 📸 Toba Drive: radar tirado some no Auto + 🌱 Toba Garden

A pedido do Rafa: o 🥛 Meu leite dos sorvetes agora tem só duas opções. A "🍦 Em pó cremoso" saiu.

1. **Duas opções:** 🥛 Leite líquido ou 🥄 Leite em pó, no chip do topo, na receita e no 🌀 Guia.
2. **Quem tava no cremoso:** cai sozinho no 🥄 Leite em pó (receitas, contas, lista de compras e troféus seguem no pó). Nada é apagado.
3. **Guia:** o texto do 🥛 Leite líquido ou em pó não fala mais do cremoso.

**Dados:** nenhum campo novo. `db.iceMilk = "cremoso"` gravado antes é lido como `"po"`.

**Como testar:** Kitchen → 🍦 Sorvetes: só aparecem 🥛 Leite líquido e 🥄 Leite em pó. Se estava no cremoso, o 🥄 já vem marcado.

### 📸 Radar tirado que não sumia do mapa (Auto) + radar novo valendo na hora

**Arquivos alterados:** `TobaRacing/TobaDrive/js/drive-radar.js`, `TobaRacing/TobaDrive/js/drive-tools.js`, `TobaRacing/TobaDrive/js/drive.js`, `TobaRacing/TobaDrive/js/drive-core.js`, `TobaRacing/TobaDrive/js/auto-map.js`, `docs/drive.md`.

**Pedido do Rafa:** "adicionei um radar e tirei outro no caminho do trabalho mas acho que ele mostrou ainda". O ✏ do limite funcionou, o problema era só radar.

**O que tava pegando (Sherlock do Cloba):**

1. **🚫 de radar sem sentido não pegava no carro.** No 📸 Radares no mapa (🛠️ Oficina), o 🚫 de um radar que não tem sentido gravava "sentido norte" (head 0). O celular só usa o Pardal e lá o radar some. Mas o Auto junta Pardal + OpenStreetMap, e a cópia do OSM vem com sentido (ex.: pro sul): o 🚫 "do norte" não pegava ela e o radar continuava no mapa do carro.
2. **Auto aberto não via a marcação nova.** O carro carrega os radares da região uma vez só. 📸/🚫 feito no celular com o Auto ligado só valia quando o Auto era reaberto.
3. **Celular não mostrava o que o carro vê.** O mapa de radares do celular não tinha os radares que só o OSM conhece, então não dava pra tirar esses.

**O que mudou:**

1. **🚫 sem sentido vale pra qualquer rumo:** marcação nova grava `any: true`. Os 🚫 antigos com sentido norte feitos antes deste patch também passam a valer pra qualquer rumo (é o caso do radar que o Rafa tirou).
2. **Auto pega a marcação na hora:** confere a cada 20 s (e quando o celular grava) se os 📸/🚫 mudaram e refaz os radares da região, sem gastar internet (Overpass e Pardal vêm do cache).
3. **Mapa do celular = mapa do carro:** 📸 Radares no mapa e 📍 Marcados no carro agora também mostram os radares do OSM que o carro já guardou. Apareceu radar fantasma lá: toca nele e 🚫.

**Sem APK:** é tudo na página do site (o Auto abre o `TobaDrive-Auto.html`). Publicar e reabrir o Auto.

**Dados:** campo novo opcional `any: true` no 🚫 (`radarFixes`, `kind: "del"`). Sem o campo = como era.

**Como testar:** 🛠️ Oficina → 📸 Radares → o 🚫 do radar tirado continua lá. No carro, passar no trecho do trabalho: o radar tirado não aparece e o novo aparece. Se ainda tiver um radar fantasma no carro, abrir o 📸 Radares no celular naquele ponto (ele aparece agora) e dar 🚫.

### 🌱 Toba Garden: tuas plantas com a rega certa e a previsão do tempo

**Arquivos novos/alterados:** `TobaRoutine/TobaRoutine-Garden.html` (NOVO), `TobaRoutine/js/garden.js` (NOVO), `TobaRoutine/js/garden-metrics.js` (NOVO), `TobaRoutine/css/garden.css` (NOVO), `TobaRoutine/TobaRoutine-Index.html`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine-alerts.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaRoutine/TobaRoutine-Calendar.html`, `index.html`, `sw.js`, `docs/routine.md`, `CLAUDE.md`.

**Pedido do Rafa:** "toba garden: vc adiciona suas plantas, como ta o vaso e tals, e ele gera quando vc deve regar, como cuidar, e usa ate a meteorologia pra prever".

1. **Card novo no hub do Toba Routine:** 🌱 Toba Garden, com quantas tão pedindo água hoje.
2. **+ Planta só de chips:** 18 plantas prontas (jiboia, espada-de-são-jorge, zamioculca, costela-de-adão, samambaia, suculenta, cacto, lírio-da-paz, orquídea, manjericão, hortelã, alecrim, babosa, antúrio, maranta, pimenta, ficus, peperômia) ou "Outra" (bebe muito, normal ou pouco). Vaso pequeno/médio/grande, plástico/barro/autoirrigável, com ou sem furo, dentro/varanda/ao ar livre, sombra/meia-luz/sol e quando regou por último. Apelido é opcional.
3. **Caixinha d'água:** cada vaso tem uma barrinha de água. Regou, enche. Todo dia esvazia conforme o calor do dia, o sol, o tamanho e o material do vaso. Esvaziou = 💧 Regar hoje.
4. **Previsão do tempo (Open-Meteo, grátis):** os próximos 7 dias no topo. Calor seca mais rápido. Chuva só rega a planta ao ar livre, e se vem chuva forte o Garden manda 🌧️ segurar a rega. Sem internet usa a média do mês de SP. ⚙️ › 📍 Onde ficam as plantas troca SP pela tua localização.
5. **💧 e 🤚 no card:** 💧 = reguei. 🤚 = conferi a terra (úmida ou seca). Quando a conta erra, o Garden aprende o ritmo daquele vaso.
6. **Detalhe da planta:** água no vaso, quando regar, dicas de rega/luz, dica extra e a piada do Cloba, avisos (vaso sem furo, calorão, chuva vindo) e as últimas regas (dá pra apagar uma errada).
7. **🌱 Nível da planta (colecionável):** regar na hora certa dá mais ponto, afogar quase não conta. 🌱 Muda → 🌿 Brotinho → 🪴 Firmeza → 🌳 Raiz Forte → 🌸 Lenda do Jardim. Não mexe no XP do Perfil.
8. **🔔 Aviso de rega opcional, vem DESLIGADO:** ⚙️ › 🔔 Aviso de rega. Um aviso só, nos dias de regar, no horário escolhido. Sem cobrança.
9. **❔ Como o Garden pensa:** explica a conta, uma ideia por linha.

**Dados:** campo novo opcional `garden` no `TOBA_ROUTINE_DB` (plantas, regas/conferidas, lugar e aviso). Banco e backup antigos sem ele abrem com o jardim vazio. Cache novo `toba_garden_weather` (só a previsão, só deste aparelho, não vai pra nuvem). Nada mais muda.

**Como testar:** Toba Routine → 🌱 Toba Garden → + Planta (ex.: jiboia "Cloboaçu", vaso pequeno, última rega 1 semana+) → aparece em 💧 Regar hoje → 💧 → vai pro 🌿 Teu jardim com a próxima rega. Tocar no card abre o detalhe. 🤚 → Úmida/Seca. ❔ no topo. ⚙️ › 🔔 liga o aviso.

**Rafa pediu os três juntos na v2.45** (Sorvete + radar + Garden, commit único).

**Commit sugerido:** `v2.45 - Toba Sorvete: so leite liquido ou em po + Toba Drive: radar tirado some no Auto, Auto pega radar novo na hora e mapa de radares do celular mostra o OSM do carro + Toba Garden: plantas com rega pela previsao do tempo`

## v2.46 — 🍦 Toba Sorvete: água é só água + ⏰ atrasadas no widget de tarefas + 🌱 Garden: + Planta em 2 passos, 🪦 cemitério e 🗑️ apagar + 📸 Radar radar por radar (e arrastável)

### 🍦 Sorvete: sem o "no lugar do leite" na receita

**Arquivo alterado:** `TobaKitchen/js/sorvetes.js`.

**Pedido do Rafa:** "no toba ice cream tipo nao precisa ter aquele 'no lugar do leite'. a pessoa ja escolheu o leite em po em cima vei, é agua e pronto".

1. **Ingredientes limpos:** com o 🥄 Leite em pó escolhido, a água e o leite em pó aparecem na lista como qualquer ingrediente, sem a etiqueta 🥛 "no lugar do leite".
2. **Nada mais muda:** quantidades, contas, passo a passo e lista de compras seguem iguais.

**Dados:** nenhum campo novo.

**Como testar:** Kitchen → 🍦 Sorvetes → 🥄 Leite em pó → abre uma receita proteica: aparece só "💧 Água" e "Leite em pó", sem etiqueta.

### ⏰ Widget ✅ Tarefas de hoje: atrasadas em vermelho

**Arquivos alterados:** `assets/portal-widgets.js`, `assets/portal.js`, `assets/portal.css`, `TobaRoutine/js/routine-metrics.js`, `docs/routine.md`, `CLAUDE.md`.

**Pedido do Rafa:** "sera que no widget do task pode aparecer em vermelho as atrasadas tbm?" (+ "implementa suas coisa tbm").

1. **Atrasadas no topo, em vermelho:** o widget ✅ Tarefas de hoje da home mostra as atrasadas dos últimos 7 dias (mesma regra da Rotina: deixada pra lá e expirada ficam de fora), com círculo tracejado vermelho e a etiqueta "⏰ ontem" / "⏰ há 3 dias".
2. **Marca ali mesmo:** tocar no círculo da atrasada marca ela no dia dela, valendo metade do XP (igual à Rotina), com aviso "⏰ Atrasada feita! +X XP (metade) 🐢". Se ela deixou de ser atrasada nesse meio tempo, não grava nada e só redesenha.
3. **Hoje não some:** as abertas de hoje guardam até metade das linhas; o resto vai pras atrasadas. Sobrou atrasada escondida = rodapé vermelho "+N atrasadas".
4. **Badge vermelho:** o cantinho mostra "1/3 · ⏰ 4" e fica vermelho enquanto tiver atrasada.
5. **Toque do Cloba no grandão:** hoje zerado mas com atrasada = "Hoje tá pago 🔥 agora limpa o passado, que vale metade 🐢".
6. **Dá pra desligar:** ⚙️ do widget → "Mostrar as atrasadas (em vermelho)" (ligado por padrão).

**Dados:** nenhum campo novo. Marcar atrasada grava no `log` do `TOBA_ROUTINE_DB` igual à Rotina (`date` = dia da atrasada, `doneAt` = agora). Regra pura nova `calcRoutineOverdueList` (routine-metrics.js).

**Como testar:** deixa uma tarefa diária sem marcar ontem → home ⭐ Meus widgets → ✅ Tarefas de hoje mostra ela em vermelho com "⏰ ontem" → toca no círculo → some da lista, aviso de metade do XP, e na Rotina ela sai das ⏰ Atrasadas.

### 🌱 Toba Garden: + Planta em 2 passos, 🪦 cemitério verde e 🗑️ apagar

**Arquivos alterados:** `TobaRoutine/TobaRoutine-Garden.html`, `TobaRoutine/js/garden.js`, `TobaRoutine/css/garden.css`, `TobaRoutine/js/routine-core.js`, `docs/routine.md`, `CLAUDE.md`.

**Pedido do Rafa:** "nao achei aonde apagar as planta, ate tem como jogar pro cemiterio mas nao tem como ver o cemiterio" + "no adicionar planta poderia ser primeiro escolhe a planta, tipo aquele menu das compras, ai dps abre as info" (+ "implementa suas coisa tbm").

1. **+ Planta em 2 passos:** primeiro um grid com busca, separado em 🌿 Folhagens, 🌵 Duronas, 🌸 Com flor e 🍅 Horta e temperos. Tocou na planta, já abrem as infos.
2. **Grid esperto:** cada planta mostra de quanto em quanto tempo bebe (💧 ~7 d) e quantas já tem no jardim.
3. **Busca por apelido também:** acha sem acento e por outro nome (monstera, pothos, zz, aloe vera, menta, maranta...).
4. **✍️ Não achou?:** digita o nome e ela entra como Outra com esse apelido. Se o nome bate com uma do catálogo, usa a do catálogo.
5. **Passo 2:** a planta escolhida fica no topo com como regar e a luz, e um ↺ Trocar pra voltar pro grid.
6. **🪄 Copia da última:** planta nova já vem com vaso, material, furo, lugar e luz da última cadastrada.
7. **🪦 Tirar do jardim pergunta como ela saiu:** 🥀 Morreu, 🎁 Doei ou 🤷 Outro. Vai pro cemitério com o histórico guardado.
8. **🪦 Cemitério verde:** botão embaixo do jardim e na ⚙️. Mostra nível que ela chegou, dias no jardim, regas e um epitáfio do Cloba.
9. **Voltar pro jardim:** 🌱 tira do cemitério.
10. **🗑️ Apagar de vez:** no detalhe da planta, no cemitério e no "🧪 Era só teste" do 🪦. Some com as regas dela, com confirmação.
11. **🧹 Zerar o jardim:** ⚙️ do Garden, apaga todas as plantas e regas (o 📍 lugar e o 🔔 aviso ficam), com confirmação. Pra recomeçar depois dos testes.
12. **❔ Como funciona:** bloco novo explicando cemitério, apagar e zerar.

**Dados:** campo novo opcional `garden.plants[].goneWhy` (`"died"|"gave"|"other"`, só junto do `archivedAt`). Planta antiga no cemitério sem ele aparece como 🤷. Tirar do jardim agora SEMPRE vai pro cemitério (antes, sem registro, apagava de vez); apagar é o 🗑️.

**Como testar:** Garden → + Planta → busca "monstera" → toca na Costela-de-adão → Plantar → abre ela → 🪦 Tirar do jardim → 🥀 Morreu → 🪦 Cemitério verde embaixo → 🌱 Voltar pro jardim. Depois abre uma planta → 🗑️ Apagar. ⚙️ → 🧹 Zerar o jardim.

### 📸 Radar repaginado: radar por radar

**Arquivos alterados:** `TobaRacing/TobaDrive/js/drive.js`, `TobaRacing/TobaDrive/js/drive-fixmap.js`, `TobaRacing/TobaDrive/js/drive-tools.js`, `TobaRacing/TobaDrive/css/drive.css`, `docs/drive.md`.

**Pedido do Rafa:** "o da velocidade beleza, aparece o trecho eu clico e boa. Mas o radar eu queria que pudesse dar uma mexida nele, pq tipo, esse existe, o lá de baixo, mas o de cima não" (+ "implementa suas coisa tbm" e "poem os bonus tbm": arrastar o 📸 no mapa).

1. **Rascunho antes de gravar:** na folha do 📍 marcado no carro (🛠 › 📍 Marcados no carro › 📸 Radar), os botões não gravam mais na hora nem fecham a folha. Dá pra mexer em todos os radares e gravar tudo de uma vez.
2. **Cada radar com o cartão dele:** ✅ Existe ou 🚫 Não existe. O número do cartão bate com o 📸 do mapinha.
3. **Pra que lado pega:** cada radar tem "Pega quem vai: ➜ Teu sentido / ↩ Outro / ⇄ Os dois". Mostra também como tá hoje (ex.: "⇄ hoje: os dois sentidos" ou "🔀 hoje: rua de lado").
4. **Mapinha vivo:** o 🚫 fica cinza na hora, sentido trocado já mostra a seta nova e o que tu mexeu ganha borda tracejada amarela. Tocar no 📸 do mapa seleciona o cartão dele.
5. **➕ Faltou um radar aqui:** toca no mapa onde ele fica (ou 📍 Bem onde eu marquei). O 🆕 dá pra arrastar e escolher o sentido; ✕ tira.
6. **Marcou 📸 e não tem radar nenhum perto:** a folha já abre com um 🆕 no 📍, no teu sentido. É só conferir e salvar.
7. **💾 Salvar N mudanças:** grava tudo, tira da lista e avisa o que fez (🚫 1 · ↔ 1 · 🆕 1). Sem mudança o botão vira "✅ Tava tudo certo, tirar da lista".
8. **Mapinha maior:** 290 px quando tem radar.
9. **Limite não perde nada:** mexeu nos radares e tocou num número de 🚦 limite? Os radares gravam antes do mapinha do trecho abrir.
10. **🚫 de radar sem sentido:** agora vale pra qualquer rumo (`any`), igual ao 📸 Radares no mapa da v2.45. Antes, por aqui, ia com o teu rumo e a cópia do OSM com sentido podia ficar no carro.
11. **↔ Arrasta o 📸 pro lugar certo (bônus):** no mapinha do 📍 marcado, arrastar um radar que já existe deixa ele no lugar novo, com uma linha amarela tracejada até onde ele tava. O cartão mostra "↔ Movido 40 m no mapa" com ↩ Volta. Entra no mesmo 💾.
12. **↔ Arrastar também no 🛠 › 📸 Radares no mapa:** lá grava na hora, com o aviso "↔ Radar movido N m". Mantém o sentido e o limite dele, e vira 🟠 (marcado por ti).
13. **Mapa de radares que às vezes abria "não carregou":** o redesenho da base de radares chegava antes do mapa ter centro e dava erro. Agora centra antes.
14. **📍/📸 do mapinha vazando por cima do título da folha ao rolar:** os mapinhas do Toba Drive agora ficam na camada deles.

**Dados:** nenhum campo novo. Grava no mesmo `TOBA_DRIVE_DB.radarFixes` (vale no 🚘 Android Auto sem APK novo). Trocar o sentido ou o lugar = 🚫 do radar como ele é + 📸 novo (no lugar novo) 1 ms depois (o `tobaRadarMerge` aplica do mais velho pro mais novo). Minha marcação antiga do mesmo radar sai.

**Como testar:** marca 📍 › 📸 no Auto perto de dois radares → no celular, Toba Drive → 🛠 → 📍 Marcados no carro → abre → no 1 deixa ✅ Existe, no 2 toca 🚫 Não existe → no mapinha o 2 fica cinza → ➕ Faltou um radar aqui → toca no mapa → 💾 Salvar 2 mudanças → 🛠 › 📸 Radares no mapa: o 2 sumiu e o 🆕 apareceu em 🟠. Arrasta um 📸 nesse mapa: ele fica onde tu largou.

**Commit sugerido:** `v2.46 - Toba Sorvete: sem o "no lugar do leite" + widget Tarefas de hoje mostra as atrasadas em vermelho (marca ali, metade do XP) + Toba Garden: + Planta em 2 passos, cemiterio verde, apagar planta e zerar jardim + Toba Drive: tela do Radar radar por radar (existe, nao existe, sentido, radar novo e arrastar o radar pro lugar certo)`

---

## v2.47 — 🌱 Toba Garden: 📚 Enciclopédia das plantas + 🩻 Raio-X 5000

**Arquivos novos/alterados:** `TobaRoutine/js/garden-book.js` (NOVO), `TobaRoutine/js/garden-book-ui.js` (NOVO), `TobaRoutine/js/garden.js`, `TobaRoutine/css/garden.css`, `TobaRoutine/TobaRoutine-Garden.html`, `sw.js` (toba-v95 + cache das fotos), `assets/toba-common.js` (Patch v2.47), `docs/routine.md`, `CLAUDE.md`.

**Pedido do Rafa:** "deveria no menu das planta ter um Biblioteca, enciclopédia sei la. Foto real pra saber se é a planta mesmo. Pontos amarelos? arruma desse jeito. Sua peperômia tá vermelha? isso. Seu manjericão tá com flor? corte pra crescer mais. ULTRA CLOBA GARDENER HELPFUL MODE ON RAIO X 5000" (+ liberdade criativa e interface FODA e arejada).

1. **📚 Enciclopédia:** botão novo no topo do Garden. 18 plantas, cada uma com foto real, nome científico, quanto bebe e se é segura pra pets.
2. **Busca:** acha pelo nome, apelido ou nome científico (ex: "pothos", "monstera", "aloe").
3. **🌿 No teu jardim:** as espécies que você tem aparecem primeiro, com quantas tem.
4. **Ficha da planta:** foto grande, como reconhecer, cuidados (rega, luz, poda, adubo, vaso e terra), dica do Cloba e a piada.
5. **🙀 Gatos e cachorros:** cada ficha diz se a planta é tóxica, se precisa de cuidado ou se é segura.
6. **🗓️ Agora, na estação:** dica da época certa pra cada planta (estações de SP). Na home da enciclopédia, a dica geral da estação.
7. **🩻 Problemas comuns:** cada ficha tem os clássicos da espécie com 🧐 Por quê e 🛠️ Resolve. Ex: peperômia avermelhada, manjericão com flor (com foto), jiboia com folha amarela.
8. **🩻 Raio-X 5000:** escolhe quem tá estranha (uma planta tua ou outra espécie) e o que tá vendo (até 3 sintomas: folha amarela, manchas, ponta seca, deu flor, avermelhada...). ⭐ marca os sintomas clássicos daquela espécie.
9. **🧾 Laudo do Dr. Cloba:** até 4 suspeitos em ordem, com 🎯 Suspeito nº1, por quê e o que fazer.
10. **🔎 Pista no vaso:** o laudo cruza o sintoma com o que o Garden sabe da planta: barrinha de água, rega atrasada, vaso sem furo, barro, sombra pra planta de sol, calorão na previsão, estação.
11. **Do laudo:** 🤚 Conferir a terra e 📚 Ficha direto.
12. **Detalhe da planta:** foto da espécie junto da rega e da luz, mais "📚 Ficha completa" e "🩻 Tá estranha?".
13. **Foto no + Planta:** o grid de escolher a planta agora mostra a foto de cada uma. No passo 2: "📸 Confere na foto se é ela mesmo".
14. **🌱 Plantar uma dessas:** da ficha, abre o + Planta já com a espécie escolhida.
15. **📶 Fotos offline:** foto vista uma vez fica guardada no celular. Na enciclopédia, ⬇️ Guardar baixa todas de uma vez (uns 2 MB). Sem internet e sem foto guardada aparece o emoji no lugar.
16. **❔ Como funciona:** bloco novo explicando a enciclopédia e o Raio-X.

**Fotos:** todas do Wikimedia Commons, com licença livre. Autor e licença aparecem embaixo da foto de cada ficha, com link pro arquivo.

**Dados:** Nenhuma mudança no banco. A enciclopédia só lê o jardim. As fotos ficam num cache à parte do service worker (`toba-plants-v1`), fora do `localStorage`.

**Como testar:** Toba Routine → 🌱 Garden → 📚 Enciclopédia → busca "monstera" → abre a Costela-de-adão (foto, cuidados, pets, problemas) → ‹ volta → 🩻 Raio-X 5000 → escolhe uma planta tua → marca 🟡 Folha amarela → confere o laudo e a 🔎 Pista no vaso. Abre uma planta do jardim → 📚 Ficha completa. + Planta: o grid tem as fotos. Na home da enciclopédia, ⬇️ Guardar e depois modo avião: as fotos continuam lá. Conferir na ⚙️: "Patch v2.47".

**Commit sugerido:** `v2.47 - Toba Garden: Enciclopedia das plantas (foto real, cuidados, pets, problemas comuns) + Raio-X 5000 (sintoma + pistas do vaso = laudo) + fotos offline`

---

## v2.48 — 🌱 Toba Garden: 🧭 Guia de planta + 🌴 palmeira-ráfia

**Arquivos alterados:** `TobaRoutine/js/garden-book.js`, `TobaRoutine/js/garden-book-ui.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/garden-metrics.js`, `TobaRoutine/css/garden.css`, `TobaRoutine/TobaRoutine-Garden.html`, `assets/toba-common.js` (Patch v2.48), `docs/routine.md`.

**Pedido do Rafa:** "eu tenho uma palmeira ráfia, não vi ela lá. Faz dentro da enciclopédia tipo guia de planta: falo que minha sala bate luz mas fica sombra o dia todo e ele recomenda as plantas. Meu banheiro bate sol mas é úmido e ele recomenda. ULTRA CLOBA RECOMMENDATION GARDEN EDITION"

1. **🌴 Palmeira-ráfia no catálogo:** dá pra cadastrar no + Planta (busca "ráfia" ou "rhapis") e tem ficha completa com foto real, cuidados, pets e problemas comuns.
2. **Mais duas de brinde:** 🪷 Aglaonema (rainha da sombra) e 🌺 Bromélia (ama banheiro claro). Com ficha e foto.
3. **🧭 Guia de planta:** botão novo no topo do Garden e na Enciclopédia.
4. **Passo 1, onde vai ficar:** sala, quarto, banheiro, cozinha, escritório ou varanda. O cômodo já chuta o ar (banheiro = úmido, escritório = seco).
5. **Passo 2, a luz:** sombra o dia todo, bem claro ou sol direto.
6. **Passo 3, o ar:** úmido, normal ou seco.
7. **Passo 4, você:** esquece de regar, rega direitinho ou adora cuidar. E o "🐱 Só as seguras pra pets".
8. **🌿 O Cloba recomenda:** as plantas que combinam, com 🏆 Escolha nº1, foto, por que ela vai bem ali e aviso de tóxica. Cada uma com 📚 Ficha e 🌱 Plantar.
9. **🙅 Melhor não:** as que não curtem o cantinho, com o motivo (ex: "Umidade demais apodrece").
10. **Topo do Garden:** agora são três botões: 📚 Enciclopédia, 🩻 Raio-X e 🧭 Guia.
11. **❔ Como funciona:** explica o Guia.

**Dados:** Nenhuma mudança no banco. Kinds novas `rafia`, `aglaonema` e `bromelia` no catálogo (só acrescentadas).

**Como testar:** Garden → 🧭 Guia → 🛋️ Sala → 🌥️ Sombra o dia todo → 🫠 Esqueço de regar: a palmeira-ráfia aparece em 1º. Depois 🛁 Banheiro → ☀️ Sol direto: hortelã e bromélia no topo, cacto no 🙅. + Planta → busca "ráfia". Na ⚙️: "Patch v2.48".

**Commit sugerido:** `v2.48 - Toba Garden: Guia de planta (comodo + luz + ar = recomendacao) + palmeira-rafia, aglaonema e bromelia no catalogo`

---

## v2.49 — 🌱 Toba Garden: 🚪 cômodo da planta + 🙅 aviso de lugar errado

**Arquivos alterados:** `TobaRoutine/js/garden-metrics.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/garden-book.js`, `TobaRoutine/js/garden-book-ui.js`, `TobaRoutine/css/garden.css`, `TobaRoutine/TobaRoutine-Garden.html`, `assets/toba-common.js` (Patch v2.49), `docs/routine.md`.

**Pedido do Rafa:** "no cadastro da planta não faz sentido ter o cômodo lá também? Aí a análise e a rega é baseado lá. Suculenta no banheiro?? não pai"

1. **🚪 Qual cômodo:** no cadastro, quando a planta fica 🏠 Dentro, aparece sala, quarto, banheiro, cozinha, escritório ou 🤷 Outro. Na varanda e ao ar livre não aparece.
2. **Rega pelo cômodo:** no banheiro o ar úmido segura a terra molhada por mais tempo, então o Garden espaça a rega um pouco.
3. **🙅 "Naão, pai" ao vivo:** escolheu suculenta + banheiro (ou samambaia no sol direto)? O cadastro avisa na hora e diz onde ela fica feliz.
4. **Confirmação ao salvar:** lugar errado pergunta antes de plantar ("Plantar mesmo assim").
5. **No jardim:** o card mostra o emoji do cômodo e um 🙅 quando o lugar não combina.
6. **No detalhe:** "🙅 Lugar errado" com o motivo, e o aviso do banheiro úmido.
7. **🩻 Raio-X:** folha amarela ou podre de planta no banheiro ganha a pista "banheiro é úmido".
8. **🧭 Guia → 🌱 Plantar:** já abre o cadastro com o cômodo e a luz que você escolheu no Guia.
9. **Planta nova copia o cômodo da última**, junto com o vaso e a luz.
10. **❔ Como funciona:** explica cômodo e lugar errado.

**Dados:** campo novo opcional `garden.plants[].room` (`"sala"|"quarto"|"banheiro"|"cozinha"|"escritorio"`), só com a planta dentro de casa. Planta antiga sem ele continua igual (rega igual a antes). Valor desconhecido é apagado ao carregar.

**Como testar:** + Planta → Suculenta → 🏠 Dentro → 🛁 Banheiro: aparece o "🙅 Naão, pai" vermelho. Troca pra 🛋️ Sala + ☀️ Sol direto: vira ✅ Combina. Salva no banheiro mesmo: pede confirmação e o card ganha 🙅. 🧭 Guia → 🛁 Banheiro → ☀️ Sol direto → 🌱 Plantar na hortelã: o cadastro já vem com Dentro, Banheiro e Sol direto. Na ⚙️: "Patch v2.49".

**Commit sugerido:** `v2.49 - Toba Garden: comodo da planta (banheiro umido espaca a rega) + aviso de lugar errado (suculenta no banheiro nao)`

## v2.50 — 🌱 Toba Garden: 🌳 Modo Floresta (onde pendurar, pôr no chão e na janela, cômodo por cômodo)

**Arquivos alterados:** `TobaRoutine/js/garden-book.js`, `TobaRoutine/js/garden-book-ui.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/css/garden.css`, `TobaRoutine/TobaRoutine-Garden.html`, `assets/toba-common.js` (Patch v2.50), `docs/routine.md`.

**Pedido do Rafa:** "PLANTAAAAAS, QUERO TRANSFORMAR MEU APÊ NUMA FLORESTA. ONDE COLOCAR? ONDE PENDURAR?" e "CLOBA VAMO ENCHER ESSA CASA DE PLANTA"

1. **🌳 Botão novo no topo do Garden:** os 4 atalhos (📚 🩻 🧭 🌳) agora ficam em 2x2. Também tem um card do Modo Floresta na home da Enciclopédia.
2. **🏠 Teu apê:** sala, quarto, banheiro, cozinha, escritório e varanda, cada um num card.
3. **Luz de cada cômodo:** 🌥️ Sombra, 🌤️ Claro ou ☀️ Sol direto. Fica salva, então só precisa responder uma vez.
4. **🪝 Pendurar, 🪴 No chão, 🪟 Janela ou prateleira:** pra cada cômodo, a melhor planta de cada lugar, com foto, o motivo e até duas alternativas.
5. **Banheiro já conta como úmido:** e se nenhuma planta curte aquele lugar, ele fala na real ("Nada do catálogo curte isso aqui 😬").
6. **🐱 Tem pet em casa:** planta tóxica só aparece no 🪝 Pendurar, lá no alto, longe do gato.
7. **O que já mora lá:** cada cômodo mostra as plantas que você cadastrou nele (toque abre o detalhe, 🙅 se o lugar tá errado). A que você já tem vai pro fim da fila, pra variar a floresta.
8. **🌱 do lado da planta:** abre o cadastro já com o cômodo e a luz.
9. **🌳 Floresta-ômetro:** nível pelas plantas vivas, de 🏜️ Deserto até 🌳 Floresta Amazônica (25+), com barra pro próximo.
10. **📖 Coleção:** "N de 21 espécies", as que faltam ficam apagadas. Toque abre a ficha.
11. **❔ Como funciona:** explica o Modo Floresta.

**Dados:** campo novo opcional `garden.home` = `{ rooms: { sala: { light: "dark" }, ... }, pets: bool }`, gravado só quando você toca numa luz ou no 🐱. Ausente = nada respondido. Cômodo ou luz desconhecidos são apagados ao carregar. Nada das plantas muda.

**Como testar:** Garden → 🌳 Floresta. Na 🛋️ Sala toca 🌥️ Sombra: aparecem pendurar, chão (palmeira-ráfia) e janela. Liga 🐱 Tem pet: tóxica só no 🪝. Sai e volta: as luzes continuam marcadas. Toca 🌱 numa recomendação: o cadastro vem com Dentro, o cômodo e a luz. Na ⚙️: "Patch v2.50".

**Commit sugerido:** `v2.50 - Toba Garden: Modo Floresta (luz de cada comodo, onde pendurar/chao/janela, modo pet, Floresta-ometro e colecao de especies)`

## v2.51 — 🌱 Toba Garden: 🏆 Troféus (no lugar da Floresta) + 🧪 adubo + 🪨 drenagem + 12 plantas novas

**Arquivos alterados:** `TobaRoutine/js/garden-metrics.js`, `TobaRoutine/js/garden-book.js`, `TobaRoutine/js/garden-book-ui.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/css/garden.css`, `TobaRoutine/TobaRoutine-Garden.html`, `assets/toba-common.js` (Patch v2.51), `docs/routine.md`.

**Pedido do Rafa:** "tira o modo floresta, transforma em troféus do garden (número de plantas, cuidar e tals). O guia ficou muito bom: se tiver mais plantas pra colocar, coloca. Tinha que ter um tracking de adubo também (chorume da composteira, adubo de folha, 10-10-10). E meus vasos sem furo têm drenagem embaixo: argila e uma rede antes da terra."

1. **🌳 Modo Floresta saiu:** no lugar entrou o 🏆 Troféus, no topo do Garden e na home da Enciclopédia. A luz dos cômodos que você marcou fica guardada no banco, sem uso.
2. **🏆 10 troféus com 🥉 bronze, 🥈 prata, 🥇 ouro e 💎 diamante:** 🪴 Jardineiro, 💧 Regador oficial, 🎯 Na mosca, 🤚 Dedo verde, 🧪 Chef do adubo, 🪣 Chorume power, 📖 Colecionador, 🌸 Lenda viva, 🎂 Veterana e 🏠 Casa verde.
3. **Barra pra próxima medalha:** cada troféu mostra quanto falta, e o topo mostra o total e o mais perto de subir.
4. **📖 Coleção:** foi pra página dos troféus. Vale espécie que já passou pelo jardim.
5. **🧪 Adubei:** botão no topo do Garden e no detalhe da planta. Marca uma planta ou várias de uma vez (botão Todas).
6. **Tipos de adubo:** 🪣 chorume, 🍃 foliar, 🧂 NPK 10-10-10, 🌸 NPK 4-14-8, 🪱 húmus/bokashi e 🧪 outro, cada um com a dica de uso.
7. **💧 Foi na água da rega:** vem marcado no chorume e também conta como rega de hoje.
8. **No detalhe:** último adubo, há quantos dias e quando é o próximo, pelo tempo da espécie (no inverno ela come a metade).
9. **🍽️ Com fome:** aparece no card quando passou do tempo de adubar. Só aviso, sem cobrança.
10. **🩻 Raio-X:** a suspeita "Fome" ganha a pista do último adubo.
11. **🪨 Sem furo, com drenagem:** opção nova no cadastro (argila + manta no fundo). A conta da rega considera, e o detalhe explica o cuidado.
12. **12 plantas novas, com foto real:** clorofito, filodendro, singônio, begônia, dracena, pacová, hoya, lavanda, salsinha, cebolinha, tomate-cereja e morango. Já estão no + Planta, na Enciclopédia, no Guia e no Raio-X.
13. **❔ Como funciona:** explica troféus, adubo e drenagem.

**Dados:** campos novos opcionais `garden.feeds` (lista de adubos, separada das regas de propósito: não mexe na barrinha da água) e `garden.plants[].drain` (só em vaso sem furo). O `garden.home` da v2.50 continua guardado. Nada das plantas e das regas muda.

**Como testar:** Garden → 🧪 Adubei → Todas → 🪣 Chorume (o 💧 vem marcado) → Adubei: toast de adubadas e regadas, e o 🏆 Chorume power ganha 🥉. Edita uma planta sem furo → 🪨 Sem furo, com drenagem: o detalhe mostra o aviso da drenagem. + Planta → Horta e temperos: tomate-cereja, morango, salsinha e cebolinha com foto. 🧭 Guia → Sala → 🌥️ Sombra: aparecem as plantas novas. Na ⚙️: "Patch v2.51".

**Commit sugerido:** `v2.51 - Toba Garden: Trofeus no lugar do Modo Floresta + tracking de adubo (chorume, foliar, NPK) + vaso sem furo com drenagem + 12 plantas novas`

## v2.52 — 🌱 Toba Garden: nome popular em cima + pau-d'água, asplênio e mais 13 plantas de dentro de casa

**Arquivos alterados:** `TobaRoutine/js/garden-metrics.js`, `TobaRoutine/js/garden-book.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/css/garden.css`, `assets/toba-common.js` (Patch v2.52), `docs/routine.md`.

**Pedido do Rafa:** "faltou pau-d'água (minha sala tem 2 que não morrem por nada), dá uma pesquisada de mais planta de dentro. Tô tendo que usar o Gemini pra achar o nome. Lá tá aglaonema e embaixo aglaonema: o nome em cima tem que ser o comum e embaixo o científico. Também não tem o asplênio."

1. **Nome popular em cima, científico embaixo:** em toda planta da Enciclopédia, da ficha e do + Planta.
2. **Renomeadas pro nome do dia a dia:** Dracena virou 🌴 Pau-d'água, Aglaonema virou Café-de-salão, Ficus lyrata virou Figueira-lira, Maranta / Calathea virou Maranta e Hoya virou Flor-de-cera. Tuas plantas já cadastradas continuam iguais, só o nome mudou.
3. **"Também chamada de" sem repetir:** nunca mais mostra o mesmo nome duas vezes.
4. **Busca pelo nome do Gemini:** o + Planta acha pelo nome popular, pelo apelido ou pelo científico. Digita "Dieffenbachia" no "Não achou?" e já cai no comigo-ninguém-pode.
5. **15 plantas novas com foto real:** comigo-ninguém-pode, palmeira-areca, violeta, flor-da-fortuna (kalanchoe), árvore-da-fortuna (jade), cróton, asplênio, chifre-de-veado, avenca, cacto-macarrão (ripsális), falsa-seringueira, dinheiro-em-penca, planta-chinesa-do-dinheiro (pilea), colar-de-pérolas e lambari. O catálogo foi de 33 pra 48.
6. **Pau-d'água no 🧭 Guia:** agora conta como planta que ama sombra.
7. **+ Planta reorganizado:** 🌿 Folhagens, 🌴 Grandonas (vaso no chão), 🪝 Pendentes, 🌵 Duronas, 🌸 Com flor e 🍅 Horta.

**Dados:** nada muda no banco. As keys gravadas continuam as mesmas (ex: o pau-d'água segue `dracena`).

**Como testar:** + Planta → 🌴 Grandonas: Pau-d'água em cima, *Dracaena fragrans* embaixo. "Não achou?" → digita "Dieffenbachia": cai no Comigo-ninguém-pode. 📚 Enciclopédia → busca "asplênio" ou "ninho": aparece com foto. 🧭 Guia → Sala → 🌥️ Sombra: pau-d'água entre as recomendadas. Na ⚙️: "Patch v2.52".

**Commit sugerido:** `v2.52 - Toba Garden: nome popular em cima e cientifico embaixo + pau-d'agua, asplenio e mais 13 plantas de dentro de casa`

## v2.53 — 🌱 Toba Garden: 💄 planta-batom + 🐠 columéia + busca mais esperta

**Arquivos alterados:** `TobaRoutine/js/garden-metrics.js`, `TobaRoutine/js/garden-book.js`, `TobaRoutine/js/garden.js`, `assets/toba-common.js` (Patch v2.53), `docs/routine.md`.

**Pedido do Rafa:** "eu tenho uma planta batom aqui, columéia, e não achei no Toba"

1. **💄 Planta-batom** (*Aeschynanthus*): ficha completa com foto real, cuidados, pets e problemas comuns.
2. **🐠 Columéia** (*Nematanthus*, o peixinho): mesma coisa, ficha completa com foto real.
3. **Onde achar:** as duas estão no + Planta (🌸 Com flor), na Enciclopédia, no 🧭 Guia e no 🩻 Raio-X. O catálogo foi pra 50 plantas.
4. **Busca com ou sem hífen:** "planta batom" acha a Planta-batom, "colmeia" acha a Columéia.
5. **"Não achou?" pelo nome do Gemini:** agora acha até pelo gênero. "Aeschynanthus radicans" cai na planta-batom e "Nematanthus" na columéia.

**Dados:** nada muda no banco.

**Como testar:** + Planta → busca "batom": aparece a Planta-batom com foto. "Não achou?" → digita "Nematanthus": cai na Columéia. Na ⚙️: "Patch v2.53".

**Commit sugerido:** `v2.53 - Toba Garden: planta-batom e columeia + busca acha sem hifen e pelo genero do cientifico`

## v2.54 — 🌱 Toba Garden: menus que fazem sentido + 🏆 conquistas do Garden no 🎮 Perfil

Pedido do Rafa: "quando eu falei troféu era achievement do perfil" + "botão dá pra ser enciclopédia só, aí aparecem Raio-X e Guia lá dentro, e o buscar embaixo desses botões".

- **🏆 Troféus saem do Garden e viram conquistas do 🎮 Perfil:** categoria nova `jardim` (🌱 Garden), 16 conquistas `gd-*` (🥉 a 🌈 lenda), no álbum dentro do grupo ✅ Toba Routine. Contam plantas vivas, regas, 🤚 conferidas, adubos, 🪣 chorume, espécies, cantos da casa e planta viva há 90/365 dias. Títulos novos: 🌳 Guardião da Floresta, 🔬 Botânico, 🌸 Mão Verde.
- **`calcGardenPlayer(routineData, today)`** mora dentro do toba-player.js (igual à amizade): lê `TOBA_ROUTINE_DB.garden` e monta a linha do tempo por data, então a data de cada conquista é a data real. Nada gravado, só conta. Planta do 🪦 cemitério conta até o dia em que saiu; apagada de vez some.
- **Topo do Garden:** só 📚 Enciclopédia + 🧪 Adubei (sem planta, a Enciclopédia ocupa a linha toda).
- **Enciclopédia:** 🩻 Raio-X 5000 e 🧭 Guia em cima, 🔎 busca embaixo deles. Card e tela de 🏆 Troféus (e a 📖 Coleção) saíram; `GARDEN_TROPHIES`/`gardenTrophies` removidos do garden-book.js.
- Ajuda ❔ do Garden, docs/routine.md e docs/player.md atualizados. Sem dado novo gravado, sw segue toba-v95.

Arquivos: assets/toba-player.js, assets/perfil.js, assets/toba-common.js (Patch v2.54), TobaRoutine/js/garden.js, garden-book.js, garden-book-ui.js, TobaRoutine/css/garden.css, TobaRoutine/TobaRoutine-Garden.html, docs/player.md, docs/routine.md.

**Commit sugerido:** `v2.54 - Toba Garden: menus enxutos (Enciclopedia + Adubei) e trofeus viram conquistas do Perfil`

## v2.55 — 🌱 Toba Garden: 📸 foto da planta + 🌿 jardim separado por cômodo

Pedido do Rafa usando de verdade: "no teu jardim poderia mostrar por cômodo" + "dentro da planta eu pudesse tirar uma foto e ela fosse mostrada no lugar do emoticon" (pra não precisar chamar os dois pau-d'água de "Pau dentro" e "Pau fora").

- **🌿 Teu jardim por canto da casa:** um título por cômodo (🛋️ Sala, 🛏️ Quarto, 🛁 Banheiro, 🍳 Cozinha, 💻 Escritório), 🏠 Dentro (sem cômodo), 🪟 Varanda e 🌳 Ao ar livre, cada um com contador. O 💧 Regar hoje segue em cima de tudo.
- **📸 Foto da planta:** no detalhe, "Tirar foto" abre câmera ou galeria; a foto é recortada quadradinha (320 px, ~20-30 KB) e aparece no lugar do emoji no card do jardim e no 🧪 Adubei. Dá pra 📸 Trocar ou 🗑️ tirar.
- **Onde mora a foto:** chave nova `TOBA_GARDEN_PHOTOS`, fora do `TOBA_ROUTINE_DB` de propósito (cada 💧 não regrava as fotos). Entrou em `TOBA_CLOUD_KEYS` (📸 Fotos das plantas) e vai no backup geral do portal. Apagar a planta, 🧹 Zerar o jardim e Apagar tudo do Routine levam a foto junto.
- Ajuda ❔, CLAUDE.md (tabela de chaves) e docs/routine.md atualizados. sw segue toba-v95 (sem arquivo novo).

Arquivos: TobaRoutine/js/garden.js, TobaRoutine/js/routine-core.js, TobaRoutine/css/garden.css, TobaRoutine/TobaRoutine-Garden.html, assets/toba-cloud.js, assets/toba-common.js (Patch v2.55), CLAUDE.md, docs/routine.md.

**Commit sugerido:** `v2.55 - Toba Garden: foto da planta no lugar do emoji + teu jardim separado por comodo`

## v2.56 — 🌱 Toba Garden: 📷 câmera de verdade na foto da planta (APK 4.1) + 🎋 bambu-da-sorte e ficus-benjamina

Rafa: "quando eu aperto tirar foto já abre direto isso (gerenciador de arquivos), não abre a opção de tirar foto pelo Toba" + "eu tenho um bambu da sorte e uma ficus benjamina variegada, cadê elas na library".

- **📷 Câmera e 🖼️ Galeria:** o detalhe da planta tem dois botões. 📷 Câmera abre a câmera direto (`capture="environment"`), 🖼️ Galeria escolhe uma foto pronta. Com foto, os dois viram ícones em cima dela (junto do 🗑️).
- **APK 4.1 (versionCode 32):** o app do celular ignorava o tipo do arquivo e sempre abria o gerenciador com `*/*`. Agora `onShowFileChooser` respeita o `accept`: imagem abre só imagem e, com `capture`, abre a câmera (`ACTION_IMAGE_CAPTURE` + `FileProvider` `br.com.toba.app.fotos`, arquivo em `cache/camera/`). Sem permissão de câmera nova. Backup .json e CSVs seguem iguais. Arquivo novo: `TobaAndroid/app/src/main/res/xml/toba_fotos.xml`.
- **🎋 Bambu-da-sorte** (*Dracaena sanderiana*, 🌿 Folhagens) e **🌳 Ficus-benjamina** (*Ficus benjamina*, a variegada no "look"; 🌴 Grandonas): ficha completa, foto real do Wikimedia Commons, Guia, Raio-X e adubo. A busca e o "Não achou?" acham pelos nomes científicos. Catálogo com 52 plantas.
- **Ficha: chip de luz corrigido:** "sem sol direto" aparecia como ☀️ Sol (costela, antúrio, begônia, violeta, comigo, pilea, batom...). Agora é ⛅ Meia-luz (`gardenLightChip`).
- docs/android.md, docs/routine.md e a ajuda ❔ atualizados. sw segue toba-v95.

Arquivos: TobaRoutine/js/garden-book-ui.js, TobaAndroid/app/auto/br/com/toba/app/MainActivity.java, TobaAndroid/app/src/main/AndroidManifest.xml, TobaAndroid/app/src/main/res/xml/toba_fotos.xml (novo), TobaAndroid/app/build.gradle (4.1 / 32), TobaRoutine/js/garden-metrics.js, garden-book.js, garden.js, TobaRoutine/css/garden.css, TobaRoutine/TobaRoutine-Garden.html, assets/toba-common.js (Patch v2.56), docs/android.md, docs/routine.md.

**Commit sugerido:** `v2.56 - Toba Garden: camera de verdade na foto da planta (APK 4.1) + bambu-da-sorte e ficus-benjamina`

## v2.57 — 🟣 Elástico por séries × reps (igual a academia) + 💪 Fiz mais?

Rafa: "como eu treino Saitama e elástico, acho que tinha que mudar o treino de elástico, faz muito mais sentido ser por repetição e não por tempo" + "série + reps, mas eu monto o treino, então escolho o número de reps" + "enquanto tá rodando deveria aparecer tipo + fiz mais?" + "vê o módulo da academia e faz algo similar pro elástico".

- **🔢 Tu monta o treino:** na abertura de cada treino de elástico, cada exercício tem − / + de **séries** e de **reps** (padrão 3 × 12, abdominal e encolhimento 15). O Toba lembra por treino. Os chips mostram o total de séries, o descanso e o tempo estimado.
- **🏋️ Ao vivo igual a academia:** um exercício por vez com as bolinhas lá em cima, bonequinho, cor do elástico (toca pra trocar), "última vez 3 × 12 · Roxo", régua de reps e **✓ Série feita**. O timer de descanso é o mesmo da academia (60 s; troca em 60/90/120/180 e o Toba lembra). Acabou as séries, já pula pro próximo exercício. + Série / − Série, Pular e Anterior/Próximo.
- **💪 Fiz mais?** +1 / +2 / +5 (e −1) na série da vez. Já marcou e lembrou que fez mais? Toca na série (✏️) e corrige.
- **✋ Um lado só** (tríceps acima da cabeça, remada de um braço, coice e roscas ✋): as reps são de cada lado e contam os dois.
- **Conta de verdade:** o 💪 Kg levantado, o 🗿 Golem do RPG, o mapa de calor e o 🔁 Repetições do mês usam as reps que tu marcou (antes era tempo × ritmo chutado). Treino antigo por tempo continua igual.
- 🔊 A voz fala o próximo exercício, a cor do elástico e as reps no descanso.
- Planos sem os minutos no nome (agora depende do que tu monta): Corpo todo com elástico, Um elástico só, Costas com elástico, Bíceps com elástico.
- Anotar na mão (+ Treino › 🏠) um treino de elástico grava as séries × reps da tua montagem.
- docs/health.md atualizado. Arquivo novo no PRECACHE: sw toba-v96.

Arquivos: TobaHealth/js/sessao-elastico.js (novo), TobaHealth/js/sessao-casa.js, TobaHealth/js/sessao.js, TobaHealth/js/health-metrics.js, TobaHealth/css/casa.css, TobaFit/TobaFit-Treinos.html, sw.js (toba-v96), assets/toba-common.js (Patch v2.57), docs/health.md.

**Commit sugerido:** `v2.57 - Elastico por series x reps igual a academia + fiz mais`

## v2.58 — 👿 Boss do Sono: deitar mais cedo virou luta de boss + 🍽️ Ozemtoba, o app de dieta

Rafa: "VAMO DERROTAR O BOSS DO SONO PAI" + "fico no celular vendo shorts, o toba tem que me ajudar nisso".

- **👿 Boss do Sono (Toba Health):** campanha por níveis. Cada nível dura 7 noites e tem uma hora de deitar; venceu, ela adianta 20 minutos, até a hora boa (acordar menos a meta de sono). O Toba sugere os horários pelo relógio e dá pra ajustar.
- **⚔️ O dano vem da noite de verdade:** deitou na hora tira 10, largou o celular meia hora antes tira 5, os dois juntos dão 💥 crítico de 20. O boss tem 70 de vida. Fugiu? Tenta o mesmo nível; fugiu duas vezes, o passo cai pra 10 minutos.
- **🌙 Plano de hoje:** último café, treino acabado, celular longe e cama, com contagem pro próximo.
- **🥷 Quem roubou teu sono:** quais apps ficaram abertos da hora do 📵 até dormir.
- **🛡️ Armadura:** passo a passo pra zerar os Shorts, ligar o modo Sono e tirar o carregador da cama.
- **🔔 Avisos no celular:** 1 h antes, 30 min antes e na hora de deitar. Funciona no APK que já tá instalado.
- **🗡️ RPG:** 100 XP por nível vencido (50 defendendo o trono), 4 troféus novos e atalho na aba 👹 Boss.
- **📱 Widget novo da home:** Boss do Sono (P e M), com a vida dele e a hora de deitar.

Arquivos: TobaHealth/TobaHealth-Boss.html, TobaHealth/js/boss-sono.js, TobaHealth/css/boss-sono.css (novos), TobaHealth/TobaHealth-Index.html, TobaHealth/js/health-metrics.js, health-core.js, screen-core.js, TobaRoutine/js/routine-alerts.js, TobaRoutine/TobaRoutine-Garden.html, TobaRoutine-Calendar.html, assets/toba-rpg.js, perfil-rpg.js, perfil-rpg.css, portal-widgets.js, toba-common.js (Patch v2.58), sw.js (toba-v97), CLAUDE.md, docs/health.md, docs/player.md, docs/routine.md.

**Dados:** campo novo opcional `sleepBoss` no banco do Health e `pb` nos dias de tela antigos. Banco e backup antigos continuam funcionando.

**Como testar:** Toba Health › 👿 Boss do Sono › confere os dois horários › ⚔️ Começar a luta hoje. Amanhã, com o relógio puxado, a primeira noite aparece com o dano.

### 🍽️ Ozemtoba (nome provisório)

Rafa: "eu quero saber o quanto eu to comendo na real" + "queria montar uma REGRA, eu so trabalho na base da ordem" + "em casa eu consigo pesar, no trampo é na colherada".

- **📋 Plano:** cada refeição tem hora, dias e exatamente o que vai no prato. Mostra quanto o plano dá em cada dia da semana contra a meta.
- **🍽️ Hoje:** a refeição da vez já vem aberta. ✓ Comi certinho, ✏️ Comi diferente ou ⏭️ Pulei. Diz quanto falta e em quanto o dia fecha seguindo o plano.
- **⚖️ Grama e colher juntas:** em casa vem o peso grande, no trampo vem a colherada. Pesou a tua colher? Troca uma vez e vale pro plano inteiro.
- **🍕 Comi fora da dieta:** anota na hora mesmo sem saber as calorias. Fica ⏳; depois é 📋 Copiar pro Cloba, 📥 Colar a conta.
- **📥 Colar plano:** o Cloba monta no chat, cola, confere a prévia e usa. O plano antigo fica guardado no ↩.
- **🥚 158 comidas** da tabela TACO (Unicamp), com medidas caseiras do IBGE. Dá pra corrigir pelo rótulo, criar comida e salvar 🍱 pratos. Receitas e sorvetes do Kitchen aparecem juntos.
- **📊 Análise com a balança e o relógio:** peso, gordura, massa magra, ritmo por semana, gasto do dia, quanto falta até a gordura escolhida e o 🕵 gasto real, que aparece com 14 dias fechados.
- **🎯 Meta:** sugestões pelo teu gasto, nunca abaixo do basal.
- **👹 Boss da Dieta:** 5 níveis de 7 dias, da 🍗 Coxinha Mutante ao 🐉 Dragão da Larica. Cada refeição certinha é um golpe, proteína na meta bate mais e o dia perfeito é 💥 crítico. Pular refeição não dá dano e comer fora não cura o boss.
- **🗡️ RPG:** 100 XP por nível vencido (50 defendendo o trono), 4 troféus novos e atalho na aba 👹 Boss.
- **🏠 Home:** card novo, números do Configurador e 4 widgets (Calorias de hoje, Próxima refeição, Boss da Dieta, Comi fora). Entra no backup geral e na nuvem.

Arquivos: TobaDiet/ (novo: TobaDiet-Index.html, css/diet.css, js/diet-foods.js, js/diet-metrics.js, js/diet-core.js, js/diet.js), docs/diet.md (novo), index.html, assets/portal.js, portal-views.js, portal-widgets.js, toba-cloud.js, toba-common.js, toba-rpg.js, perfil-rpg.js, sw.js (toba-v97), CLAUDE.md, docs/player.md.

**Dados:** banco novo `TOBA_DIET_DB` (+ `_AUTO_BACKUP`). Só lê o Health e o Kitchen, não grava neles. Nenhum banco antigo muda.

**Como testar:** home › 🍽️ Ozemtoba › 🎯 Escolher minha meta › 📋 Plano › ＋ Refeição (Almoço, trampo, arroz em colher) › 🍽️ Hoje › ✓ Comi certinho. Depois 🍕 Comi fora sem calorias › 📋 Copiar pro Cloba. O 👹 Boss aparece no Hoje assim que o plano existir.

**Commit sugerido:** `v2.58 - Boss do Sono + Ozemtoba: app de dieta com plano por horario, analise pela balanca e Boss da Dieta`

## v2.59 — Ozemtoba quase um Task: 🍴 num toque, prato que gira e troféus

- 🍴 **Comi num toque**: cada refeição do Hoje virou um bloco com o garfo do lado, igual à rega do Garden. Tocou, anotou. Tocou de novo, desfez. Quando a hora passa, aparece o ✕ de "não comi".
- **O número primeiro**: "Comi hoje" grandão no topo, com a meta do lado.
- 🍰 **Comi outra coisa** logo embaixo do número: bolo, coxinha e companhia em atalhos, com busca. Sabe a conta, entra na hora. Não sabe, anota só o nome e ela fica ⏳.
- 🔄 **Prato que gira**: a mesma refeição pode ter até 6 pratos e troca sozinha a cada 2 dias. O Plano mostra o que vem por aí, e dá pra trocar o prato só de hoje.
- 📥 **Colar plano** aceita vários pratos e avisa se o total passa da meta antes de gravar.
- 🏆 **12 troféus do Ozemtoba** no álbum do Perfil: sequência na regra, dias com tudo anotado, proteína, Réu confesso, Chef do Toba... Nenhum premia comer menos.
- 🍰 Comida nova no catálogo: bolo caseiro simples.

Arquivos: `TobaDiet/TobaDiet-Index.html`, `TobaDiet/css/diet.css`, `TobaDiet/js/diet.js`, `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet-core.js`, `TobaDiet/js/diet-foods.js`, `assets/toba-player.js`, `assets/toba-rpg.js`, `assets/perfil.js`, `assets/portal-widgets.js`, `assets/toba-common.js`, `docs/diet.md`, `docs/player.md`.

**Dados:** `TOBA_DIET_DB` ganha campos opcionais (`plan.slots[].alts`, `plan.start`, `picks`, `days[].slots[].menu`). O plano e as anotações da v2.58 continuam valendo sem migrar nada.

**Como testar:** Ozemtoba › Hoje › toca no 🍴 de uma refeição (e de novo pra desfazer) › 🍰 Comi outra coisa › Bolo › ✓ Comi isso. Depois 📋 Plano › abre uma refeição › 🔄 ＋ Outro prato pra variar › Salvar, e confere o "O prato muda a cada 2 dias". Troféus: 🎮 Perfil › álbum › 🍽️ Ozemtoba.

**Commit sugerido:** `v2.59 - Ozemtoba: comi num toque, comi outra coisa no topo, prato que gira a cada 2 dias e trofeus`

## v2.60 — Tocou na comida, o Kitchen ensina a fazer

- 👨‍🍳 **Ozemtoba ligado no Toba Kitchen**: abre a refeição, toca em "Ovo cozido" e cai direto no preparo. Só vira botão o que vai pro fogo (ou precisa lavar).
- 🍽️ **A tua quantidade vai junto**: "No teu prato: 170 g" e quanto separar cru, em média.
- 🥚 **O básico**: chip novo nas Receitas com 23 preparos do dia a dia (ovo, frango, bife, peixe, arroz, feijão, legumes, café coado...), com modo cozinha e timer.
- ⏲️ **Ponto à escolha**: gema mole, cremosa ou dura; bife mal passado, ao ponto ou bem passado. O timer acompanha.
- ↩ Terminou, volta pro prato com a refeição aberta, do lado do 🍴.
- O básico não entra na conta do troféu do livro nem nas receitas feitas.

Arquivos: `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/css/kitchen-base.css`, `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/kitchen.md`, `docs/diet.md`.

**Dados:** nenhum banco muda. O modo cozinha temporário (`toba_kitchen_live`) ganha `plate` e `picks`, opcionais.

**Como testar:** Ozemtoba › Hoje › abre uma refeição › toca numa comida com 👨‍🍳 Como fazer › Modo cozinha › Terminei › Voltar. Depois Toba Kitchen › Receitas › 🥚 O básico.

**Commit sugerido:** `v2.60 - Ozemtoba + Toba Kitchen: tocou na comida abre como fazer, com timer e a quantidade do prato`

## v2.61 — Dieta por dia, minha proteína e o sorvete da Ninja

- 📅 **Plano por dia da semana**: toca na segunda e vê só a segunda. Cada dia com o seu total e a tua meta do lado.
- 📥 **Colar por dia**: o texto pode vir com `SEGUNDA` em cima e as refeições embaixo. A prévia também mostra dia por dia.
- ✏️ **Comi só parte**: abre o prato e tira no ✕ o que ficou. A refeição mostra "Comi uma parte".
- 🥩 **Amanhã**: o Hoje mostra o que vem no dia seguinte, a tempo de descongelar a carne.
- 💪 **Minha proteína**: nome, dose e números do rótulo num lugar só (aba Comidas). Trocou de marca, o plano inteiro acompanha. Também entra pelo 📥 Colar, com uma linha.
- 🍦 **Ninja no Comi outra coisa**: as receitas do Toba Sorvete num toque, já em meio pote. Se a receita leva whey, conta com a tua proteína.
- 👨‍🍳 **Filtro Kitchen**: as receitas do Toba num filtro só, sorvetes de um lado e refeições do outro. Na busca, elas dizem de onde vêm. Tocou, dá pra abrir a receita.
- O topo do Hoje agora diz o dia da semana.
- Correção: na prévia do 📥 Colar, comida e quantidade voltaram a ficar lado a lado.

Arquivos: `TobaDiet/js/diet.js`, `TobaDiet/js/diet-metrics.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`.

**Dados:** nenhuma chave nova. O rótulo da comida `f:whey` (`labels`) pode ter `name`, opcional. Plano antigo e plano que gira continuam abrindo.

**Como testar:** Ozemtoba › Plano › toca nos dias. 📥 Colar plano com `SEGUNDA` e as refeições embaixo › confere a prévia › Trocar plano. No Hoje, abre uma refeição › ✏️ Comi só parte › ✕ numa comida › Salvar.

**Commit sugerido:** `v2.61 - Ozemtoba: plano por dia da semana, comi so parte, minha proteina e sorvete da Ninja`

## v2.62 — Salada de montar

- 🥗 **Salada no prato**: abre a refeição, toca na salada e marca o que tem hoje. Sem pimentão? Tira. Tem palmito? Põe.
- ⭐ **A tua de sempre** já vem marcada. Não tocou, vale ela. Muda na aba Comidas ou no "Usar sempre assim".
- Sem pesar: a conta usa um prato médio de cada coisa. Azeite e molho contam à parte.
- Já marcou o 🍴? Dá pra remontar, só a salada muda na anotação.
- 📥 O texto do plano aceita a linha `SALADA | alface, tomate, palmito`.
- Comidas novas: pimentão, palmito e cebola.

Arquivos: `TobaDiet/js/diet-foods.js`, `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet-core.js`, `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`.

**Dados:** `TOBA_DIET_DB` ganha `salad` (opcional, com padrão no normalize). Item de prato e de anotação pode ter `sal`.

**Como testar:** Ozemtoba › Comidas › A minha salada › escolhe a padrão. Plano › põe "Salada" numa refeição de hoje. Hoje › abre a refeição › toca na salada › troca uma coisa › Pronto.

**Commit sugerido:** `v2.62 - Ozemtoba: salada de montar, com a padrao da pessoa e o que tem no dia`

## v2.63 — Raio-X 5000: a comida entrou na análise

- 🎯 **Foco da semana**: no topo, o hábito mais longe da meta e o próximo passo. Sono, passos, calorias, proteína e força lado a lado.
- 🍽️ **Comida do dia**: comeu x gastou, proteína, carbo, gordura e cada refeição. Vale pra qualquer dia no ‹ ›.
- 🍽️ **Comida em 7 dias**: comeu e gastou de cada dia, o saldo médio e quanto isso dá em kg por semana.
- ⚖️ **A conta bate com a balança?**: compara o que a conta previa com o que a pesagem mostrou. Enquanto falta dado, mostra o que falta.
- 🔀 **O que anda junto**: comida com sono, treino e fim de semana; sono com tela e treino. Só mostra diferença que não parece acaso.
- 🔬 **Análise de calorias comidas e proteína** por dia, semana, mês, semestre e ano. A proteína também entrou no "Tá melhorando?".
- 📈 **Tá melhorando?** agora diz por onde começar quando algo piora.
- 📌 **Atalhos no topo** pra pular direto pra cada parte. O Mês a mês começa com 3 meses.
- Dia sem anotação ou pela metade fica fora das médias. A tela avisa quando ainda não dá pra concluir.
- Correção: assunto sem lado bom (temperatura da pele) não diz mais "melhor dia" nem fica verde ou vermelho.

Arquivos: `TobaHealth/js/relogio-dieta.js` (NOVO), `TobaHealth/css/relogio-dieta.css` (NOVO), `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/js/relogio-sono.js`, `assets/toba-common.js`, `sw.js`, `docs/health.md`, `docs/diet.md`, `CLAUDE.md`.

**Dados:** nenhuma mudança no banco. O Raio-X só lê a dieta, as pesagens e o relógio.

**Como testar:** Toba Health › Raio-X › confere o Foco e a Comida de hoje › toca nos ❔ › volta um dia no ‹ › toca em "Ver a proteína" ou em 🥩 no Tá melhorando?.

**Commit sugerido:** `v2.63 - Raio-X com a comida: foco da semana, comeu x gastou, balanca x conta e cruzamentos`

## v2.64 — Foto do prato vira anotação

- 📸 **Manda a foto, cola o texto**: o Cloba olha o prato no chat e devolve um texto. Copia, toca em **📥 Colar prato do Cloba** no Hoje, confere e ✓ Anotar.
- Entra na refeição certa sozinho. Se não for ela, toca em outra ou em "Fora do plano".
- Colou de novo? Troca, não soma. E o plano da semana fica quieto.
- 📥 Quando o celular deixa, o texto copiado já aparece colado.

Arquivos: `TobaDiet/js/diet.js`, `TobaDiet/js/diet-metrics.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`.

**Dados:** nenhuma chave nova. A comida que veio na linha entra em `foods` com `gone: true` (campo que já existia) e não aparece nas listas.

**Como testar:** copia as duas linhas `COMI | hoje | 11:30 | Almoço` e `- Coxinha | 1 un | 250 kcal 9 p 25 c 13 g` › Ozemtoba › Hoje › 📥 Colar prato do Cloba › ✓ Anotar. Cola de novo e confere que o total não dobrou.

**Commit sugerido:** `v2.64 - Ozemtoba: foto do prato vira texto pra colar e anotar a refeicao`

## v2.65 — Hora que comeu, não a do plano

- Correção: refeição do plano anotada em outro horário agora mostra **a hora que tu comeu** no Hoje, e entra na ordem certa. Antes aparecia a do plano. O mesmo vale pro nome.

Arquivos: `TobaDiet/js/diet.js`, `assets/toba-common.js`, `docs/diet.md`.

**Dados:** nada muda. A hora certa já estava salva, só a tela mostrava a errada.

**Como testar:** Ozemtoba › Hoje › marca o Lanche no 🍴 › abre ele › ✏️ Mudar › troca o horário › Salvar. O cartão mostra a hora nova.

**Commit sugerido:** `v2.65 - Ozemtoba: refeicao anotada mostra a hora que comeu`

## v2.66 — O dia num print só

- No Hoje, **🍰 Comi outra coisa** e **📥 Colar prato** ficaram menores e lado a lado. Sobra mais tela pras refeições.

Arquivos: `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `assets/toba-common.js`.

**Dados:** nada muda.

**Como testar:** Ozemtoba › Hoje › confere os dois botões na mesma linha e toca em cada um.

**Commit sugerido:** `v2.66 - Ozemtoba: botoes do Hoje menores e lado a lado`

## v2.67 — Treino de sono de verdade

O 👿 Boss do Sono agora começa do jeito certo, em 3 passos:

- 😴 **Teu sono hoje**: quantas horas tu dorme na média, que horas pega no sono e que horas acorda. O Toba diz se tá faltando sono e quanto é saudável pra tua idade. Dá pra abrir e conferir noite por noite.
- 🎯 **Tua meta**: escolhe que horas quer acordar, quantas horas quer dormir, ou os dois. O Toba acha a hora de deitar.
- 🏋️ **Teu treino**: semana por semana até chegar lá, com ritmo Leve, Firme ou Brabo, e o que fazer todo dia.
- ⚔️ **Já tava lutando?** Nada se perde. Toca em **🎯 Montar meu treino de sono**: o boss de agora continua com a mesma vida e a meta nova entra no próximo nível.
- Correção: acordar no meio da noite e voltar a dormir conta como uma noite só. Antes, valia só o pedaço maior e a hora de dormir podia sair mais tarde que a real. Cochilo de tarde também não entra mais.

Arquivos: `TobaHealth/js/boss-sono.js`, `TobaHealth/js/health-metrics.js`, `TobaHealth/css/boss-sono.css`, `TobaHealth/TobaHealth-Boss.html`, `assets/toba-common.js`, `docs/health.md`.

**Dados:** campos novos e opcionais no `sleepBoss` do Health (hora de acordar, horas de sono, ritmo e meta trocada). Luta antiga e backup antigo continuam valendo.

**Como testar:** Toba Health › 👿 Boss do Sono › confere a média e as noites › 🎯 Montar meu treino de sono › escolhe a hora de acordar › ✅ Usar essa meta. A vida do boss continua igual.

**Commit sugerido:** `v2.67 - Boss do Sono: media de sono, meta por hora de acordar ou horas de sono e treino por semana`

## v2.68 — Despertador que não deixa dormir

⏰ **Despertador com desafio**, dentro do Toba Health. **Precisa do APK 4.2.**

- **Só cala com o desafio:** 🧮 conta, 🐑 pular carneiro, 📳 chacoalhar ou 🧠 sequência de cores. No 🎲 sorteio tu só descobre na hora.
- **Sem fuga:** sair da tela ou abaixar o volume não resolve.
- **Soneca na rédea:** tu escolhe quantas pode, ou nenhuma.
- **👀 Tá acordado mesmo?** Se quiser, ele pergunta 5 minutos depois. Não respondeu, toca de novo.
- **Hora do treino:** se o 👿 Boss do Sono tem hora de acordar, ele já sugere a mesma.
- **⏭️ Pular amanhã:** feriado sem precisar desligar tudo.
- **🚧 Arruma antes de confiar:** avisa se falta liberar alguma coisa no celular.
- **🧪 Teste:** toca em 20 segundos com o celular bloqueado, igual de manhã.

Arquivos: `TobaHealth/TobaHealth-Despertador.html` (NOVO), `TobaHealth/js/despertador.js` (NOVO), `TobaHealth/css/despertador.css` (NOVO), `TobaHealth/TobaHealth-Index.html`, `TobaHealth/js/boss-sono.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/android.md`, `docs/health.md`, `TobaAndroid/app/build.gradle`, `TobaAndroid/app/src/main/AndroidManifest.xml` e em `TobaAndroid/app/auto/br/com/toba/app/`: `Wake.java`, `WakeLogic.java`, `WakeReceiver.java`, `WakeService.java`, `WakeActivity.java`, `WakeGame.java`, `WakeNotice.java` (NOVOS), `TobaBridge.java`, `MainActivity.java`.

**Dados:** nenhuma mudança no banco. O alarme fica guardado só no app deste celular.

**Como testar:** instala o APK 4.2 › Toba Health › ⏰ Despertador › cria o alarme › arruma o que aparecer em 🚧 › 🔒 Daqui 20 s, bloqueia o celular e espera. Nas primeiras manhãs, deixa o alarme normal do celular ligado junto.

**Commit sugerido:** `v2.68 - Despertador com desafio: conta, carneiro, chacoalhar e sequencia (APK 4.2)`

## v2.69 — Raio-X de quadradinhos

O 🩻 Raio-X não é mais uma tira sem fim. Agora são **9 quadradinhos coloridos** lá em cima:

- 🎯 Foco, 👟 Passos, 😴 Sono, 🍽️ Ozemtoba, 🤡 Cloba, 🧬 Corpo, ⚖️ Balança, 📈 Evolução e 🗓️ Histórico.
- **Tocou, abriu ali embaixo.** A tela não pula mais. Tocou de novo, fecha, igual os troféus.
- **Cada um tem a sua cor**, e o conteúdo abre com a mesma cor.
- **O número do dia já aparece no quadradinho**, com uma barrinha mostrando quanto falta. Muita coisa dá pra ver sem abrir nada.
- **Desceu a página?** Os ícones viram uma barrinha no topo, pra trocar de assunto sem voltar.
- Tudo da comida ficou junto no 🍽️ Ozemtoba: o dia, os 7 dias e a conta com a balança.
- O 😴 Sono ganhou a hora de deitar de hoje e o atalho pro 👿 Boss do Sono.
- Correção: o Foco e o Papo reto mandavam deitar em horas diferentes. Agora é uma hora só. Se tu tá lutando com o Boss, vale a do teu treino.

Arquivos: `TobaHealth/js/relogio-menu.js` (NOVO), `TobaHealth/css/relogio-menu.css` (NOVO), `TobaHealth/TobaHealth-Relogio.html`, `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-dieta.js`, `TobaHealth/js/relogio-sono.js`, `TobaHealth/css/relogio-dieta.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/health.md`.

**Dados:** nenhuma mudança no banco.

**Como testar:** Toba Health › 🩻 Raio-X › toca em cada quadradinho › toca de novo pra fechar › no 🗓️ Histórico, desce a página e troca de assunto pela barrinha › confere que o 🎯 Foco e o 🤡 Cloba mandam deitar na mesma hora.

**Commit sugerido:** `v2.69 - Raio-X: menu de quadradinhos coloridos e uma hora de deitar so`

## v2.70 — Noite partida agora é uma noite só

Acordou no meio da madrugada e voltou a dormir? O relógio parte a noite em pedaços, e o 🩻 Raio-X mostrava só o maior e chamava o resto de cochilo.

- **O Raio-X junta os pedaços**, com a mesma conta do 👿 Boss do Sono: até 1 hora acordado, ainda é a mesma noite.
- A hora de deitar, o tempo dormido, as fases, a nota do sono e as médias passam a contar a noite inteira. O tempo entre um pedaço e outro aparece como acordado.
- **Os quadrados de sono da tela inicial** mostram a mesma noite. O cochilo, que antes entrava somado, agora vai escrito do lado.
- Cochilo de tarde continua sendo cochilo.
- Vale também pras noites antigas. Alguns recordes e médias de sono podem mudar, porque agora contam a noite toda.
- O visual é o mesmo.

Arquivos: `TobaHealth/js/health-metrics.js`, `TobaHealth/js/relogio.js`, `TobaHealth/js/relogio-dia.js`, `TobaHealth/js/relogio-sono.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/js/relogio-nota.js`, `TobaHealth/js/relogio-recordes.js`, `assets/portal-widgets.js`, `assets/toba-common.js`, `docs/health.md`.

**Dados:** nenhuma mudança no banco. Os pedaços continuam guardados como o relógio mandou; o Toba só junta na hora de mostrar.

**Como testar:** Toba Health › 🩻 Raio-X › 😴 Sono, num dia em que acordou de madrugada › confere a hora de deitar e o total com o 👿 Boss do Sono › volta pra tela inicial e olha o quadrado do sono.

**Commit sugerido:** `v2.70 - Raio-X junta a noite partida com a mesma conta do Boss do Sono`

## v2.71 — A dieta de hoje ficou lindona

- 🍩 **A roda do dia**: cada refeição é uma fatia, na cor dela. A apagada ainda vem no plano.
- 🎨 **Cada refeição tem ícone e cor**: ☕ café, 🍛 almoço, 🥪 lanche, 🍲 janta, 🌙 ceia. Comeu, o cartão acende. As mesmas cores na aba Plano.
- 🔢 Do lado da roda: quanto falta e a proteína, que fica verde quando bate a meta.
- 😌 **Sem bronca**: o cartão mostra a comida. "Diferente do plano" só aparece quando abre.
- 🍒 Comida colada do Cloba ganhou desenho, inclusive a que já estava anotada.
- 📱 Cartões mais baixos: o dia inteiro cabe num print.
- Abriu a refeição, tem proteína, carbo e gordura dela.

Arquivos: `TobaDiet/js/diet.js`, `TobaDiet/js/diet-metrics.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`.

**Dados:** nada muda, é só a tela.

**Como testar:** Ozemtoba › Hoje › toca num 🍴 e vê a fatia acender › abre uma refeição › volta um dia no ‹ › confere as cores no Plano.

**Commit sugerido:** `v2.71 - Ozemtoba: Hoje com a roda do dia, cor e icone por refeicao`

---

## v2.72 — Lindamento parte 1: cada app com a sua cor

- 🎨 **A entrada de cada app virou quadradinhos coloridos**, no estilo do menu novo do Raio-X. Tudo continua na mesma ordem e abre no mesmo lugar.
- 🔢 **Cada quadradinho já conta a novidade**: livre hoje no Bank, passos e hora de deitar no Health, km/l no Racing, itens da lista no Kitchen, tempo de tela no Routine.
- 🙈 Se você esconde os valores na tela inicial, eles ficam escondidos ali também.
- ✨ **Todo app ganhou um brilho de leve com a cor dele** no topo, botões com mais vida e aba escolhida na cor do app.
- 🟢 **Os números puxam a cor do quadradinho**: verde fica verde, vermelho fica vermelho.
- ☑️ As caixinhas de marcar cinzas viraram caixinhas do Toba.
- 🏋️ O aviso comprido de "mudou de casa" no Health e no Fit virou atalho.

Arquivos: `assets/toba-common.css`, `assets/toba-common.js`, os `-Index.html` do Bank, Health, Fit, Routine, Kitchen, Racing e Turism, `TobaFit/js/fit-hub.js`, `TobaFit/css/fit-base.css`, `TobaHealth/css/health-base.css`, `TobaTurism/css/turism-base.css`, `_molde-app/TobaMolde-Index.html`, `CLAUDE.md`.

**Dados:** nada muda, os quadradinhos só leem.

**Como testar:** abre cada app pela tela inicial › confere se o número do quadradinho bate com a tela de dentro › marca uma caixinha na Lista de compras.

**Commit sugerido:** `v2.72 - Lindamento 1: base com cor e hubs em quadradinhos`

---

## v2.73 — Lindamento parte 2: a tela inicial

- 🌈 **Cada app tem a sua cor na tela inicial**, nas visões Quadradinho, Linha e Completo. São as mesmas cores dos ⭐ Meus widgets, que ficaram como estavam.
- ⚡ O nome TOBA SOLUTIONS ganhou degradê.
- 🧱 Teu título de jogador aparece inteiro, sem os três pontinhos. A chama da sequência ficou só com o número.
- ✂️ Texto cortado consertado: consumo e nome nos widgets pequenos, o "g" do kg e as frases dos apps na visão Linha.
- 🏋️ O botão Treinos sozinho agora ocupa a linha toda.

Arquivos: `index.html`, `assets/portal.css`, `assets/portal-views.js`, `assets/portal-widgets.js`, `assets/toba-player.js`, `assets/toba-player.css`, `assets/toba-common.js`.

**Dados:** nada muda. Tua ordem de apps e teus widgets continuam iguais.

**Como testar:** tela inicial › ⚙️ › Painel › passa pelas 4 visões.

**Commit sugerido:** `v2.73 - Lindamento 2: home com a cor de cada app`

---

## v2.74 — Lindamento parte 3: Routine

- ⚡ **Rotina**: tarefas com um tom dourado, atrasadas com um tom vermelho, e a bolinha de marcar mais visível.
- 🔔 O aviso das notificações perdeu aquela borda branca e ficou curtinho.
- 🛠️ **Task**: o dia que ainda vem aparece em dourado. Vermelho é só pra atraso.
- 📅 **Calendar**: o resumo e o mês não ficam mais grudados.
- ✍️ **Criar tarefa, task e evento**: emojis alinhados certinho e a caixinha de marcar sempre no canto direito.
- 📱 **Toba Screen**: o número cabe dentro do anel quando passa de 100% e os nomes dos quadradinhos aparecem inteiros.
- 💬 As caixas de dica azuis e verdes de todos os apps ficaram arredondadas.

Arquivos: `assets/toba-common.css`, `assets/toba-common.js`, `TobaRoutine/css/routine-base.css`, `TobaRoutine/css/screen-routine.css`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/routine-task-sheet.js`, `TobaRoutine/js/task.js`.

**Dados:** nada muda, é só visual.

**Como testar:** Rotina › marca e desmarca uma tarefa › + Tarefa › confere a folha › Toba Screen › olha o anel.

**Commit sugerido:** `v2.74 - Lindamento 3: Routine e tempo de tela`

---

## v2.75 — Lindamento parte 4: Bank e Kitchen

- 💸 **Gastos**: cada categoria tem a sua cor e o seu ícone num quadradinho. A mesma cor aparece na barra e na lista, então dá pra achar no olho.
- 📅 A data dos gastos ficou curtinha (29/12) e a linha não quebra mais.
- 🍳 **Semana do Kitchen**: dia vazio agora cabe numa linha só. A semana inteira aparece sem rolar.
- 🛒 O botão da lista de compras desgrudou dos quadradinhos.
- 📖 **Receitas**: ícone com a cor do Kitchen e informação numa linha só. Quem escreveu a receita continua aparecendo quando abre.
- 🧾 As listas de todos os apps ganharam um tom de leve da cor do app.

Arquivos: `assets/toba-common.css`, `assets/toba-common.js`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/js/bank-core.js`, `TobaBank/js/gastos.js`, `TobaBank/css/bank-base.css`, `TobaBank/css/gastos.css`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/semana.js`, `TobaKitchen/css/kitchen-base.css`.

**Dados:** nada muda. A cor sai da categoria que já estava gravada.

**Como testar:** Gastos › toca numa categoria e vê o filtro › abre um gasto › Kitchen › Semana › ➕ Receita num dia vazio.

**Commit sugerido:** `v2.75 - Lindamento 4: Bank com cor por categoria e semana enxuta`

---

## v2.76 — Lindamento parte 5: Racing, Drive e Tourism

- 🧭 **Toba Drive**: os botões perderam a borda branca e cada atalho tem a sua cor. A busca mostra "Pra onde, piloto?" inteiro.
- 🛠️ **Oficina**: os 4 quadradões coloridos, um por assunto.
- ⛽ **Combustível**: o Raio-X não fica mais grudado nos quadradinhos de cima.
- 🌎 **Toba Places**: as listas ganharam a cor do app.
- 💸 No Gastos, "7 compras + 1 parcela" não invade mais o quadradinho do lado.
- 🚘 O Android Auto não foi mexido.

Arquivos: `assets/toba-common.js`, `TobaRacing/TobaDrive/TobaDrive.html`, `TobaRacing/TobaDrive/css/drive.css`, `TobaRacing/css/racing-base.css`, `TobaTurism/css/turism-base.css`, `TobaBank/css/gastos.css`.

**Dados:** nada muda, é só visual.

**Como testar:** Toba Drive › olha os botões › 🛠️ › Combustível › Toba Places.

**Commit sugerido:** `v2.76 - Lindamento 5: Racing, Drive e Tourism`

---

## v2.77 — Lindamento parte 6: Health, Fit e Perfil

**Arquivos novos/alterados:** `TobaHealth/js/pesagem.js`, `TobaHealth/css/pesagem.css`, `TobaHealth/js/boss-sono.js`, `TobaHealth/css/treinos.css`, `TobaBank/js/gastos.js`, `assets/perfil.js`, `assets/perfil.css`, `assets/toba-common.css`, `assets/toba-common.js`.

1. **Pesagem com cor:** gordura, músculo, água e basal ganharam quadradinho da própria cor, e o histórico mostra quanto o peso subiu ou desceu desde a pesagem anterior.
2. **Nova pesagem alinhada:** a data e hora ganhou mais espaço e os campos ficaram na mesma linha.
3. **Álbum de conquistas colorido:** cada app do álbum tem a sua cor, com o ícone num quadradinho, e os nomes compridos não ficam mais cortados.
4. **Hall no Perfil:** os ícones não encostam mais nos números e o quadradinho do Saitama não tem mais aquele vazio.
5. **Menus e ⚙️:** os ícones dos menus pegam a cor do app.
6. **Detalhes de TOC:** mais respiro entre os títulos do Treinos, nada de "-R$ 0,00" no Gastos zerado e nada de "Histórico" sem histórico na Pesagem.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abra a Pesagem (e o + Pesagem), os Treinos (e o + Treino) e o Perfil, descendo até o álbum.

**Commit sugerido:** `v2.77 - Lindamento 6: Health, Fit e Perfil`

---

## v2.78 — Gravação protegida em todo canto

**Arquivos novos/alterados:** `assets/portal.js`, `assets/portal-widgets.js`, `assets/toba-common.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRacing/js/racing-drive.js`, `testes/carregar.js` (NOVO), `testes/gravacao-protegida.test.js` (NOVO), `CLAUDE.md`.

1. **Memória quase cheia não perde mais a marcação:** cinco lugares ainda desistiam de salvar quando a cópia de segurança não cabia. Agora salvam do mesmo jeito que os apps salvam desde a v2.20.
2. **Onde muda:** marcar tarefa pela home, marcar compra no widget, o "✅ Feito" da notificação, a viagem que vem do carro e o Drive pelo hub do Racing.
3. **Primeiros testes do Toba:** uma pasta de testes confere memória cheia e banco ilegível antes de cada patch. Não entra no app.

**Dados:** Nenhuma mudança no banco.

**Como testar:** marque uma tarefa e uma compra pela home e confira na Rotina e na Lista de compras.

**Commit sugerido:** `v2.78 - Gravacao protegida nos cinco lugares que gravam fora do app dono + primeiros testes`

---

## v2.79 — Marcar tarefa e compra com uma regra só

**Arquivos novos/alterados:** `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-task-sheet.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/compras.js`, `assets/portal.js`, `assets/portal-widgets.js`, `testes/marcar.test.js` (NOVO), `docs/routine.md`, `docs/kitchen.md`, `CLAUDE.md`.

1. **Marcar tarefa:** a Rotina, a Agenda, a home e a notificação agora usam a mesma regra. Antes eram três cópias.
2. **Marcar compra:** a Lista de compras e o widget da home também.
3. **Na tela não muda nada:** é faxina por dentro, pra um conserto valer em todo lugar.

**Dados:** Nenhuma mudança no banco.

**Como testar:** marque e desmarque uma tarefa pela home e pela Rotina, e um item pelo widget e pela Lista de compras.

**Commit sugerido:** `v2.79 - Marcar tarefa e compra com uma regra so`

---

## v2.80 — Recordes contam a noite inteira

**Arquivos novos/alterados:** `TobaHealth/js/relogio-recordes.js`, `testes/sono-recorde.test.js` (NOVO).

1. **Sequência na meta de sono:** quem acorda no meio da noite e volta a dormir não perde mais a sequência. O Hall dos Recordes contava só o pedaço maior do sono, e agora conta a noite inteira, igual ao resto do Raio-X.
2. **O número pode mudar:** a sequência recorde é recalculada com as noites que já estão guardadas.

**Dados:** Nenhuma mudança no banco. Troféus e Toba RPG seguem como estavam.

**Como testar:** Raio-X › Recordes › confira "seguidos na meta de sono".

**Commit sugerido:** `v2.80 - Recordes: sequencia de sono conta a noite inteira`

---

## v2.81 — Radar do celular olha a pista

**Arquivos novos/alterados:** `TobaRacing/TobaDrive/js/drive-radar.js`, `TobaRacing/TobaDrive/js/drive-route.js`, `testes/radar-via.test.js` (NOVO).

1. **Fora de SP, menos radar que não é teu:** o Toba Drive do celular não avisa mais radar que está desenhado na ponte, na rua que cruza ou na pista de mão única contrária.
2. **Na dúvida, avisa:** se o mapa não souber em que rua o radar está, ou se a consulta demorar, o radar continua na lista.
3. **Dentro de SP não muda nada:** ali a lista é a do Pardal, que já vem com o sentido. Tuas marcações 📸 e 🚫 também seguem iguais.
4. **Android Auto:** fica como estava.

**Dados:** Nenhuma mudança no banco. Só o cache de radares deste aparelho guarda também a rua de cada radar.

**Como testar:** Toba Drive no celular, numa rota fora de SP que passe por viaduto ou pista dupla. Os radares da tua pista têm que aparecer; os da ponte ou da outra pista, não.

**Commit sugerido:** `v2.81 - Radar do celular olha a pista (ponte e contramao fora)`

---

## v2.82 — Toba Launcher: a tela inicial que te ajuda a largar o celular (APK 4.3)

**Arquivos novos/alterados:** `TobaAndroid/app/auto/br/com/toba/app/` (`HomeActivity`, `HomeScene`, `LauncherApp`, `LauncherLogic`, `LauncherStore`, NOVOS; `TobaBridge`, `Alarms`, `AlarmReceiver`, `PurchaseListener`, `ScreenReader`), `AndroidManifest.xml`, `app/build.gradle`, `TobaRoutine/TobaRoutine-Launcher.html` (NOVO), `TobaRoutine/js/launcher.js` (NOVO), `TobaRoutine/css/launcher.css` (NOVO), `TobaRoutine/TobaRoutine-Index.html`, `assets/launcher-feed.js` (NOVO), `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet-core.js`, `TobaDiet/js/diet.js`, `testes/launcher.test.js` (NOVO), `index.html` e as páginas da Dieta, Rotina, Garden e Boss do Sono (uma linha), `sw.js`, `assets/toba-common.js`, `docs/`, `CLAUDE.md`.

1. **Tela inicial do Toba:** relógio grande, floresta que muda de luz com a hora, até 5 apps favoritos e as letras na lateral pra achar o resto.
2. **Cartão da vez:** mostra a refeição ou a tarefa da hora. Um toque marca, e dá 5 segundos pra desfazer.
3. **Rodapé:** tarefas de hoje, plantas com sede e o Boss da Dieta.
4. **Modo noite:** 30 minutos antes de deitar a tela apaga as cores, os apps que sugam vão dormir e entra o Boss do Sono, com o botão "Larguei o celular".
5. **Freio:** app que suga faz contagem antes de abrir e conta quanto já foi hoje. "Deixa quieto" soma ponto; "Só 10 minutinhos" abre e avisa no fim.
6. **Sem susto:** instalar o APK não troca nada. Quem liga é tu, em Toba Routine › Toba Launcher, e pra voltar é só segurar o fundo da tela.

**Dados:** Nenhum campo novo no banco. Refeição marcada na tela inicial entra no Ozemtoba na próxima vez que o Toba abrir. Os ajustes do launcher ficam só no celular.

**Como testar:** precisa do APK 4.3. Toba Routine › Toba Launcher › Ligar › escolher Toba. Marcar uma refeição, abrir o Ozemtoba e ver ela lá. Abrir o YouTube e ver o freio. Segurar o fundo e voltar pro launcher antigo.

**Commit sugerido:** `v2.82 - Toba Launcher: tela inicial nativa com cartao da vez, modo noite e freio (APK 4.3)`

---

## v2.83 — Safety Patch do Cloba

**Arquivos novos/alterados:** `assets/amigos.js`, `assets/toba-common.js`, `firebase/firestore.rules`, `firebase/README.md`, `docs/cloud.md`, `testes/amigos-seguro.test.js` (NOVO).

1. **Toba dos amigos mais protegido:** o Toba confere melhor o que chega da vitrine dos amigos antes de mostrar na tela.
2. **Pedido de amizade no tamanho certo:** a nuvem passa a recusar pedido fora do formato. Essa parte vale depois de publicar as regras no Firebase.

**Dados:** Nenhuma mudança no banco. Amizades, troféus e pedidos seguem iguais.

**Como testar:** Toba dos amigos › abre um amigo › 🏆 Troféus › toca num troféu que ele tem. A data tem que aparecer normal.

**Commit sugerido:** `v2.83 - Safety Patch do Cloba: Toba dos amigos mais protegido`

---

## v2.84 — Toba lisão: abre na hora

**Arquivos novos/alterados:** `sw.js`, `assets/toba-common.js`, `assets/toba-player.js`, `assets/portal.js`, `assets/portal.css`, `assets/portal-views.js`, `assets/portal-widgets.js`, `assets/portal-sync.js`, `TobaRoutine/js/routine-metrics.js`, `testes/liso.test.js` (NOVO), `CLAUDE.md`, `docs/player.md`.

1. **Tela abre na hora:** o Toba não espera mais a internet pra abrir. Com sinal ruim ou sem sinal, abre igual.
2. **Travadinha do Perfil sumiu:** a conta de XP e conquistas segurava a home, o Perfil, os Treinos e a Rotina logo depois de abrir. Ficou bem mais leve, com o mesmo XP e as mesmas conquistas.
3. **Nada pula na home:** o card do jogador já nasce com o lugar guardado.
4. **Home mais leve:** era desenhada duas vezes ao abrir e refazia as mesmas contas.
5. **Patch novo muda um pouquinho:** ele baixa calado e aparece na próxima tela que tu abrir, em vez de na mesma hora.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir o Toba duas vezes (a primeira ainda pega o jeito antigo). Depois, modo avião e passear pelos apps. Conferir se XP, nível e conquistas seguem iguais, e se puxar a home pra baixo ainda sincroniza.

**Commit sugerido:** `v2.84 - Toba lisao: telas abrem na hora e conta do perfil mais leve`

---

## v2.85 — A rega virou tarefa

**Arquivos novos/alterados:** `TobaRoutine/js/garden-metrics.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/agenda.js`, `TobaRoutine/TobaRoutine-Garden.html`, `assets/portal.js`, `assets/toba-common.js`, `TobaBank/TobaBank-Index.html`, `testes/garden-tarefa.test.js` (NOVO), `docs/routine.md`.

1. **💧 Regar aparece nas tarefas:** no dia em que tem planta com sede, a Rotina, a Agenda, a home e o Toba Launcher ganham a tarefa "Regar", com o nome das plantas.
2. **Marcou num lugar, valeu nos dois:** riscar a tarefa rega as plantas no Garden. Regar no Garden risca a tarefa.
3. **"✅ Feito" na notificação de rega agora rega:** antes só calava o aviso.
4. **Chuva conta:** a home e a Rotina também olham a previsão. Se a chuva vai regar, a tarefa nem aparece.
5. **Não quer?** Garden › ⚙️ › Rega nas tarefas do dia.
6. **Toba Bank no vermelho fica vermelho:** o "livre hoje" negativo aparecia em verde na entrada do Bank.

**Dados:** campo novo `garden.task` (só existe se tu mexer no botão; sem ele fica ligado) e a marquinha `via` na rega feita pela tarefa. Banco e backup antigos seguem funcionando. A rega não dá XP, como sempre foi no Garden.

**Como testar:** com planta com sede, abrir a Rotina, marcar "Regar" e conferir o Garden. Desmarcar e ver a sede voltar. Regar pelo Garden e ver a tarefa riscada.

**Commit sugerido:** `v2.85 - Rega do Garden vira tarefa do dia e Bank negativo em vermelho`

---

## v2.86 — Launcher NiagaraCloba (APK 4.4)

**Arquivos novos/alterados:** `TobaRoutine/TobaRoutine-Launcher.html`, `TobaRoutine/js/launcher.js`, `TobaRoutine/css/launcher.css`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaRoutine/TobaRoutine-Calendar.html`, `assets/launcher-feed.js`, `assets/toba-common.js`, `sw.js`, `testes/launcher.test.js`, `docs/android.md`, `docs/routine.md`, `CLAUDE.md` e no `TobaAndroid/`: `LauncherLock.java` (NOVO), `LauncherMedia.java` (NOVO), `HomeActivity`, `HomeScene`, `Launcher*`, `TobaBridge`, `Alarms`, `AlarmReceiver`, `ScreenReader`, manifest, `styles.xml`, `build.gradle` (4.4 / 35).

1. **👿 Sincronizar com o Boss do Sono:** um botão nos ajustes e o modo noite usa as horas da luta. Mudou lá, muda aqui. Sem luta, ele te leva pra começar uma.
2. **✋ Freio obedece:** escolheu 5 segundos, são 5 segundos. De dia e de noite.
3. **⏰ Alarme pequeno:** virou uma linha embaixo da data, e abre o Tobarme.
4. **🏰 Botão do Toba:** atalhos pra lançar gasto, anotar comida, treinar, abrir o Drive e a lista de compras. Segurando, abre o Toba.
5. **🤖 Botão do Cloba:** abre o app do Claude.
6. **🎛️ Ajustes dentro do Toba:** liga e desliga cada coisa da tela, escolhe e ordena os favoritos, esconde app e escolhe quem tem freio.
7. **🎨 Quatro cores:** Floresta, Aurora, Oceano e Brasa. Ou o teu papel de parede.
8. **🔒 Tela de bloqueio junto:** a mesma cena, mudando com a hora. Começa desligado.
9. **📅 Próximo evento e 🎵 música tocando** na tela inicial.
10. **🌊 Letras em onda:** passa o dedo e elas acompanham, igual no Niagara.

**Dados:** nenhuma mudança no banco. Os ajustes moram no APK deste celular.

**Como testar:** precisa do APK 4.4, instalado por cima do antigo. Depois: Routine › Toba Launcher. Trocar a cor, ligar a tela de bloqueio, escolher 5 s e abrir um app com freio. Com o APK 4.3 a página segue funcionando com os ajustes de antes.

**Commit sugerido:** `v2.86 - Launcher estilo Niagara com Boss do Sono, tela de bloqueio e botoes do Toba e do Cloba (APK 4.4)`

---

## v2.87 — A cara do Toba: Routine

**Arquivos novos/alterados:** `CLAUDE.md`, `TobaRoutine/TobaRoutine-Calendar.html`, `TobaRoutine/TobaRoutine-Garden.html`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/css/calendar.css`, `TobaRoutine/css/garden.css`, `TobaRoutine/css/routine-base.css`, `TobaRoutine/js/agenda.js`, `TobaRoutine/js/calendar.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/routine-plan.js`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/task.js`, `assets/toba-common.css`, `assets/toba-common.js`.

1. **Mesma cara do Ozemtoba:** Rotina, Task, Calendar e Garden ganharam o anel grosso no topo com o número grande do lado.
2. **Anel que conta o dia:** na Rotina é uma fatia por tarefa, na cor da hora dela. Fez, a fatia acende.
3. **Tarefa em linha:** ícone colorido, hora colorida, XP na direita e o botão redondo de marcar. Feita acende o cartão.
4. **Próxima da fila:** a tarefa da vez fica com contorno e o selo "próxima".
5. **Garden:** uma fatia por planta. Azul é sede, verde é tranquila.
6. **Calendar:** o anel são os próximos 30 dias, com os teus eventos marcados.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir a Rotina, marcar e desmarcar uma tarefa e ver o anel mudar. Passar por Task, Calendar e Garden. Ozemtoba e Raio-X têm que estar iguais.

**Commit sugerido:** `v2.87 - A cara do Toba: Rotina, Task, Calendar e Garden no estilo do Ozemtoba`

---

## v2.88 — A dieta faz a lista de compras

**Arquivos novos/alterados:** `TobaDiet/js/diet-shopping.js` (NOVO), `TobaDiet/js/diet.js`, `TobaKitchen/TobaKitchen-Compras.html`, `TobaKitchen/js/compras.js`, `TobaKitchen/css/kitchen-base.css`, `assets/toba-common.js`, `sw.js`, `testes/dieta-compras.test.js` (NOVO), `docs/kitchen.md`, `docs/diet.md`, `CLAUDE.md`.

1. **🍽️ Puxar da dieta:** a Lista de compras soma tudo que o plano do Ozemtoba pede nos próximos 7 dias e põe na lista, por seção do mercado.
2. **Já em jeito de mercado:** arroz e carne viram o peso cru, ovo e fruta viram unidade, a salada vira os ingredientes dela.
3. **Tu confere antes:** o que já tá na lista, o que tem em casa e o azeite de sempre vêm desmarcados.
4. **Atalho no Ozemtoba:** Plano › 🛒 Pôr a semana na lista de compras.

**Dados:** Nenhuma mudança no banco. Os itens entram como os que tu escolhe na mão.

**Como testar:** Ozemtoba › Plano › 🛒 Pôr a semana na lista de compras. Conferir as quantidades, desmarcar um item e salvar. Puxar de novo: nada duplica.

**Commit sugerido:** `v2.88 - Plano da dieta vira lista de compras`

---

## v2.89 — Ajustes do Launcher com a cara do Toba

**Arquivos novos/alterados:** `TobaRoutine/js/launcher.js`, `TobaRoutine/css/launcher.css`, `assets/toba-common.js`.

1. **🌙 Anel das 24 horas:** o topo mostra o teu dia inteiro. Roxo é hora de dormir, amarelo é hora de viver. No meio, a hora de deitar.
2. **🎨 Linhas coloridas:** cada ajuste ganhou a cor dele, e o que tá ligado acende. Mesma cara do Ozemtoba.
3. **↩️ Voltar pro launcher antigo** foi pro fim da página, longe do dedo.

**Dados:** nenhuma mudança no banco.

**Como testar:** Routine › Toba Launcher, no celular.

**Commit sugerido:** `v2.89 - Ajustes do Launcher com a cara do Toba`

---

## v2.90 — Despertador de gente grande (APK 4.4)

**Arquivos novos/alterados:** `TobaHealth/TobaHealth-Despertador.html`, `TobaHealth/js/despertador.js`, `TobaHealth/css/despertador.css`, `assets/toba-common.js`, `docs/android.md`, `docs/health.md`, `CLAUDE.md` e no `TobaAndroid/`: `WakeScanner.java` (NOVO), `WakeCodeActivity.java` (NOVO), `Wake`, `WakeLogic`, `WakeService`, `WakeActivity`, `WakeGame`, `MainActivity`, `TobaBridge`, manifest, `build.gradle` (leitor de código).

1. **🔉 Som baixa no desafio:** abriu a conta, o som cai na hora e a vibração para. Parou de mexer por 30 segundos, ele volta com tudo. Dá pra escolher mudo, baixinho ou médio.
2. **📷 Código longe da cama:** escolhe um código de barras de outro cômodo, tipo a pasta de dente. De manhã, o alarme só cala lendo ele. Perdeu o código? Tem uma saída, e ela dói.
3. **🧩 Vários desafios seguidos:** 1, 2 ou 3 por manhã, e tu escolhe quais entram no sorteio.
4. **🃏 Jogo da memória:** desafio novo.
5. **🆘 Reforço:** 3 minutos sem reagir e vira sirene no volume máximo.
6. **🔦 Lanterna piscando** junto com o som, se tu ligar. E a tela acende no brilho máximo.
7. **😴 Cochilo:** 20 min, 30 min ou 1 h 30 num toque. Toca uma vez e some.
8. **📈 Subida do volume:** na hora, 30 s, 1 min ou 2 min.
9. **📊 Manhãs:** quanto tu demora pra levantar, sonecas e quantas seguidas sem falhar.
10. **🎨 Cara nova:** roda até a hora de tocar, uma linha colorida por alarme e tudo separado em abas, no estilo do Ozemtoba.

**Dados:** Nenhuma mudança no banco. Os ajustes moram no APK, e os alarmes que tu já tem continuam valendo.

**Como testar:** a cara nova e o cochilo já funcionam no APK de hoje. O resto precisa do 4.4: Despertador › Desafio › escolher o código, ligar 2 desafios, e depois Testar › Daqui 20 s com o celular bloqueado. No meio da conta, larga o celular por 30 segundos e vê o som voltar. Tirar uma foto de planta no Garden: agora ele pede a câmera uma vez.

**Commit sugerido:** `v2.90 - Despertador: som baixo no desafio, codigo longe da cama, fila de desafios e cara nova (APK 4.4)`

---

## v2.91 — A cara do Toba: Bank

**Arquivos novos/alterados:** `TobaBank/TobaBank-Gastos.html`, `TobaBank/TobaBank-Investimento.html`, `TobaBank/css/bank-base.css`, `TobaBank/css/gastos.css`, `TobaBank/css/investimento.css`, `TobaBank/js/gastos.js`, `TobaBank/js/investimento.js`, `TobaBank/js/raxador.js`, `assets/toba-common.js`.

1. **Gastos com o anel do mês:** cada fatia é uma categoria na cor dela, os fixos entram juntos e o vazio é o que ainda sobra do orçamento. A barra com o risquinho do ritmo continua embaixo.
2. **Sobra em destaque:** do lado do anel, verde ou vermelha. Se for pro vermelho, o card inteiro acompanha.
3. **Categorias em linha:** ícone na cor, porcentagem colorida e o valor na direita.
4. **Lançamentos, parcelas e fixos:** mesma linha da dieta, com o valor em branco pra ler melhor.
5. **Investimentos:** anel com um pedaço por investimento e quanto a carteira rendeu no meio. Cada cartão usa a cor da fatia dele e ficou mais curto.
6. **Raxador:** rolê com ícone colorido e a inicial de quem pagou em cada gasto.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir Gastos e passar pelas 4 abas, tocar numa categoria pra filtrar. Abrir Investimentos e Raxador. Os valores têm que ser os mesmos de antes.

**Commit sugerido:** `v2.91 - A cara do Toba no Bank: anel do mes, da carteira e linhas novas`

---

## v2.92 — A tarefa que se marca sozinha

**Arquivos novos/alterados:** `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine-task-sheet.js`, `TobaRoutine/js/routine.js`, `TobaRoutine/js/agenda.js`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `assets/portal.js`, `assets/toba-cloud.js`, `assets/toba-common.js`, `testes/tarefa-sozinha.test.js` (NOVO), `docs/routine.md`, `CLAUDE.md`.

1. **🤖 Marcar sozinha:** na edição da tarefa da Rotina tem uma escolha nova. Tu faz a coisa no outro app e ela aparece feita, com o XP.
2. **🏋️ Treinar:** treino no Toba Fit.
3. **🚶 Caminhar ou pedalar:** do relógio ou anotado.
4. **⚖️ Me pesar:** pesagem no Toba Health.
5. **🍽️ Anotar as refeições:** todas do dia, no Ozemtoba.
6. **🌙 Deitar na hora:** o relógio confere de manhã, pela hora do Boss do Sono.
7. **Tu manda:** vem desligado em toda tarefa. Desmarcou na mão, ela não teima.

**Dados:** campo novo `auto` na tarefa (só existe se tu ligar) e a marquinha `via` no feito. Banco e backup antigos seguem funcionando. Com conta na nuvem, ela espera a nuvem conferir antes de marcar.

**Como testar:** Rotina › toca numa tarefa de treino › 🤖 Marcar sozinha › Quando eu treinar › Salvar. Registra um treino e volta na Rotina ou na home.

**Commit sugerido:** `v2.92 - Tarefa da rotina que se marca sozinha`

---

## v2.93 — A cara do Toba: Kitchen

**Arquivos novos/alterados:** `TobaKitchen/TobaKitchen-Compras.html`, `TobaKitchen/TobaKitchen-Semana.html`, `TobaKitchen/css/kitchen-base.css`, `TobaKitchen/js/chas.js`, `TobaKitchen/js/compras.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/semana.js`, `TobaKitchen/js/sorvetes.js`, `assets/toba-common.css`, `assets/toba-common.js`.

1. **Semana com anel:** uma fatia por receita, na cor da refeição. Fez, ela acende. Do lado, as kcal por dia.
2. **Lista de compras com anel:** cada seção do mercado tem a sua cor, o anel vai acendendo e do lado aparece quanto falta pegar.
3. **Marcar com o dedão:** a caixinha virou o botão redondo no fim da linha, igual ao da dieta. Vale na lista e no Puxar da dieta.
4. **Receitas, chás e sorvetes em linha:** ícone na cor, kcal grande na direita e quantas vezes tu já fez.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir a Semana, marcar uma receita como feita e ver o anel. Na Lista de compras, marcar e desmarcar um item e tirar outro no ✕. Passar pelos chips de Chás e Sorvetes.

**Commit sugerido:** `v2.93 - A cara do Toba no Kitchen: aneis da semana e das compras, linhas novas`

---

## v2.94 — Um app puxa o outro

**Arquivos novos/alterados:** `TobaRacing/js/racing-metrics.js`, `TobaRacing/js/combustivel.js`, `TobaBank/js/gastos.js`, `TobaTurism/TobaTurism-Places.html`, `TobaTurism/css/turism-base.css`, `TobaTurism/js/places.js`, `TobaRoutine/js/calendar.js`, `assets/toba-common.js`, `testes/puxa-o-outro.test.js` (NOVO), `docs/racing.md`, `docs/turism.md`, `docs/routine.md`.

1. **⛽ Abasteceu, lança no Bank:** depois de salvar um tanque novo, o Toba oferece pôr o gasto no Toba Bank, já preenchido.
2. **Sem repetir:** se o cartão já avisou ou o gasto já tá lá, ele fica quieto.
3. **📅 Lugar com dia marcado:** no Toba Places, abre o lugar e toca em Marcar o dia no Calendar. O evento já vem com nome, endereço e anotação.

**Dados:** Nenhuma mudança no banco. Os dois só abrem o formulário pronto; nada entra sem tu tocar em Salvar.

**Como testar:** Racing › Combustível › tanque novo com valor › Salvar › Lançar. E no Places: toca num lugar › 📅 Marcar o dia no Calendar.

**Commit sugerido:** `v2.94 - Combustivel oferece o Bank e lugar vira evento no Calendar`

---

## v2.95 — A cara do Toba: Racing e Tourism

**Arquivos novos/alterados:** `TobaRacing/css/racing-base.css`, `TobaRacing/js/combustivel.js`, `TobaRacing/js/racing-drive.js`, `TobaRacing/js/racing-hub.js`, `TobaTurism/TobaTurism-Places.html`, `TobaTurism/css/turism-base.css`, `TobaTurism/js/places.js`, `assets/toba-common.css`, `assets/toba-common.js`.

1. **Combustível com conta-giros:** o anel mostra o km/l do último tanque contra o teu recorde. Do lado, quanto rodou e com quantos litros. A bandeira quadriculada continua lá.
2. **Cada número na sua cor:** média, custo, gasto, ritmo, autonomia e recorde.
3. **Raio-X do combustível e do mês:** ícone colorido por assunto.
4. **Abastecimentos com a data grande:** dia e mês no lugar do ícone, na cor do combustível.
5. **Toba Places:** cada lista tem a sua cor e um anel de quantos lugares já foram.
6. **Lugar em linha:** ícone do tipo, bairro colorido e os botões redondos de mapa e de "Fui!".

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir Combustível e Telemetria e conferir os números. No Places, abrir uma lista, tocar no mapa e no ✓ de um lugar.

**Commit sugerido:** `v2.95 - A cara do Toba no Racing e no Tourism: conta-giros, datas grandes e listas coloridas`

---

## v2.96 — A cara do Toba: Health e Screen

**Arquivos novos/alterados:** `CLAUDE.md`, `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/css/boss-sono.css`, `TobaHealth/css/pesagem.css`, `TobaHealth/css/screen.css`, `TobaHealth/js/boss-sono.js`, `TobaHealth/js/pesagem.js`, `TobaHealth/js/screen.js`, `assets/toba-common.css`, `assets/toba-common.js`.

1. **Pesagem com anel:** mostra do que o peso é feito (gordura, músculo, ossos e o resto), com a gordura no meio e o peso grande do lado. Sem gordura medida, fica só o peso.
2. **Cada número com a sua cor:** nenhum quadradinho da balança é mais cinza.
3. **Histórico com a data grande:** dia da semana, hora, gordura, peso e quanto mudou.
4. **Boss do Sono:** o plano de hoje virou linha, na cor da hora, com a próxima parte em destaque.
5. **Toba Screen:** o anel é a tua meta do dia, fatiada por tipo de app.
6. **Ozemtoba e Raio-X:** iguaizinhos, não mudou nada neles.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir Pesagem e tocar no peso, num quadradinho e numa pesagem do histórico. Abrir Boss do Sono e Toba Screen.

**Commit sugerido:** `v2.96 - A cara do Toba no Health e no Screen: anel do peso, da meta de tela e plano do sono`

---

## v2.97 — Ficha do Toba pro Impeccable

**Arquivos novos/alterados:** `PRODUCT.md` (NOVO), `CLAUDE.md`, `assets/toba-common.js`.

1. **Ficha do Toba:** um arquivo que conta pra quem é o Toba, o que ele faz de diferente, a voz do Cloba e o que nunca pode quebrar. O Impeccable lê isso antes de mexer em qualquer tela.
2. **Na dúvida, manda o uso diário do Rafa:** a tropa usa junto, sem mudar a prioridade das telas.
3. **Nas telas:** não mudou nada.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir a ⚙️ e conferir o Patch v2.97.

**Commit sugerido:** `v2.97 - Ficha do Toba (PRODUCT.md) pro Impeccable`

---

## v2.98 — Cada Toba com a sua cara

**Arquivos novos/alterados:** `PRODUCT.md`, `CLAUDE.md`, `assets/toba-common.css`, `assets/toba-common.js`.

1. **Regra corrigida:** o Hoje do Ozemtoba e o Raio-X são exemplo de capricho, não molde. Cada app fica lindo do jeito que faz sentido pro uso dele, sem anel em tudo só pra combinar.
2. **Nas telas:** não mudou nada ainda.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir a ⚙️ e conferir o Patch v2.98.

**Commit sugerido:** `v2.98 - Cada Toba com a sua cara: Ozemtoba e Raio-X viram regua de capricho, nao molde`

---

## v2.99 — Pesagem por texto

**Arquivos novos/alterados:** `TobaHealth/js/pesagem-colar.js` (NOVO), `testes/pesagem-colar.test.js` (NOVO), `TobaHealth/TobaHealth-Pesagem.html`, `TobaHealth/css/pesagem.css`, `TobaHealth/js/pesagem.js`, `TobaHealth/js/health-core.js`, `assets/toba-common.js`, `docs/health.md`, `CLAUDE.md`, `sw.js`.

1. **📥 Colar do Cloba:** manda o print da balança no chat, copia o texto que voltar e cola na Pesagem. Acabou digitar número por número.
2. **Entra sozinho:** se o texto já estiver copiado, ele aparece colado quando a folha abre (se o celular deixar).
3. **Confere antes de gravar:** a prévia mostra cada número e quanto mudou da pesagem anterior.
4. **Sem pesagem repetida:** se aquela já existe, ele completa em vez de criar outra. Dá pra escolher.
5. **Número estranho não entra:** um peso ou uma gordura impossível vira aviso.

**Dados:** Nenhuma mudança no formato do banco. As pesagens coladas são iguais às digitadas.

**Como testar:** Pesagem › 📥 Colar do Cloba, colar o texto, conferir e tocar em ✓ Anotar. Colar o mesmo texto de novo: não pode duplicar.

**Commit sugerido:** `v2.99 - Pesagem por texto: cola o que o Cloba leu do print da balanca, com previa e sem repetir`

---

## v3.00 — Gastos: carteira de hoje

**Arquivos novos/alterados:** `TobaBank/TobaBank-Gastos.html`, `TobaBank/css/gastos.css`, `TobaBank/js/gastos.js`, `TobaBank/js/bank-metrics.js`, `assets/toba-common.css`, `assets/toba-common.js`, `testes/gastos-orcamento.test.js` (NOVO), `CLAUDE.md`.

1. **Carteira de hoje:** a rodela saiu. No lugar, quanto dá pra gastar hoje, bem grande, e uma coluna por dia do mês. Passou da linha tracejada, estourou. Toque num dia pra ver quanto foi.
2. **Virou o mês, o orçamento continua:** antes o mês novo abria com orçamento zero. Agora vale o do mês passado, com aviso e botão pra trocar.
3. **Lançar gasto ficou rápido:** começa pelo valor e a descrição é opcional. A categoria segue como sempre: tocou, abre a tela com os quadradinhos. Ao salvar, o Toba diz quanto ainda dá pra hoje.
4. **Nada se perde:** se não salvar, a folha fica aberta com o que você digitou. Fechou sem querer? O rascunho volta. Apagou? Tem Desfazer.
5. **Animações:** o mês cresce na tela, o valor rola quando muda e a carteira leva um pisão quando você pisa na jaca. Quem pediu menos animação no celular não vê.
6. **Primeiro uso sem bronca:** sem orçamento, o Toba pergunta quanto dá pra gastar por dia.
7. **Lançamentos por dia:** com o total de cada dia e o mais novo em cima. O botão + Gasto acompanha a rolagem.
8. **Cofre e previsão se explicam:** o Cofre é o que já sobrou (ou passou) até hoje; a previsão é o que sobra (ou falta) no fim do mês se seguir nesse ritmo.
9. **Consertos:** "Último dia do mês" aparece no dia certo, parcela não aceita mais valor zero, editar um gasto antigo não fecha o mês aberto e o Cofre do mês do 1º uso conta só os dias usados.
10. **Em todos os apps:** o verde dos botões ficou um pouco mais escuro pra dar leitura, e as folhas funcionam melhor com teclado e leitor de tela.

**Dados:** campo novo e opcional `budgetFrom` no mês do Toba Bank (de qual mês veio o orçamento). Bancos e backups antigos continuam funcionando.

**Como testar:** abrir Gastos, tocar nos dias, lançar um gasto só com valor e categoria, apagar e desfazer. Conferir se o card do Bank na home bate com o Livre hoje.

**Commit sugerido:** `v3.00 - Gastos: carteira de hoje, orcamento continua no mes novo e lancamento rapido`

---

## v3.01 — Patch novo não chega mais pela metade

**Arquivos novos/alterados:** `sw.js`, `assets/toba-common.js`, `CLAUDE.md`.

1. **Conserto:** quem abria o Toba logo depois de um patch podia pegar uns arquivos novos e outros velhos, e a tela abria zerada ("Carregando..."). Agora o Toba baixa tudo direto da versão publicada e só troca quando está completo.

**Dados:** nenhuma mudança no banco. A tela zerada era só visual, nada foi apagado.

**Como testar:** fechar e abrir o Toba duas vezes e entrar no Gastos.

**Commit sugerido:** `v3.01 - Patch novo nao chega mais pela metade no celular`

---

## v3.02 — Reforço na chegada do patch

**Arquivos novos/alterados:** `sw.js`, `assets/toba-common.js`.

1. **Conserto:** quando o patch também troca o ajudante que guarda o Toba no celular, o velho e o novo trabalham juntos por uns segundos. Agora um não apaga mais o que o outro acabou de baixar.

**Dados:** nenhuma mudança no banco.

**Como testar:** abrir o Toba duas vezes e conferir "Patch v3.02" na ⚙️.

**Commit sugerido:** `v3.02 - Reforco na chegada do patch no celular`

---

## v3.03 — Investimentos: curva do patrimônio e saldos de uma vez

**Arquivos novos/alterados:** `TobaBank/TobaBank-Investimento.html`, `TobaBank/css/investimento.css`, `TobaBank/js/investimento.js`, `TobaBank/js/investimento-carteira.js` (NOVO), `TobaBank/js/bank-core.js`, `TobaBank/js/gastos.js`, `testes/investimentos.test.js` (NOVO), `sw.js`, `assets/toba-common.js`, `CLAUDE.md`.

1. **Curva do patrimônio:** no lugar da rodela, uma linha mostra quanto a carteira vale e uma tracejada mostra o que saiu do bolso. O espaço colorido entre as duas é o rendimento. Passe o dedo pra ver qualquer dia.
2. **🔄 Atualizar saldos:** todos os investimentos numa folha só, já dizendo quanto cada um rendeu desde a última vez. O que ficar em branco continua como estava.
3. **Lista mais limpa:** cada investimento mostra saldo, rendimento e de quando é o saldo. A cor é a mesma na lista e nos gráficos. Os cofrinhos ficam sempre à mostra.
4. **Prévia antes de salvar:** aporte, retirada e saldo mostram como vai ficar. Retirada maior que o saldo pede confirmação.
5. **Encerrar sem susto:** campo vazio não encerra mais com valor zero, e quebrar um cofrinho não apaga mais o lucro que ele já deu.
6. **Conserto, aporte no mesmo dia do saldo:** antes ele sumia da conta e parecia prejuízo. Agora soma por cima.
7. **Conserto, porcentagem do mês:** com mais de um investimento ela aparecia maior do que era.
8. **Conserto, Futuro:** o dinheiro que você já sacou dos cofrinhos não entra mais como se ainda estivesse lá, e o imposto estimado cobre todo o lucro.
9. **Sem projeção maluca:** investimento com menos de 15 dias espera um pouco antes de prever 12 meses.
10. **Memória cheia:** se não deu pra salvar, a folha fica aberta com o que você digitou.
11. **Animações:** a curva se desenha, o valor rola, a linha que mudou acende e o ranking cresce. Quem pediu menos animação no celular não vê.

**Dados:** campo novo e opcional `afterLog` em aportes e retiradas (lançado depois do saldo do mesmo dia). Bancos e backups antigos continuam funcionando. Alguns números podem mudar por causa dos consertos 7 e 8; os lançamentos são os mesmos.

**Como testar:** abrir Investimentos, passar o dedo na curva, tocar em 🔄 Atualizar saldos, preencher só um e salvar. Abrir um investimento, lançar um aporte e conferir o saldo.

**Commit sugerido:** `v3.03 - Investimentos: curva do patrimonio, atualizar saldos de uma vez e contas consertadas`

---

## v3.04 — Raxador: marca quem já fez o Pix

**Arquivos novos/alterados:** `TobaBank/TobaBank-Raxador.html`, `TobaBank/css/raxador.css`, `TobaBank/js/raxador.js`, `TobaBank/js/raxador-contas.js` (NOVO), `testes/raxador.test.js` (NOVO), `sw.js`, `assets/toba-common.js`, `CLAUDE.md`.

1. **✓ Pix pago:** cada Pix tem um botão pra marcar que já caiu. Marcou errado? Toca de novo que volta.
2. **🍕 A pizza do rolê:** cada fatia é um Pix que falta. Pagou, a fatia some. Acabou a pizza, tá tudo quitado.
3. **Tu na conta:** o Toba sabe quem é você no rolê e mostra direto quanto você recebe ou deve, na lista e no rolê.
4. **📤 Mandar no grupo:** o resumo sai pronto pra colar no WhatsApp, com os Pix, os gastos e a parte de cada um.
5. **👛 Pôr no Gastos:** a sua parte vira um gasto no Gastos com um toque. Se a conta mudar depois, dá pra atualizar.
6. **Dividir do seu jeito:** igual, em R$ ou em %. Quem ficar em branco divide o que sobrar, e tocar num nome tira a pessoa da conta.
7. **Montar a tropa mais rápido:** um campo por pessoa, e quem já rachou com você aparece pra tocar.
8. **Trocar o nome de alguém** agora leva os gastos junto. Antes a pessoa sumia da divisão.
9. **Conserto, centavos:** R$ 100 por 3 fecha certinho, sem centavo perdido.
10. **Conserto, editar gasto antigo:** se alguém tinha saído da lista, a parte dela sumia. Agora continua na conta.
11. **Conserto, rolê encerrado:** os gastos não mudam mais sem reabrir, e encerrar com gente devendo pede confirmação.
12. **Memória cheia:** se não deu pra salvar, a folha fica aberta com o que você digitou.

**Dados:** campos novos e opcionais no rolê: `payments` (Pix feitos), `me` (quem é você) e `txId` (o gasto criado no Gastos). Bancos e backups antigos continuam funcionando. Em rolê antigo com alguém fora da lista, a divisão pode mudar por causa do conserto 10.

**Como testar:** abrir um rolê, dizer quem é você, marcar um Pix e desmarcar. Lançar um gasto em R$ deixando alguém em branco. Tocar em 📤 Mandar no grupo.

**Commit sugerido:** `v3.04 - Raxador: Pix pago, pizza do role, mandar no grupo e centavos certos`

---

## v3.05 — Launcher: os três quadrados são teus e o Cloba cresceu

**Arquivos novos/alterados:** `TobaAndroid/app/auto/br/com/toba/app/HomeActivity.java`, `LauncherLogic.java`, `LauncherStore.java`, `TobaAndroid/app/build.gradle` (APK 4.5), `TobaRoutine/js/launcher.js`, `TobaRoutine/css/launcher.css`, `TobaRoutine/TobaRoutine-Launcher.html`, `TobaRoutine/TobaRoutine-Task.html`, `assets/launcher-feed.js`, `assets/toba-common.js`, `testes/launcher.test.js`, `docs/android.md`

1. **Quadrados de baixo:** agora tu escolhe os três. Segura um deles na tela inicial, ou vai em Routine › Toba Launcher. Tem Rotina, Task, Comi, Gastei, Plantas, Boss da Dieta, Dieta, Treinar, Compras, Agenda, Raio-X, Sono e Drive.
2. **Comi e Gastei:** um toque e já cai direto no formulário de anotar.
3. **Task:** mostra quantas tasks tu tem em aberto.
4. **Botão do Cloba:** bem maior, redondo de verdade e mais pra cima, flutuando em cima da fileira.
5. **Botão do Toba:** saiu do aperto e virou o fim da fileira, do mesmo tamanho dos outros.

**Dados:** Nenhuma mudança no banco. A escolha dos quadrados fica só no celular; quem não escolher continua com Rotina, Plantas e Boss da Dieta.

**Como testar:** precisa do APK 4.5. Na tela inicial, segura um quadrado e escolhe outro. Depois abre Routine › Toba Launcher e confere que ficou igual lá.

**Commit sugerido:** `v3.05 - Launcher: tres quadrados personalizaveis, Cloba maior e APK 4.5`

---

## v3.06 — Ícone novo: a Clobinha de bloco

**Arquivos novos/alterados:** `icons/` (os 4), `TobaAndroid/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` (NOVO), `TobaAndroid/app/src/main/res/drawable/ic_launcher_foreground.xml` (NOVO), `ic_launcher_background.xml` (NOVO), `ic_launcher_mono.xml` (NOVO), `ic_stat_toba.xml`, `mipmap-xxhdpi/ic_launcher.png`, `mipmap-xxxhdpi/ic_launcher.png`, `assets/toba-common.js`, `docs/android.md`

1. **Ícone novo:** sai o T no quadrado preto, entra o Cloba feito de quadradinhos coloridos. O T continua ali: é a testa e o nariz dele.
2. **Formato certo:** o celular agora recorta o ícone igual aos outros (redondinho), em vez de mostrar um quadrado.
3. **Barra de notificações:** a moedinha com T virou a carinha do Cloba também.
4. **Ícones temáticos:** quem usa os ícones de uma cor só do Android ganha a Clobinha nessa versão.

**Dados:** Nenhuma mudança no banco.

**Como testar:** no celular precisa do APK 4.5 (entra junto com o launcher da v3.05). No site, a aba do navegador já mostra a Clobinha.

**Commit sugerido:** `v3.06 - Icone novo do Toba: Clobinha de bloco`

---

## v3.07 — Combustível: painel de carro de verdade

**Arquivos novos/alterados:** `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/css/combustivel.css` (NOVO), `TobaRacing/js/combustivel-painel.js` (NOVO), `TobaRacing/js/combustivel-graficos.js` (NOVO), `TobaRacing/js/combustivel.js`, `TobaRacing/js/racing-metrics.js`, `TobaRacing/js/racing-core.js`, `TobaRacing/css/racing-base.css`, `TobaRacing/TobaDrive/js/drive-metrics.js`, `TobaBank/css/gastos.css`, `assets/toba-common.css`, `assets/toba-common.js`, `testes/combustivel.test.js` (NOVO), `sw.js`, `CLAUDE.md`, `docs/racing.md`.

1. **🏎️ Conta-giros:** o km/l do último tanque virou um ponteiro, com vermelho, amarelo e verde na tua média e uma bolinha dourada no recorde. Abriu a tela, ele dá aquela varrida de quando liga o carro.
2. **⛽ Quanto sobrou no tanque:** barrinhas e os km que ainda dá pra rodar, descontando o que tu fez no Toba Drive depois de encher. É a mesma conta do aviso de reserva do Drive.
3. **🌽 Etanol ou gasolina:** digita os dois preços da bomba e ele diz qual vale e quanto economiza a cada 100 km. Não grava nada.
4. **Anotar mais rápido:** digita só o final do odômetro ("912") e ele oferece o número inteiro. O preço do litro sai sozinho e o km/l aparece antes de salvar.
5. **Dedo errado:** odômetro com zero a mais ou litros que não cabem no tanque, ele pergunta antes de gravar.
6. **Gráficos de tocar:** toca num ponto e vê os números dele. Bolinha na cor do combustível.
7. **Lista por mês**, com o total de cada um.
8. **Apagar tem Desfazer.**
9. **Conserto, etanol:** trocar pra etanol dava "pé de chumbo" sem culpa do pé. Agora cada combustível tem a sua média.
10. **Conserto, tanque trocado:** o km/l ia pro combustível que entrou, não pro que foi queimado. Isso também entortava a conta do etanol.
11. **Conserto, edição:** mudar os litros não mexia no total. Agora a conta fecha sempre.
12. **Conserto, memória cheia:** se não deu pra salvar, a folha fica aberta e nada muda na tela.

**Dados:** Nenhuma mudança no banco. As médias por combustível podem mudar um pouco por causa dos consertos 9 e 10. Conquista já ganha não some.

**Como testar:** abrir o Combustível e ver o ponteiro. Tocar em + Abastecer, digitar só os 3 últimos números do odômetro, o total e os litros. Digitar dois preços no Etanol ou gasolina. Apagar um tanque e tocar em Desfazer.

**Commit sugerido:** `v3.07 - Combustivel: conta-giros, quanto sobrou no tanque, etanol ou gasolina e contas consertadas`

---

## v3.08 — Gastos: o listrado da previsão na barra do mês

**Arquivos novos/alterados:** `TobaBank/TobaBank-Gastos.html`, `TobaBank/css/gastos.css`, `TobaBank/js/gastos.js`, `assets/toba-common.js`, `CLAUDE.md`.

1. **🔮 Listrado da previsão:** a barra do mês mostra um listrado claro do que você já gastou até onde o mês vai fechar nesse ritmo. Verde cabe no orçamento, vermelho estoura. A linha da Previsão tem uma amostra do listrado do lado.
2. **Continua igual:** o vermelho forte depois do risquinho segue sendo o que passou do ritmo.
3. **🐖 Cofre:** o texto agora diz "o que tá sobrando do orçamento". Quando fica negativo, segue "o que já passou do orçamento".
4. **Ver a conta toda:** ganhou a explicação do listrado.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir o Gastos e olhar a barra do mês. Lançar um gasto grande e ver o listrado esticar.

**Commit sugerido:** `v3.08 - Gastos: listrado da previsao na barra do mes e texto do cofre`

---

## v3.09 — Combustível: tanque esquecido não é mais problema

**Arquivos novos/alterados:** `TobaRacing/js/combustivel-colar.js` (NOVO), `TobaRacing/js/combustivel.js`, `TobaRacing/js/combustivel-painel.js`, `TobaRacing/js/combustivel-graficos.js`, `TobaRacing/js/racing-metrics.js`, `TobaRacing/js/racing-stats.js`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/css/combustivel.css`, `TobaHealth/js/pesagem-colar.js`, `assets/toba-common.js`, `testes/combustivel.test.js`, `sw.js`, `CLAUDE.md`, `docs/racing.md`.

1. **📥 Colar do Cloba:** manda os recibos do posto no chat, copia o texto que o Cloba devolver e cola no + Abastecer. Vários tanques de uma vez, com prévia. Colar de novo não duplica.
2. **📍 Sem odômetro também vale:** o tanque entra no gasto, nos litros e no ritmo. Os km aparecem estimados, marcados com ~.
3. **🔗 Medidos juntos:** o próximo tanque cheio com odômetro dá o km/l de verdade de todos os que ficaram sem. A média não estraga.
4. **Achou o odômetro depois?** Abre o tanque e põe. Os outros palpites se acertam sozinhos.
5. **Sem trapaça:** km estimado não vira recorde nem conquista.
6. **Digitar só o final do odômetro** agora acerta mesmo com vários tanques sem anotar no meio.

**Dados:** o odômetro do abastecimento agora pode ficar vazio. O palpite não é gravado. Bancos e backups antigos continuam iguais.

**Como testar:** + Abastecer, 📥 Colar do Cloba, colar dois tanques sem odômetro e anotar. Depois anotar um tanque cheio com odômetro e ver os três medidos juntos.

**Commit sugerido:** `v3.09 - Combustivel: colar recibos do Cloba e tanque sem odometro`

---

## v3.10 — Garden: vasos de verdade, com a água dentro

**Arquivos novos/alterados:** `TobaRoutine/js/garden-shelf.js` (NOVO), `TobaRoutine/css/garden-shelf.css` (NOVO), `testes/garden-vaso.test.js` (NOVO), `TobaRoutine/TobaRoutine-Garden.html`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/garden-metrics.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/css/garden.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/routine.md`.

1. **🪴 Cada planta é um vaso:** no tamanho e no material que você cadastrou. O azul dentro dele é a água que ainda tem. Secou, a planta murcha.
2. **💧 Quem tem sede vem pro topo**, com o 💧 e o 🤚 do lado. Com duas ou mais, aparece o "Reguei todas".
3. **🛋️ Prateleira por cômodo:** o resto do jardim fica na prateleira do canto dele, 3 vasos por linha. Cabe bem mais planta na tela.
4. **📅 A semana:** embaixo da previsão de cada dia aparece quantas vão beber. Toca no dia e os vasos delas acendem.
5. **🚿 A rega acontece:** o regador inclina, a água sobe, a planta levanta e vai pra prateleira.
6. **↩ Desfazer** na rega, no 🤚 Conferi, no adubo, no registro apagado e na planta que saiu do jardim.
7. **📆 Últimas 4 semanas** no detalhe da planta: regas, conferidas e adubos, mais de quantos em quantos dias você rega de verdade.
8. **🎉 Subiu de nível?** Agora ele avisa.
9. **Conserto, 🤚 Conferi:** dizer "úmida" num vaso cheio derrubava a água pra metade, e ele pedia rega antes da hora.
10. **Conserto, nível da planta:** a previsão antiga some depois de 45 dias e os pontos mudavam sozinhos. A planta podia até descer de nível. Agora os pontos de cada rega ficam guardados.
11. **Conserto, memória cheia:** cadastro, lugar, aviso e registro que não couberam apareciam na tela como salvos. Agora volta tudo como estava.
12. **Mais leve:** as fotos eram relidas inteiras pra cada planta da lista.

**Dados:** cada rega ganhou um campo opcional com os pontos dela (`pts`, no registro da rega). Banco e backup antigos continuam funcionando, e nada do que já existe muda. A próxima rega de quem teve 🤚 "úmida" pode ir um pouco mais pra frente por causa do conserto 9.

**Como testar:** abrir o Garden, tocar no 💧 de quem tá no topo e ver a rega. Tocar em Desfazer. Tocar num dia da semana. Abrir uma planta e olhar as últimas 4 semanas.

**Commit sugerido:** `v3.10 - Garden: vasos com nivel da agua, prateleira por comodo, rega animada, desfazer e contas consertadas`

---

## v3.11 — Semana: o quadro da geladeira

**Arquivos novos/alterados:** `TobaKitchen/js/semana-contas.js` (NOVO), `TobaKitchen/css/semana.css` (NOVO), `testes/semana.test.js` (NOVO), `TobaKitchen/TobaKitchen-Semana.html`, `TobaKitchen/js/semana.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/css/kitchen-base.css`, `TobaDiet/js/diet-shopping.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/kitchen.md`.

1. **🧲 A semana inteira numa tela:** 7 dias lado a lado, uma linha por refeição, cada rango um ímã. Feito acende com ✓. Passou e não saiu fica apagado.
2. **📆 O dia por extenso** embaixo do quadro: toca no dia e aparecem os nomes, com o ✓ do lado. Hoje destaca o próximo rango e já tem o botão de cozinhar.
3. **➕ Pôr comida:** toca no + daquele dia e daquela refeição. Dá pra trocar de dia sem fechar e montar a semana de uma vez.
4. **✍️ Sem receita também vale:** Comer fora, Sobra ou o que você escrever.
5. **🎲 Cloba escolhe:** sorteia um rango, ou monta o dia inteiro. Puxa pro que ainda não tá na semana e pro que falta menos coisa em casa.
6. **🔁 Repetir ou mudar de dia:** abre o ímã e acende ou apaga os dias.
7. **↩ Desfazer** em tirar, marcar, copiar e sortear. Os pedidos de confirmação saíram.
8. **✨ Movimento:** o ímã gruda, cai quando sai, leva carimbo quando fica pronto, e o sorteio roda feito caça-níquel. Arrastar o quadro de lado troca a semana.
9. **👨‍🍳 Terminou de cozinhar** um rango da semana? Tem botão pra voltar e ver o ímã carimbado.
10. **Conserto, lista de compras:** ingrediente de receita já feita continuava como "pra pegar".
11. **Conserto, marcar atrasado:** marcar hoje o rango de segunda contava como feito hoje. Agora conta na segunda.
12. **Conserto, copiar semana:** copiava também pros dias que já tinham passado.
13. **Conserto, cozinhar e marcar:** marcar na Semana e depois terminar o passo a passo contava duas vezes.
14. **Conserto, memória cheia:** refeição, porção e "tirar" apareciam como salvos sem estar, e o backup dizia "restaurado" sem ter cabido.

**Dados:** a programação ganhou um tipo novo de item, a comida sem receita (com nome no lugar da receita). Nada do que existe muda, e backup antigo continua funcionando.

**Como testar:** abrir a Semana, tocar num + e pôr um rango, trocar de dia lá em cima e pôr outro. Tocar num ímã e acender outro dia. Marcar ✓ e desfazer. Tocar em 🎲.

**Commit sugerido:** `v3.11 - Semana: quadro da geladeira com 7 dias, comida sem receita, sorteio, desfazer e contas consertadas`

---

## v3.12 — Calendar: a folhinha de parede

**Arquivos novos/alterados:** `TobaRoutine/js/routine-dates.js` (NOVO), `testes/calendar.test.js` (NOVO), `TobaRoutine/TobaRoutine-Calendar.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaRoutine/js/calendar.js`, `TobaRoutine/js/routine-events.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine-alerts.js`, `TobaRoutine/css/calendar.css`, `TobaRoutine/css/routine-base.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/routine.md`.

1. **📆 Folhinha no topo:** mostra o dia do próximo evento e quanto falta. Ao abrir, as folhas dos dias que faltam são arrancadas, uma por uma. No dia, ela conta as horas.
2. **🗓️ O mês mais limpo:** viagem de vários dias é uma faixa só, dia tomado fica listrado, domingo e feriado em vermelho. Arrasta de lado e ele acompanha o dedo.
3. **📍 O dia que você toca abre dentro do mês**, com os eventos, o tempo livre e o + pra marcar ali.
4. **🎄 Feriados nacionais** no calendário, com Carnaval, Páscoa e Corpus Christi na data certa de cada ano. E a lua do dia na folhinha.
5. **✨ Escreve do teu jeito:** "Churras sábado 13h às 18h" já vira nome, dia e hora.
6. **🔁 Todo ano:** aniversário marcado uma vez cai sempre, com aviso.
7. **⚠️ Choque de horário:** marcou em cima de outra coisa, a folha avisa.
8. **📤 Mandar no grupo:** o convite sai pronto, com dia, hora e observação.
9. **↩ Desfazer** quando apaga, no lugar da pergunta.
10. **Conserto, festa que passa da meia-noite:** às 00h01 ela já ia pro "Já foi" com o rolê ainda acontecendo.
11. **Conserto, viagem que muda de dia:** mudar o começo podia apagar o "até". Agora a duração vai junto.
12. **Conserto, dia tomado:** cirurgia, viagem e mudança marcavam "dia tomado" escondido, e se perdia ao salvar. Agora já vêm como dia inteiro.
13. **Conserto, virada do dia:** com a tela aberta depois da meia-noite, continuava mostrando ontem.
14. **Conserto, "Já foi":** só mostrava os 30 últimos e fechava sozinho.

**Dados:** o evento ganhou um campo opcional, `yearly` (todo ano). Nada do que existe muda, e backup antigo continua funcionando.

**Como testar:** abrir o Calendar e ver as folhas saindo. Tocar em + Evento, escrever "Churras sábado 13h" e salvar. Tocar num dia do mês. Apagar um evento e desfazer.

**Commit sugerido:** `v3.12 - Calendar: folhinha com contagem, feriados, evento de todo ano, texto que vira data, desfazer e contas consertadas`

---

## v3.13 — Calendar: nome do mês numa linha só

**Arquivos novos/alterados:** `TobaRoutine/css/calendar.css`, `assets/toba-common.js`.

1. **Conserto:** com o botão "Hoje" aparecendo, "Dezembro 2026" quebrava em duas linhas no S24.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir o Calendar, tocar em outro dia e olhar o nome do mês.

**Commit sugerido:** `v3.13 - Calendar: nome do mes numa linha so`

---

## v3.14 — Lista de compras: o carrinho enche

**Arquivos novos/alterados:** `TobaKitchen/js/compras-contas.js` (NOVO), `TobaKitchen/js/compras-escolher.js` (NOVO), `TobaKitchen/css/compras.css` (NOVO), `testes/compras.test.js` (NOVO), `TobaKitchen/TobaKitchen-Compras.html`, `TobaKitchen/js/compras.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/css/kitchen-base.css`, `testes/marcar.test.js`, `testes/carregar.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/kitchen.md`.

1. **🛒 Carrinho no topo:** tocou no item, ele voa pro carrinho e sai da lista. O que falta vai encolhendo.
2. **🥬 Faixa dos corredores:** fica presa em cima, mostra quanto falta em cada um e leva até ele com um toque.
3. **🔀 Caminho no mercado:** põe os corredores na ordem em que você passa.
4. **🧺 Prateleiras em quadradinhos** no Escolher, com a quantidade do último item embaixo.
5. **✍️ Escreve ou cola:** "2 leite, pão francês 6" ou a lista inteira do WhatsApp entra de uma vez.
6. **⚖️ Quantidade em qualquer item:** toca nela pra mudar, e nos digitados dá pra trocar o corredor.
7. **🏠 Confere em casa:** básicos e o que você já tem. Acabou? Um toque e vai pra lista.
8. **🏁 Fechar a compra:** limpa o carrinho e, se quiser, já abre o gasto preenchido no Toba Bank.
9. **🔁 Repetir a última compra** com um toque.
10. **🔆 Tela sempre acesa** no mercado, se você ligar.
11. **↩ Desfazer** no lugar das perguntas.
12. **Conserto, item repetido:** frango da receita e frango escolhido viravam duas linhas. Agora é uma só, com o total somado.
13. **Conserto, corredor errado:** "macarrão integral" caía no hortifruti e "Gatorade" nos pets.
14. **Conserto, virada da semana:** com a tela aberta, continuava na semana passada.
15. **Conserto, quantidade grande:** "1000 g" agora é "1 kg".

**Dados:** o Kitchen ganhou dois campos opcionais, `aisleOrder` (ordem dos corredores) e `lastTrip` (última compra fechada). A lista que já existe continua igual e backup antigo funciona.

**Como testar:** abrir a Lista, tocar em dois itens e ver o carrinho. Rolar e usar a faixa. No Escolher, escrever "2 leite, pão francês 6". Fechar a compra e desfazer.

**Commit sugerido:** `v3.14 - Lista de compras: carrinho, faixa de corredores, prateleiras, texto colado, fechar compra, item repetido unido e corredor certo`

---

## v3.15 — Task: encaixa a peça no dia

**Arquivos novos/alterados:** `TobaRoutine/js/task-contas.js` (NOVO), `TobaRoutine/js/task-encaixe.js` (NOVO), `TobaRoutine/css/task.css` (NOVO), `testes/task.test.js` (NOVO), `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/js/task.js`, `TobaRoutine/js/routine-metrics.js`, `TobaRoutine/js/routine-plan.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine.js`, `TobaRoutine/TobaRoutine-Index.html`, `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Garden.html`, `TobaRoutine/TobaRoutine-Launcher.html`, `index.html`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/routine.md`.

1. **🧱 Quadro dos próximos 14 dias:** cada dia é um espaço do tamanho do teu tempo livre, e cada task é uma peça do tamanho do tempo dela.
2. **🔮 Escolher o dia no quadro:** o Toba já deixa a peça no melhor dia. Toca em outro e ela muda na hora, dizendo se cabe ou quanto passa.
3. **🍕 Em pedaços:** toca nos dias que quiser e ajusta o tempo de cada um.
4. **✍️ Escreve do teu jeito:** "Pintar o quarto 3h até sexta" já preenche o tempo e o prazo. "Sábado" já escolhe o dia.
5. **👆 Tocou no dia:** mostra o que já ocupa ele e quais tasks da fila cabem ali.
6. **📌 Prazo que avisa:** a fila começa pelo prazo mais perto e fica amarela ou vermelha.
7. **🎄 Feriado:** o Toba pergunta uma vez se você folga em feriado nacional. Dá pra mudar em Meu dia fixo.
8. **🔁 Fazer de novo:** task feita vira outra igual com um toque.
9. **↩ Desfazer** no lugar das perguntas.
10. **🎬 Animações:** a peça cai no dia dela e, quando termina, acende igual linha completa.
11. **Conserto, "furou" eterno:** task remarcada continuava aparecendo como furada na Rotina.
12. **Conserto, tempo mudado:** editar a task não mudava o tempo do dia já marcado.
13. **Conserto, dia repetido:** task em pedaços podia ganhar dois pedaços no mesmo dia.
14. **Conserto, dia longe demais:** sugeria o sábado da outra semana mesmo cabendo neste.
15. **Conserto, chute pelo nome:** "segunda-feira" virava compras do mercado e "Pintura" sempre dava 6 horas.
16. **Conserto, memória cheia:** se não desse pra salvar, a task podia aparecer como feita até fechar a tela.
17. **Conserto, botão voltar:** voltar pra uma tela do Routine podia trazer dado velho e gravar por cima.

**Dados:** o Meu dia fixo ganhou um campo opcional, `holidaysOff` (folga em feriado). Sem ele tudo conta como antes. As tasks que já existem continuam iguais e backup antigo funciona.

**Como testar:** tocar em + Task, escrever "Pintar o quarto 3h até sexta", salvar, trocar o dia no quadro e encaixar. Tocar num dia do quadro. Marcar uma task como feita.

**Commit sugerido:** `v3.15 - Task: quadro dos proximos dias com pecas, folha de encaixar, texto que vira tempo e prazo, feriado, desfazer e contas consertadas`

---

## v3.16 — 🎟️ Places novo: ingresso, carimbo e "Bora hoje?"

**Arquivos novos/alterados:** `TobaTurism/js/places-contas.js` (NOVO), `TobaTurism/js/places-tela.js` (NOVO), `TobaTurism/css/places.css` (NOVO), `testes/places.test.js` (NOVO), `TobaTurism/TobaTurism-Places.html`, `TobaTurism/TobaTurism-Index.html`, `TobaTurism/js/places.js`, `TobaTurism/js/places-map.js`, `TobaTurism/js/turism-core.js`, `TobaTurism/js/turism-metrics.js`, `TobaTurism/css/turism-base.css`, `sw.js`, `assets/toba-common.js`, `docs/turism.md`, `CLAUDE.md`

1. **Bora hoje?:** a tela abre com um lugar sugerido. 📍 Perto de mim mostra o mais pertinho, os botões filtram (comer, passear, date, barato...) e o 🎲 gira os nomes até parar num.
2. **Ingresso e carimbo:** lugar pra ir virou ingresso, com "Ir" e "Fui" no canhoto. Marcou "Fui"? O canhoto rasga e o carimbo bate. Tudo que você já visitou fica no 🛂 Passaporte, e a cor do carimbo é a nota.
3. **Mapa logo de cara:** um mapa pequeno com todos os lugares, de todas as listas. Toca e ele cresce.
4. **Busca:** acha um lugar em qualquer lista pelo nome, bairro, tipo ou anotação.
5. **Fui de novo:** dá pra carimbar outra visita e escolher o dia (hoje, ontem ou outro).
6. **Ficha do lugar:** tocar num lugar mostra tudo dele, com atalho pro Maps, Toba Drive, Calendar e editar.
7. **Roteiro esperto:** já começa com os lugares mais juntos, mostra a distância entre eles e arruma a melhor ordem.
8. **Desfazer:** no Fui, no apagar, no pino e no "voltou pra quero ir".
9. **Consertos:** o 🔎 Achar não apaga mais o pino que você pôs na mão; o sorteio respeita todos os filtros; busca sem internet não marca mais "não achei"; memória cheia não cria lugar fantasma; tocar em "Quero ir" sem querer não perde a nota; lugar repetido avisa também quando está em outra lista; o hub do Tourism atualiza os números ao voltar.

**Dados:** dois campos novos e opcionais em cada lugar: `visits` (outras idas) e `pinBy` (pino posto na mão). Bancos e backups antigos continuam funcionando.

**Como testar:** Tourism › Places. Gira o 🎲, toca em Fui num ingresso e depois em Desfazer, toca no mapa pequeno, busca um bairro e abre um Roteiro.

**Commit sugerido:** `v3.16 - Places: ingresso e carimbo, sugestao do dia, mapa no comeco, busca, fui de novo, roteiro por distancia, desfazer e pinos protegidos`

---

## v3.17 — 🔗 Places conversando com os outros Tobas

**Arquivos novos/alterados:** `TobaTurism/js/places-contas.js`, `TobaTurism/js/places-tela.js`, `TobaTurism/js/places.js`, `TobaTurism/TobaTurism-Places.html`, `TobaTurism/css/places.css`, `TobaRoutine/js/routine-events.js`, `TobaRoutine/js/calendar.js`, `TobaBank/js/raxador.js`, `assets/portal-widgets.js`, `index.html`, `testes/places.test.js`, `sw.js`, `assets/toba-common.js`, `docs/turism.md`, `docs/routine.md`

1. **📅 Dia marcado no ingresso:** marcou o rolê no Calendar? O ingresso mostra "sábado, 13h30". O evento também ganha um botão que abre o lugar no Places.
2. **🎉 É hoje!:** no dia marcado, esse lugar vira o destaque da tela.
3. **☔ Olha a chuva:** se a previsão que o Garden já buscou diz que vai chover, a sugestão deixa parque, praia e mirante pro fim.
4. **💸 E a conta?:** ao marcar Fui, dá pra escolher lançar no Gastos ou rachar no Raxador. Abre preenchido com nome e dia, e você só põe o valor.
5. **🏠 Widget Próximo rolê:** mostra o mesmo lugar do "Bora hoje?" e avisa quando é hoje.

**Dados:** o evento do Calendar ganhou um campo opcional, `place` (de qual lugar ele veio). Evento antigo continua igual e também aparece no ingresso, se tiver o mesmo nome do lugar.

**Como testar:** abrir um lugar no Places, tocar em Marcar dia, escolher sábado e salvar. Voltar no Places e ver o dia no ingresso. Marcar Fui com "Lançar no Gastos".

**Commit sugerido:** `v3.17 - Places ligado no Calendar, Gastos, Raxador, previsao do tempo e widget da home`

---

## v3.18 — 👥 Places a dois

**Arquivos novos/alterados:** `TobaTurism/js/places-dupla.js` (NOVO), `testes/dupla.test.js` (NOVO), `TobaTurism/TobaTurism-Places.html`, `TobaTurism/css/places.css`, `TobaTurism/js/places-contas.js`, `TobaTurism/js/places-tela.js`, `TobaTurism/js/places.js`, `TobaTurism/js/turism-core.js`, `firebase/firestore.rules`, `firebase/README.md`, `docs/turism.md`, `docs/cloud.md`, `CLAUDE.md`, `sw.js`, `assets/toba-common.js`

1. **👥 Montar junto:** a mesma lista em mais de um celular. Um põe o lugar e aparece no outro na hora.
2. **🛂 Carimbo de cada um:** cada pessoa marca o próprio Fui, com nota e comentário. O outro vê.
3. **⭐ Quero muito:** uma estrela pros lugares que dá mais vontade. Eles sobem no "Bora hoje?".
4. **💘 Deu match:** quando duas pessoas põem estrela no mesmo lugar.
5. **📶 Sem internet:** cada um mexe à vontade e junta quando voltar. Se cada um mudou uma coisa do mesmo lugar, ficam as duas.
6. **🔒 Só a lista escolhida:** o resto do Places continua só seu. O convite vale pra uma pessoa e vence quando ela entra.
7. **👋 Sair:** a lista fica inteira no celular de cada um.

**Dados:** campos novos e opcionais. Na lista, `share` e `gone`. No lugar, `hot`, `by`, `others` e `base`. Bancos e backups antigos continuam funcionando, e lista que não é compartilhada continua igual.

**Precisa publicar as regras novas do Firestore** (`firebase/firestore.rules`) no console do Firebase. Antes disso o botão avisa que a nuvem ainda não liberou, e nada muda.

**Como testar:** Tourism › Places, abrir uma lista, tocar em "Montar junto com alguém", criar o convite e mandar. A outra pessoa abre o link, ou cola o texto em 📥 Colar no Places dela.

**Commit sugerido:** `v3.18 - Places a dois: lista compartilhada com convite, carimbo de cada um, quero muito e match`

---

## v3.19 — 🔥 Meu corpo no Perfil

**Arquivos novos/alterados:** `assets/perfil-corpo.js` (NOVO), `assets/perfil-corpo.css` (NOVO), `testes/corpo.test.js` (NOVO), `Toba-Perfil.html`, `assets/perfil.js`, `assets/perfil-hall.js`, `TobaHealth/js/hall-shared.js`, `assets/amigos.js`, `assets/toba-common.css`, `assets/toba-common.js`, `testes/carregar.js`, `sw.js`, `CLAUDE.md`, `docs/player.md`, `docs/health.md`

1. **🧍 Boneco novo:** o mapa de calor ganhou um corpo de verdade, com cada músculo desenhado. Vale no Perfil, nos Treinos e no Toba dos amigos.
2. **🔥 Meu corpo:** dá pra ver 7 dias, 30 dias, 1 ano ou a vida toda.
3. **▶ Ver a evolução:** o corpo passa mês a mês, do começo até hoje. Tocar num mês mostra só ele.
4. **🔋 Descanso:** mostra quem treinou agora há pouco, quem tá pronto e quem foi esquecido, e sugere o treino de hoje.
5. **💪 Ficha do músculo:** tocar num músculo mostra o último treino forte, as últimas 12 semanas e quais exercícios mais trabalharam ele.
6. **🗓️ Ano de treino:** um quadradinho por dia, mais claro quando o treino foi pesado. Tocar mostra o que foi.
7. **🎁 Próximo prêmio:** o card do jogador mostra o que libera no próximo nível.
8. **Consertos:** a Distância do Hall agora conta os km do relógio, igual ao troféu (antes um dizia que faltava e o outro já tinha caído). Voltar pro app não refaz mais todas as animações do Perfil.

**Dados:** Nenhuma mudança no banco.

**Como testar:** Perfil › Meu corpo. Trocar o período, tocar em Ver a evolução, abrir o Descanso e tocar num músculo. No ano de treino, tocar num quadradinho.

**Commit sugerido:** `v3.19 - Perfil: boneco novo, meu corpo com evolucao e descanso, ficha do musculo, ano de treino e proximo premio`

---

## v3.20 — 🧭 Teu dia na home

**Arquivos novos/alterados:** `assets/dia-contas.js` (NOVO), `assets/portal-dia.js` (NOVO), `assets/portal-dia.css` (NOVO), `testes/dia.test.js` (NOVO), `index.html`, `assets/portal-views.js`, `assets/portal-widgets.js`, `assets/portal.css`, `assets/toba-player.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`

1. **🧭 Teu dia:** a home mostra em destaque a próxima coisa do dia, de qualquer app: tarefa, rega, refeição do Ozemtoba ou evento do Calendar.
2. **✓ Marca dali mesmo:** o botão redondo marca a tarefa ou a refeição, e a próxima sobe no lugar. Tocou errado? Toca de novo e desmarca.
3. **🛤️ Trilho do dia:** o dia inteiro numa linha que arrasta pro lado, com o horário do trampo, o agora andando e a hora de deitar. Tocar num pino mostra o que é.
4. **⏳ Sem hora:** o que não tem horário e as atrasadas ficam embaixo.
5. **⭐ Meus widgets:** o Teu dia entra sozinho no topo, uma vez só. Dá pra mudar de lugar ou tirar. Nas outras visões ele liga e desliga na ⚙️ › Painel.
6. **⠿ Arrastar widget:** os outros abrem espaço enquanto o dedo anda, e a tela rola sozinha perto da borda.
7. **↩ Desfazer:** tirar um widget mostra o Desfazer embaixo, na hora.
8. **✨ O que mudou acende:** com a home aberta, o quadradinho que trocou de número brilha uma vez.
9. **Consertos:** o S de SOLUTIONS e o km/l do Consumo não ficam mais cortados, a receita do dia ganhou 2 linhas no quadradinho, sobra prevista negativa não aparece mais em verde, e as letras miúdas cresceram.
10. **Saiu:** a bolinha azul de "novo" dos quadradinhos, que já não era novidade.

**Dados:** campos novos e opcionais só na preferência da home (`dayBar` e `dayOff` em `toba_portal_view`). Nenhum banco mudou de formato.

**Como testar:** abrir a home, marcar a coisa em destaque, tocar num pino do trilho. Depois ⚙️ › Montar os widgets, arrastar um pelo ⠿ e tirar outro.

**Commit sugerido:** `v3.20 - Home: teu dia numa linha do tempo com tudo dos apps, arrastar widget ao vivo e desfazer`

---

## v3.21 — 🏋️ Treinos com anilha e tudo

**Arquivos novos/alterados:** `TobaHealth/js/treinos-contas.js` (NOVO), `TobaHealth/js/treinos-tela.js` (NOVO), `TobaHealth/css/treinos-tela.css` (NOVO), `testes/treinos.test.js` (NOVO), `TobaFit/TobaFit-Treinos.html`, `TobaHealth/js/treinos.js`, `TobaHealth/js/sessao.js`, `TobaHealth/js/forca.js`, `TobaHealth/js/hall.js`, `TobaHealth/css/treinos.css`, `TobaHealth/css/sessao.css`, `TobaHealth/css/caminhada.css`, `TobaHealth/css/treino-mes.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/health.md`

1. **💪 Bora treinar:** teus treinos salvos ficam na tela, cada um num quadradinho com os músculos dele acesos no boneco e há quanto tempo tu não faz.
2. **🟢 A vez dele:** o treino parado há mais tempo ganha um selo. Ninguém muda de lugar.
3. **📋 Ficha antes de começar:** tocar no quadradinho mostra os exercícios com a carga da última vez e o ▶ Começar.
4. **🏋️ A barra se monta sozinha:** no treino ao vivo, exercício de barra mostra as anilhas de cada lado, e elas entram e saem conforme o peso. Dá pra trocar a barra (20, 15, 10, 8 ou sem contar).
5. **➕ −5, −2,5, +2,5 e +5:** muda a carga num toque, sem arrastar a régua.
6. **▲ Contra a última vez:** a série mostra na hora quantos kg ou reps tu subiu.
7. **🏅 Recorde na hora:** bateu a melhor série da vida? O selo aparece no ✓, não só no fim.
8. **📅 O mês dia por dia:** um risquinho por dia, mais alto quanto mais tempo treinou e com a cor do tipo de treino.
9. **📜 Histórico enxuto:** cada mês virou uma linha com boneco, números e os risquinhos. A lista do mês também encolheu; editar, excluir, resumo e exercícios ficam dentro do treino.
10. **📈 Página do treino:** séries iguais viram uma ficha só (3 × 10 60 kg) e embaixo diz quanto subiu desde a vez anterior.
11. **↩ Desfazer:** excluir treino não pergunta mais, faz na hora e deixa voltar.
12. **Consertos:** carga quebrada, tipo 12,5 kg, virava 13 no treino ao vivo. Editar um treino com a memória cheia fechava a folha como se tivesse salvo. Dois treinos no mesmo dia puxavam a carga do mais velho. Depois do descanso o ✓ da próxima série já aparece na tela.

**Dados:** Nenhuma mudança no banco. A barra escolhida fica só neste aparelho.

**Como testar:** Toba Fit › Treinos. Tocar num treino, Começar, mexer no peso do supino com barra e marcar a série. Depois abrir um mês do histórico, entrar num treino, excluir e desfazer.

**Commit sugerido:** `v3.21 - Treinos: escolher pelo boneco, anilhas na barra, recorde na hora, mes dia por dia, historico enxuto e desfazer`

---

## v3.22 — 📖 Receitas com cara de cozinha

**Arquivos novos/alterados:** `TobaKitchen/js/receitas-contas.js` (NOVO), `TobaKitchen/js/cozinha.js` (NOVO), `TobaKitchen/css/receitas.css` (NOVO), `testes/receitas.test.js` (NOVO), `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/chas.js`, `TobaKitchen/js/sorvetes.js`, `TobaKitchen/css/kitchen-base.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/kitchen.md`

1. **📖 Livro em quadradinhos:** cada receita mostra os ingredientes dela. Aceso é o que tu tem em casa, apagado é o que falta.
2. **✅ Sai agora, 🤏 Falta pouco, 🛒 Pede mercado:** com a despensa marcada, o livro se arruma nessa ordem sozinho.
3. **🗂️ Quatro livros em cima:** Receitas, Básico, Chás e Sorvetes, sem arrastar nada pro lado. Café, almoço, lanche, janta e doce ficam logo embaixo.
4. **🧺 O que tem aí?:** os ingredientes viraram quadradinhos, e a receita que passa a dar certo cai no balcão de baixo na hora.
5. **🧺 Ingredientes que respondem:** na receita aberta, tocar no ingrediente diz que tu tem.
6. **🛒 Pôr os que faltam na lista:** um toque manda o que falta pra lista de compras, na quantidade das porções, sem repetir o que já tá lá.
7. **👨‍🍳 Modo cozinha maior:** letra grande, e cada passo mostra o que entra nele e quanto. Embaixo dá pra ver o que vem depois.
8. **⏲️ Vários timers juntos:** batata no forno e frango na frigideira ao mesmo tempo. O timer do passo anterior sobe pra fila de cima e continua contando. Tem +1 min.
9. **🔔 O timer chama de verdade:** toca um sino, avisa mesmo se tu saiu pra ver outra receita e, no app do celular, toca com a tela apagada.
10. **⏱️ Do começo ao prato:** terminou, ele diz quanto tempo levou.
11. **🍦 Sorvetes:** o freezer vem primeiro, e o tamanho do pote e o leite ficaram recolhidos numa linha.
12. **↩ Desfazer:** limpar a despensa, largar a receita e tirar uma vez do contador não perguntam mais, fazem na hora e deixam voltar.
13. **Consertos:** começar um timer apagava o que já tava rodando. Marcar ingrediente com a memória cheia parecia que tinha salvo. Tocar duas vezes no Terminei podia contar duas vezes. "1 receitas" virou "1 sai agora".

**Dados:** Nenhuma mudança no banco. O modo cozinha guarda os timers num formato novo e ainda lê o antigo.

**Como testar:** Kitchen › Receitas. Marcar uns ingredientes no 🧺, voltar e ver a ordem. Abrir o frango com batata-doce, Bora cozinhar, ligar o timer do forno e seguir até o da frigideira.

**Commit sugerido:** `v3.22 - Receitas: livro em quadradinhos na ordem da despensa, ingrediente em cada passo, varios timers juntos e o que falta na lista`

---

## v3.23 — 🗓️ Agenda que responde e que dá pra mexer

**Arquivos novos/alterados:** `TobaRoutine/js/agenda-contas.js` (NOVO), `testes/agenda.test.js` (NOVO), `TobaRoutine/TobaRoutine-Agenda.html`, `TobaRoutine/js/agenda.js`, `TobaRoutine/css/agenda.css`, `TobaRoutine/js/routine-events.js`, `TobaRoutine/js/routine-metrics.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/routine.md`

1. **⏳ A resposta primeiro:** o topo diz quanto sobra livre no dia ou na semana, a maior brecha, o que vem a seguir e uma task da fila que cabe ali.
2. **😴 A noite dobrada:** as horas de sono viraram uma faixa fina, e o dia começa na hora em que tu acorda. Tocar nela abre a madrugada.
3. **📅 Faixa dos 7 dias:** fica presa no alto, no Dia e na Semana, com o tempo livre de cada dia. Toca e vai.
4. **✓ Marcar direto:** a bolinha tá no próprio bloco, sem abrir tela.
5. **✋ Segura e arrasta:** leva o evento ou a rotina pra outra hora, de 15 em 15 minutos. Na rotina a hora muda em todos os dias dela, e o aviso conta isso. Tem Desfazer.
6. **➕ Toca na brecha:** abre o evento novo já naquele dia e naquela hora.
7. **👀 Letra que dá pra ler:** o Dia ficou mais alto, a Semana ganhou emoji maior e o nome do trampo não fica mais embaixo das tarefas.
8. **🎬 Animação:** tocar num dia da semana abre a coluna dele, e trocar de dia desliza pro lado certo. O que já passou de hoje fica apagado.
9. **Conserto:** a linha dos dias não ficava presa no alto quando rolava a semana.

**Dados:** Nenhuma mudança no banco.

**Como testar:** Routine › Agenda. Na Semana, tocar no sábado. No Dia, marcar uma rotina na bolinha, segurar um evento e arrastar, tocar em Desfazer e tocar num pedaço verde.

**Commit sugerido:** `v3.23 - Agenda: tempo livre no topo, noite dobrada, faixa dos 7 dias, marcar no bloco, segurar e arrastar e evento na brecha`

---

## v3.24 — 🏁 Toba dos amigos virou corrida

**Arquivos novos/alterados:** `assets/amigos-contas.js` (NOVO), `testes/amigos-corrida.test.js` (NOVO), `Toba-Amigos.html`, `assets/amigos.js`, `assets/amigos.css`, `assets/toba-social.js`, `assets/toba-common.js`, `index.html`, `testes/amigos-seguro.test.js`, `sw.js`, `CLAUDE.md`, `docs/cloud.md`

1. **🏁 Corrida do mês:** cada amigo tem uma raia na pista, na ordem de quem tem mais XP no mês. No dia 1º zera pra todo mundo. Dá pra trocar pra treinos, streak ou vida toda, e a tropa muda de lugar na tua frente.
2. **🥈 Tua posição:** o topo diz em que lugar tu tá e quanto falta pra encostar em quem tá na frente.
3. **📣 Novidades da tropa:** os troféus que os amigos pegaram nas últimas duas semanas. Troféu secreto continua secreto.
4. **🪢 Duelo no cabo de guerra:** o nó vai pro lado de quem tem mais coroa. Cada app tem a cordinha dele e abre com os números.
5. **👑 Coroa mais perto de virar:** o que falta pouco pra tu passar o amigo, com o número certo.
6. **📣 Zoar no grupo:** um botão manda o placar pronto, ou pede revanche se tu tá perdendo.
7. **🏅 Quadro de medalhas:** arco-íris, lendária, ouro, prata e bronze dos dois, um embaixo do outro.
8. **⚡ Abre na hora:** a tropa aparece do jeito que tu viu da última vez enquanto a nuvem responde, e funciona sem internet.
9. **Raia livre:** sem amigo ainda, a pista convida a chamar alguém ou o Cloba fantasma.
10. **Consertos:** amigo que sumiu no mês passado ainda ganhava ponto de "no mês" e de streak. Desfazer amizade sem internet não avisava que não deu certo.

**Dados:** Nenhuma mudança nos bancos. A última lista de amigos fica guardada só neste celular.

**Como testar:** Perfil › Amigos. Trocar entre XP do mês, Treinos e Streak, tocar na raia de alguém (ou do Cloba fantasma), abrir um app na lista e tocar em Zoar.

**Commit sugerido:** `v3.24 - Amigos: corrida do mes, novidades da tropa, duelo no cabo de guerra, coroa mais perto de virar e lista que abre na hora`

---

## v3.25 — 👿 Boss do Sono: agora é luta de verdade

**Arquivos novos/alterados:** `TobaHealth/js/boss-contas.js` (NOVO), `testes/boss-sono.test.js` (NOVO), `TobaHealth/TobaHealth-Boss.html`, `TobaHealth/js/boss-sono.js`, `TobaHealth/css/boss-sono.css`, `TobaHealth/js/health-core.js`, `TobaHealth/js/treinos-tela.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/health.md`

1. **A hora de deitar primeiro:** ela abre a tela, bem grande, com quanto falta e a hora de largar o celular.
2. **O golpe aparece:** abriu de manhã, o boss treme, o dano salta e os blocos de vida caem um por um. Toca nele pra ver de novo.
3. **As 7 noites num gráfico só:** a linha é a hora de deitar. Na linha ou embaixo, a noite foi tua. Em cima, foi do boss. Toca numa noite pra ver o golpe em partes.
4. **Ladrão da semana:** mostra qual app mais segurou teu sono naquele nível.
5. **Teu dia até a cama:** café, treino, celular, cama e despertar num trilho só.
6. **Escada até o trono:** um degrau por nível, com os bosses derrubados. Toca num degrau pra ver as tentativas.
7. **A tela apaga:** meia hora antes de deitar ela fica preta e só mostra a hora. Passou da hora, manda deitar e diz se o golpe ainda vale.
8. **O nível virou:** conta se o boss caiu ou fugiu, e qual é a hora nova.
9. **Régua do sono:** tua média do lado do que é saudável.
10. **Armadura em quadradinhos:** toca pra ver como equipar.
11. **Desfazer:** trocar a meta e recomeçar ganharam Desfazer.
12. **Consertos:** depois da meia-noite a tela contava uma noite a menos. O Recomeçar encerrava a luta antes de tu montar a nova. As linhas do treino no passo 3 saíam emboladas. Memória cheia não perde mais o que tu escolheu.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abre Toba Health › Boss do Sono. Toca no boss, numa noite do gráfico e num degrau da escada. Abre de novo meia hora antes de deitar: a tela apaga.

**Commit sugerido:** `v3.25 - Boss do Sono: golpe animado, 7 noites no grafico, escada e tela que apaga`

---

## v3.26 — 🧭 Toba Drive: telas novas do começo ao fim da viagem

**Arquivos novos/alterados:** `TobaRacing/TobaDrive/js/drive-contas.js` (NOVO), `TobaRacing/TobaDrive/js/drive-tela.js` (NOVO), `testes/drive-tela.test.js` (NOVO), `TobaRacing/TobaDrive/TobaDrive.html`, `TobaRacing/TobaDrive/css/drive.css`, `TobaRacing/TobaDrive/js/drive.js`, `drive-core.js`, `drive-game.js`, `drive-tools.js`, `drive-fixmap.js`, `drive-metrics.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/drive.md`

1. **Bora pra...:** o Drive aprende teus horários e já oferece o destino de sempre, com o tempo que tu costuma levar. Um toque e a rota sai.
2. **Favoritos em quadradinhos:** com o tempo ou a distância daqui. O ＋ marca um lugar novo sem sair da tela.
3. **O caminho numa linha:** antes de sair tu vê onde trava. Dirigindo, o carro anda nela e os radares aparecem.
4. **Tempo grande na prévia:** quanto leva, que horas chega e qual rua tá pior.
5. **💬 Avisar:** manda pra quem tu quiser a hora que tu chega. Vai só o destino e a hora, nunca onde tu tá.
6. **Manobra maior:** seta nova, distância grande e uma barrinha que enche até a hora de virar.
7. **Corrida na chegada:** tu, o previsto e o teu recorde, cada um na sua raia.
8. **Desfazer:** limpar recentes, tirar favorito e apagar correção.
9. **Consertos na direção:** perto da chegada o ✕ caía fora da tela. O fantasma, o balão do Cloba e o "Depois" ficavam um em cima do outro. Os km/h apareciam duas vezes.
10. **Consertos nos dados:** passando de 300 correções, as mais antigas sumiam caladas. Agora ficam todas. Memória cheia não perde mais a viagem nem finge que salvou.
11. **Distância dos recentes:** aparece assim que o GPS acha tu.

**Dados:** Nenhum campo novo no banco. Bancos e backups antigos continuam funcionando.

**Como testar:** abre o Toba Drive num horário em que tu costuma sair. Toca no cartão grande, olha a linha do caminho e dá Partiu. Na chegada, vê a corrida.

**Commit sugerido:** `v3.26 - Toba Drive: destino de sempre, caminho numa linha, manobra maior e corrida na chegada`

---

## v3.27 — Launcher: floresta de cogumelos, lista animada e tela limpa

**Arquivos novos/alterados:** `TobaAndroid/app/src/main/assets/cena-cogumelos.webp` (NOVO), `TobaAndroid/arte/cena-cogumelos.js` (NOVO), `icons/cena-cogumelos.webp` (NOVO), `TobaAndroid/app/auto/br/com/toba/app/HomeActivity.java`, `HomeScene.java`, `LauncherLogic.java`, `LauncherLock.java`, `TobaAndroid/app/build.gradle` (APK 4.6), `TobaRoutine/js/launcher.js`, `TobaRoutine/css/launcher.css`, `sw.js`, `assets/toba-common.js`, `docs/android.md`

1. **Cena nova, 🍄 Cogumelos:** floresta escura, com névoa, um cogumelo gigante com a luz acesa e o Gon e o Killua de costas olhando. Muda com a hora: rosada de manhã, verde de dia, laranja no fim da tarde e azul de noite.
2. **Lista de apps com vida:** tocou na letra, os apps entram deslizando em cascata, na altura do teu dedo. Andando pelas letras, só o grupo da vez fica aceso. Fechou, a tela inicial volta deslizando.
3. **Atalhos do Toba mais leves:** o cartão da próxima coisa e os quadrados viraram vidro. A floresta aparece atrás deles.
4. **🧹 Tela limpa, se tu quiser:** deixa só relógio, apps e o Cloba. Começa desligada. Liga segurando o fundo da tela ou nos ajustes, e tudo volta quando desliga.

**Dados:** Nenhuma mudança no banco. Os ajustes do launcher ficam só no celular.

**Como testar:** precisa do APK 4.6. Em Routine › Toba Launcher, toca em 🍄 Cogumelos. Na tela inicial, toca numa letra e anda com o dedo pelas outras.

**Commit sugerido:** `v3.27 - Launcher: floresta de cogumelos, lista animada, tela limpa e APK 4.6`

---

## v3.28 — Lista de compras: segurar o item edita

**Arquivos novos/alterados:** `TobaKitchen/js/compras-editar.js` (NOVO), `TobaKitchen/js/compras-contas.js`, `TobaKitchen/js/compras-escolher.js`, `TobaKitchen/js/compras.js`, `TobaKitchen/js/kitchen-recipes.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/TobaKitchen-Compras.html`, `TobaKitchen/css/compras.css`, `testes/compras.test.js`, `sw.js`, `assets/toba-common.js`, `docs/kitchen.md`, `CLAUDE.md`

1. **✏️ Digitou errado? Segura o dedo no item:** abre uma folha pra mudar nome, corredor e emoji. Funciona nas prateleiras, na lista e no carrinho.
2. **Vale pra todo item:** os que tu digitou e os que já vêm no Toba. Nos que já vêm, o "↺ Voltar como era" desfaz tudo. As receitas não mudam.
3. **🗑️ Apagar de vez:** o item que tu digitou some das prateleiras, não só da lista.
4. **Sem item em dobro:** se já tem outro com o mesmo nome, ele avisa e não salva.
5. **↩ Desfazer:** editou ou apagou sem querer, volta num toque.
6. **Na folha da quantidade:** o corredor saiu de lá e virou o botão "✏️ Mudar nome, corredor ou emoji".

**Dados:** campo novo e opcional `shopEdits` no banco do Kitchen, com o que tu mudou nos itens. Bancos e backups antigos continuam funcionando.

**Como testar:** em Compras › 🧺 Escolher, segura o dedo num item, troca o nome e o corredor e salva. Ele muda de prateleira. Toca em Desfazer e ele volta.

**Commit sugerido:** `v3.28 - Lista de compras: segurar o item edita nome, corredor e emoji`

---

## v3.29 — Launcher: floresta em 3D, clima e a cápsula do Cloba com o Toba

**Arquivos novos/alterados:** `TobaAndroid/app/src/main/assets/cogumelos-manha.webp`, `cogumelos-dia.webp`, `cogumelos-tarde.webp`, `cogumelos-noite.webp` (NOVOS, no lugar do `cena-cogumelos.webp`), `TobaAndroid/arte/cogumelos-cena.py` e `cogumelos-cor.py` (NOVOS, no lugar do `cena-cogumelos.js`), `TobaAndroid/app/auto/br/com/toba/app/LauncherWeather.java` (NOVO), `HomeActivity.java`, `HomeScene.java`, `LauncherLock.java`, `LauncherLogic.java`, `LauncherStore.java`, `TobaAndroid/app/build.gradle` (APK 4.7), `TobaRoutine/js/launcher.js`, `icons/cena-cogumelos.webp`, `sw.js`, `assets/toba-common.js`, `docs/android.md`

1. **Floresta de cogumelos refeita em 3D:** luz descendo entre as árvores, névoa, cipó, caminho de pedra, cogumelos que brilham e a casa-cogumelo de porta aberta. O Gon e o Killua agora têm pelo. Está na resolução da tela, sem borrão, e muda de cor de manhã, de dia, no fim da tarde e de noite.
2. **Cloba e Toba encaixados:** os dois viraram círculos do mesmo tamanho dentro de uma cápsula só, alinhada com os quadrados de baixo.
3. **Clima de hoje e amanhã:** 7h, 12h, 16h e 20h, pela localização do celular. Tocou, abre o detalhe com sensação, vento e chance de chuva.
4. **Letras mais fáceis de ler:** o texto da tela inicial ganhou sombra.

**Dados:** Nenhuma mudança no banco. A previsão fica só no celular. Pra buscar o clima, sai do celular só a região aproximada (uns 1 km), pro mesmo serviço que o Garden já usa.

**Como testar:** precisa do APK 4.7. Na tela inicial, confere a floresta e a cápsula no canto. Toca em "Liga o clima daqui" se aparecer e deixa a localização. Depois toca no clima pra ver o detalhe.

**Commit sugerido:** `v3.29 - Launcher: floresta em 3D, clima de hoje e amanha, capsula do Cloba com o Toba e APK 4.7`

---

## v3.30 — Faxina: duas telas abertas não apagam mais nada

**Arquivos novos/alterados:** `testes/guarda-banco.test.js` (NOVO), `testes/fim-treino.test.js` (NOVO), `testes/desfazer.test.js` (NOVO), `testes/paginas.test.js` (NOVO), `CLAUDE.md`, `TobaBank/TobaBank-Gastos.html`, `TobaBank/js/bank-core.js`, `TobaBank/js/gastos.js`, `TobaDiet/js/diet-core.js`, `TobaFit/TobaFit-Treinos.html`, `TobaHealth/TobaHealth-Boss.html`, `TobaHealth/js/boss-sono.js`, `TobaHealth/js/health-core.js`, `TobaHealth/js/sessao-alongamento.js`, `TobaHealth/js/sessao-caminhada.js`, `TobaHealth/js/sessao-casa.js`, `TobaHealth/js/sessao-saitama.js`, `TobaHealth/js/sessao.js`, `TobaHealth/js/treinos-tela.js`, `TobaHealth/js/treinos.js`, `TobaKitchen/TobaKitchen-Compras.html`, `TobaKitchen/TobaKitchen-Receitas.html`, `TobaKitchen/TobaKitchen-Semana.html`, `TobaKitchen/js/compras-escolher.js`, `TobaKitchen/js/compras.js`, `TobaKitchen/js/cozinha.js`, `TobaKitchen/js/kitchen-core.js`, `TobaKitchen/js/receitas.js`, `TobaKitchen/js/semana.js`, `TobaRacing/TobaDrive/TobaDrive.html`, `TobaRacing/TobaDrive/js/drive-core.js`, `TobaRacing/TobaDrive/js/drive.js`, `TobaRacing/TobaRacing-Combustivel.html`, `TobaRacing/js/combustivel-colar.js`, `TobaRacing/js/combustivel.js`, `TobaRacing/js/racing-core.js`, `TobaRoutine/TobaRoutine-Garden.html`, `TobaRoutine/TobaRoutine-Task.html`, `TobaRoutine/css/garden-shelf.css`, `TobaRoutine/js/agenda.js`, `TobaRoutine/js/garden-shelf.js`, `TobaRoutine/js/garden.js`, `TobaRoutine/js/routine-core.js`, `TobaRoutine/js/routine-events.js`, `TobaRoutine/js/task.js`, `TobaTurism/TobaTurism-Places.html`, `TobaTurism/js/places-dupla.js`, `TobaTurism/js/places-map.js`, `TobaTurism/js/places-tela.js`, `TobaTurism/js/places.js`, `TobaTurism/js/turism-core.js`, `_molde-app/js/molde-core.js`, `assets/perfil.js`, `assets/portal-widgets.js`, `assets/toba-common.js`, `assets/toba-player.js`, `docs/health.md`, `index.html`

1. **Duas telas abertas:** o Toba aberto em duas abas (ou uma tela velha que voltou) gravava por cima, e o que a outra tinha feito sumia. Agora ele junta as duas. Vale no Bank, Health, Fit, Routine, Kitchen, Ozemtoba, Racing, Drive, Tourism e Perfil.
2. **Mexeu na mesma coisa nas duas?** Vale a última que tu salvou.
3. **Voltar no Health e no Bank:** a tela abre de novo se tiver coisa mais nova guardada.
4. **Fim do treino ao vivo:** força, Saitama, treino em casa, caminhada e alongamento terminam pela mesma regra. Memória cheia não perde o treino: ele continua ali pra tu tentar de novo.
5. **Desfazer:** a barra é a mesma em quase todo app. Se não der pra salvar, ela volta em vez de sumir.
6. **Restaurar backup:** continua trocando tudo, sem misturar com o que tinha.

**Dados:** Nenhuma mudança no formato do banco. Bancos e backups antigos continuam funcionando.

**Como testar:** abre a Pesagem numa aba e o Toba Fit em outra. Salva um treino no Fit, depois uma pesagem na primeira aba. Recarrega as duas: tem que ter os dois. Depois apaga um gasto e toca em Desfazer.

**Commit sugerido:** `v3.30 - Faxina: duas telas nao gravam uma por cima da outra, fim de treino e Desfazer num lugar so`

---

## v3.31 — Launcher: o Gon e o Killua com a cor deles

**Arquivos novos/alterados:** `TobaAndroid/app/src/main/assets/cogumelos-manha.webp`, `cogumelos-dia.webp`, `cogumelos-tarde.webp`, `cogumelos-noite.webp`, `TobaAndroid/arte/cogumelos-cena.py`, `TobaAndroid/arte/cogumelos-cor.py`, `icons/cena-cogumelos.webp`, `assets/toba-common.js`, `docs/android.md`

1. **Gon tigrado:** marrom e bege com risco preto, costas escuras, gola bege e rabo peludo.
2. **Killua guaxinim:** gola branca, manto cinza, mancha escura no ombro, risquinhos na cabeça e rabo escuro.
3. **Uma luz só pra eles:** a cor do pelo aparece de manhã, de dia, no fim da tarde e de noite.

**Dados:** Nenhuma mudança no banco.

**Como testar:** precisa do APK 4.7 gerado depois deste patch. Na tela inicial com a cena Cogumelos, os dois aparecem coloridos na pedra. No site, a prévia em Toba Launcher › Cogumelos já mostra os dois.

**Commit sugerido:** `v3.31 - Launcher: Gon tigrado e Killua branco e cinza na floresta`

---

## v3.32 — Home: rodela do Raio-X só com o número

**Arquivos novos/alterados:** `assets/portal-widgets.js`, `assets/portal.css`, `assets/toba-common.js`

1. **Rodela do Raio-X do dia:** saiu o "NOTA" que ficava espremido embaixo do número. Agora é só o número, no centro.
2. **Nota 100:** os três dígitos cabem dentro da rodela sem encostar no anel.

**Dados:** Nenhuma mudança no banco.

**Como testar:** na home, olha o widget Raio-X do dia, no tamanho médio e no grande.

**Commit sugerido:** `v3.32 - Home: rodela do Raio-X so com o numero`

---

## v3.33 — Launcher: o Cloba fala contigo e vigia os apps que viciam

**Arquivos novos/alterados:** `TobaAndroid/app/auto/br/com/toba/app/LauncherTalk.java` (NOVO), `HomeActivity.java`, `LauncherLogic.java`, `LauncherStore.java`, `ScreenReader.java`, `HealthReader.java`, `PurchaseListener.java`, `TobaBridge.java`, `TobaAndroid/app/build.gradle`, `assets/launcher-feed.js`, `assets/toba-common.js`, `TobaRoutine/js/launcher.js`, `TobaRoutine/TobaRoutine-Launcher.html`, `docs/android.md`, `testes/launcher.test.js`

1. **Cartão do Cloba:** o cartão da vez agora fala. Passos que faltam pra meta, proteína do dia, tarefas, plantas com sede, chuva, calor, tempo de celular e hora da cama. Cada vez que tu volta pra tela inicial é um assunto novo.
2. **A próxima coisa continua ali:** embaixo da frase, com o botão de marcar feito.
3. **Apps vigiados:** tu escolhe quais. Abriu um deles, o app abre na hora e sai o recado com quantas vezes e quanto tempo já foi hoje. O tom vai subindo.
4. **Na volta:** o cartão conta quanto durou aquela ida e o total do dia.
5. **Sem espera:** a contagem de 5 segundos virou opção, em Toba Launcher › "Espera antes".
6. **Adeus "1 nova":** o aviso de notificação do lado do app saiu da tela inicial.

**Dados:** Nenhuma mudança no banco. A escolha dos apps vigiados fica só no celular.

**Como testar:** precisa do APK 4.8. Abre o Toba uma vez, volta pra tela inicial e olha a frase. Abre um jogo 3 vezes e o recado aparece. Os apps vigiados ficam em Toba Launcher › Apps vigiados.

**Commit sugerido:** `v3.33 - Launcher: cartao do Cloba e apps vigiados com recado ao abrir`

---

## v3.34 — Ozemtoba: espinafre e mais folhas na salada

**Arquivos novos/alterados:** `TobaDiet/js/diet-foods.js`, `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet-shopping.js`, `TobaKitchen/js/kitchen-recipes.js`, `assets/toba-common.js`, `docs/diet.md`, `testes/dieta-salada.test.js` (NOVO)

1. **Folhas novas:** espinafre, agrião, couve, acelga, almeirão e escarola entram na salada de montar e no catálogo de comidas.
2. **Colar do Cloba:** o prato com espinafre passa sem o aviso "Não tenho pra salada". Alface americana, crespa, lisa ou roxa também vale, e chicória entra como escarola.
3. **Lista de compras:** as folhas da salada chegam lá em maço ou pé.

**Dados:** Nenhuma mudança no banco. A salada que já estava montada continua igual.

**Como testar:** no Ozemtoba, cola um prato com `- Salada | 1 prato | alface, espinafre` e vê se não aparece aviso vermelho. Depois toca na salada e confere as folhas novas.

**Commit sugerido:** `v3.34 - Ozemtoba: espinafre e mais folhas na salada`

---

## v3.35 — Places: vários lugares de uma vez

**Arquivos novos/alterados:** `TobaTurism/js/places-varios.js` (NOVO), `TobaTurism/TobaTurism-Places.html`, `TobaTurism/js/places.js`, `TobaTurism/js/places-tela.js`, `TobaTurism/js/places-contas.js`, `TobaTurism/js/turism-core.js`, `TobaTurism/js/turism-metrics.js`, `TobaTurism/css/places.css`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `docs/turism.md`, `testes/places-varios.test.js` (NOVO)

1. **Colar vários:** o botão 🧺 lê uma lista inteira de uma vez. Cada categoria vira uma lista (🍣 Omakase, ☕ Cafés).
2. **Quem entra?:** antes de gravar aparece tudo pra conferir. Toca pra tirar ou pôr. O que tu já tem vem desmarcado.
3. **Pedido pra IA:** escreve o que quer, copia o pedido e cola no chat. Ela devolve no formato que o Toba entende.
4. **O que andam falando:** cada lugar guarda um resumo das últimas resenhas, que aparece na ficha dele.
5. **Lista a dois protegida:** lista montada junto só recebe os lugares colados se tu escolher ela.
6. **Desfazer:** errou a colada? Um toque tira só o que ela pôs.

**Dados:** campo novo e opcional `buzz` em cada lugar (resumo das resenhas). Bancos e backups antigos continuam funcionando.

**Como testar:** no Places, toca em 🧺 Colar vários ou convite, cola uma lista, desmarca um lugar e grava. Confere as listas novas e o Desfazer.

**Commit sugerido:** `v3.35 - Places: colar varios lugares de uma vez, com conferencia e resenhas`

---

## v3.36 — 🔮 Pergunte ao Cloba

**Arquivos novos/alterados:** `Toba-Cloba.html` (NOVO), `assets/cloba-dados.js` (NOVO), `assets/cloba-entende.js` (NOVO), `assets/cloba-responde.js` (NOVO), `assets/cloba-especiais.js` (NOVO), `assets/cloba.js` (NOVO), `assets/cloba.css` (NOVO), `TobaBank/js/investimento-contas.js` (NOVO), `TobaBank/js/investimento.js`, `TobaBank/js/investimento-carteira.js`, `TobaBank/TobaBank-Investimento.html`, `index.html`, `assets/portal.js`, `assets/portal.css`, `assets/portal-widgets.js`, `assets/toba-common.js`, `sw.js`, `CLAUDE.md`, `testes/cloba.test.js` (NOVO), `testes/cloba-ficticio.js` (NOVO), `testes/investimentos.test.js`

1. **Pergunta do teu jeito:** "quanto dormi nos últimos 7 dias", "quanto andei de carro", "tô emagrecendo?". O Cloba responde com número grande, gráfico e zoeira.
2. **Todos os apps juntos:** sono, passos, treino, comida, peso, celular, gastos, investimentos, carro, tarefas, plantas, compras, lugares e XP.
3. **Cruza qualquer coisa com qualquer coisa:** "tem relação do meu sono com dirigir com mais eficiência?", "gasto x sono", "mapa de caloria x exercício". Quando faltam dias, ele fala que faltam.
4. **Detetive:** "o que mexe com meu sono?" compara o sono com todos os outros assuntos e mostra as pistas.
5. **Conversa que continua:** depois da resposta dá pra emendar "e no mês passado?".
6. **Entende erro de digitação** e sugere perguntas enquanto tu escreve.
7. **Sem inventar:** se não entendeu, ele diz. A pergunta fica guardada no celular pra tu copiar e mandar pro Cloba aprender.
8. **Na home:** barra "Pergunta pro Cloba" com um exemplo novo por dia. O widget do Cloba também abre a tela.
9. **Funciona sem internet:** a conta é feita no celular e nada sai dele.

**Dados:** Nenhuma mudança no banco. As últimas perguntas ficam só neste celular.

**Como testar:** na home, toca em "Pergunta pro Cloba" e escreve "quanto dormi nos últimos 7 dias". Depois "e no mês passado?". Depois "tem relação do meu sono com dirigir com maior eficiência". Nos Investimentos, confere se os valores estão iguais aos de antes.

**Commit sugerido:** `v3.36 - Pergunte ao Cloba: perguntas livres com resposta e graficos de todos os apps`

---

## v3.37 — ✍️ O Cloba agora anota o que tu comeu

**Arquivos novos/alterados:** `assets/cloba-anota.js` (NOVO), `assets/cloba-anota-tela.js` (NOVO), `assets/cloba.js`, `assets/cloba.css`, `assets/cloba-responde.js`, `assets/cloba-especiais.js`, `assets/toba-common.js`, `Toba-Cloba.html`, `sw.js`, `CLAUDE.md`, `docs/diet.md`, `testes/cloba-anota.test.js` (NOVO), `testes/cloba.test.js`

1. **Manda anotar:** escreve "tomei um whey agora, adiciona no ozemtoba" no Pergunte ao Cloba e ele monta a anotação.
2. **Tu confere antes:** aparece um cartão com a comida, as calorias e a proteína. Dá pra mudar a quantidade, trocar a comida ou tirar. Só grava quando tu toca em Anotar.
3. **Entende do teu jeito:** "comi 2 ovos e uma banana", "3 colheres de arroz e 150g de frango", "pizza ontem às 21h", "meia pizza".
4. **Refeição do plano:** "jantei certinho" marca a janta inteira. Refeição que já tá anotada nunca é trocada.
5. **Corrige na conversa:** com o cartão aberto, "foram 2 scoops" acerta a quantidade.
6. **Não chuta caloria:** comida que ele não conhece fica esperando a conta, igual no Ozemtoba.
7. **Desfazer:** tira só o que ele acabou de anotar.
8. **Gasto, treino, peso e o resto:** ele ainda não anota, mas te leva pra tela certa. "Gastei 50 no mercado" já abre o gasto preenchido.

**Dados:** Nenhum campo novo no banco. A anotação entra no Ozemtoba no mesmo formato de sempre.

**Como testar:** em Pergunte ao Cloba, escreve "tomei um whey agora adiciona lá no ozemtoba", toca em Anotar e confere no Ozemtoba. Depois volta e pergunta "quanto de caloria comi hoje".

**Commit sugerido:** `v3.37 - Pergunte ao Cloba: anota comida no Ozemtoba com conferencia e desfazer`

---

## v3.38 — 📊 Ozemtoba: plano de um lado, o que tu comeu do outro

**Arquivos novos/alterados:** `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`, `testes/dieta-analise.test.js` (NOVO)

1. **Plano x o que eu comi:** o gráfico da aba Plano só mostrava o combinado, por isso ficava reto. Agora o contorno é o plano e a barra cheia é o que tu comeu na semana.
2. **Ver o dia:** toca num dia da semana e aparece o plano e o comido, com atalho pra abrir ele.
3. **Dia fora da curva:** festa e rodízio aparecem separados. A Média mostra também quanto dá sem eles.
4. **Gráfico de calorias novo:** número em cima de cada dia, linha da meta, linha do gasto e coral só no que passou.
5. **Saldo de calorias:** quanto tu comeu a menos ou a mais do que gastou, e quanto isso vale em gordura.
6. **Em que refeição:** onde moram as calorias do teu dia.
7. **O que mais pesou:** as 6 comidas que mais somaram.
8. **Semana x fim de semana:** aparece quando tiver dias dos dois lados.
9. **A comida vem primeiro:** na Análise, o que tu come sobe pro topo e a balança vem depois.

**Dados:** Nenhuma mudança no banco.

**Como testar:** no Ozemtoba, abre o Plano e toca num dia que já passou: tem que aparecer plano e comi. Na Análise, confere a média, o saldo e as comidas que mais pesaram.

**Commit sugerido:** `v3.38 - Ozemtoba: plano x comido na semana e analise com dia fora da curva, saldo e o que mais pesou`

---

## v3.39 — 🎲 Bora hoje? sorteado toda vez que abre

**Arquivos novos/alterados:** `TobaTurism/js/places-contas.js`, `TobaTurism/js/places-tela.js`, `assets/toba-common.js`, `CLAUDE.md`, `docs/turism.md`, `testes/places.test.js`

1. **Abriu, sorteou:** o "Bora hoje?" do Toba Places mostrava o mesmo lugar o dia inteiro. Agora cada vez que tu abre sai um lugar sorteado.
2. **Não repete:** o lugar da última vez não sai de novo na abertura seguinte.
3. **⭐ Quero muito:** tem mais chance de sair.
4. **O que continua igual:** rolê marcado pra hoje aparece primeiro, dia de chuva fica com lugar coberto e o 📍 Perto de mim mostra o mais perto.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abre o Toba Places, volta e abre de novo algumas vezes. Cada vez tem que vir um lugar diferente do anterior.

**Commit sugerido:** `v3.39 - Places: Bora hoje sorteado a cada abertura, sem repetir o ultimo`

---

## v3.40 — 🍰 Por fora do plano também abre item a item

**Arquivos novos/alterados:** `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `assets/toba-common.js`, `docs/diet.md`, `TobaDiet/js/diet-metrics.js`, `assets/toba-rpg.js`, `testes/dieta-dia.test.js` (NOVO)

1. **Café é Café:** trocar o plano depois de anotar soltava a refeição, e apareciam dois Cafés: o do plano em aberto e o que tu comeu como "saiu do plano". Agora o que tu comeu fica no lugar do planejado. Conserta sozinho o que já tava solto.
2. **Igual ao almoço:** no Hoje do Ozemtoba, o que entrou por fora ou saiu do plano abre no próprio cartão, com cada comida e a quantidade, mais proteína, carbo e gordura.
3. **Vale pro que já tá anotado:** as comidas do texto colado sempre foram guardadas, só não apareciam.
4. **Fechado também conta:** o cartão mostra o nome das comidas embaixo do título.
5. **✏️ Mudar:** abre a lista de comidas pra tirar, pôr ou trocar a quantidade.
6. **📅 Dia e calorias:** abre a folha de antes, pra trocar o dia ou digitar o número na mão.
7. **Sem comida na lista:** quem foi anotado só pelo nome ou pelas calorias continua abrindo a folha.

**Dados:** Nenhuma mudança no banco.

**Como testar:** no Hoje do Ozemtoba, toca num cartão rosa que veio do 📥 Colar prato. Tem que abrir com os itens, sem popup. Toca em ✏️ Mudar, troca uma quantidade e confere a conta.

**Commit sugerido:** `v3.40 - Ozemtoba: por fora abre item a item e refeicao anotada nao solta quando troca o plano`

---

## v3.41 — 🍒 Comida nova do textin entra na tua lista

**Arquivos novos/alterados:** `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet.js`, `TobaDiet/js/diet-foods.js`, `TobaDiet/TobaDiet-Index.html`, `TobaDiet/css/diet.css`, `assets/toba-common.js`, `docs/diet.md`, `testes/dieta-colada.test.js` (NOVO)

1. **Lista que cresce sozinha:** comida que chega no 📥 Colar do Cloba agora aparece na busca e em ✍️ Minhas. Antes ela ficava só na anotação do dia.
2. **As antigas também:** o que tu já tinha colado antes entra na lista.
3. **Sem repetida:** colou a mesma comida dez vezes, ela aparece uma vez só, com os números da última.
4. **✏️ Segurar edita:** segura o dedo na comida e ela abre pra mudar nome, calorias e medidas, igual à Lista de compras. Vale na busca, no Comi outra coisa, na aba Comidas e dentro do prato.
5. **Tirar da lista:** segura, abre e toca em 🗑️ Apagar. As repetidas saem junto.
6. **🍒 Cereja:** entrou na lista de fábrica, com número estimado.

**Dados:** dois campos novos e opcionais na comida, `paste` (veio do texto) e `del` (tu tirou da lista). Banco e backup antigos continuam funcionando. Dia já anotado não muda.

**Como testar:** cola um prato com uma comida nova. Abre uma refeição, toca em ＋ Comida e busca o nome: tem que achar. Segura o dedo nela e muda as calorias.

**Commit sugerido:** `v3.41 - Ozemtoba: comida do texto colado entra na lista e segurar o dedo edita`

---

## v3.42 — 🗓️ Ozemtoba mês a mês

**Arquivos novos/alterados:** `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`, `testes/dieta-analise.test.js`

1. **Média de cada mês:** uma barra por mês na Análise, com a meta cruzando e quantos dias ele tem.
2. **Dezembro x janeiro:** média, dias normais, dias fora da curva, proteína, saldo, por fora, refeições certinhas, peso e gordura, lado a lado e com a diferença.
3. **Veredito do Cloba:** diz se o mês subiu, desceu ou ficou igual. Com menos de 7 dias fechados ele avisa que ainda é cedo.
4. **Toca no mês:** os gráficos, o saldo, as refeições e as comidas que mais pesaram viram os daquele mês. Dá pra voltar pras últimas 4 semanas.
5. **Semana a semana:** a média de cada semana e a tendência, sem deixar uma festa enganar.

**Dados:** Nenhuma mudança no banco.

**Como testar:** na Análise do Ozemtoba, confere o Mês a mês, toca em dezembro e depois em Últimas 4 semanas.

**Commit sugerido:** `v3.42 - Ozemtoba: analise mes a mes, um mes contra o outro e tendencia por semana`

---

## v3.43 — ✨ Ozemtoba: Análise polida

**Arquivos novos/alterados:** `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`

1. **Passa o dedo no gráfico:** toca numa barra ou desliza por elas e embaixo aparece o dia, quanto tu comeu e quanto ficou acima ou abaixo da meta. Antes qualquer toque já te jogava pra outra tela.
2. **A tela não pula mais:** trocou de mês, o que tu tocou fica no mesmo lugar. Tocar de novo na barra do mês fecha ele.
3. **De que período é:** Semana a semana, Saldo, Em que refeição e O que mais pesou dizem no título se são das 4 semanas ou do mês aberto. Balança e Gasto dizem "Agora".
4. **Muitos meses:** com mais de 6, a fila rola de lado com o número inteiro, em vez de "2,0" em todos.
5. **Mais fácil de ler e tocar:** nenhuma letra miúda demais, botões maiores e número que não quebra em duas linhas.
6. **Começo do zero:** sem nada anotado, a tela mostra por onde começar. Sem pesagem, tem o botão da Pesagem.

**Dados:** Nenhuma mudança no banco.

**Como testar:** na Análise do Ozemtoba, passa o dedo pelas barras de calorias e toca em Ver o dia. Depois abre dezembro e confere os títulos dos blocos de baixo.

**Commit sugerido:** `v3.43 - Ozemtoba: analise polida, dedo no grafico mostra o dia e tela sem pulo`

---

## v3.44 — 🔮 Cloba na ficha do Toba

**Arquivos novos/alterados:** `PRODUCT.md`, `assets/toba-common.js`

1. **Pergunte ao Cloba na lista de apps:** a ficha que o Impeccable lê antes de mexer em tela agora conta que ele existe e o que ele faz.
2. **Nas telas:** não mudou nada.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abrir a ⚙️ e conferir o Patch v3.44.

**Commit sugerido:** `v3.44 - Pergunte ao Cloba na ficha do Toba (PRODUCT.md)`

---

## v3.45 — 🔮 Pergunte ao Cloba: os 24 consertos da crítica

**Arquivos novos/alterados:** `Toba-Cloba.html`, `assets/cloba.js`, `assets/cloba.css`, `assets/cloba-responde.js`, `assets/cloba-especiais.js`, `assets/cloba-anota-tela.js`, `assets/toba-common.css`, `assets/toba-common.js`, `testes/cloba.test.js`, `CLAUDE.md`

1. **Comparar mês ficou certo:** esse mês contra o mês passado vale sempre até o mesmo dia, não importa o jeito de perguntar. O mês inteiro aparece embaixo, só pra saber.
2. **A conversa não some mais:** abriu um app e voltou, tá tudo lá, com rascunho e Desfazer. Quer limpar? 🧹 Começar do zero.
3. **Resposta sem bagunça embaixo:** o catálogo de perguntas fica fechado em 🔎 Mais perguntas e abre no assunto da resposta.
4. **Whey sem dobrar:** já tem um igual anotado? O cartão avisa antes de gravar.
5. **Resumo sem drama:** mudança menor que 10% não conta como piorou, e ele diz o que mais mudou.
6. **Emagrecimento sem passar pano:** se saiu bastante massa magra, ele fala quanto.
7. **Não entendeu? O botão de copiar tá no próprio cartão.** Limpar as listas agora tem Desfazer.
8. **Tela de chegada:** abre em ⭐ Pro dia, com as perguntas de todo dia. Sem dados, mostra por qual app começar.
9. **Polimento:** tirou a comida sem querer, dá pra voltar; gasto diz o que já foi preenchido; dias do mapa maiores; teclado, letra grande e leitor de tela funcionam direito.
10. **Em todos os apps:** o ‹ e o título do topo ficaram mais fáceis de acertar com o dedo, e o nome da tela cresceu um tiquinho.

**Dados:** Nenhuma mudança no banco.

**Como testar:** pergunta "compara meus gastos desse mês com o mês passado" e "gastei mais que mês passado?": os números têm que bater. Depois abre o Gastos pelo cartão, volta e confere se a conversa continua lá.

**Commit sugerido:** `v3.45 - Pergunte ao Cloba: comparacao justa, conversa que nao some e os consertos da critica`

---

## v3.46 — 📅 Ozemtoba: toca na data e escolhe o dia

**Arquivos novos/alterados:** `TobaDiet/js/diet.js`, `TobaDiet/css/diet.css`, `TobaDiet/TobaDiet-Index.html`, `assets/toba-common.js`, `docs/diet.md`

1. **Calendário na data:** no Hoje, toca na data e abre o mês. Escolheu o dia, já cai nele, sem ficar apertando a setinha.
2. **Cada dia é um copo:** enche conforme o que tu comeu até a meta. Passou da meta, fica coral. Sem cor, nada anotado.
3. **Voltar pra hoje:** um botão embaixo do calendário.

**Dados:** Nenhuma mudança no banco. Passear pelos dias não grava nada.

**Como testar:** no Ozemtoba, toca na data, volta pra dezembro e escolhe um dia. Depois toca de novo e usa o Voltar pra hoje.

**Commit sugerido:** `v3.46 - Ozemtoba: calendario ao tocar na data do Hoje`

---

## v3.47 — 📱 Launcher com espelho do celular

**Arquivos novos/alterados:** `TobaRoutine/TobaRoutine-Launcher.html`, `TobaRoutine/js/launcher.js`, `TobaRoutine/css/launcher.css`, `TobaKitchen/css/compras.css`, `TobaTurism/TobaTurism-Places.html`, `TobaHealth/js/despertador.js`, `docs/android.md`, `assets/toba-common.js`

1. **Espelho do celular no Toba Launcher:** um celularzinho mostra como a tua tela inicial fica. Tocou num ajuste, ele muda ali na hora.
2. **Launcher em três abas:** 🎨 Tela, 📱 Apps e 🌙 Noite, no lugar da página comprida.
3. **Listas de apps com ícone:** e os da tela inicial dizem em que posição estão.
4. **Lista de compras:** ao segurar um item, corredores e emojis ficam numa grade certinha.
5. **Places e Despertador:** o exemplo do "Vários de uma vez" não corta mais, e a manhã que passou batido mostra ✕ em vez de "-- min".

**Dados:** Nenhuma mudança no banco. Não precisa de APK novo.

**Como testar:** Toba Routine › Toba Launcher: toca em Clima e em Ícones sem cor e olha o celularzinho. Depois, na Lista de compras, segura um item.

**Commit sugerido:** `v3.47 - Launcher com espelho da tela inicial e abas, ajustes no Compras, Places e Despertador`

---

## v3.48 — ⚡ Jogador mais leve

**Arquivos novos/alterados:** `assets/toba-player.js`, `TobaHealth/js/health-metrics.js`, `testes/player-rapido.test.js` (NOVO), `assets/toba-common.js`, `docs/player.md`

1. **Home, Perfil e Treinos respondem mais cedo:** a conta de XP, conquistas e recordes relia o histórico inteiro várias vezes. Agora passa uma vez só. Quanto mais histórico, maior a diferença.
2. **Mesmo resultado:** XP, nível, streak, conquistas e datas saem iguaizinhos aos de antes.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abre o Perfil e confere se o nível, o XP e as conquistas são os mesmos de sempre.

**Commit sugerido:** `v3.48 - Jogador mais leve: XP, conquistas e recordes numa passada so`

---

## v3.49 — 👆 Gráfico de passar o dedo

**Arquivos novos/alterados:** `assets/toba-common.js`, `assets/toba-common.css`, `TobaHealth/js/screen.js`, `TobaHealth/js/relogio-horas.js`, `TobaHealth/js/relogio-analise.js`, `TobaHealth/js/relogio-sono.js`, `TobaRacing/js/combustivel-graficos.js`, `TobaBank/css/gastos.css`, `CLAUDE.md`, `docs/health.md`

1. **Mapa de calor das horas:** chega de mirar em quadradinho de formiga. Passa o dedo por cima e o letreiro vai contando dia e hora. Vale no 📱 Screen, nas 🔥 Calorias e no 😤 Stress.
2. **Barras também:** passos, sono, calorias, semanas do Screen e tanques do Combustível respondem do mesmo jeito. Tocar numa barra só continua funcionando.
3. **Pra cima e pra baixo a tela rola** normal, mesmo com o dedo no gráfico.
4. **Sem dedo também dá:** as setas do teclado andam pelo gráfico e o leitor de tela lê cada número.
5. **Botões do topo e ✕ mais fáceis de acertar:** ⚙️, +, ✕ das folhas e o ✕ do aviso de backup ganharam área de toque maior. O desenho é o mesmo.

**Dados:** Nenhuma mudança no banco.

**Como testar:** Routine › 📱 Screen › Mapa de calor: desliza o dedo pro lado e vê o letreiro mudar. Depois Raio-X › 👟 Passos e faz igual nas barras.

**Commit sugerido:** `v3.49 - Graficos de passar o dedo e botoes pequenos mais faceis de acertar`

---

## v3.50 — 🔎 Letra que dá pra ler

**Arquivos novos/alterados:** `assets/toba-common.css`, os CSS dos apps (Health, Fit, Routine, Kitchen, Diet, Racing, Drive, Bank, Perfil e home), `TobaHealth/js/screen.js`, `TobaHealth/js/relogio-horas.js`, `TobaHealth/js/relogio-sono.js`, `TobaHealth/js/treino-raiox.js`, `assets/perfil-corpo.js`, `assets/toba-common.js`, `CLAUDE.md`

1. **Fim da letra de bula:** rótulos, legendas e números dos gráficos que estavam minúsculos cresceram. Nos gráficos do Raio-X e do Screen a diferença é grande.
2. **Textos apagados voltaram:** dias que já passaram no 🆓 Seu tempo livre, meses vazios da Telemetria, dias de outro mês no Calendar e a dica dentro dos campos de digitar agora dão pra ler.
3. **Nada cortado por causa disso:** nos quadradinhos de três em linha o nome cabe inteiro, e no 🗺️ Mapa de calor os dias da semana não ficam mais pela metade.
4. **🪟 Regularidade do sono:** linhas mais altas e horas que não encostam uma na outra.
5. **📈 Comparação do treino:** mostra os últimos 8 em vez de 10, com a data inteira embaixo de cada um.
6. **🗓️ Ano de treino:** o nome do mês não bate mais no do lado.

O pixel art do Toba RPG e os mostradores do Toba Drive ficaram como estavam.

**Dados:** Nenhuma mudança no banco.

**Como testar:** abre o Raio-X › 😴 Sono e o 📱 Screen e confere as letrinhas embaixo dos gráficos. Depois o hub do Routine, nos dias que já passaram.

**Commit sugerido:** `v3.50 - Letra miuda maior e textos apagados legiveis em todos os apps`

---

## v3.51 — 🧹 Acabamento do audit

**Arquivos novos/alterados:** as páginas dos apps (`<main>`), `TobaRoutine/TobaRoutine-Rotina.html`, `TobaRoutine/TobaRoutine-Agenda.html`, `TobaRoutine/js/routine.js`, `assets/perfil-hall.js`, `assets/perfil-corpo.js`, `assets/perfil.css`, `assets/toba-player.js`, `assets/toba-common.js`, `TobaHealth/js/boss-sono.js`, `TobaHealth/css/screen.css`, `TobaKitchen/js/semana.js` e as cores repetidas nos CSS

1. **Conquista com nome inteiro:** no histórico do Perfil o nome comprido quebra linha em vez de virar "Participou do Ano No…".
2. **Leitor de tela:** as abas da Rotina e da Agenda dizem qual tá aberta, as barras do Hall dizem progresso de quê, a tela de level up tem nome e toda página tem título e avisa onde começa o conteúdo.
3. **Teclado:** as setas andam entre as abas em todo app que tem abas, e o 🗓️ Ano de treino rola.
4. **📱 Mapa do mês no Screen:** o número agora se lê até no dia mais pesado, e bolinha vermelha de aviso ficou com vermelho que deixa o branco aparecer.
5. **Uma cor só:** as cores repetidas à mão agora vêm todas da paleta do Toba. O desenho é o mesmo.

**Dados:** Nenhuma mudança no banco.

**Como testar:** Perfil › De onde veio seu XP: nome comprido de conquista aparece inteiro. Depois passeia pelas telas: tem que estar tudo igual.

**Commit sugerido:** `v3.51 - Acabamento do audit: abas, barras, nomes inteiros e cores da paleta`

---

## v3.52 — 🍽️ Ozemtoba: caça aos bugs

**Arquivos novos/alterados:** `TobaDiet/js/diet.js`, `TobaDiet/js/diet-metrics.js`, `TobaDiet/js/diet-core.js`, `assets/toba-rpg.js`, `docs/diet.md`, `testes/dieta-caca-bug.test.js` (NOVO)

1. **Luta do Boss sem repetir:** parou a luta e começou de novo no mesmo dia, ela fica marcada pra amanhã. A tela agora diz "A luta volta amanhã" e não deixa marcar duas.
2. **Lembrete segue a refeição:** mudou a hora ou o dia, colou plano novo ou voltou pro antigo, o lembrete do celular vai junto. Refeição que saiu do plano para de tocar.
3. **Refeição de plano antigo:** editar uma anotação feita antes de trocar o plano não cria mais uma linha repetida.
4. **Não perde o que tu escreveu:** se a memória do celular não deixar gravar, a folha fica aberta com tudo que tu digitou ou colou.
5. **Copiar o plano:** a grama com vírgula sai certa, e número que a comida não tem fica de fora em vez de virar zero. "0.125" também parou de virar 125.
6. **Virada do dia:** com a tela aberta depois da meia-noite, a comida nova entra no dia certo em qualquer aba.
7. **Análise:** sem nenhum dia fechado, o gráfico de meses vazio não aparece mais.

**Dados:** Nenhuma mudança no banco. Bancos e backups antigos continuam funcionando.

**Como testar:** no Ozemtoba, começa a luta do Boss, para e começa de novo: tem que aparecer "A luta volta amanhã". Depois muda a hora de uma refeição com lembrete ligado e confere a hora do lembrete.

**Commit sugerido:** `v3.52 - Ozemtoba: caca aos bugs (boss, lembretes, plano colado, edicao de anotacao)`

---

## v3.53 — 🔮 Pergunte ao Cloba: entende muito mais

**Arquivos alterados:** `assets/cloba-entende.js`, `assets/cloba-responde.js`, `assets/cloba-especiais.js`, `assets/cloba-dados.js`, `assets/cloba-anota.js`, `assets/cloba-anota-tela.js`, `docs/diet.md`, `testes/cloba.test.js`, `testes/cloba-anota.test.js`

1. **Respostas que vinham trocadas:** "gastei mais esse mês ou no passado", "quantas horas dormi no ano", "que horas eu costumo dormir", "quanto tempo passo no carro", "há 2 dias" e "quanto paguei no último tanque" agora respondem o que foi perguntado.
2. **Pediu média, vem a média:** "quanto gastei por dia" mostra o valor por dia grande, e o total embaixo.
3. **Perguntas novas:** qual app eu mais uso, qual comida eu mais como, quantos kg perdi, quando chego em tal peso, quando treinei peito, quanto falta de proteína hoje, tenho algo sábado, quanto custa meu km e vou estourar o mês.
4. **Quem causa o quê:** em "gasto mais quando durmo pouco?", o sono entra como causa.
5. **Anotar comida:** entende "2 fatias de pizza e tomei uma coca", "1 kg de picanha", "1 litro de leite", "2 ovos mexidos", "ontem à noite" e "sábado".
6. **Não comeu não vira comida:** "pulei o almoço" leva pro ✕ da refeição no Ozemtoba.
7. **Papo:** dá pra falar bom dia, agradecer e pedir piada. E "1 tarefas" virou "1 tarefa".

**Dados:** Nenhuma mudança no banco.

**Como testar:** no 🔮 Pergunte ao Cloba, manda "qual app eu mais uso", "quanto falta de proteína hoje" e "comi 2 fatias de pizza e tomei uma coca". Nesse último, confere o cartão antes de anotar.

**Commit sugerido:** `v3.53 - Pergunte ao Cloba: entende mais perguntas e anota comida sem errar`
