import { api } from '../../api/client.js';
import { CAR_ACCESSORIES, CAR_COLORS } from '../../lib/carState.js';
import { useToast } from '../../hooks/useToast.jsx';

// Cores e acessórios do carrinho, liberados pela maior sequência de dias com lançamento
export default function Customize({ settings, unlocked, best, nextTier, onSaved }) {
  const toast = useToast();
  const isOpen = (tier) => tier === 0 || unlocked.includes(tier);
  const choose = async (field, value) => {
    try {
      onSaved(await api.settings.save({ ...settings, [field]: value }));
    } catch (err) {
      toast('Erro ao salvar: ' + err.message, 'error');
    }
  };
  return (
    <div className="customize">
      <p className="small">
        Sua maior sequência: <strong>{best} {best === 1 ? 'dia' : 'dias'}</strong>.
        {nextTier ? ` Próxima recompensa com ${nextTier} dias seguidos.` : ' Você liberou tudo! 🏆'}
      </p>
      <div className="pick-row">
        {CAR_COLORS.map((c) => (
          <button
            key={c.id}
            className={`swatch-btn ${settings.car_color === c.id ? 'on' : ''}`}
            disabled={!isOpen(c.tier)}
            title={isOpen(c.tier) ? c.label : `Libera com ${c.tier} dias seguidos`}
            onClick={() => choose('car_color', c.id)}
          >
            <i style={{ background: c.hex }} />
            {c.label}
            {!isOpen(c.tier) && <small>🔒 {c.tier} dias</small>}
          </button>
        ))}
      </div>
      <div className="pick-row">
        {CAR_ACCESSORIES.map((a) => (
          <button
            key={a.id}
            className={`swatch-btn ${settings.car_accessory === a.id ? 'on' : ''}`}
            disabled={!isOpen(a.tier)}
            title={isOpen(a.tier) ? a.label : `Libera com ${a.tier} dias seguidos`}
            onClick={() => choose('car_accessory', a.id)}
          >
            {a.label}
            {!isOpen(a.tier) && <small>🔒 {a.tier} dias</small>}
          </button>
        ))}
      </div>
    </div>
  );
}
