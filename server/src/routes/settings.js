import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler } from '../errors.js';
import { parse, schemas } from '../validation.js';

const router = Router();

// Colunas editáveis (lista fixa: nunca vêm da requisição)
const FIELDS = [
  'car_value', 'depreciation_pct', 'days_off', 'km_per_day', 'ref_revenue', 'ref_fuel', 'ref_charge',
  'fuel_type', 'price_gas', 'price_ethanol', 'kml_gas', 'kml_ethanol', 'car_color', 'car_accessory',
];
const DEFAULTS = {
  car_value: 0, depreciation_pct: 10, days_off: [], km_per_day: 150, ref_revenue: 290, ref_fuel: 90, ref_charge: 0,
  fuel_type: 'gasolina', price_gas: 0, price_ethanol: 0, kml_gas: 0, kml_ethanol: 0,
  car_color: 'azul', car_accessory: 'nenhum',
};

// Configurações do motorista (valores padrão enquanto o usuário não salvar nada)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(`select ${FIELDS.join(', ')} from driver_settings where user_id = $1`, [req.userId]);
    res.json(rows[0] || DEFAULTS);
  })
);

router.put(
  '/',
  asyncHandler(async (req, res) => {
    const s = parse(schemas.settings, req.body);
    const { rows } = await query(
      `insert into driver_settings (user_id, ${FIELDS.join(', ')})
       values ($1, ${FIELDS.map((_, i) => `$${i + 2}`).join(', ')})
       on conflict (user_id) do update set
         ${FIELDS.map((f) => `${f} = excluded.${f}`).join(', ')}, updated_at = now()
       returning ${FIELDS.join(', ')}`,
      [req.userId, ...FIELDS.map((f) => s[f])]
    );
    res.json(rows[0]);
  })
);

export default router;
