import express from 'express';
import {
  getCorridors,
  updateCorridorTraffic,
  rerouteMission,
  broadcastAdvisory
} from '../controllers/corridorController.js';
import { authenticateToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getCorridors);
router.patch('/:id/traffic', authenticateToken, requireRole('ADMIN'), updateCorridorTraffic);
router.post('/reroute', authenticateToken, requireRole('ADMIN'), rerouteMission);
router.post('/broadcast', authenticateToken, requireRole('ADMIN'), broadcastAdvisory);

export default router;
