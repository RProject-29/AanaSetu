import express from 'express';
import { syncClientData } from '../controllers/syncController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', authenticateToken, syncClientData);

export default router;
