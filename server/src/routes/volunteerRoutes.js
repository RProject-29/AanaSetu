import express from 'express';
import {
  getVolunteers,
  updateVolunteerStatus,
  updateVolunteerProfile,
  toggleVolunteerAvailability,
  deleteVolunteer
} from '../controllers/volunteerController.js';
import { authenticateToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getVolunteers);
router.patch('/:id/status', authenticateToken, requireRole('ADMIN'), updateVolunteerStatus);
router.patch('/:id/profile', authenticateToken, requireRole('VOLUNTEER', 'ADMIN'), updateVolunteerProfile);
router.patch('/:id/availability', authenticateToken, requireRole('VOLUNTEER', 'ADMIN'), toggleVolunteerAvailability);
router.delete('/:id', authenticateToken, requireRole('ADMIN'), deleteVolunteer);

export default router;
