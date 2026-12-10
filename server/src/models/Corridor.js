import mongoose from 'mongoose';

const CorridorSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    city: { type: String, index: true },
    name: { type: String, required: true },
    shortName: { type: String },
    lengthKm: { type: Number },
    trafficLevel: {
      type: String,
      enum: ['LOW', 'MODERATE', 'HIGH'],
      default: 'LOW'
    },
    trafficStatusText: { type: String },
    typicalDelayMins: { type: Number, default: 5 },
    keyWaypoints: [{ type: String }],
    recommendedTransport: { type: String },
    transportReason: { type: String },
    bypassRouteName: { type: String },
    assignedVolunteerNames: [{ type: String }],
    hotspotInfo: { type: String },
    searchKeywords: [{ type: String }]
  },
  { timestamps: true }
);

export const CorridorModel = mongoose.models.Corridor || mongoose.model('Corridor', CorridorSchema);
