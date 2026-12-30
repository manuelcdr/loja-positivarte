# Como cada relevo é construído

O padrão das peças. Vale para quem cadastra pela skill, pelo painel ou mexe no código. **Antes de fazer uma peça nova,
ache aqui o material dela e siga a receita.** Se a peça pede algo que não está aqui, pergunte antes de inventar, e
registre a decisão neste arquivo.

Os números moram no código. Aqui está o porquê deles e o lugar onde mudar. Mudou um, mude o outro.

## A regra dos arquivos

Combinada com o dono. Vale igual para o painel e para a conversa.

1. **Todo relevo tem corte, sempre.** Veio só a imagem? O cadastro faz o corte sozinho, a partir dela.
2. **Só corte, sem imagem, também é um relevo:** acrílico transparente ou espelhado, com ou sem gravação. O envio do corte
   (DXF ou SVG) ainda não está pronto: até lá, a forma entra como PNG.
3. **Os arquivos se conversam.** Arte, relevo, gravação e corte têm o mesmo tamanho e já vêm no lugar certo.
   Arrastar o relevo na tela é uma possibilidade combinada para depois, nunca uma obrigação.
4. **Os arquivos dizem o que é possível; o dono marca o que a loja oferece**, na tela da peça. Nada de escolher material no
   cadastro: as imagens servem para todos.

| Opção | Usa a imagem | Corte | Gravação |
| --- | --- | --- | --- |
| MDF, acetato e acrílico **adesivados** | sim | só o de fora | nunca, mesmo que a peça tenha |
| Acrílico **espelhado** | não | de fora e de dentro | se tiver |
| Acrílico **transparente** | não | de fora e de dentro | precisa: sem ela, quase some |

5. **Fora do padrão** é a peça que não cabe nessa tabela, como a borboleta, que se dobra. A tela dela diz o que tem de
   especial, as opções ficam travadas, e o dono explica o que quer na conversa. No código, `dobra` ou `foraDoPadrao`.
6. **Sem aprovação, a loja não oferece.** É a caixa "Relevo aprovado", na tela da peça. Sem corte, não dá para aprovar.

7. **O relevo pode sair da própria arte.** O dono toca no elemento, na tela da peça ou na peça nova, e o site faz a imagem e
   o corte. O teste fica só no aparelho dele, sem mexer na loja, até ele escolher e mandar o pacote.

Onde fica: as regras, em `src/regras/relevo.ts`; a tela, em `src/telas/relevo-da-peca.ts`. O que o dono marca é um ajuste da
loja (`relevo-<id>`, junto dos preços, no banco), e **não muda o cadastro**: pedidos feitos e kits seguem o cadastro ou o
que está escrito no item. Até 4 opções por peça, porque mais amostras não cabem no celular.

MDF sem imagem, com laminação (preta, branca, amadeirada), é uma possibilidade que o dono citou. Não há nenhum caso
ainda: só faça quando ele pedir.

### Escolher na arte

Uma IA pequena (MobileSAM) acha o elemento no próprio navegador, sem custo e sem mandar a arte para lugar nenhum. Só quem usa a
ferramenta baixa os 27 MB, uma vez. Ela dá o lugar do elemento; o contorno fino quem faz é `src/regras/selecao.ts`:

- **Só a tinta** contorna o desenho e tira o papel do meio. **Cheio** pega a forma inteira. O site começa pelo melhor dos dois:
  em pintura cheia de traços, a tinta não se separa do fundo, e ele fica com a forma cheia.
- **Menos de 1 mm** aparece em azul: pode quebrar no corte. "Engrossar" resolve, e uma borda de 0,5 mm também costuma resolver.
- **Mais de 25 mm²** é cortado, mesmo solto e ao lado de um elemento grande. Menor que isso, só se não for respingo.
- **Não separa** mancha de aquarela nem o que tem letra por cima. Aí é o pincel, ou o PNG pronto.
- A arte pequena (640 x 908) serve para testar. Para produzir, peça a original ou amplie antes.

## Escolha o material

| Material | Quando usar | `--jeitos` | Peça modelo |
| --- | --- | --- | --- |
| MDF adesivado | O comum. Forma cheia, sem partes finas: sol, coração, casinha | `mdf` (ou nada) | `coragem`, `mare` |
| Acetato adesivado | Detalhe pequeno, delicado ou fino: ave, flor, ramo | `acetato` | `vida-vem-ondas` |
| Acetato dobrado | O mesmo, com movimento: asas que levantam | nenhum: `--aberta aberta.png` | `sentindo-que-encontra` |
| Acrílico adesivado | Forma simples com a arte colorida, borda de vidro | `adesivado` | `intencao-pura-cura` |
| Acrílico transparente gravado | A arte do detalhe funciona só em traços | `transparente` e `--gravacao g.png` | `deus` |
| Acrílico espelhado prata ou dourado, gravado | O mesmo, com brilho | `prata,dourado` e `--gravacao g.png` | `deus`, `sonho` |
| Acrílico espelhado sem gravação | A silhueta já diz tudo: lua, palavra | `dourado` | `sorrir`, `luz` |

