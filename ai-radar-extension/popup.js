const DAY = 864e5;
const CACHE_MS = 10 * 60 * 1000;
// First path parts on github.com that are pages, not accounts
const NOT_OWNERS = new Set(["about", "apps", "collections", "codespaces", "enterprise", "explore", "features",
  "issues", "login", "marketplace", "new", "notifications", "orgs", "organizations", "pricing", "pulls", "repos",
  "search", "settings", "signup", "sponsors", "stars", "topics", "trending", "users"]);
const $ = id => document.getElementById(id);

function el(tag, text, props = {}) {
  const node = Object.assign(document.createElement(tag), props);
  node.textContent = text;
  return node;
}

function repoFromUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.hostname !== "github.com") return null;
  const [owner, name] = parsed.pathname.split("/").filter(Boolean);
  return owner && name && !NOT_OWNERS.has(owner.toLowerCase()) ? `${owner}/${name}` : null;
}

async function fetchRepo(fullName) {
  const key = "repo:" + fullName.toLowerCase();
  const cached = (await chrome.storage.session.get(key))[key];
  if (cached && Date.now() - cached.time < CACHE_MS) return cached.repo;
  const response = await fetch("https://api.github.com/repos/" + fullName, { headers: { Accept: "application/vnd.github+json" } });
  if (response.status === 404) throw new Error("لم أجد هذا المشروع. قد يكون خاصًا أو محذوفًا.");
  if (response.status === 403 || response.status === 429)
    throw new Error("وصلت حد طلبات GitHub. حاول بعد قليل، وقد يحتاج حتى ساعة.");
  if (!response.ok) throw new Error("خطأ من GitHub: " + response.status);
  const data = await response.json();
  const repo = {
    name: data.name, full_name: data.full_name, html_url: data.html_url, description: data.description,
    topics: data.topics, language: data.language, stargazers_count: data.stargazers_count,
    created_at: data.created_at, pushed_at: data.pushed_at, archived: data.archived,
    license: data.license && data.license.spdx_id,
  };
  await chrome.storage.session.set({ [key]: { time: Date.now(), repo } });
  return repo;
}

async function getFavorites() {
  return (await chrome.storage.local.get({ favorites: [] })).favorites;
}

async function toggleFavorite(repo) {
  const favorites = await getFavorites();
  const rest = favorites.filter(item => item.full_name !== repo.full_name);
  if (rest.length === favorites.length) rest.unshift({ full_name: repo.full_name, html_url: repo.html_url });
  await chrome.storage.local.set({ favorites: rest });
}

function ago(date) {
  const days = Math.floor((Date.now() - new Date(date)) / DAY);
  const format = new Intl.RelativeTimeFormat("ar-u-nu-latn", { numeric: "auto" });
  if (days < 30) return format.format(-days, "day");
  if (days < 365) return format.format(-Math.floor(days / 30), "month");
  return format.format(-Math.floor(days / 365), "year");
}

function renderProject(repo) {
  const perDay = Math.floor(repo.stargazers_count / Math.max(Math.floor((Date.now() - new Date(repo.created_at)) / DAY), 1));
  const kinds = el("div", "", { className: "kinds" });
  kinds.append(...kindsOf(repo).map(label => el("span", label)));

  const facts = document.createElement("dl");
  const license = !repo.license ? "غير محددة" : repo.license === "NOASSERTION" ? "خاصة بالمشروع" : repo.license;
  for (const [label, value] of [
    ["النجوم", `${repo.stargazers_count.toLocaleString("en")} (${perDay.toLocaleString("en")} / يوم)`],
    ["آخر تحديث", ago(repo.pushed_at)],
    ["لغة البرمجة", repo.language || "غير محددة"],
    ["الرخصة", license],
  ]) facts.append(el("dt", label), el("dd", value));

  const prompt = explainPrompt(repo);
  const explain = el("a", "اشرح لي بالعربي", { className: "primary", target: "_blank", rel: "noopener",
    href: "https://claude.ai/new?q=" + encodeURIComponent(prompt) });
  // Copy too, in case Claude opens with an empty prompt box
  explain.addEventListener("click", () => { navigator.clipboard.writeText(prompt).catch(() => {}); });
  const translate = el("a", "ترجمة الصفحة", { target: "_blank", rel: "noopener",
    href: "https://translate.google.com/translate?sl=auto&tl=ar&u=" + encodeURIComponent(repo.html_url) });
  const save = el("button", "", { id: "save", type: "button" });
  save.addEventListener("click", async () => { await toggleFavorite(repo); await renderFavorites(); });
  const actions = el("div", "", { className: "actions" });
  actions.append(explain, translate, save);

  const project = $("project");
  project.dataset.repo = repo.full_name;
  project.replaceChildren(el("h2", repo.full_name, { dir: "ltr" }));
  if (kinds.childElementCount) project.append(kinds);
  project.append(el("p", repo.description || "بدون وصف", { dir: "auto" }), facts);
  if (repo.archived) project.append(el("p", "⚠️ المشروع مؤرشف، وصاحبه أوقف تطويره.", { className: "warn" }));
  project.append(actions);
  project.hidden = false;
}

async function renderFavorites() {
  const favorites = await getFavorites();
  $("count").textContent = favorites.length ? `(${favorites.length})` : "";
  $("favorites").replaceChildren(...(favorites.length ? favorites.map(repo => {
    const item = document.createElement("li");
    const remove = el("button", "✕", { type: "button", title: "حذف من المفضلة", ariaLabel: `حذف ${repo.full_name} من المفضلة` });
    remove.addEventListener("click", async () => { await toggleFavorite(repo); await renderFavorites(); });
    item.append(el("a", repo.full_name, { href: repo.html_url, target: "_blank", rel: "noopener", dir: "ltr" }), remove);
    return item;
  }) : [el("li", "احفظ أي مشروع يعجبك وستجده هنا.", { className: "empty" })]));

  const save = $("save");
  if (save) {
    const saved = favorites.some(repo => repo.full_name === $("project").dataset.repo);
    save.textContent = saved ? "★ محفوظ" : "☆ احفظه";
    save.setAttribute("aria-pressed", saved);
  }
}

async function start() {
  await renderFavorites();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const fullName = repoFromUrl(tab && tab.url);
  if (!fullName) {
    $("status").textContent = "افتح صفحة أي مشروع على GitHub، ثم اضغط أيقونة AI Radar لتفهمه بالعربي.";
    return;
  }
  try {
    renderProject(await fetchRepo(fullName));
    $("status").hidden = true;
    await renderFavorites();
  } catch (error) {
    $("status").textContent = error instanceof TypeError ? "تعذر الاتصال بـ GitHub. تأكد من الإنترنت." : error.message;
  }
}

start();
