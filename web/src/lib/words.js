import { catIcon } from './categories.js';

// Textos que mudam com a profissão e com o tipo de veículo (combustão ou elétrico). No banco nada muda: 'Uber' é a categoria interna do faturamento
// dos aplicativos para as duas profissões (é por ela que a meta e o lucro são calculados).
const WORDS = {
  motorista: {
    vehicle: 'carro',
    ofVehicle: 'do carro',
    yourVehicle: 'seu carro',
    theVehicle: 'o carro',
    myVehicle: 'Meu carro',
    vehicleIcon: 'car',
    buddy: 'carrinho',
    moods: { happy: 'Carrinho feliz', medium: 'Carrinho animado', tired: 'Carrinho cansado', resting: 'Carrinho descansando' },
    app: 'Uber',
    inApp: 'na Uber',
    ofApp: 'da Uber',
    trips: 'corridas',
    offApp: 'Corrida por fora',
    empty: 'sem passageiro',
    emptyShort: 'Sem pass.',
    maintExample: 'pneus de R$ 1.600 que duram 40.000 km custam R$ 0,04 por km',
    maintItems: 'Pneus, óleo, freio',
    electricMaintItems: 'Pneus, freios, suspensão',
    maintCost: '1600',
    maintKm: '40000',
    label: (name) => name,
    icon: catIcon,
  },
  motoboy: {
    vehicle: 'moto',
    ofVehicle: 'da moto',
    yourVehicle: 'sua moto',
    theVehicle: 'a moto',
    myVehicle: 'Minha moto',
    vehicleIcon: 'moto',
    buddy: 'moto',
    moods: { happy: 'Moto feliz', medium: 'Moto animada', tired: 'Moto cansada', resting: 'Moto descansando' },
    app: 'Entregas',
    inApp: 'de entregas',
    ofApp: 'de entregas',
    trips: 'entregas',
    offApp: 'Entrega por fora',
    empty: 'sem pedido',
    emptyShort: 'Sem pedido',
    maintExample: 'um pneu de R$ 300 que dura 10.000 km custa R$ 0,03 por km',
    maintItems: 'Pneu, óleo, relação',
    electricMaintItems: 'Pneu, freio, bateria',
    maintCost: '300',
    maintKm: '10000',
    // Categoria ou descrição criada pelo app
    label: (name) => ({ Uber: 'Entregas', 'Combustível Uber': 'Combustível das entregas', 'Recarga Uber': 'Recarga das entregas' })[name] || name,
    icon: (name) => (name === 'Uber' ? 'moto' : catIcon(name)),
  },
};

// fuel é também o nome da categoria do gasto
const COMBUSTION = { electric: false, fuel: 'Combustível', theFuel: 'o combustível', energy: 'Gasolina', maintExpense: 'troca de óleo' };
const ELECTRIC = { electric: true, fuel: 'Recarga', theFuel: 'a recarga', energy: 'Recarga', maintExpense: 'troca de pneu' };

const withEnergy = (base) => ({
  combustion: { ...base, ...COMBUSTION },
  electric: { ...base, ...ELECTRIC, maintItems: base.electricMaintItems },
});
// Montado uma vez só: o mesmo objeto a cada render
const ALL = { motorista: withEnergy(WORDS.motorista), motoboy: withEnergy(WORDS.motoboy) };
export const wordsFor = (profession, electric) => (ALL[profession] || ALL.motorista)[electric ? 'electric' : 'combustion'];
