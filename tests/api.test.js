const test = require('node:test');
const assert = require('node:assert/strict');
const { buildUrl, toArticle, fetchNews } = require('../js/api.js');

test('sections use headlines and searches use search', () => {
  const headlines = new URL(buildUrl({ category: 'world' }, 2, 'k&y'));
  assert.equal(headlines.pathname, '/api/v4/top-headlines');
  assert.equal(headlines.searchParams.get('category'), 'world');
  assert.equal(headlines.searchParams.get('page'), '2');
  assert.equal(headlines.searchParams.get('apikey'), 'k&y');
  const search = new URL(buildUrl({ query: 'rain & floods' }, 1, 'k'));
  assert.equal(search.pathname, '/api/v4/search');
  assert.equal(search.searchParams.get('q'), 'rain & floods');
});

test('drops links that are not http and survives missing fields', () => {
  const article = toArticle({ title: 'T', url: 'javascript:alert(1)', image: 'data:x', publishedAt: 'soon' });
  assert.deepEqual(article, {
    title: 'T', summary: '', url: '', image: '', source: 'Unknown source', published: null,
  });
});

test('names each failure', async (t) => {
  for (const [status, kind] of [[401, 'key'], [403, 'quota'], [429, 'busy'], [500, 'server']]) {
    t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status }));
    await assert.rejects(fetchNews({ category: 'world' }, 1, 'k'), { kind });
  }
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('network'); });
  await assert.rejects(fetchNews({ category: 'world' }, 1, 'k'), { kind: 'offline' });
});

test('offers more only after a full page', async (t) => {
  const reply = (count) => async () => Response.json({ articles: Array(count).fill({ title: 'T' }) });
  t.mock.method(globalThis, 'fetch', reply(9));
  assert.equal((await fetchNews({ category: 'world' }, 1, 'k')).hasMore, true);
  t.mock.method(globalThis, 'fetch', reply(3));
  assert.equal((await fetchNews({ category: 'world' }, 1, 'k')).hasMore, false);
});
