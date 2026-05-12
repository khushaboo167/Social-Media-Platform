import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams, Link } from 'react-router-dom';
import {
  getCommunities,
  getCommunity,
  getPosts,
  getPost,
  login,
  signup,
  getMe,
  createCommunity,
  createPost,
  votePost,
  addComment,
} from './api.js';

const STORAGE_KEY = 'reddit_mvp_token';

function Header({ user, onLogout }) {
  return (
    <header className="site-header">
      <div className="brand">
        <Link to="/">Reddit Clone MVP</Link>
      </div>
      <nav className="site-nav">
        <Link to="/">Home</Link>
        <Link to="/new-community">Create Community</Link>
        <Link to="/submit">Create Post</Link>
      </nav>
      <div className="user-area">
        {user ? (
          <>
            <span>Hi, {user.username}</span>
            <button className="button small" onClick={onLogout}>
              Logout
            </button>
          </>
        ) : (
          <Link className="button" to="/auth">
            Login / Signup
          </Link>
        )}
      </div>
    </header>
  );
}

function PostCard({ post, onVote }) {
  return (
    <article className="post-card">
      <div className="post-votes">
        <button onClick={() => onVote(post.id, 1)}>▲</button>
        <span>{post.vote_count}</span>
        <button onClick={() => onVote(post.id, -1)}>▼</button>
      </div>
      <div className="post-body">
        <Link className="community-link" to={`/community/${post.community_slug}`}>
          r/{post.community}
        </Link>
        <Link className="post-title" to={`/post/${post.id}`}>
          {post.title}
        </Link>
        {post.body && <p>{post.body}</p>}
        {post.link_url && (
          <a href={post.link_url} target="_blank" rel="noreferrer" className="external-link">
            {post.link_url}
          </a>
        )}
        <div className="post-meta">
          <span>by {post.author}</span>
          <span>{new Date(post.created_at).toLocaleString()}</span>
        </div>
      </div>
    </article>
  );
}

