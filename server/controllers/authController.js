import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import * as v from '../utils/validators.js';
import * as h from '../utils/helpers.js';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

const userResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  token: signToken(user._id),
});

export const register = async (req, res, next) => {
  try {
    const { name, password } = req.body;
    const email = String(req.body.email || '').toLowerCase().trim();
    if (!v.isNonEmptyString(name)) {
      res.status(400);
      throw new Error('Name is required');
    }
    if (!v.isValidEmail(email) || !v.isStrongPassword(password)) {
      res.status(400);
      throw new Error(
        'A valid email and a strong password (8+ characters, an uppercase letter and a digit) are required'
      );
    }
    if (await User.findOne({ email })) {
      res.status(400);
      throw new Error('Email already registered');
    }
    const user = await User.create({ name: h.sanitizeText(name), email, password });
    res.status(201).json(userResponse(user));
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { password } = req.body;
    const email = String(req.body.email || '').toLowerCase().trim();
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }
    res.json(userResponse(user));
  } catch (error) {
    next(error);
  }
};

export const getMe = (req, res) => {
  res.json(h.omit(req.user.toObject(), ['__v']));
};
