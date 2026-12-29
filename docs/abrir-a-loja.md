# Abrir a loja de verdade

A loja de teste já funciona inteira em https://loja-positivarte.classhug.workers.dev, com banco, painel com senha e
pagamento de mentira. Este é o caminho até ela vender. Cada passo pode ser feito num dia diferente.

**Nenhuma chave vai para o repositório nem para a conversa.** Elas são coladas direto na Cloudflare:
Workers e Pages > `loja-positivarte` > Configurações > Variáveis e segredos > Adicionar > tipo **Segredo**.

## 1. Decisões da loja

| O que | Onde |
| --- | --- |
| Preços, descontos, cupons e materiais em falta | no painel, em Preços, em Cupons e em Materiais |
| Peso, embalagem, dias de produção, CEP de saída, tabela de frete | `src/dados/envio.ts` |
| Razão social, CNPJ, endereço, e-mail, WhatsApp, horário | `src/dados/empresa.ts` |
| Textos de contato, entrega, trocas e privacidade (rascunhos: leia com calma) | `src/dados/paginas.ts` |
| Tirar as peças de teste (as com `real: false`) | peça ao Claude, ou pause em Peças e envie o pacote |

## 2. Pagamento (Mercado Pago)

1. Crie a conta de vendedor e, em "Suas integrações", uma aplicação com Checkout Pro.
2. Comece com as credenciais **de teste**. Guarde o Access Token como `MERCADOPAGO_TOKEN`.
3. Em Webhooks, aponte para `https://<endereço da loja>/api/avisos/mercadopago`, evento **Pagamentos**. A
   assinatura secreta que aparece vai em `MERCADOPAGO_ASSINATURA`.
4. O pagamento de mentira some sozinho. Compre com um comprador de teste: aprovado, recusado e depois cancelado pelo
   painel, que devolve o dinheiro.
5. Troque pelas credenciais de produção e faça uma compra sua, de valor baixo, de ponta a ponta.

## 3. Domínio e e-mails (Resend)

1. Registre o domínio na conta da empresa. Na Cloudflare, em `loja-positivarte` > Domínios, ligue o endereço.
2. Troque `SITE` em `wrangler.jsonc` e o endereço no Webhook do Mercado Pago.
3. No Resend, adicione o domínio e copie os registros para o DNS. Guarde `RESEND_CHAVE` e `EMAIL_DA_LOJA`
   (por exemplo `Positivarte <oi@seudominio.com.br>`).
4. Com a loja em teste, nenhum e-mail vai para cliente. Para ver um chegar, guarde o seu em `EMAIL_DE_TESTE`. As mesmas duas chaves ligam o "Esqueci minha senha" do painel.

## 4. Frete (Melhor Envio)

1. Crie a conta e gere um token com permissão de **calcular frete**. Guarde em `MELHORENVIO_TOKEN`.
2. Sem ele, ou se ele não responder, vale a tabela de `src/dados/envio.ts`.
3. Confira três CEPs contra o site deles: o seu, um do Nordeste e um do Norte.

## 5. Supabase

- Vá para o plano pago antes de vender: o grátis pausa quando fica parado e não guarda cópias dos pedidos.
- Em Authentication, desligue "Allow new users to sign up". A equipe entra por convite, então ninguém precisa disso.

## 6. O dia da abertura

1. `EM_TESTE = false` em `src/dados/modo.ts`. O `npm test` não deixa se faltar algum dado da empresa.
2. No painel, antes disso, toque em apagar os pedidos de teste.
3. `npm test`, `npm run test:servidor`, publicar.
4. Uma compra de verdade, no celular, com Pix. Outra com cartão. Cancele uma e veja o dinheiro voltar.

## Como publicar

O repositório está ligado à Cloudflare: cada envio para a `main` testa, monta e publica a loja sozinho. Se um teste
falhar, a versão anterior continua no ar. Fica em `loja-positivarte` > Configurações > Builds:

- Build: `npm test && npm run build:servidor`
- Publicação: `npx wrangler deploy`
- Prévias de outros ramos: desligadas

Para voltar atrás, escolha uma versão anterior em Implantações. As mudanças do banco ficam em `supabase/migrations/` e
são aplicadas à parte, **antes** do código que precisa delas. Variáveis comuns valem as de `wrangler.jsonc`, mesmo que
alguém mude no painel da Cloudflare; os segredos ficam só lá.

## Proteger as artes

O repositório é público, e as artes em alta (`public/artes/*-alta.webp`) aparecem no site por causa do zoom. Antes de
abrir:

- Deixe o repositório privado. O GitHub Pages para de funcionar no plano grátis, mas aí ele já não faz falta.
- Moldes finais e artes de impressão no tamanho cheio não devem ir para o repositório nem para o site.
- O que aparece na tela sempre pode ser copiado. Dá para diminuir o tamanho do zoom se isso preocupar.

## Se algo acontecer

- **Esqueci a senha:** outro dono faz um convite novo com o mesmo e-mail, em Equipe. Se só há um dono, dá para criar o
  convite pelo Supabase, no SQL Editor (troque os dois textos; o código precisa ter 64 letras ou números):
  `insert into interno.convites (resumo, email, nome, papel) values (interno.resumo('CODIGO'), 'email', 'Nome', 'dono');`
  O link é `https://<endereço da loja>/#convite-CODIGO`.
- **Alguém saiu da equipe:** em Equipe, Tirar. A pessoa perde o acesso na hora.
- **O segredo do servidor vazou:** gere outro, guarde em `SEGREDO_DO_SERVIDOR` na Cloudflare e troque o resumo em
  `interno.segredos`. O mesmo vale para qualquer chave: gere uma nova no serviço e apague a antiga.
- **Pagou e não apareceu:** veja o pedido no painel. Se o aviso se perdeu, reenvie pelo Mercado Pago, em Webhooks.

## O que ainda não foi testado de verdade

Mercado Pago, Melhor Envio e Resend só foram testados contra imitações, porque dependem das contas. Os passos 2, 3 e 4
existem para isso.
