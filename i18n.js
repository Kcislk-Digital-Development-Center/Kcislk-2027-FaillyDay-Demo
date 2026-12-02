(function () {
  "use strict";

  const preferenceKey = "kcislk-family-day-language";
  const supported = new Set(["zh-Hant-TW", "en"]);
  let language = initialLanguage();

  function initialLanguage() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    const requested = supported.has(fromUrl) ? fromUrl : null;
    try {
      if (requested) {
        localStorage.setItem(preferenceKey, requested);
        return requested;
      }
      return localStorage.getItem(preferenceKey) === "en" ? "en" : "zh-Hant-TW";
    } catch {
      return requested ?? "zh-Hant-TW";
    }
  }

  function lookup(source) {
    const english = window.FamilyDayEnglish;
    return language === "en" && english && Object.hasOwn(english, source) ? english[source] : source;
  }

  function t(source, ...values) {
    if (!Array.isArray(source)) return lookup(source);
    const key = source.map((part, index) => index ? "{" + (index - 1) + "}" + part : part).join("");
    return lookup(key).replace(/\{(\d+)\}/g, (_, index) => values[Number(index)]);
  }

  function set(next) {
    if (!supported.has(next) || next === language) return false;
    language = next;
    document.documentElement.lang = language;
    try { localStorage.setItem(preferenceKey, language); } catch { /* 本次頁面仍可切換。 */ }
    const url = new URL(location.href);
    url.searchParams.set("lang", language);
    try { history.replaceState(history.state, "", url); } catch { /* 本機檔案可繼續保留目前語言。 */ }
    return true;
  }

  document.documentElement.lang = language;
  window.FamilyDayI18n = { t, set, get language() { return language; } };
})();
