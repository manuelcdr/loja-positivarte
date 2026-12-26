/** Preços e prazos de exemplo, até o frete de verdade existir. Em reais. */
export const ENVIOS = [
  { id: 'economico', nome: 'Econômico', prazo: '6 a 9 dias úteis depois de postado', preco: 18 },
  { id: 'rapido', nome: 'Rápido', prazo: '2 a 4 dias úteis depois de postado', preco: 32 },
];

export const envioDe = (id: string) => ENVIOS.find((x) => x.id == id) ?? ENVIOS[0];
