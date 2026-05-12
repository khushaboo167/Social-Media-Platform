import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { createCommunity, getAllCommunities, getCommunityBySlug, getPosts } from '../db.js';

export const communitiesRouter = express.Router();

communitiesRouter.get('/', async (req, res) => {
  const communities = await getAllCommunities();
  res.json({ communities });
});

communitiesRouter.get('/:slug', async (req, res) => {
  const community = await getCommunityBySlug(req.params.slug);
  if (!community) {
    return res.status(404).json({ error: 'Community not found' });
  }

  const posts = await getPosts({ communitySlug: req.params.slug, sort: req.query.sort || 'latest' });
  res.json({ community, posts });
});

communitiesRouter.post('/', authMiddleware, async (req, res) => {
  const { name, description } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Community name is required' });
  }

  try {
    const community = await createCommunity(name, description || '', req.user.id);
    res.status(201).json({ community });
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Community name already exists' });
    }
    res.status(500).json({ error: 'Unable to create community' });
  }
});