**O primeiro da lista é o que a loja mostra.** Acabou um material? O dono desliga em `#materiais`, e a loja para de
oferecer (`src/regras/materiais.ts`). Material novo entra também em `src/dados/materiais.ts`. Todos custam o mesmo.

## O que vale para todos

- O detalhe flutua **6 mm** à frente da base, sobre calços redondos de acrílico transparente. O programa acha o lugar
  deles, longe da borda. MDF e acrílico têm **3 mm**; acetato, menos de 1 mm (0,5 na tela, provisório).
- A base (`-b`) é a arte **sem o detalhe**. Peça a arte sem ele: o preenchimento automático marca em aquarela.
- **A sombra diz de que é feita a peça.** O que tampa a luz (MDF, acetato, espelhado, adesivado) faz sombra cheia. O
  transparente só faz sombra da borda e dos traços gravados, e o miolo fica limpo.
- A cor da sombra é sempre marrom (`44, 24, 8`), nunca preta.
- Imagens de cada peça, em `public/artes/`:

  | Arquivo | É |
  | --- | --- |
  | `<id>.webp` | a arte inteira, na loja |
  | `-b` | a base, sem o detalhe |
  | `-m` | o recorte. Na peça gravada, **só a gravação**: a forma dos adesivados vem do corte. No dobrado, as asas |
  | `-c` | só no dobrado: o corpo, que fica reto |
  | `-s` | a sombra do sol |
  | `-e` | só em quem pode ser transparente (`vidro`): a sombra cheia, para os acabamentos que tampam a luz |
  | `-a` | o escurinho de contato |
  | `-alta.jpg`, `-alta-b.jpg` | para imprimir, com e sem o detalhe, e para ver de perto na tela. Arte menor que 1800 x 2550 passa antes por `npm run amplia` |

- O corte (`contorno`, em `relevos.json`) é um caminho por peça solta, com os furos dela.
- Toda receita existe em dois desenhos, e os dois precisam combinar: o que gira (`src/cena/relevo.ts` e
  `src/estilo/placa.css`) e o de frente, do mural e do pedido (`src/cena/relevo-plano.ts`).

## MDF adesivado

A arte impressa e colada no MDF de 3 mm, depois cortada na laser.

- **Tela:** lateral marrom em 7 folhas encostadas, de 6 a 9 mm, e a arte com o perolado por cima.
- **Sombra:** cheia e macia (borrão 3 a 4, força 0,5). Contato mais forte (17 e 0,34).
- **Oficina:** o detalhe vai na **mesma folha A4 e no mesmo corte da frente**, embaixo da placa. Se não couber, o
  programa gira; se ainda não couber, ganha folha própria.
- **Corte:** sem o `contorno`, a oficina não corta. As peças antigas não tinham: `ferramentas/pecas/contorno.mjs` tira
  do recorte da tela (`--conferir` mostra antes). Com ele, a peça entra em `PLACAS_COM_ARQUIVOS` e as outras opções se abrem
  no painel. Faça só nas de relevo aprovado: `alma`, `coisas` e `preserve` esperam a aprovação do dono, e por isso têm
  `emEspera` em `relevos.json`. O dono escolhe o relevo delas na arte e manda o pacote. `coragem` e os quatro
  reinos (`el-*`) saem só em MDF por decisão dele: quem marca outra opção é ele.
- **Não faça:** detalhe fino ou delicado. Isso é acetato. Na dúvida, pergunte.

## Acetato adesivado

A arte impressa e colada numa folha de acetato, fina e flexível. No código, a opção `acetato`; as peças antigas têm
`material: 'fina'`.

- **Tela:** quase sem lateral, em tom de papel (não marrom). A frente fica a 6,5 mm.
- **Sombra:** a mesma do MDF, um pouco mais perto, porque a peça é mais fina.
- **Oficina:** folha A4 e corte **só dele**, com as mesmas linhas guias da frente.

### Com dobra (asas)

A peça é impressa e cortada **aberta**, e dobrada à mão. São duas imagens: o relevo como aparece na arte e a peça
aberta, de frente e simétrica. O programa acha o tamanho, o giro e o ângulo, comparando as duas.

- **Tela:** três folhas (asa, corpo, asa). O corpo e as antenas ficam retos, e as asas sobem a partir dele. O verso é
  branco. Cada asa tem a própria luz (`src/cena/dobra.ts`).
- **Sombra:** mais solta (força 0,42) e com contato fraco (0,45), porque a ponta da asa fica longe da placa.
- **Partes finas**, como antenas, engrossam sozinhas para 1 mm, para não quebrar.
- **Oficina:** o corte é o da peça aberta. O DXF não marca a linha da dobra.

### Outros movimentos

