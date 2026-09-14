let siteCache = null;
let postsCache = null;

async function readJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) {
    throw new Error(`无法读取 ${path}（${res.status}）`);
  }
  return res.json();
}

export async function loadSite() {
  if (!siteCache) siteCache = await readJson("content/site.json");
  return siteCache;
}

export async function loadPosts() {
  if (!postsCache) postsCache = await readJson("content/posts.json");
  return postsCache;
}

export function publicPosts(data) {
  return (data?.posts || [])
    .filter((post) => post && !post.draft && post.slug && post.title)
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function findPost(data, slug) {
  if (!slug) return null;
  return publicPosts(data).find((post) => post.slug === slug) || null;
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}
