import { renderMarkdown } from "./md.js";

const TOKEN_KEY = "spirit.studio.token";
const lock = document.getElementById("lock");
const app = document.getElementById("app");
const status = document.getElementById("status");
const tokenInput = document.getElementById("token");

let site = null;
let postsDoc = null;
let token = localStorage.getItem(TOKEN_KEY) || "";
let repo = { owner: "Spirit-ZeroHeart", name: "spirit_ZH.github.io", branch: "main" };
let siteSha = "";
let postsSha = "";
let currentSlug = "";

function setStatus(message, kind = "") {
  status.textContent = message;
  status.className = `status${kind ? ` is-${kind}` : ""}`;
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function fileToBase64(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function authHeaders() {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
  };
}

async function github(path, options = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    const error = new Error(`GitHub ${res.status}: ${body.slice(0, 180)}`);
    error.status = res.status;
    throw error;
  }
  if (res.status === 204) return null;
  return res.json();
}

async function readLocalFile(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`无法读取本地 ${path}（${res.status}）`);
  return { sha: "", text: await res.text() };
}

async function readRepoOrLocal(path) {
  try {
    return await readRepoFile(path);
  } catch (error) {
    if (error.status === 404) return readLocalFile(path);
    throw error;
  }
}

async function readRepoFile(path) {
  const data = await github(
    `/repos/${repo.owner}/${repo.name}/contents/${path}?ref=${encodeURIComponent(repo.branch)}`,
  );
  const decoded = new TextDecoder().decode(
    Uint8Array.from(atob(data.content.replace(/\n/g, "")), (c) => c.charCodeAt(0)),
  );
  return { sha: data.sha, text: decoded };
}

