# Riasat News

Pakistan and world headlines, by section or search, from the [GNews API](https://gnews.io/). Plain HTML, CSS and JavaScript, with nothing to build.

## Run it

```bash
git clone https://github.com/mzain2004/Dynamic-News-Portal.git
cd Dynamic-News-Portal
python3 -m http.server 8000
```

Open <http://localhost:8000>. The page asks for a GNews key, which is free, and keeps it in your browser only.

For local work you can copy `config.example.js` to `config.js` and put the key there. Git ignores `config.js`. Never commit a key, and never publish a site with a `config.js` that contains one: every visitor can read it.

## How it's built

| File | Job |
| --- | --- |
| `js/api.js` | Calls GNews, cleans up its articles, and names each kind of failure |
| `js/app.js` | Draws the stories and handles sections, search and the key |
| `style.css` | Layout and styles |
| `fonts/` | Archivo, under the SIL Open Font License |

The section or search is part of the address (`#business`, `#search=floods`), so links, reload and the back button work.

Test the API layer with Node 18 or newer:

```
node --test tests/api.test.js
```

## License

[MIT](LICENSE)
