// bookkor source (e.g. https://024.bookkor.com/)
const DEFAULT_BOOKKOR_DOMAINS = ["024.bookkor.com"];

function _buildBookkorPattern(domains) {
  const merged = Array.from(new Set([
    "bookkor.com",
    ...DEFAULT_BOOKKOR_DOMAINS,
    ...(Array.isArray(domains) ? domains : [])
  ]))
    .map((d) => String(d).trim().toLowerCase())
    .filter(Boolean);

  const hostAlternatives = merged
    .map((d) => `(?:[a-z0-9-]+\\.)?${d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)
    .join("|");

  return new RegExp(
    `^https?:\\/\\/(?:${hostAlternatives})\\/(?!(?:bookmark|signin|signup|notice|inquiry|board|mypage|api|storage|img|build|data|live\\.html|BLGL|일반소설|성인소설|완결소설|번역소설|%EC%9D%BC%EB%B0%98%EC%86%8C%EC%84%A4|%EC%84%B1%EC%9D%B8%EC%86%8C%EC%84%A4|%EC%99%84%EA%B2%B0%EC%86%8C%EC%84%A4|%EB%B2%88%EC%97%AD%EC%86%8C%EC%84%A4)(?:\\/|\\?|$))[^/?#]+\\/?(?:\\?[^#]*)?(?:#.*)?$`,
    "i"
  );
}

function _parseBookkorPageData(doc) {
  try {
    const script = doc.querySelector('script[data-page="app"]');
    if (script && script.textContent) {
      return JSON.parse(script.textContent);
    }
    const appEl = doc.querySelector('[data-page]');
    const raw = appEl?.getAttribute('data-page');
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Fallback to DOM selectors
  }
  return null;
}

const SourceBookkor = {
  name: "bookkor",
  maxWorkers: 1,
  downloadDelay: 2000,
  customDomains: [...DEFAULT_BOOKKOR_DOMAINS],
  pattern: _buildBookkorPattern(DEFAULT_BOOKKOR_DOMAINS),

  setCustomDomains(domains) {
    const next = Array.isArray(domains)
      ? Array.from(new Set(domains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)))
      : [...DEFAULT_BOOKKOR_DOMAINS];
    this.customDomains = next;
    this.pattern = _buildBookkorPattern(next);
  },

  // ── Preview config ─────────────────────────────────────────────────────────
  preview: {
    fields: {
      bookName: {
        custom: (doc) => {
          const page = _parseBookkorPageData(doc);
          if (page) {
            if (page.component !== "contents/List") return null;
            return page.props?.comic?.title?.trim() || null;
          }
          if (!doc.querySelector("a.ep-a, a[data-ep], [data-testid='genre-row']")) return null;
          return doc.querySelector("section h1")?.textContent?.trim() || null;
        }
      },
      authorName: {
        custom: (doc) => {
          const page = _parseBookkorPageData(doc);
          const author = page?.props?.comic?.author?.trim();
          if (author) return author;

          const metaRow = doc.querySelector("section .mt-2.flex.flex-wrap");
          if (!metaRow) return null;
          const spans = Array.from(metaRow.querySelectorAll("span.inline-flex.items-center"));
          const authorSpan = spans.find(
            (s) => !s.classList.contains("border") && !s.classList.contains("font-semibold")
          );
          return authorSpan?.textContent?.trim() || null;
        }
      },
      coverImage: {
        custom: (doc, url) => {
          const page = _parseBookkorPageData(doc);
          if (page) {
            const thumb = page.props?.comic?.thumbnail;
            if (!thumb) return null;
            try {
              return new URL(`/storage/${thumb.replace(/^\/+/, "")}`, url).href;
            } catch {
              return null;
            }
          }
          const img = doc.querySelector("section img[src*='/storage/']:not([aria-hidden='true'])")
            || doc.querySelector("section img.object-cover:not([aria-hidden='true'])");
          const src = img?.getAttribute("src");
          if (!src) return null;
          try {
            return new URL(src, url).href;
          } catch {
            return src;
          }
        }
      },
      description: {
        custom: (doc) => {
          const page = _parseBookkorPageData(doc);
          const desc = page?.props?.comic?.description?.trim();
          if (desc) return desc.length > 200 ? desc.slice(0, 200) + "…" : desc;
          const text = doc.querySelector("section p.line-clamp-4")?.textContent?.trim() || "";
          return text ? (text.length > 200 ? text.slice(0, 200) + "…" : text) : null;
        }
      },
      sourceBookCode: {
        custom: (doc, url) => {
          const page = _parseBookkorPageData(doc);
          if (page?.props?.comic?.id != null) return String(page.props.comic.id);
          try {
            return decodeURIComponent(new URL(url).pathname.replace(/^\/+|\/+$/g, ""));
          } catch {
            return "";
          }
        }
      }
    }
  },

  // ── Chapters config ────────────────────────────────────────────────────────
  chapters: {
    method: "custom",
    custom: async (url, progressCallback) => {
      const parsedUrl = new URL(url);
      const baseNovelUrl = `${parsedUrl.origin}${parsedUrl.pathname.replace(/\/+$/, "")}`;

      progressCallback("Đang lấy danh sách chương...");
      const resp = await fetch(baseNovelUrl, {
        headers: { "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const html = await resp.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const pageData = _parseBookkorPageData(doc);
      if (!pageData || pageData.component !== "contents/List") {
        throw new Error("Không tìm thấy dữ liệu truyện trên trang Bookkor");
      }

      const comic = pageData.props?.comic;
      const encodedSlug = comic?.slug
        ? comic.slug.split("/").map((s) => encodeURIComponent(s)).join("/")
        : parsedUrl.pathname.replace(/^\/+|\/+$/g, "");
      const buildChapterUrl = (epSlug) =>
        `${parsedUrl.origin}/${encodedSlug}/${encodeURIComponent(epSlug)}`;

      let rows = null;
      if (pageData.version) {
        progressCallback("Đang lấy toàn bộ danh sách chương...");
        try {
          const partialResp = await fetch(baseNovelUrl, {
            headers: {
              "X-Inertia": "true",
              "X-Inertia-Version": pageData.version,
              "X-Inertia-Partial-Component": "contents/List",
              "X-Inertia-Partial-Data": "episodesAll",
              "Accept": "application/json, text/plain, */*",
              "X-Requested-With": "XMLHttpRequest"
            }
          });
          if (partialResp.ok) {
            const partialJson = await partialResp.json();
            const allRows = partialJson?.props?.episodesAll?.rows;
            if (Array.isArray(allRows) && allRows.length > 0) {
              rows = allRows;
            }
          }
        } catch (e) {
          console.warn("[bookkor] episodesAll failed, falling back to pagination:", e);
        }
      }

      // Fallback: paginate ?page=1..last if episodesAll did not return data
      if (!rows) {
        const epPages = pageData.props?.epPages || {};
        const lastPage = Math.max(1, Number(epPages.last) || 1);
        const total = Number(pageData.props?.episodesTotal) || 0;
        const initialEps = Array.isArray(pageData.props?.episodes) ? pageData.props.episodes : [];

        if (lastPage === 1 && (initialEps.length >= total || total === 0)) {
          rows = initialEps;
        } else {
          rows = [];
          for (let p = 1; p <= lastPage; p++) {
            progressCallback(`Đang lấy danh sách chương (trang ${p}/${lastPage})...`);
            const pageResp = await fetch(`${baseNovelUrl}?page=${p}`, {
              headers: { "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }
            });
            if (!pageResp.ok) throw new Error(`HTTP ${pageResp.status} tại trang ${p}`);
            const pageHtml = await pageResp.text();
            const pageDoc = new DOMParser().parseFromString(pageHtml, "text/html");
            const nextData = _parseBookkorPageData(pageDoc);
            const pageEps = nextData?.props?.episodes;
            if (Array.isArray(pageEps)) {
              rows.push(...pageEps);
            }
            if (p < lastPage) await new Promise((r) => setTimeout(r, 150));
          }
        }
      }

      // Bookkor returns episodes newest-first (desc); reverse to chronological order
      const ordered = [...rows].reverse();
      const seen = new Set();
      const chapters = [];

      for (const row of ordered) {
        if (!Array.isArray(row) || !row[2]) continue;
        const chapterUrl = buildChapterUrl(String(row[2]));
        if (seen.has(chapterUrl)) continue;
        seen.add(chapterUrl);

        chapters.push({
          chapter_number: chapters.length + 1,
          chapter_title: String(row[1] || `Chương ${chapters.length + 1}`).replace(/\s+/g, " ").trim(),
          chapter_url: chapterUrl,
          type: "normal"
        });
      }

      return chapters;
    }
  },

  // ── Content config ─────────────────────────────────────────────────────────
  content: {
    readySelector: "article.novel-reader",
    type: "custom",
    selector: "article.novel-reader",
    remove: ["script", "style", ".ad", ".ads", ".advertisement"],
    customExtract: (sel, _type, removeArr) => {
      const container = document.querySelector(sel);
      if (!container) return null;

      const clone = container.cloneNode(true);
      const toRemove = ["script", "style", "iframe", ...(removeArr || [])].join(",");
      if (toRemove) clone.querySelectorAll(toRemove).forEach((el) => el.remove());

      clone.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));

      const pTags = Array.from(clone.querySelectorAll("p"));
      const paragraphs = (pTags.length > 0 ? pTags : [clone]).flatMap((el) =>
        el.textContent
          .replace(/\u00A0/g, " ")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean)
      );

      return paragraphs.length > 0 ? { paragraphs } : null;
    }
  },

  // ── Public API ─────────────────────────────────────────────────────────────
  parsePreview(html, url) {
    return parsePreview(html, url, this.preview);
  },
  fetchChapters(url, progressCb) {
    return parseChapters(url, this.chapters, progressCb);
  }
};
