import express from 'express';
import {
  getNotifications,
  createNotification,
  markNotificationRead,
  markAllRead
} from '../controllers/notificationController.js';
import { authenticateToken, optionalAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', optionalAuth, getNotifications);
router.post('/', authenticateToken, createNotification);
router.patch('/read-all', authenticateToken, markAllRead);
router.patch('/:id/read', authenticateToken, markNotificationRead);

export default router;
