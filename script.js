// The key is never in the code: it comes from config.js (not committed), or from the
// visitor, who is asked for one and has it kept in their own browser.
const KEY_STORAGE = "gnewsApiKey";
let apiKey = window.NEWS_CONFIG?.apiKey || localStorage.getItem(KEY_STORAGE) || "";

const SEARCH_URL = "https://gnews.io/api/v4/search";
const TOP_HEADLINES_URL = "https://gnews.io/api/v4/top-headlines";

let currentPage = 1;
let currentQuery = "latest"; // default
let currentCategory = null;  // track category filter
let isLoading = false;

const newsContainer = document.getElementById("news-container");
const loadMoreBtn = document.getElementById("loadMoreBtn");
const loader = document.getElementById("loader");

// Helper: Format Date
function formatDate(dateString) {
  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  return new Date(dateString).toLocaleDateString(undefined, options);
}

// Helper: Show/Hide Loader
function toggleLoader(show) {
  loader.style.display = show ? "flex" : "none";
  loadMoreBtn.style.display = show ? "none" : "block";
}

// Helper: Show Error
function showError(message) {
  const box = document.createElement("div");
  box.className = "error-message";
  box.textContent = message;
  newsContainer.replaceChildren(box);
  loadMoreBtn.style.display = "none";
}

// Helper: Ask for an API key
function askForKey(message) {
  showError(message);
  const form = document.createElement("form");
  form.className = "key-form";
  form.innerHTML = `
    <input type="text" name="key" placeholder="GNews API key" aria-label="GNews API key" autocomplete="off" required />
    <button type="submit">Save key</button>
    <a href="https://gnews.io/" target="_blank" rel="noopener noreferrer">Get a free key</a>
  `;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    apiKey = form.elements.key.value.trim();
    localStorage.setItem(KEY_STORAGE, apiKey);
    fetchNews(currentQuery, currentPage, currentCategory);
  });
  newsContainer.append(form);
}

// Helper: Only http(s) links from the API are used
function safeUrl(url) {
  return /^https?:\/\//i.test(url || "") ? url : "";
}

const PLACEHOLDER_IMAGE =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="100%" height="100%" fill="#ddd"/><text x="50%" y="50%" fill="#666" font-family="sans-serif" font-size="18" text-anchor="middle">No image</text></svg>'
  );

// Article text is set as text, never as HTML
function createCard(article) {
  const card = document.createElement("div");
  card.classList.add("news-card");
  card.innerHTML = `
    <div class="img-container"><img loading="lazy" /></div>
    <div class="news-card-content">
      <div class="news-meta">
        <span class="news-source"></span>
        <span class="news-date"></span>
      </div>
      <h3></h3>
      <p></p>
      <a target="_blank" rel="noopener noreferrer" class="read-more-btn">Read More &rarr;</a>
    </div>
  `;
  const image = card.querySelector("img");
  image.alt = article.title;
  image.onerror = () => {
    image.onerror = null;
    image.src = PLACEHOLDER_IMAGE;
  };
  image.src = safeUrl(article.image) || PLACEHOLDER_IMAGE;
  card.querySelector(".news-source").textContent = article.source?.name || "Unknown Source";
  card.querySelector(".news-date").textContent = article.publishedAt ? formatDate(article.publishedAt) : "";
  card.querySelector("h3").textContent = article.title;
  card.querySelector("p").textContent = article.description || "No description available.";
  const link = card.querySelector("a");
  if (safeUrl(article.url)) link.href = article.url;
  else link.remove();
  return card;
}

// Fetch and display news
async function fetchNews(query, page = 1, category = null) {
  if (isLoading) return;
  if (!apiKey) {
    loader.style.display = "none";
    askForKey("Add a GNews API key to load the news.");
    return;
  }
  isLoading = true;
  toggleLoader(true);

  try {
    let url;
    if (category) {
      // For filters (categories)
      url = `${TOP_HEADLINES_URL}?category=${category}&lang=en&country=pk&max=9&page=${page}&apikey=${encodeURIComponent(apiKey)}`;
    } else {
      // For search
      url = `${SEARCH_URL}?q=${encodeURIComponent(query)}&lang=en&country=pk&max=9&page=${page}&apikey=${encodeURIComponent(apiKey)}`;
    }

    const res = await fetch(url);
    
    if (res.status === 401) {
      localStorage.removeItem(KEY_STORAGE);
      askForKey("GNews did not accept this API key.");
      return;
    }
    if (res.status === 403) {
      showError("The daily GNews request limit is used up. Please try again tomorrow.");
      return;
    }
    if (!res.ok) {
      throw new Error(`Failed to fetch news. Status: ${res.status}`);
    }

    const data = await res.json();

    if (page === 1) newsContainer.innerHTML = ""; // reset on new query

    if (data.articles && data.articles.length > 0) {
      newsContainer.append(...data.articles.map(createCard));

      // Hide load more if no more results (approximate check)
      if (data.articles.length < 9) {
        loadMoreBtn.style.display = "none";
      } else {
        loadMoreBtn.style.display = "block";
      }

    } else {
      if (page === 1) {
        showError(category ? "No news found in this category." : `No news found for "${query}".`);
      } else {
        loadMoreBtn.style.display = "none"; // No more pages
      }
    }
  } catch (error) {
    console.error("Error fetching news:", error);
    if (page === 1) {
      showError("Something went wrong. Please try again later.");
    }
  } finally {
    isLoading = false;
    loader.style.display = "none";
    // If we have content and not end of list, show button
    if (newsContainer.children.length > 0 && loadMoreBtn.style.display !== "none") {
       loadMoreBtn.style.display = "inline-block";
    }
  }
}

// Event: Load More
loadMoreBtn.addEventListener("click", () => {
  currentPage++;
  fetchNews(currentQuery, currentPage, currentCategory);
});

// Event: Search
document.getElementById("searchBtn").addEventListener("click", () => {
  const query = document.getElementById("searchInput").value.trim();
  if (query) {
    currentQuery = query;
    currentCategory = null; // reset category
    currentPage = 1;
    
    // Update active state in nav
    document.querySelectorAll("nav ul li a").forEach(a => a.classList.remove('active'));
    
    fetchNews(currentQuery, currentPage);
  }
});

// Allow Enter key for search
document.getElementById("searchInput").addEventListener("keypress", (e) => {
  if (e.key === 'Enter') {
    document.getElementById("searchBtn").click();
  }
});

// Event: Filter Buttons
document.querySelectorAll("nav ul li a").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    
    // Update active state
    document.querySelectorAll("nav ul li a").forEach(a => a.classList.remove('active'));
    btn.classList.add('active');

    currentCategory = btn.dataset.category;
    currentQuery = btn.textContent; // just for display or internal tracking
    currentPage = 1;
    fetchNews("", currentPage, currentCategory);
  });
});

// Initial load
fetchNews(currentQuery, currentPage);
