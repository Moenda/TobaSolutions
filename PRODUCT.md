# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Principal: o Rafa, dono e criador do Toba.** Usa todo dia no celular (Samsung, tela de 360 a 384 px, em pé), em toques rápidos entre uma coisa e outra: marcar que comeu, lançar um gasto, ver o que falta hoje, registrar o treino. No carro, usa pelo Android Auto.

**Junto: a tropa.** Amigos que podem criar a própria Conta Toba, ter os próprios dados e comparar treino, nível e conquistas. Cada um só vê do outro o que foi liberado.

**Quem manda na dúvida (decidido em 29/12/2026):** o uso diário do Rafa. A tropa precisa conseguir usar, mas não muda a prioridade das telas.

## Product Purpose

Juntar a vida do dia a dia num lugar só (dinheiro, saúde, treino, rotina, comida, carro, lugares) e fazer cuidar disso ter graça, com XP, nível, conquistas, boss e zoeira.

Deu certo quando: abrir e registrar leva poucos toques, o app responde "como eu tô hoje?" de cara, e nenhum dado se perde.

## Positioning

Os apps conversam entre si, coisa que app solto não faz: a rega vira tarefa, o plano de comida vira lista de compras, o treino feito marca a rotina, o tanque cheio vai pros gastos, o lugar salvo vira evento, e o Raio-X cruza sono, treino, comida e balança. Tudo isso vira progresso de um personagem só.

## Operating Context

- **Celular primeiro**, retrato, uma mão, sessões curtas. Também precisa abrir sem internet.
- **Casa:** a página inicial tem widgets montáveis; no APK o Toba também pode ser a tela inicial do Android.
- **Fontes automáticas:** relógio e balança pelo Health Connect, tempo de tela, compras lidas das notificações. O que não vem sozinho é digitado.
- **Carro:** Android Auto, olhada de segundos, interrompendo a música o mínimo possível.

## Capabilities and Constraints

**Apps:** Toba Bank (Gastos, Investimentos, Raxador), Toba Health (Raio-X, Pesagem, Boss do Sono, Despertador), Toba Fit (treinos), Toba Routine (Rotina, Task, Agenda, Calendar, Garden, Screen, Launcher), Toba Kitchen (receitas, semana, compras, chás, sorvetes), Ozemtoba (dieta), Toba Racing (combustível, Toba Drive), Toba Tourism (Places), Perfil com Toba RPG, Toba dos amigos e Pergunte ao Cloba (pergunta solta sobre os dados de todos os apps, resposta com gráfico; também anota comida no Ozemtoba; funciona sem internet e sem IA de fora).

**Plataforma:** PWA estático no GitHub Pages. O APK Android abre esse mesmo site num WebView. Só três partes são nativas: Android Auto, Toba Launcher e o toque do Despertador.

**Técnica:** HTML, CSS e JS puro, sem build, sem npm, sem framework. Dependência externa sempre com versão fixa.

**Dados:** moram no aparelho; a nuvem é cópia opcional por conta. Nenhuma mudança de tela pode apagar, renomear ou esconder dado do usuário. As regras completas estão no `CLAUDE.md`, seção 3.

**Repositório público:** dado pessoal (peso, dieta, valores, rotina) nunca entra no código, em exemplo ou em print. Exemplo é sempre fictício.

**Em aberto:** "Ozemtoba" é nome provisório. Toba Travel aparece como "SOON".

## Brand Commitments

- **Nome:** Toba Solutions; cada app é "Toba alguma coisa".
- **Mascote e voz:** o Cloba. Português do Brasil, papo reto, zoeira de brother, emoji à vontade. A piada acompanha a informação e nunca fica na frente dela.
- **Régua de capricho, não molde:** o Rafa aprovou a modernização do Hoje do Ozemtoba e do Raio-X. O que as outras telas herdam é o nível de capricho, não o desenho. Cada Toba ganha a forma que faz sentido pro que se faz nele; anel, por exemplo, só onde anel explica melhor.
- **Sempre escuro.**

## Evidence on Hand

- Histórico de todos os patches em `PATCH-NOTES.md` e guia de cada app em `docs/`.
- Regras que gravam dados com teste automático em `testes/`.
- Molde de app novo em `_molde-app/`.
- Não existe: pesquisa com usuários, número de usuários, depoimento ou métrica de uso. Não inventar.

## Product Principles

1. **O dado vem antes da beleza.** Tela bonita que arrisca perder registro não entra.
2. **Rápido de dedo.** Opção pronta pra tocar, "Outros" pra digitar. Em dinheiro, só valor e data.
3. **Tudo se conversa.** O que foi feito num app não deve ser digitado de novo em outro.
4. **Ajuda que respira.** Uma ideia por linha, rótulo claro, sem número mágico.
5. **Divertido e honesto.** Zoeira e desafio à vontade, com a conta certa por trás e sem cobrança chata.

## Accessibility & Inclusion

Nenhum padrão formal foi definido. O que já vale: caber em 360 e 384 px sem cortar texto e respeitar a preferência do sistema de reduzir animações, que hoje só parte das telas trata.
