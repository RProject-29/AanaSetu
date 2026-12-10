import dns from 'node:dns';
import mongoose from 'mongoose';
import { fileDb } from '../data/fileDb.js';
import {
  INITIAL_DESTINATIONS,
  INITIAL_VOLUNTEERS,
  INITIAL_DONORS,
  INITIAL_DONATIONS,
  INITIAL_CORRIDORS
} from '../data/initialData.js';
import { UserModel } from '../models/User.js';
import { DestinationModel } from '../models/Destination.js';
import { DonationModel } from '../models/Donation.js';
import { CorridorModel } from '../models/Corridor.js';
import { hashPassword } from '../utils/authUtils.js';

let dbMode = 'FILE_DB'; // 'MONGODB' or 'FILE_DB'

const seedMongoIfEmpty = async () => {
  try {
    const [destCount, userCount, donationCount, corridorCount] = await Promise.all([
      DestinationModel.countDocuments(),
      UserModel.countDocuments(),
      DonationModel.countDocuments(),
      CorridorModel.countDocuments()
    ]);

    if (destCount === 0 && INITIAL_DESTINATIONS.length > 0) {
      await DestinationModel.insertMany(INITIAL_DESTINATIONS);
    }

    if (userCount === 0) {
      const volunteers = await Promise.all(
        INITIAL_VOLUNTEERS.map(async v => ({
          ...v,
          password: await hashPassword(v.password || 'aarav123'),
          role: 'VOLUNTEER'
        }))
      );
      const donors = await Promise.all(
        INITIAL_DONORS.map(async d => ({
          ...d,
          password: await hashPassword(d.password || 'rohit123'),
          role: 'DONOR'
        }))
      );
      if (volunteers.length + donors.length > 0) {
        await UserModel.insertMany([...volunteers, ...donors]);
      }
    }

    if (donationCount === 0 && INITIAL_DONATIONS.length > 0) {
      await DonationModel.insertMany(INITIAL_DONATIONS);
    }

    if (corridorCount === 0 && INITIAL_CORRIDORS.length > 0) {
      await CorridorModel.insertMany(INITIAL_CORRIDORS);
    }
  } catch (err) {
    console.warn('[Database] MongoDB seed check warning:', err.message);
  }
};

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (uri) {
    const maskedUri = uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
    console.log(`[Database] Attempting connection to MongoDB at: ${maskedUri}`);
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000
      });
      dbMode = 'MONGODB';
      await seedMongoIfEmpty();
      console.log('✓ [Database] Connected successfully to MongoDB!');
      return { mode: 'MONGODB', status: 'connected' };
    } catch (err) {
      if (uri.startsWith('mongodb+srv://') && /querySrv|ETIMEOUT|ENOTFOUND|ECONNREFUSED/i.test(err.message)) {
        try {
          dns.setServers(['8.8.8.8', '1.1.1.1']);
          await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 8000
          });
          dbMode = 'MONGODB';
          await seedMongoIfEmpty();
          console.log('✓ [Database] Connected successfully to MongoDB Atlas!');
          return { mode: 'MONGODB', status: 'connected' };
        } catch (retryErr) {
          console.warn(`[Database] MongoDB connection failed (${retryErr.message}).`);
        }
      } else {
        console.warn(`[Database] MongoDB connection failed (${err.message}).`);
      }
      console.warn('[Database] Seamlessly falling back to embedded persistent database (server/data/store.json).');
    }
  }

  // Fallback to FileDB
  fileDb.init();
  dbMode = 'FILE_DB';
  console.log('✓ [Database] Persistent local database store initialized and ready!');
  return { mode: 'FILE_DB', status: 'active', path: 'server/data/store.json' };
};

export const getDBMode = () => dbMode;
