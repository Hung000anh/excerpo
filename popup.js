/**
 * popup.js - Mạch nha Grabber
 * Refactored to use background script for long-running tasks.
 */

const SOURCES = [
  // 🇨🇳 Trung Quốc (Giản thể)
  Source17k,
  Source22biqu,
  SourceUukanshu,
  SourceJjwxc,
  SourceQidian,
  SourceBiquge,
  Source52shuku,
  SourceFanqienovel,
  Source69shuba,
  SourceNovel543,
  SourceIxdzs8,
  SourceBookQQ,
  SourceHetushu,
  SourceXbanxia,
  Source69shumi,
  SourceXbiquge,
  Source23qb,
  SourceShubaow,
  SourcePowanjuan,
  SourceShuhaige,
  // 🇹🇼 Đài Loan (Phồn thể)
  SourcePo18,
  SourceSto55,
  SourceSto9,
  SourceTwkan,
  SourceTtkan,
  SourceCzbooks,
  Source69shubatw,
  SourceAlicesw,
  // 🇯🇵 Nhật Bản
  SourceKakuyomu,
  SourceSyosetu,
  SourceSyosetuOrg,
  SourcePixiv,
  // 🌍 Âu Mỹ / Toàn cầu
  SourceRoyalRoad,
  SourceScribbleHub,
  SourceAo3,
  SourceNovelLunar,
  SourceFictionPress,
  SourceFoxaholic,
  SourceLnmtl,
  SourceFreewebnovel,
  SourceCardboardtranslation,
  SourceNoveldex,
  SourceNovelight,
  // 🇹🇷 Thổ Nhĩ Kỳ
  SourceFenrirScans,
  // 🇷🇺 Nga
  SourceRanobelib,
  // 🇧🇷 Brazil
  SourceCentralNovel,
  SourcePhoenixNovels,
  // 🇮🇩 Indonesia
  SourceIhuaben,
  SourceMeionovel,
  SourceNovelgo,
  SourceWbnovel,
  // 🇫🇷 Pháp
  SourceChireads,
  // 🇰🇷 Hàn Quốc
  SourceBookkor,
];
function getSource(url) {
  return SOURCES.find(s => s.pattern.test(url)) || null;
}


let currentLang = "vi";

function applyLanguage(lang) {
  currentLang = lang;

  // Update language toggle flag image and label
  const langFlagImg = document.getElementById("langFlagImg");
  const langName = document.getElementById("langName");
  const langToggle = document.getElementById("langToggle");
  if (langFlagImg) {
    if (lang === "vi") langFlagImg.src = "https://flagcdn.com/w20/vn.png";
    else if (lang === "en") langFlagImg.src = "https://flagcdn.com/w20/gb.png";
    else if (lang === "zh") langFlagImg.src = "https://flagcdn.com/w20/cn.png";
  }
  if (langName) langName.textContent = lang.toUpperCase();
  if (langToggle) {
    langToggle.title = TRANSLATIONS[lang].langToggleTitle;
    langToggle.dataset.i18nTitle = "langToggleTitle";
  }

  // Translate static elements in DOM
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key] !== undefined) {
      el.innerHTML = TRANSLATIONS[lang][key];
    }
  });

  document.querySelectorAll("[data-i18n-title]").forEach(el => {
    const key = el.dataset.i18nTitle;
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key] !== undefined) {
      el.title = TRANSLATIONS[lang][key];
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const key = el.dataset.i18nPlaceholder;
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key] !== undefined) {
      el.placeholder = TRANSLATIONS[lang][key];
    }
  });

  // Update select options
  document.querySelectorAll("select option[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key] !== undefined) {
      el.textContent = TRANSLATIONS[lang][key];
    }
  });

  // Re-run dynamic rendering to apply correct translations
  restoreState();
  renderBookkorDomains(SourceBookkor.customDomains);

  chrome.runtime.sendMessage({ type: "GET_TASK_STATUS" }, (task) => {
    if (task) {
      renderBackgroundProgress(task);
    }
  });
}

// ─── UI Helpers ──────────────────────────────────────────
const dom = {
  urlInput: document.getElementById("urlInput"),
  btnSubmit: document.getElementById("btnSubmit"),
  btnClearState: document.getElementById("btnClearState"),
  result: document.getElementById("result"),
  memeImg: document.getElementById("memeImg")
};

// ─── Bookkor Custom Domains ──────────────────────────────
function parseBookkorDomains(raw) {
  if (!raw) return [];
  const tokens = String(raw).split(/[\s,;\n]+/).map(t => t.trim()).filter(Boolean);
  const result = [];
  for (const token of tokens) {
    try {
      const candidate = /^https?:\/\//i.test(token) ? token : `https://${token.replace(/^\/+/, "")}`;
      const host = new URL(candidate).hostname.toLowerCase().replace(/\.+$/, "");
      if (host && host.includes(".") && /^[a-z0-9.-]+$/i.test(host) && !result.includes(host)) {
        result.push(host);
      }
    } catch {
      // Ignore invalid token
    }
  }
  return result;
}

