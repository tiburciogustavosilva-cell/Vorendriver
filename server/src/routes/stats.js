import { Router } from 'express';
import { asyncHandler } from '../errors.js';
import { userStats } from '../stats.js';

const router = Router();

// Sequência de dias com lançamento, recompensas do carrinho e resumo semanal
router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await userStats(req.userId));
  })
);

export default router;
