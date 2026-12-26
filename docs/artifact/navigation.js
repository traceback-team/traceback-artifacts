(() => {
  const script = document.currentScript;
  if (!script) return;
  const root = new URL("./", script.src);
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("styles/navigation.css?v=20261229", root).href;
  document.head.append(css);

  const normalizePath = (url) => {
    const path = new URL(url, location.href).pathname.replace(/\/+$/, "");
    return path.endsWith("/index.html") ? path.slice(0, -11) : path;
  };
  const currentPath = normalizePath(location.href);
  const isIndex = normalizePath(location.href) === normalizePath(new URL("index.html", root));
  const resumeUrl = new URL("resume/index.html", root);
  const isResume = currentPath === normalizePath(resumeUrl);
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch {} },
  };
  const session = {
    get(key) { try { return sessionStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { sessionStorage.setItem(key, value); } catch {} },
  };
  const catalogCacheKey = "traceback-nav-catalog-v2";

  function collectionFromHash(catalog) {
    if (!isIndex) return null;
    let view;
    try { view = decodeURIComponent(location.hash.replace(/^#view=/, "")); } catch { return null; }
    const collectionMatch = view.match(/^collection:([^:]+)$/);
    if (collectionMatch) return collectionMatch[1];
    const subjectMatch = view.match(/^(?:subject|topic):([^:]+)/);
    if (!subjectMatch) return null;
    return catalog.subjects.find((subject) => subject.id === subjectMatch[1])?.collection || null;
  }

  function flatten(catalog) {
    const collections = new Map(catalog.collections.map((item) => [item.id, item]));
    const documents = [];
    for (const subject of catalog.subjects) {
      const collection = collections.get(subject.collection);
      for (const topic of subject.topics) {
        for (const artifact of topic.artifacts) {
          documents.push({ ...artifact, collection, subject, topic, absolute: new URL(artifact.href, root).href });
        }
      }
    }
    return { collections, documents };
  }

  function start(catalog) {
    const { collections, documents } = flatten(catalog);
    const current = documents.find((item) => normalizePath(item.absolute) === currentPath);
    let activeCollection = current?.collection.id || collectionFromHash(catalog) || storage.get("traceback-nav-collection") || "study";
    if (!collections.has(activeCollection)) activeCollection = "study";

    const header = document.createElement("header");
    header.className = "tb-global-header";
    header.innerHTML = `<button class="tb-menu" type="button" aria-label="문서 탐색 열기" aria-expanded="false" aria-controls="tb-sidebar">☰<span>목차</span></button><a class="tb-logo" href="${new URL("index.html", root).href}">TRACEBACK DOCS</a><nav class="tb-switch" aria-label="문서 영역 전환"></nav><a class="tb-resume-link" href="${resumeUrl.href}"${isResume ? ' aria-current="page"' : ""}>소개</a><div class="tb-context"><code>${escapeHtml(current?.id) || (isIndex ? "DOCS-HOME" : isResume ? "PROFILE-01" : "REFERENCE")}</code><span>${escapeHtml(current?.title || document.querySelector("h1")?.innerText?.replace(/\s+/g, " ").trim() || document.title)}</span></div><div class="tb-search-box"><input class="tb-search" type="search" aria-label="전체 문서 검색" placeholder="전체 문서 검색"><span class="tb-search-icon" aria-hidden="true">⌕</span></div><button class="tb-search-toggle" type="button" aria-label="전체 문서 검색 열기">⌕</button>`;
    document.body.prepend(header);

    const sidebar = document.createElement("aside");
    sidebar.className = "tb-sidebar";
    sidebar.id = "tb-sidebar";
    sidebar.setAttribute("aria-label", "문서 탐색");
    sidebar.innerHTML = `<div class="tb-sidebar-head"><strong>문서 탐색</strong><button class="tb-sidebar-close" type="button" aria-label="문서 탐색 닫기">×</button></div><div class="tb-sidebar-current"></div><nav class="tb-toc" aria-label="이 문서의 내용" hidden></nav><nav class="tb-tree" aria-label="전체 문서"></nav>`;
    document.body.append(sidebar);
    const backdrop = document.createElement("div");
    backdrop.className = "tb-sidebar-backdrop";
    backdrop.hidden = true;
    document.body.append(backdrop);
    const results = document.createElement("div");
    results.className = "tb-search-results";
    results.hidden = true;
    results.setAttribute("role", "region");
    results.setAttribute("aria-label", "검색 결과");
    document.body.append(results);

    const switcher = header.querySelector(".tb-switch");
    const tree = sidebar.querySelector(".tb-tree");
    const currentBox = sidebar.querySelector(".tb-sidebar-current");
    const menuButton = header.querySelector(".tb-menu");
    const search = header.querySelector(".tb-search");
    const searchToggle = header.querySelector(".tb-search-toggle");
    if (!isIndex) document.querySelectorAll("a[href]").forEach((link) => {
      if (!link.closest(".tb-global-header") && normalizePath(link.href) === normalizePath(new URL("index.html", root))) {
        link.classList.add("tb-redundant-index-link");
        // 숨긴 링크 뒤에 구분점만 남지 않게 한다.
        const next = link.nextSibling;
        if (next?.nodeType === Node.TEXT_NODE) next.textContent = next.textContent.replace(/^\s*·\s*/, "");
      }
    });

    function renderSwitcher() {
      switcher.innerHTML = [...collections.values()].map((collection) => `<button type="button" data-collection="${collection.id}" aria-pressed="${collection.id === activeCollection}">${escapeHtml(collection.title)}</button>`).join("");
      switcher.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
        activeCollection = button.dataset.collection;
        storage.set("traceback-nav-collection", activeCollection);
        renderSwitcher();
        renderTree(true);
        setSidebar(true);
      }));
    }

    function openStateKey() { return `traceback-nav-open:${activeCollection}`; }
    function scrollStateKey() { return `traceback-nav-scroll:${activeCollection}`; }
    function storedOpenKeys() {
      try { return new Set(JSON.parse(storage.get(openStateKey()) || "[]")); } catch { return new Set(); }
    }
    function saveTreeState() {
      const openKeys = [...tree.querySelectorAll("details[open][data-nav-key]")].map((detail) => detail.dataset.navKey);
      storage.set(openStateKey(), JSON.stringify(openKeys));
      storage.set(scrollStateKey(), String(tree.scrollTop));
    }

    function renderTree(animate = false) {
      const subjects = catalog.subjects.filter((subject) => subject.collection === activeCollection);
      const openKeys = storedOpenKeys();
      tree.innerHTML = subjects.map((subject) => {
        const subjectCurrent = current?.subject.id === subject.id;
        const topics = subject.topics.map((topic) => {
          const topicCurrent = subjectCurrent && current?.topic.id === topic.id;
          const topicKey = `${subject.id}/${topic.id}`;
          const links = topic.artifacts.map((artifact) => {
            const absolute = new URL(artifact.href, root).href;
            const active = normalizePath(absolute) === currentPath;
            return `<a class="tb-doc-link" href="${absolute}"${active ? ' aria-current="page"' : ""}><code>${escapeHtml(artifact.id)}</code><span>${escapeHtml(artifact.title)}</span></a>`;
          }).join("");
          return `<details class="tb-topic" data-nav-key="${topicKey}"${topicCurrent || openKeys.has(topicKey) ? " open" : ""}><summary>${escapeHtml(topic.title)}</summary>${links}</details>`;
        }).join("");
        return `<details class="tb-subject" data-nav-key="${subject.id}"${subjectCurrent || openKeys.has(subject.id) ? " open" : ""}><summary>${escapeHtml(subject.title)}</summary>${topics}</details>`;
      }).join("");
      const collection = collections.get(activeCollection);
      const currentInTree = current && current.collection.id === activeCollection;
      currentBox.innerHTML = currentInTree ? `<code>${escapeHtml(current.id)}</code><b>${escapeHtml(current.title)}</b><span>${escapeHtml(`${current.collection.title} / ${current.subject.title} / ${current.topic.title}`)}</span>` : `<code>${isIndex ? "DOCS-HOME" : escapeHtml(collection.label)}</code><b>${escapeHtml(collection.title)}</b><span>${isIndex ? "분야와 주제를 펼쳐 실제 문서를 선택하세요." : "현재 문서는 그대로 두고 이 영역의 트리를 탐색합니다."}</span>`;
      tree.scrollTop = Number(storage.get(scrollStateKey())) || 0;
      if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        tree.animate([
          { opacity: .35, transform: "translateX(-4px)" },
          { opacity: 1, transform: "translateX(0)" },
        ], { duration: 160, easing: "ease-out" });
        currentBox.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 140, easing: "ease-out" });
      }
    }

    // 긴 문서에서 현재 위치를 보여 준다. 숨은 탭의 제목은 제외하므로 열 때마다 다시 만든다.
    const toc = sidebar.querySelector(".tb-toc");
    let headings = [];
    function renderToc() {
      const area = document.querySelector("main") || document.body;
      headings = isIndex || isResume ? [] : [...area.querySelectorAll("h2")].filter((heading) => heading.getClientRects().length && !heading.closest("dialog,.tb-sidebar"));
      toc.hidden = headings.length < 3;
      if (toc.hidden) { toc.innerHTML = ""; return; }
      toc.innerHTML = `<b>이 문서의 내용</b><ol>${headings.map((heading, index) => `<li><button type="button" data-heading="${index}">${escapeHtml(heading.innerText.replace(/\s+/g, " ").trim())}</button></li>`).join("")}</ol>`;
      markToc();
    }
    function markToc() {
      if (toc.hidden || !document.body.classList.contains("tb-sidebar-open")) return;
      const reached = headings.reduce((last, heading, index) => heading.getClientRects().length && heading.getBoundingClientRect().top < 140 ? index : last, 0);
      toc.querySelectorAll("button").forEach((button, index) => {
        if (index === reached && button.getAttribute("aria-current") !== "true") button.scrollIntoView({ block: "nearest" });
        if (index === reached) button.setAttribute("aria-current", "true"); else button.removeAttribute("aria-current");
      });
    }
    toc.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (matchMedia("(max-width:1179px)").matches) setSidebar(false);
      const heading = headings[Number(button.dataset.heading)];
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start" });
    });
    let tocFrame = 0;
    window.addEventListener("scroll", () => { cancelAnimationFrame(tocFrame); tocFrame = requestAnimationFrame(markToc); }, { passive: true });
    document.addEventListener("click", (event) => {
      if (document.body.classList.contains("tb-sidebar-open") && event.target.closest("[role=tab],[data-tab]")) setTimeout(renderToc, 0);
    });

    // 다 읽은 뒤 갈 곳을 제목으로 알려 준다.
    function renderPager() {
      if (!current) return;
      const siblings = documents.filter((item) => item.subject.id === current.subject.id);
      const position = siblings.findIndex((item) => normalizePath(item.absolute) === currentPath);
      const link = (item, label, side) => item ? `<a class="tb-pager-${side}" href="${item.absolute}"><small>${label}${item.topic.id === current.topic.id ? "" : ` · ${escapeHtml(item.topic.title)}`}</small><b>${escapeHtml(item.title)}</b></a>` : "<span></span>";
      const pager = document.createElement("nav");
      pager.className = "tb-pager";
      pager.setAttribute("aria-label", "이전·다음 문서");
      pager.innerHTML = link(siblings[position - 1], "← 이전 문서", "previous") + link(siblings[position + 1], "다음 문서 →", "next");
      if (siblings.length > 1) (document.querySelector("footer.sources") || document.querySelector("main") || document.body).append(pager);
    }

    function setSidebar(open) {
      if (open) renderToc();
      document.body.classList.toggle("tb-sidebar-open", open);
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "문서 탐색 닫기" : "문서 탐색 열기");
      backdrop.hidden = !open || matchMedia("(min-width:1180px)").matches;
      if (open) markToc();
    }

    function renderResults(query) {
      const q = query.trim().toLocaleLowerCase();
      if (!q) { results.hidden = true; results.innerHTML = ""; return; }
      const matches = documents.filter((item) => [item.id, item.title, item.description, item.subject.title, item.topic.title].join(" ").toLocaleLowerCase().includes(q)).slice(0, 12);
      results.innerHTML = matches.length ? matches.map((item) => `<a href="${item.absolute}"><code>${escapeHtml(item.id)}</code><b>${escapeHtml(item.title)}</b><small>${escapeHtml(`${item.subject.title} / ${item.topic.title} · ${item.description}`)}</small></a>`).join("") : `<div class="tb-search-empty">일치하는 문서가 없습니다.</div>`;
      results.hidden = false;
    }

    renderSwitcher();
    renderTree(false);
    renderPager();
    setSidebar(false);
    void document.body.offsetWidth;
    document.body.classList.add("tb-nav-ready");
    menuButton.addEventListener("click", () => setSidebar(!document.body.classList.contains("tb-sidebar-open")));
    sidebar.querySelector(".tb-sidebar-close").addEventListener("click", () => { setSidebar(false); menuButton.focus(); });
    backdrop.addEventListener("click", () => setSidebar(false));
    search.addEventListener("input", () => renderResults(search.value));
    search.addEventListener("focus", () => renderResults(search.value));
    function setSearch(open) {
      header.classList.toggle("tb-searching", open);
      searchToggle.setAttribute("aria-label", open ? "전체 문서 검색 닫기" : "전체 문서 검색 열기");
      searchToggle.setAttribute("aria-expanded", String(open));
      if (open) search.focus(); else { search.value = ""; renderResults(""); }
    }
    searchToggle.addEventListener("click", () => setSearch(!header.classList.contains("tb-searching")));
    // 위·아래 화살표로 검색 입력과 결과 사이를 이동한다.
    function moveResult(event) {
      if (results.hidden || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
      const links = [...results.querySelectorAll("a")];
      if (!links.length) return;
      event.preventDefault();
      const next = links.indexOf(document.activeElement) + (event.key === "ArrowDown" ? 1 : -1);
      if (next < 0) search.focus(); else links[Math.min(next, links.length - 1)].focus();
    }
    search.addEventListener("keydown", moveResult);
    results.addEventListener("keydown", moveResult);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (header.classList.contains("tb-searching")) { setSearch(false); searchToggle.focus(); return; }
      if (results.contains(document.activeElement)) search.focus();
      results.hidden = true;
      if (matchMedia("(max-width:1179px)").matches && document.body.classList.contains("tb-sidebar-open")) { setSidebar(false); menuButton.focus(); }
    });
    document.addEventListener("click", (event) => { if (!header.contains(event.target) && !results.contains(event.target)) results.hidden = true; });
    tree.addEventListener("click", (event) => {
      if (event.target.closest("summary")) setTimeout(saveTreeState, 0);
      if (event.target.closest("a")) saveTreeState();
      if (event.target.closest("a") && matchMedia("(max-width:1179px)").matches) setSidebar(false);
    });
    tree.addEventListener("scroll", () => storage.set(scrollStateKey(), String(tree.scrollTop)), { passive: true });
  }

  // PDF에 접힌 설명을 포함한다. 문서가 직접 처리한 항목은 건드리지 않는다.
  let openedForPrint = [];
  window.addEventListener("beforeprint", () => {
    openedForPrint = [...document.querySelectorAll("details:not([open])")].filter((detail) => !detail.closest(".tb-sidebar"));
    openedForPrint.forEach((detail) => { detail.open = true; });
  });
  window.addEventListener("afterprint", () => {
    openedForPrint.forEach((detail) => { detail.open = false; });
    openedForPrint = [];
  });

  // 링크가 접힌 설명이나 다른 탭 안을 가리키면 먼저 펼친다.
  function revealTarget() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = id && document.getElementById(id);
    if (!target) return;
    let revealed = false;
    for (let node = target; node; node = node.parentElement) {
      if (node.tagName === "DETAILS" && !node.open) { node.open = true; revealed = true; }
      if (node.getAttribute("role") === "tabpanel" && node.hidden) {
        document.querySelector(`[role="tab"][aria-controls="${CSS.escape(node.id)}"]`)?.click();
        revealed = true;
      }
    }
    if (revealed) target.scrollIntoView({ block: "start" });
  }
  window.addEventListener("hashchange", revealTarget);
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    if (link && link.getAttribute("href") === location.hash) setTimeout(revealTarget, 0);
  });
  if (document.readyState === "complete") revealTarget(); else window.addEventListener("load", revealTarget, { once: true });

  async function loadCatalog() {
    try {
      const response = await fetch(new URL("catalog.json", root), { cache: "no-store" });
      if (!response.ok) throw new Error("catalog unavailable");
      const catalog = await response.json();
      session.set(catalogCacheKey, JSON.stringify(catalog));
      return catalog;
    } catch {
      try { return JSON.parse(session.get(catalogCacheKey)); } catch { return null; }
    }
  }
  const boot = async () => {
    const catalog = await loadCatalog();
    if (catalog) start(catalog);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true }); else boot();
})();
