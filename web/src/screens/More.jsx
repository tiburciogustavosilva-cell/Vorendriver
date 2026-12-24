import { useAuth, useWords } from '../hooks/useAuth.jsx';
import { useData } from '../data/DataProvider.jsx';
import { useCar } from '../data/useCar.js';
import { WEEKDAYS } from '../lib/driver.js';
import { useNav } from '../nav/router.jsx';
import Icon, { IconTile } from '../nav/Icon.jsx';
import { VehicleSettings, WorkDays } from '../components/DriverSettings.jsx';
import PushSettings from '../components/home/PushSettings.jsx';
import Vehicle from '../components/home/Vehicle.jsx';
import Customize from '../components/home/Customize.jsx';
import { ProfessionPicker } from '../components/ProfessionScreen.jsx';
import RideQuote from '../components/RideQuote.jsx';
import SimulatorTab from '../components/SimulatorTab.jsx';
import { Skeleton } from '../ui/States.jsx';
import { SubscriptionSettings } from '../components/Subscription.jsx';

export const moreItems = (w) => [
  { id: 'por-fora', group: 'Trabalho', icon: 'path', label: w.offApp },
  { id: 'folgas', group: 'Trabalho', icon: 'calendar', label: 'Dias de trabalho e folgas' },
  { id: 'carro', group: 'Trabalho', icon: w.vehicle === 'moto' ? 'moto' : 'car', label: `${w.myVehicle} e manutenção` },
  { id: 'simulador', group: 'Trabalho', icon: 'calc', label: 'Simulador' },
  { id: 'avisos', group: 'App', icon: 'bell', label: 'Notificações' },
  { id: 'carrinho', group: 'App', icon: 'palette', label: `Personalizar ${w.buddy}` },
  { id: 'assinatura', group: 'App', icon: 'crown', label: 'Assinatura' },
  { id: 'conta', group: 'App', icon: 'user', label: 'Conta e sair' },
];

function Account() {
  const { user, logout } = useAuth();
  const { driver } = useData();
  return (
    <>
      <section className="tile stack">
        <h2 className="tile-title">Você trabalha como</h2>
        <ProfessionPicker onSaved={driver.reloadConfig} />
      </section>
      <section className="tile stack">
        <p className="label">Você entrou como</p>
        <strong className="email">{user?.email}</strong>
        <button type="button" className="btn ghost block" onClick={logout}>
          <Icon name="out" size={20} />
          Sair da conta
        </button>
      </section>
    </>
  );
}

/** O veículo como está agora e quanto falta para a próxima recompensa. Leva para Personalizar. */
function BuddyCard({ label, onClick }) {
  const { driver } = useData();
  const { settings, stats } = driver;
  const car = useCar();
  const w = useWords();
  const left = stats?.nextTier ? stats.nextTier - stats.streak.current : 0;
  return (
    <button type="button" className="tile buddy-card" onClick={onClick}>
      <Vehicle state={car?.state} color={settings.car_color} accessory={settings.car_accessory} moto={w.vehicle === 'moto'} scene={false} />
      <span className="buddy-text">
        <strong>{label}</strong>
        {stats && (
          <span>
            {left > 0
              ? `Mais ${left} ${left === 1 ? 'dia seguido libera' : 'dias seguidos liberam'} cor e acessório novos`
              : 'Todas as cores e acessórios liberados'}
          </span>
        )}
      </span>
      <Icon name="right" size={20} className="chev" />
    </button>
  );
}

/** Entrada de Mais: o veículo, as ferramentas de trabalho com a situação de cada uma e, por último, o que se usa pouco. */
function MoreHub({ items, open, openTutorial }) {
  const { driver } = useData();
  const { settings, maintItems } = driver;
  const w = useWords();
  const off = settings.days_off || [];
  const status = {
    'por-fora': 'Calcule o preço antes de aceitar',
    folgas: off.length ? `Folga: ${[...off].sort().map((d) => WEEKDAYS[d].slice(0, 3).toLowerCase()).join(', ')}` : 'Nenhuma folga marcada',
    carro: maintItems.length ? `${maintItems.length} ${maintItems.length === 1 ? 'item' : 'itens'} de manutenção` : 'Cadastre a manutenção',
    simulador: `${w.fuel}, folgas, aluguel`,
  };
  const row = (icon, label, onClick) => (
    <li key={label}>
      <button type="button" onClick={onClick}>
        <IconTile name={icon} />
        <span>{label}</span>
        <Icon name="right" size={20} className="chev" />
      </button>
    </li>
  );
  return (
    <div className="app-screen">
      <BuddyCard label={items.find((i) => i.id === 'carrinho').label} onClick={() => open('carrinho')} />
      <section>
        <h2 className="group-title">Trabalho</h2>
        <ul className="tool-grid" data-tour="ajustes">
          {items
            .filter((i) => i.group === 'Trabalho')
            .map((i) => (
              <li key={i.id}>
                <button type="button" className={`tool ${i.id === 'por-fora' ? 'main' : ''}`} onClick={() => open(i.id)}>
                  <Icon name={i.icon} size={28} weight="duotone" />
                  <span>
                    <strong>{i.label}</strong>
                    <small>{status[i.id]}</small>
                  </span>
                </button>
              </li>
            ))}
        </ul>
      </section>
      <section>
        <h2 className="group-title">App</h2>
        <ul className="menu-list tile">
          {items.filter((i) => i.group === 'App' && i.id !== 'carrinho').map((i) => row(i.icon, i.label, () => open(i.id)))}
          {row('help', 'Tutorial do app', openTutorial)}
        </ul>
      </section>
    </div>
  );
}

/** Mais: configurações e ferramentas. Cada item abre numa tela própria (o Voltar volta para a entrada). */
export default function More() {
  const { nav, go, openSheet } = useNav();
  const { driver, goal, goalInputs } = useData();
  const { settings, stats } = driver;
  const items = moreItems(useWords());
  const item = items.find((i) => i.id === nav.item);

  if (!item) return <MoreHub items={items} open={(id) => go({ tela: 'mais', item: id })} openTutorial={() => openSheet({ type: 'tutorial' })} />;

  return (
    <div className="app-screen">
      {item.id === 'folgas' && <WorkDays settings={settings} onSaved={driver.setSettings} />}
      {item.id === 'carro' && (
        <VehicleSettings settings={settings} maintItems={driver.maintItems} onSaved={driver.setSettings} onItemsChanged={driver.reloadConfig} />
      )}
      {item.id === 'por-fora' && <RideQuote />}
      {item.id === 'avisos' && <PushSettings hasLaunch={Boolean(stats?.hasLaunch)} onOpenDaysOff={() => go({ tela: 'mais', item: 'folgas' })} />}
      {item.id === 'carrinho' &&
        (stats ? (
          <Customize settings={settings} unlocked={stats.unlocked} best={stats.streak.best} nextTier={stats.nextTier} onSaved={driver.setSettings} />
        ) : (
          <Skeleton rows={2} tall />
        ))}
      {item.id === 'simulador' && (goal ? <SimulatorTab inputs={goalInputs} goal={goal} driver={driver} /> : <Skeleton rows={2} tall />)}
      {item.id === 'assinatura' && <SubscriptionSettings />}
      {item.id === 'conta' && <Account />}
    </div>
  );
}
