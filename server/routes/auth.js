import express from 'express';
import bcrypt from 'bcryptjs';
import { createUser, getUserByUsername, getUserById } from '../db.js';
import { authMiddleware, generateToken } from '../middleware/auth.js';

export const authRouter = express.Router();

authRouter.post('/signup', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const existing = await getUserByUsername(username.toLowerCase());
  if (existing) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await createUser(username.toLowerCase(), passwordHash);
  const token = generateToken(user);
  res.json({ user, token });
});

authRouter.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = await getUserByUsername(username.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'Incorrect username or password' });
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    return res.status(401).json({ error: 'Incorrect username or password' });
  }

  const payload = { id: user.id, username: user.username };
  const token = generateToken(payload);
  res.json({ user: { id: user.id, username: user.username, created_at: user.created_at }, token });
});

authRouter.get('/me', authMiddleware, async (req, res) => {
  const user = await getUserById(req.user.id);
  res.json({ user });
});
