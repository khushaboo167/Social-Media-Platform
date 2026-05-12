const API_BASE = import.meta.env.DEV ? 'http://localhost:4000/api' : '/api';

function makeHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || 'Server error');
  }
  return payload;
}

export function signup(username, password) {
  return request('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
    headers: makeHeaders(),
  });
}

export function login(username, password) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
    headers: makeHeaders(),
  });
}

export function getMe(token) {
  return request('/auth/me', {
    headers: makeHeaders(token),
  });
}

export function getCommunities() {
  return request('/communities');
}

export function getCommunity(slug, sort = 'latest') {
  return request(`/communities/${slug}?sort=${sort}`);
}

export function createCommunity(token, name, description) {
  return request('/communities', {
    method: 'POST',
    headers: makeHeaders(token),
    body: JSON.stringify({ name, description }),
  });
}

export function getPosts({ community = '', sort = 'latest' } = {}) {
  const search = new URLSearchParams();
  if (community) search.set('community', community);
  if (sort) search.set('sort', sort);
  return request(`/posts?${search.toString()}`);
}

export function getPost(id) {
  return request(`/posts/${id}`);
}

export function createPost(token, communitySlug, title, body, imageUrl, linkUrl) {
  return request('/posts', {
    method: 'POST',
    headers: makeHeaders(token),
    body: JSON.stringify({ communitySlug, title, body, imageUrl, linkUrl }),
  });
}

export function votePost(token, id, value) {
  return request(`/posts/${id}/vote`, {
    method: 'POST',
    headers: makeHeaders(token),
    body: JSON.stringify({ value }),
  });
}

export function addComment(token, id, body) {
  return request(`/posts/${id}/comment`, {
    method: 'POST',
    headers: makeHeaders(token),
    body: JSON.stringify({ body }),
  });
}