function updateBookkorExampleUrl(domains) {
  const el = document.getElementById("bookkorExampleUrl");
  if (!el) return;
  const list = Array.isArray(domains) && domains.length > 0 ? domains : ["024.bookkor.com"];
  const activeDomain = list[list.length - 1];
  const sampleUrl = `https://${activeDomain}/%ED%99%94%EC%82%B0%EA%B7%80%ED%99%98`;
  el.dataset.url = sampleUrl;
  el.textContent = `bookkor → ${sampleUrl}`;
}

function renderBookkorDomains(domains) {
  const listEl = document.getElementById("bookkorDomainList");
  if (!listEl) return;
  listEl.innerHTML = "";

  const list = Array.isArray(domains) ? domains : [];
  updateBookkorExampleUrl(list);

  if (list.length === 0) {
    const emptyNote = document.createElement("span");
    emptyNote.style.cssText = "font-size:10px;color:#666;";
    emptyNote.textContent = TRANSLATIONS[currentLang]?.bookkorDomainsBuiltInNote || "Đang dùng mặc định (*.bookkor.com)";
    listEl.appendChild(emptyNote);
    return;
  }

  for (const domain of list) {
    const chip = document.createElement("span");
    chip.style.cssText = "display:inline-flex;align-items:center;gap:4px;background:#eef4ff;border:1px solid #c6dafc;color:#1a52b8;padding:2px 6px;border-radius:12px;font-size:11px;";

    const label = document.createElement("span");
    label.textContent = domain;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = "×";
    removeBtn.style.cssText = "background:none;border:none;color:#c0392b;padding:0 2px;font-size:13px;line-height:1;cursor:pointer;font-weight:bold;";
    removeBtn.addEventListener("click", () => {
      const next = SourceBookkor.customDomains.filter(d => d !== domain);
      saveBookkorDomains(next);
    });

    chip.appendChild(label);
    chip.appendChild(removeBtn);
    listEl.appendChild(chip);
  }
}

function saveBookkorDomains(domains) {
  const cleaned = Array.from(new Set((domains || []).map(d => String(d).trim().toLowerCase()).filter(Boolean)));
  SourceBookkor.setCustomDomains(cleaned);
  renderBookkorDomains(cleaned);
  chrome.storage.local.set({ bookkorDomains: cleaned });
}

// ─── Initialization ──────────────────────────────────────
async function init() {
  const data = await chrome.storage.local.get(["language", "bookkorDomains"]);
  const savedLang = data.language || "vi";
  if (Array.isArray(data.bookkorDomains)) {
    SourceBookkor.setCustomDomains(data.bookkorDomains);
  }

  // Set up language toggle & menu listeners
  const langToggle = document.getElementById("langToggle");
  const langMenu = document.getElementById("langMenu");
  if (langToggle && langMenu) {
    langToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      langMenu.classList.toggle("show");
    });

    document.addEventListener("click", () => {
      langMenu.classList.remove("show");
    });

    document.querySelectorAll(".lang-option").forEach(opt => {
      opt.addEventListener("click", async () => {
        const nextLang = opt.dataset.value;
        await chrome.storage.local.set({ language: nextLang });
        applyLanguage(nextLang);
        langMenu.classList.remove("show");
      });
    });
  }

  applyLanguage(savedLang);

  startMonitoringBackground();
  setupEventListeners();
  showRandomMeme();
}

// ─── Background Sync ─────────────────────────────────────
function startMonitoringBackground() {
  // Listen for progress updates from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'TASK_PROGRESS') {
      renderBackgroundProgress(message.data);
    }
  });

  // Check if there's already a task running
  chrome.runtime.sendMessage({ type: 'GET_TASK_STATUS' }, (task) => {
    if (task && task.status === 'running') {
      renderBackgroundProgress(task);
    }
  });
}

