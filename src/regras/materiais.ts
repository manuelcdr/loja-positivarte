import { RELEVOS } from '../dados/relevos';
import { acabamentoDoPedido, feitoDe, jeitosDe, relevoOferecido } from './relevo';
import type { Acabamento, Ajustes, Escolha, Material, Relevo } from '../tipos';
import { kitDe } from '../dados/kits';

// Faltar um material, ou desmarcar uma opção no painel, só mexe no que a loja oferece. O cadastro da peça fica
// inteiro: os pedidos já feitos continuam aparecendo para a oficina no material em que foram comprados.

/** O que decide o que a loja oferece. */
export type Ofertas = Pick<Ajustes, 'emFalta' | 'relevos'>;

/** O que a oficina precisa ter para fazer assim. undefined = MDF, que sempre tem. */
export const materialDo = (acabamento: Acabamento): Material | undefined =>
  // o adesivado é o acrílico transparente com a arte colada por cima
  acabamento == 'mdf' ? undefined : acabamento == 'adesivado' ? 'transparente' : acabamento;

const temMaterial = (acabamento: Acabamento, emFalta: readonly Material[]) =>
  !emFalta.includes(materialDo(acabamento)!);

/** O relevo só com os acabamentos que dá para fazer agora, ou undefined se nenhum dá. */
export function relevoDisponivel(relevo: Relevo | undefined, emFalta: readonly Material[]) {
  if (!relevo) return undefined;
  const jeitos = jeitosDe(relevo);
  const acabamentos = jeitos.filter((a) => temMaterial(a, emFalta));
  if (acabamentos.length == jeitos.length) return relevo;
  return acabamentos.length ? { ...relevo, acabamentos } : undefined;
}

/** O relevo que a loja oferece agora: aprovado, com as opções do painel e o material que tem. */
export const relevoDaLoja = (id: string, { emFalta, relevos }: Ofertas) =>
  relevoDisponivel(relevoOferecido(RELEVOS[id], relevos[id]), emFalta);

/** O efeito 3D foi escolhido de um jeito que a loja não oferece agora: acabou, saiu ou não foi aprovado. */
export function faltaNoItem(item: Escolha, ofertas: Ofertas) {
  if (!item.efeito3d) return false;
  // no kit não se escolhe: cada relevo vai como foi cadastrado, ou o efeito não vai em nenhum
  if (item.kit)
    return kitDe(item.kit).artes.some(
      (id) =>
        !relevoOferecido(RELEVOS[id], ofertas.relevos[id]) ||
        !temMaterial(feitoDe(RELEVOS[id]), ofertas.emFalta),
    );
  const relevo = relevoDaLoja(item.id, ofertas);
  return !relevo || !jeitosDe(relevo).includes(acabamentoDoPedido(RELEVOS[item.id], item.acabamento));
}

/** A escolha com o que existe agora: troca o acabamento que falta pelo primeiro da peça, ou desliga o efeito 3D. */
export function ajustaAosMateriais<T extends Escolha>(escolha: T, ofertas: Ofertas): T {
  if (escolha.kit) return faltaNoItem(escolha, ofertas) ? { ...escolha, efeito3d: false } : escolha;
  const relevo = relevoDaLoja(escolha.id, ofertas);
  if (!relevo) return escolha.efeito3d ? { ...escolha, efeito3d: false } : escolha;
  const jeitos = jeitosDe(relevo);
  return { ...escolha, acabamento: jeitos.find((a) => a == escolha.acabamento) ?? jeitos[0] };
}

/** O que muda na loja sem este material: quem fica sem efeito 3D e quem só perde uma opção. */
export function semOMaterial(material: Material, ids: readonly string[], relevos: Ajustes['relevos']) {
  const oferecido = (id: string) => relevoOferecido(RELEVOS[id], relevos[id]);
  const usam = ids.filter((id) => {
    const relevo = oferecido(id);
    return relevo && jeitosDe(relevo).some((a) => materialDo(a) == material);
  });
  const semEfeito = usam.filter((id) => !relevoDisponivel(oferecido(id), [material]));
  return { usam, semEfeito, semOpcao: usam.filter((id) => !semEfeito.includes(id)) };
}
