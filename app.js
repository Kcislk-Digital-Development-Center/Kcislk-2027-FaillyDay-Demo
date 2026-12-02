(function () {
  "use strict";

  const bookingRules = window.FamilyDayBooking;
  const locale = window.FamilyDayI18n;
  const { t } = locale;
  const demo = window.FamilyDayDemo;
  const { zones: directory, mapRegions } = window.FamilyDayDirectory;
  const directoryById = new Map(directory.map(zone => [zone.id, zone]));
  const directoryByLocation = new Map(directory.map(zone => [zone.location, zone]));
  const eventDate = "2027-01-23";
  const festivalMotion = createFestivalMotion();
  const storageKey = "kcislk-2027-family-day-github-demo-v1";
  const accountKey = storageKey + "-account";
  const taipeiClock = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  });
  const mealPickupClock = new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  });
  const money = new Intl.NumberFormat("zh-TW");
  const pages = {
    login: "選擇示範角色", home: "首頁", schedule: "活動行程", directory: "地圖導覽", workshops: "手作報名",
    activity: "活動介紹", bookings: "我的報名", staff: "活動工作人員報到", vendor: "攤位報到", meal: "便當領取"
  };
  const familyPages = new Set(["home", "schedule", "directory", "workshops", "activity", "bookings"]);
  const roles = {
    family: { page: "home", accountId: "FD001", name: "教職員／眷屬", icon: "people", description: "行程・手作・QR Code" },
    "event-staff": { page: "staff", accountId: "STAFF001", name: "活動報到人員", icon: "qr", description: "入口與各場報到" },
    vendor: { page: "vendor", accountId: "VENDOR001", name: "廠商／攤位人員", icon: "market", description: "風土博覽會報到" },
    "meal-staff": { page: "meal", accountId: "MEAL001", name: "領餐人員", icon: "meal", description: "領餐・統計・匯出" }
  };
  const accountsById = new Map([...demo.accounts, ...demo.staffAccounts].map(account => [account.id, account]));

  const ui = {
    scheduleGroup: "全部", scheduleDemoEnabled: true, scheduleDemoTime: "10:40", directoryJumpHash: "",
    directoryMapMode: "depth", directoryMapHash: "",
    staffSession: "", staffCode: "",
    lookupCode: null, staffMessage: "", importPreview: null, importMessage: "", mealCode: "", mealImportRows: null
  };
  const demoSessions = bookingRules.readSessions(demo.sessionDocument);
  let memoryState = {
    version: 1, source: "demo", catalogVersion: demo.catalogVersion, sessions: demoSessions,
    bookings: demo.bookings, entrance: [], mealPickups: demo.mealPickups
  };
  let currentAccount = accountsById.get(readStoredAccount()) ?? null;
  let bookingDialog = null;
  let directoryMap = null;
  let mealCamera = null;
  let toastTimeout;

  const main = document.getElementById("main-content");
  const accountButton = document.getElementById("account-button");
  const languagePicker = document.getElementById("language-picker");
  const signedInControls = document.querySelectorAll("[data-signed-in]");
  const dialog = document.getElementById("dialog");
  const dialogContent = document.getElementById("dialog-content");
  const toast = document.getElementById("toast");

  const icons = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    craft: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8.2 8.2 13 13M8.2 15.8 21 3M14 14l.5.5"/>',
    qr: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M15 15h2v2h4v4m-6-2v2m6-8h-2m-7 0v2m0 5v1"/>',
    arrow: '<path d="m9 6 6 6-6 6"/>',
    play: '<path d="m8 5 11 7-11 7Z"/>',
    pause: '<path d="M9 5v14m6-14v14"/>',
    pin: '<path d="M20 10c0 5-8 10-8 10s-8-5-8-10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
    ticket: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z"/><path d="M14 6v2m0 3v2m0 3v2"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m5 12 4 4 10-10"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    people: '<circle cx="9" cy="8" r="2.7"/><path d="M3.5 19v-1.4a4.2 4.2 0 0 1 4.2-4.2h2.6a4.2 4.2 0 0 1 4.2 4.2V19m2-13.4a2.7 2.7 0 0 1 0 5.3m1 2.5a3.6 3.6 0 0 1 3 3.7V19"/>',
    leaf: '<path d="M20 4c0 7-1.5 12-8 12a5 5 0 0 1-5-5c0-5.5 6.5-6.5 13-7ZM4 20c2-4.5 5-7.5 10-10"/>',
    sound: '<path d="M5 11v2m3-5v8m4-12v16m4-12v8m3-5v2"/>',
    lantern: '<path d="M9 4h6m-3-2v2m-3 15h6m-3 0v3"/><ellipse cx="12" cy="11.5" rx="8" ry="7.5"/><path d="M12 4c2 1.7 3 4.2 3 7.5s-1 5.8-3 7.5m0-15c-2 1.7-3 4.2-3 7.5s1 5.8 3 7.5"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    home: '<path d="m3 11 9-8 9 8m-2-1v10H5V10m5 10v-6h4v6"/>',
    show: '<path d="m12 3 2.3 5.7 6.2.5-4.8 4 1.5 6-5.2-3.3L6.8 19l1.5-6-4.8-3.8 6.2-.5L12 3Z"/>',
    market: '<path d="M3 10h18l-2-6H5l-2 6Zm2 0v9h14v-9m-9 9v-5h4v5M9 4l-1 6m7-6 1 6"/>',
    meal: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M3 11h18M9 7V5h6v2m-3 4v9"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>',
    camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3V8Z"/><circle cx="12" cy="13.5" r="3"/>'
  };

  const workshopGroupNames = { A: "職人與生活體驗", B: "地方與新春文化" };
  const scheduleGroupIcons = new Map([["全部", "grid"], ["聚", "show"], ["逛", "market"], ["體驗", "craft"]]);
  const navIcons = { home: "home", schedule: "calendar", directory: "pin", workshops: "craft", bookings: "ticket" };

  function renderHeaderLanguage() {
    document.querySelector(".skip-link").textContent = t("跳到主要內容");
    const brand = document.querySelector(".brand");
    brand.setAttribute("aria-label", t("康橋國際學校林口校區，網站首頁"));
    brand.querySelector("strong").textContent = t("康橋國際學校");
    brand.querySelector("small").textContent = t("林口校區家庭日");
    const nav = document.querySelector(".primary-nav");
    nav.setAttribute("aria-label", t("主要導覽"));
    for (const link of nav.querySelectorAll("[data-nav]")) {
      const page = link.dataset.nav;
      const label = t(pages[page]);
      const shortLabel = page === "workshops" && locale.language === "en" ? "Crafts" : label;
      link.innerHTML = icon(navIcons[page]) + escapeHtml(shortLabel);
    }
    const qr = nav.querySelector(".nav-qr");
    qr.setAttribute("aria-label", t("我的 QR Code"));
    qr.innerHTML = icon("qr") + "QR Code";
    languagePicker.setAttribute("aria-label", t("切換語言"));
    for (const button of languagePicker.querySelectorAll("[data-language]")) {
      button.setAttribute("aria-pressed", String(button.dataset.language === locale.language));
    }
    document.querySelector(".footer-row span").textContent = t("2027 林口康橋家庭日 · Demo");
  }

  const workshopCategoryIcons = new Map(Object.entries({
    "風土博覽會": "craft", "食農體驗區": "leaf", "身心紓壓區": "sound",
    "創生俱樂部": "leaf", "新春文化體驗區": "lantern"
  }));
  const workshopPhotos = new Map(Object.entries({
    "木雕吊飾手作": "assets/workshop-crafts.webp",
    "海洋永續教育": "assets/directory/nian-nian.webp",
    "茶鄉永續教育": "assets/directory/pinglin.webp",
    "森林永續教育": "assets/directory/wood-vinegar.webp",
    "農業永續教育": "assets/directory/mountain-north.webp"
  }));

  function icon(name) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
  }

  function escapeHtml(value) {
    const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return String(value ?? "").replace(/[&<>"']/g, match => replacements[match]);
  }

  function display(value) {
    return escapeHtml(t(value));
  }

  function createFestivalMotion() {
    const deviceMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const changes = new EventTarget();
    let preference;
    const notify = () => changes.dispatchEvent(new Event("change"));
    deviceMotion.addEventListener("change", notify);
    return {
      get enabled() { return preference ?? !deviceMotion.matches; },
      toggle() {
        preference = !this.enabled;
        notify();
      },
      subscribe(listener, options) {
        changes.addEventListener("change", listener, options);
      }
    };
  }

  function syncHomeFestivalMotion() {
    const hero = main.querySelector("[data-festival-playing]");
    if (!hero) return;
    const button = hero.querySelector('[data-action="toggle-festival"]');
    const enabled = festivalMotion.enabled;
    hero.dataset.festivalPlaying = String(enabled);
    button.setAttribute("aria-pressed", String(enabled));
    button.title = enabled ? t("暫停節慶動畫") : t("播放節慶動畫");
  }

  function readStoredAccount() {
    try { return sessionStorage.getItem(accountKey); } catch { return null; }
  }

  function rememberAccount(account) {
    currentAccount = account;
    Object.assign(ui, {
      staffSession: "", staffCode: "", lookupCode: null, staffMessage: "", importPreview: null, importMessage: "",
      mealCode: "", mealImportRows: null
    });
    bookingDialog = null;
    try {
      if (account) sessionStorage.setItem(accountKey, account.id);
      else sessionStorage.removeItem(accountKey);
    } catch { /* 本機儲存不可用時，示範登入維持到重整頁面。 */ }
  }

  function openDemoAccount(account) {
    rememberAccount(account);
    if (dialog.open) dialog.close();
    clearTimeout(toastTimeout);
    toast.hidden = true;
    const hash = "#" + (account ? roles[account.role].page : "login");
    if (location.hash !== hash) location.hash = hash;
    else {
      render();
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function isFamily() {
    return currentAccount?.role === "family";
  }

  function canImportSessions() {
    return currentAccount?.role === "event-staff";
  }

  function canCheckIn() {
    return canImportSessions() || currentAccount?.role === "vendor";
  }

  function canCheckInSession(state, sessionId) {
    if (!canCheckIn()) return false;
    if (!sessionId) return canImportSessions();
    const session = state.sessions.find(item => item.id === sessionId && item.mode !== "archived");
    return Boolean(session && (canImportSessions() || session.category === currentAccount.category));
  }

  function isMealStaff() {
    return currentAccount?.role === "meal-staff";
  }

  function canImportMealRoster() {
    return isMealStaff() && currentAccount.canImportMealRoster === true;
  }

  function readState() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (stored?.version === 1 && Array.isArray(stored.sessions)
          && Array.isArray(stored.bookings) && Array.isArray(stored.entrance)) {
        return bookingRules.updateCatalog(stored, demo.catalogVersion, demoSessions);
      }
    } catch { /* 瀏覽器限制本機儲存時使用記憶體內的示範資料。 */ }
    return memoryState;
  }

  function updateState(change) {
    const commit = () => {
      const next = change(readState());
      memoryState = next;
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* 保留本次預覽狀態。 */ }
      return next;
    };
    if (navigator.locks && location.protocol !== "file:") return navigator.locks.request(storageKey, commit);
    return Promise.resolve().then(commit);
  }

  function nowInTaipei() {
    const now = new Date();
    const parts = Object.fromEntries(taipeiClock.formatToParts(now).map(part => [part.type, part.value]));
    return { date: parts.year + "-" + parts.month + "-" + parts.day, time: parts.hour + ":" + parts.minute, timestamp: now.getTime() };
  }

  function scheduleNow() {
    if (!ui.scheduleDemoEnabled) return nowInTaipei();
    const time = ui.scheduleDemoTime;
    return { date: eventDate, time, timestamp: Date.parse(eventDate + "T" + time + ":00+08:00") };
  }

  function clockMinute(now) {
    return now.date + "T" + now.time;
  }

  function timeRange(item) {
    return escapeHtml(item.start) + "–" + escapeHtml(item.end);
  }

  function sessionEnded(session, now) {
    return now.date > eventDate || (now.date === eventDate && session.end <= now.time);
  }

  function inProgress(item, now) {
    return now.date === eventDate && item.start <= now.time && now.time < item.end;
  }

  function accountBookings(state) {
    return state.sessions.map(session => ({ session, record: bookingRules.getBooking(state, currentAccount.id, session.id) }))
      .filter(item => item.record);
  }

  function currentRoute() {
    const [path, queryString] = location.hash.slice(1).split("?");
    const [page, sessionId = ""] = path.split("/");
    const query = new URLSearchParams(queryString);
    const pricing = query.get("pricing");
    const zone = query.get("zone");
    return {
      page: isFamily() && familyPages.has(page) ? page : roles[currentAccount?.role]?.page ?? "login",
      sessionId, pricing: pricing === "free" || pricing === "paid" ? pricing : "",
      zone: zone === "A" || zone === "B" ? zone : "", category: query.get("category") ?? "",
      stopId: page === "directory" ? query.get("stop") ?? "" : ""
    };
  }

  function currentPage() {
    return currentRoute().page;
  }

  function catalogHref(page, { sessionId = "", pricing = "", zone = "", category = "", stopId = "" } = {}) {
    const query = new URLSearchParams();
    if (pricing) query.set("pricing", pricing);
    if (zone) query.set("zone", zone);
    if (category) query.set("category", category);
    if (page === "directory" && stopId) query.set("stop", stopId);
    const parameters = query.toString();
    const suffix = parameters ? "?" + parameters : "";
    return escapeHtml("#" + page + (sessionId ? "/" + sessionId : "") + suffix);
  }

  function activityKey(session) {
    return JSON.stringify([session.name, session.category, session.location]);
  }

  function dataNote(state) {
    const text = state.source === "demo"
      ? t("場次依家庭日執行計劃暫列，自費金額與最終場次待主辦公布。")
      : t("已套用匯入的手作場次，其餘行程依執行計劃暫列。");
    return '<p class="data-note">' + text + '</p>';
  }

  function pageHeading(heading, description, iconName) {
    const headingIcon = iconName ? `<span class="page-icon">${icon(iconName)}</span>` : "";
    return `<div class="page-heading"><h1>${headingIcon}${display(heading)}</h1>${description ? `<p>${display(description)}</p>` : ""}</div>`;
  }

  function timeline(state) {
    // Demo 的新春活動共用同一個開放時段，已由時間表的區域項目列出。
    const sessions = state.sessions.filter(session => session.mode !== "archived"
      && !(state.source === "demo" && session.category === "新春文化體驗區"));
    return [
      ...demo.schedule,
      ...sessions.map(session => ({ ...session, group: "體驗" }))
    ].sort((first, second) => first.start.localeCompare(second.start));
  }

  function timelineRow(item, now) {
    const happening = inProgress(item, now);
    const details = [t(item.location), t(pricingLabel(item)), item.mode === "pending" ? t("報名方式待確認") : ""].filter(Boolean).join(" · ");
    return `<li class="timeline-row">
      <div class="timeline-time">${timeRange(item)}</div>
      <div class="timeline-content"><strong>${display(item.name)}</strong>
        <span>${escapeHtml(details)}</span>
        ${item.note ? `<span class="timeline-detail">${display(item.note)}</span>` : ""}</div>
      <span class="timeline-tag group-${item.group}">${happening ? t("進行中") : t(item.group)}</span>
    </li>`;
  }

  function pricingLabel(session) {
    const pricing = bookingRules.pricingFor(session);
    if (pricing === "free") return "免費";
    if (pricing === "paid") return "自費";
    return session.zone === "A" ? "可自費" : "";
  }

  function categoryLabel(session) {
    const payment = pricingLabel(session);
    return payment && payment !== "可自費" ? t(session.category) + " · " + t(payment) : t(session.category);
  }

  function renderWorkshopVisual(session) {
    const lesson = directoryByLocation.get(session.location)?.courseImages?.[session.name];
    const photo = lesson ? "assets/directory/" + lesson + ".webp" : workshopPhotos.get(session.name);
    return `<div class="workshop-art" data-group="${escapeHtml(session.zone)}" aria-hidden="true">
      ${photo ? `<img src="${escapeHtml(photo)}" alt="" loading="lazy" decoding="async">`
        : icon(workshopCategoryIcons.get(session.category) || scheduleGroupIcons.get(session.group) || "craft")}
    </div>`;
  }

  function canUseWorkshopFreeSeat(quota) {
    return quota.remainingSessions > 0 && !quota.usedA && quota.remainingASeats > 0;
  }

  function renderFreePass(quota) {
    const cultureOnly = quota.remainingSessions > 0 && !canUseWorkshopFreeSeat(quota);
    const count = `<strong>${quota.remainingSessions}</strong>`;
    const label = cultureOnly ? t`${t(workshopGroupNames.B)}還可免費 ${count} 場`
      : quota.remainingSessions ? t`還可免費報名 ${count} 場` : t("免費額度已用完");
    return `<div class="workshop-pass" data-culture-only="${cultureOnly}">
      ${icon(cultureOnly ? "lantern" : "ticket")}
      <div>${label}${quota.remainingSessions && !cultureOnly ? `<small>${t("兩類共用・每場 1 席")}</small>` : ""}</div>
    </div>`;
  }

  function workshopCollections(state, quota, selected) {
    const culturalSessions = state.sessions.filter(session => session.zone === "B" && session.mode === "registration"
      && bookingRules.pricingFor(session) === "free");
    const craftFreeEligible = canUseWorkshopFreeSeat(quota);
    const groups = [
      {
        zone: "A", title: workshopGroupNames.A, photo: "workshop-crafts",
        rule: craftFreeEligible ? t("免費限 1 場") : "",
        paidRule: craftFreeEligible ? t("可自費") : t("僅可自費"),
        remaining: quota.remainingASeats, capacity: bookingRules.A_FREE_SEAT_LIMIT
      },
      {
        zone: "B", title: workshopGroupNames.B, photo: "workshop-culture", rule: t("全免費・最多 2 場"),
        remaining: culturalSessions.reduce((total, session) => total + bookingRules.remainingSeats(state, session), 0),
        capacity: culturalSessions.reduce((total, session) => total + session.capacity, 0)
      }
    ];
    return `<nav class="workshop-collections" aria-label="${t("報名類別")}">
      ${groups.map(({ zone, title, photo, rule, paidRule, remaining, capacity }) => `
        <a class="workshop-cover" href="${catalogHref("workshops", { zone })}" data-group="${zone}" aria-current="${zone === selected}">
          <img src="assets/${photo}.webp" alt="" decoding="async">
          <div class="workshop-cover-copy">
            <h2>${display(title)} ${icon("arrow")}</h2>
            <p>${t`免費剩 ${`<strong>${remaining} / ${capacity}</strong>`} 席`}</p>
            <p class="workshop-cover-rules">${rule ? `<span>${rule}</span>` : ""}
              ${paidRule ? `<span class="workshop-paid-label">${paidRule}</span>` : ""}</p>
          </div>
        </a>`).join("")}
    </nav>`;
  }

  function canPayOnsite(session, now) {
    return session?.mode === "registration" && bookingRules.pricingFor(session) !== "free"
      && now.date === eventDate && !sessionEnded(session, now);
  }

  function currency(amount) {
    return "NT$" + money.format(amount);
  }

  function homePlace(session) {
    const zone = directoryByLocation.get(session.location);
    const text = icon("pin") + " " + display(session.location);
    return zone ? `<a class="location home-place" href="${directoryHref(zone, "", session.id)}"
      title="${t("在地圖查看這個場次")}">${text} ${icon("arrow")}</a>`
      : `<span class="location home-place">${text}</span>`;
  }

  function renderNearbyRow({ session, remaining, happening }) {
    return `<li class="nearby-row">
      <div class="nearby-time"><time class="slot-time" datetime="${eventDate}T${session.start}:00+08:00">${icon("clock")} ${timeRange(session)}</time>
        ${happening ? `<span class="nearby-live">${t("進行中")}</span>` : ""}
      </div>
      <div class="nearby-activity">${renderWorkshopVisual(session)}<div>
        <strong class="nearby-name">${display(session.name)}</strong>
        ${homePlace(session)}</div>
      </div>
      <span class="nearby-seats">${t`剩 ${`<strong>${remaining}</strong>`} 席`}</span>
    </li>`;
  }

  function renderNearbySessions(state, now) {
    const accountId = currentAccount.id;
    const quota = bookingRules.freeQuota(state, accountId);
    const bookedIds = new Set(state.bookings.filter(record => record.accountId === accountId).map(record => record.sessionId));
    const vacancies = state.sessions
      .filter(session => session.mode === "registration" && !sessionEnded(session, now) && !bookedIds.has(session.id)
        && (bookingRules.pricingFor(session) !== "free" || !bookingRules.freeSeatBlockedReason(session, quota)))
      .map(session => ({
        session, remaining: bookingRules.remainingSeats(state, session), happening: inProgress(session, now)
      }))
      .filter(item => item.remaining > 0);
    const upcoming = vacancies.filter(item => !item.happening);
    const ongoing = vacancies.filter(item => item.happening)
      .sort((left, right) => right.session.start.localeCompare(left.session.start));
    const featured = [...ongoing.slice(0, upcoming.length ? 2 : 3), ...upcoming].slice(0, 3);
    return `<aside class="nearby-panel" aria-labelledby="nearby-title">
      ${homeFestivalHeading("nearby-title", t("還有位的活動"), "", '<span class="festival-lantern home-panel-lantern"><span></span></span>')}
      ${featured.length ? `<ul class="nearby-list">${featured.map(renderNearbyRow).join("")}</ul>`
        : `<p class="empty">${t("目前沒有可參加的場次。")}</p>`}
    </aside>`;
  }

  function quickLink(iconName, label, attributes, href) {
    const content = `<span class="quick-icon">${icon(iconName)}</span><strong>${display(label)}</strong><span class="quick-arrow">${icon("arrow")}</span>`;
    return href
      ? `<a class="quick-link" href="${href}">${content}</a>`
      : `<button class="quick-link" type="button" ${attributes}>${content}</button>`;
  }

  function renderHome(state) {
    const now = scheduleNow();
    const playing = festivalMotion.enabled;
    const title = locale.language === "en" ? ["TAi", "WAN", "der", "ful"] : ["台", "味", "旺", "得", "福"];
    return `<section class="hero" aria-labelledby="hero-title" data-festival-playing="${playing}">
      <div class="hero-content">
        <div class="hero-festival" aria-hidden="true">
          <div class="hero-pennants"><span></span><span></span><span></span><span></span><span></span><span></span></div>
          <div class="hero-confetti"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
          <div class="hero-sparkles"><span></span><span></span><span></span></div>
          <span class="festival-lantern hero-lantern"><span></span></span>
          <span class="festival-lantern hero-lantern hero-lantern-small"><span></span></span>
        </div>
        <h1 id="hero-title" aria-label="${t("台味旺得福")}">${title.map(part => `<span>${part}</span>`).join("")}</h1>
        <p class="hero-welcome"><span>${t("一家人來康橋走春，")}</span><span>${t("逛市集、做手作、看表演。")}</span></p>
        <p class="hero-date"><time datetime="2027-01-23">${icon("calendar")} ${t("2027 年 1 月 23 日（六）")}</time><span>${icon("pin")} ${t("康橋國際學校林口校區")}</span></p>
      </div>
      <div class="poster-panel hero-visual">
        <img class="hero-poster" src="assets/taiwanderful-main-visual-c.jpg" width="1330" height="1880"
          alt="${t("台味旺得福主視覺，朱紅廟門、舞獅與金元寶")}" fetchpriority="high">
        <button class="hero-motion-button" type="button" data-action="toggle-festival" aria-label="${t("首頁動畫")}" aria-pressed="${playing}"
          title="${playing ? t("暫停節慶動畫") : t("播放節慶動畫")}">
          <span class="hero-motion-play">${icon("play")}</span><span class="hero-motion-pause">${icon("pause")}</span>
        </button>
      </div>
    </section>
    <div id="home-overview" class="home-dashboard" data-minute="${clockMinute(now)}">${renderHomeOverview(state, now)}</div>
    <div class="quick-links">
      ${quickLink("calendar", t("全日行程"), "", "#schedule")}
      ${quickLink("pin", pages.directory, "", "#directory")}
      ${quickLink("craft", t("手作報名"), "", "#workshops")}
      ${quickLink("qr", t("我的 QR Code"), 'data-action="qr"', "")}
    </div>
    ${dataNote(state)}`;
  }

  function homeFestivalHeading(id, title, link = "", illustration = "") {
    return `<div class="panel-heading home-festival-heading">
      <h2 id="${id}"><span class="home-festival-mark" aria-hidden="true">${illustration}</span>${title}</h2>${link}
    </div>`;
  }

  function renderHomeOverview(state, now) {
    return `<div class="home-clock">
        <a class="home-clock-link" href="#schedule">${icon("clock")} ${ui.scheduleDemoEnabled ? t("模擬時間") : t("台北時間")}
          <time datetime="${clockMinute(now)}:00+08:00">${now.time}</time></a>
      </div>
      <section class="timeline-panel home-booking-panel" aria-labelledby="home-bookings-title">
        ${homeFestivalHeading("home-bookings-title", t("我的場次"), `<a class="text-link" href="#bookings">${t("查看我的報名")}</a>`)}
        ${renderBookingPreview(state, now)}
      </section>
      ${renderNearbySessions(state, now)}
      <section class="timeline-panel" id="home-schedule" aria-labelledby="home-schedule-title">${renderHomeSchedule(state, now)}</section>`;
  }

  function renderHomeSchedule(state, now) {
    const upcoming = timeline(state).filter(item => !sessionEnded(item, now)).slice(0, 3);
    return `${homeFestivalHeading("home-schedule-title", now.date === eventDate ? t("現在與接下來") : t("行程一覽"),
      `<a class="text-link" href="#schedule">${t("查看全日行程")}</a>`, directoryLandmark(0))}
      ${upcoming.length ? `<ul class="timeline-list">${upcoming.map(item => timelineRow(item, now)).join("")}</ul>`
        : `<p class="empty">${t("家庭日活動已結束。")}</p>`}`;
  }

  function renderCountdown(session, now) {
    const startsAt = Date.parse(eventDate + "T" + session.start + ":00+08:00");
    const remaining = Math.ceil((startsAt - now.timestamp) / 60000);
    if (remaining <= 0) return `<strong class="nearby-live">${t("進行中")}</strong>`;

    const days = Math.floor(remaining / 1440);
    const hours = Math.floor(remaining / 60) % 24;
    const minutes = remaining % 60;
    const units = [[days, "天", "天", "day"], [hours, "時", "小時", "hour"], [minutes, "分", "分鐘", "minute"]].filter(([value]) => value > 0);
    const duration = units.map(([value, , chinese, english]) => value + " " + (locale.language === "en" ? english + (value === 1 ? "" : "s") : chinese)).join(" ");
    const label = t`${duration}後開始`;
    return `<strong class="countdown-display" aria-label="${label}">${icon("clock")}
      ${units.map(([value, unit]) => `<span>${value}<small>${t(unit)}</small></span>`).join("")}
      <small class="countdown-suffix">${t("後開始")}</small></strong>`;
  }

  function renderBookingPreview(state, now) {
    const records = accountBookings(state).filter(({ session }) => session.mode !== "archived");
    if (!records.length) return `<div class="booking-preview-empty">
      <p>${t("還沒報名手作")}</p>
      <a class="text-link" href="#workshops">${t("去選場次")} ${icon("arrow")}</a>
    </div>`;
    const upcoming = records.filter(({ session }) => !sessionEnded(session, now));
    const featured = upcoming.length ? upcoming.slice(0, 2) : records.slice(-1);
    return `<ul class="booking-preview-list">${featured.map(({ session, record }) => {
      const status = record.checkedIn >= record.seats ? `<strong class="booking-preview-status">${t("已報到")}</strong>`
        : sessionEnded(session, now) ? `<span class="booking-preview-status">${t("已結束")}</span>` : renderCountdown(session, now);
      return `<li class="booking-preview-row">
        <div class="booking-preview-time">
          <time datetime="${eventDate}T${session.start}:00+08:00">${timeRange(session)}</time>
          ${status}
        </div>
        <div class="booking-preview-subject">${renderWorkshopVisual(session)}<div>
          <a class="booking-preview-name" href="${catalogHref("activity", { sessionId: session.id })}">${display(session.name)}</a>
          ${homePlace(session)}</div>
        </div>
      </li>`;
    }).join("")}</ul>`;
  }

  function filterButtons(options, activeValue, action, label) {
    return `<div class="filters" role="group" aria-label="${label}">
      ${options.map(option => `<button class="filter" type="button" data-action="${action}" data-filter="${escapeHtml(option)}"
        aria-pressed="${option === activeValue}">${icon(scheduleGroupIcons.get(option))}${display(option)}</button>`).join("")}
    </div>`;
  }

  function directoryHref(zone, category = "", stopId = "") {
    return catalogHref("directory", { sessionId: zone.id, category, stopId });
  }

  function directoryNextStop(state, route) {
    if (!route.stopId) return null;
    return state.sessions.find(session => session.id === route.stopId && directoryByLocation.get(session.location)?.id === route.sessionId) ?? null;
  }

  function renderDirectoryStop(state, session, now) {
    if (!session) return "";
    const remaining = bookingRules.remainingSeats(state, session);
    const ended = sessionEnded(session, now);
    const status = ended ? t("已結束") : inProgress(session, now) ? t("進行中") : "";
    return `<section class="directory-stop" aria-labelledby="directory-stop-title">
      <div class="directory-stop-summary">
        <span class="directory-stop-icon">${icon("pin")}</span>
        <div>
          <div class="directory-stop-label">${ended ? t("場次導覽") : t("下一站")} ${status ? `<span class="directory-stop-status">${status}</span>` : ""}</div>
          <h3 id="directory-stop-title">${display(session.name)}</h3>
        </div>
      </div>
      <dl class="directory-stop-facts">
        <div class="directory-stop-place"><dt>${t("場地")}</dt><dd>${display(session.location)}</dd></div>
        <div><dt>${icon("clock")} ${t("時間")}</dt><dd><time datetime="${eventDate}T${session.start}:00+08:00">${timeRange(session)}</time></dd></div>
        <div><dt>${icon("ticket")} ${t("剩餘席次")}</dt><dd class="directory-stop-seats">${t`${`<strong>${remaining}</strong>`} 席`}</dd></div>
      </dl>
    </section>`;
  }

  function directoryLandmark(index, extraClass = "") {
    const x = index % 3 * 50;
    const y = Math.floor(index / 3) * 50;
    return `<span class="directory-map-sprite ${extraClass}" style="--sprite-x:${x}%;--sprite-y:${y}%" aria-hidden="true"></span>`;
  }

  function renderDirectoryMap(state, nextStop) {
    const regions = mapRegions.map(([zoneId, polygon, label]) => ({ zone: directoryById.get(zoneId), polygon, label }));
    const now = scheduleNow();
    return `<section class="directory-map" id="directory-map" tabindex="-1" aria-label="${t("家庭日場域圖")}">
      <div class="directory-map-canvas">
        <div class="directory-map-toolbar">
          <h2>${t("校園場域圖")}</h2>
          <div class="directory-map-modes" role="group" aria-label="${t("地圖視角")}">
            <button class="button button-outline button-small" type="button" data-map-view="depth" aria-label="${t("3D 地圖")}">3D</button>
            <button class="button button-outline button-small" type="button" data-map-view="top" hidden>${t("俯視")}</button>
            <button class="button button-outline button-small" type="button" data-map-view="flat">${t("平面圖")}</button>
          </div>
        </div>
        <div id="directory-next-stop" data-minute="${clockMinute(now)}" ${nextStop ? "" : "hidden"}>${renderDirectoryStop(state, nextStop, now)}</div>
        <div class="directory-map-stage" role="group" aria-label="${t("家庭日校園地圖")}">
          <div class="directory-map-view">
            <div class="directory-map-plane">
              <div class="directory-map-figure">
                <div class="directory-map-layer" data-map-layer="depth">
                  <img src="assets/directory/venue-map-3d.webp" alt="${t("依林口康橋原場域圖製作的立體校園示意圖")}" width="1274" height="932">
                  <div class="directory-map-leaders" aria-hidden="true">
                    ${regions.map(({ zone }) => `<span class="directory-scene-leader" data-map-leader="${zone.id}"></span>`).join("")}
                  </div>
                  <div class="directory-map-annotations">
                    ${regions.map(({ zone, label }, index) => `<button class="directory-scene-marker" type="button"
                      data-map-area="${zone.id}" style="left:${label[0]}%;top:${label[1]}%">
                      <span class="directory-scene-art" aria-hidden="true">
                        ${directoryLandmark(index)}<span class="directory-scene-number">${index + 1}</span>
                      </span>
                      <span class="directory-scene-label">${display(zone.title)}</span>
                    </button>`).join("")}
                  </div>
                </div>
                <div class="directory-map-layer" data-map-layer="flat" hidden>
                  <img src="assets/directory/venue-map.webp" alt="${t("康橋林口校區家庭日的原始空拍場域圖")}" width="1274" height="932">
                  <span class="directory-map-club-label" aria-hidden="true">④ ${display(directoryById.get("club").title)}</span>
                  <div class="directory-map-hotspots">
                    ${regions.map(({ zone, polygon }, index) => `<button class="directory-map-area" type="button"
                      data-map-area="${zone.id}" style="--map-area: polygon(${polygon})"
                      aria-label="${t`地圖區域 ${index + 1} ${display(zone.title)}`}"></button>`).join("")}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="directory-map-model" hidden>
            <canvas tabindex="0" aria-label="${t("3D 校園模型。方向鍵平移，按住 Shift 加方向鍵旋轉。")}"></canvas>
            <div class="directory-model-leaders" aria-hidden="true">
              ${regions.map(({ zone }) => `<span class="directory-model-leader" data-model-leader="${zone.id}" hidden></span>`).join("")}
            </div>
            <div class="directory-model-labels">
              ${regions.map(({ zone }, index) => `<button class="directory-model-label" data-model-label data-map-area="${zone.id}" data-label-visible="false" type="button">
                <span class="directory-venue-number" aria-hidden="true">${index + 1}</span>${display(zone.title)}
              </button>`).join("")}
            </div>
          </div>
        </div>
        <div class="directory-map-footer">
          <div class="directory-map-guidance">
            <span class="directory-map-hint" data-image-hint>${t("拖曳移動・雙指縮放")}</span>
            <span class="directory-map-hint" data-model-hint hidden>
              <span class="directory-map-mouse-hint">${t("拖曳旋轉・右鍵平移・滾輪縮放")}</span>
              <span class="directory-map-touch-hint">${t("單指旋轉・雙指平移、縮放")}</span>
            </span>
            <span class="directory-map-hint" data-plan-hint hidden>${t("原圖方向・拖曳平移")}</span>
            <span class="directory-map-status" data-model-status role="status"></span>
          </div>
          <div class="directory-map-tools">
            <button class="button button-quiet button-small directory-effects" type="button" data-map-effects aria-label="${t("地圖動畫")}" aria-pressed="false" hidden>
              <span data-effects-play>${icon("play")}</span><span data-effects-pause hidden>${icon("pause")}</span> ${t("動畫")}
            </button>
            <div class="directory-map-controls" role="group" aria-label="${t("地圖縮放")}">
              <button class="button button-quiet button-small" type="button" data-map-control="reset">${t("全圖")}</button>
              <button class="button button-quiet button-small" type="button" data-map-control="out" aria-label="${t("縮小")}">−</button>
              <button class="button button-quiet button-small" type="button" data-map-control="in" aria-label="${t("放大")}">＋</button>
            </div>
          </div>
        </div>
        <button class="text-link directory-map-return" type="button" data-map-details data-action="directory-details" hidden>${t("查看攤位與活動")} ${icon("arrow")}</button>
      </div>
      <details class="directory-area-list">
        <summary>${t("依區域查看")}</summary>
        <nav class="directory-venues" aria-label="${t("活動區域")}">
          ${regions.map(({ zone }, index) => `<a href="${directoryHref(zone)}" data-map-area="${zone.id}">
            <span class="directory-venue-number" aria-hidden="true">${index + 1}</span>${display(zone.title)}
          </a>`).join("")}
        </nav>
      </details>
    </section>`;
  }

  function selectDirectoryArea(id) {
    const zone = directoryById.get(id);
    const target = zone ? directoryHref(zone) : "#directory";
    const route = currentRoute();
    if (location.hash === target || (zone && route.stopId && route.sessionId === id)) {
      directoryMap.setArea(zone?.id ?? "", true);
      return;
    }
    ui.directoryMapHash = target;
    location.hash = target;
  }

  function focusDirectorySection(id) {
    const section = document.getElementById(id);
    if (!section) return;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
  }

  function directoryCard(entry) {
    return `<article class="directory-card">
      ${entry.image ? `<div class="directory-card-visual"><img src="assets/directory/${escapeHtml(entry.image)}.webp" alt="" loading="lazy" decoding="async"></div>` : ""}
      <div class="directory-card-content">
        <h4>${display(entry.name)}</h4>
        ${entry.detail ? `<p class="directory-card-detail">${display(entry.detail)}</p>` : ""}
        <p>${display(entry.description)}</p>
        ${entry.sessionId ? `<a class="text-link" href="${catalogHref("activity", { sessionId: entry.sessionId })}" aria-label="${t`查看${display(entry.name)}場次`}">${icon("clock")} ${t("查看場次")}</a>` : ""}
      </div>
    </article>`;
  }

  function directoryCourses(zone, state) {
    const courses = new Map();
    for (const session of state.sessions) {
      if (session.category !== zone.courseCategory || session.mode === "archived" || session.mode === "pending") continue;
      const key = activityKey(session);
      if (!courses.has(key)) {
        courses.set(key, {
          name: session.name, description: session.description, sessionId: session.id, image: zone.courseImages?.[session.name]
        });
      }
    }
    return { title: zone.id === "club" ? t("食農沙龍") : t("體驗內容"), entries: [...courses.values()] };
  }

  function renderDirectory(state, nextStop) {
    return `<div class="directory-page">${pageHeading(pages.directory, "", "pin")}
      ${renderDirectoryMap(state, nextStop)}<div id="directory-details">${renderDirectoryDetails(state)}</div>
    </div>`;
  }

  function renderDirectoryDetails(state) {
    const route = currentRoute();
    const zone = directoryById.get(route.sessionId);
    if (!zone) return "";
    const sections = [...(zone.sections ?? [])];
    const courses = zone.courseCategory ? directoryCourses(zone, state) : null;
    const sessionIds = new Map(courses?.entries.map(entry => [entry.name, entry.sessionId]));
    const listedNames = new Set(sections.flatMap(section => section.entries.map(entry => entry.name)));
    const newEntries = courses?.entries.filter(entry => !listedNames.has(entry.name));
    if (newEntries?.length) sections.push({ ...courses, entries: newEntries });
    const categories = zone.id === "market" ? sections.map(section => section.title) : [];
    const category = categories.includes(route.category) ? route.category : "";
    const visibleSections = category ? sections.filter(section => section.title === category) : sections;
    const landmarkIndex = mapRegions.findIndex(([id]) => id === zone.id);
    return `
      <section class="directory-overview" id="directory-zone" tabindex="-1" aria-labelledby="directory-zone-title">
        <div class="directory-overview-content">
          ${directoryLandmark(landmarkIndex, "directory-overview-art")}
          <div>
            <h2 id="directory-zone-title">${display(zone.title)}</h2>
            <p class="directory-meta"><span class="location">${icon("pin")}${display(zone.location)}</span>${zone.hours ? `<span>${icon("clock")} ${escapeHtml(zone.hours)}</span>` : ""}</p>
            <p>${display(zone.description)}</p>
            ${zone.notice ? `<p class="directory-notice">${display(zone.notice)}</p>` : ""}
          </div>
        </div>
        <div class="directory-actions">
          <button class="text-link directory-map-return" type="button" data-action="directory-map">${icon("pin")} ${t("回地圖")}</button>
          ${zone.courseCategory
          ? `<a class="button button-outline" href="${catalogHref("workshops", { category: zone.courseCategory })}">${icon("craft")} ${t("場次與報名")}</a>`
          : `<a class="button button-outline" href="#schedule">${icon("calendar")} ${t("全日行程")}</a>`}
        </div>
      </section>
      ${categories.length ? `<nav class="filters" aria-label="${t("市集分類")}">
        ${["", ...categories].map(item => `<a class="filter" href="${directoryHref(zone, item)}" data-action="directory-zone"${item === category ? ' aria-current="true"' : ""}>${display(item || "全部")}</a>`).join("")}
      </nav>` : ""}
      ${visibleSections.map(section => `<section class="directory-section">
        <h3>${display(section.title)}</h3>
        <div class="directory-grid">${section.entries.map(entry => directoryCard({
          ...entry, sessionId: entry.sessionId ?? sessionIds.get(entry.name)
        })).join("")}</div>
      </section>`).join("")}
      ${visibleSections.length ? "" : `<p class="empty-panel">${t("場次待主辦公告。")}</p>`}`;
  }

  function renderSchedule(state) {
    const now = scheduleNow();
    const all = timeline(state);
    const selected = all.filter(item => ui.scheduleGroup === "全部" || item.group === ui.scheduleGroup);
    return `${pageHeading(t("活動行程"), "", "calendar")}
      <div class="schedule-time-controls">
        <label class="checkbox-label">
          <input type="checkbox" id="schedule-demo-mode"${ui.scheduleDemoEnabled ? " checked" : ""}> ${t("模擬活動日")}
        </label>
        <label class="schedule-time-field" for="schedule-demo-time">${icon("clock")} ${t("模擬時間")}
          <input type="time" id="schedule-demo-time" value="${escapeHtml(ui.scheduleDemoTime)}" required${ui.scheduleDemoEnabled ? "" : " disabled"}>
        </label>
        <button class="button button-quiet button-small" type="button" data-action="jump-now" hidden>${icon("clock")} ${t("跳到現在時刻")}</button>
      </div>
      <section class="schedule-current" id="schedule-current" data-minute="${clockMinute(now)}" aria-labelledby="current-activities-title">
        ${renderScheduleClock(all, now)}
      </section>
      ${filterButtons(["全部", "聚", "逛", "體驗"], ui.scheduleGroup, "schedule-filter", t("行程分類"))}
      ${renderTimetable(all, selected, now)}
      ${dataNote(state)}`;
  }

  function renderScheduleClock(all, now) {
    const active = all.filter(item => inProgress(item, now));
    const next = now.date === eventDate ? all.find(item => item.start > now.time) : null;
    let message = t("目前沒有進行中的活動。");
    if (now.date < eventDate && all.length) message = t`家庭日將於 1 月 23 日 ${all[0].start} 開始。`;
    if (now.date > eventDate || (now.date === eventDate && all.every(item => item.end <= now.time))) {
      message = t("家庭日活動已結束。");
    }
    return `<div class="schedule-clock">
      ${renderClockFace(now.time)}
      <div class="schedule-clock-readout">
        <span>${ui.scheduleDemoEnabled ? t("模擬台北時間") : t("目前台北時間")}</span>
        <time datetime="${clockMinute(now)}:00+08:00">${now.time}</time>
        <span>${now.date.replaceAll("-", "/")}</span>
      </div>
    </div>
    <div class="schedule-current-content">
      <h2 id="current-activities-title">${t("目前進行的活動")}</h2>
      ${active.length ? `<ul class="current-activities">${active.map(item => {
        const zone = directoryByLocation.get(item.location);
        const content = `${renderWorkshopVisual(item)}<div>
          <strong>${display(item.name)}</strong>
          <span class="current-activity-place">${icon("pin")} ${display(item.location)}</span>
          <time>${timeRange(item)}</time></div>`;
        return `<li>${zone ? `<a class="current-activity-card" href="${directoryHref(zone)}">${content}</a>`
          : `<div class="current-activity-card">${content}</div>`}</li>`;
      }).join("")}</ul>`
        : `<p>${escapeHtml(message)}</p>`}
      ${next ? `<p class="schedule-next">${icon("arrow")} <strong>${escapeHtml(next.start)}</strong> ${display(next.name)} · ${display(next.location)}</p>` : ""}
    </div>`;
  }

  function renderClockFace(time) {
    const minutes = minutesSinceMidnight(time);
    return `<span class="clock-face" aria-hidden="true" style="--hour-angle:${(minutes % 720) / 2}deg;--minute-angle:${(minutes % 60) * 6}deg">
      <span class="clock-hand clock-hour"></span><span class="clock-hand clock-minute"></span>
    </span>`;
  }

  function timetableRows(all, selected) {
    const times = [...new Set(all.flatMap(item => [item.start, item.end]))].sort();
    const bands = times.slice(0, -1).map((start, index) => ({ start, end: times[index + 1] }));
    const venues = new Map();
    for (const item of selected) {
      if (!venues.has(item.location)) venues.set(item.location, []);
      venues.get(item.location).push(item);
    }

    const columns = [...venues].map(([location, activities]) => {
      let previous;
      const cells = bands.map(band => {
        const items = activities.filter(item => item.start <= band.start && band.start < item.end);
        // 同一場域連續時段的活動相同時合併儲存格，保留整段活動的可讀性。
        if (previous && items.length === previous.items.length && items.every((item, index) => item === previous.items[index])) {
          previous.rowSpan += 1;
          return null;
        }
        previous = { items, rowSpan: 1 };
        return previous;
      });
      return { location, cells };
    });
    return { bands, columns };
  }

  function timetableTimeAttributes(item, now) {
    return `data-timetable-start="${escapeHtml(item.start)}" data-timetable-end="${escapeHtml(item.end)}"
      data-current="${inProgress(item, now)}"`;
  }

  function timetableEvent(item, now) {
    const details = [timeRange(item), t(pricingLabel(item)), item.mode === "pending" ? t("報名待確認") : ""].filter(Boolean).join(" · ");
    return `<li class="timetable-event" ${timetableTimeAttributes(item, now)}>
      <strong>${display(item.name)}</strong><span>${details}</span>
      ${item.note ? `<p class="timetable-note">${display(item.note)}</p>` : ""}
    </li>`;
  }

  function renderTimetable(all, selected, now) {
    const { bands, columns } = timetableRows(all, selected);
    if (!columns.length) return `<p class="empty-panel">${t("這個分類目前沒有活動。")}</p>`;
    return `<div class="timetable-tools">
        ${columns.length > 1 ? `<p class="timetable-scroll-hint">${icon("grid")} ${t("上下看時段・左右看場地")}</p>` : ""}
      </div>
      <div class="timetable-scroll" tabindex="0" role="region" aria-label="${t("依場域排列的全日時間表")}">
        <table class="timetable" aria-label="${t("全日活動時間表")}">
          <thead><tr><th class="timetable-time" scope="col">${t("時段")}</th>
            ${columns.map(column => {
              const zone = directoryByLocation.get(column.location);
              const name = display(column.location);
              return `<th scope="col">${zone ? `<a href="${directoryHref(zone)}">${name}</a>` : name}</th>`;
            }).join("")}
          </tr></thead>
          <tbody>${bands.map((band, index) => `<tr ${timetableTimeAttributes(band, now)}>
            <th class="timetable-time" scope="row">
              <span class="timetable-range"><time>${escapeHtml(band.start)}</time><span class="timetable-range-dash">–</span><span class="timetable-range-wave">～</span><time>${escapeHtml(band.end)}</time></span>
              <time class="timetable-now-label"></time>
            </th>
            ${columns.map(column => {
              const cell = column.cells[index];
              if (!cell) return "";
              const currentNames = cell.rowSpan > 1 && cell.items.length
                ? `<ul class="timetable-current-names" hidden aria-hidden="true">${cell.items.map(item =>
                    `<li>${display(item.name)}</li>`).join("")}</ul>` : "";
              return `<td rowspan="${cell.rowSpan}">${cell.items.length
                ? `<ul>${cell.items.map(item => timetableEvent(item, now)).join("")}</ul>${currentNames}` : ""}</td>`;
            }).join("")}
          </tr>`).join("")}</tbody>
        </table>
        <div class="timetable-now-line" id="timetable-now-line" hidden aria-hidden="true"></div>
      </div>`;
  }

  function minutesSinceMidnight(time) {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
  }

  function positionTimetableCurrentNames(table, lineTop) {
    for (const names of table.querySelectorAll(".timetable-current-names")) {
      const cell = names.parentElement;
      const cellBounds = cell.getBoundingClientRect();
      const activities = cell.firstElementChild.getBoundingClientRect();
      names.hidden = lineTop === null || lineTop < activities.top + 44 || lineTop >= cellBounds.bottom;
      if (names.hidden) continue;

      const gap = 6;
      const firstFree = activities.bottom + gap;
      const lastFree = cellBounds.bottom - names.offsetHeight - gap;
      names.hidden = firstFree > lastFree;
      if (names.hidden) continue;
      const top = Math.min(Math.max(lineTop + gap, firstFree), lastFree);
      names.style.top = top - cellBounds.top + "px";
    }
  }

  function updateTimetableLine() {
    const line = document.getElementById("timetable-now-line");
    if (!line) return;
    const scroller = line.parentElement;
    const table = scroller.querySelector(".timetable");
    const row = table.querySelector('tbody tr[data-current="true"]');
    const previousLabel = table.querySelector(".timetable-now-label:not(:empty)");
    const currentLabel = row?.querySelector(".timetable-now-label");
    if (previousLabel && previousLabel !== currentLabel) {
      previousLabel.textContent = "";
      previousLabel.removeAttribute("datetime");
    }
    line.hidden = !row;
    main.querySelector('[data-action="jump-now"]').hidden = !row;
    if (!row) {
      positionTimetableCurrentNames(table, null);
      return;
    }

    const minute = document.getElementById("schedule-current").dataset.minute;
    const currentTime = minute.slice(-5);
    currentLabel.dateTime = minute + ":00+08:00";
    currentLabel.textContent = t`現在 ${currentTime}`;

    const bounds = row.getBoundingClientRect();
    const scrollerTop = scroller.getBoundingClientRect().top + scroller.clientTop;
    const start = minutesSinceMidnight(row.dataset.timetableStart);
    const end = minutesSinceMidnight(row.dataset.timetableEnd);
    const progress = (minutesSinceMidnight(currentTime) - start) / (end - start);
    const lineTop = bounds.top + bounds.height * progress;
    line.style.top = lineTop - scrollerTop + scroller.scrollTop + "px";
    line.style.width = table.getBoundingClientRect().width + "px";
    positionTimetableCurrentNames(table, lineTop);
  }

  function workshopSlot(state, session, now, quota, pricing = "") {
    const record = bookingRules.getBooking(state, currentAccount.id, session.id);
    const { booked, free, paid, remaining } = bookingRules.seatCounts(state, session);
    const seatSplit = session.zone === "A" && booked ? { free, paid } : null;
    const counts = { remaining, capacity: session.capacity, booked, seatSplit };
    if (record) return { ...counts, note: record.seats < booked ? t`本帳號 ${record.seats} 位` : "", button: `<a class="button button-quiet button-small" href="#bookings">${t("查看報名")}</a>` };
    if (sessionEnded(session, now)) return { ...counts, note: t("已結束"), button: "" };
    if (session.mode === "walk-in") return { text: t`現場參加 · 本場 ${session.capacity} 席`, button: "" };
    if (session.mode === "pending") return { text: t`規劃 ${session.capacity} 席 · 報名待確認`, button: "" };
    if (remaining === 0) return { ...counts, note: t("已額滿"), button: "" };
    const payment = bookingRules.pricingFor(session);
    const blockedReason = bookingRules.freeSeatBlockedReason(session, quota);
    if ((payment === "free" || pricing === "free") && blockedReason) {
      return { ...counts, note: blockedReason, button: "" };
    }
    const paidOnly = payment === "paid" || (payment === "mixed" && (pricing === "paid" || blockedReason));
    const action = paidOnly ? t("自費報名") : (payment === "free" ? t("免費報名") : t("選這場"));
    return {
      ...counts,
      button: `<button class="button button-primary button-small" type="button" data-action="book"
        data-session="${session.id}" data-payment="${paidOnly ? "paid" : ""}"
        aria-label="${t`${action} ${display(session.name)} ${escapeHtml(session.start)} 場次`}">${action}</button>`
    };
  }

  function catalogFilters(options, selected, label, hrefFor) {
    return `<nav class="filters catalog-filters" aria-label="${label}">
      ${options.map(([value, text, iconName]) => `<a class="filter" href="${hrefFor(value)}" aria-current="${value === selected}">
        ${iconName ? icon(iconName) : ""}${display(text)}</a>`).join("")}
    </nav>`;
  }

  function renderWorkshops(state) {
    const now = nowInTaipei();
    const sessions = state.sessions.filter(session => session.mode !== "archived");
    const quota = bookingRules.freeQuota(state, currentAccount.id);
    const route = currentRoute();
    const focused = sessions.find(session => session.id === route.sessionId);
    const focusedKey = focused && activityKey(focused);
    const categoryZone = sessions.find(session => session.category === route.category)?.zone;
    const zone = focused?.zone || categoryZone || route.zone;
    const zoneSessions = sessions.filter(session => !zone || session.zone === zone);
    const presentCategories = new Set(zoneSessions.map(session => session.category));
    const categories = Array.from(workshopCategoryIcons.keys()).filter(name => presentCategories.delete(name));
    categories.push(...presentCategories);
    const category = categories.includes(route.category) ? route.category : "";
    const groups = new Map();
    for (const session of zoneSessions) {
      const key = activityKey(session);
      if (focusedKey ? key !== focusedKey : category && session.category !== category) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(session);
    }
    const categoryOptions = [["", t("全部活動"), "grid"],
      ...categories.map(name => [name, name, workshopCategoryIcons.get(name)])];
    const visibleGroups = [...groups.values()].map(group => ({
      activity: group[0],
      slots: group.filter(session => !route.pricing || bookingRules.pricingFor(session) === "mixed"
        || bookingRules.pricingFor(session) === route.pricing)
    })).filter(group => group.slots.length > 0);
    visibleGroups.sort((first, second) => (first.activity.zone || "Z").localeCompare(second.activity.zone || "Z"));
    const cards = visibleGroups.map(({ activity, slots }, index) => {
      const introduction = catalogHref("activity", { sessionId: activity.id, pricing: route.pricing, category, zone });
      return `<section class="workshop-card" data-group="${escapeHtml(activity.zone)}" style="--reveal-delay:${Math.min(index, 4) * 42}ms">
        <div class="workshop-card-overview">
          ${renderWorkshopVisual(activity)}
          <div class="workshop-intro">
            <p class="category-label">${escapeHtml(categoryLabel(activity))}</p><h2>${display(activity.name)}</h2>
            ${activity.mode === "pending" && activity.description ? `<p class="workshop-description">${display(activity.description)}</p>` : ""}
            <p class="location">${icon("pin")} ${display(activity.location)}</p>
            ${activity.paidOnly && state.source === "demo" ? `<p class="workshop-description">${t("時間暫列・費用待公布")}</p>` : ""}
            <a class="text-link activity-link" href="${introduction}" aria-label="${t`${display(activity.name)}的活動介紹`}">${t("活動介紹")} ${icon("arrow")}</a>
          </div>
        </div>
        <ul class="slot-list">${slots.map(session => {
          const slot = workshopSlot(state, session, now, quota, route.pricing);
          return `<li class="slot">
            <time class="slot-time">${icon("clock")}${timeRange(session)}</time>${workshopSlotStatus(slot)}${slot.button}
          </li>`;
        }).join("")}</ul>
      </section>`;
    }).join("");
    return `<header class="workshop-heading page-heading">
        <h1>${t("手作報名")}</h1>
        ${renderFreePass(quota)}
      </header>
      ${focused ? `<a class="text-link all-activities" href="${catalogHref("workshops", { pricing: route.pricing, category, zone })}">${t("回到報名清單")}</a>`
        : workshopCollections(state, quota, zone)
          + catalogFilters(categoryOptions, category || (zone ? null : ""), t("手作分類"), selected =>
            catalogHref("workshops", { pricing: route.pricing, category: selected, zone: selected ? zone : "" }))}
      ${cards ? `<div class="workshop-list">${cards}</div>` : `<p class="empty-panel">${t("目前沒有符合的場次。")}</p>`}
      ${dataNote(state)}`;
  }

  function workshopSlotStatus(slot) {
    if (!slot.capacity) return `<span class="slot-status">${escapeHtml(slot.text)}</span>`;
    const split = slot.seatSplit
      ? `<span class="slot-seat-split"><span>${t`免費 ${escapeHtml(slot.seatSplit.free)} 位`}</span><span>${t`自費 ${escapeHtml(slot.seatSplit.paid)} 位`}</span></span>` : "";
    return `<div class="slot-status">
      <span class="slot-count">${icon("people")}<span>${t`剩 ${`<strong>${slot.remaining}</strong>`} / ${slot.capacity} 席`}</span></span>
      ${renderMeter(slot.remaining, slot.capacity)}
      ${slot.booked ? `<small class="slot-booked"><span>${t`已報名 ${slot.booked} 位`}</span>${split}</small>` : ""}
      ${slot.note ? `<small class="slot-note">${display(slot.note)}</small>` : ""}
    </div>`;
  }

  function renderMeter(value, total) {
    const percent = total > 0 ? Math.round(100 * value / total) : 0;
    return `<span class="slot-meter" aria-hidden="true" style="--available:${percent}%"><span></span></span>`;
  }

  function renderActivity(state) {
    const route = currentRoute();
    const sessions = state.sessions.filter(session => session.mode !== "archived");
    const activity = sessions.find(session => session.id === route.sessionId);
    if (!activity) {
      return pageHeading(t("活動介紹"), t("目前找不到這項活動。"))
        + `<a class="button button-outline" href="${catalogHref("workshops", { pricing: route.pricing })}">${t("返回手作報名")}</a>`;
    }

    const key = activityKey(activity);
    const group = sessions.filter(session => activityKey(session) === key);
    const description = activity.description || group.find(session => session.description)?.description || t("活動詳細內容待公布。");
    const now = nowInTaipei();
    const quota = bookingRules.freeQuota(state, currentAccount.id);
    return `<div class="activity-page">
      <section class="activity-summary" aria-labelledby="activity-title">
        ${renderWorkshopVisual(activity)}
        <div class="activity-summary-text">
          <p class="category-label">${escapeHtml(categoryLabel(activity))}</p>
          <h1 id="activity-title">${display(activity.name)}</h1>
          <p class="location">${icon("pin")} ${display(activity.location)}</p>
          <p class="activity-description">${display(description)}</p>
          <a class="button button-primary" href="${catalogHref("workshops", route)}">${t("回到這個活動的報名")} ${icon("arrow")}</a>
        </div>
      </section>
      <section class="timeline-panel" aria-labelledby="activity-slots-title">
        <div class="panel-heading"><h2 id="activity-slots-title">${t("活動場次")}</h2></div>
        <ul class="slot-list activity-slots">${group.map(session => `<li class="slot">
          <time class="slot-time">${icon("clock")}${timeRange(session)}</time>
          ${workshopSlotStatus(workshopSlot(state, session, now, quota, route.pricing))}
        </li>`).join("")}</ul>
      </section>
      ${dataNote(state)}
    </div>`;
  }

  function paidLabel(count, fee) {
    if (!count) return t`${0} 位`;
    return fee == null ? t`${count} 位 · 金額待廠商確認` : t`${count} 位 · ${currency(count * fee)}`;
  }

  function renderBookings(state) {
    const heading = pageHeading(t("我的報名"), "", "ticket");
    const records = accountBookings(state);
    const quota = bookingRules.freeQuota(state, currentAccount.id);
    const arrived = state.entrance.includes(currentAccount.id);
    return heading + `<div class="booking-identity">
        <div class="booking-family"><span class="page-icon">${icon("people")}</span><div><strong>${display(currentAccount.name)}</strong>
          <p>${icon(arrived ? "check" : "clock")} ${arrived ? t("家庭日入口已報到") : t("家庭日入口尚未報到")}</p></div></div>
        ${renderFreePass(quota)}
        <div class="booking-identity-actions">
          ${records.length ? `<a class="button button-outline" href="#workshops">${icon("craft")} ${t("繼續報名")}</a>` : ""}
          <button class="button button-primary" type="button" data-action="qr">${icon("qr")} ${t("我的 QR Code")}</button>
        </div>
      </div>` + (records.length
      ? `<div class="booking-list">${records.map(({ session, record }) => `<article class="booking-card">
          <div class="booked-activity">${renderWorkshopVisual(session)}
            <div><p class="category-label">${escapeHtml(session.mode === "archived" ? t("舊版示範場次") : categoryLabel(session))}</p><h2>${display(session.name)}</h2>
              <p class="location">${icon("clock")} ${timeRange(session)}</p>
              <p class="location">${icon("pin")} ${display(session.location)}</p></div>
          </div>
          <dl class="booking-facts">
            <div><dt>${icon("people")} ${t("已報名")}</dt><dd>${t`${record.seats} 位`}</dd></div>
            <div><dt>${icon("ticket")} ${t("免費")}</dt><dd>${t`${record.freeSeats} 位`}</dd></div>
            <div><dt>${t("自費")}</dt><dd>${paidLabel(record.paidSeats, record.fee)}
              ${record.paidOnsite ? `<small class="onsite-receipt">${t("已現場付款")}</small>` : ""}</dd></div>
            <div><dt>${icon("check")} ${t("已報到")}</dt><dd>${t`${record.checkedIn} / ${record.seats} 位`}
              ${renderMeter(record.checkedIn, record.seats)}</dd></div>
          </dl>
          <div class="booking-change">
            ${record.checkedIn > 0
              ? `<p class="booking-change-note">${t("已有報到，無法取消或更改")}</p>`
              : `<button class="button button-outline button-small" type="button" data-action="cancel-booking"
                data-session="${escapeHtml(session.id)}" aria-label="${t`取消或更改報名，${display(session.name)}`}">${t("取消或更改報名")}</button>`}
          </div>
        </article>`).join("")}</div>`
      : `<div class="empty-panel"><p>${t("目前沒有手作報名。")}</p><a class="button button-primary" href="#workshops">${t("看手作場次")}</a></div>`);
  }

  function staffResult(state) {
    if (ui.lookupCode === null) return "";
    const account = demo.accounts.find(item => item.code === ui.lookupCode);
    if (!account) return `<p class="inline-error" role="alert">${t("找不到此 QR Code。請重新讀取或檢查代碼。")}</p>`;

    const session = state.sessions.find(item => item.id === ui.staffSession);
    const record = session && bookingRules.getBooking(state, account.id, session.id);
    if (session && !record) {
      if (canPayOnsite(session, scheduleNow())) {
        const remaining = bookingRules.remainingSeats(state, session);
        if (remaining > 0) return renderOnsiteCheckin(account, session, remaining);
        return `<p class="inline-error" role="alert">${t("此場次已額滿，無法現場加報。")}</p>`;
      }
      return `<p class="inline-error" role="alert">${t("此帳號沒有這一場的報名紀錄。")}</p>`;
    }

    const done = session ? record.checkedIn >= record.seats : state.entrance.includes(account.id);
    const remaining = record ? record.seats - record.checkedIn : 0;
    const message = done ? (session ? t("此場次已全數報到。") : t("此帳號已完成家庭日入場報到。")) : "";
    return `<div class="checkin-result">
      <div><p class="category-label">${session ? display(session.name) + " · " + timeRange(session) : t("家庭日入場")}</p>
        <h2><span class="page-icon">${icon("people")}</span>${display(account.name)}</h2>
        ${record ? `<p>${t`已報名 ${`<strong>${t`${record.seats} 位`}</strong>`} · 已報到 ${`<strong>${t`${record.checkedIn} 位`}</strong>`}`}</p>
          ${renderMeter(record.checkedIn, record.seats)}` : ""}
        ${record?.paidOnsite ? `<p class="onsite-receipt">${t`現場已收 ${currency(record.fee * record.paidSeats)}`}</p>` : ""}
      </div>
      ${done ? `<p class="success-text">${icon("check")} ${message}</p>` : `<form id="confirm-checkin" class="confirm-checkin">
        ${record ? `<label>${t("本次報到人數")}<input id="checkin-count" type="number" value="${remaining}" min="1" max="${remaining}" required></label>` : ""}
        <button class="button button-primary" type="submit">${icon("check")} ${t("確認報到")}</button>
      </form>`}
    </div>`;
  }

  function renderOnsiteCheckin(account, session, remaining) {
    const fee = session.fee ?? null;
    return `<div class="checkin-result onsite-result">
      <div><p class="category-label">${t("現場自費報到")}</p><h2>${display(account.name)}</h2>
        <p>${display(session.name)} · ${timeRange(session)} · <strong>${t`剩 ${remaining} 席`}</strong></p>
      </div>
      <form class="onsite-form" id="onsite-checkin" data-fee="${fee ?? ""}">
        <label>${t("參加人數")}<input name="seats" type="number" min="1" max="${remaining}" step="1" value="1" required></label>
        <label>${t("每人費用（NT$）")}<input name="unitFee" type="number" min="1" step="1" value="${fee ?? ""}"
          ${fee !== null ? "readonly" : `placeholder="${t("輸入現場確認金額")}" required`}></label>
        <p class="onsite-total">${t("本次應收")} <output name="total">${fee === null ? t("待輸入") : currency(fee)}</output></p>
        <button class="button button-primary" type="submit"${fee === null ? " disabled" : ""}>${icon("check")} ${t("確認收費並報到")}</button>
      </form>
    </div>`;
  }

  function updateOnsiteTotal(form) {
    const { seats, unitFee, total } = form.elements;
    const amount = seats.valueAsNumber * unitFee.valueAsNumber;
    const valid = seats.validity.valid && unitFee.validity.valid && Number.isSafeInteger(amount);
    total.value = valid ? currency(amount) : t("待確認");
    form.querySelector('button[type="submit"]').disabled = !valid || form.dataset.submitting === "true";
  }

  async function confirmOnsiteCheckin(form) {
    if (form.dataset.submitting === "true") return;
    const staff = currentAccount;
    const sessionId = ui.staffSession;
    const lookupCode = ui.lookupCode;
    const account = demo.accounts.find(item => item.code === lookupCode);
    if (!sessionId || !account) return;
    const seats = form.elements.seats.valueAsNumber;
    const unitFee = form.elements.unitFee.valueAsNumber;
    const expectedFee = form.dataset.fee ? Number(form.dataset.fee) : null;
    const isCurrent = () => currentAccount === staff && ui.staffSession === sessionId && ui.lookupCode === lookupCode;
    form.dataset.submitting = "true";
    form.querySelector('button[type="submit"]').disabled = true;
    try {
      await updateState(state => {
        if (!isCurrent() || !form.isConnected || !canCheckInSession(state, sessionId)) {
          throw new Error(t("報到資料已更新，請重新確認場次和家庭。"));
        }
        const session = state.sessions.find(item => item.id === sessionId);
        if (!canPayOnsite(session, scheduleNow())) throw new Error(t("此場次目前無法現場自費報到。"));
        return bookingRules.reserveOnsitePaid(state, account.id, sessionId, { seats, unitFee, expectedFee });
      });
      if (!isCurrent()) return;
      ui.staffMessage = t`已收 ${currency(unitFee * seats)}，${seats} 位已報到。`;
    } catch (error) {
      if (!isCurrent()) return;
      ui.staffMessage = error.message;
    }
    render();
  }

  function renderImport(state) {
    return `<section class="staff-panel import-panel" aria-labelledby="import-title">
      <div class="panel-heading"><h2 id="import-title">${t("場次資料匯入")}</h2><a class="text-link" href="sessions.example.json" download="family-day-sessions.example.json">${icon("download")} ${t("JSON 範例")}</a></div>
      <p>${t`匯入活動名稱、時間、地點與每場名額。目前有 ${state.sessions.filter(session => session.mode !== "archived").length} 個場次與時段。`}</p>
      <label class="file-label">${t("選擇場次 JSON")}<input id="import-file" type="file" accept=".json,application/json"></label>
      ${ui.importMessage ? `<p class="form-message" role="status">${display(ui.importMessage)}</p>` : ""}
      ${ui.importPreview ? `<div class="import-preview"><strong>${t`預覽 ${ui.importPreview.length} 個場次`}</strong>
        <ul>${ui.importPreview.slice(0, 4).map(session => `<li>${timeRange(session)} · ${display(session.name)} · ${t`本場 ${session.capacity} 席`}</li>`).join("")}</ul>
        <button class="button button-primary" type="button" data-action="apply-import">${t("套用場次")}</button></div>` : ""}
    </section>`;
  }

  function renderStaff(state) {
    const vendor = currentAccount.role === "vendor";
    const heading = vendor
      ? pageHeading(t("攤位報到"), t("風土博覽會"), "market")
      : pageHeading(t("活動工作人員報到"), t("選入口或場次後掃碼"), "qr");
    const bookedIds = new Set(state.bookings.map(booking => booking.sessionId));
    const sessions = state.sessions.filter(session => session.mode !== "archived"
      && (session.mode === "registration" || bookedIds.has(session.id))
      && (!vendor || session.category === currentAccount.category));
    if (vendor && !sessions.length) return heading + `<p class="empty-panel">${t("目前沒有可報到的攤位場次。")}</p>`;

    if ((vendor || ui.staffSession) && !sessions.some(session => session.id === ui.staffSession)) {
      ui.staffSession = vendor ? sessions[0].id : "";
      ui.lookupCode = null;
    }
    const options = sessions.map(session => `<option value="${session.id}" ${ui.staffSession === session.id ? "selected" : ""}>
      ${display(session.name)} · ${timeRange(session)}</option>`).join("");
    return `${heading}
      <section class="staff-panel" aria-label="${t("掃碼報到")}">
        <form id="lookup-form" class="staff-form">
          <label>${vendor ? t("手作場次") : t("報到類型")}<select name="staff-session" id="staff-session">
            ${vendor ? "" : `<option value="">${t("家庭日入場")}</option>`}
            <optgroup label="${t("手作場次")}">${options}</optgroup></select></label>
          <label>${t("QR Code 代碼")}<input id="staff-code" name="code" type="text" autocomplete="off" spellcheck="false" placeholder="${t("輸入 QR Code 代碼")}" value="${escapeHtml(ui.staffCode)}" required></label>
          <button class="button button-primary" type="submit">${icon("qr")} ${t("查詢報名")}</button>
        </form>
        <div class="scan-actions">
          <label class="button button-quiet file-button">${icon("qr")} ${t("讀取 QR Code 圖片")}
            <input id="qr-file" type="file" accept="image/png,image/jpeg,image/gif,image/webp"></label>
        </div>
        ${ui.staffMessage ? `<p class="form-message" role="status">${display(ui.staffMessage)}</p>` : ""}
        <div id="staff-result" class="staff-result" aria-live="polite">${staffResult(state)}</div>
        ${renderDemoScans("checkin-demo")}
      </section>
      ${canImportSessions() ? renderImport(state) : ""}`;
  }

  function renderDemoScans(action) {
    return `<div class="demo-scan-actions">
      <span>${t("測試掃碼")}</span>
      ${demo.accounts.map(family => `<button class="button button-quiet button-small" type="button" data-action="${action}"
        data-family="${escapeHtml(family.id)}">${display(family.name)}</button>`).join("")}
    </div>`;
  }

  function mealPickup(state, accountId) {
    return (state.mealPickups ?? []).find(record => record.accountId === accountId);
  }

  function familyMealPortions(state, family) {
    return state.mealPortions?.[family.employeeNumber] ?? demo.mealPortions[family.employeeNumber];
  }

  function mealHouseholds(state) {
    const households = [];
    for (const family of demo.accounts) {
      const pickup = mealPickup(state, family.id);
      const portions = pickup?.portions ?? familyMealPortions(state, family);
      if (Number.isSafeInteger(portions) && portions > 0) households.push({ family, portions, pickup });
    }
    return households;
  }

  function renderMealStatistics(state) {
    let expected = 0;
    let collected = 0;
    const pending = [];
    const received = [];
    for (const { family, portions, pickup } of mealHouseholds(state)) {
      expected += portions;
      if (pickup) {
        collected += portions;
        received.push({ family, portions, timestamp: Date.parse(pickup.confirmedAt) });
      } else {
        pending.push({ family, portions });
      }
    }
    received.sort((first, second) => (second.timestamp || 0) - (first.timestamp || 0));

    return `<div class="meal-statistics-header">
      <h2 id="meal-statistics-title">${icon("meal")} ${t("領餐統計")}</h2>
      <button class="button button-outline button-small" type="button" data-action="export-meal-report">${icon("download")} ${t("匯出 Excel")}</button>
      </div>
      <dl class="meal-totals">
        <div><dt>${icon("meal")} ${t("總應領")}</dt><dd>${t`${`<strong>${expected}</strong>`} 份`}</dd></div>
        <div><dt>${icon("check")} ${t("已領取")}</dt><dd>${t`${`<strong>${collected}</strong>`} 份`}</dd></div>
        <div><dt>${icon("clock")} ${t("剩餘")}</dt><dd>${t`${`<strong>${expected - collected}</strong>`} 份`}</dd></div>
      </dl>
      ${renderMeter(collected, expected)}
      <div class="meal-family-group meal-pending">
        <h3>${t("尚未領取的家庭")} <span>${t`${pending.length} 戶`}</span></h3>
        ${pending.length ? `<ul class="meal-family-list meal-pending-list">${pending.map(({ family, portions }) => `<li>
          <div><strong>${display(family.name)}</strong><small>${escapeHtml(family.employeeNumber)}</small></div>
          <strong>${t`${portions} 份`}</strong>
        </li>`).join("")}</ul>` : `<p>${expected ? t("應領便當已全數領取。") : t("目前沒有應領便當的家庭。")}</p>`}
      </div>
      <div class="meal-family-group meal-received">
        <h3>${t("已領取的家庭")} <span>${t`${received.length} 戶`}</span>${received.length ? `<span>${t("台北時間")}</span>` : ""}</h3>
        ${received.length ? `<ul class="meal-family-list meal-received-list">${received.map(({ family, portions, timestamp }) => `<li>
          <div><strong>${display(family.name)}</strong><small>${escapeHtml(family.employeeNumber)}</small></div>
          <div class="meal-received-details"><strong>${t`${portions} 份`}</strong>
            ${Number.isFinite(timestamp)
              ? `<time datetime="${new Date(timestamp).toISOString()}">${icon("clock")} ${mealPickupClock.format(timestamp)}</time>`
              : `<small>${t("時間未記錄")}</small>`}
          </div>
        </li>`).join("")}</ul>` : `<p>${t("目前還沒有家庭領取便當。")}</p>`}
      </div>`;
  }

  async function exportMealReport(button) {
    const staff = currentAccount;
    const rows = mealHouseholds(readState()).map(({ family, portions, pickup }) => ({
      employeeNumber: family.employeeNumber,
      expected: portions,
      collected: pickup?.portions ?? 0,
      confirmedAt: pickup?.confirmedAt
    }));
    button.disabled = true;
    try {
      const file = await window.FamilyDayMealReport.create(rows, locale.language);
      if (currentAccount !== staff) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = t("領餐統計_") + nowInTaipei().date + ".xlsx";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      if (currentAccount === staff) showToast(t("無法匯出領餐統計，請再試一次。"));
    } finally {
      button.disabled = false;
    }
  }

  function mealResult(state) {
    if (!ui.mealCode) return "";
    const family = demo.accounts.find(account => account.code === ui.mealCode);
    if (!family) return `<p class="inline-error">${t("查無此家庭 QR Code。")}</p>`;

    const pickup = mealPickup(state, family.id);
    const portions = pickup?.portions ?? familyMealPortions(state, family);
    if (!Number.isSafeInteger(portions) || portions < 0) return `<p class="inline-error">${t("此家庭暫無應領便當資料。")}</p>`;

    return `<div class="checkin-result meal-result">
      <div>
        <h2><span class="page-icon">${icon("meal")}</span>${display(family.name)}</h2>
        <p class="meal-portions">${t`應領 ${`<strong>${portions}</strong>`} 份便當`}</p>
        <p class="meal-status${pickup ? " meal-status-done" : ""}">${pickup ? icon("check") + " " + t("已領取") : portions === 0 ? t("無需領餐") : t("尚未領取")}</p>
      </div>
      ${pickup || portions === 0 ? "" : `<form id="confirm-meal" data-portions="${portions}"><button class="button button-primary" type="submit">${icon("check")} ${t("確認領餐")}</button></form>`}
    </div>`;
  }

  function renderMeal(state) {
    return `${pageHeading(t("便當領取"), t("每戶一次領取"), "meal")}
      <div class="meal-workspace">
      <section class="staff-panel meal-panel" aria-label="${t("領餐掃碼")}">
        <form id="meal-lookup" class="staff-form meal-form">
          <label>${t("家庭 QR Code 代碼")}<input id="meal-code" name="code" type="text" autocomplete="off" spellcheck="false"
            autocapitalize="characters" maxlength="80" value="${escapeHtml(ui.mealCode)}" required></label>
          <button class="button button-primary" type="submit">${icon("qr")} ${t("查詢領餐")}</button>
        </form>
        <div class="scan-actions">
          <button class="button button-outline" type="button" data-action="meal-camera">${icon("camera")} ${t("開啟相機掃描")}</button>
          <label class="button button-quiet file-button">${icon("qr")} ${t("讀取 QR Code 圖片")}
            <input id="meal-qr-file" type="file" accept="image/png,image/jpeg,image/gif,image/webp"></label>
        </div>
        <video class="meal-video" id="meal-video" autoplay playsinline muted hidden aria-label="${t("領餐掃碼相機預覽")}"></video>
        <p id="meal-error" class="inline-error" role="alert" hidden></p>
        <div id="meal-result" class="staff-result" aria-live="polite">${mealResult(state)}</div>
        ${renderDemoScans("meal-demo")}
      </section>
      <section class="staff-panel meal-panel meal-statistics" id="meal-statistics" aria-labelledby="meal-statistics-title">
        ${renderMealStatistics(state)}
      </section>
      </div>
      ${canImportMealRoster() ? `<details class="staff-panel meal-panel meal-import-panel">
        <summary>${t("便當名單匯入")}</summary>
        <div class="meal-import-content">
          <p>${t("用第一個工作表的「員工編號」與「家庭日報名人數」更新列出的家庭。每位報名者計 1 份便當。")}</p>
          <a class="text-link" href="meal-roster.example.xlsx" download="${t("便當名單匯入範例.xlsx")}">${icon("download")} ${t("下載 Excel 範例")}</a>
          <label class="file-label">${t("選擇 Excel 名單")}<input id="meal-import-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
          <p id="meal-import-message" class="form-message" role="status" hidden></p>
          <div id="meal-import-preview">${mealImportPreview(ui.mealImportRows)}</div>
        </div>
      </details>` : ""}`;
  }

  function render() {
    stopMealCamera();
    const page = currentPage();
    if (page !== "directory" && directoryMap) {
      directoryMap.destroy();
      directoryMap = null;
    }
    const showLogin = page === "login";
    for (const control of signedInControls) control.hidden = !isFamily();
    accountButton.hidden = showLogin;
    if (showLogin) {
      document.title = t(pages.login) + t("｜台味旺得福");
      main.innerHTML = renderLogin();
      return;
    }

    const state = readState();
    const renderPage = {
      home: renderHome, schedule: renderSchedule,
      workshops: renderWorkshops, activity: renderActivity, bookings: renderBookings,
      staff: renderStaff, vendor: renderStaff, meal: renderMeal
    };
    document.title = page === "home" ? t("台味旺得福｜2027 林口康橋家庭日") : t(pages[page]) + t("｜台味旺得福");
    const navPage = page === "activity" ? "workshops" : page;
    for (const item of document.querySelectorAll("[data-nav]")) {
      if (item.dataset.nav === navPage) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    }
    accountButton.textContent = t(currentAccount.name);
    if (page === "directory") {
      const route = currentRoute();
      const requestedArea = route.sessionId;
      const areaId = directoryById.has(requestedArea) ? requestedArea : "";
      const nextStop = directoryNextStop(state, route);
      if (directoryMap) {
        const panel = main.querySelector("#directory-next-stop");
        const now = scheduleNow();
        panel.hidden = !nextStop;
        panel.dataset.minute = clockMinute(now);
        panel.innerHTML = renderDirectoryStop(state, nextStop, now);
        main.querySelector("#directory-details").innerHTML = renderDirectoryDetails(state);
        directoryMap.setArea(areaId);
      } else {
        main.innerHTML = renderDirectory(state, nextStop);
        directoryMap = window.FamilyDayMap.create(main.querySelector("#directory-map"), mapRegions, {
          areaId, mode: nextStop ? "depth" : ui.directoryMapMode, arrivalFocus: Boolean(nextStop), festivalMotion,
          onSelect: selectDirectoryArea,
          onModeChange: mode => { ui.directoryMapMode = mode; }
        });
      }
      return;
    }
    main.innerHTML = renderPage[page](state);
    if (page === "schedule") updateTimetableLine();
  }

  function showDialog(title, content) {
    dialogContent.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${title}</h2>
      <button class="icon-button" type="button" data-action="close-dialog" aria-label="${t("關閉")}">${icon("close")}</button></div>${content}`;
    if (!dialog.open) dialog.showModal();
  }

  function renderLogin() {
    return `<section class="login-panel" aria-labelledby="login-title">
      <div class="login-branding">
        <p>${t("台味旺得福")}</p>
        <div class="poster-panel login-visual">
          <img src="assets/taiwanderful-main-visual-c.jpg" width="1330" height="1880" alt="" loading="lazy">
        </div>
      </div>
      <div class="login-card">
        <h1 id="login-title">${t("選擇示範角色")}</h1>
        <div class="demo-role-list">
          ${Object.values(roles).map(role => `<button class="demo-role" type="button" data-action="demo-login" data-account="${role.accountId}">
            <span class="demo-role-icon">${icon(role.icon)}</span>
            <span><strong>${display(role.name)}</strong><small>${display(role.description)}</small></span>${icon("arrow")}
          </button>`).join("")}
        </div>
        <details class="demo-other-families">
          <summary>${t("其他示範家庭")}</summary>
          <div class="dialog-actions">
            ${demo.accounts.slice(1).map(account => `<button class="button button-quiet button-small" type="button"
              data-action="demo-login" data-account="${escapeHtml(account.id)}">${display(account.name)}</button>`).join("")}
          </div>
        </details>
      </div>
    </section>`;
  }

  function showAccount() {
    showDialog(t(roles[currentAccount.role].name), `<p class="form-hint">${display(currentAccount.name)} · ${escapeHtml(currentAccount.employeeNumber)}</p>
      <div class="dialog-actions">${isFamily() ? `<button class="button button-primary" data-action="qr" type="button">${t("我的 QR Code")}</button>` : ""}
      <button class="button button-quiet" data-action="logout" type="button">${t("切換角色")}</button></div>`);
  }

  async function showQr() {
    const account = currentAccount;
    const route = location.hash;
    const qr = window.qrcode(0, "H");
    qr.addData(account.code);
    qr.make();
    const moduleSize = 10;
    const padding = 4 * moduleSize;
    const modules = qr.getModuleCount();
    const size = modules * moduleSize + 2 * padding;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, size, size);
    context.fillStyle = "#000";
    for (let row = 0; row < modules; row++) {
      for (let column = 0; column < modules; column++) {
        if (qr.isDark(row, column)) {
          context.fillRect(padding + column * moduleSize, padding + row * moduleSize, moduleSize, moduleSize);
        }
      }
    }

    const crest = new Image();
    crest.src = "assets/kcislk-emblem.png";
    try {
      await crest.decode();
      // 只覆蓋正中央 5 個模組寬，保留定位圖案及四周留白。
      const backing = 5 * moduleSize;
      const start = (size - backing) / 2;
      const width = backing - 6;
      const height = width * crest.naturalHeight / crest.naturalWidth;
      context.fillStyle = "#fff";
      context.fillRect(start, start, backing, backing);
      context.drawImage(crest, (size - width) / 2, (size - height) / 2, width, height);
    } catch { /* 校徽載入失敗時仍可出示家庭 QR Code。 */ }
    if (currentAccount !== account || route !== location.hash) return;
    const image = canvas.toDataURL("image/png");
    showDialog(t("我的 QR Code"), `<div class="qr-dialog">
      <strong>${display(account.name)}</strong>
      <p>${icon("people")} ${t("全家共用・入場、手作、領餐")}</p>
      <div class="qr-frame"><img src="${image}" width="232" height="232" alt="${t("中央有康橋校徽的家庭 QR Code")}"></div>
      <p class="qr-reference">${t("示範代碼")} <code>${escapeHtml(account.code)}</code></p>
      <a class="button button-quiet" href="${image}" download="family-day-qr.png">${icon("download")} ${t("下載 QR Code")}</a>
    </div>`);
  }

  function showBooking(sessionId, paidOnly) {
    const state = readState();
    const session = state.sessions.find(item => item.id === sessionId);
    if (!session || sessionEnded(session, nowInTaipei())) {
      return showToast(t("此場次目前無法用這個方式報名。"));
    }
    try { bookingRules.quote(state, currentAccount.id, sessionId, 1, !paidOnly); }
    catch (error) { return showToast(error.message); }

    bookingDialog = { sessionId, paidOnly, quote: null };
    showDialog(paidOnly ? t("確認自費報名") : t("確認課程報名"), `<form id="booking-form" class="dialog-form">
      <div class="booking-context"><strong id="booking-name">${display(session.name)}</strong>
        <span id="booking-location">${timeRange(session)} · ${display(session.location)}</span><span id="booking-available"></span></div>
      <label>${t("參加人數")}<input id="seats" name="seats" type="number" min="1" max="${bookingRules.remainingSeats(state, session)}" value="1" required autofocus></label>
      <label class="checkbox-label"><input id="use-free" name="use-free" type="checkbox"${paidOnly ? "" : " checked"}> ${t("這場使用 1 席教職員免費名額")}</label>
      <div id="booking-quote" aria-live="polite"></div>
      <p class="inline-error" id="booking-error" role="alert" hidden></p>
      <button class="button button-primary" id="book-submit" type="submit">${t("確認報名")}</button>
    </form>`);
    refreshQuote();
  }

  function showBookingCancellation(sessionId) {
    if (!isFamily() || currentPage() !== "bookings") return;
    const state = readState();
    const session = state.sessions.find(item => item.id === sessionId);
    const booking = bookingRules.getBooking(state, currentAccount.id, sessionId);
    if (!session || !booking || booking.checkedIn > 0) {
      render();
      return showToast(t("這筆報名狀態已更新，請重新確認。"));
    }

    const freeSeats = booking.freeSeats ?? 0;
    const paidSeats = booking.paidSeats ?? (booking.seats - freeSeats);
    const seatDetails = [
      freeSeats ? t`免費 ${freeSeats} 位` : "",
      paidSeats ? t`自費 ${paidSeats} 位` : ""
    ].filter(Boolean).join("・");
    const cancellationNote = session.mode === "archived"
      ? t("確認後會取消這筆舊版報名。")
      : t`取消後會釋出這筆報名的 ${booking.seats} 席。${freeSeats ? t("這場使用的免費額度也會歸還。") : ""}`;
    showDialog(t("取消或更改報名"), `<form id="cancel-booking-form" class="dialog-form"
        data-session="${escapeHtml(sessionId)}" data-booking-id="${escapeHtml(booking.bookingId)}">
      <div class="booking-context"><strong>${display(session.name)}</strong>
        <span>${timeRange(session)} · ${display(session.location)}</span>
        <span>${t`共 ${escapeHtml(booking.seats)} 位 · ${escapeHtml(seatDetails)}`}</span></div>
      <p>${escapeHtml(cancellationNote)}</p>
      <p class="inline-error" id="cancel-booking-error" role="alert" hidden></p>
      <div class="dialog-actions">
        <button class="button button-outline" type="button" data-action="close-dialog" autofocus>${t("保留報名")}</button>
        <button class="button button-outline button-danger" type="submit" value="cancel">${t("只取消報名")}</button>
        <button class="button button-primary" type="submit" value="reselect">${t("取消並重選")}</button>
      </div>
    </form>`);
  }

  async function confirmBookingCancellation(form, reselect) {
    const family = currentAccount;
    const { session, bookingId } = form.dataset;
    const expectedId = bookingId ? Number(bookingId) : undefined;
    const buttons = [...form.querySelectorAll('button[type="submit"]')];
    for (const button of buttons) button.disabled = true;
    try {
      await updateState(state => {
        if (currentAccount !== family || !form.isConnected || !dialog.open || currentPage() !== "bookings") {
          throw new Error(t("請重新確認取消報名。"));
        }
        return bookingRules.cancel(state, family.id, session, expectedId);
      });
      if (currentAccount !== family || !form.isConnected || !dialog.open) return;
      dialog.close();
      if (reselect) {
        location.hash = "workshops";
      } else {
        render();
        main.focus({ preventScroll: true });
      }
      showToast(t("已取消報名。"));
    } catch (error) {
      if (currentAccount === family && form.isConnected && dialog.open) {
        fieldError("cancel-booking-error", error.message);
      }
    } finally {
      for (const button of buttons) button.disabled = false;
    }
  }

  function refreshQuote() {
    const form = document.getElementById("booking-form");
    if (!form || !currentAccount) return;
    const state = readState();
    const session = state.sessions.find(item => item.id === bookingDialog.sessionId);
    const seats = form.elements.seats;
    const free = form.querySelector("#use-free");
    const quoteArea = document.getElementById("booking-quote");
    const submit = document.getElementById("book-submit");
    const remaining = session ? bookingRules.remainingSeats(state, session) : 0;
    const payment = session && bookingRules.pricingFor(session);
    const freeOnly = payment === "free";
    const mixed = payment === "mixed" && !bookingDialog.paidOnly;
    const blockedReason = mixed ? bookingRules.freeSeatBlockedReason(session, bookingRules.freeQuota(state, currentAccount.id)) : "";
    const canClaim = mixed && !blockedReason;
    free.closest("label").hidden = !canClaim;
    free.disabled = !canClaim;
    if (!canClaim) free.checked = false;
    seats.max = freeOnly ? Math.min(remaining, 1) : remaining;
    seats.readOnly = freeOnly;
    if (freeOnly) seats.value = "1";
    if (session) {
      const label = t(pricingLabel(session)) || (bookingDialog.paidOnly ? t("自費報名") : "");
      document.getElementById("booking-available").textContent = [label, t`本場剩 ${remaining} 席`].filter(Boolean).join(" · ");
      document.getElementById("booking-name").textContent = session.name;
      document.getElementById("booking-location").textContent = session.start + "–" + session.end + " · " + session.location;
    }
    try {
      if (bookingDialog.paidOnly && freeOnly) throw new Error(t("此場已更新為免費場，請重新選擇場次。"));
      if (session && sessionEnded(session, nowInTaipei())) throw new Error(t("此場次已結束。"));
      const quote = bookingRules.quote(state, currentAccount.id, bookingDialog.sessionId, seats.valueAsNumber, freeOnly || free.checked);
      bookingDialog.quote = quote;
      submit.disabled = false;
      quoteArea.innerHTML = `<dl class="quote ${mixed ? "" : "quote-single"}">
        ${mixed || freeOnly ? `<div><dt>${t("免費")}</dt><dd>${t`${quote.freeSeats} 位`}</dd></div>` : ""}
        ${mixed || !freeOnly ? `<div><dt>${t("自費")}</dt><dd>${paidLabel(quote.paidSeats, quote.fee)}</dd></div>` : ""}</dl>
        ${blockedReason ? `<p class="form-hint">${escapeHtml(blockedReason)}</p>` : ""}
        ${quote.paidSeats ? `<p class="form-hint">${t("自費參加的付款方式依廠商公告。")}</p>` : ""}`;
    } catch (error) {
      bookingDialog.quote = null;
      submit.disabled = true;
      quoteArea.innerHTML = `<p class="inline-error">${display(error.message)}</p>`;
    }
  }

  function showToast(message) {
    toast.textContent = t(message);
    toast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => { toast.hidden = true; }, 4500);
  }

  function fieldError(id, message) {
    const node = document.getElementById(id);
    node.hidden = !message;
    node.textContent = t(message);
  }

  async function readQrFile(file) {
    if (file.size > 8 * 1024 * 1024) throw new Error(t("請選擇 8 MB 以內的 QR Code 圖片。"));
    const url = URL.createObjectURL(file);
    try {
      const photo = new Image();
      photo.src = url;
      await photo.decode();
      const ratio = Math.min(1, 1400 / Math.max(photo.naturalWidth, photo.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * ratio));
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(photo, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const result = window.jsQR(pixels.data, pixels.width, pixels.height);
      if (!result) throw new Error(t("讀不到 QR Code，請使用清楚的 QR Code 圖片。"));
      return result.data;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function lookup(code) {
    if (!canCheckInSession(readState(), ui.staffSession)) return;
    ui.staffCode = code;
    ui.lookupCode = code.trim().toUpperCase();
    ui.staffMessage = "";
    render();
  }

  function refreshMealResult(state = readState()) {
    const result = document.getElementById("meal-result");
    if (isMealStaff() && result) result.innerHTML = mealResult(state);
  }

  function refreshMealDashboard() {
    const statistics = document.getElementById("meal-statistics");
    if (!isMealStaff() || !statistics) return;
    const state = readState();
    refreshMealResult(state);
    statistics.innerHTML = renderMealStatistics(state);
  }

  function clearMealLookup() {
    ui.mealCode = "";
    fieldError("meal-error", "");
    refreshMealResult();
  }

  function lookupMeal(code) {
    if (!isMealStaff() || currentPage() !== "meal") return;
    stopMealCamera();
    document.getElementById("meal-qr-file").value = "";
    clearMealLookup();
    const normalized = code.trim().toUpperCase();
    if (normalized.length > 80) return fieldError("meal-error", t("查無此家庭 QR Code。"));
    ui.mealCode = normalized;
    document.getElementById("meal-code").value = normalized;
    refreshMealResult();
  }

  async function confirmMeal(form) {
    const staff = currentAccount;
    const family = demo.accounts.find(account => account.code === ui.mealCode);
    const portions = Number(form.dataset.portions);
    if (!family || !Number.isSafeInteger(portions) || portions < 1) return;
    form.querySelector('button[type="submit"]').disabled = true;
    try {
      await updateState(state => {
        if (currentAccount !== staff || !isMealStaff()) throw new Error(t("請重新登入領餐工作台。"));
        if (mealPickup(state, family.id)) throw new Error(t("此家庭已領取便當。"));
        if (familyMealPortions(state, family) !== portions) throw new Error(t("應領份數已更新。請核對後再確認領餐。"));
        const receipt = { accountId: family.id, portions, staffId: staff.id, confirmedAt: new Date().toISOString() };
        return { ...state, mealPickups: [...(state.mealPickups ?? []), receipt] };
      });
      if (currentAccount === staff) showToast(t`已確認領取 ${portions} 份便當。`);
    } catch (error) {
      if (currentAccount === staff && ui.mealCode === family.code) fieldError("meal-error", error.message);
    } finally {
      refreshMealDashboard();
    }
  }

  function mealImportPreview(rows) {
    if (!rows) return "";
    const total = rows.reduce((sum, row) => sum + row.portions, 0);
    return `<div class="import-preview">
      <strong>${t`預覽 ${rows.length} 戶，共 ${total} 份便當`}</strong>
      <ul>${rows.slice(0, 6).map(row => `<li>${escapeHtml(row.employeeNumber)} ・ ${t`${row.portions} 份`}</li>`).join("")}</ul>
      ${rows.length > 6 ? `<p class="form-message">${t`另有 ${rows.length - 6} 戶。`}</p>` : ""}
      <button class="button button-primary" type="button" data-action="apply-meal-import">${t("套用便當名單")}</button>
    </div>`;
  }

  function validateMealRoster(state, rows) {
    const families = new Map(demo.accounts.map(family => [family.employeeNumber.toUpperCase(), family]));
    const seen = new Set();
    return rows.map(row => {
      const key = row.employeeNumber.toUpperCase();
      const family = families.get(key);
      const rowNumber = row.rowNumber;
      if (!family) throw new Error(t`第 ${rowNumber} 列的員工編號查無家庭帳號。`);
      if (seen.has(key)) throw new Error(t`第 ${rowNumber} 列的員工編號重複。`);
      seen.add(key);
      const pickup = mealPickup(state, family.id);
      if (pickup && pickup.portions !== row.portions) throw new Error(t`第 ${rowNumber} 列已領取 ${pickup.portions} 份，請核對此筆份數。`);
      return { ...row, employeeNumber: family.employeeNumber };
    });
  }

  function showMealImportMessage(message, isError = false) {
    const status = document.getElementById("meal-import-message");
    if (!status) return;
    status.classList.toggle("inline-error", isError);
    fieldError(status.id, message);
  }

  async function prepareMealRoster(input) {
    ui.mealImportRows = null;
    const preview = document.getElementById("meal-import-preview");
    preview.replaceChildren();
    const file = input.files[0];
    showMealImportMessage(file ? t("正在檢查 Excel 名單…") : "");
    if (!file) return;
    try {
      const rows = await window.FamilyDayMealRoster.read(file);
      if (!input.isConnected || input.files[0] !== file || !canImportMealRoster()) return;
      ui.mealImportRows = validateMealRoster(readState(), rows);
      preview.innerHTML = mealImportPreview(ui.mealImportRows);
      showMealImportMessage(t("請核對預覽，再套用便當名單。"));
    } catch (error) {
      if (!input.isConnected || input.files[0] !== file) return;
      input.value = "";
      showMealImportMessage(error.message, true);
    }
  }

  async function applyMealRoster(button) {
    const rows = ui.mealImportRows;
    const staff = currentAccount;
    if (!rows || !canImportMealRoster()) return;
    button.disabled = true;
    try {
      await updateState(state => {
        if (currentAccount !== staff || !canImportMealRoster() || ui.mealImportRows !== rows) {
          throw new Error(t("此份名單的預覽已變動，請重新選擇檔案。"));
        }
        const updates = validateMealRoster(state, rows);
        const counts = Object.fromEntries(updates.map(row => [row.employeeNumber, row.portions]));
        return { ...state, mealPortions: { ...state.mealPortions, ...counts } };
      });
      if (currentAccount !== staff || ui.mealImportRows !== rows) return;
      ui.mealImportRows = null;
      document.getElementById("meal-import-file").value = "";
      document.getElementById("meal-import-preview").replaceChildren();
      showMealImportMessage(t`已更新 ${rows.length} 戶的便當份數。`);
      refreshMealDashboard();
    } catch (error) {
      if (button.isConnected && ui.mealImportRows === rows) {
        button.disabled = false;
        showMealImportMessage(error.message, true);
      }
    }
  }

  function stopMealCamera() {
    if (!mealCamera) return;
    const { video, button, stream, timer } = mealCamera;
    mealCamera = null;
    clearInterval(timer);
    stream?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    video.hidden = true;
    button.innerHTML = icon("qr") + " " + t("開啟相機掃描");
  }

  async function toggleMealCamera(button) {
    if (mealCamera) return stopMealCamera();
    document.getElementById("meal-qr-file").value = "";
    clearMealLookup();
    document.getElementById("meal-code").value = "";
    if (!navigator.mediaDevices?.getUserMedia) {
      return fieldError("meal-error", t("此環境無法使用相機，請讀取 QR Code 圖片或輸入代碼。"));
    }

    const video = document.getElementById("meal-video");
    const scanner = { video, button };
    mealCamera = scanner;
    button.textContent = t("停止相機掃描");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
      if (mealCamera !== scanner) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      scanner.stream = stream;
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      if (mealCamera !== scanner) return;

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      scanner.timer = setInterval(() => {
        if (video.readyState < 2) return;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const qr = window.jsQR(pixels.data, pixels.width, pixels.height);
        if (qr?.data) lookupMeal(qr.data);
      }, 140);
    } catch {
      if (mealCamera !== scanner) return;
      stopMealCamera();
      fieldError("meal-error", t("無法開啟相機，請確認相機權限，或讀取 QR Code 圖片。"));
    }
  }

  async function handleClick(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, session, filter } = button.dataset;
    if (action === "demo-login") {
      const account = accountsById.get(button.dataset.account);
      if (!currentAccount && account && main.contains(button)) openDemoAccount(account);
      return;
    }
    if (!currentAccount) return;
    const mealAction = ["meal-camera", "meal-demo", "apply-meal-import", "export-meal-report"].includes(action);
    const accountAction = ["account", "close-dialog", "logout"].includes(action);
    const checkinAction = ["checkin-demo", "apply-import"].includes(action);
    if (mealAction && !isMealStaff()) return;
    if (isMealStaff() && !mealAction && !accountAction) return;
    if (checkinAction && !canCheckIn()) return;
    if (canCheckIn() && !checkinAction && !accountAction) return;
    switch (action) {
      case "account": showAccount(); break;
      case "close-dialog": dialog.close(); break;
      case "logout": openDemoAccount(null); break;
      case "qr": showQr(); break;
      case "toggle-festival": festivalMotion.toggle(); break;
      case "meal-camera": await toggleMealCamera(button); break;
      case "apply-meal-import": await applyMealRoster(button); break;
      case "export-meal-report": await exportMealReport(button); break;
      case "meal-demo": {
        const family = demo.accounts.find(account => account.id === button.dataset.family);
        if (family) lookupMeal(family.code);
        break;
      }
      case "book": showBooking(session, button.dataset.payment === "paid"); break;
      case "cancel-booking": showBookingCancellation(session); break;
      case "directory-map":
        focusDirectorySection("directory-map");
        break;
      case "directory-details":
        focusDirectorySection("directory-zone");
        break;
      case "directory-zone":
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) break;
        if (location.hash === button.hash) {
          event.preventDefault();
          focusDirectorySection("directory-zone");
        } else {
          ui.directoryJumpHash = button.hash;
        }
        break;
      case "schedule-filter":
        ui.scheduleGroup = filter;
        render();
        main.querySelector('.filter[aria-pressed="true"]')?.focus();
        break;
      case "jump-now": {
        const line = document.getElementById("timetable-now-line");
        if (line && !line.hidden) {
          const scroller = line.parentElement;
          const headerHeight = scroller.querySelector("thead").offsetHeight;
          const bodyHeight = scroller.clientHeight - headerHeight;
          scroller.scrollTop = line.offsetTop - headerHeight - bodyHeight * 0.3;
          scroller.focus({ preventScroll: true });
          scroller.scrollIntoView({ block: "start", inline: "nearest" });
          if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            line.getAnimations().forEach(animation => animation.cancel());
            line.animate([
              { boxShadow: "0 1px var(--on-color)" },
              { boxShadow: "0 0 0 4px var(--timeline-glow)" },
              { boxShadow: "0 1px var(--on-color)" }
            ], { duration: 800, easing: "ease-out" });
          }
        }
        break;
      }
      case "checkin-demo": {
        const family = demo.accounts.find(account => account.id === button.dataset.family);
        if (family) lookup(family.code);
        break;
      }
      case "apply-import":
        if (canImportSessions() && ui.importPreview) {
          const staff = currentAccount;
          const sessions = ui.importPreview;
          try {
            button.disabled = true;
            await updateState(state => {
              if (currentAccount !== staff || ui.importPreview !== sessions) throw new Error(t("請重新預覽場次資料。"));
              return bookingRules.withSessions(state, sessions);
            });
            if (currentAccount !== staff || ui.importPreview !== sessions) return;
            ui.importMessage = t`已套用 ${sessions.length} 個場次。`;
            ui.importPreview = null;
          } catch (error) {
            if (currentAccount !== staff) return;
            ui.importMessage = error.message;
          }
          render();
        }
        break;
    }
  }

  async function handleSubmit(event) {
    const form = event.target;
    if (!["booking-form", "cancel-booking-form", "lookup-form", "onsite-checkin", "confirm-checkin", "meal-lookup", "confirm-meal"].includes(form.id)) return;
    event.preventDefault();

    if (form.id === "cancel-booking-form") {
      const choice = event.submitter?.value;
      if ((choice === "cancel" || choice === "reselect") && isFamily() && currentPage() === "bookings"
          && dialog.open && dialog.contains(form)) {
        await confirmBookingCancellation(form, choice === "reselect");
      }
      return;
    }

    if (form.id === "meal-lookup" || form.id === "confirm-meal") {
      if (!isMealStaff() || currentPage() !== "meal" || !main.contains(form)) return;
      if (form.id === "meal-lookup") lookupMeal(form.elements.code.value);
      else await confirmMeal(form);
      return;
    }

    if (form.id === "booking-form") {
      if (!isFamily() || !bookingDialog?.quote || !dialog.contains(form)) return;
      const { sessionId, quote } = bookingDialog;
      const family = currentAccount;
      const submit = form.querySelector("#book-submit");
      submit.disabled = true;
      try {
        await updateState(state => {
          if (currentAccount !== family) throw new Error(t("請重新登入並確認報名。"));
          const session = state.sessions.find(item => item.id === sessionId);
          if (session && sessionEnded(session, nowInTaipei())) throw new Error(t("此場次已結束。"));
          return bookingRules.reserve(state, family.id, sessionId, quote);
        });
        if (currentAccount !== family) return;
        dialog.close();
        if (currentPage() === "bookings") render();
        else location.hash = "bookings";
        showToast(t`報名完成，共 ${quote.seats} 位。`);
      } catch (error) {
        if (currentAccount === family && form.isConnected) {
          fieldError("booking-error", error.message);
          refreshQuote();
        }
      }
      return;
    }

    if (!canCheckIn() || !main.contains(form)) return;
    if (form.id === "lookup-form") {
      ui.staffSession = form.elements["staff-session"].value;
      return lookup(form.elements.code.value);
    }
    if (form.id === "onsite-checkin") return confirmOnsiteCheckin(form);

    const staff = currentAccount;
    const account = demo.accounts.find(item => item.code === ui.lookupCode);
    if (!account) return;
    const sessionId = ui.staffSession;
    const count = form.querySelector("#checkin-count")?.valueAsNumber ?? 1;
    form.querySelector('button[type="submit"]').disabled = true;
    try {
      await updateState(state => {
        if (currentAccount !== staff || !canCheckInSession(state, sessionId)) {
          throw new Error(t("此帳號無法辦理該項報到。"));
        }
        return bookingRules.checkIn(state, account.id, sessionId, count);
      });
      if (currentAccount !== staff) return;
      ui.staffMessage = sessionId ? t`本次完成 ${count} 位手作報到。` : t("已完成家庭日入場報到。");
    } catch (error) {
      if (currentAccount !== staff) return;
      ui.staffMessage = error.message;
    }
    render();
  }

  async function handleChange(event) {
    const input = event.target;
    if (input.id === "schedule-demo-mode") {
      ui.scheduleDemoEnabled = input.checked;
      document.getElementById("schedule-demo-time").disabled = !input.checked;
      refreshTimeDisplays(true);
    } else if (input.id === "schedule-demo-time") {
      if (input.validity.valid) ui.scheduleDemoTime = input.value.slice(0, 5);
      input.value = ui.scheduleDemoTime;
      refreshTimeDisplays();
    } else if (input.id === "meal-import-file" && canImportMealRoster()) {
      await prepareMealRoster(input);
    } else if (input.id === "meal-qr-file" && isMealStaff() && input.files[0]) {
      stopMealCamera();
      clearMealLookup();
      document.getElementById("meal-code").value = "";
      const file = input.files[0];
      try {
        const code = await readQrFile(file);
        if (input.isConnected && input.files[0] === file) lookupMeal(code);
      } catch (error) {
        if (!input.isConnected || input.files[0] !== file) return;
        input.value = "";
        fieldError("meal-error", error instanceof DOMException ? t("無法讀取 QR Code 圖片。") : error.message);
      }
    } else if (input.id === "staff-session" && canCheckIn()) {
      ui.staffSession = input.value;
      ui.lookupCode = null;
      ui.staffMessage = "";
      render();
      document.getElementById("staff-session").focus();
    } else if (input.id === "qr-file" && canCheckIn() && input.files[0]) {
      const session = ui.staffSession;
      try {
        const code = await readQrFile(input.files[0]);
        if (input.isConnected && canCheckIn() && ui.staffSession === session) lookup(code);
      } catch (error) {
        if (!input.isConnected) return;
        ui.staffMessage = error.message;
        ui.lookupCode = null;
        if (canCheckIn()) render();
      }
    } else if (input.id === "import-file" && canImportSessions() && input.files[0]) {
      try {
        const data = (await input.files[0].text()).replace(/^\uFEFF/, "");
        if (!input.isConnected) return;
        ui.importPreview = bookingRules.readSessions(JSON.parse(data));
        ui.importMessage = t("已檢查格式，可預覽後套用。");
      } catch (error) {
        ui.importPreview = null;
        ui.importMessage = error instanceof SyntaxError ? t("JSON 格式有誤，請參考範例檔。") : error.message;
      }
      if (canImportSessions()) render();
    }
  }

  renderHeaderLanguage();
  languagePicker.addEventListener("click", event => {
    const button = event.target.closest("[data-language]");
    if (!button || !locale.set(button.dataset.language)) return;
    directoryMap?.destroy();
    directoryMap = null;
    Object.assign(ui, { staffMessage: "", importMessage: "" });
    toast.hidden = true;
    renderHeaderLanguage();
    render();
  });
  document.addEventListener("click", handleClick);
  document.addEventListener("submit", handleSubmit);
  document.addEventListener("change", handleChange);
  document.addEventListener("input", event => {
    if (event.target.id === "meal-code" && isMealStaff()) {
      stopMealCamera();
      document.getElementById("meal-qr-file").value = "";
      clearMealLookup();
    }
    if (event.target.id === "staff-code") {
      ui.staffCode = event.target.value;
      ui.lookupCode = null;
      document.getElementById("staff-result")?.replaceChildren();
    }
    if (event.target.id === "seats" || event.target.id === "use-free") {
      fieldError("booking-error", "");
      refreshQuote();
    }
    if (event.target.form?.id === "onsite-checkin") updateOnsiteTotal(event.target.form);
  });
  document.querySelector(".skip-link").addEventListener("click", event => {
    event.preventDefault();
    main.focus();
  });
  window.addEventListener("hashchange", () => {
    if (dialog.open) dialog.close();
    const jumpToDirectory = location.hash === ui.directoryJumpHash;
    const stayOnMap = location.hash === ui.directoryMapHash;
    ui.directoryJumpHash = "";
    ui.directoryMapHash = "";
    render();
    if (jumpToDirectory) {
      focusDirectorySection("directory-zone");
    } else if (!stayOnMap) {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  });
  window.addEventListener("storage", event => {
    if (!currentAccount || event.key !== storageKey) return;
    if (isMealStaff()) refreshMealDashboard();
    else render();
  });
  window.addEventListener("pagehide", stopMealCamera);
  festivalMotion.subscribe(syncHomeFestivalMotion);

  function refreshTimeDisplays(force = false) {
    if (!currentAccount) return;
    const schedule = document.getElementById("schedule-current");
    const home = document.getElementById("home-overview");
    const nextStop = main.querySelector("#directory-next-stop:not([hidden])");
    const region = schedule || home || nextStop;
    if (!region) return;

    const now = scheduleNow();
    const minute = clockMinute(now);
    if (!force && region.dataset.minute === minute) return;
    if (home?.contains(document.activeElement)) return;
    region.dataset.minute = minute;
    const state = readState();

    if (schedule) {
      schedule.innerHTML = renderScheduleClock(timeline(state), now);
      for (const entry of main.querySelectorAll("[data-timetable-start]")) {
        const { timetableStart, timetableEnd } = entry.dataset;
        entry.dataset.current = String(inProgress({ start: timetableStart, end: timetableEnd }, now));
      }
      updateTimetableLine();
    } else if (home) {
      home.innerHTML = renderHomeOverview(state, now);
    } else {
      nextStop.innerHTML = renderDirectoryStop(state, directoryNextStop(state, currentRoute()), now);
    }
  }

  setInterval(refreshTimeDisplays, 15000);
  window.addEventListener("focus", () => refreshTimeDisplays());
  window.addEventListener("resize", updateTimetableLine);
  render();
})();