function renderBackgroundProgress(task) {
  const queueList = document.getElementById("queueList");
  const btnStop = document.getElementById("btnStopDownload");
  if (!queueList) return;

  const t = TRANSLATIONS[currentLang];

  if (task.status === 'running' || task.status === 'stopping') {
    btnStop.style.display = "block";
    btnStop.textContent = task.status === 'stopping' ? t.btnStopDownloadStopping : t.btnStopDownload;
    btnStop.disabled = task.status === 'stopping';

    const btnAll = document.getElementById("btnDownloadAll");
    if (btnAll) {
      btnAll.textContent = task.status === 'stopping' ? t.btnDownloadAllStopping : t.btnDownloadAllAddQueue;
      btnAll.disabled = task.status === 'stopping';
    }

    // Render Queue Items
    if (!task.queue || task.queue.length === 0) {
      queueList.innerHTML = `<div style="text-align:center;color:#999;font-size:11px;margin-top:20px;">${t.queueInitializing}</div>`;
    } else {
      queueList.innerHTML = task.queue.map((q, idx) => {
        const pct = Math.round((q.done / Math.max(1, q.total)) * 100);
        let statusStr = "";
        let color = "#333";
        if (q.status === 'running') {
          statusStr = t.statusRunning;
          color = "#1a73e8";
        } else if (q.status === 'pending') {
          statusStr = t.statusPending;
          color = "#f4b400";
        } else if (q.status === 'completed') {
          statusStr = t.statusCompleted;
          color = "#0f9d58";
        } else if (q.status === 'cancelled') {
          statusStr = t.statusCancelled;
          color = "#ea4335";
        }

        return `
          <div class="queue-item" style="display:flex;align-items:center;gap:6px;">
            <div style="font-size:11px;font-weight:bold;color:#aaa;min-width:18px;text-align:center;">#${idx + 1}</div>
            <div class="queue-item-info" style="flex:1;min-width:0;">
              <div class="queue-item-title" title="${q.bookName}">${q.bookName}</div>
              <div class="queue-item-status">
                <span style="color:${color};font-weight:bold;">${statusStr}</span> • ${q.done}/${q.total} ${t.chaptersUnit}
              </div>
              <div style="height:4px;background:#e0e0e0;border-radius:2px;overflow:hidden;margin-top:4px;">
                <div style="height:100%;width:${pct}%;background:${color};transition:width 0.3s;border-radius:2px;"></div>
              </div>
            </div>
            ${(q.status === 'running' || q.status === 'pending') ? `
              <button class="btn-cancel-book" data-url="${q.bookUrl}">X</button>
            ` : ''}
          </div>
        `;
      }).join("");

      // Add cancel event listeners
      document.querySelectorAll(".btn-cancel-book").forEach(btn => {
        btn.addEventListener("click", () => {
          btn.disabled = true;
          chrome.runtime.sendMessage({ type: 'CANCEL_BOOK', bookUrl: btn.dataset.url });
        });
      });
    }
  } else if (task.status === 'completed' || task.status === 'stopped' || task.status === 'error') {
    btnStop.style.display = "none";
    const btnAll = document.getElementById("btnDownloadAll");
    if (btnAll) {
      btnAll.disabled = false;
      btnAll.textContent = t.btnDownloadAllRetry;
    }
    queueList.innerHTML = `<div style="text-align:center;color:#999;font-size:11px;margin-top:20px;">${t.queueEmpty}</div>`;
  }
}

// Re-implement renderProgressBar locally since utils.js is not an ESM (or we can import it if we make it one)
// But for small// ─── Rendering Logic ──────────────────────────────────────
function renderPreview(d, source, url, tabId, resultDiv) {
  const t = TRANSLATIONS[currentLang];
  resultDiv.innerHTML = `
    <div style="display:flex;gap:12px;margin-top:8px;">
      ${d.coverImage
      ? `<img src="${d.coverImage}" style="width:80px;height:110px;object-fit:cover;border-radius:4px;flex-shrink:0;">`
      : `<div style="width:80px;height:110px;background:#eee;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#999;">No cover</div>`
    }
      <div style="flex:1;min-width:0;">
        <b style="font-size:14px;">${d.bookName || t.previewUnknownName}</b><br>
        <span style="color:#666;font-size:12px;">✍️ ${d.authorName || t.previewUnknownAuthor}</span><br>
        <span style="color:#999;font-size:11px;">ID: ${d.sourceBookCode || "?"}</span><br>
        ${d.description ? `<p style="font-size:12px;margin-top:6px;color:#444;">${d.description}...</p>` : ""}
        <a href="${d.url}" target="_blank" style="font-size:11px;">${t.previewViewSource}</a>
      </div>
    </div>

    <div style="margin-top:12px;border-top:1px solid #eee;padding-top:10px;">
      <button id="btnChapters" style="padding:6px 12px;background:#1a73e8;color:white;border:none;border-radius:4px;cursor:pointer;font-size:12px;">
        ${t.previewGetChapters}
      </button>
      <div id="chapterResult" style="margin-top:8px;width:100%;min-width:0;"></div>
    </div>
  `;

  document.getElementById("btnChapters").addEventListener("click", async () => {
    const chapterDiv = document.getElementById("chapterResult");
    chapterDiv.innerHTML = `<p style="font-size:12px;color:#666;">${t.previewFetchingChapters}</p>`;

    try {
      let chapters = [];
      if (source.fetchChapters) {
        chapters = await source.fetchChapters(url, (msg) => {
          const count = chapters.length;
          const formattedMsg = msg.replace("Đang lấy danh sách chương...", t.previewFetchingChapters)
            .replace("Đang lấy", t.previewFetchingChapters);
          chapterDiv.innerHTML = `
            <p style="font-size:12px;color:#666;">⏳ ${formattedMsg}</p>
            <p style="font-size:11px;color:#1a73e8;margin-top:2px;">${t.previewFoundChapters.replace("{count}", count)}</p>
          `;
        });
      } else {
        let currentTabId = tabId;
        if (!currentTabId) {
          const tab = await chrome.tabs.create({ url, active: false });
          currentTabId = tab.id;
        }
        chapters = await fetchChaptersFromTab(currentTabId, source);
      }

      if (!chapters.length) {
        chapterDiv.innerHTML = `<p style="color:red;font-size:12px;">${t.previewNoChapters}</p>`;
        return;
      }

      await chrome.storage.local.set({ lastState: { url, preview: d, chapters, timestamp: Date.now() } });
      await renderChapters(source, chapters, d.bookName, chapterDiv, tabId, url);
    } catch (err) {
      let errMsg = err.message;
      if (errMsg.includes("Timeout: danh sách chapter chưa render")) {
        errMsg = t.timeoutChapters;
      }
      chapterDiv.innerHTML = `<p style="color:red;font-size:12px;">${t.previewError.replace("{message}", errMsg)}</p>`;
    }
  });
}

