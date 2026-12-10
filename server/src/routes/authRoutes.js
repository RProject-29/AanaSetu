import express from 'express';
import {
  registerDonor,
  loginDonor,
  verifyDonorPassword,
  updateDonorProfile,
  registerVolunteer,
  loginVolunteer,
  loginAdmin,
  getCurrentSession,
  getDonors
} from '../controllers/authController.js';
import { authenticateToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register-donor', registerDonor);
router.post('/login-donor', loginDonor);
router.post('/verify-donor-password', authenticateToken, requireRole('DONOR', 'ADMIN'), verifyDonorPassword);
router.patch('/donor-profile/:id', authenticateToken, requireRole('DONOR', 'ADMIN'), updateDonorProfile);
router.post('/register-volunteer', registerVolunteer);
router.post('/login-volunteer', loginVolunteer);
router.post('/login-admin', loginAdmin);
router.get('/me', authenticateToken, getCurrentSession);
router.get('/donors', authenticateToken, requireRole('ADMIN'), getDonors);

export default router;
