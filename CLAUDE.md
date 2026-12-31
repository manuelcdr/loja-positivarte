# Loja Positivarte

Loja de placas decorativas em MDF, tamanho A5 (14,8 x 21 cm). A pessoa escolhe uma placa ou um kit na
galeria, vê em 3D na mesa e na parede, escreve uma frase no verso, escolhe caixa e monta a sacola.
A loja existe em dois modos, com as mesmas telas. O **protótipo** (GitHub Pages, `npm run build`) guarda tudo só no
aparelho. A **loja com servidor** (Cloudflare e Supabase, `npm run build:servidor`) tem banco, painel com senha e
pagamento, e ainda está em teste: `EM_TESTE`, em `src/dados/modo.ts`. O caminho até vender está em
`docs/abrir-a-loja.md`. Um envio para a `main` publica os dois sozinho.

HTML, CSS e TypeScript com Vite, sem framework. O giro da estante usa WebGL.

## Comandos

- `npm run dev` abre a loja enquanto se edita
- `npm test` testa as regras, o banco (um Postgres na memória) e o servidor (rápido)
- `npm run test:tela` testa no navegador: compra, giro, voltar e o menu parado
- `npm run amplia -- --peca <id>` amplia a arte de uma peça com IA, para o zoom e a impressão
- `npm run test:servidor` testa a loja com servidor, no motor da Cloudflare, com um banco de mentira
- `npm run servidor` abre a loja com servidor em http://localhost:4174
- `npm run cartoes -- --so <id>` refaz a foto que aparece quando alguém manda o link da placa
- `npm run build` confere os tipos e gera `dist/`, com CSS e JS dentro do `index.html`

## Onde fica cada coisa

- `src/dados/` artes, kits, sentimentos e textos. **Preço, desconto e material em falta não mudam aqui, e sim no
  painel** (`#precos` e `#materiais`). `precos.ts` tem só os de fábrica, com que os pedidos antigos são lidos: não edite
- `src/regras/` preço, desconto, sacola, busca, o sorteio do mural (ordem e quem aparece em 3D), o catálogo e as contas
  do relevo (`recorte.ts`). Funções puras, sem tela, sempre com teste
- `src/pecas/` monta uma peça nova: `processa.ts` faz todas as imagens a partir da arte e do relevo. O painel e a
  skill usam o mesmo arquivo, para o resultado ser igual
- `src/telas/escolher-relevo.ts` a tela em que o dono toca num elemento da arte e ele vira relevo. `src/pecas/olho.ts` roda a IA
  (`public/ia`, só no aparelho de quem usa), `src/regras/selecao.ts` faz o contorno, e `src/pecas/escolhe.ts` é o mesmo sem tela,
  para a skill. O teste de uma peça do site é uma peça escondida (`Arte.testeDe`, `ehTeste`), que nunca aparece no mural
- `src/estado/catalogo.ts` o que foi cadastrado, mudado e testado no painel, só no aparelho (imagens no IndexedDB)
- `src/dados/diferenciais.ts` os textos de "Feita para durar", na tela da placa. Os cartões do mural ficam em
  `src/telas/enfeites.ts` e nunca saem dois diferenciais seguidos
- `src/regras/ajustes.ts` o que o dono muda no painel, uma linha por assunto: preço padrão, preço de uma peça, material que
  falta. As contas (`preco.ts`) recebem a tabela por argumento. Na tela ela vem de `src/estado/ajustes.ts`; no servidor, do
  banco, a cada pedido. O desconto da peça e o da quantidade não somam: vale o maior. O do Pix soma, e a
  porcentagem fica no pedido: trocar o jeito de pagar refaz o total (`comPagamento`)
- `src/regras/cupons.ts` as regras do cupom: um por compra, nunca sobre a caixa nem em peça com desconto 0. Sem `soma`, vale o
  maior. O limite de usos e o "uma vez por pessoa" quem decide é o banco, em `loja_cria_pedido`. O cupom não vai escrito na
  página: a loja só pergunta pelo código que a pessoa escreveu
- `src/regras/relevo.ts` de que cada relevo pode ser feito, pelos arquivos que a peça tem. O dono marca o que a loja oferece e
  aprova na tela da peça; fica nos ajustes, e o cadastro não muda. A regra está em `docs/materiais.md`: siga também na conversa
- `src/regras/materiais.ts` tem ou não tem. Só mexe no que a loja oferece: na loja use `relevoNaLoja`, e na oficina e nos
  pedidos, `RELEVOS`, para o que já foi vendido continuar no material certo
