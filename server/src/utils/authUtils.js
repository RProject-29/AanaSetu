import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const getJwtSecret = () =>
  process.env.JWT_SECRET || 'annasetu_dev_jwt_secret_change_in_prod';

const getJwtExpiresIn = () =>
  process.env.JWT_EXPIRES_IN || '7d';

export const isBcryptHash = (value = '') =>
  typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);

export const hashPassword = async (plainPassword) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(String(plainPassword), salt);
};

export const comparePassword = async (plainPassword, storedPassword) => {
  if (!storedPassword) return false;
  if (isBcryptHash(storedPassword)) {
    return bcrypt.compare(String(plainPassword), storedPassword);
  }
  return String(plainPassword) === String(storedPassword);
};

export const sanitizeUser = (user) => {
  if (!user) return null;
  const plain = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete plain.password;
  return plain;
};

export const signToken = (user) => {
  const payload = {
    sub: user.id || String(user._id || ''),
    role: user.role || 'DONOR',
    name: user.name,
    username: user.username || ''
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresIn() });
};

export const verifyToken = (token) => jwt.verify(token, getJwtSecret());
