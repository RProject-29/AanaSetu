import express from 'express';
import {
  getDonations,
  getDonationById,
  createDonation,
  updateDonationStatus
} from '../controllers/donationController.js';
import { authenticateToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getDonations);
router.post('/', authenticateToken, requireRole('DONOR', 'ADMIN'), createDonation);
router.get('/:id', getDonationById);
router.patch('/:id/status', authenticateToken, requireRole('DONOR', 'VOLUNTEER', 'ADMIN'), updateDonationStatus);

export default router;
