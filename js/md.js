const ESC = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (ch) => ESC[ch]);
}

function safeUrl(href) {
  const trimmed = href.trim();
  if (/^(https?:|mailto:|#|\/|content\/)/i.test(trimmed)) return trimmed;
  return "#";
}

function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(
      /!\[([^\]]*)\]\(([^)\s]+)\)/g,
      (_, alt, href) =>
        `<img alt="${alt}" src="${escapeHtml(safeUrl(href))}" loading="lazy" decoding="async" />`,
    )
    .replace(
      /\[([^\]]+)\]\(([^)\s]+)\)/g,
      (_, label, href) =>
        `<a href="${escapeHtml(safeUrl(href))}" rel="noopener noreferrer">${label}</a>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
}

function closeList(out, state) {
  if (!state.list) return;
  out.push(state.list === "ol" ? "</ol>" : "</ul>");
  state.list = null;
}

export function renderMarkdown(src) {
  if (!src) return "";
  const fences = [];
  const normalized = String(src).replace(/\r\n/g, "\n");
  const extracted = normalized.replace(
    /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g,
    (_, lang, code) => {
      const i = fences.length;
      const cls = lang ? ` class="lang-${escapeHtml(lang)}"` : "";
      fences.push(
        `<pre><code${cls}>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`,
      );
      return `\n\n%%FENCE${i}%%\n\n`;
    },
  );

  const lines = extracted.split("\n");
  const out = [];
  const state = { list: null };
  let para = [];

  const flushPara = () => {
    if (!para.length) return;
    out.push(`<p>${inline(para.join(" ").trim())}</p>`);
    para = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const fence = line.match(/^%%FENCE(\d+)%%$/);

    if (fence) {
      flushPara();
      closeList(out, state);
      out.push(fences[Number(fence[1])]);
      continue;
    }

    if (!line.trim()) {
      flushPara();
      closeList(out, state);
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushPara();
      closeList(out, state);
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      flushPara();
      closeList(out, state);
      out.push("<hr />");
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushPara();
      closeList(out, state);
      out.push(`<blockquote><p>${inline(line.replace(/^>\s?/, ""))}</p></blockquote>`);
      continue;
    }

    const ol = line.match(/^\d+\.\s+(.+)$/);
    const ul = line.match(/^[-*]\s+(.+)$/);
    if (ol || ul) {
      flushPara();
      const type = ol ? "ol" : "ul";
      if (state.list !== type) {
        closeList(out, state);
        out.push(type === "ol" ? "<ol>" : "<ul>");
        state.list = type;
      }
      out.push(`<li>${inline((ol || ul)[1])}</li>`);
      continue;
    }

    closeList(out, state);
    para.push(line.trim());
  }

  flushPara();
  closeList(out, state);
  return out.join("\n");
}
