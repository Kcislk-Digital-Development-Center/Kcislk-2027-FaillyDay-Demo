(() => {
  "use strict";

  const seenKey = "kcislk-familyday-campus-entry-v2";
  const art = "assets/family-guides/";
  const hosts = ["green", "elementary", "secondary", "aqua"];
  const strides = [.18, .42, .70, 1];
  const timing = { outside:1500, stride:1650, moving:1050, guide:1000, enter:650 };

  function create(root, motion, icon, guides) {
    const { words } = guides;
    const main = document.getElementById("main-content");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let page = "", seen = false, ticket = 0, timer = 0, cue = null, opener = null;
    try { seen = sessionStorage.getItem(seenKey) === "1"; } catch { /* 無法存取時，以本次頁面為準。 */ }

    function resumeCue() {
      if (!cue || document.hidden) return;
      cue.started = performance.now();
      timer = setTimeout(() => {
        const action = cue.action;
        cue = null;
        timer = 0;
        action();
      }, cue.remaining);
    }

    function after(delay, action) {
      clearTimeout(timer);
      timer = 0;
      cue = { action, remaining:delay };
      resumeCue();
    }

    function markup() {
      const cast = hosts.map(id => {
        const principal = id === "elementary" || id === "secondary";
        const src = principal ? art + "welcome-" + id + ".webp?v=3" : guides.figureSrc(id);
        const name = words(...guides.cast[id].name);
        return `<div class="arrival-host" data-host="${id}" aria-hidden="true">
          ${id === "green" ? `<p class="arrival-bubble" hidden>${words("來囉！一起進會場吧！", "Come on in, everyone!")}</p>` : ""}
          <span class="arrival-figure"><img class="${principal ? "arrival-wave" : "arrival-mascot"}" src="${src}" alt=""></span>
          <span class="arrival-name">${name}</span></div>`;
      }).join("");
      return `<div class="entry-card"><div class="entry-toolbar">
        <span><img src="assets/kcislk-emblem.png" width="25" height="25" alt="">${words("林口康橋家庭日", "KCISLK Family Day")}</span>
        <button type="button" data-skip-entry>${words("略過開場", "Skip welcome")} ${icon("arrow")}</button>
        </div><div class="entry-stage">
        <div class="campus-window" aria-hidden="true"><div class="campus-camera"><div class="campus-world">
          <img class="campus-courtyard" src="${art}campus-courtyard.webp" alt="" fetchpriority="high">
          <div class="campus-plane campus-distance"></div><div class="campus-plane campus-school"></div>
          <div class="campus-plane campus-paving"></div><div class="campus-plane campus-door"></div>
          <div class="campus-plane campus-sign"></div><div class="campus-plane campus-kiosk"></div>
          <div class="campus-plane campus-tree tree-left"></div><div class="campus-plane campus-tree tree-right"></div>
          <img class="campus-exterior" src="${art}campus-exterior.webp" alt="" fetchpriority="high">
          <div class="campus-footpath">${strides.map(() => '<i class="campus-footprint"></i>').join("")}</div>
        </div></div></div>
        <div class="arrival-cast">${cast}</div>
      </div><div class="entry-footer">
        <p role="status" class="entry-caption">${words("一起走進林口康橋。", "Let’s walk into campus.")}</p>
        <button type="button" class="entry-enter" data-enter-venue hidden>${words("進入會場", "Enter Family Day")} ${icon("arrow")}</button>
      </div></div>`;
    }

    function startWalk() {
      const caption = root.querySelector(".entry-caption");
      const footprints = root.querySelectorAll(".campus-footprint");
      const cast = root.querySelectorAll(".arrival-host");
      root.dataset.entrance = "outside";

      function welcome(index) {
        if (index === cast.length) {
          root.dataset.entrance = "ready";
          root.querySelector(".arrival-bubble").hidden = false;
          root.querySelector("[data-enter-venue]").hidden = false;
          return;
        }
        if (index === 0) {
          root.dataset.entrance = "greeting";
          caption.textContent = words("家庭日嚮導來迎接你了！", "Meet your Family Day guides!");
        }
        cast[index].setAttribute("aria-hidden", "false");
        after(timing.guide, () => welcome(index + 1));
      }

      function step(index) {
        root.dataset.entrance = "walking";
        root.dataset.stride = String(index + 1);
        root.style.setProperty("--travel", strides[index]);
        footprints[index].classList.add("landed");
        if (index === 2) caption.textContent = words("校門開了，往裡走。", "The gate is open. Come through!");
        after(timing.stride, () => {
          if (index + 1 < strides.length) step(index + 1);
          else welcome(0);
        });
      }

      after(timing.outside, () => step(0));
    }

    function close() {
      ++ticket;
      clearTimeout(timer);
      cue = null;
      timer = 0;
      if (root.hidden) return;
      const restoreFocus = root.contains(document.activeElement);
      root.hidden = true;
      root.replaceChildren();
      delete root.dataset.entrance;
      delete root.dataset.stride;
      root.style.removeProperty("--travel");
      document.body.removeAttribute("data-campus-open");
      main.inert = false;
      if (restoreFocus) (opener?.isConnected ? opener : main).focus({preventScroll:true});
      opener = null;
    }

    function play(button) {
      if (!motion.enabled || reduced.matches || document.hidden || !["login","home"].includes(page)) return;
      close();
      const current = ticket;
      opener = button || null;
      root.innerHTML = markup();
      root.setAttribute("aria-label", words("走進林口康橋校園", "Welcome to the Linkou campus"));
      root.style.setProperty("--stride-duration", timing.moving + "ms");
      root.style.setProperty("--entry-fade", timing.enter + "ms");
      root.dataset.entrance = "waiting";
      root.hidden = false;
      main.inert = true;
      document.body.setAttribute("data-campus-open", "");
      root.querySelector("[data-skip-entry]").focus({preventScroll:true});
      // 慢速連線或圖檔失敗時，仍能立即進入原本的頁面。
      after(4000, close);
      Promise.all(Array.from(root.querySelectorAll("img"), image => image.decode())).then(() => {
        if (current !== ticket) return;
        startWalk();
      }).catch(() => { if (current === ticket) close(); });
    }

    root.addEventListener("click", e => {
      if (e.target.closest("[data-skip-entry]")) close();
      if (e.target.closest("[data-enter-venue]") && root.dataset.entrance === "ready") {
        root.dataset.entrance = "entering";
        after(timing.enter, close);
      }
    });
    document.addEventListener("keydown", e => {
      if (!root.hidden && e.key === "Escape") { e.preventDefault(); close(); }
    });
    document.addEventListener("focusin", e => {
      if (!root.hidden && !root.contains(e.target) && e.target.closest("a, button, input, select, dialog")) close();
    });
    document.addEventListener("click", e => {
      if (!root.hidden && !root.contains(e.target) && e.target.closest("a, button")) close();
    }, true);
    // 切換分頁時保留這一步。回到畫面才繼續走，避免錯過迎賓。
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && timer && cue) {
        clearTimeout(timer);
        timer = 0;
        cue.remaining = Math.max(0, cue.remaining - (performance.now() - cue.started));
      } else if (!document.hidden) {
        if (cue) resumeCue();
        else firstVisit();
      }
    });
    window.addEventListener("pagehide", close);
    motion.subscribe(() => { if (!root.hidden && (!motion.enabled || reduced.matches)) close(); });

    function firstVisit() {
      if (seen || document.hidden || !["login","home"].includes(page)) return;
      seen = true;
      try { sessionStorage.setItem(seenKey, "1"); } catch { /* 保留記憶體中的播放狀態。 */ }
      play();
    }

    return {
      play,
      setPage(next) {
        if (page !== next && !root.hidden) close();
        page = next;
        firstVisit();
      }
    };
  }

  window.FamilyDayEntrance = { create };
})();