- `src/estado/loja.ts` o que o cliente escolheu. A sacola e as favoritas só mudam por `trocaSacola` e
  `trocaFavoritas`, que guardam no aparelho e avisam as telas
- `src/estado/cena.ts` o estado do movimento: ângulo, zoom, tela cheia
- `src/cena/` a placa 3D e o cenário. `movimento.ts` é o coração: leva a `pose` até o `alvo` como uma mola
- `src/cena/nitidez.ts` a definição de perto: com tudo parado, pinta na folha `.nitida` a arte de impressão
  (`-alta`), baixada quando a placa abre. De longe volta a pintura comum, senão serrilha.
  Ela fica fora da `.frente`, e as folhas impressas do relevo são `.dupla` (o dobro do tamanho, encolhidas): dentro
  de um recorte, ou no tamanho normal, o navegador guarda a placa sem zoom e de perto só estica
- `src/telas/` galeria, abrir e fechar, etapas, painel, teclado, sacola
- `src/telas/quadro.ts` os pedidos em colunas, uma por etapa, e o cartão arrastado de uma para outra. `arrasta.ts` cuida do dedo e
  do mouse. Mexeu um pedido? Só o cartão dele anda: o quadro não é refeito. `painel.ts` é a tela de um pedido só
- `src/telas/folha.ts` as telas de página inteira, pelo endereço: `#comprar`, `#conta`, `#pedido-1001`,
  `#painel`, `#painel-1001`, `#precos`, `#cupons`, `#materiais`. Os pedidos só mudam por `trocaPedidos` e `trocaPedido`, em `src/estado/pedidos.ts`.
  As peças ficam em `#pecas`, `#pecas-nova` e `#pecas-editar-<id>`
- `servidor/` o servidor da Cloudflare. `porta.ts` recebe tudo; `compra.ts` cria o pedido e **refaz o preço com
  `src/regras/`**, sem confiar no que veio da tela; `pagamento.ts`, `frete.ts` e `correio.ts` falam com os serviços;
  `painel.ts` e `entrada.ts` são da equipe; `paginas.ts` prepara a página para o WhatsApp e o Google
- `supabase/migrations/` o banco. As tabelas ficam em `interno`, fora do alcance da internet: só as funções `loja_*` (com
  o segredo do servidor) e `painel_*` (com a senha da pessoa) mexem nelas. Nunca edite uma migração já aplicada
- `src/apoio/servidor.ts` e `src/estado/equipe.ts` o lado da tela que conversa com o servidor. `COM_SERVIDOR` separa os
  dois modos
- `src/dados/{empresa,envio,paginas}.ts` dados da empresa, frete e textos legais. O que está entre `[colchetes]` falta
- `src/producao/` os arquivos da oficina. Cada um é uma `Prancha` em milímetros, e dela saem o DXF, o PDF e o
  desenho no painel. Letras e gravações viram contornos em `gravura.ts`
- `src/estilo/` a ordem em `tudo.css` importa: um arquivo ajusta o que veio antes
- `docs/materiais.md` como cada relevo é construído, na tela e na oficina, com as peças modelo
- `ferramentas/` scripts que geraram as imagens. Não fazem parte do site

## Painel da loja publicada

Para o Claude entrar, o ambiente precisa de `POSITIVARTE_PAINEL_EMAIL` e `POSITIVARTE_PAINEL_SENHA` (quem preenche é o dono,
nas configurações do ambiente). Entre por `POST /api/entrar` com `{email, senha}` e o cabeçalho `origin` da loja. Nunca
escreva a senha na conversa, em arquivo do projeto ou em notas. Só mude no painel o que for pedido.

## Regras contra piscas (custaram caro, não quebre)

1. Em movimento, só `transform` e `opacity`. Nada de máscara, mistura ou pintura durante zoom e giro.
2. Uma troca não pode mudar a altura de nada. O painel tem a mesma altura nas três etapas.
3. Não recrie o que já está na tela. Só escreva no elemento se o valor mudou (`escreveEm`).
4. A imagem nova entra por cima; a antiga só sai depois de coberta.
5. Não crie nem desfaça camadas quando o movimento termina: o `will-change` fica.
6. Pinte antes, em `canvas`, e use pronto. Pintura que pode esperar vai em `naFilaDePintura`.
7. Classe de estado não pode disparar de novo uma animação de entrada.