async function renderChapters(source, chapters, bookName, chapterDiv, tabId, url) {
  const t = TRANSLATIONS[currentLang];
  const storage = await chrome.storage.local.get(["cachedFolder", "cachedFormat", "cachedConflictAction", "cachedSelectedChapters"]);
  const cacheObj = storage.cachedSelectedChapters;
  const useCache = cacheObj && cacheObj.url === url;

  chapterDiv.innerHTML = `
    <div style="margin:6px 0;background:#f5f5f5;padding:6px;border-radius:4px;border:1px solid #eee;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <p style="font-size:12px;color:#333;margin:0;">${t.chaptersCount.replace("{count}", chapters.length)}</p>
        <div>
          <button id="btnSelectAll" style="padding:2px 6px;font-size:10px;background:#e0e0e0;border:1px solid #ccc;border-radius:3px;cursor:pointer;color:#333;">${t.btnSelectAll}</button>
          <button id="btnDeselectAll" style="padding:2px 6px;font-size:10px;background:#e0e0e0;border:1px solid #ccc;border-radius:3px;cursor:pointer;color:#333;">${t.btnDeselectAll}</button>
        </div>
      </div>
      <div style="display:flex;gap:4px;align-items:center;">
        <label style="font-size:10px;color:#666;white-space:nowrap;">${t.quickSelectLabel}</label>
        <input type="text" id="quickSelectInput" style="flex:1;padding:4px;font-size:11px;border:1px solid #ccc;border-radius:3px;" placeholder="${t.quickSelectPlaceholder}">
        <button id="btnQuickSelect" style="padding:4px 8px;background:#1a73e8;color:white;border:none;border-radius:3px;cursor:pointer;font-size:10px;">${t.btnQuickSelect}</button>
      </div>
    </div>
    <div style="max-height:300px;overflow-y:auto;overflow-x:hidden;width:100%;border:1px solid #eee;border-radius:4px;margin-top:6px;">
      ${chapters.map((c, idx) => {
    const isVip = c.type === "vip";
    const icon = isVip ? "🔒" : c.type === "unvip" ? "🔓" : "";
    const isChecked = useCache ? cacheObj.selected.includes(idx) : true;
    let chapTitle = c.chapter_title;
    if (chapTitle.startsWith("Chương ")) {
      const num = chapTitle.replace("Chương ", "");
      chapTitle = t.chapterTitleDefault.replace("{number}", num);
    }
    return `
          <div style="font-size:11px;padding:4px 8px;border-bottom:1px solid #f0f0f0;display:flex;align-items:center;gap:6px;width:100%;min-width:0;">
            <input type="checkbox" class="chap-checkbox" data-idx="${idx}" ${isChecked ? 'checked' : ''}>
            <span style="color:#999;min-width:30px;">#${c.chapter_number}</span>
            <a href="${c.chapter_url}" target="_blank" style="flex:1;min-width:0;word-break:break-word;color:#1a73e8;text-decoration:none;line-height:1.3;padding:2px 0;">
              ${chapTitle}
            </a>
            <span style="width:20px;text-align:center;flex-shrink:0;">${icon}</span>
          </div>
        `;
  }).join('')}
    </div>
    <div style="margin-top:10px;background:#f5f5f5;padding:8px;border-radius:4px;border:1px solid #ddd;">
      <button id="btnDownloadAll" style="width:100%;padding:8px;background:#0f9d58;color:white;border:none;border-radius:4px;cursor:pointer;font-size:12px;font-weight:bold;">
        ${t.btnDownloadAll}
      </button>
      <div id="downloadProgress" style="margin-top:6px;font-size:11px;color:#666;min-height:16px;">
        ${t.downloadProgressDesc}
      </div>
    </div>
  `;

  const saveSelected = () => {
    const selected = Array.from(document.querySelectorAll(".chap-checkbox:checked")).map(cb => parseInt(cb.dataset.idx));
    chrome.storage.local.set({ cachedSelectedChapters: { url, selected } });
  };

  chapterDiv.addEventListener('change', (e) => {
    if (e.target.classList.contains('chap-checkbox')) saveSelected();
  });

  document.getElementById("btnSelectAll").addEventListener("click", () => {
    document.querySelectorAll(".chap-checkbox").forEach(cb => cb.checked = true);
    saveSelected();
  });
  document.getElementById("btnDeselectAll").addEventListener("click", () => {
    document.querySelectorAll(".chap-checkbox").forEach(cb => cb.checked = false);
    saveSelected();
  });

  document.getElementById("btnQuickSelect").addEventListener("click", () => {
    const val = document.getElementById("quickSelectInput").value;
    const parts = val.replace(/#/g, '').split(/[, ]+/);
    // Uncheck all first
    document.querySelectorAll(".chap-checkbox").forEach(cb => cb.checked = false);
    parts.forEach(p => {
      p = p.trim();
      if (!p) return;
      if (p.includes('-')) {
        const [start, end] = p.split('-').map(Number);
        if (start && end) {
          for (let i = start; i <= end; i++) {
            const cb = document.querySelector(`.chap-checkbox[data-idx="${i - 1}"]`);
            if (cb) cb.checked = true;
          }
        }
      } else {
        const num = Number(p);
        if (num) {
          const cb = document.querySelector(`.chap-checkbox[data-idx="${num - 1}"]`);
          if (cb) cb.checked = true;
        }
      }
    });
    saveSelected();
  });

  // Download all button sends message to background
  document.getElementById("btnDownloadAll").addEventListener("click", async () => {
    const btnAll = document.getElementById("btnDownloadAll");
    const checkboxes = document.querySelectorAll(".chap-checkbox:checked");
    const filteredChapters = Array.from(checkboxes).map(cb => chapters[parseInt(cb.dataset.idx)]);

    if (filteredChapters.length === 0) {
      alert(t.alertNoChaptersSelected);
      return;
    }

    const storage = await chrome.storage.local.get(["cachedFolder", "cachedFormat", "cachedConflictAction", "cachedFileNameFormat"]);
    const format = storage.cachedFormat || "docx";
    const folderName = storage.cachedFolder || "Excerpo";
    const conflictAction = storage.cachedConflictAction || "uniquify";
    const nameFormat = storage.cachedFileNameFormat || "#{index}_{title}";

    btnAll.disabled = true;
    btnAll.textContent = t.sendingChapters.replace("{count}", filteredChapters.length);

    // Attach per-chapter metadata
    const enrichedChapters = filteredChapters.map(c => ({
      ...c,
      bookName,
      bookUrl: url,
      folderName,
      format,
      conflictAction,
      nameFormat
    }));

    chrome.runtime.sendMessage({
      type: 'ADD_TO_BATCH_DOWNLOAD',
      data: { chapters: enrichedChapters, openAd: true }
    }, (response) => {
      if (!response) {
        btnAll.disabled = false;
        btnAll.textContent = t.errorBgConnection;
      } else {
        btnAll.textContent = t.successSentBg;

        // Removed automatic switch to queue tab to keep ad tab active

        // Re-enable button after 2 seconds so user can crawl another book and queue it
        setTimeout(() => {
          btnAll.disabled = false;
          btnAll.textContent = t.btnDownloadAll;
        }, 2000);
      }
    });
  });

  // Removed individual download buttons logic
}

// ─── Fetching Logic ───────────────────────────────────────
async function fetchChaptersFromTab(tabId, source) {
  const selector = source.chapterListSelector || "#chaptercontainerinner a.listchapitem";
  let found = false;
  for (let i = 0; i < 20; i++) {
    const [{ result: count }] = await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      args: [selector],
      func: (sel) => document.querySelectorAll(sel).length
    });
    if (count > 0) { found = true; break; }
    await new Promise(r => setTimeout(r, 500));
  }

  if (!found) throw new Error("Timeout: danh sách chapter chưa render");

  const [{ result: chapters }] = await chrome.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    args: [selector, source.name],
    func: (sel, sourceName) => {
      const elements = [...document.querySelectorAll(sel)];
      return elements.map((el, i) => {
        let url = el.href;
        if (sourceName === 'sangtacviet') {
          const parent = el.parentElement;
          const urlKey = Object.keys(parent).find(k => !k.startsWith("__") && !k.startsWith("jQuery"));
          const path = urlKey ? parent[urlKey] : null;
          url = path ? `https://sangtacviet.com${path}` : null;
        }
        return {
          chapter_number: i + 1,
          chapter_title: el.textContent?.trim() || el.getAttribute("title")?.trim() || `Chương ${i + 1}`,
          chapter_url: url,
          type: el.classList.contains("vip") ? "vip" : el.classList.contains("unvip") ? "unvip" : "normal",
        };
      }).filter(c => c.chapter_url);
    }
  });

  return chapters;
}

