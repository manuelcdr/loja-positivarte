import { acabamentoNaPeca } from '../dados/acabamentos';
import { RELEVOS } from '../dados/relevos';
import { placasDoItem } from './producao';
import type { Acabamento, Escolha, Material, Relevo } from '../tipos';

// Faltar um material só mexe no que a loja oferece. O cadastro da peça fica inteiro: os pedidos já feitos
// continuam aparecendo para a oficina no material em que foram comprados.

/** O que a oficina precisa ter para fazer este relevo. undefined = MDF, que sempre tem. */
export function materialDo(relevo: Relevo, acabamento?: Acabamento): Material | undefined {
  if (acabamento == 'mdf') return undefined;
  // o adesivado é o acrílico transparente com a arte colada por cima
  if (acabamento == 'adesivado') return 'transparente';
  return acabamento ?? (relevo.material == 'fina' ? 'acetato' : undefined);
}

/** O relevo que a loja oferece, tendo ou não o material hoje. */
export const aprovado = (relevo?: Relevo) => (relevo?.emEspera ? undefined : relevo);

/** O relevo só com os acabamentos que dá para fazer agora, ou undefined se nenhum dá. */
export function relevoDisponivel(relevo: Relevo | undefined, emFalta: readonly Material[]) {
  if (!relevo || relevo.emEspera) return undefined;
  if (!emFalta.length) return relevo;
  const tem = (acabamento?: Acabamento) => {
    const material = materialDo(relevo, acabamento);
    return !material || !emFalta.includes(material);
  };
  if (!relevo.acabamentos) return tem() ? relevo : undefined;
  const acabamentos = relevo.acabamentos.filter(tem);
  if (acabamentos.length == relevo.acabamentos.length) return relevo;
  return acabamentos.length ? { ...relevo, acabamentos } : undefined;
}

/** O material que falta para fazer este item como ele foi escolhido. */
export const faltaNoItem = (item: Escolha, emFalta: readonly Material[]) =>
  !item.efeito3d
    ? undefined
    : placasDoItem(item)
        .map(({ id, acabamento }) => RELEVOS[id] && materialDo(RELEVOS[id], acabamento))
        .find((material) => material && emFalta.includes(material));

/** A escolha com o que existe agora: troca o acabamento que falta pelo seguinte da peça, ou desliga o efeito 3D. */
export function ajustaAosMateriais<T extends Escolha>(escolha: T, emFalta: readonly Material[]): T {
  // no kit não se escolhe acabamento: ou dá para fazer todas as placas, ou o efeito não vai
  if (escolha.kit) return faltaNoItem(escolha, emFalta) ? { ...escolha, efeito3d: false } : escolha;
  const relevo = relevoDisponivel(RELEVOS[escolha.id], emFalta);
  if (!relevo) return escolha.efeito3d ? { ...escolha, efeito3d: false } : escolha;
  if (!emFalta.length) return escolha;
  return { ...escolha, acabamento: acabamentoNaPeca(relevo, escolha.acabamento) };
}

/** O que muda na loja sem este material: quem fica sem efeito 3D e quem só perde uma opção. */
export function semOMaterial(material: Material, ids: readonly string[]) {
  const usam = ids.filter((id) => {
    const relevo = RELEVOS[id];
    return relevo && (relevo.acabamentos ?? [undefined]).some((a) => materialDo(relevo, a) == material);
  });
  const semEfeito = usam.filter((id) => !relevoDisponivel(RELEVOS[id], [material]));
  return { usam, semEfeito, semOpcao: usam.filter((id) => !semEfeito.includes(id)) };
}
