import { acabamentoDe } from '../dados/acabamentos';
import { arteDe } from '../dados/artes';
import { kitDe } from '../dados/kits';
import { PLACAS_COM_ARQUIVOS } from '../dados/moldes';
import { RELEVOS } from '../dados/relevos';
import { lugarDoRelevo } from '../producao/relevo-mdf';
import { acabamentoDoPedido, impresso } from './relevo';
import type { Escolha } from '../tipos';

export type IdDoArquivo =
  'impressao' | 'relevoImpresso' | 'frente' | 'relevoCorte' | 'relevo' | 'miolo' | 'verso' | 'suportes';

/** As conferidas uma a uma, e as cadastradas pelo painel em pé: as deitadas esperam os moldes. */
export const temArquivos = (id: string) => {
  const arte = arteDe(id);
  return PLACAS_COM_ARQUIVOS.includes(id) || (!!arte.cadastrada && !arte.deitada);
};

export interface ArquivoDeProducao {
  id: IdDoArquivo;
  nome: string;
  detalhe: string;
}

/** As placas de um item, cada uma com a frase dela e de que é o relevo. */
export function placasDoItem(item: Escolha) {
  return (item.kit ? kitDe(item.kit).artes : [item.id]).map((id) => ({
    id,
    frase: item.comFrase ? ((item.kit ? item.frases?.[id] : item.frase) ?? '').trim() : '',
    /** undefined = sem relevo */
    acabamento:
      item.efeito3d && RELEVOS[id]
        ? acabamentoDoPedido(RELEVOS[id], item.kit ? undefined : item.acabamento)
        : undefined,
  }));
}

/**
 * O que a oficina precisa para fazer cada placa. O relevo em MDF é impresso e cortado junto com a frente;
 * o de acrílico e o de acetato são outro material, então têm arquivos só deles. O acrílico adesivado segue o
 * caminho do impresso (folha e corte com as mesmas linhas guias), e não o do gravado.
 */
export function arquivosDoItem(item: Escolha) {
  return placasDoItem(item).map(({ id, frase, acabamento }) => {
    const relevo = item.efeito3d ? RELEVOS[id] : undefined;
    const adesivado = acabamento == 'adesivado';
    const soCorte = !!acabamento && !impresso(acabamento);
    const fina = acabamento == 'acetato';
    const arquivos: ArquivoDeProducao[] = [
      {
        id: 'impressao',
        nome: 'Impressão A4',
        detalhe:
          (relevo
            ? soCorte
              ? 'Imagem da frente, sem o detalhe em relevo'
              : 'Imagem da frente e o relevo'
            : 'Imagem da frente') + ', com linhas guias',
      },
      {
        id: 'frente',
        nome: 'Corte da frente',
        detalhe: `MDF 3 mm${relevo && !soCorte ? ', com o relevo junto' : ''}, com as mesmas linhas guias`,
      },
    ];
    // o detalhe de outro material, ou grande demais para dividir a folha com a placa, ganha a folha e o corte dele
    if (relevo && !soCorte && relevo.contorno && !lugarDoRelevo(relevo, acabamento).junto) {
      arquivos.splice(1, 0, {
        id: 'relevoImpresso',
        nome: 'Impressão do relevo',
        detalhe:
          (relevo.dobra ? 'A peça aberta numa folha A4 só dela, ' : 'O detalhe numa folha A4 só dele, ') +
          (fina ? 'para adesivar no acetato, ' : adesivado ? 'para adesivar no acrílico, ' : '') +
          'com linhas guias',
      });
      arquivos.push({
        id: 'relevoCorte',
        nome: 'Corte do relevo',
        detalhe:
          (fina ? 'Acetato, menos de 1 mm' : adesivado ? 'Acrílico transparente 3 mm' : 'MDF 3 mm') +
          ', com as mesmas linhas guias',
      });
      arquivos[0].detalhe = 'Imagem da frente, sem o detalhe em relevo, com linhas guias';
      arquivos[2].detalhe = 'MDF 3 mm, com as mesmas linhas guias';
    }
    if (relevo && soCorte)
      arquivos.push({
        id: 'relevo',
        nome: 'Relevo em acrílico',
        detalhe: `${acabamentoDe(acabamento).nome}, ${relevo.gravado ? 'corte e gravação' : 'só corte'}, visto de frente`,
      });
    if (item.versao == 'par')
      arquivos.push(
        { id: 'miolo', nome: 'Corte do miolo', detalhe: 'MDF 3 mm' },
        {
          id: 'verso',
          nome: 'Verso',
          detalhe: `MDF 3 mm, corte e gravação da marca${frase ? ' e da frase' : ''}`,
        },
        { id: 'suportes', nome: 'Suportes', detalhe: 'De mesa e de parede, MDF 6 mm' },
      );
    return { id, arquivos };
  });
}
