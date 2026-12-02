(function () {
  "use strict";

  const { t } = window.FamilyDayI18n;
  const demo = window.FamilyDayDemo;
  const mode = document.querySelector('meta[name="familyday-dining"]').content;
  const shared = mode !== "local-demo";
  const tokenKey = "family-day-dining-token-" + mode;
  const read = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
  function write(key, value) {
    try { if (value == null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); }
    catch { /* 無法儲存時，仍可在目前頁面使用。 */ }
  }
  let token = read(tokenKey);

  function failure(message, status) {
    return Object.assign(new Error(t(message)), { status });
  }

  async function request(path, method = "GET", body, access = token) {
    const headers = { Accept: "application/json" };
    if (access) headers.Authorization = "Bearer " + access;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let response;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      response = await fetch("api/dining/" + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store",
        signal: controller.signal
      });
    } catch { throw failure("無法連上餐食服務，請確認連線後重試。", 0); }
    finally { clearTimeout(timeout); }
    if (!response.ok) {
      const problem = await response.json().catch(() => ({}));
      const fallback = response.status === 401 ? "登入資料無效或已過期，請重新登入。" : response.status === 403 ? "此身分無法執行這項操作。" :
        response.status === 429 ? "登入嘗試過於頻繁，請稍後再試。" : "餐食服務暫時無法使用，請稍後重試。";
      if (response.status === 401 && access && access === token) {
        token = null; write(tokenKey, null);
        window.dispatchEvent(new Event("dining-session-ended"));
      }
      throw failure(problem.error || fallback, response.status);
    }
    return response.status === 204 ? null : response.json();
  }

  async function login(number, password, shortcut) {
    const result = await request(shortcut ? "demo-login" : "login", "POST", { employeeNumber: number, password }, null);
    const account = await request("session", "GET", undefined, result.accessToken);
    token = result.accessToken;
    write(tokenKey, token);
    return account;
  }

  function create({ readState, updateState, getAccount, getRound }) {
    const requests = new Map();
    const keyFor = id => {
      const round = getRound();
      return "family-day-dining-pending-" + mode + "-" + id + (round ? "-" + round : "");
    };
    function pending() {
      const key = keyFor(getAccount().id);
      try { return requests.get(key) || JSON.parse(read(key)); } catch { return null; }
    }
    function storePending(key, draft) {
      if (draft) requests.set(key, draft); else requests.delete(key);
      write(key, draft ? JSON.stringify(draft) : null);
    }

    function discardDemoDrafts() {
      requests.clear();
      for (const account of demo.staffAccounts) write(keyFor(account.id), null);
    }

    function summary(state, family) {
      const pickup = (state.mealPickups ?? []).find(row => row.accountId === family.id);
      const portions = pickup?.portions ?? state.mealPortions?.[family.employeeNumber] ?? demo.mealPortions[family.employeeNumber] ?? 0;
      const pickedUpAt = Number.isFinite(Date.parse(pickup?.confirmedAt)) ? pickup.confirmedAt : null;
      const vouchers = (state.voucherRedemptions ?? []).filter(row => row.familyId === family.id);
      const remaining = portions * 2 - vouchers.reduce((total, row) => total + row.quantity, 0);
      return { id: family.id, employeeNumber: family.employeeNumber, name: family.name, portions, pickedUp: Boolean(pickup), pickedUpAt, remaining };
    }
    function findFamily(code) {
      const family = demo.accounts.find(row => row.code === code);
      if (!family) throw failure("查無此家庭 QR Code。", 404);
      return family;
    }
    function wallet() {
      if (shared) return request("mine");
      const state = readState(), family = getAccount();
      const item = summary(state, family);
      const history = (state.voucherRedemptions ?? []).filter(row => row.familyId === family.id);
      if (item.pickedUp) history.push({ kind: "lunch", booth: "主餐領取站", quantity: item.portions, confirmedAt: item.pickedUpAt });
      history.sort((a, b) => (Date.parse(b.confirmedAt) || 0) - (Date.parse(a.confirmedAt) || 0));
      return { ...item, history };
    }
    function booth() {
      if (shared) return request("booth");
      return (readState().voucherRedemptions ?? []).filter(r => r.actor === getAccount().id).reverse();
    }
    function lookup(code) {
      if (shared) return request("scan", "POST", { code });
      const item = summary(readState(), findFamily(code));
      return getAccount().role === "meal-staff" ? { name: item.name, portions: item.portions, pickedUp: item.pickedUp, pickedUpAt: item.pickedUpAt }
        : { name: item.name, remaining: item.remaining };
    }
    function roster() {
      if (shared) return request("roster");
      const state = readState();
      return demo.accounts.map(f => summary(state, f));
    }
    function importRoster(rows) {
      if (shared) return request("roster", "PUT", rows.map(({ employeeNumber, portions }) => ({ employeeNumber, portions })));
      const staff = getAccount();
      return updateState(state => {
        if (staff !== getAccount() || !staff.canImportMealRoster) throw failure("此身分無法執行這項操作。", 403);
        const counts = { ...state.mealPortions };
        for (const row of rows) {
          const family = demo.accounts.find(f => f.employeeNumber.toUpperCase() === row.employeeNumber.toUpperCase());
          if (!family || !Number.isSafeInteger(row.portions) || row.portions < 0 || row.portions > 2147483647) throw failure("請檢查員工編號是否重複，以及報名人數是否正確。", 400);
          const current = summary(state, family);
          if (current.pickedUp && current.portions !== row.portions) throw failure("已領主餐的家庭無法變更報名人數。", 409);
          if (row.portions * 2 < current.portions * 2 - current.remaining) throw failure("新配發張數低於已使用的餐券，請核對名單。", 409);
          counts[family.employeeNumber] = row.portions;
        }
        return { ...state, mealPortions: counts };
      });
    }

    async function collectLocal(staff, draft) {
      let receipt;
      await updateState(state => {
        if (staff !== getAccount() || !["meal-staff","voucher-vendor"].includes(staff.role)) throw failure("此身分無法核銷。", 403);
        const family = findFamily(draft.code);
        const item = summary(state, family);
        const lunch = staff.role === "meal-staff";
        const vouchers = state.voucherRedemptions ?? [];
        const previous = lunch ? (state.mealPickups ?? []).find(r => r.requestId === draft.requestId) : vouchers.find(r => r.requestId === draft.requestId);
        if (previous) {
          const same = lunch ? previous.staffId === staff.id && previous.accountId === family.id && previous.portions === draft.quantity
            : previous.actor === staff.id && previous.familyId === family.id && previous.quantity === draft.quantity;
          if (!same) throw failure("這筆確認已用於其他交易，請重新掃碼。", 409);
          receipt = lunch ? { kind: "lunch", familyName: family.name, quantity: previous.portions, confirmedAt: previous.confirmedAt } : previous;
          return state;
        }
        if (lunch && item.pickedUp) throw failure("此家庭已領取便當。", 409);
        if (lunch && item.portions !== draft.quantity) throw failure("應領份數已更新。請核對後再確認領餐。", 409);
        if (!lunch && item.remaining < draft.quantity) throw failure("餐券餘額不足，請重新確認張數。", 409);
        const confirmedAt = new Date().toISOString();
        receipt = { kind: lunch ? "lunch" : "voucher", familyName: family.name, booth: lunch ? "主餐領取站" : staff.name,
          quantity: draft.quantity, remaining: lunch ? null : item.remaining - draft.quantity, confirmedAt, requestId: draft.requestId };
        if (lunch) return { ...state, mealPickups: [...(state.mealPickups ?? []), { accountId: family.id, staffId: staff.id,
          portions: draft.quantity, confirmedAt, requestId: draft.requestId }] };
        return { ...state, voucherRedemptions: [...vouchers, { ...receipt, actor: staff.id, familyId: family.id }] };
      });
      return receipt;
    }

    async function collect(code, quantity, familyName) {
      const staff = getAccount(), key = keyFor(staff.id);
      if (!Number.isSafeInteger(quantity) || quantity < 1) throw failure("請確認本次使用數量。", 400);
      const previous = pending();
      if (previous && (previous.code !== code || previous.quantity !== quantity))
        throw failure("請先確認上一筆交易結果。", 409);
      const draft = previous ?? { code, quantity, familyName, requestId: newRequestId() };
      storePending(key, draft);
      try {
        const receipt = shared ? await request("collect", "POST", { code, quantity, requestId: draft.requestId }) : await collectLocal(staff, draft);
        storePending(key, null);
        return receipt;
      } catch (error) {
        if ([400, 403, 404, 409].includes(error.status)) storePending(key, null);
        throw error;
      }
    }
    return { wallet, booth, lookup, roster, importRoster, collect, pending, discardDemoDrafts };
  }

  function newRequestId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
    return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join("-");
  }
  window.FamilyDayDining = { create, shared, shortcuts: mode !== "shared", login,
    session: () => token ? request("session") : Promise.resolve(null),
    demoRound: () => request("demo-round", "GET", undefined, null),
    resetDemo: round => request("demo-reset", "POST", { round }, null),
    logout() { token = null; write(tokenKey, null); }
  };
})();