function HomePage({ token, user, onVote, reload }) {
  const [communities, setCommunities] = useState([]);
  const [posts, setPosts] = useState([]);
  const [sort, setSort] = useState('latest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([getCommunities(), getPosts({ sort })])
      .then(([communityData, postData]) => {
        setCommunities(communityData.communities);
        setPosts(postData.posts);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [sort, reload]);

  return (
    <section className="page-container">
      <div className="hero-card">
        <div>
          <h1>Reddit Clone MVP</h1>
          <p>Browse communities, post content, vote on discussions, and comment in a lightweight Reddit-style app.</p>
        </div>
        {!user && (
          <Link className="button" to="/auth">
            Get started
          </Link>
        )}
      </div>

      <div className="grid-layout">
        <div className="main-panel">
          <div className="panel-header">
            <h2>Posts</h2>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="latest">Latest</option>
              <option value="popularity">Popular</option>
            </select>
          </div>

          {loading ? (
            <div className="loader">Loading posts...</div>
          ) : error ? (
            <div className="error-box">{error}</div>
          ) : posts.length === 0 ? (
            <p>No posts yet. Create one now.</p>
          ) : (
            posts.map((post) => <PostCard key={post.id} post={post} onVote={onVote} />)
          )}
        </div>

        <aside className="sidebar-panel">
          <h3>Top communities</h3>
          <ul className="community-list">
            {communities.map((community) => (
              <li key={community.id}>
                <Link to={`/community/${community.slug}`}>r/{community.name}</Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}

function CommunityPage({ token, onVote, reload }) {
  const { slug } = useParams();
  const [community, setCommunity] = useState(null);
  const [posts, setPosts] = useState([]);
  const [sort, setSort] = useState('latest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    getCommunity(slug, sort)
      .then((data) => {
        setCommunity(data.community);
        setPosts(data.posts);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug, sort, reload]);

  return (
    <section className="page-container">
      <div className="panel-header">
        <div>
          <h2>{community ? `r/${community.name}` : 'Community'}</h2>
          {community && <p>{community.description}</p>}
        </div>
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="latest">Latest</option>
          <option value="popularity">Popular</option>
        </select>
      </div>

      {loading ? (
        <div className="loader">Loading community...</div>
      ) : error ? (
        <div className="error-box">{error}</div>
      ) : posts.length === 0 ? (
        <p>No posts yet in this community.</p>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} onVote={onVote} />)
      )}
    </section>
  );
}

function PostDetailPage({ token, onComment }) {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    setLoading(true);
    getPost(id)
      .then((data) => {
        setPost(data.post);
        setComments(data.comments);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const submitComment = async (event) => {
    event.preventDefault();
    if (!token) {
      setDetailError('You must log in to comment.');
      return;
    }

    try {
      const result = await addComment(token, id, commentText);
      setComments((prev) => [...prev, result.comment]);
      setCommentText('');
      setDetailError('');
    } catch (err) {
      setDetailError(err.message);
    }
  };

  return (
    <section className="page-container">
      {loading ? (
        <div className="loader">Loading post...</div>
      ) : error ? (
        <div className="error-box">{error}</div>
      ) : (
        <article className="detail-card">
          <div className="detail-header">
            <Link className="community-link" to={`/community/${post.community_slug}`}>
              r/{post.community}
            </Link>
            <h2>{post.title}</h2>
            <p>{post.body}</p>
            {post.link_url && (
              <a href={post.link_url} target="_blank" rel="noreferrer" className="external-link">
                {post.link_url}
              </a>
            )}
            <div className="post-meta">
              <span>by {post.author}</span>
              <span>{new Date(post.created_at).toLocaleString()}</span>
              <span>Votes: {post.vote_count}</span>
            </div>
          </div>

          <section className="comments-section">
            <h3>Comments</h3>
            {comments.length === 0 ? <p>No comments yet.</p> : null}
            <ul className="comment-list">
              {comments.map((comment) => (
                <li key={comment.id}>
                  <div className="comment-author">{comment.author}</div>
                  <p>{comment.body}</p>
                  <div className="comment-time">{new Date(comment.created_at).toLocaleString()}</div>
                </li>
              ))}
            </ul>

            <form className="comment-form" onSubmit={submitComment}>
              <textarea
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Write a comment"
                rows="4"
              />
              <button className="button" type="submit">
                Add Comment
              </button>
            </form>
            {detailError && <div className="error-box">{detailError}</div>}
          </section>
        </article>
      )}
    </section>
  );
}

function AuthPage({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = mode === 'login' ? await login(username, password) : await signup(username, password);
      onAuth(result.token, result.user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="auth-panel page-container">
      <div className="auth-card">
        <h2>{mode === 'login' ? 'Log in' : 'Sign up'}</h2>
        <form onSubmit={submit}>
          <label>
            Username
            <input value={username} onChange={(event) => setUsername(event.target.value)} />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <button className="button" type="submit">
            {mode === 'login' ? 'Login' : 'Create account'}
          </button>
        </form>
        <button className="button secondary" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'Need an account?' : 'Already have an account?'}
        </button>
        {error && <div className="error-box">{error}</div>}
      </div>
    </section>
  );
}

function NewCommunityPage({ token }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    if (!token) {
      setError('You must log in to create a community.');
      return;
    }

    try {
      const result = await createCommunity(token, name, description);
      navigate(`/community/${result.community.slug}`);
    } catch (err) {
      setError(err.message);
      setMessage('');
    }
  };

  return (
    <section className="page-container auth-panel">
      <div className="auth-card">
        <h2>Create a community</h2>
        <form onSubmit={submit}>
          <label>
            Community name
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="learnprogramming" />
          </label>
          <label>
            Description
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          <button className="button" type="submit">
            Create community
          </button>
        </form>
        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}
      </div>
    </section>
  );
}

function SubmitPostPage({ token }) {
  const [communitySlug, setCommunitySlug] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    if (!token) {
      setError('You must log in to submit a post.');
      return;
    }

    try {
      const result = await createPost(token, communitySlug, title, body, '', linkUrl);
      navigate(`/post/${result.post.id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="page-container auth-panel">
      <div className="auth-card">
        <h2>Create a post</h2>
        <form onSubmit={submit}>
          <label>
            Community slug
            <input value={communitySlug} onChange={(event) => setCommunitySlug(event.target.value)} placeholder="webdev" />
          </label>
          <label>
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label>
            Body
            <textarea value={body} onChange={(event) => setBody(event.target.value)} rows="5" />
          </label>
          <label>
            Link (optional)
            <input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://example.com" />
          </label>
          <button className="button" type="submit">
            Submit post
          </button>
        </form>
        {error && <div className="error-box">{error}</div>}
      </div>
    </section>
  );
}

function App() {
  const [token, setToken] = useState(localStorage.getItem(STORAGE_KEY) || '');
  const [user, setUser] = useState(null);
  const [reload, setReload] = useState(false);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }

    getMe(token)
      .then((data) => setUser(data.user))
      .catch(() => {
        setToken('');
        localStorage.removeItem(STORAGE_KEY);
        setUser(null);
      });
  }, [token, reload]);

  const handleAuth = (newToken, userData) => {
    localStorage.setItem(STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setToken('');
    setUser(null);
  };

  const handleVote = async (postId, value) => {
    if (!token) {
      alert('Login to vote on posts');
      return;
    }
    try {
      await votePost(token, postId, value);
      setReload((current) => !current);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="app-shell">
      <Header user={user} onLogout={handleLogout} />
      <Routes>
        <Route path="/" element={<HomePage token={token} user={user} onVote={handleVote} reload={reload} />} />
        <Route path="/community/:slug" element={<CommunityPage token={token} onVote={handleVote} reload={reload} />} />
        <Route path="/post/:id" element={<PostDetailPage token={token} />} />
        <Route path="/auth" element={<AuthPage onAuth={handleAuth} />} />
        <Route path="/new-community" element={<NewCommunityPage token={token} />} />
        <Route path="/submit" element={<SubmitPostPage token={token} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default App;