async function fetchIndividualChapter(source, chapter) {
  const tab = await chrome.tabs.create({ url: chapter.chapter_url, active: false });
  await new Promise(r => {
    function listener(tid, info) { if (tid === tab.id && info.status === 'complete') { chrome.tabs.onUpdated.removeListener(listener); r(); } }
    chrome.tabs.onUpdated.addListener(listener);
  });

  // Chờ cho đến khi nội dung render xong (giống background.js)
  for (let i = 0; i < 30; i++) {
    const [{ result: ok }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN",
      args: [source.name, source.chapterContentSelector],
      func: (sourceName, contentSelector) => {
        const contentEl = document.querySelector(contentSelector || "div[id^='cld-']");
        return !!contentEl;
      }
    });

    if (ok) {
      break;
    }
    await new Promise(r => setTimeout(r, 500));
  }

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN",
      args: [chapter.chapter_url, null, chapter.chapter_number, chapter.chapter_title, source.name, source.chapterTitleSelector, source.chapterContentSelector],
      func: (url, alertMsg, num, title, sourceName, titleSelector, contentSelector) => {
        if (alertMsg) return { chapter_title: title, chapter_url: url, content: "LỖI:\n" + alertMsg };
        let chapterTitle = title;
        let paragraphs = [];

        const titleEl = document.querySelector(titleSelector || "h1, h2");
        const container = document.querySelector(contentSelector || "div[id^='cld-']");

        if (container) {
          chapterTitle = title;
          const clone = container.cloneNode(true);
          clone.querySelectorAll([
            "script", "style", "iframe", "i[t]",
            ".has-text-centered", ".chapter-control", ".is-size-2", ".mt-4", ".mb-4",
            ".copy", ".author-say", ".qrcode", ".chapter_text_ad",
            "#banner_content",
          ].join(", ")).forEach(el => el.remove());

          const pTags = clone.querySelectorAll("p");
          if (pTags.length > 0) {
            paragraphs = Array.from(pTags).map(p => p.textContent.trim()).filter(s => s.length > 0);
          } else {
            clone.querySelectorAll("br").forEach(br => br.replaceWith("\n"));
            paragraphs = clone.textContent.split("\n").map(s => s.trim()).filter(s => s.length > 0);
          }
        } else {
          return { chapter_title: title, chapter_url: url, content: "Lỗi tải nội dung" };
        }

        return { chapter_title: chapterTitle, content: paragraphs.join("\n\n"), chapter_url: url, chapter_number: num };
      }
    });
    return result;
  } finally {
    chrome.tabs.remove(tab.id);
  }
}

