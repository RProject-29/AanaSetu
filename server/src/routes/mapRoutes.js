import express from 'express';
import {
  geocodeAddress,
  suggestPlaces,
  reverseGeocode,
  getLiveRoute,
  postLiveLocation,
  fetchLiveLocations
} from '../controllers/mapController.js';
import { authenticateToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/geocode', geocodeAddress);
router.get('/suggest', suggestPlaces);
router.get('/reverse', reverseGeocode);
router.get('/route', getLiveRoute);
router.get('/live-locations', fetchLiveLocations);
router.post('/live-location', authenticateToken, requireRole('VOLUNTEER', 'ADMIN'), postLiveLocation);

export default router;
