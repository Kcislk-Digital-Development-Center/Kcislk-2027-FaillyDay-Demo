(function () {
  "use strict";

  const A_FREE_SEAT_LIMIT = 400;
  const FREE_SESSION_LIMIT = 2;
  const categories = new Map([
    ["B", "創生俱樂部", "食農沙龍", "風土俱樂部"],
    ["A", "食農體驗區", "食農體驗"],
    ["A", "身心紓壓區", "身心舒壓區", "身心紓壓", "身心舒壓"],
    ["A", "風土博覽會", "職人手作", "職人工藝"],
    ["B", "新春文化體驗區", "新春文化"]
  ].flatMap(([zone, category, ...aliases]) => [category, ...aliases].map(name => [name, { zone, category }])));
  const SESSION_MODES = ["registration", "walk-in", "pending"];
  const PRICING_TYPES = ["free", "paid", "mixed"];
  const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  const SESSION_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;

  function classifySession(session) {
    const category = categories.get(session.category);
    return category ? { ...session, ...category } : session;
  }

  function pricingFor(session) {
    if (session.zone === "A") return session.paidOnly === true ? "paid" : "mixed";
    if (session.zone === "B") return "free";
    return session.pricing ?? "mixed";
  }

  function seatCounts(state, session) {
    let booked = 0;
    let free = 0;
    for (const booking of state.bookings) {
      if (booking.sessionId !== session.id) continue;
      booked += booking.seats;
      free += booking.freeSeats;
    }
    return { booked, free, paid: booked - free, remaining: Math.max(0, session.capacity - booked) };
  }

  function remainingSeats(state, session) {
    return seatCounts(state, session).remaining;
  }

  function freeQuota(state, accountId) {
    const activeSessions = new Map(state.sessions.filter(session => session.mode !== "archived")
      .map(session => [session.id, session]));
    const usedSessions = new Set();
    let usedA = false;
    let bookedASeats = 0;

    for (const booking of state.bookings) {
      const session = activeSessions.get(booking.sessionId);
      if (!session || booking.freeSeats < 1) continue;
      if (session.zone === "A") bookedASeats += booking.freeSeats;
      if (booking.accountId === accountId) {
        usedSessions.add(session.id);
        if (session.zone === "A") usedA = true;
      }
    }

    return {
      usedA,
      remainingSessions: Math.max(0, FREE_SESSION_LIMIT - usedSessions.size),
      remainingASeats: Math.max(0, A_FREE_SEAT_LIMIT - bookedASeats)
    };
  }

  function freeSeatBlockedReason(session, quota) {
    if (pricingFor(session) === "paid") return "此場次開放自費報名。";
    if (quota.remainingSessions === 0) return "本帳號已使用 2 場免費額度。";
    if (session.zone === "A" && quota.usedA) return "本類免費場次已使用。";
    if (session.zone === "A" && quota.remainingASeats === 0) return "本類免費名額已滿。";
    return "";
  }

  function getBooking(state, accountId, sessionId) {
    return state.bookings.find(booking => booking.accountId === accountId && booking.sessionId === sessionId);
  }

  function quote(state, accountId, sessionId, seats, useFreeSeat = true) {
    const session = state.sessions.find(item => item.id === sessionId);
    if (!session || session.mode !== "registration") {
      throw new Error("此場次目前無法線上報名。");
    }
    if (getBooking(state, accountId, sessionId)) {
      throw new Error("這個帳號已報名此場次，可到「我的報名」查看或更改。");
    }
    if (!Number.isSafeInteger(seats) || seats < 1 || seats > remainingSeats(state, session)) {
      throw new Error("可報名人數已變動，請重新確認剩餘名額。");
    }

    const pricing = pricingFor(session);
    const blockedReason = freeSeatBlockedReason(session, freeQuota(state, accountId));
    if (pricing === "free") {
      if (!useFreeSeat) throw new Error("此場次僅開放免費報名。");
      if (seats !== 1) throw new Error("免費場每位教職員限報 1 位。");
      if (blockedReason) throw new Error(blockedReason);
    }
    const freeSeats = useFreeSeat && !blockedReason ? 1 : 0;
    return {
      seats,
      freeSeats,
      paidSeats: seats - freeSeats,
      fee: pricing === "free" ? null : (session.fee ?? null),
      sessionDetails: JSON.stringify([session.name, session.start, session.end, session.location, session.zone, pricing])
    };
  }

  function reserve(state, accountId, sessionId, expected) {
    const current = quote(state, accountId, sessionId, expected.seats, expected.freeSeats > 0);
    if (current.sessionDetails !== expected.sessionDetails) {
      throw new Error("此場次的時間或地點等資訊已更新。請重新確認場次內容。");
    }
    if (current.freeSeats !== expected.freeSeats || current.fee !== expected.fee) {
      throw new Error("免費名額或費用已變動。請重新確認費用後再送出。");
    }

    const { seats, freeSeats, paidSeats, fee } = current;
    return appendBooking(state, { accountId, sessionId, seats, freeSeats, paidSeats, fee, checkedIn: 0 });
  }

  function reserveOnsitePaid(state, accountId, sessionId, { seats, unitFee, expectedFee }) {
    const current = quote(state, accountId, sessionId, seats, false);
    if (current.fee !== expectedFee || (current.fee !== null && current.fee !== unitFee)) {
      throw new Error("場次費用已變動，請重新核對應收金額。");
    }
    if (!Number.isSafeInteger(unitFee) || unitFee < 1 || !Number.isSafeInteger(unitFee * seats)) {
      throw new Error("請確認每人費用及應收金額為有效的新臺幣金額。");
    }
    return appendBooking(state, {
      accountId, sessionId, seats, freeSeats: 0, paidSeats: seats, fee: unitFee, checkedIn: seats, paidOnsite: true
    });
  }

  function appendBooking(state, booking) {
    // 同一家庭取消後重報同場時，舊確認視窗必須能辨識這是一筆新報名。
    const bookingId = (state.lastBookingId ?? 0) + 1;
    return { ...state, lastBookingId: bookingId, bookings: [...state.bookings, { ...booking, bookingId }] };
  }

  function cancel(state, accountId, sessionId, bookingId) {
    const booking = getBooking(state, accountId, sessionId);
    if (!booking || booking.bookingId !== bookingId) {
      throw new Error("這筆報名已變動，請關閉視窗後重新確認。");
    }
    if (booking.checkedIn > 0) {
      throw new Error("這筆報名已有報到紀錄，無法取消或更改。");
    }
    return { ...state, bookings: state.bookings.filter(item => item !== booking) };
  }

  function checkIn(state, accountId, sessionId, count) {
    if (!sessionId) {
      if (state.entrance.includes(accountId)) throw new Error("此帳號已完成家庭日入場報到。");
      return { ...state, entrance: [...state.entrance, accountId] };
    }

    if (state.sessions.some(session => session.id === sessionId && session.mode === "archived")) {
      throw new Error("此場次為封存的舊版示範紀錄。");
    }
    const booking = getBooking(state, accountId, sessionId);
    if (!booking) throw new Error("此帳號沒有這一場的報名紀錄。");
    const outstanding = booking.seats - booking.checkedIn;
    if (outstanding === 0) throw new Error("此場次已全數報到。");
    if (!Number.isSafeInteger(count) || count < 1 || count > outstanding) {
      throw new Error("報到人數已變動，請重新確認尚未報到的人數。");
    }

    return {
      ...state,
      bookings: state.bookings.map(item => item === booking
        ? { ...item, checkedIn: item.checkedIn + count }
        : item)
    };
  }

  function importError(message, ...values) {
    const translate = typeof window === "object" ? window.FamilyDayI18n?.t : null;
    return new Error((translate ?? String.raw)(message, ...values));
  }

  function readSessions(document) {
    if (document?.version !== 1 || !Array.isArray(document.sessions) || document.sessions.length === 0) {
      throw new Error("請使用版本 1 的場次 JSON，並至少提供一個場次。");
    }

    const ids = new Set();
    return document.sessions.map((row, index) => {
      const rowNumber = index + 1;
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        throw importError`第 ${rowNumber} 筆場次的格式有誤。`;
      }

      const id = typeof row.id === "string" ? row.id.trim() : "";
      const name = typeof row.name === "string" ? row.name.trim() : "";
      const category = typeof row.category === "string" ? row.category.trim() : "";
      const location = typeof row.location === "string" ? row.location.trim() : "";
      const zone = row.zone ?? "";
      const paidOnly = row.paidOnly ?? false;
      const mode = row.mode ?? "registration";
      const pricing = row.pricing ?? "mixed";
      const fee = row.fee ?? null;

      if (!SESSION_ID.test(id) || ids.has(id)) {
        throw importError`第 ${rowNumber} 筆場次的識別碼有誤或重複。請使用唯一的英數字、底線或連字號。`;
      }
      if (!name || !category || !location) throw importError`第 ${rowNumber} 筆場次缺少活動名稱、分類或地點。`;
      if (zone !== "" && zone !== "A" && zone !== "B") {
        throw importError`第 ${rowNumber} 筆場次的活動分類代碼有誤。`;
      }
      if (typeof paidOnly !== "boolean" || (paidOnly && categories.get(category)?.category !== "風土博覽會")) {
        throw importError`第 ${rowNumber} 筆場次的獨立自費攤設定有誤，僅風土博覽會可使用。`;
      }
      if (typeof row.start !== "string" || typeof row.end !== "string"
          || !TIME.test(row.start) || !TIME.test(row.end) || row.start >= row.end) {
        throw importError`第 ${rowNumber} 筆場次須提供有效的開始和結束時間，格式為 HH:mm。`;
      }
      if (!Number.isSafeInteger(row.capacity) || row.capacity < 1) {
        throw importError`第 ${rowNumber} 筆場次的場次名額須為正整數。`;
      }
      if (!SESSION_MODES.includes(mode)) throw importError`第 ${rowNumber} 筆場次的報名方式有誤。`;
      if (!PRICING_TYPES.includes(pricing)) throw importError`第 ${rowNumber} 筆場次的免費／自費類型有誤。`;
      if (pricing === "free" && fee !== null) throw importError`第 ${rowNumber} 筆場次為免費場，自費金額請留空。`;
      if (fee !== null && (!Number.isSafeInteger(fee) || fee < 1)) {
        throw importError`第 ${rowNumber} 筆場次的自費金額須為新臺幣正整數，未定可填 null。`;
      }

      ids.add(id);
      return classifySession({
        id, name, category, location, zone, mode, pricing, paidOnly, fee, start: row.start, end: row.end, capacity: row.capacity,
        description: typeof row.description === "string" ? row.description.trim() : ""
      });
    }).sort((first, second) => first.start.localeCompare(second.start));
  }

  function updateCatalog(state, catalogVersion, sessions) {
    if (state.source !== "demo") return { ...state, sessions: state.sessions.map(classifySession) };
    if (state.catalogVersion === catalogVersion) return state;

    const bookedIds = new Set(state.bookings.map(booking => booking.sessionId));
    const currentIds = new Set(sessions.map(session => session.id));
    // 舊提案的示範紀錄保留在「我的報名」，並退出新場次的名額計算。
    const archived = state.sessions
      .filter(session => bookedIds.has(session.id) && !currentIds.has(session.id))
      .map(session => ({ ...session, mode: "archived" }));
    return { ...state, catalogVersion, sessions: [...sessions, ...archived] };
  }

  function withSessions(state, sessions) {
    const replacement = new Map(sessions.map(session => [session.id, session]));
    const archived = state.sessions.filter(session => session.mode === "archived" && !replacement.has(session.id));
    const archivedIds = new Set(archived.map(session => session.id));
    const reservedSeats = new Map();
    for (const booking of state.bookings) {
      reservedSeats.set(booking.sessionId, (reservedSeats.get(booking.sessionId) ?? 0) + booking.seats);
    }
    for (const [id, seats] of reservedSeats) {
      if (archivedIds.has(id)) continue;
      if (!replacement.has(id)) throw importError`場次「${id}」已有報名，請保留場次識別碼。`;
      if (replacement.get(id).capacity < seats) {
        throw importError`場次「${id}」的新名額少於既有報名人數。`;
      }
    }
    return { ...state, sessions: [...sessions, ...archived], source: "imported" };
  }

  const rules = {
    A_FREE_SEAT_LIMIT, FREE_SESSION_LIMIT, pricingFor, seatCounts, remainingSeats, freeQuota, freeSeatBlockedReason,
    getBooking, quote, reserve, reserveOnsitePaid, cancel, checkIn, readSessions, updateCatalog, withSessions
  };
  if (typeof module === "object" && module.exports) module.exports = rules;
  else window.FamilyDayBooking = rules;
})();