async function downloadChapterAsDocx(chapter) {
  // Relying on global docx from popup.html
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docx;
  const paragraphs = [
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(chapter.chapter_title)] }),
    ...(chapter.content || "").split("\n\n").map(text => new Paragraph({ children: [new TextRun({ text, size: 24 })] }))
  ];
  const doc = new Document({ sections: [{ children: paragraphs }] });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;

  const isContentError = !chapter.content ||
    chapter.content.includes("NỘI DUNG CHƯA TẢI ĐƯỢC") ||
    chapter.content.includes("Hệ thống không tìm thấy nội dung") ||
    chapter.content.includes("Lỗi tải nội dung") ||
    chapter.content.includes("Lỗi:") ||
    chapter.content.length < 100;
  const prefix = isContentError ? "ERROR_" : "";

  // const stt = chapter.chapter_number;
  // a.download = `${prefix}STT${stt}_${chapter.chapter_title.replace(/[\\/:*?"<>|]/g, "_")}.docx`;
  const sttFormatted = String(chapter.chapter_number).padStart(5, '0');
  a.download = `${prefix}chuong-${sttFormatted}_${chapter.chapter_title.replace(/[\\/:*?"<>|]/g, "_")}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── State Management ─────────────────────────────────────
async function restoreState() {
  const data = await chrome.storage.local.get("lastState");
  if (!data.lastState) return;

  const { url, preview, chapters } = data.lastState;
  const source = getSource(url);
  if (!source) return;

  dom.urlInput.value = url;
  renderPreview(preview, source, url, null, dom.result);

  if (chapters && chapters.length) {
    await renderChapters(source, chapters, preview.bookName, document.getElementById("chapterResult"), null, url);
  }
}

// ─── Events ──────────────────────────────────────────────
function setupEventListeners() {
  dom.btnClearState.addEventListener("click", async () => {
    await chrome.storage.local.remove("lastState");
    dom.urlInput.value = "";
    dom.result.innerHTML = "";
  });

  dom.btnSubmit.addEventListener("click", async () => {
    const url = dom.urlInput.value.trim();
    if (!url) return;

    const source = getSource(url);
    if (!source) { alert(TRANSLATIONS[currentLang].invalidUrl); return; }

    dom.result.innerHTML = `<p>${TRANSLATIONS[currentLang].openingPage}</p>`;
    const tab = await chrome.tabs.create({ url, active: false });

    // Polling for DOM readiness instead of waiting for complete load
    let d = null;
    let html = "";
    for (let i = 0; i < 60; i++) {
      try {
        const [{ result: currentHtml }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "MAIN",
          func: () => document.documentElement ? document.documentElement.outerHTML : "",
        });
        if (currentHtml) {
          html = currentHtml;
          const parsed = source.parsePreview(currentHtml, url);
          if (parsed && parsed.bookName) {
            d = parsed;
            break;
          }
        }
      } catch (err) {
        // Ignore errors during navigation or before document exists
      }
      await new Promise(r => setTimeout(r, 500));
    }

    if (!d) {
      d = source.parsePreview(html, url);
    }

    // Chuyển ảnh thành base64 trong tab gốc để tránh bị chặn hiển thị (chống hotlink)
    if (d.coverImage && d.coverImage.startsWith("http")) {
      try {
        const [{ result: base64Img }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: "MAIN",
          args: [d.coverImage],
          func: async (imgUrl) => {
            try {
              const _u = new URL(imgUrl);
              if (!['http:', 'https:'].includes(_u.protocol)) return null;
              if (/^(localhost$|127\.\d+\.\d+\.\d+$|10\.\d+\.\d+\.\d+$|192\.168\.\d+\.\d+$|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$|0\.\d+\.\d+\.\d+$|169\.254\.\d+\.\d+$|\[::1\]$|\[::\]$|\[fe80:)/i.test(_u.hostname)) return null;
              const res = await fetch(imgUrl);
              const blob = await res.blob();
              return await new Promise(resolve => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(blob);
              });
            } catch (e) { return null; }
          }
        });
        if (base64Img) d.coverImage = base64Img;
      } catch (err) {
        console.warn("Lỗi tải ảnh blob:", err);
      }
    }

    await chrome.storage.local.set({ lastState: { url, preview: d, chapters: null, timestamp: Date.now() } });
    renderPreview(d, source, url, tab.id, dom.result);
  });

  document.querySelectorAll(".example-url").forEach(el => {
    el.addEventListener("click", () => {
      dom.urlInput.value = el.dataset.url;
      dom.urlInput.focus();
    });
  });

  // Collapse long example lists and add a Show more / Collapse button
  function setupExampleCollapsible(limit = 5) {
    const containers = document.querySelectorAll('.examples > div');
    containers.forEach(container => {
      const spans = Array.from(container.querySelectorAll('.example-url'));
      if (spans.length <= limit) return;
      // hide extras
      spans.forEach((s, idx) => {
        if (idx >= limit) s.style.display = 'none';
      });

      let expanded = false;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `${TRANSLATIONS[currentLang].xemThem.replace("{count}", spans.length - limit)}`;
      btn.style.cssText = 'display:block;margin-top:8px;padding:2px 6px;font-size:11px;color:#000;background:#fafafa;border:1px solid #ccc;border-radius:4px;cursor:pointer;';

      btn.addEventListener('click', () => {
        expanded = !expanded;
        if (expanded) {
          spans.forEach(s => s.style.display = '');
          btn.textContent = TRANSLATIONS[currentLang].thuGon;
        } else {
          spans.forEach((s, idx) => { s.style.display = (idx >= limit) ? 'none' : ''; });
          btn.textContent = `${TRANSLATIONS[currentLang].xemThem.replace("{count}", spans.length - limit)}`;
        }
      });

      container.appendChild(btn);
    });
  }

  setupExampleCollapsible(5);

  // Load initial settings
  chrome.storage.local.get(["cachedFolder", "cachedFormat", "cachedConflictAction", "chapterDelay", "cachedFileNameFormat"], (s) => {
    document.getElementById("settingFolder").value = s.cachedFolder || "Excerpo";
    document.getElementById("settingFormat").value = s.cachedFormat || "docx";
    document.getElementById("settingConflict").value = s.cachedConflictAction || "uniquify";
    document.getElementById("settingDelay").value = (s.chapterDelay !== undefined) ? s.chapterDelay : 60;
    document.getElementById("settingFileNameFormat").value = s.cachedFileNameFormat || "#{index}_{title}";
  });

  // Auto-save settings on change
  const saveSettings = () => {
    const folder = document.getElementById("settingFolder").value.trim() || "Excerpo";
    const format = document.getElementById("settingFormat").value;
    const conflict = document.getElementById("settingConflict").value;
    const nameFormat = document.getElementById("settingFileNameFormat").value.trim() || "#{index}_{title}";
    let delay = parseInt(document.getElementById("settingDelay").value);
    if (isNaN(delay) || delay < 0) delay = 60;

    chrome.storage.local.set({
      cachedFolder: folder,
      cachedFormat: format,
      cachedConflictAction: conflict,
      chapterDelay: delay,
      cachedFileNameFormat: nameFormat
    });
  };

  document.getElementById("settingFolder").addEventListener("input", saveSettings);
  document.getElementById("settingFormat").addEventListener("change", saveSettings);
  document.getElementById("settingConflict").addEventListener("change", saveSettings);
  document.getElementById("settingDelay").addEventListener("input", saveSettings);
  document.getElementById("settingFileNameFormat").addEventListener("input", saveSettings);

  // Bookkor custom domain controls
  const bookkorInput = document.getElementById("settingBookkorDomainInput");
  const btnAddBookkor = document.getElementById("btnAddBookkorDomain");
  const btnResetBookkor = document.getElementById("btnResetBookkorDomains");
  const btnGoBookkorSettings = document.getElementById("btnGoBookkorSettings");

  const commitBookkorInput = () => {
    if (!bookkorInput) return;
    const raw = bookkorInput.value.trim();
    if (!raw) return;
    const parsed = parseBookkorDomains(raw);
    if (parsed.length === 0) {
      bookkorInput.style.borderColor = "#ea4335";
      return;
    }
    bookkorInput.style.borderColor = "#ccc";
    const merged = Array.from(new Set([...SourceBookkor.customDomains, ...parsed]));
    saveBookkorDomains(merged);
    bookkorInput.value = "";
  };

  if (bookkorInput) {
    bookkorInput.addEventListener("input", () => {
      bookkorInput.style.borderColor = "#ccc";
    });
    bookkorInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitBookkorInput();
      }
    });
    bookkorInput.addEventListener("blur", commitBookkorInput);
  }

  if (btnAddBookkor) {
    btnAddBookkor.addEventListener("click", commitBookkorInput);
  }

  if (btnResetBookkor) {
    btnResetBookkor.addEventListener("click", () => {
      if (bookkorInput) {
        bookkorInput.value = "";
        bookkorInput.style.borderColor = "#ccc";
      }
      saveBookkorDomains(["024.bookkor.com"]);
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.bookkorDomains && Array.isArray(changes.bookkorDomains.newValue)) {
      SourceBookkor.setCustomDomains(changes.bookkorDomains.newValue);
      renderBookkorDomains(changes.bookkorDomains.newValue);
    }
  });

  // Main tab switcher
  const tabs = document.querySelectorAll(".nav-tab");
  const panels = document.querySelectorAll(".tab-panel");

  window.switchTab = (targetTab) => {
    tabs.forEach(t => {
      if (t.dataset.tab === targetTab) {
        t.classList.add("active");
      } else {
        t.classList.remove("active");
      }
    });

    panels.forEach(p => {
      if (p.id === `panel-${targetTab}`) {
        p.classList.add("active");
      } else {
        p.classList.remove("active");
      }
    });

    if (targetTab === "queue") {
      chrome.runtime.sendMessage({ type: 'GET_TASK_STATUS' }, (task) => {
        if (task) {
          renderBackgroundProgress(task);
        }
      });
    }
  };

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      window.switchTab(tab.dataset.tab);
    });
  });

  if (btnGoBookkorSettings) {
    btnGoBookkorSettings.addEventListener("click", () => {
      window.switchTab("settings");
      if (bookkorInput) bookkorInput.focus();
    });
  }

  // Global stop button
  const btnStop = document.getElementById("btnStopDownload");
  if (btnStop) {
    btnStop.addEventListener("click", () => {
      btnStop.disabled = true;
      btnStop.textContent = TRANSLATIONS[currentLang].btnStopDownloadStopping;
      chrome.runtime.sendMessage({ type: 'STOP_BATCH_DOWNLOAD' });
    });
  }

}

function showRandomMeme() {
  // Logic remains the same
}

init();
