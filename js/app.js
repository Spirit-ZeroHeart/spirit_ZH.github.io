import { findPost, formatDate, loadPosts, loadSite, publicPosts } from "./content.js";
import { renderMarkdown } from "./md.js";
import { markEnter, prefersReducedMotion, withViewTransition } from "./motion.js";

const stage = document.getElementById("stage");
const year = document.getElementById("year");
const seg = document.getElementById("seg");
const wordmark = document.getElementById("wordmark");

let site = null;
let postsData = null;
let booted = false;
let orbitTimer = 0;
let orbitHide = 0;
let current = { mode: "home", slug: null };

function parseHash() {
  const raw = (location.hash || "#/").replace(/^#/, "");
  const parts = raw.split("/").filter(Boolean);
  if (parts[0] === "blog") {
    return { mode: "blog", slug: parts[1] ? decodeURIComponent(parts[1]) : null };
  }
  return { mode: "home", slug: null };
}

function hashFor(state) {
  if (state.mode === "blog" && state.slug) return `#/blog/${encodeURIComponent(state.slug)}`;
  if (state.mode === "blog") return "#/blog";
  return "#/";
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

function pills(items) {
  return (items || [])
    .map((item) => `<li>${escapeText(item)}</li>`)
    .join("");
}

function renderHome() {
  const widgets = site.widgets || {};
  const github = site.github || "Spirit-ZeroHeart";
  const interests = site.interests || [];
  const focus = site.focus || [];
  const tech = site.tech || {};
  const subtitle = site.bio || site.tagline || site.handle || "";

  const widgetBlock =
    widgets.contributions || widgets.stats
      ? `<section class="panel pulse" aria-labelledby="pulse-heading">
        <h2 id="pulse-heading">GitHub</h2>
        ${
          widgets.contributions
            ? `<div class="pulse-frame pulse-chart">
                <img
                  alt="${escapeAttr(github)} 的 GitHub 贡献图"
                  src="https://ghchart.rshah.org/64d2ff/${encodeURIComponent(github)}"
                  loading="lazy"
                  decoding="async"
                  fetchpriority="low"
                />
              </div>`
            : ""
        }
        ${
          widgets.stats
            ? `<div class="pulse-stats">
                <div class="pulse-frame">
                  <img
                    alt="GitHub 统计"
                    src="https://github-readme-stats.vercel.app/api?username=${encodeURIComponent(
                      github,
                    )}&show_icons=true&hide_border=true&title_color=f5f5f7&text_color=a1a1a6&icon_color=64d2ff&bg_color=00000000"
                    loading="lazy"
                    decoding="async"
                    fetchpriority="low"
                  />
                </div>
                <div class="pulse-frame">
                  <img
                    alt="常用语言"
                    src="https://github-readme-stats.vercel.app/api/top-langs/?username=${encodeURIComponent(
                      github,
                    )}&layout=compact&hide_border=true&title_color=f5f5f7&text_color=a1a1a6&bg_color=00000000"
                    loading="lazy"
                    decoding="async"
                    fetchpriority="low"
                  />
                </div>
              </div>`
            : ""
        }
      </section>`
      : "";

  const projects = (site.projects || [])
    .map(
      (project) => `<li>
        <a class="tile" href="${escapeAttr(project.href)}" rel="noopener noreferrer">
          <span class="tile-name">${escapeText(project.name)}</span>
          ${project.blurb ? `<span class="tile-blurb">${escapeText(project.blurb)}</span>` : ""}
        </a>
      </li>`,
    )
    .join("");

  const links = (site.links || [])
    .map(
      (link) =>
        `<a href="${escapeAttr(link.href)}" rel="noopener noreferrer">${escapeText(link.label)}</a>`,
    )
    .join("");

  return `
    <article class="home" aria-labelledby="hero-title">
      <section class="hero">
        <h2 id="hero-title" class="display">${escapeText(site.role || site.name)}</h2>
        ${subtitle ? `<p class="lede">${escapeText(subtitle)}</p>` : ""}
      </section>

      ${
        interests.length
          ? `<section class="panel" aria-labelledby="interest-heading">
              <h2 id="interest-heading">兴趣</h2>
              <ul class="chips">${pills(interests)}</ul>
            </section>`
          : ""
      }

      ${
        focus.length
          ? `<section class="panel" aria-labelledby="now-heading">
              <h2 id="now-heading">在做</h2>
              <ul class="plain">${focus.map((item) => `<li>${escapeText(item)}</li>`).join("")}</ul>
            </section>`
          : ""
      }

      ${widgetBlock}

      ${
        (tech.languages || []).length || (tech.tools || []).length
          ? `<section class="panel tech" aria-labelledby="tech-heading">
              <h2 id="tech-heading">工具</h2>
              <div class="tech-groups">
                ${
                  (tech.languages || []).length
                    ? `<div><h3>语言</h3><ul class="chips">${pills(tech.languages)}</ul></div>`
                    : ""
                }
                ${
                  (tech.tools || []).length
                    ? `<div><h3>日常</h3><ul class="chips">${pills(tech.tools)}</ul></div>`
                    : ""
                }
              </div>
            </section>`
          : ""
      }

      ${
        projects
          ? `<section class="panel works" aria-labelledby="works-heading">
              <h2 id="works-heading">项目</h2>
              <ul class="tiles">${projects}</ul>
            </section>`
          : ""
      }

      ${links ? `<section class="contact-row" aria-label="联系">${links}</section>` : ""}
    </article>
  `;
}

