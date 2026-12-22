import { api } from '../../api/client.js';
import { CAR_ACCESSORIES, CAR_COLORS } from '../../lib/carState.js';
import { useWords } from '../../hooks/useAuth.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import Icon from '../../nav/Icon.jsx';
import Vehicle from './Vehicle.jsx';

// Cores e acessórios, liberados pela maior sequência de dias com lançamento
export default function Customize({ settings, unlocked, best, nextTier, onSaved }) {
  const toast = useToast();
  const w = useWords();
  const moto = w.vehicle === 'moto';
  const isOpen = (tier) => tier === 0 || unlocked.includes(tier);
  const choose = async (field, value) => {
    const before = settings;
    onSaved({ ...settings, [field]: value }); // a prévia muda na hora
    try {
      onSaved(await api.settings.save({ ...settings, [field]: value }));
    } catch (err) {
      onSaved(before);
      toast('Erro ao salvar: ' + err.message, 'error');
    }
  };
  const lock = (tier) =>
    !isOpen(tier) && (
      <small>
        <Icon name="lock" size={14} weight="fill" /> {tier} dias
      </small>
    );

  return (
    <div className="customize">
      <section className="tile preview">
        <Vehicle state="happy" color={settings.car_color} accessory={settings.car_accessory} moto={moto} title={`Prévia: ${w.buddy}`} />
      </section>
      <section className="tile stack">
        <h2 className="tile-title">Cor</h2>
        <div className="picks">
          {CAR_COLORS.map((c) => (
            <button key={c.id} type="button" className={settings.car_color === c.id ? 'on' : ''} aria-pressed={settings.car_color === c.id} disabled={!isOpen(c.tier)} onClick={() => choose('car_color', c.id)}>
              <i style={{ background: c.hex }} />
              <span>{c.label}</span>
              {lock(c.tier)}
            </button>
          ))}
        </div>
        <h2 className="tile-title">Acessório</h2>
        <div className="picks wide">
          {CAR_ACCESSORIES.map((a) => (
            <button key={a.id} type="button" className={settings.car_accessory === a.id ? 'on' : ''} aria-pressed={settings.car_accessory === a.id} disabled={!isOpen(a.tier)} onClick={() => choose('car_accessory', a.id)}>
              <Vehicle scene={false} state="medium" color={settings.car_color} accessory={a.id} moto={moto} title="" className="still" />
              <span>{a.label}</span>
              {lock(a.tier)}
            </button>
          ))}
        </div>
        <p className="muted small">
          Sua maior sequência é de {best} {best === 1 ? 'dia' : 'dias'}.{' '}
          {nextTier ? `A próxima recompensa vem com ${nextTier} dias seguidos.` : 'Você liberou tudo!'}
        </p>
      </section>
    </div>
  );
}
