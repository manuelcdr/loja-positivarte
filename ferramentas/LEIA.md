# Ferramentas que geram as imagens

Estes scripts em Python **não rodam junto com o site**. Eles geraram as imagens de `public/` e só são
necessários para mudar o cenário, criar outro ou preparar uma arte nova. Ainda não passaram pela mesma
arrumação do site: estão como foram usados, com caminhos fixos (`../site/...`) que precisam ser ajustados.

## cenas/ (Blender, pelo pacote `bpy`)

| Arquivo | O que faz |
| --- | --- |
| `cenas.py` | Monta e renderiza a mesa, a parede, o kit e a caixa. 1 unidade = 1 dm |
| `enf.py` | Plantas, livros, os diferenciais (vinil, resina, camadas, relevo) e outros enfeites da galeria |
| `apoios.py`, `recorta-apoios.py` | A placa vista por trás, com os apoios ou com a fita, para explicar os suportes. Ainda sem uso no site |
| `artes-dos-diferenciais.py` | As artes impressas nas plaquinhas dos diferenciais. Roda antes do `enf.py` |
| `giro.py`, `prof.py` | Estante em vários ângulos, com o mapa de profundidade de cada um (uma placa) |
| `gkit.py`, `pkit.py` | O mesmo para o kit |
| `junta.py`, `exporta.py`, `expkit.py` | Recortam e gravam em `giro/` e `girok/`, com as medidas de `src/cena/giro.json` |
| `malha_mural.py` | As linhas da parede do mural, a partir de `src/cena/malha.json`. Este já roda da raiz do projeto |
| `reflexo.py` | A sala borrada que o acrílico espelhado reflete. Já roda da raiz do projeto |
| `vazia.py` | A parede sem os objetos |
| `mate.py`, `pos*.py` | Texturas, luz, máscaras e exportação para `public/cena` |

## artes/

| Arquivo | O que faz |
| --- | --- |
| `relevos.py`, `relevos2.py` | Separam o detalhe que vira relevo e geram `-b`, `-m`, `-s`, `-a` e `relevos.json` |
| `sup.py`, `supar.py` | Suportes de mesa e de parede |
| `acrilico.py` | A chapa de acrílico gravada da placa `deus`: arte sem as plantas e sem as faixas, gravação, corte e sombras (a do espelhado também). Parte de `originais/deus.webp`; `SEM_PLANTAS = False` volta a arte antiga. Já roda da raiz do projeto |
| `luz.py`, `acrilico_liso.py` | O Luz da placa `sorrir` em acrílico espelhado: `luz.py` redesenha a palavra em traços lisos (`luz.json`) e `acrilico_liso.py` gera corte, recorte e sombras. Já rodam da raiz do projeto |
| `acrilico_sonho.py` | A lua da placa `sonho` em acrílico prata, com as hachuras gravadas. Já roda da raiz do projeto |
| `acrilico_opcao.py` | Acrílico espelhado nas luas amarelas (dourado) e no infinito (opção), a partir do recorte em MDF. Já roda da raiz do projeto |
| `curvas.py` | Usado pelos quatro acima: transforma um recorte em poucas curvas longas |
| `vh.py`, `logo.py` | Verso das horizontais e o traço da marca |

## Peças novas

`pecas/cadastra.mjs` cadastra uma peça (ou o pacote baixado do painel) rodando `src/pecas/processa.ts` num navegador
sem tela. Como usar: `.claude/skills/cadastrar-peca/SKILL.md`. É o único daqui que mexe no catálogo do site.
`pecas/alisa.py` tira o serrilhado do contorno antes do cadastro. O padrão de cada material: `docs/materiais.md`.
`ia/meia.py` diminuiu pela metade a IA que escolhe o relevo na arte (`public/ia`). Só roda de novo se o modelo mudar.