function renderBlogList() {
  const posts = publicPosts(postsData);
  const items = posts
    .map(
      (post) => `<li>
        <a class="post-link" href="${hashFor({ mode: "blog", slug: post.slug })}" data-slug="${escapeAttr(post.slug)}">
          <time datetime="${escapeAttr(post.date)}">${escapeText(formatDate(post.date))}</time>
          <span class="post-title">${escapeText(post.title)}</span>
          <span class="post-summary">${escapeText(post.summary || "")}</span>
        </a>
      </li>`,
    )
    .join("");

  return `
    <article class="blog" aria-labelledby="blog-title">
      <h2 id="blog-title" class="page-title">博客</h2>
      ${
        posts.length
          ? `<ol class="post-list">${items}</ol>`
          : `<p class="empty">暂无文章</p>`
      }
    </article>
  `;
}

function renderArticle(post) {
  return `
    <article class="article" aria-labelledby="article-title">
      <p class="article-nav">
        <a href="#/blog">全部文章</a>
      </p>
      <header class="article-head">
        <time datetime="${escapeAttr(post.date)}">${escapeText(formatDate(post.date))}</time>
        <h2 id="article-title" class="display">${escapeText(post.title)}</h2>
        ${post.summary ? `<p class="lede">${escapeText(post.summary)}</p>` : ""}
      </header>
      <div class="prose">${renderMarkdown(post.body || "")}</div>
    </article>
  `;
}

function stopOrbit() {
  window.clearInterval(orbitTimer);
  window.clearTimeout(orbitHide);
  orbitTimer = 0;
  orbitHide = 0;
}

function startOrbit() {
  stopOrbit();
  const lines = site.lines || [];
  const el = document.getElementById("orbit");
  if (!el || lines.length < 2 || prefersReducedMotion()) return;

  let index = 0;
  orbitTimer = window.setInterval(() => {
    if (document.hidden || current.mode !== "home") return;
    el.classList.add("is-leaving");
    orbitHide = window.setTimeout(() => {
      index = (index + 1) % lines.length;
      el.textContent = lines[index];
      el.classList.remove("is-leaving");
    }, 280);
  }, 4200);
}

function bindImages() {
  stage.querySelectorAll("img").forEach((img) => {
    const show = () => img.classList.add("is-ready");
    if (img.complete && img.naturalWidth) show();
    else {
      img.addEventListener("load", show, { once: true });
      img.addEventListener("error", () => {
        img.closest(".pulse-frame")?.classList.add("is-failed");
      }, { once: true });
    }
  });
}

function paint(state) {
  current = state;
  document.documentElement.dataset.mode = state.mode;
  wordmark.textContent = site.name;
  const owner = document.getElementById("owner");
  if (owner) owner.textContent = site.name;
  seg.dataset.active = state.mode;
  seg.style.setProperty("--i", state.mode === "blog" ? "1" : "0");
  seg.querySelectorAll("a").forEach((link) => {
    const isCurrent = link.dataset.mode === state.mode;
    link.setAttribute("aria-current", isCurrent ? "page" : "false");
  });

  if (state.mode === "home") {
    document.title = `${site.name} · ${site.handle}`;
    stage.innerHTML = renderHome();
    startOrbit();
  } else if (state.slug) {
    stopOrbit();
    const post = findPost(postsData, state.slug);
    if (!post) {
      document.title = `未找到 · ${site.name}`;
      stage.innerHTML = `
        <article class="article">
          <p class="article-nav"><a href="#/blog">全部文章</a></p>
          <h2 class="page-title">未找到这篇文章</h2>
        </article>`;
    } else {
      document.title = `${post.title} · ${site.name}`;
      stage.innerHTML = renderArticle(post);
    }
  } else {
    stopOrbit();
    document.title = `博客 · ${site.name}`;
    stage.innerHTML = renderBlogList();
  }

  bindImages();
  markEnter(stage);
}

function sameState(a, b) {
  return a.mode === b.mode && a.slug === b.slug;
}

async function applyFromLocation({ animate = true } = {}) {
  const next = parseHash();
  if (sameState(current, next) && booted) return;

  const kind = next.slug || current.slug ? "article" : "mode";
  if (!booted || !animate) {
    paint(next);
    booted = true;
    return;
  }

  await withViewTransition(kind, () => paint(next));
}

function onSegClick(event) {
  const link = event.target.closest("a[data-mode]");
  if (!link) return;
  event.preventDefault();
  const next = link.dataset.mode === "blog" ? "#/blog" : "#/";
  if (location.hash === next || (next === "#/" && !location.hash)) {
    applyFromLocation();
    return;
  }
  location.hash = next;
}

year.textContent = String(new Date().getFullYear());
seg.addEventListener("click", onSegClick);
window.addEventListener("hashchange", () => applyFromLocation());

Promise.all([loadSite(), loadPosts()])
  .then(([loadedSite, loadedPosts]) => {
    site = loadedSite;
    postsData = loadedPosts;
    applyFromLocation({ animate: false });
  })
  .catch((error) => {
    stage.innerHTML = `<p class="empty">主页内容暂时读不到：${escapeText(error.message)}</p>`;
  });