Pisca em celular de verdade nem sempre aparece em teste. Mudou a cena? Peça para testar no aparelho.

## Jeito de escrever

- Nomes em português. Função é um verbo: `abrePeca`, `mostraGaleria`
- Comentário explica o porquê, não o que a linha faz
- Medidas da cena em decímetros, ângulos em graus
- Textos da loja curtos e calorosos, sem travessão
- Celular primeiro: alvos de toque de 44 px, contraste AA e `menosMovimento` respeitado

## Cadastrar uma placa

Use a skill `cadastrar-peca` (ou o painel, em `#pecas`): ela gera as imagens, o relevo e a entrada no catálogo.
Peças cadastradas assim ficam em `src/dados/catalogo.json`, junto com pausas, arquivamentos e edições
(`mudancas`). Uma peça tem um tema principal (`sentimento`, dá a cor da parede) e pode ter outros (`tambem`). As antigas continuam em `src/dados/artes.ts`. `npm test` avisa se faltar arquivo ou se o id se
repetir. Peça pausada ou arquivada sai da loja, mas os pedidos antigos continuam achando: nunca apague uma peça
que já foi vendida.

## Classes do CSS

Ainda têm nomes curtos. As que mais aparecem:

| Classe | É |
| --- | --- |
| `h`, `deit` | placa horizontal: no cartão, na tela |
| `ekit`, `tem3d` | tela com kit aberto, com relevo disponível |
| `cheia`, `toda`, `mao`, `seco` | tela cheia: abrindo, aberta, no dedo, sem transição |
| `chega`, `forma`, `vai`, `levando`, `voo` | a placa voando da galeria e de volta |
| `perto`, `longe`, `olhando`, `arrasta`, `pinca`, `fixo` | no palco: zoom, ângulo de lado, dedo, kit parado em 3D |
| `amb`, `im`, `somb`, `liso`, `lisok` | cenário, foto dele, sombra viva, parede lisa, parede lisa do kit |
| `cam`, `mi`, `pl`, `rl`, `rf`, `cs` | camada, miolo, folha de luz, relevo, frente e sombra do relevo |
| `so-mdf`, `so-acetato`, `so-acrilico`, `so-adesivo` | a pilha de cada material do relevo: só a escolhida aparece |
| `sp`, `supar` | suporte de mesa, suporte de parede |
| `ic`, `ln`, `cta` | botão redondo, ícone de linha, botão principal |

## Produção (o que a oficina usa)

- A placa são 3 chapas de MDF de 3 mm: frente (com a imagem adesivada), miolo e verso (gravado). Feita por demanda
- Impressão em A4, com linhas guias iguais às do arquivo de corte: a folha é adesivada na chapa, alinhada na laser
  por elas e só então cortada. **A receita de cada relevo (MDF, acetato, acrílico adesivado, transparente e espelhado)
  está em `docs/materiais.md`: siga antes de criar ou mudar uma peça**
- Corte em DXF, para o RDWorks. **Preto = cortar, vermelho = gravar, verde = linhas guias**
- `src/regras/producao.ts` diz quais arquivos cada placa pede. `src/dados/moldes.ts` tem as medidas, **ainda
  provisórias**, e a lista das placas que já têm os arquivos conferidos
- Mudou um molde? Abra o DXF num leitor de verdade e confira as medidas, não só o desenho no painel

## Ainda falta

- Moldes definitivos, linhas guias iguais às da oficina e os arquivos das outras placas. O relevo em MDF só tem o
  corte em contorno nas cadastradas pela skill ou pelo painel, em `coragem` e nos quatro reinos (`el-*`). Placas deitadas não têm molde
- Enquanto for protótipo, a arte em alta das peças novas vai junto no repositório, que é público. Moldes finais não
- Enviar o corte pronto (DXF ou SVG), com ou sem imagem, e poder arrastar o relevo para o lugar
- Publicar pelo painel sem intermediário depende do servidor: hoje ele gera um pacote para a skill
- Artes finais (as com `real: false` são de teste) e os preços e descontos definitivos, no painel
- Medidas reais dos suportes e o modelo atual do verso, também o das horizontais
- Preço da caixa no kit: hoje é uma caixa só para o kit todo
- Ligar pagamento, frete e e-mails de verdade: o código está pronto e espera as chaves (`docs/abrir-a-loja.md`)
- Peças do painel ainda ficam no aparelho; a conta do cliente também. Os pedidos já vão para o banco
- Classes do CSS com nomes claros e a arrumação de `ferramentas/`
