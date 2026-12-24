// icon: nome do ícone em nav/Icon.jsx (só texto: o servidor também usa arquivos de lib/)
export const CATEGORIES = [
  { name: 'Alimentação', icon: 'food' },
  { name: 'Mercado', icon: 'cart' },
  { name: 'Combustível', icon: 'fuel' },
  { name: 'Recarga', icon: 'charge' }, // energia do carro ou da moto elétrica
  { name: 'Transporte', icon: 'bus' },
  { name: 'Veículo', icon: 'car' }, // parcela, aluguel ou seguro do carro
  { name: 'Manutenção', icon: 'wrench' }, // pneu, óleo, freio (sai da reserva de manutenção)
  { name: 'Moradia', icon: 'house' },
  { name: 'Contas', icon: 'bulb' },
  { name: 'Saúde', icon: 'health' },
  { name: 'Educação', icon: 'study' },
  { name: 'Lazer', icon: 'party' },
  { name: 'Assinaturas', icon: 'tv' },
  { name: 'Compras', icon: 'bag' },
  { name: 'Outros', icon: 'box' },
];

export const INCOME_CATEGORIES = [
  { name: 'Uber', icon: 'wheel' },
  { name: 'Salário', icon: 'work' },
  { name: 'Freelance', icon: 'laptop' },
  { name: 'Vendas', icon: 'tag' },
  { name: 'Investimentos', icon: 'chart' },
  { name: 'Reembolso', icon: 'refund' },
  { name: 'Presente', icon: 'gift' },
  { name: 'Outros ganhos', icon: 'coins' },
];

export const catIcon = (name) =>
  ([...CATEGORIES, ...INCOME_CATEGORIES].find((c) => c.name === name) || { icon: 'box' }).icon;
