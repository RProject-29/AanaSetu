import express from 'express';
import {
  getDestinations,
  addDestination,
  updateDestination,
  deleteDestination
} from '../controllers/destinationController.js';
import { authenticateToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getDestinations);
router.post('/', authenticateToken, requireRole('ADMIN'), addDestination);
router.patch('/:id', authenticateToken, requireRole('ADMIN'), updateDestination);
router.delete('/:id', authenticateToken, requireRole('ADMIN'), deleteDestination);

export default router;
