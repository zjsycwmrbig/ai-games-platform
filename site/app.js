const state = {
  registry: null,
  locale: "zh-CN",
  mode: "all",
  query: "",
  sort: "popularity",
};

const els = {
  title: document.getElementById("platform-title"),
  localeSelect: document.getElementById("locale-select"),
  createRepoLink: document.getElementById("create-repo-link"),
  copyPromptBtn: document.getElementById("copy-ai-prompt-btn"),
  searchInput: document.getElementById("search-input"),
  modeFilters: document.getElementById("mode-filters"),
  sortSelect: document.getElementById("sort-select"),
  statsSummary: document.getElementById("stats-summary"),
  topicBadge: document.getElementById("topic-badge"),
  grid: document.getElementById("game-grid"),
  toast: document.getElementById("toast"),
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { els.toast.hidden = true; }, 2600);
}

function pickLocale(game, preferred) {
  if (game.locales[preferred]) return game.locales[preferred];
  if (game.locales[game.defaultLocale]) return game.locales[game.defaultLocale];
  return Object.values(game.locales)[0] || { name: game.id, summary: "" };
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function render() {
  if (!state.registry) return;
  const q = state.query.trim().toLowerCase();

  let list = state.registry.games.filter((g) => {
    if (state.mode !== "all" && !g.modes.includes(state.mode)) return false;
    if (!q) return true;
    const allNames = Object.values(g.locales).map((l) => `${l.name} ${l.summary}`).join(" ").toLowerCase();
    return g.id.toLowerCase().includes(q) || allNames.includes(q) || g.tags.some((t) => t.includes(q));
  });

  list = [...list].sort((a, b) => {
    if (state.sort === "stars") return (b.stats?.stars || 0) - (a.stats?.stars || 0);
    if (state.sort === "recent") return Date.parse(b.stats?.pushedAt || 0) - Date.parse(a.stats?.pushedAt || 0);
    return (b.stats?.popularityScore || 0) - (a.stats?.popularityScore || 0);
  });

  els.statsSummary.textContent = `已收录 ${list.length} / ${state.registry.games.length} 款小游戏`;

  if (list.length === 0) {
    els.grid.innerHTML = `<p style="color:var(--muted)">未找到匹配的小游戏，试试切换筛选条件或点击右上角创建一个新游戏仓库。</p>`;
    return;
  }

  els.grid.innerHTML = list.map((g) => {
    const loc = pickLocale(g, state.locale);
    const modeBadges = g.modes.map((m) =>
      `<span class="badge badge-mode">${m === "singleplayer" ? "单机" : "局域网"}</span>`
    ).join("");
    const tagBadges = g.tags.slice(0, 4).map((t) => `<span class="badge">#${escapeHtml(t)}</span>`).join("");

    return `
      <article class="card">
        <div class="card-head">
          <img class="card-logo" src="${escapeHtml(g.logoUrl)}" alt="${escapeHtml(loc.name)}" loading="lazy" />
          <div>
            <h2 class="card-title">${escapeHtml(loc.name)}</h2>
            <div class="card-id mono">${escapeHtml(g.id)}</div>
          </div>
        </div>
        <p class="card-summary">${escapeHtml(loc.summary)}</p>
        <div class="badges">${modeBadges}${tagBadges}</div>
        <div class="card-foot">
          <span>★ ${g.stats?.stars ?? 0} · ⑂ ${g.stats?.forks ?? 0}</span>
          <div class="card-links">
            <a class="link-repo" href="${escapeHtml(g.repoUrl)}" target="_blank" rel="noopener">仓库</a>
            <a class="link-play" href="${escapeHtml(g.playUrl)}" target="_blank" rel="noopener">开始游玩 →</a>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

async function init() {
  const res = await fetch("./data/registry.json");
  state.registry = await res.json();

  const { name, topic, templateRepo } = state.registry.platform;
  els.title.textContent = name || "AI Games Hub";
  els.topicBadge.textContent = `topic:${topic}`;
  els.createRepoLink.href = `https://github.com/${templateRepo}/generate`;

  els.copyPromptBtn.addEventListener("click", async () => {
    const promptText = [
      `请基于模板仓库 https://github.com/${templateRepo} 帮我开发一款符合 AI Games Platform v1.0 规范的纯前端 GitHub Pages 小游戏。`,
      `强制要求：`,
      `1. 严格遵守仓库内 AGENTS.md 与 game.manifest.json 规范（填写正确的 <owner>/<repo>、中英文名称与简介、logo、modes 声明 singleplayer/lan、tags）。`,
      `2. 本地存储/IndexedDB 标识符必须与 <owner>/<repo> 强绑定，避免同作者多个 GitHub Pages 仓库冲突。`,
      `3. 若包含局域网联机（lan），房间密钥默认最多 4 位（推荐 4 位数字房间码，复用模板内 src/lib/lan-webrtc.js 自动信令），除非作者明确自行更改。`,
      `4. 完成后运行 node scripts/validate-manifest.mjs 确保校验通过。`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(promptText);
      showToast("已复制 AI 开发提示词，可直接粘贴给你的 Coding Agent");
    } catch {
      showToast("复制失败，请检查浏览器剪贴板权限");
    }
  });

  els.localeSelect.addEventListener("change", (e) => { state.locale = e.target.value; render(); });
  els.searchInput.addEventListener("input", (e) => { state.query = e.target.value; render(); });
  els.sortSelect.addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  els.modeFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-mode]");
    if (!btn) return;
    state.mode = btn.dataset.mode;
    els.modeFilters.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
    render();
  });

  render();
}

init().catch((err) => {
  els.statsSummary.textContent = `加载索引失败: ${err.message}`;
});