O acetato aceita mais que a dobra no meio: pétala que levanta, folha que curva, ponta que enrola. **Nada disso está
pronto.** Hoje só existem o plano e a dobra em duas asas iguais. Não force outro movimento dentro de `dobra`:
combine com a pessoa como a peça se mexe, peça a imagem dela aberta e faça a receita nova, com as contas em
`src/regras/`, as folhas em `src/cena/` e um capítulo aqui.

## Acrílico: o que os quatro têm em comum

Chapa de 3 mm cortada em contorno, com a borda à vista.

- **Borda de 0,5 mm em qualquer peça**, grande ou pequena. Por isso a medida é `--u * 0.5` no CSS, nunca um número
  fixo: com ele, a borda some nas peças pequenas.
- A lateral são **9 folhas** de 6 a 8,8 mm, em faixas claras e escuras (`BORDAS`, em `src/cena/relevo.ts`), escura no
  fundo, com uma quina e um **fio de luz** de 0,16 mm em cima.
- Contato quase nenhum: acrílico não encarde a placa em volta. As peças novas têm um `-a` só, o do MDF, e a loja usa ele a
  15% no acrílico (`forcaDoContato`, em `src/cena/relevo-plano.ts`).
- **Contorno liso.** Imagem gerada costuma vir com a borda serrilhada, e isso aparece no corte. Passe antes:
  `python3 ferramentas/pecas/alisa.py relevo.png arte.png relevo-liso.png`

### Adesivado

A arte impressa, colada **na frente** da chapa transparente. Sem gravação.

- **Tela:** borda de vidro e a arte inteira por cima, com o perolado. Sem o reflexo de janela, que no papel não existe.
- **Sombra:** cheia (`-e`), porque o adesivo tampa a luz.
- **Oficina:** como o acetato, folha A4 e corte só dele, com as linhas guias. **Nunca** vai junto do MDF.

### Transparente

- **Tela:** o miolo deixa ver a placa. Borda em tons de vidro, tão visível quanto a dos espelhados. A gravação é
  branca e fosca, e duas faixas de luz atravessam a chapa quando ela gira.
- **Sombra** (`-s`): a linha da borda (1,1 mm, força 0,24), os traços gravados (0,5) e quase nada no miolo (0,015),
  com pouco borrão (1,5). **Nunca uma mancha cheia.**
- **Oficina:** um DXF só, com o corte e a gravação.

### Espelhado prata e dourado

- **Tela:** o espelho fica no **fundo** da chapa (6,1 mm), com 3 mm transparentes por cima: é o que dá profundidade.
  Ele reflete uma sala de mentira que anda com o giro (`src/cena/espelho.ts`). De frente, precisa refletir a janela
  clara (`DE_FRENTE`); senão, parece apagado.
- Peças soltas, como letras, refletem com uma diferença pequena entre si, porque são coladas à mão.
- **Sombra** (`-e`): cheia e definida (borrão 3, força 0,5).
- **Oficina:** um DXF só. Preto corta, vermelho grava.

## A gravação

PNG transparente, do mesmo tamanho da arte, **só com os traços**. Muitas vezes a pessoa pede para tirar da arte:

1. Separe os traços claros do fundo local, e não por uma cor só: aquarela muda de tom.
2. Compare com a arte por cima. Não pode faltar ramo nem ponta, e não pode sobrar a linha do contorno nem o brilho
   pintado, que não são gravação.
3. Uma luz pintada, como a do centro de um cristal, não grava. Troque por uma forma simples em traço.
4. Deixe **0,8 mm** entre a gravação e o corte. O cadastro avisa quando chega perto demais.
5. Peça nova grava em branco. A tinta escura da `sonho` (`tintaDaGravacao`) é exceção: ali o laser tirou o espelho.

## Antes de dizer que está pronta

1. `--conferir`, e olhe a imagem: contorno inteiro, base sem mancha.
2. Veja na mesa, na parede e girada de lado, **ao lado da peça modelo** do mesmo material: borda, sombra e brilho
   precisam parecer do mesmo material.
3. Todos os acabamentos, um por um, e também no mural.
4. Faça um pedido de teste e baixe os arquivos. Abra o DXF: medidas, corte liso, gravação longe da borda.
5. `npm test` e os testes de tela.
6. Lembre a pessoa: moldes provisórios, e relevo novo pede um corte de teste na laser.

## Material ou acabamento novo

`src/tipos.ts`, `src/dados/acabamentos.ts` e `src/regras/relevo.ts`; as duas receitas de tela e o CSS; a amostra em `src/estilo/etapas.css`; as
sombras em `src/pecas/processa.ts`; `src/regras/producao.ts` e `src/producao/`; o painel (`src/telas/relevo-da-peca.ts`) e a
lista em `ferramentas/pecas/cadastra.mjs`; um capítulo aqui, com a peça modelo. `testes/regras/dados.test.ts` falha
se um acabamento ficar fora deste guia.
