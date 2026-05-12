import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { authRouter } from './routes/auth.js';
import { communitiesRouter } from './routes/communities.js';
import { postsRouter } from './routes/posts.js';
import { initializeDatabase } from './db.js';

const app = express();
const PORT = process.env.PORT || 4000;

await initializeDatabase();

app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/communities', communitiesRouter);
app.use('/api/posts', postsRouter);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendPath = path.join(__dirname, '..', 'dist');

app.use(express.static(frontendPath));
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
