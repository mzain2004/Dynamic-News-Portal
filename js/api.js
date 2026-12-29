// Talks to GNews. Every failure becomes a NewsError, so the page can say what to do about it.
(function (root) {
  const BASE_URL = 'https://gnews.io/api/v4';
  const PAGE_SIZE = 9;

  class NewsError extends Error {
    constructor(kind) {
      super(kind);
      this.kind = kind;
    }
  }

  // topic is { category } for headlines or { query } for a search
  function buildUrl({ category, query }, page, apiKey) {
    const params = new URLSearchParams({ lang: 'en', country: 'pk', max: PAGE_SIZE, page, apikey: apiKey });
    params.set(query ? 'q' : 'category', query || category);
    return `${BASE_URL}/${query ? 'search' : 'top-headlines'}?${params}`;
  }

  // Only http(s) links from the API are used
  const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : '');

  function toArticle(raw) {
    const published = new Date(raw.publishedAt);
    return {
      title: raw.title || 'Untitled',
      summary: raw.description || '',
      url: safeUrl(raw.url),
      image: safeUrl(raw.image),
      source: raw.source?.name || 'Unknown source',
      published: Number.isNaN(published.getTime()) ? null : published,
    };
  }

  async function fetchNews(topic, page, apiKey, signal) {
    let response;
    try {
      response = await fetch(buildUrl(topic, page, apiKey), { signal });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new NewsError('offline');
    }
    if (response.status === 401) throw new NewsError('key');
    if (response.status === 403) throw new NewsError('quota');
    if (response.status === 429) throw new NewsError('busy');
    if (!response.ok) throw new NewsError('server');
    const { articles = [] } = await response.json();
    return { articles: articles.map(toArticle), hasMore: articles.length === PAGE_SIZE };
  }

  const api = { buildUrl, toArticle, fetchNews, NewsError, PAGE_SIZE };
  if (typeof module !== 'undefined') module.exports = api;
  else root.NewsApi = api;
})(this);
