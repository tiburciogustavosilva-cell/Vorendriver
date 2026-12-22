export const CATEGORIES = [
  { name: 'Alimentação', icon: '🍽️' },
  { name: 'Mercado', icon: '🛒' },
  { name: 'Combustível', icon: '⛽' },
  { name: 'Transporte', icon: '🚗' },
  { name: 'Veículo', icon: '🚙' }, // parcela, aluguel ou seguro do carro
  { name: 'Manutenção', icon: '🔧' }, // pneu, óleo, freio (sai da reserva de manutenção)
  { name: 'Moradia', icon: '🏠' },
  { name: 'Contas', icon: '💡' },
  { name: 'Saúde', icon: '💊' },
  { name: 'Educação', icon: '📚' },
  { name: 'Lazer', icon: '🎉' },
  { name: 'Assinaturas', icon: '📺' },
  { name: 'Compras', icon: '🛍️' },
  { name: 'Outros', icon: '📦' },
];

export const INCOME_CATEGORIES = [
  { name: 'Uber', icon: '🚘' },
  { name: 'Salário', icon: '💼' },
  { name: 'Freelance', icon: '🧑‍💻' },
  { name: 'Vendas', icon: '🏷️' },
  { name: 'Investimentos', icon: '📈' },
  { name: 'Reembolso', icon: '↩️' },
  { name: 'Presente', icon: '🎁' },
  { name: 'Outros ganhos', icon: '💵' },
];

export const catIcon = (name) =>
  ([...CATEGORIES, ...INCOME_CATEGORIES].find((c) => c.name === name) || { icon: '📦' }).icon;
