import mongoose from 'mongoose';

const DestinationSchema = new mongoose.Schema(
  {
    id: { type: String, index: true },
    name: { type: String, required: true },
    type: { type: String, default: 'Night Shelter & Community Kitchen' },
    zoneCategory: { type: String, enum: ['SHELTER', 'HOTSPOT'], default: 'SHELTER' },
    city: { type: String, default: '' },
    address: { type: String, required: true },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number }
    },
    estimatedPeopleCount: { type: Number, default: 50 },
    notes: { type: String, default: '' },
    contactPerson: { type: String, default: 'Admin Verified Zone' },
    contactPhone: { type: String, default: 'Admin Desk' },
    capacityMeals: { type: Number, default: 200 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const DestinationModel = mongoose.models.Destination || mongoose.model('Destination', DestinationSchema);
