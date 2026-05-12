import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'data.db');
let db;

function slugify(text) {
  return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function initializeDatabase() {
  db = await open({ filename: dbPath, driver: sqlite3.Database });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS communities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      creator_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (creator_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      community_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT,
      image_url TEXT,
      link_url TEXT,
      vote_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (community_id) REFERENCES communities(id),
      FOREIGN KEY (author_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      post_id INTEGER NOT NULL,
      value INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (post_id) REFERENCES posts(id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  const communityCount = await db.get('SELECT COUNT(*) AS count FROM communities');
  if (!communityCount.count) {
    await db.run('INSERT INTO communities (name, slug, description) VALUES (?, ?, ?)',
      'learnprogramming', 'learnprogramming', 'A place to learn programming, share resources, and help each other.');
    await db.run('INSERT INTO communities (name, slug, description) VALUES (?, ?, ?)',
      'webdev', 'webdev', 'Frontend and backend web development discussions, tutorials, and project ideas.');
  }
}

async function createUser(username, passwordHash) {
  const info = await db.run('INSERT INTO users (username, password_hash) VALUES (?, ?)', username, passwordHash);
  return db.get('SELECT id, username, created_at FROM users WHERE id = ?', info.lastID);
}

async function getUserByUsername(username) {
  return db.get('SELECT * FROM users WHERE username = ?', username);
}

async function getUserById(id) {
  return db.get('SELECT id, username, created_at FROM users WHERE id = ?', id);
}

async function createCommunity(name, description, creatorId) {
  const slug = slugify(name);
  const info = await db.run(
    'INSERT INTO communities (name, slug, description, creator_id) VALUES (?, ?, ?, ?)',
    name,
    slug,
    description,
    creatorId
  );
  return db.get('SELECT id, name, slug, description, created_at FROM communities WHERE id = ?', info.lastID);
}

async function getAllCommunities() {
  return db.all('SELECT id, name, slug, description, created_at FROM communities ORDER BY created_at DESC');
}

async function getCommunityBySlug(slug) {
  return db.get('SELECT id, name, slug, description, created_at FROM communities WHERE slug = ?', slug);
}

async function getPosts({ communitySlug, sort }) {
  let query = `
    SELECT posts.id, posts.title, posts.body, posts.image_url, posts.link_url,
           posts.vote_count, posts.created_at,
           users.username AS author,
           communities.name AS community,
           communities.slug AS community_slug
    FROM posts
    JOIN users ON posts.author_id = users.id
    JOIN communities ON posts.community_id = communities.id
  `;

  const params = [];
  if (communitySlug) {
    query += ' WHERE communities.slug = ?';
    params.push(communitySlug);
  }

  if (sort === 'popularity') {
    query += ' ORDER BY posts.vote_count DESC, posts.created_at DESC';
  } else {
    query += ' ORDER BY posts.created_at DESC';
  }

  return db.all(query, ...params);
}

async function getPostById(id) {
  return db.get(`
    SELECT posts.id, posts.title, posts.body, posts.image_url, posts.link_url,
           posts.vote_count, posts.created_at,
           users.username AS author,
           communities.name AS community,
           communities.slug AS community_slug
    FROM posts
    JOIN users ON posts.author_id = users.id
    JOIN communities ON posts.community_id = communities.id
    WHERE posts.id = ?
  `, id);
}

async function createPost({ communityId, authorId, title, body, imageUrl, linkUrl }) {
  const info = await db.run(
    `INSERT INTO posts (community_id, author_id, title, body, image_url, link_url)
     VALUES (?, ?, ?, ?, ?, ?)`,
    communityId,
    authorId,
    title,
    body,
    imageUrl,
    linkUrl
  );
  return getPostById(info.lastID);
}

async function getVote(userId, postId) {
  return db.get('SELECT value FROM votes WHERE user_id = ? AND post_id = ?', userId, postId);
}

async function updateVote(postId) {
  const { total } = await db.get('SELECT IFNULL(SUM(value), 0) AS total FROM votes WHERE post_id = ?', postId);
  await db.run('UPDATE posts SET vote_count = ? WHERE id = ?', total, postId);
  return total;
}

async function castVote(userId, postId, value) {
  const existing = await getVote(userId, postId);
  if (existing && existing.value === value) {
    await db.run('DELETE FROM votes WHERE user_id = ? AND post_id = ?', userId, postId);
  } else if (existing) {
    await db.run('UPDATE votes SET value = ? WHERE user_id = ? AND post_id = ?', value, userId, postId);
  } else {
    await db.run('INSERT INTO votes (user_id, post_id, value) VALUES (?, ?, ?)', userId, postId, value);
  }
  return updateVote(postId);
}

async function getCommentsByPost(postId) {
  return db.all(`
    SELECT comments.id, comments.body, comments.created_at, users.username AS author
    FROM comments
    JOIN users ON comments.user_id = users.id
    WHERE comments.post_id = ?
    ORDER BY comments.created_at ASC
  `, postId);
}

async function addComment(postId, userId, body) {
  const info = await db.run('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)', postId, userId, body);
  return db.get('SELECT id, body, created_at FROM comments WHERE id = ?', info.lastID);
}

export {
  initializeDatabase,
  createUser,
  getUserByUsername,
  getUserById,
  createCommunity,
  getAllCommunities,
  getCommunityBySlug,
  getPosts,
  getPostById,
  createPost,
  castVote,
  getVote,
  getCommentsByPost,
  addComment,
};
