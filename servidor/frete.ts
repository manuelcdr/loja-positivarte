import { buscaFora, Recado, type Ambiente } from './ambiente';
import { CEP_DE_ORIGEM } from '../src/dados/envio';
import { pacoteDoPedido, tabelaDeFrete } from '../src/regras/frete';
import type { Envio, ItemDaSacola } from '../src/tipos';

interface Cotacao {
  id: number;
  name: string;
  price?: string;
  custom_price?: string;
  delivery_time?: number;
  custom_delivery_time?: number;
  company?: { name: string };
  error?: string;
}

/** Com a chave do Melhor Envio, o preço das transportadoras; sem ela, a tabela por região. */
export async function cotaFrete(a: Ambiente, cep: string, itens: ItemDaSacola[]): Promise<Envio[]> {
  if (!a.MELHORENVIO_TOKEN) return tabelaDeFrete(cep, itens);
  const { peso, largura, altura, comprimento } = pacoteDoPedido(itens);
  const so = (x: string) => x.replace(/\D/g, '');
  const resposta = await buscaFora('https://melhorenvio.com.br/api/v2/me/shipment/calculate', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: 'Bearer ' + a.MELHORENVIO_TOKEN,
      'user-agent': 'Loja Positivarte',
    },
    body: JSON.stringify({
      from: { postal_code: so(CEP_DE_ORIGEM) },
      to: { postal_code: so(cep) },
      package: { width: largura, height: altura, length: comprimento, weight: peso / 1000 },
    }),
  }).catch(() => null);
  if (!resposta?.ok) throw new Recado(503, 'O frete não respondeu. Tente de novo em um minuto.', 'frete');
  const opcoes = ((await resposta.json()) as Cotacao[])
    .filter((c) => !c.error && Number(c.custom_price ?? c.price) > 0)
    .map((c) => {
      const dias = c.custom_delivery_time ?? c.delivery_time ?? 0;
      return {
        id: 'me' + c.id,
        nome: [c.company?.name, c.name].filter(Boolean).join(' '),
        prazo: `até ${dias} ${dias == 1 ? 'dia útil' : 'dias úteis'} depois de postado`,
        preco: Number(c.custom_price ?? c.price),
        dias,
      };
    })
    .sort((x, y) => x.preco - y.preco);
  if (!opcoes.length) throw new Recado(422, 'Ainda não entregamos nesse CEP.', 'frete');
  // a mais barata e a mais rápida bastam: uma lista comprida só atrapalha
  const rapida = opcoes.reduce((melhor, x) => (x.dias < melhor.dias ? x : melhor), opcoes[0]);
  return [...new Set([opcoes[0], rapida])].map(({ dias: _, ...envio }) => envio);
}

/** O endereço de um CEP, ou null se ele não existe. */
export async function enderecoDoCep(cep: string) {
  const resposta = await buscaFora(`https://viacep.com.br/ws/${cep}/json/`, {}, 4000).catch(() => null);
  const x = (await resposta?.json().catch(() => null)) as Record<string, string> | null;
  if (!resposta?.ok || !x || x.erro) return null;
  return { rua: x.logradouro ?? '', bairro: x.bairro ?? '', cidade: x.localidade ?? '', uf: x.uf ?? '' };
}
