const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const Parser = require("rss-parser");
const session = require("express-session");
require("dotenv").config();

const app = express();
const parser = new Parser();
const PORT = process.env.PORT || 3000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

const DATA_PATH = path.join(__dirname, "data", "posts.json");

const GLOBAL_FEEDS = [
  "https://rss.nytimes.com/services/xml/rss/nyt/World.xml",
  "https://feeds.bbci.co.uk/news/world/rss.xml",
  "https://www.aljazeera.com/xml/rss/all.xml"
];

// Needed when deployed behind a proxy (Render/Railway).
app.set("trust proxy", 1);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || "change-this-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production"
    }
  })
);

app.use((req, res, next) => {
  res.locals.isAuthenticated = Boolean(req.session && req.session.isAuthenticated);
  next();
});

function requireAuth(req, res, next) {
  if (req.session && req.session.isAuthenticated) {
    return next();
  }
  return res.redirect("/login");
}

function authFlag(req) {
  return Boolean(req.session && req.session.isAuthenticated);
}

async function readPublishedStories() {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    if (error instanceof SyntaxError) {
      console.error("posts.json is not valid JSON; starting with no saved posts.", error.message);
      return [];
    }
    throw error;
  }
}

async function writePublishedStories(stories) {
  const directory = path.dirname(DATA_PATH);
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(stories, null, 2), "utf8");
}

async function fetchTopStories(limit = 18) {
  const allItems = [];

  for (const feedUrl of GLOBAL_FEEDS) {
    try {
      const feed = await parser.parseURL(feedUrl);
      const source = feed.title || new URL(feedUrl).hostname;
      const items = (feed.items || []).map((item) => ({
        title: item.title || "Untitled story",
        link: item.link || "",
        source,
        publishedAt: item.pubDate || item.isoDate || ""
      }));
      allItems.push(...items);
    } catch (error) {
      console.error(`Failed to parse feed: ${feedUrl}`, error.message);
    }
  }

  const deduplicated = [];
  const seen = new Set();
  for (const item of allItems) {
    const key = `${item.title}|${item.link}`;
    if (!seen.has(key) && item.link) {
      deduplicated.push(item);
      seen.add(key);
    }
  }

  deduplicated.sort((a, b) => {
    const timeA = new Date(a.publishedAt).getTime() || 0;
    const timeB = new Date(b.publishedAt).getTime() || 0;
    return timeB - timeA;
  });

  return deduplicated.slice(0, limit);
}

app.get("/", async (req, res) => {
  try {
    const [topStories, publishedStories] = await Promise.all([
      fetchTopStories(),
      readPublishedStories()
    ]);

    res.render("index", {
      topStories,
      publishedStories,
      isAuthenticated: authFlag(req)
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Something went wrong while loading stories.");
  }
});

app.get("/healthz", (req, res) => {
  res.status(200).json({ ok: true });
});

function renderLogin(req, res) {
  if (req.session && req.session.isAuthenticated) {
    return res.redirect("/");
  }
  const error =
    req.query.error === "1" ? "Wrong username or password. Please try again." : null;
  return res.render("login", { error });
}

app.get("/login", renderLogin);
app.get("/login/", (req, res) => res.redirect(302, "/login"));

app.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    req.session.isAuthenticated = true;
    return res.redirect("/");
  }
  return res.redirect("/login?error=1");
});

app.post("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Session destroy failed:", err);
    }
    res.redirect("/login");
  });
});

app.post("/publish", requireAuth, async (req, res) => {
  const { title, link, source, publishedAt } = req.body;
  if (!title || !link) {
    return res.status(400).send("Missing story data.");
  }

  const stories = await readPublishedStories();
  const alreadyPublished = stories.some((story) => story.link === link);

  if (!alreadyPublished) {
    stories.unshift({
      id: Date.now().toString(),
      title,
      link,
      source: source || "Unknown source",
      publishedAt: publishedAt || "",
      postedAt: new Date().toISOString()
    });
    await writePublishedStories(stories);
  }

  res.redirect("/");
});

app.post("/remove/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const stories = await readPublishedStories();
  const filtered = stories.filter((story) => story.id !== id);
  await writePublishedStories(filtered);
  res.redirect("/");
});

app.get("/admin", requireAuth, async (req, res) => {
  try {
    const publishedStories = await readPublishedStories();
    return res.render("admin", {
      username: ADMIN_USERNAME,
      publishedCount: publishedStories.length,
      latestPublished: publishedStories[0] || null
    });
  } catch (error) {
    return res.status(500).send("Unable to load admin dashboard.");
  }
});

app.use(express.static(path.join(__dirname, "public")));

app.use((req, res) => {
  res.status(404).type("text/plain").send(`Not found: ${req.method} ${req.path}`);
});

app.use((err, req, res, next) => {
  console.error(err);
  const message =
    app.get("env") === "development"
      ? err.message || "Server error"
      : "Something went wrong.";
  res.status(500).send(message);
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
