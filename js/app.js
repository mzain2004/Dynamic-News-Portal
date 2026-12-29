// The key is never in the code: it comes from config.js (not committed), or from the
// reader, who is asked for one and has it kept in their own browser.
const KEY_STORAGE = 'gnewsApiKey';

const PROBLEMS = {
  key: ['GNews did not accept this key', 'Check that you copied all of it, then save it again.'],
  quota: ["Today's request limit is used up", 'A free GNews key has a daily limit. Try again tomorrow, or use another key.'],
  busy: ['Too many requests at once', 'Wait a few seconds, then try again.'],
  offline: ["Can't reach GNews", 'Check your connection, then try again.'],
  server: ['GNews has a problem', 'The service returned an error. Try again in a few minutes.'],
};

const $ = (id) => document.getElementById(id);
const feed = $('feed');
const panel = $('panel');
const more = $('more');
const tabs = [...document.querySelectorAll('nav a')];

let topic;
let page;
let request;

const apiKey = () => window.NEWS_CONFIG?.apiKey || localStorage.getItem(KEY_STORAGE) || '';

// The address holds the topic, so links, reload and the back button work:
// #business is a section, #search=floods is a search.
function topicFromAddress() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('search=')) {
    const query = new URLSearchParams(hash).get('search').trim();
    if (query) return { query };
  }
  const tab = tabs.find((link) => link.hash === `#${hash}`) || tabs[0];
  return { category: tab.hash.slice(1), name: tab.textContent };
}

function timeAgo(date) {
  const hours = Math.round((Date.now() - date) / 36e5);
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (hours < 1) return 'Less than an hour ago';
  if (hours < 24) return format.format(-hours, 'hour');
  if (hours < 24 * 7) return format.format(-Math.round(hours / 24), 'day');
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Article text is set as text, never as HTML
function renderStory(article) {
  const story = $('story').content.firstElementChild.cloneNode(true);
  const link = story.querySelector('a');
  link.textContent = article.title;
  if (article.url) link.href = article.url;
  story.querySelector('.summary').textContent = article.summary;
  story.querySelector('.source').textContent = article.source;
  const time = story.querySelector('time');
  if (article.published) {
    time.dateTime = article.published.toISOString();
    time.textContent = timeAgo(article.published);
  } else {
    time.remove();
  }
  const image = story.querySelector('img');
  const dropImage = () => {
    image.remove();
    story.classList.add('no-image');
  };
  if (article.image) {
    image.addEventListener('error', dropImage);
    image.src = article.image;
  } else {
    dropImage();
  }
  return story;
}

function showPanel(title, text, { askForKey = false, retry } = {}) {
  panel.querySelector('h2').textContent = title;
  panel.querySelector('p').textContent = text;
  $('key-form').hidden = !askForKey;
  $('retry').hidden = !retry;
  $('retry').onclick = retry || null;
  panel.hidden = false;
}

function setLoading(loading, firstPage) {
  feed.setAttribute('aria-busy', loading);
  more.disabled = loading;
  more.textContent = loading ? 'Loading' : 'Show more stories';
  if (loading && firstPage) {
    more.hidden = true;
    feed.replaceChildren(...Array.from({ length: 7 }, () => {
      const blank = document.createElement('li');
      blank.className = 'blank';
      return blank;
    }));
  }
}

async function load(nextPage) {
  const key = apiKey();
  panel.hidden = true;
  if (!key) {
    feed.replaceChildren();
    more.hidden = true;
    showPanel('Add a GNews key to read the news',
      'Riasat News gets its stories from GNews. A free key takes a minute to create and stays in this browser.',
      { askForKey: true });
    return;
  }

  // A newer choice replaces one that is still loading
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  const firstPage = nextPage === 1;
  setLoading(true, firstPage);

  try {
    const { articles, hasMore } = await NewsApi.fetchNews(topic, nextPage, key, signal);
    page = nextPage;
    const stories = articles.map(renderStory);
    if (firstPage) feed.replaceChildren(...stories);
    else feed.append(...stories);
    more.hidden = !hasMore;
    if (firstPage && !stories.length) {
      showPanel('No stories found', topic.query
        ? `Nothing matches “${topic.query}”. Try fewer or different words.`
        : 'This section is empty right now. Try another one.');
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    const [title, text] = PROBLEMS[error.kind] || PROBLEMS.server;
    if (firstPage) feed.replaceChildren();
    if (error.kind === 'key') localStorage.removeItem(KEY_STORAGE);
    showPanel(title, text, {
      askForKey: error.kind === 'key',
      retry: error.kind !== 'key' && (() => load(nextPage)),
    });
  } finally {
    if (!signal.aborted) setLoading(false);
  }
}

function openTopic() {
  topic = topicFromAddress();
  const heading = topic.query ? `Results for “${topic.query}”` : topic.name;
  $('heading').textContent = heading;
  $('search').elements.q.value = topic.query || '';
  document.title = `${heading} | Riasat News`;
  tabs.forEach((tab) => {
    if (topic.category === tab.hash.slice(1)) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  load(1);
}

$('search').addEventListener('submit', (event) => {
  event.preventDefault();
  const query = event.target.elements.q.value.trim();
  if (query) location.hash = new URLSearchParams({ search: query });
});

$('key-form').addEventListener('submit', (event) => {
  event.preventDefault();
  localStorage.setItem(KEY_STORAGE, event.target.elements.key.value.trim());
  event.target.reset();
  load(1);
});

more.addEventListener('click', () => load(page + 1));
window.addEventListener('hashchange', openTopic);

$('today').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
openTopic();
