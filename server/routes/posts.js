import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import {
  getCommunityBySlug,
  createPost,
  getPosts,
  getPostById,
  castVote,
  getCommentsByPost,
  addComment,
} from '../db.js';

export const postsRouter = express.Router();

postsRouter.get('/', async (req, res) => {
  const sort = req.query.sort === 'popularity' ? 'popularity' : 'latest';
  const community = req.query.community || null;
  const posts = await getPosts({ communitySlug: community, sort });
  res.json({ posts });
});

postsRouter.get('/:id', async (req, res) => {
  const post = await getPostById(req.params.id);
  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }
  const comments = await getCommentsByPost(req.params.id);
  res.json({ post, comments });
});

postsRouter.post('/', authMiddleware, async (req, res) => {
  const { communitySlug, title, body, imageUrl, linkUrl } = req.body;
  if (!communitySlug || !title) {
    return res.status(400).json({ error: 'Community and title are required' });
  }

  const community = await getCommunityBySlug(communitySlug);
  if (!community) {
    return res.status(404).json({ error: 'Community does not exist' });
  }

  const post = await createPost({
    communityId: community.id,
    authorId: req.user.id,
    title,
    body: body || '',
    imageUrl: imageUrl || '',
    linkUrl: linkUrl || '',
  });

  res.status(201).json({ post });
});

postsRouter.post('/:id/vote', authMiddleware, async (req, res) => {
  const value = Number(req.body.value);
  if (![1, -1].includes(value)) {
    return res.status(400).json({ error: 'Vote value must be 1 or -1' });
  }

  const post = await getPostById(req.params.id);
  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  const voteCount = await castVote(req.user.id, req.params.id, value);
  res.json({ postId: req.params.id, voteCount });
});

postsRouter.post('/:id/comment', authMiddleware, async (req, res) => {
  const { body } = req.body;
  if (!body) {
    return res.status(400).json({ error: 'Comment body is required' });
  }

  const post = await getPostById(req.params.id);
  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  const comment = await addComment(req.params.id, req.user.id, body);
  res.status(201).json({ comment });
});
