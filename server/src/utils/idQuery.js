import mongoose from 'mongoose';

/**
 * Builds a safe Mongoose filter for matching either custom string IDs (e.g. "dn-01", "vol-01")
 * or MongoDB ObjectIds without triggering CastErrors on non-ObjectId strings.
 */
export const buildIdFilter = (id, extraOrConditions = []) => {
  const orConditions = [{ id }, ...extraOrConditions];
  if (mongoose.Types.ObjectId.isValid(id)) {
    orConditions.unshift({ _id: id });
  }
  return { $or: orConditions };
};
