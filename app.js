(function () {
  "use strict";

  const bookingRules = window.FamilyDayBooking;
  const locale = window.FamilyDayI18n;
  const { t } = locale;
  const demo = window.FamilyDayDemo;
  const diningHost = window.FamilyDayDining;
  const guides = window.FamilyDayGuides;
  let homeStage = null;
  const { zones: directory, mapRegions: sourceRegions } = window.FamilyDayDirectory;
  const guideWalkRoot = document.getElementById("guide-walk");
  const oldFooter = document.querySelector(".site-footer");
  const hasGuideLayout = guideWalkRoot && window.FamilyDayGuideWalk?.automaticDanceDelay && !oldFooter;
  // 分享網址可能暫存舊 HTML。保留語言與所在頁面，最多重新載入一次。
  if (!hasGuideLayout || !sourceRegions[0]?.[4]?.narrowLabel) {
    const url = new URL(location.href);
    if (url.searchParams.get("layout") !== "guide-minute-1") {
      url.searchParams.set("layout", "guide-minute-1");
      location.replace(url.href);
      return;
    }
    oldFooter?.remove();
  }
  const mapRegions = sourceRegions.map(region => {
    if (region[4]) return region;
    const [id, polygon, label, outline] = region;
    return [id, polygon, label, outline, { label, narrowLabel: label }];
  });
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
    activities: "活動介紹", activity: "手作場次", bookings: "我的報名", staff: "活動工作人員報到", vendor: "攤位報到", meal: "便當領取", dining: "我的餐食", vouchers: "餐券核銷"
  };
  const familyPages = new Set(["home", "schedule", "directory", "activities", "workshops", "activity", "bookings", "dining"]);
  const roles = {
    family: { page: "home", accountId: "FD001", name: "教職員／眷屬", icon: "people", description: "行程・手作・QR Code" },
    "event-staff": { page: "staff", accountId: "STAFF001", name: "活動報到人員", icon: "qr", description: "入口與各場報到" },
    vendor: { page: "vendor", accountId: "VENDOR001", name: "廠商／攤位人員", icon: "market", description: "風土博覽會報到" },
    "meal-staff": { page: "meal", accountId: "MEAL001", name: "領餐人員", icon: "meal", description: "領餐・統計・匯出" },
    "voucher-vendor": { page: "vouchers", accountId: "SNACK001", name: "餐飲攤商", icon: "ticket", description: "掃碼扣券・本攤收券紀錄" }
  };
  const accountsById = new Map([...demo.accounts, ...demo.staffAccounts].map(account => [account.id, account]));

  const ui = {
    scheduleGroup: "全部", scheduleDemoEnabled: true, scheduleDemoTime: "09:20",
    directoryMapMode: "depth",
    staffSession: "", staffCode: "",
    lookupCode: null, staffMessage: "", importPreview: null, importMessage: "", mealCode: "", mealImportRows: null
  };
  const demoSessions = bookingRules.readSessions(demo.sessionDocument);
  function initialDemoState(round = 0) {
    return {
      version: 1, demoRound: round, source: "demo", catalogVersion: demo.catalogVersion, sessions: demoSessions,
      bookings: round === 0 ? demo.bookings : [], entrance: [], mealPickups: round === 0 ? demo.mealPickups : []
    };
  }
  let memoryState = initialDemoState();
  let demoRound = readState().demoRound ?? 0;
  let roundCheck = null;
  let resetBusy = false;
  let currentAccount = diningHost.shared ? null : accountsById.get(readStoredAccount()) ?? null;
  const dining = diningHost.create({ readState, updateState, getAccount: () => currentAccount, getRound: () => demoRound });
  let food = newDiningView();
  let loginBusy = false;
  function newDiningView() {
    return { wallet: null, desk: null, scan: null, receipt: null, quantity: 1, busy: false, loading: false, invalidScan: false, scanVersion: 0, refreshVersion: 0, refreshPage: "", refreshAgain: false, error: "" };
  }
  let bookingDialog = null;
  let directoryMap = null;
  let qrCamera = null;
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
    shuffle: '<path d="M3 6h3c4.5 0 7.5 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.6 0 3-1.6 4.3-3.7M14 9.7C15.3 7.6 16.5 6 18 6h3m-3-3 3 3-3 3"/>',
    pin: '<path d="M20 10c0 5-8 10-8 10s-8-5-8-10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
    book: '<path d="M3 5.5c3-1.2 6.2-.9 9 1.1 2.8-2 6-2.3 9-1.1v13c-3-1.2-6.2-.9-9 1.1-2.8-2-6-2.3-9-1.1zM12 6.6v13"/>',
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
    expand: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
    collapse: '<path d="M3 9h6V3m12 6h-6V3M9 21v-6H3m12 6v-6h6"/>',
    reset: '<path d="M3 10a9 9 0 1 1 1.8 7M3 4v6h6"/>',
    camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3V8Z"/><circle cx="12" cy="13.5" r="3"/>'
  };

  const workshopGroupNames = { A: "職人與生活體驗", B: "地方與新春文化" };
  const scheduleGroupIcons = new Map([["全部", "grid"], ["聚", "show"], ["逛", "market"], ["體驗", "craft"]]);
  const navIcons = { home: "home", schedule: "calendar", directory: "pin", activities: "book", workshops: "craft", bookings: "ticket" };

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
      link.setAttribute("aria-label", label);
      link.innerHTML = icon(navIcons[page]) + `<span>${escapeHtml(shortLabel)}</span>`;
    }
    const qr = nav.querySelector(".nav-qr");
    qr.setAttribute("aria-label", t("我的 QR Code"));
    qr.innerHTML = icon("qr") + "<span>QR Code</span>";
    languagePicker.setAttribute("aria-label", t("切換語言"));
    for (const button of languagePicker.querySelectorAll("[data-language]")) {
      button.setAttribute("aria-pressed", String(button.dataset.language === locale.language));
    }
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
    const enabled = festivalMotion.enabled;
    hero.dataset.festivalPlaying = String(enabled);
    for (const button of main.querySelectorAll('[data-action="toggle-festival"]')) {
      button.setAttribute("aria-pressed", String(enabled));
      button.title = enabled ? t("暫停節慶動畫") : t("播放節慶動畫");
    }
  }

  function readStoredAccount() {
    try { return sessionStorage.getItem(accountKey); } catch { return null; }
  }

  function rememberAccount(account) {
    stopQrCamera();
    currentAccount = account;
    food = newDiningView();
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

  function isVoucherVendor() { return currentAccount?.role === "voucher-vendor"; }
  function atDiningCounter() { return isMealStaff() || isVoucherVendor(); }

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

  function updateState(change, changingRound = false) {
    const expectedRound = demoRound;
    const commit = () => {
      const state = readState();
      if (!changingRound && diningHost.shortcuts && (state.demoRound ?? 0) !== expectedRound)
        throw new Error(t("示範資料已清空，請重新選擇角色。"));
      const next = change(state);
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

  function activityNotice(state) {
    return state.source === "demo"
      ? t("場次依家庭日執行計劃暫列，自費金額與最終場次待主辦公布。")
      : t("已套用匯入的手作場次，其餘行程依執行計劃暫列。");
  }

  function dataNote(state) {
    return '<p class="data-note">' + escapeHtml(activityNotice(state)) + '</p>';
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
    return zone ? `<a class="location home-place" href="${directoryHref(zone, session.id)}"
      title="${t("在地圖查看這個場次")}">${text} ${icon("arrow")}</a>`
      : `<span class="location home-place">${text}</span>`;
  }

  function renderNearbyRow({ session, remaining, happening, freeAvailable }) {
    const paid = session.fee == null ? t("自費金額待公布") : t`自費 ${currency(session.fee)}／人`;
    const fee = bookingRules.pricingFor(session) === "free" ? t("免費") : freeAvailable ? t`可用 1 席免費・${paid}` : paid;
    return `<li class="nearby-row">
      <div class="nearby-time"><time class="slot-time" datetime="${eventDate}T${session.start}:00+08:00">${icon("clock")} ${timeRange(session)}</time>
        ${happening ? `<span class="nearby-live">${t("進行中")}</span>` : ""}
      </div>
      <div class="nearby-activity">${renderWorkshopVisual(session)}<div>
        <strong class="nearby-name">${display(session.name)}</strong>
        ${homePlace(session)}<small class="nearby-fee">${fee}</small></div>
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
        session, remaining: bookingRules.remainingSeats(state, session), happening: inProgress(session, now),
        freeAvailable: !bookingRules.freeSeatBlockedReason(session, quota)
      }))
      .filter(item => item.remaining > 0);
    const upcoming = vacancies.filter(item => !item.happening);
    const ongoing = vacancies.filter(item => item.happening)
      .sort((left, right) => right.session.start.localeCompare(left.session.start));
    const featured = [...ongoing.slice(0, upcoming.length ? 2 : 3), ...upcoming].slice(0, 3);
    return `<aside class="nearby-panel" aria-labelledby="nearby-title">
      ${homeFestivalHeading("nearby-title", t("鄰近可參加場次"), "", '<span class="festival-lantern home-panel-lantern"><span></span></span>')}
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


  function guideContext(state) {
    return {
      icon, escape: escapeHtml, zones: directoryById, notice: activityNotice(state),
      nowPlaying() {
        const now = scheduleNow();
        const current = timeline(state).filter(item => inProgress(item, now));
        const examples = [...new Set(current.map(item => t(item.name)))].slice(0, 3);
        const clock = (ui.scheduleDemoEnabled ? t("模擬時間") : t("台北時間")) + " " + now.time;
        if (!examples.length) return guides.words(
          clock + "，這個時段沒有進行中的活動。打開時間表可以查看其他時段。",
          clock + " — no activities are in progress. Open the timetable to explore other times.");
        return guides.words(clock + "，正在進行的活動有「" + examples.join("」、「") + "」。打開時間表就能對照場地。",
          clock + " — here are some activities in progress: " + examples.join(", ") + ". Open the timetable for locations.");
      }
    };
  }

  function showMapGuide(id) {
    if (!isFamily() || currentPage() !== "directory" || !Object.hasOwn(guides.cast, id)) return;
    const area = directoryMap.areaForGuide(id) || guides.cast[id].area;
    selectDirectoryArea(area, id, false);
  }

  function showVenueIntro(area, guideId = guides.venues.get(area)?.host) {
    const venue = guides.venues.get(area);
    const guide = guides.cast[guideId];
    if (!venue || !guide || !directoryMap || currentPage() !== "directory") return;
    directoryMap.setTalking(guideId);
    const { zone } = venue;
    showDialog(display(zone.title), `<div class="venue-intro" data-venue="${zone.id}" data-guide="${guideId}">
      <div class="venue-conversation">
        <img class="venue-speaker" src="${guides.figureSrc(guideId)}" alt="">
        <div class="venue-bubble"><strong>${guides.words(...guide.name)}</strong><p>${escapeHtml(guides.words(...venue.intro))}</p></div>
      </div>
      ${venueFacts(zone)}
      <div class="venue-intro-actions">
        <a class="button button-primary" href="${activitiesHref(zone)}">${icon("book")} ${t("查看完整活動介紹")} ${icon("arrow")}</a>
        <button class="button button-quiet" data-action="guide-chat" data-guide="${guideId}" type="button">${t("問嚮導其他問題")}</button>
      </div></div>`);
  }

  function showGuideQuestions(id) {
    if (!directoryMap || !Object.hasOwn(guides.cast, id)) return;
    const title = guides.words("找嚮導問路", "Ask a guide");
    directoryMap?.setTalking(id);
    const activity = directoryMap?.activityName(id);
    const watch = activity ? `<button class="button guide-watch" type="button" data-action="guide-watch" data-guide="${id}">
      ${icon("pin")} ${festivalMotion.enabled ? guides.words("看「"+activity+"」示範","Watch this guide in action") : guides.words("在地圖查看道具","Find the prop on the map")}</button>` : "";
    showDialog(title, `<div class="guide-dialog" data-guide-speech>${guides.speech(id, "", guideContext(readState()))}</div>${watch}${guides.placementChoices(id, directoryMap.isParked(id), Boolean(activity))}`);
  }

  function renderHome(state) {
    const now = scheduleNow();
    const overview = renderHomeOverview(state, now);
    return `${guides.hero(icon, festivalMotion.enabled)}
    <div id="home-overview" class="home-lead" data-minute="${clockMinute(now)}">${overview.lead}</div>
    <section class="home-guides" aria-labelledby="guide-title" data-home-guides>${guides.home(icon, festivalMotion.enabled)}</section>
    <div id="home-explore" class="home-dashboard">${overview.explore}</div>
    <section class="timeline-panel dining-card" aria-label="${t("我的餐食")}" data-family-dining="compact">${familyDiningContent(true)}</section>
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
    const active = accountBookings(state).filter(({ session }) => !sessionEnded(session, now) && session.mode !== "archived");
    const next = active.find(({ session, record }) => !inProgress(session, now) || record.checkedIn < record.seats) ?? active[0];
    const clock = `<div class="home-clock">
        <a class="home-clock-link" href="#schedule">${icon("clock")} ${ui.scheduleDemoEnabled ? t("模擬時間") : t("台北時間")}
          <time datetime="${clockMinute(now)}:00+08:00">${now.time}</time></a>
      </div>`;
    const nearby = renderNearbySessions(state, now);
    const lead = next ? `<section class="timeline-panel home-booking-panel" aria-labelledby="home-bookings-title">
        ${homeFestivalHeading("home-bookings-title", t("我的下一場"), `<a class="text-link" href="#bookings">${t("查看我的報名")}</a>`)}
        ${renderBookingPreview(next, now)}
      </section>` : nearby;
    const schedule = `<section class="timeline-panel" id="home-schedule" aria-labelledby="home-schedule-title">${renderHomeSchedule(state, now)}</section>`;
    return { lead: clock + lead, explore: (next ? nearby : "") + schedule };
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

  function renderBookingPreview({ session, record }, now) {
    const status = record.checkedIn >= record.seats ? `<strong class="booking-preview-status">${t("已報到")}</strong>` : renderCountdown(session, now);
    return `<div class="booking-preview-list"><div class="booking-preview-row">
        <div class="booking-preview-time">
          <time datetime="${eventDate}T${session.start}:00+08:00">${timeRange(session)}</time>
          ${status}
        </div>
        <div class="booking-preview-subject">${renderWorkshopVisual(session)}<div>
          <a class="booking-preview-name" href="${catalogHref("activity", { sessionId: session.id })}">${display(session.name)}</a>
          ${homePlace(session)}</div>
        </div>
      </div></div>`;
  }

  function filterButtons(options, activeValue, action, label) {
    return `<div class="filters" role="group" aria-label="${label}">
      ${options.map(option => `<button class="filter" type="button" data-action="${action}" data-filter="${escapeHtml(option)}"
        aria-pressed="${option === activeValue}">${icon(scheduleGroupIcons.get(option))}${display(option)}</button>`).join("")}
    </div>`;
  }

  function directoryHref(zone, stopId = "") {
    return catalogHref("directory", { sessionId: zone.id, stopId });
  }

  function activitiesHref(zone, category = "") {
    return catalogHref("activities", { sessionId: zone.id, category });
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
    const regions = mapRegions.map(([zoneId, polygon, label, , plan]) => ({
      zone: directoryById.get(zoneId), polygon: plan.area ?? polygon, label, plan
    }));
    const now = scheduleNow();
    return `<section class="directory-map" id="directory-map" tabindex="-1" aria-label="${t("家庭日場域圖")}">
      <div class="directory-map-canvas">
        <div class="directory-map-toolbar">
          <h1 data-map-overlay>${icon("pin")} ${t(pages.directory)}</h1>
          <div class="directory-map-actions" data-map-overlay><div class="directory-map-modes" role="group" aria-label="${t("地圖視角")}">
            <button class="button button-outline button-small" type="button" data-map-view="depth" aria-label="${t("3D 地圖")}">3D</button>
            <button class="button button-outline button-small" type="button" data-map-view="top" hidden>${t("俯視")}</button>
            <button class="button button-outline button-small" type="button" data-map-view="flat">${t("平面圖")}</button>
          </div><button class="button button-outline button-small map-expand" type="button" data-map-expand aria-expanded="false"
            aria-label="${guides.words("展開地圖","Expand map")}">
            <span data-expand-icon>${icon("expand")}</span><span data-collapse-icon hidden>${icon("collapse")}</span><span data-expand-text>${guides.words("展開地圖","Expand map")}</span>
          </button></div>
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
                    ${regions.map(({ zone, label }, index) => `<button class="directory-scene-marker" type="button" aria-haspopup="dialog"
                      data-map-area="${zone.id}" style="left:${label[0]}%;top:${label[1]}%">
                      <span class="directory-scene-art" aria-hidden="true">
                        ${directoryLandmark(index)}<span class="directory-scene-number">${index + 1}</span>
                      </span>
                      <span class="directory-scene-label">${display(zone.title)}</span>
                    </button>`).join("")}
                  </div>
                </div>
                <div class="directory-map-layer" data-map-layer="flat" hidden>
                  <img src="assets/directory/family-day-site-plan.webp" alt="${t("林口康橋家庭日七大活動場域手繪平面圖")}" width="1466" height="1073" loading="lazy" decoding="async">
                  <div class="directory-map-hotspots" aria-hidden="true">
                    ${regions.map(({ zone, polygon }) => `<span class="directory-map-area"
                      data-map-area="${zone.id}" style="--map-area: polygon(${polygon})"></span>`).join("")}
                  </div>
                  <div class="directory-map-annotations">
                    ${regions.map(({ zone, plan }, index) => `<button class="directory-flat-label" type="button" aria-haspopup="dialog" data-map-area="${zone.id}"
                      style="--plan-x:${plan.label[0]}%;--plan-y:${plan.label[1]}%;--narrow-x:${plan.narrowLabel[0]}%;--narrow-y:${plan.narrowLabel[1]}%"
                      aria-label="${t`地圖區域 ${index + 1} ${display(zone.title)}`}">
                      <b aria-hidden="true">${index+1}</b><span>${display(zone.title)}</span></button>`).join("")}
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
              ${regions.map(({ zone }, index) => `<button class="directory-model-label" data-model-label data-map-area="${zone.id}" data-label-visible="false" type="button" aria-haspopup="dialog">
                <span class="directory-venue-number" aria-hidden="true">${index + 1}</span>${display(zone.title)}
              </button>`).join("")}
            </div>
          </div>
        </div>
        <div class="directory-map-footer">
          <div class="map-explore-controls">
          <div class="directory-map-guidance" data-map-overlay>
            <select class="map-zone-jump" data-map-jump aria-label="${guides.words("前往場域","Go to a venue")}">
              <option value="">${guides.words("前往場域…","Go to a venue…")}</option>
              ${regions.map(({zone},index)=>`<option value="${zone.id}">${index+1} · ${display(zone.title)}</option>`).join("")}
            </select>
            <span class="directory-map-hint" data-image-hint>${t("拖曳移動・雙指縮放")}</span>
            <span class="directory-map-hint" data-model-hint hidden>
              <span class="directory-map-mouse-hint">${guides.words("點學生打招呼・拖放嚮導聽介紹","Click students to say hi · Drag guides to explore")}</span>
              <span class="directory-map-touch-hint">${guides.words("點學生打招呼・雙指縮放","Tap students to say hi · Pinch to zoom")}</span>
            </span>
            <span class="directory-map-hint" data-plan-hint hidden>${t("原圖方向・拖曳平移")}</span>
            <span class="directory-map-status" data-model-status role="status"></span>
          </div>
          <details class="map-extras">
            <summary data-map-overlay aria-label="${t("地圖互動")}">${icon("people")} ${t("互動")}</summary>
            <div class="map-extras-panel">${guides.mapCast()}<div data-campus-shortcuts></div></div>
          </details>
          </div>
          <div class="directory-map-tools" data-map-overlay>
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
      </div>
    </section>`;
  }

  function selectDirectoryArea(id, guideId, focus = true) {
    const zone = directoryById.get(id);
    const route = currentRoute();
    if (route.sessionId !== id) {
      // 地圖內探索保留同一個歷史項目，從完整介紹返回時仍能回到剛才的位置。
      history.replaceState(history.state, "", zone ? directoryHref(zone) : "#directory");
      const nextStop = main.querySelector("#directory-next-stop");
      nextStop.hidden = true;
      nextStop.replaceChildren();
    }
    directoryMap.setArea(id, { force: true, focus });
    if (zone) showVenueIntro(id, guideId);
  }

  function directoryCard(entry) {
    return `<article class="directory-card">
      ${entry.image ? `<div class="directory-card-visual"><img src="assets/directory/${escapeHtml(entry.image)}.webp" alt="" loading="lazy" decoding="async"></div>` : ""}
      <div class="directory-card-content">
        <h3>${display(entry.name)}</h3>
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

  function venueFacts(zone) {
    return `<p class="directory-meta"><span class="location">${icon("pin")}${display(zone.location)}</span>${zone.hours ? `<span>${icon("clock")} ${escapeHtml(zone.hours)}</span>` : ""}</p>`;
  }

  function renderActivities(state) {
    const route = currentRoute();
    const zone = directoryById.get(route.sessionId);
    if (zone) return renderVenueDetails(state, zone, route.category);
    return `<section class="activities-page">
      ${pageHeading(pages.activities, "選一個場域，看裡面有哪些活動。", "book")}
      <nav class="venue-index" aria-label="${t("活動區域")}">
        ${mapRegions.map(([id], index) => {
          const item = directoryById.get(id);
          return `<a class="venue-tile" href="${activitiesHref(item)}">
            ${directoryLandmark(index, "venue-tile-art")}
            <span class="venue-tile-copy"><strong>${display(item.title)}</strong>
              <span class="location">${icon("pin")}${display(item.location)}</span>
              ${index === 0 ? `<span class="venue-teaser">${display(item.description)}</span>` : ""}</span>
            ${icon("arrow")}</a>`;
        }).join("")}
      </nav></section>`;
  }

  function renderVenueDetails(state, zone, requestedCategory) {
    const sections = [...(zone.sections ?? [])];
    const courses = zone.courseCategory ? directoryCourses(zone, state) : null;
    const sessionIds = new Map(courses?.entries.map(entry => [entry.name, entry.sessionId]));
    const listedNames = new Set(sections.flatMap(section => section.entries.map(entry => entry.name)));
    const newEntries = courses?.entries.filter(entry => !listedNames.has(entry.name));
    if (newEntries?.length) sections.push({ ...courses, entries: newEntries });
    const categories = zone.id === "market" ? sections.map(section => section.title) : [];
    const category = categories.includes(requestedCategory) ? requestedCategory : "";
    const visibleSections = category ? sections.filter(section => section.title === category) : sections;
    const landmarkIndex = mapRegions.findIndex(([id]) => id === zone.id);
    return `<div class="activities-page">
      <div class="venue-navigation"><a class="text-link" href="#activities">${icon("grid")} ${t("全部場域")}</a>
        <label>${t("切換場域")}<select data-venue-switch>
          ${mapRegions.map(([id]) => `<option value="${id}"${id === zone.id ? " selected" : ""}>${display(directoryById.get(id).title)}</option>`).join("")}
        </select></label>
      </div>
      <section class="directory-overview" aria-labelledby="directory-zone-title">
        <div class="directory-overview-content">
          ${directoryLandmark(landmarkIndex, "directory-overview-art")}
          <div>
            <h1 id="directory-zone-title">${display(zone.title)}</h1>
            ${venueFacts(zone)}
            <p>${display(zone.description)}</p>
            ${zone.notice ? `<p class="directory-notice">${display(zone.notice)}</p>` : ""}
          </div>
        </div>
        <div class="directory-actions">
          <a class="text-link" href="${directoryHref(zone)}">${icon("pin")} ${t("在地圖上看位置")}</a>
          ${zone.courseCategory
          ? `<a class="button button-outline" href="${catalogHref("workshops", { category: zone.courseCategory })}">${icon("craft")} ${t("場次與報名")}</a>`
          : `<a class="button button-outline" href="#schedule">${icon("calendar")} ${t("全日行程")}</a>`}
        </div>
      </section>
      ${categories.length ? `<nav class="filters" aria-label="${t("市集分類")}">
        ${["", ...categories].map(item => `<a class="filter" href="${activitiesHref(zone, item)}"${item === category ? ' aria-current="true"' : ""}>${display(item || "全部")}</a>`).join("")}
      </nav>` : ""}
      ${visibleSections.map(section => `<section class="directory-section">
        <h2>${display(section.title)}</h2>
        <div class="directory-grid">${section.entries.map(entry => directoryCard({
          ...entry, sessionId: entry.sessionId ?? sessionIds.get(entry.name)
        })).join("")}</div>
      </section>`).join("")}
      ${visibleSections.length ? "" : `<p class="empty-panel">${t("場次待主辦公告。")}</p>`}</div>`;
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
        <label class="scan-session">${vendor ? t("手作場次") : t("報到類型")}<select name="staff-session" id="staff-session" form="lookup-form">
          ${vendor ? "" : `<option value="">${t("家庭日入場")}</option>`}
          <optgroup label="${t("手作場次")}">${options}</optgroup></select></label>
        ${renderCamera("checkin")}
        ${ui.staffMessage ? `<p class="form-message" role="status">${display(ui.staffMessage)}</p>` : ""}
        <div id="staff-result" class="staff-result" aria-live="polite">${staffResult(state)}</div>
        ${manualLookup(false)}
        ${renderDemoScans("checkin-demo")}
      </section>
      ${canImportSessions() ? renderImport(state) : ""}`;
  }

  function renderCamera(kind) {
    return `<div class="qr-scanner" data-qr-scanner="${kind}" data-state="starting">
      <div class="qr-camera-frame">
        <video autoplay muted playsinline aria-label="${t("家庭 QR Code 掃描鏡頭")}"></video>
        <span class="qr-guide" aria-hidden="true"></span>
        <div class="qr-camera-notice">
          <span class="qr-camera-icon" aria-hidden="true">${icon("camera")}</span>
          <p data-camera-status role="status">${t("正在開啟鏡頭…")}</p>
          <button class="button button-quiet button-small" type="button" data-action="camera-retry" hidden>${t("重試鏡頭")}</button>
        </div>
      </div>
      <div class="qr-scan-held" hidden><span>${icon("qr")} ${t("已讀取家庭代碼")}</span>
        <button type="button" class="button button-outline button-small" data-action="scan-next">${icon("camera")} ${t("掃下一戶")}</button>
      </div>
    </div>`;
  }

  function manualLookup(diningCounter) {
    const query = diningCounter ? (isVoucherVendor() ? "查詢可用餐券" : "查詢領餐") : "查詢報名";
    return `<details class="manual-lookup"><summary>${t("手動輸入家庭代碼")}</summary>
      <form class="staff-form" id="${diningCounter ? "meal-lookup" : "lookup-form"}">
        <label>${t("家庭 QR Code 代碼")}<input id="${diningCounter ? "meal-code" : "staff-code"}" name="code" type="text" autocomplete="off"
          spellcheck="false" autocapitalize="characters" maxlength="80" value="${escapeHtml(diningCounter ? ui.mealCode : ui.staffCode)}" required></label>
        <button type="submit" class="button button-outline">${t(query)}</button>
      </form></details>`;
  }

  function renderDemoScans(action) {
    if (!diningHost.shortcuts) return "";
    return `<div class="demo-scan-actions">
      <span>${t("測試掃碼")}</span>
      ${demo.accounts.map(family => `<button class="button button-quiet button-small" type="button" data-action="${action}"
        data-family="${escapeHtml(family.id)}">${display(family.name)}</button>`).join("")}
    </div>`;
  }

  function hasLunch(family) { return family.pickedUp ?? Boolean(family.pickedUpAt); }

  function mealHouseholds(rows) {
    return rows.filter(f => f.portions > 0).map(family => ({ family, portions: family.portions,
      pickup: hasLunch(family) ? { portions: family.portions, confirmedAt: family.pickedUpAt } : null }));
  }

  function renderMealStatistics(rows) {
    if (!rows || food.error) return diningLoadState();
    let expected = 0;
    let collected = 0;
    const pending = [];
    const received = [];
    for (const { family, portions, pickup } of mealHouseholds(rows)) {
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
    button.disabled = true;
    try {
      const rows = mealHouseholds(await dining.roster()).map(({ family, portions, pickup }) => ({
        employeeNumber: family.employeeNumber, expected: portions, collected: pickup?.portions ?? 0, confirmedAt: pickup?.confirmedAt
      }));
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

  function diningLoadState() {
    return `<p class="form-hint" role="status">${escapeHtml(food.error || t("正在讀取餐食資料…"))}</p>`;
  }

  function diningModeLabel() {
    return diningHost.shared ? "" : `<small class="dining-mode">${t("單一瀏覽器示範")}</small>`;
  }

  function voucherCount(count) { return count === 1 ? t("1 張") : t`${count} 張`; }
  function lunchCount(count) { return count === 1 ? t("1 份") : t`${count} 份`; }

  function receiptList(rows, boothView = false) {
    if (!rows.length) return `<p class="empty">${t("尚無領取紀錄。")}</p>`;
    return `<ul class="dining-history">${rows.map(row => `<li>
      ${row.confirmedAt ? `<time datetime="${escapeHtml(row.confirmedAt)}">${mealPickupClock.format(new Date(row.confirmedAt))}</time>` : `<small>${t("時間未記錄")}</small>`}
      <span>${display(boothView ? row.familyName : row.booth)}</span>
      <strong>${row.kind === "lunch" ? lunchCount(row.quantity) : voucherCount(row.quantity)}</strong>
    </li>`).join("")}</ul>`;
  }

  function familyDiningContent(compact) {
    const header = compact ? `<div class="panel-heading"><h2>${icon("meal")} ${t("我的餐食")}</h2><a class="text-link" href="#dining">${t("領取紀錄")} ${icon("arrow")}</a></div>` : "";
    if (!food.wallet || food.error) return header + diningLoadState();
    const w = food.wallet;
    return `${header}<div class="food-balances">
      <div class="food-lunch"><span>${icon("meal")} ${t("待領主餐")}</span><strong data-wallet-lunch>${lunchCount(hasLunch(w) ? 0 : w.portions)}</strong>
        <small>${w.pickedUpAt ? t`${mealPickupClock.format(new Date(w.pickedUpAt))} 已領 ${w.portions} 份` : hasLunch(w) ? t("已領取") : t("整戶一次領取")}</small></div>
      <div class="food-vouchers"><span>${icon("ticket")} ${t("點心飲料券")}</span><strong data-wallet-vouchers>${voucherCount(w.remaining)}</strong>
        <small>${t`可抵 ${money.format(w.remaining * 50)} 元`}</small></div></div>
      ${compact ? "" : `<p class="form-hint">${t("每張 50 元，可分次在點心或飲料攤使用。")}</p>`}
      <div class="dining-actions"><button class="button button-primary" data-action="qr" type="button">${icon("qr")} ${t("出示家庭 QR Code")}</button>${diningModeLabel()}</div>
      ${compact ? "" : `<section class="dining-ledger"><h2>${t("我的領餐與用券紀錄")}</h2>${receiptList(w.history)}</section>`}`;
  }

  function renderDining() {
    return pageHeading("我的餐食", currentAccount.name, "meal") +
      `<section class="staff-panel dining-card" data-family-dining="full">${familyDiningContent(false)}</section>`;
  }

  function renderBoothStatistics() {
    if (!food.desk || food.error) return diningLoadState();
    const count = food.desk.reduce((sum, row) => sum + row.quantity, 0);
    return `<h2>${icon("market")} ${t("本攤收券")}</h2><div class="booth-total">
      <strong data-booth-total>${voucherCount(count)}</strong><span>${t`面額合計 ${money.format(count * 50)} 元`}</span></div>
      <h3>${t("本攤收券紀錄")}</h3>${receiptList(food.desk, true)}`;
  }

  function mealResult() {
    const retry = dining.pending();
    if (retry && !food.busy) return `<div class="checkin-result"><div><strong>${display(retry.familyName)} ${isMealStaff() ? lunchCount(retry.quantity) : voucherCount(retry.quantity)}</strong>
      <p>${t("上筆確認結果待查，請先重試原交易。")}</p></div>
      <button class="button button-primary" data-action="dining-retry" type="button">${t("確認上筆結果")}</button></div>`;
    if (food.receipt) {
      const row = food.receipt;
      return `<div class="checkin-result dining-success"><div><h2>${icon("check")} ${display(row.familyName)}</h2>
        <strong>${row.kind === "lunch" ? t`已確認領取 ${row.quantity} 份便當。` : t`已扣 ${voucherCount(row.quantity)}，交易後剩 ${voucherCount(row.remaining)}`}</strong>
        <small>${mealPickupClock.format(new Date(row.confirmedAt))}</small></div></div>`;
    }
    if (food.loading) return `<p class="form-hint">${t("正在查詢家庭額度…")}</p>`;
    const f = food.scan;
    if (!f) return "";
    if (isMealStaff()) {
      return `<div class="checkin-result meal-result"><div><h2><span class="page-icon">${icon("meal")}</span>${display(f.name)}</h2>
        <p class="meal-portions">${t`應領 ${`<strong>${f.portions}</strong>`} 份便當`}</p>
        <p class="meal-status${hasLunch(f) ? " meal-status-done" : ""}">${hasLunch(f) ? icon("check") + " " + t("已領取") : f.portions ? t("尚未領取") : t("無需領餐")}</p></div>
        ${hasLunch(f) || !f.portions ? "" : `<form id="confirm-meal"><button type="submit" class="button button-primary" ${food.busy ? "disabled" : ""}>${icon("check")} ${t("確認領餐")}</button></form>`}</div>`;
    }
    const qty = food.quantity;
    return `<div class="checkin-result voucher-result"><div><h2>${icon("ticket")} ${display(f.name)}</h2>
      <p class="voucher-balance" data-scan-vouchers>${f.remaining ? t`可用 ${voucherCount(f.remaining)} · ${money.format(f.remaining * 50)} 元` : t("餐券已用完")}</p></div>
      ${!f.remaining ? "" : `<form id="confirm-vouchers">
        <div class="voucher-stepper"><span>${t("本次使用")}</span>
        <button type="button" class="button button-quiet" data-action="voucher-minus" aria-label="${t("減少一張")}" ${qty <= 1 || food.busy ? "disabled" : ""}>−</button>
        <output>${voucherCount(qty)}</output><button type="button" class="button button-quiet" data-action="voucher-plus" aria-label="${t("增加一張")}" ${qty >= f.remaining || food.busy ? "disabled" : ""}>＋</button></div>
        <button type="submit" class="button button-primary" ${qty > f.remaining || food.busy ? "disabled" : ""}>${t`確認扣 ${voucherCount(qty)} · ${money.format(qty * 50)} 元`}</button>
        ${qty > f.remaining ? `<p class="inline-error">${t("餘額已更新，請調整張數。")}</p>` : ""}</form>`}</div>`;
  }

  function diningScanner() {
    return `      <section class="staff-panel meal-panel" aria-label="${isVoucherVendor() ? t("餐券掃碼") : t("領餐掃碼")}">
        ${renderCamera("dining")}
        <p id="meal-error" class="inline-error" role="alert" hidden></p>
        <div id="meal-result" class="staff-result" aria-live="polite">${mealResult()}</div>
        ${manualLookup(true)}
        ${renderDemoScans("meal-demo")}
      </section>`;
  }

  function renderMeal() {
    return `${pageHeading("便當領取", "每戶一次領取", "meal")}${diningModeLabel()}
      <div class="meal-workspace">${diningScanner()}
      <section class="staff-panel meal-panel meal-statistics" id="meal-statistics" aria-labelledby="meal-statistics-title">
        ${renderMealStatistics(food.desk)}
      </section>
      </div>
      ${canImportMealRoster() ? `<details class="staff-panel meal-panel meal-import-panel">
        <summary>${t("便當名單匯入")}</summary>
        <div class="meal-import-content">
          <p>${t("依員工編號更新家庭日報名人數，每人配發 1 份主餐與 2 張點心飲料券。")}</p>
          <a class="text-link" href="meal-roster.example.xlsx" download="${t("便當名單匯入範例.xlsx")}">${icon("download")} ${t("下載 Excel 範例")}</a>
          <label class="file-label">${t("選擇 Excel 名單")}<input id="meal-import-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
          <p id="meal-import-message" class="form-message" role="status" hidden></p>
          <div id="meal-import-preview">${mealImportPreview(ui.mealImportRows)}</div>
        </div>
      </details>` : ""}`;
  }

  function renderVouchers() {
    return `${pageHeading("餐券核銷", currentAccount.name, "ticket")}${diningModeLabel()}
      <div class="meal-workspace">${diningScanner()}
      <section class="staff-panel meal-panel" id="booth-statistics" aria-live="polite">${renderBoothStatistics()}</section></div>`;
  }

  function render() {
    homeStage?.destroy();
    homeStage = null;
    stopQrCamera();
    // 舊版分享的市集分類書籤直接帶到活動介紹。
    const route = currentRoute();
    if (route.page === "directory" && route.category && !route.stopId && directoryById.has(route.sessionId)) {
      history.replaceState(history.state, "", activitiesHref(directoryById.get(route.sessionId), route.category));
      route.page = "activities";
    }
    const page = route.page;
    campusEntrance?.setPage(page);
    if (page !== "home") {
      const showRoamingGuides = page !== "directory" && isFamily() && familyPages.has(page);
      guideWalk?.setPage(showRoamingGuides ? page : "");
    }
    if (page !== "directory" && directoryMap) {
      directoryMap.destroy();
      directoryMap = null;
    }
    const showLogin = page === "login";
    for (const control of signedInControls) control.hidden = !isFamily();
    accountButton.hidden = showLogin;
    if (showLogin) {
      document.title = t(diningHost.shortcuts ? pages.login : "家庭日登入") + t("｜台味旺得福");
      main.innerHTML = renderLogin();
      refreshLocalInvite();
      return;
    }

    const state = readState();
    const renderPage = {
      home: renderHome, schedule: renderSchedule, activities: renderActivities,
      workshops: renderWorkshops, activity: renderActivity, bookings: renderBookings,
      staff: renderStaff, vendor: renderStaff, meal: renderMeal, dining: renderDining, vouchers: renderVouchers
    };
    document.title = page === "home" ? t("台味旺得福｜2027 林口康橋家庭日") : t(pages[page]) + t("｜台味旺得福");
    const navPage = page === "activity" ? "workshops" : page;
    for (const item of document.querySelectorAll("[data-nav]")) {
      if (item.dataset.nav === navPage) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    }
    accountButton.textContent = t(currentAccount.name);
    if (page === "directory") {
      const requestedArea = route.sessionId;
      const areaId = directoryById.has(requestedArea) ? requestedArea : "";
      const nextStop = directoryNextStop(state, route);
      if (directoryMap) {
        const panel = main.querySelector("#directory-next-stop");
        const now = scheduleNow();
        panel.hidden = !nextStop;
        panel.dataset.minute = clockMinute(now);
        panel.innerHTML = renderDirectoryStop(state, nextStop, now);
        directoryMap.setArea(areaId);
      } else {
        main.innerHTML = `<div class="directory-page">${renderDirectoryMap(state, nextStop)}</div>`;
        directoryMap = window.FamilyDayMap.create(main.querySelector("#directory-map"), mapRegions, {
          areaId, mode: nextStop ? "depth" : ui.directoryMapMode, arrivalFocus: Boolean(nextStop), festivalMotion,
          onSelect: selectDirectoryArea, onTalk: showMapGuide,
          onIntroduce: (area, guide) => selectDirectoryArea(area, guide, false),
          onModeChange: mode => { ui.directoryMapMode = mode; }
        });
      }
      return;
    }
    main.innerHTML = renderPage[page](state);
    if (page === "home") {
      const section = main.querySelector("[data-home-guides]");
      homeStage = window.FamilyDayPlaza.mount(section, festivalMotion, dialog, () => guideContext(readState()));
      guideWalk?.setPage(page, section);
    }
    syncQrCamera();
    if (page === "schedule") updateTimetableLine();
    refreshDiningData();
  }

  function showDialog(title, content) {
    dialogContent.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${title}</h2>
      <button class="icon-button" type="button" data-action="close-dialog" aria-label="${t("關閉")}">${icon("close")}</button></div>${content}`;
    if (!dialog.open) dialog.showModal();
    else dialogContent.querySelector("[data-action='close-dialog']").focus({ preventScroll: true });
    syncQrCamera();
  }

  function localDemoHost() {
    const host = location.hostname.toLowerCase();
    return host === "localhost" || host.endsWith(".localhost") || host === "[::1]" || host.startsWith("127.") || host === "0.0.0.0";
  }

  async function refreshLocalInvite() {
    if (!diningHost.shared || !diningHost.shortcuts || !localDemoHost() || currentAccount || document.hidden) return;
    try {
      // 臨時通道換址後，讓投影中的角色頁與放大版邀請碼一起更新。
      const response = await fetch(location.pathname, { cache: "no-store" });
      if (!response.ok) return;
      const selector = 'meta[name="familyday-demo-url"]';
      const current = document.querySelector(selector);
      const page = new DOMParser().parseFromString(await response.text(), "text/html");
      const url = page.querySelector(selector)?.content;
      if (!current || typeof url !== "string" || current.content === url) return;
      if (url) {
        const address = new URL(url);
        if (address.protocol !== "https:" || address.username || address.password) return;
      }
      current.content = url;
      const card = main.querySelector(".demo-join");
      if (!card) return;
      card.outerHTML = demoJoinCard();
      const zoom = dialog.querySelector(".demo-join-zoom img");
      const updated = main.querySelector(".demo-join-code img");
      if (zoom && updated) zoom.src = updated.src;
    } catch { /* 未設定手機入口時，仍可從本機選擇示範角色。 */ }
  }

  function demoJoinUrl() {
    const configured = document.querySelector('meta[name="familyday-demo-url"]')?.content;
    const remote = /^https?:$/.test(location.protocol) && !localDemoHost();
    if (!remote && !configured) return null;
    const url = remote ? new URL(location.pathname, location.origin) : new URL(configured);
    url.search = "";
    url.searchParams.set("lang", locale.language);
    url.hash = "login";
    return url.href;
  }

  function demoJoinCard() {
    const url = demoJoinUrl();
    if (!url) return `<div class="demo-join demo-join-local"><strong>${icon("qr")} ${t("手機加入 Demo")}</strong>
      <small>${t("請從可分享的 Demo 網址開啟此頁，以顯示邀請碼。")}</small></div>`;
    const qr = window.qrcode(0, "M");
    qr.addData(url);
    qr.make();
    return `<div class="demo-join"><button class="demo-join-code" type="button" data-action="demo-join-zoom" aria-haspopup="dialog" aria-label="${t("放大手機加入 QR Code")}">
      <img src="${qr.createDataURL(6)}" width="128" height="128" alt="${t("手機加入 Demo 的 QR Code")}"></button>
      <div><strong>${t("手機加入 Demo")}</strong><small>${t("用手機相機掃碼，選擇角色即可開始。")}</small>
      <button class="text-link" data-action="demo-join-zoom" type="button">${t("放大 QR Code")}</button></div></div>`;
  }

  function renderLogin() {
    return `<section class="login-panel" aria-labelledby="login-title">
      <div class="login-branding">
        <div class="festival-login-title"><span lang="en">KCISLK FAMILY DAY</span><p>${guides.rainbowTitle()}</p></div>
        <div class="login-visual">${guides.poster(true)}</div>
        ${diningHost.shortcuts ? demoJoinCard() : ""}
      </div>
      <div class="login-card">
        <h1 id="login-title">${diningHost.shortcuts ? t("選擇示範角色") : t("家庭日登入")}</h1>
        <p id="login-error" class="inline-error" role="alert" hidden></p>
        ${diningHost.shortcuts ? `<div class="demo-role-list">
          ${Object.values(roles).flatMap(role => role.page === "vouchers"
            ? demo.staffAccounts.filter(a => a.role === "voucher-vendor").map(a => ({ ...role, accountId: a.id, name: a.name + " · " + role.name }))
            : [role]).map(role => `<button class="demo-role" type="button" data-action="demo-login" data-role-page="${role.page}" data-account="${role.accountId}">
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
        <div class="demo-reset-toolbar"><button type="button" class="button button-outline button-small" data-action="demo-reset" aria-haspopup="dialog">
          ${icon("reset")} ${t("清空示範資料")}</button></div>` : `<form id="dining-login-form" class="login-fields">
          <label>${t("員工編號或攤位帳號")}<input name="number" autocomplete="username" required></label>
          <label>${t("生日或工作人員密碼")}<input name="password" type="password" autocomplete="current-password" required></label>
          <button class="button button-primary" type="submit">${t("登入")}</button></form>`}
      </div>
    </section>`;
  }

  async function applyDemoRound(next, announce = true) {
    if (!Number.isSafeInteger(next) || next < 0) throw new Error(t("無法取得示範狀態，請稍後重試。"));
    if (next <= demoRound) return;
    const restored = await updateState(state => (state.demoRound ?? 0) >= next ? state : initialDemoState(next), true);
    if (restored.demoRound <= demoRound) return;
    dining.discardDemoDrafts();
    demoRound = restored.demoRound;
    diningHost.logout();
    openDemoAccount(null);
    if (announce) showToast(t("示範資料已清空，可以重新選擇角色。"));
  }

  function syncDemoRound(announce = true) {
    if (!diningHost.shortcuts) return Promise.resolve();
    if (!roundCheck) {
      const latest = diningHost.shared ? diningHost.demoRound() : Promise.resolve(readState().demoRound ?? 0);
      roundCheck = latest.then(next => applyDemoRound(next, announce)).finally(() => { roundCheck = null; });
    }
    return roundCheck;
  }

  async function showDemoReset() {
    try {
      await syncDemoRound();
      if (currentAccount) return;
      showDialog(t("清空示範資料？"), `<p>${t(diningHost.shared
        ? "所有參與者的手作報名、報到、領餐與扣券紀錄都會清空。"
        : "此瀏覽器的手作報名、報到、領餐與扣券紀錄都會清空。")}</p>
        <p class="form-hint">${t("保留示範帳號並還原預設場次與餐食配額。")}</p>
        <p id="demo-reset-error" class="inline-error" role="alert" hidden></p>
        <div class="dialog-actions"><button class="button button-outline" type="button" data-action="close-dialog">${t("取消")}</button>
        <button class="button button-primary" type="button" data-action="demo-reset-confirm" data-round="${demoRound}">${t("確認清空")}</button></div>`);
    } catch (error) { fieldError("login-error", error.message); }
  }

  async function confirmDemoReset(button) {
    if (resetBusy) return;
    resetBusy = true;
    button.disabled = true;
    try {
      const expected = Number(button.dataset.round);
      const next = diningHost.shared ? await diningHost.resetDemo(expected) : expected + 1;
      await applyDemoRound(next);
      if (dialog.open) dialog.close();
    } catch (error) {
      if (error.status === 409) await syncDemoRound().catch(() => {});
      if (dialog.open) fieldError("demo-reset-error", error.message);
    } finally { resetBusy = false; button.disabled = false; }
  }

  function enterDemoRolePicker() {
    if (diningHost.shortcuts && location.hash === "#login") {
      diningHost.logout();
      rememberAccount(null);
    }
  }

  function showAccount() {
    showDialog(t(roles[currentAccount.role].name), `<p class="form-hint">${display(currentAccount.name)} · ${escapeHtml(currentAccount.employeeNumber)}</p>
      <div class="dialog-actions">${isFamily() ? `<a class="button button-outline" href="#dining" data-action="open-dining">${t("我的餐食")}</a><button class="button button-primary" data-action="qr" type="button">${t("我的 QR Code")}</button>` : ""}
      <button class="button button-quiet" data-action="logout" type="button">${t(diningHost.shortcuts ? "切換角色" : "登出")}</button></div>`);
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
      <p>${icon("people")} ${t("全家共用・入場、手作、主餐與餐券")}</p>
      <div class="qr-frame"><img src="${image}" width="232" height="232" alt="${t("中央有康橋校徽的家庭 QR Code")}"></div>
      <p class="qr-reference">${t(diningHost.shortcuts ? "示範代碼" : "家庭代碼")} <code>${escapeHtml(account.code)}</code></p>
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

  function lookup(code) {
    if (!canCheckInSession(readState(), ui.staffSession)) return;
    const normalized = code.trim().toUpperCase();
    ui.staffCode = normalized.length <= 80 ? normalized : "";
    ui.lookupCode = ui.staffCode;
    ui.staffMessage = "";
    render();
  }

  function refreshMealResult() {
    const result = document.getElementById("meal-result");
    if (atDiningCounter() && result) result.innerHTML = mealResult();
  }

  async function refreshDiningData(force = false) {
    const page = currentPage();
    if (!["home", "dining", "meal", "vouchers"].includes(page) || document.hidden) return;
    const view = food;
    if (view.refreshPage === page) {
      if (force === true) view.refreshAgain = true;
      return;
    }
    view.refreshPage = page;
    const revision = ++view.refreshVersion;
    const wallet = page === "home" || page === "dining";
    const scanCode = ui.mealCode, scanVersion = view.scanVersion;
    try {
      const [data, scan] = await Promise.all([
        wallet ? dining.wallet() : page === "meal" ? dining.roster() : dining.booth(),
        !wallet && scanCode && view.scan && !view.busy && !view.receipt ? dining.lookup(scanCode) : null
      ]);
      if (view !== food || revision !== view.refreshVersion || page !== currentPage()) return;
      view.error = "";
      if (wallet) view.wallet = data; else view.desk = data;
      if (scan && scanCode === ui.mealCode && scanVersion === view.scanVersion && !view.busy && !view.receipt &&
          JSON.stringify(scan) !== JSON.stringify(view.scan)) { view.scan = scan; refreshMealResult(); }
    } catch (error) {
      if (view !== food || revision !== view.refreshVersion || page !== currentPage()) return;
      view.error = error.message;
    } finally {
      if (view.refreshVersion === revision) {
        view.refreshPage = "";
        if (view.refreshAgain && view === food) queueMicrotask(refreshDiningData);
        view.refreshAgain = false;
      }
    }
    const target = wallet ? main.querySelector("[data-family-dining]") : document.getElementById(page === "meal" ? "meal-statistics" : "booth-statistics");
    if (target) {
      const html = wallet ? familyDiningContent(page === "home") : page === "meal" ? renderMealStatistics(view.desk) : renderBoothStatistics();
      if (target._diningHtml !== html) { target.innerHTML = html; target._diningHtml = html; }
    }
  }

  function clearMealLookup() {
    food.scanVersion++;
    food.invalidScan = false;
    food.loading = false;
    food.scan = null;
    food.receipt = null;
    food.quantity = 1;
    ui.mealCode = "";
    fieldError("meal-error", "");
    refreshMealResult();
  }

  async function lookupMeal(code) {
    if (!atDiningCounter() || food.busy || dining.pending()) return;
    stopQrCamera();
    clearMealLookup();
    const normalized = code.trim().toUpperCase();
    const view = food, version = view.scanVersion;
    if (!normalized || normalized.length > 80) {
      view.invalidScan = true;
      syncQrCamera();
      return fieldError("meal-error", t("查無此家庭 QR Code。"));
    }
    ui.mealCode = normalized;
    view.loading = true;
    document.getElementById("meal-code").value = normalized;
    main.querySelector(".manual-lookup").open = false;
    refreshMealResult();
    syncQrCamera();
    try {
      const result = await dining.lookup(normalized);
      if (food !== view || view.scanVersion !== version) return;
      view.loading = false;
      view.scan = result;
      refreshMealResult();
    } catch (error) {
      if (food === view && view.scanVersion === version) { view.loading = false; refreshMealResult(); fieldError("meal-error", error.message); }
    }
  }

  async function confirmDining(retry) {
    const view = food;
    if (!atDiningCounter() || view.busy) return;
    const draft = retry ? dining.pending() : view.scan ? { code: ui.mealCode, quantity: isMealStaff() ? view.scan.portions : view.quantity } : null;
    if (!draft) return;
    view.busy = true;
    const scanControls = main.querySelectorAll("#meal-lookup input, #meal-lookup button, [data-action='scan-next'], [data-action='meal-demo']");
    scanControls.forEach(control => { control.disabled = true; });
    refreshMealResult();
    fieldError("meal-error", "");
    try {
      const receipt = await dining.collect(draft.code, draft.quantity, view.scan?.name);
      if (view !== food) return;
      view.scan = null;
      view.receipt = receipt;
      ui.mealCode = draft.code;
    } catch (error) {
      if (view !== food) return;
      if (error.status === 409 && !dining.pending()) {
        try { view.scan = await dining.lookup(draft.code); } catch { view.scan = null; }
      }
      if (view === food) fieldError("meal-error", error.message);
    } finally {
      view.busy = false;
      scanControls.forEach(control => { control.disabled = false; });
      if (view === food) { refreshMealResult(); syncQrCamera(); refreshDiningData(true); }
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

  function validateMealRoster(households, rows) {
    const families = new Map(households.map(f => [f.employeeNumber.toUpperCase(), f]));
    const seen = new Set();
    return rows.map(row => {
      const key = row.employeeNumber.toUpperCase(), family = families.get(key);
      if (!family) throw new Error(t`第 ${row.rowNumber} 列的員工編號查無家庭帳號。`);
      if (seen.has(key)) throw new Error(t`第 ${row.rowNumber} 列的員工編號重複。`);
      seen.add(key);
      if (hasLunch(family) && family.portions !== row.portions) throw new Error(t`第 ${row.rowNumber} 列已領取 ${family.portions} 份，請核對此筆份數。`);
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
      const [rows, households] = await Promise.all([window.FamilyDayMealRoster.read(file), dining.roster()]);
      if (!input.isConnected || input.files[0] !== file || !canImportMealRoster()) return;
      ui.mealImportRows = validateMealRoster(households, rows);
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
      await dining.importRoster(rows);
      if (currentAccount !== staff || ui.mealImportRows !== rows) return;
      ui.mealImportRows = null;
      document.getElementById("meal-import-file").value = "";
      document.getElementById("meal-import-preview").replaceChildren();
      showMealImportMessage(t`已更新 ${rows.length} 戶的主餐與餐券額度。`);
      refreshDiningData(true);
    } catch (error) {
      if (button.isConnected && ui.mealImportRows === rows) {
        button.disabled = false;
        showMealImportMessage(error.message, true);
      }
    }
  }

  function stopQrCamera() {
    const session = qrCamera;
    if (!session) return;
    qrCamera = null;
    clearInterval(session.timer);
    session.stream?.getTracks().forEach(track => track.stop());
    session.video.srcObject = null;
  }

  function setCameraView(panel, state, message) {
    panel.dataset.state = state;
    const held = state === "held";
    panel.querySelector(".qr-camera-frame").hidden = held;
    panel.querySelector(".qr-scan-held").hidden = !held;
    panel.querySelector('[data-action="camera-retry"]').hidden = state !== "error";
    const next = panel.querySelector('[data-action="scan-next"]');
    next.disabled = atDiningCounter() && (food.busy || Boolean(dining.pending()));
    const status = panel.querySelector("[data-camera-status]");
    if (message && status.textContent !== t(message)) status.textContent = t(message);
  }

  function syncQrCamera(retry = false) {
    const panel = main.querySelector("[data-qr-scanner]");
    if (!panel || !(canCheckIn() || atDiningCounter())) { stopQrCamera(); return; }
    const held = atDiningCounter() ? Boolean(ui.mealCode || food.invalidScan || food.busy || food.receipt || dining.pending()) : ui.lookupCode !== null;
    if (held) { stopQrCamera(); setCameraView(panel, "held"); return; }
    const manual = main.querySelector(".manual-lookup")?.open;
    if (manual || document.hidden || dialog.open) {
      stopQrCamera();
      setCameraView(panel, "paused", manual ? "手動輸入中" : "鏡頭已暫停");
      return;
    }
    if (qrCamera?.panel === panel || (panel.dataset.state === "error" && retry !== true)) return;
    stopQrCamera();
    startQrCamera(panel);
  }

  async function startQrCamera(panel) {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraView(panel, "error", window.isSecureContext ? "此裝置無法使用鏡頭，可手動輸入家庭代碼。" : "請開啟 HTTPS 示範網址以使用鏡頭。");
      return;
    }
    const video = panel.querySelector("video");
    const session = { panel, video, stream: null, timer: null };
    qrCamera = session;
    setCameraView(panel, "starting", "正在開啟鏡頭…");
    const fail = message => {
      if (qrCamera !== session) return;
      stopQrCamera();
      setCameraView(panel, "error", message);
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      // 使用者可能在等待相機權限時切換角色或離開分頁。
      if (qrCamera !== session) { stream.getTracks().forEach(track => track.stop()); return; }
      session.stream = stream;
      stream.getVideoTracks()[0]?.addEventListener("ended", () => fail("鏡頭連線已中斷，請重試。"), { once: true });
      video.srcObject = stream;
      await video.play();
      if (qrCamera !== session) return;
      setCameraView(panel, "live", "將家庭 QR Code 對準框內");
      const guide = panel.querySelector(".qr-guide");
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return fail("此裝置無法使用鏡頭，可手動輸入家庭代碼。");
      // 對應 object-fit: cover 的中央取景框，避免讀到旁邊另一戶的碼。
      session.timer = setInterval(() => {
        if (qrCamera !== session || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
        const scale = Math.max(video.clientWidth / video.videoWidth, video.clientHeight / video.videoHeight);
        if (!scale) return;
        const crop = Math.min(video.videoWidth, video.videoHeight, guide.clientWidth / scale);
        const size = Math.min(640, Math.round(crop));
        if (size < 16) return;
        if (canvas.width !== size) canvas.width = canvas.height = size;
        context.drawImage(video, (video.videoWidth - crop) / 2, (video.videoHeight - crop) / 2, crop, crop, 0, 0, size, size);
        const pixels = context.getImageData(0, 0, size, size);
        const code = window.jsQR(pixels.data, size, size)?.data.trim();
        if (!code) return;
        stopQrCamera();
        if (panel.dataset.qrScanner === "dining") lookupMeal(code);
        else lookup(code);
      }, 150);
    } catch (error) {
      const message = error.name === "NotAllowedError" || error.name === "SecurityError" ? "請允許網站使用鏡頭，再點重試。"
        : error.name === "NotFoundError" ? "找不到鏡頭，可手動輸入家庭代碼。" : "無法開啟鏡頭，請確認裝置後重試。";
      fail(message);
    }
  }

  function scanNextFamily() {
    if (atDiningCounter()) {
      if (food.busy || dining.pending()) return;
      clearMealLookup();
      document.getElementById("meal-code").value = "";
      main.querySelector(".manual-lookup").open = false;
      syncQrCamera(true);
    } else if (canCheckIn()) {
      ui.staffCode = "";
      ui.lookupCode = null;
      ui.staffMessage = "";
      render();
    }
  }

  async function signIn(number, password, demoAccount) {
    if (loginBusy || currentAccount) return;
    loginBusy = true;
    try {
      if (diningHost.shortcuts) await syncDemoRound();
      const account = diningHost.shared ? await diningHost.login(number, password, Boolean(demoAccount)) : demoAccount;
      openDemoAccount(account);
    } catch (error) {
      fieldError("login-error", error.message);
    } finally { loginBusy = false; }
  }

  async function handleClick(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, session, filter } = button.dataset;
    if (action === "close-dialog") { if (!resetBusy) dialog.close(); return; }
    if (!currentAccount && diningHost.shortcuts) {
      if (action === "demo-join-zoom" && main.contains(button)) {
        const image = main.querySelector(".demo-join-code img");
        if (image) showDialog(t("手機加入 Demo"), `<div class="demo-join-zoom"><img src="${image.src}" alt="${image.alt}">
          <p>${t("用手機相機掃碼，選擇角色即可開始。")}</p></div>`);
        return;
      }
      if (action === "demo-reset" && main.contains(button)) { await showDemoReset(); return; }
      if (action === "demo-reset-confirm" && dialog.contains(button)) { await confirmDemoReset(button); return; }
    }
    if (action === "demo-login") {
      const account = accountsById.get(button.dataset.account);
      if (diningHost.shortcuts && account && main.contains(button)) await signIn(account.employeeNumber, null, account);
      return;
    }
    if (!currentAccount) return;
    if (action === "camera-retry" || action === "scan-next") {
      if (!(atDiningCounter() || canCheckIn()) || !main.contains(button)) return;
      if (action === "camera-retry") syncQrCamera(true);
      else scanNextFamily();
      return;
    }
    const counterAction = ["meal-demo", "dining-retry"].includes(action);
    const mealAction = ["apply-meal-import", "export-meal-report"].includes(action);
    const voucherAction = ["voucher-minus", "voucher-plus"].includes(action);
    const accountAction = ["account", "logout"].includes(action);
    const checkinAction = ["checkin-demo", "apply-import"].includes(action);
    if (mealAction && !isMealStaff() || counterAction && !atDiningCounter() || voucherAction && !isVoucherVendor()) return;
    if (atDiningCounter() && !(mealAction || counterAction || voucherAction || accountAction)) return;
    if (food.busy && (counterAction || voucherAction)) return;
    if (checkinAction && !canCheckIn()) return;
    if (canCheckIn() && !checkinAction && !accountAction) return;
    switch (action) {
      case "account": showAccount(); break;
      case "logout": diningHost.logout(); openDemoAccount(null); break;
      case "open-dining": if (dialog.open) dialog.close(); break;
      case "dining-retry": await confirmDining(true); break;
      case "voucher-minus":
      case "voucher-plus":
        if (!food.scan) break;
        food.quantity = Math.max(1, action === "voucher-minus" ? food.quantity - 1 : Math.min(food.scan.remaining, food.quantity + 1));
        refreshMealResult();
        main.querySelector('[data-action="' + action + '"]:not(:disabled)')?.focus({ preventScroll: true });
        break;
      case "qr": showQr(); break;
      case "replay-opening": campusEntrance?.play(button); break;
      case "toggle-festival": festivalMotion.toggle(); break;
      case "guide-map": showMapGuide(button.dataset.guide); break;
      case "guide-chat": showGuideQuestions(button.dataset.guide); break;
      case "guide-visit":
      case "guide-resume":
        if (dialog.open && currentPage()==="directory") {
          dialog.close();
          if (button.dataset.action==="guide-resume") directoryMap?.resumeGuide(button.dataset.guide);
          else if (directoryMap?.activityName(button.dataset.guide)) directoryMap.visitGuide(button.dataset.guide, button.dataset.venue);
          else selectDirectoryArea(button.dataset.venue, button.dataset.guide);
        }
        break;
      case "guide-place": {
        const {guide,station}=button.dataset;
        if (dialog.open && currentPage()==="directory" && Object.hasOwn(guides.props,station)) {
          dialog.close();
          directoryMap?.placeGuide(guide,station);
        }
        break;
      }
      case "guide-watch":
        if (dialog.open && currentPage() === "directory") {
          dialog.close();
          directoryMap?.watchGuide(button.dataset.guide);
        }
        break;
      case "guide-question": {
        const { guide, question } = button.dataset;
        if (!Object.hasOwn(guides.cast, guide) || !guides.cast[guide].topics.includes(question)) break;
        const speech = button.closest("[data-guide-speech]");
        const next = document.createElement("template");
        next.innerHTML = guides.speech(guide, question, guideContext(readState()));
        speech.querySelector(".guide-answer").replaceChildren(...next.content.querySelector(".guide-answer").childNodes);
        for (const choice of speech.querySelectorAll("[data-question]")) {
          choice.setAttribute("aria-pressed", String(choice.dataset.question === question));
        }
        break;
      }
      case "guide-follow":
        if (dialog.open) dialog.close();
        if (button.hash === location.hash && currentPage() === "directory") {
          event.preventDefault();
          selectDirectoryArea(currentRoute().sessionId);
        }
        break;
      case "apply-meal-import": await applyMealRoster(button); break;
      case "export-meal-report": await exportMealReport(button); break;
      case "meal-demo": {
        const family = demo.accounts.find(account => account.id === button.dataset.family);
        if (family) lookupMeal(family.code);
        break;
      }
      case "book": showBooking(session, button.dataset.payment === "paid"); break;
      case "cancel-booking": showBookingCancellation(session); break;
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
    if (form.id === "dining-login-form") {
      event.preventDefault();
      await signIn(form.elements.number.value, form.elements.password.value, null);
      return;
    }
    if (!["confirm-vouchers", "booking-form", "cancel-booking-form", "lookup-form", "onsite-checkin", "confirm-checkin", "meal-lookup", "confirm-meal"].includes(form.id)) return;
    event.preventDefault();

    if (form.id === "cancel-booking-form") {
      const choice = event.submitter?.value;
      if ((choice === "cancel" || choice === "reselect") && isFamily() && currentPage() === "bookings"
          && dialog.open && dialog.contains(form)) {
        await confirmBookingCancellation(form, choice === "reselect");
      }
      return;
    }

    if (["meal-lookup", "confirm-meal", "confirm-vouchers"].includes(form.id)) {
      if (!atDiningCounter() || !main.contains(form)) return;
      if (form.id === "meal-lookup") await lookupMeal(form.elements.code.value);
      else if (form.id === (isMealStaff() ? "confirm-meal" : "confirm-vouchers")) await confirmDining(false);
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
    if (input.matches("[data-venue-switch]")) {
      const zone = directoryById.get(input.value);
      if (zone) location.hash = activitiesHref(zone);
    } else if (input.id === "schedule-demo-mode") {
      ui.scheduleDemoEnabled = input.checked;
      document.getElementById("schedule-demo-time").disabled = !input.checked;
      refreshTimeDisplays(true);
    } else if (input.id === "schedule-demo-time") {
      if (input.validity.valid) ui.scheduleDemoTime = input.value.slice(0, 5);
      input.value = ui.scheduleDemoTime;
      refreshTimeDisplays();
    } else if (input.id === "meal-import-file" && canImportMealRoster()) {
      await prepareMealRoster(input);
    } else if (input.id === "staff-session" && canCheckIn()) {
      ui.staffSession = input.value;
      ui.staffCode = "";
      ui.lookupCode = null;
      ui.staffMessage = "";
      render();
      document.getElementById("staff-session").focus();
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

  const campusEntrance = window.FamilyDayEntrance?.create(document.getElementById("campus-entrance"), festivalMotion, icon, guides);
  const guideWalk = guideWalkRoot && window.FamilyDayGuideWalk?.create(guideWalkRoot, festivalMotion, icon, guides);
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
    if (event.target.id === "meal-code" && atDiningCounter() && !food.busy) {
      clearMealLookup();
      syncQrCamera();
    }
    if (event.target.id === "staff-code") {
      ui.staffCode = event.target.value;
      ui.lookupCode = null;
      document.getElementById("staff-result")?.replaceChildren();
      syncQrCamera();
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
  window.addEventListener("hashchange", event => {
    enterDemoRolePicker();
    if (dialog.open) dialog.close();
    render();
    if (currentPage() === "activities" && new URL(event.oldURL).hash.split("?")[0] === location.hash.split("?")[0]) {
      const filter = main.querySelector('.filters [aria-current="true"]');
      if (filter) { filter.focus(); return; }
    }
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  window.addEventListener("storage", event => {
    if (event.key !== storageKey) return;
    if (diningHost.shortcuts && (readState().demoRound ?? 0) > demoRound) {
      syncDemoRound().catch(() => {});
      return;
    }
    if (!currentAccount) return;
    if (currentPage() === "home" && homeStage) {
      // 其他分頁的報名或餐券更新只刷新資料，保留使用者正在提問的角色及焦點。
      refreshTimeDisplays(true);
      main.querySelector(":scope > .data-note").textContent = activityNotice(readState());
      refreshDiningData(true);
    } else if (atDiningCounter() || currentPage() === "dining") refreshDiningData();
    else render();
  });
  window.addEventListener("pagehide", stopQrCamera);
  window.addEventListener("pageshow", () => syncQrCamera());
  document.addEventListener("visibilitychange", () => syncQrCamera());
  dialog.addEventListener("close", () => {
    if (!dialog.open) directoryMap?.setTalking("");
    syncQrCamera();
  });
  dialog.addEventListener("cancel", event => { if (resetBusy) event.preventDefault(); });
  main.addEventListener("toggle", event => {
    if (event.target.matches(".manual-lookup")) syncQrCamera();
  }, true);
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
    const explore = document.getElementById("home-explore");
    if (home?.contains(document.activeElement) || explore?.contains(document.activeElement)) return;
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
      const overview = renderHomeOverview(state, now);
      home.innerHTML = overview.lead;
      explore.innerHTML = overview.explore;
    } else {
      nextStop.innerHTML = renderDirectoryStop(state, directoryNextStop(state, currentRoute()), now);
    }
  }

  setInterval(refreshTimeDisplays, 15000);
  window.addEventListener("focus", () => refreshTimeDisplays());
  window.addEventListener("resize", updateTimetableLine);
  window.addEventListener("focus", refreshDiningData);
  document.addEventListener("visibilitychange", refreshDiningData);
  window.addEventListener("dining-session-ended", () => { if (currentAccount) openDemoAccount(null); });
  setInterval(refreshDiningData, 6000);
  enterDemoRolePicker();
  if (diningHost.shared && diningHost.shortcuts && localDemoHost()) {
    setInterval(refreshLocalInvite, 30000);
    document.addEventListener("visibilitychange", refreshLocalInvite);
  }
  if (diningHost.shared && diningHost.shortcuts) {
    const checkRound = () => { if (!document.hidden) syncDemoRound().catch(() => {}); };
    window.addEventListener("focus", checkRound);
    document.addEventListener("visibilitychange", checkRound);
    setInterval(checkRound, 6000);
  }
  if (diningHost.shared) {
    syncDemoRound(false).then(() => diningHost.session()).then(account => { if (account) rememberAccount(account); render(); })
      .catch(error => { render(); fieldError("login-error", error.message); });
  } else render();
})();