async function writeRepoFile(path, text, sha, message, isBase64 = false) {
  const payload = {
    message,
    content: isBase64 ? text : toBase64(text),
    branch: repo.branch,
  };
  if (sha) payload.sha = sha;
  return github(`/repos/${repo.owner}/${repo.name}/contents/${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

function linesOf(value) {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseLinks(text) {
  return linesOf(text).map((line) => {
    const [label, href] = line.split("|").map((part) => part.trim());
    return { label: label || href, href: href || label };
  });
}

function parseProjects(text) {
  return linesOf(text).map((line) => {
    const [name, blurb, href] = line.split("|").map((part) => part.trim());
    return { name: name || "Untitled", blurb: blurb || "", href: href || "#" };
  });
}

function formatLinks(items) {
  return (items || []).map((item) => `${item.label} | ${item.href}`).join("\n");
}

function formatProjects(items) {
  return (items || [])
    .map((item) => `${item.name} | ${item.blurb} | ${item.href}`)
    .join("\n");
}

function slugify(title) {
  const ascii = title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 48);
  if (ascii) return ascii;
  const stamp = new Date().toISOString().slice(0, 10);
  return `post-${stamp}`;
}

function renderProfile() {
  const widgets = site.widgets || {};
  document.getElementById("profile-form").innerHTML = `
    <label>姓名<input name="name" value="${escapeAttr(site.name || "")}" /></label>
    <label>昵称<input name="handle" value="${escapeAttr(site.handle || "")}" /></label>
    <label>GitHub 用户名<input name="github" value="${escapeAttr(site.github || "")}" /></label>
    <label>邮箱<input name="email" value="${escapeAttr(site.email || "")}" /></label>
    <label>身份<input name="role" value="${escapeAttr(site.role || "")}" /></label>
    <label>介绍<textarea name="bio">${escapeText(site.bio || "")}</textarea></label>
    <label>兴趣（一行一项）<textarea name="interests">${escapeText((site.interests || []).join("\n"))}</textarea></label>
    <label>链接（每行：名称 | 网址）<textarea name="links">${escapeText(formatLinks(site.links))}</textarea></label>
    <label>项目（每行：名称 | 简介 | 网址）<textarea name="projects">${escapeText(formatProjects(site.projects))}</textarea></label>
    <label class="check"><input type="checkbox" name="contributions" ${widgets.contributions ? "checked" : ""} />显示贡献图</label>
    <label class="check"><input type="checkbox" name="stats" ${widgets.stats ? "checked" : ""} />显示 GitHub 统计</label>
  `;
}

function escapeAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function escapeText(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function collectProfile() {
  const form = document.getElementById("profile-form");
  const data = new FormData(form);
  site = {
    ...site,
    name: String(data.get("name") || "").trim(),
    handle: String(data.get("handle") || "").trim(),
    github: String(data.get("github") || "").trim(),
    email: String(data.get("email") || "").trim(),
    role: String(data.get("role") || "").trim(),
    bio: String(data.get("bio") || "").trim(),
    interests: linesOf(data.get("interests")),
    links: parseLinks(data.get("links")),
    projects: parseProjects(data.get("projects")),
    widgets: {
      contributions: form.querySelector('[name="contributions"]').checked,
      stats: form.querySelector('[name="stats"]').checked,
    },
    repo,
  };
}

function posts() {
  postsDoc.posts = postsDoc.posts || [];
  return postsDoc.posts;
}

function renderPostList() {
  const list = document.getElementById("post-list");
  list.innerHTML = posts()
    .map((post) => {
      const on = post.slug === currentSlug ? " is-on" : "";
      const draft = post.draft ? " · 草稿" : "";
      return `<button class="post-item${on}" type="button" data-slug="${escapeAttr(post.slug)}">${escapeText(post.title || post.slug)}${draft}</button>`;
    })
    .join("");
}

function currentPost() {
  return posts().find((post) => post.slug === currentSlug) || null;
}

function fillPostEditor() {
  const post = currentPost() || {
    slug: "",
    title: "",
    date: new Date().toISOString().slice(0, 10),
    summary: "",
    draft: true,
    body: "",
  };
  document.getElementById("post-title").value = post.title || "";
  document.getElementById("post-slug").value = post.slug || "";
  document.getElementById("post-date").value = post.date || "";
  document.getElementById("post-summary").value = post.summary || "";
  document.getElementById("post-draft").checked = Boolean(post.draft);
  document.getElementById("post-body").value = post.body || "";
  renderPreview();
}

function collectPost() {
  let slug = document.getElementById("post-slug").value.trim();
  const title = document.getElementById("post-title").value.trim();
  const body = document.getElementById("post-body").value;
  const summary = document.getElementById("post-summary").value.trim();
  if (!title && !body && !summary && !slug && !currentSlug) return false;
  if (!slug) slug = slugify(title || "post");
  const next = {
    slug,
    title: title || "未命名",
    date: document.getElementById("post-date").value,
    summary,
    draft: document.getElementById("post-draft").checked,
    body,
  };
  const list = posts();
  const index = list.findIndex((post) => post.slug === currentSlug || post.slug === slug);
  if (index >= 0) list[index] = next;
  else list.unshift(next);
  currentSlug = slug;
  document.getElementById("post-slug").value = slug;
  renderPostList();
  return true;
}

function renderPreview() {
  document.getElementById("preview").innerHTML = renderMarkdown(
    document.getElementById("post-body").value,
  );
}

function showPane(name) {
  document.getElementById("pane-profile").hidden = name !== "profile";
  document.getElementById("pane-posts").hidden = name !== "posts";
  document.querySelectorAll(".tabs button").forEach((button) => {
    button.classList.toggle("is-on", button.dataset.pane === name);
  });
}

async function bootEditor() {
  const siteFile = await readRepoOrLocal("content/site.json");
  const postsFile = await readRepoOrLocal("content/posts.json");
  site = JSON.parse(siteFile.text);
  postsDoc = JSON.parse(postsFile.text);
  siteSha = siteFile.sha;
  postsSha = postsFile.sha;
  repo = site.repo || repo;
  currentSlug = posts()[0]?.slug || "";
  renderProfile();
  renderPostList();
  fillPostEditor();
  lock.hidden = true;
  app.hidden = false;
  const pending = !siteSha || !postsSha;
  setStatus(
    pending
      ? "已连接。仓库里还没有内容文件，第一次发布会把它们创建上去。"
      : "已连接仓库。改完后点发布即可，不必去 GitHub 改文件。",
    "ok",
  );
}

async function connect() {
  token = tokenInput.value.trim() || token;
  if (!token) {
    setStatus("请先填入 Fine-grained token。", "err");
    return;
  }
  localStorage.setItem(TOKEN_KEY, token);
  setStatus("正在验证…");
  try {
    await github(`/repos/${repo.owner}/${repo.name}`);
    await bootEditor();
  } catch (error) {
    localStorage.removeItem(TOKEN_KEY);
    token = "";
    setStatus(error.message, "err");
  }
}

async function publishProfile() {
  collectProfile();
  setStatus("正在发布主页资料…");
  const result = await writeRepoFile(
    "content/site.json",
    `${JSON.stringify(site, null, 2)}\n`,
    siteSha,
    "Update homepage profile",
  );
  siteSha = result.content.sha;
  setStatus("主页资料已提交。GitHub Pages 大约 30–60 秒后更新。", "ok");
}

async function publishPosts() {
  if (!collectPost()) {
    setStatus("先写标题或正文，再发布。", "err");
    return;
  }
  setStatus("正在发布文章…");
  const result = await writeRepoFile(
    "content/posts.json",
    `${JSON.stringify(postsDoc, null, 2)}\n`,
    postsSha,
    "Update blog posts",
  );
  postsSha = result.content.sha;
  setStatus("文章已提交。GitHub Pages 大约 30–60 秒后更新。", "ok");
}

async function uploadImage(file) {
  const safe = file.name.replace(/[^\w.\-]+/g, "-").toLowerCase();
  const path = `content/media/${Date.now()}-${safe}`;
  setStatus("正在上传图片…");
  const content = await fileToBase64(file);
  await writeRepoFile(path, content, undefined, `Upload ${safe}`, true);
  const textarea = document.getElementById("post-body");
  const snippet = `\n![${file.name}](${path})\n`;
  const start = textarea.selectionStart;
  textarea.setRangeText(snippet, start, start, "end");
  collectPost();
  renderPreview();
  setStatus("图片已上传并插入正文。发布文章后才会出现在站点里。", "ok");
}

document.getElementById("connect").addEventListener("click", () => {
  connect().catch((error) => setStatus(error.message, "err"));
});

document.getElementById("logout").addEventListener("click", () => {
  localStorage.removeItem(TOKEN_KEY);
  token = "";
  app.hidden = true;
  lock.hidden = false;
  setStatus("已退出。token 只存在这台设备的浏览器里。");
});

document.querySelector(".tabs").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-pane]");
  if (button) showPane(button.dataset.pane);
});

document.getElementById("save-profile").addEventListener("click", () => {
  publishProfile().catch((error) => setStatus(error.message, "err"));
});

document.getElementById("profile-form").addEventListener("submit", (event) => {
  event.preventDefault();
  publishProfile().catch((error) => setStatus(error.message, "err"));
});

tokenInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    connect().catch((error) => setStatus(error.message, "err"));
  }
});

document.getElementById("save-posts").addEventListener("click", () => {
  publishPosts().catch((error) => setStatus(error.message, "err"));
});

document.getElementById("delete-post").addEventListener("click", () => {
  const list = posts();
  const index = list.findIndex((post) => post.slug === currentSlug);
  if (index < 0) {
    setStatus("没有可删除的文章。", "err");
    return;
  }
  if (!window.confirm(`删除「${list[index].title}」？删除后还需要点发布才会生效。`)) return;
  list.splice(index, 1);
  currentSlug = list[0]?.slug || "";
  renderPostList();
  fillPostEditor();
  setStatus("已从编辑列表移除，点「发布文章」后才会从站点消失。");
});

document.getElementById("new-post").addEventListener("click", () => {
  collectPost();
  currentSlug = "";
  document.getElementById("post-title").value = "";
  document.getElementById("post-slug").value = "";
  document.getElementById("post-date").value = new Date().toISOString().slice(0, 10);
  document.getElementById("post-summary").value = "";
  document.getElementById("post-draft").checked = true;
  document.getElementById("post-body").value = "";
  renderPostList();
  renderPreview();
});

document.getElementById("post-list").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-slug]");
  if (!button) return;
  collectPost();
  currentSlug = button.dataset.slug;
  renderPostList();
  fillPostEditor();
});

document.getElementById("post-body").addEventListener("input", renderPreview);
document.getElementById("image").addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  uploadImage(file).catch((error) => setStatus(error.message, "err"));
  event.target.value = "";
});

document.addEventListener("keydown", (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") return;
  if (app.hidden) return;
  event.preventDefault();
  const publishing = document.getElementById("pane-posts").hidden
    ? publishProfile()
    : publishPosts();
  publishing.catch((error) => setStatus(error.message, "err"));
});

if (token) {
  tokenInput.value = token;
  connect().catch((error) => setStatus(error.message, "err"));
}
