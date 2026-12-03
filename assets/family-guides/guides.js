(() => {
  "use strict";

  const locale = window.FamilyDayI18n;
  const words = (zh, en) => locale.language === "en" ? en : zh;
  const imgRoot = "assets/family-guides/";
  // 吉祥物以外觀標示，定名後只需更新這份角色資料。
  const cast = {
    green: {
      name: ["綠色吉祥物", "Green Mascot"], role: ["市集嚮導", "Market guide"],
      greeting: ["逛累了嗎？中庭籃球場有餐車和點心攤。想先看看有什麼好吃的？",
        "Hungry after exploring? The food trucks and snack stalls are at the courtyard basketball court. Shall we take a look?"],
      asides: [["找餐車？一起去籃球場！", "Food trucks? This way to the court!"], ["點心和飲料都能用餐券喔！", "Use your vouchers for snacks or drinks!"]],
      topics: ["updates", "market", "wallet", "now"]
    },
    aqua: {
      name: ["水藍色吉祥物", "Aqua Mascot"], role: ["手作嚮導", "Workshop guide"],
      greeting: ["喜歡動手做嗎？我們去草地找年味，也可以先看看哪一場手作還有位置。",
        "Feel like making something? Explore New Year crafts on the lawn, or check which workshops have seats."],
      asides: [["想親手印一個紅包袋嗎？", "Want to print a red envelope?"], ["來挑一場還有位子的手作吧！", "Let’s find a workshop with seats!"]],
      topics: ["culture", "crafts", "mine"]
    },
    elementary: {
      name: ["陳思玎", "Sding Chen"], role: ["小學部校長", "Elementary principal"],
      greeting: ["歡迎一家人來走春！孩子喜歡猜燈謎，還是想動手印紅包袋？可以從中庭草地出發。",
        "Welcome, families! If your children enjoy lantern riddles or printing red envelopes, start at the courtyard lawn."],
      asides: [["一起到草地猜燈謎吧！", "Join me for riddles on the lawn!"], ["想把新年祝福印在紅包上嗎？", "Print a wish on a red envelope!"]],
      topics: ["culture", "now", "wallet"]
    },
    secondary: {
      name: ["陳智源", "Chih-Yuan Chen"], role: ["中學部校長", "Secondary principal"],
      greeting: ["歡迎來到家庭日！從體育館主舞台出發，看看今天的表演，也為自己留一點手作時間。",
        "Welcome to Family Day! Start at the gym stage for a performance, then leave a little time for a workshop."],
      asides: [["去體育館看場表演吧！", "Let’s catch a show at the gym!"], ["下一場想去哪？一起看時間表。", "What’s on next? Let’s check the timetable."]],
      topics: ["stage", "now", "mine"]
    }
  };
  const homeOrder = ["green", "elementary", "secondary", "aqua"];
  const props = {
    green: ["點心蒸籠", "Steamer"], aqua: ["紅包印章", "Envelope stamp"],
    elementary: ["燈謎牌", "Riddle card"], secondary: ["迎賓鑼", "Welcome gong"]
  };
  const venueCopy = {
    stage: [["主舞台","Stage"],["想一起看表演嗎？主舞台規劃了親子偶劇、節奏秀和扯鈴，先看看節目表，再挑一場坐下來欣賞。","Planning a show break? The main stage programme includes puppetry, percussion and diabolo. Pick a performance from the schedule."]],
    expo: [["風土手作","Craft fair"],["來看看職人怎麼把材料變成作品。木雕吊飾和捏麵人都在這一區，可以先看場次再決定要體驗哪一項。","Watch artisans turn simple materials into keepsakes. Look up the wood-carving and dough-figure sessions here."]],
    market: [["風味聚落","Food market"],["肚子餓了嗎？餐車、點心和飲料都在中庭籃球場。打開攤位清單，和家人挑一樣想吃的吧！","Hungry? Food trucks, snacks and drinks are at the courtyard basketball court. Open the stall list and pick something to share."]],
    club: [["創生俱樂部","Local makers"],["這裡有地方品牌帶來的風土選品，也有海洋、茶鄉和森林主題的沙龍。你會想先聽哪一個故事？","Local makers bring products and stories from across Taiwan. Explore talks about the ocean, tea country and forests."]],
    culture: [["新春體驗","New Year"],["到草地走春吧！可以和家人猜燈謎，或親手印一個紅包袋，把祝福帶回家。","Join the New Year activities on the lawn. Solve a lantern riddle with your family or print a red envelope to take home."]],
    food: [["食農體驗","Farm to table"],["走進烹飪教室，看看黃豆怎麼變成豆腐，也可以認識酸白菜的發酵過程。今天想試哪一道？","In the cooking classroom, discover how soybeans become tofu and how cabbage ferments. Which would you like to try?"]],
    wellness: [["身心紓壓","Wellness"],["逛累了就來舞蹈教室坐一坐。這裡有靜心瑜珈和頌缽體驗，留一段時間給自己。","Take a breather in the dance studio. Choose a quiet yoga session or listen to singing bowls."]]
  };
  const directory=window.FamilyDayDirectory;
  const venues=new Map(directory.mapRegions.map(([id])=>{
    const zone=directory.zones.find(entry=>entry.id===id);
    return [id,{zone,short:venueCopy[id][0],intro:venueCopy[id][1]}];
  }));

  function placementChoices(id,parked=false) {
    const buttons=[...venues].map(([key,{zone}])=>`<button type="button" data-action="guide-visit" data-guide="${id}" data-venue="${key}">${locale.t(zone.title)}</button>`).join("");
    return `<fieldset class="guide-placement"><legend>${words("玩道具","Try a prop")}</legend>
      <div>${Object.entries(props).map(([key,label])=>`<button type="button" data-action="guide-place" data-guide="${id}" data-station="${key}">${words(...label)}</button>`).join("")}</div></fieldset>
      <details class="guide-placement"><summary>${words("聽七區導覽","Explore seven venues")}</summary><div>${buttons}</div></details>
      ${parked ? `<button class="text-link guide-resume" type="button" data-action="guide-resume" data-guide="${id}">${words("回到原本路線","Resume the guide’s route")}</button>` : ""}`;
  }
  const topics = {
    updates: { question: ["活動公告", "Event notices"], href: "#workshops", link: ["查看最新手作場次", "See the workshop listings"] },
    market: { question: ["哪裡有點心？", "Where are the snacks?"], area: "market", link: ["看餐飲攤位", "Explore food stalls"] },
    culture: { question: ["草地上玩什麼？", "What's on the lawn?"], area: "culture", link: ["去新春文化體驗區", "Find New Year activities"] },
    stage: { question: ["主舞台在哪裡？", "Where is the stage?"], area: "stage", link: ["在地圖看主舞台", "Find the main stage"] },
    now: { question: ["現在有什麼活動？", "What's on now?"], href: "#schedule", link: ["看完整時間表", "Open the timetable"] },
    wallet: { question: ["餐券怎麼用？", "How do meal vouchers work?"], href: "#dining", link: ["查看我的餐食", "Open my meal wallet"],
      answer: ["主餐由家人一起領取。每位報名者還有兩張 50 元券，點心和飲料都能換。在攤位出示家庭 QR Code，告訴攤商這次要用幾張就好。",
        "Collect your family's lunches together. Each registered person also has two NT$50 vouchers for snacks or drinks. Show your family QR code and tell the vendor how many to use."] },
    crafts: { question: ["哪場還有名額？", "Which workshops have seats?"], href: "#workshops", link: ["查看手作場次與名額", "Check workshop availability"],
      answer: ["打開手作報名，選你喜歡的活動。每個時段旁邊都有剩餘席次，也會標出免費或自費。",
        "Choose a workshop to see its session times, remaining seats and whether a free or paid place is available."] },
    mine: { question: ["我報了哪些場次？", "What have I booked?"], href: "#bookings", link: ["查看我的報名", "Open my bookings"],
      answer: ["打開「我的報名」，就能看到你們家已選的場次、時間和報名人數。到了現場，全家共用同一個 QR Code 報到。",
        "My Bookings shows the times and number of places your family has reserved. Use the same family QR code to check in on site."] }
  };
  const W = pair => words(...pair);

  function portraitSrc(id) { return imgRoot+id+".webp"+(id==="elementary" ? "?v=2" : ""); }
  function figureSrc(id) { return imgRoot + "figure-" + id + ".webp"; }
  function portrait(id, figure = false) {
    return `<span class="guide-portrait portrait-${id}${figure ? " portrait-figure" : ""}" aria-hidden="true"><img src="${figure ? figureSrc(id) : portraitSrc(id)}" alt="" decoding="async"></span>`;
  }

  function rainbowTitle() {
    const parts = locale.language === "en" ? ["TAi", "WA", "N", "der", "ful"] : [..."台味旺得福"];
    return `<span class="festival-title" aria-label="${parts.join("")}">${parts.map(part => `<span aria-hidden="true">${part}</span>`).join("")}</span>`;
  }

  function poster(priority = false) {
    return `<img class="festival-poster" src="${imgRoot}key-visual.webp" width="889" height="630"
      alt="${words("家庭日主視覺，綠色與水藍色吉祥物、茶壺、花磚與台灣小吃拼成的圖案", "Family Day artwork featuring the green and aqua mascots, a teapot, patterned tiles and Taiwanese food.")}" ${priority ? 'fetchpriority="high"' : ""}>`;
  }

  function hero(icon, playing) {
    return `<section class="festival-hero" data-festival-playing="${playing}" aria-labelledby="hero-title">
      <div class="festival-hero-copy">
        <span class="festival-print-label" lang="en">KCISLK FAMILY DAY</span>
        <h1 id="hero-title">${rainbowTitle()}</h1>
        <p class="festival-invitation">${words("一起走春，來校園找台味。", "A taste of Taiwan, together on campus.")}</p>
        <div class="festival-dateline"><time datetime="2027-01-23">${icon("calendar")} 2027.01.23</time><span>${icon("pin")} ${words("林口校區", "Linkou Campus")}</span></div>
        <a class="guide-primary" href="#directory">${icon("pin")} ${words("打開 3D 地圖", "Explore the 3D map")} ${icon("arrow")}</a>
      </div>
      <figure class="festival-poster-frame">${poster(true)}</figure>
      <button class="festival-motion" type="button" data-action="toggle-festival" aria-label="${locale.t("首頁動畫")}" aria-pressed="${playing}"
        title="${locale.t(playing ? "暫停節慶動畫" : "播放節慶動畫")}"><span class="motion-play">${icon("play")}</span><span class="motion-pause">${icon("pause")}</span></button>
    </section>`;
  }

  function mapGuideButtons() {
    return Object.entries(cast).map(([id, guide]) => `<button class="guide-choice" type="button" data-action="guide-map" data-guide="${id}" aria-haspopup="dialog">
      ${portrait(id)}<span><strong>${W(guide.name)}</strong><small data-guide-status="${id}">${W(guide.role)}</small></span></button>`).join("");
  }

  function speech(id, topicId, context, figure = false) {
    const guide = cast[id];
    const topic = guide.topics.includes(topicId) ? topics[topicId] : null;
    let answer = W(guide.greeting);
    if (topic?.area) {
      const zone = context.zones.get(topic.area);
      const place = locale.t(zone.location);
      answer = words("到" + place + "就能找到「" + locale.t(zone.title) + "」。", "Head to " + place + ". ");
      if (zone.hours) answer += words("開放時段是 " + zone.hours + "。", "The area is open " + zone.hours + ". ");
      answer += locale.t(zone.description);
    } else if (topicId === "updates") {
      answer = context.notice;
    } else if (topicId === "now") {
      answer = context.nowPlaying();
    } else if (topic?.answer) {
      answer = W(topic.answer);
    }
    return `<div class="guide-exchange" data-speaker="${id}">
      <div class="guide-figure">${portrait(id, figure)}</div><div class="guide-lines">
        <div class="guide-byline"><strong>${W(guide.name)}</strong><span>${W(guide.role)}</span>${["elementary","secondary"].includes(id) ? `<small>${words("示範對話", "Sample dialogue")}</small>` : ""}</div>
        <div class="guide-answer" aria-live="polite" aria-atomic="true"><p>${context.escape(answer)}</p>
        ${topic ? `<a class="guide-destination" data-action="guide-follow" href="${topic.area ? "#directory/" + topic.area : topic.href}">${W(topic.link)} ${context.icon("arrow")}</a>` : ""}</div>
        <div class="guide-questions" role="group" aria-label="${words("想問的問題", "Choose a question")}">
          ${guide.topics.map(key => `<button type="button" data-action="guide-question" data-guide="${id}" data-question="${key}" aria-pressed="${key === topicId}">${W(topics[key].question)}</button>`).join("")}
        </div></div></div>`;
  }

  function home(icon, playing) {
    const actors = homeOrder.map((id, index) => {
      const guide = cast[id], name = W(guide.name), role = W(guide.role);
      return `<div class="plaza-spot" data-spot="${id}">
        <p class="plaza-bubble" data-aside="${id}" aria-live="off" ${index === 0 ? "" : "hidden"}>${W(guide.asides[0])}</p>
        <button class="plaza-actor" type="button" data-action="guide-home" data-guide="${id}" aria-haspopup="dialog" aria-label="${words("找" + name + "聊聊，" + role, "Talk to " + name + ", " + role)}">
          <span class="plaza-figure" data-guide-socket="${id}"><img src="${figureSrc(id)}" width="320" height="320" decoding="async" alt=""></span>
          <span class="plaza-name">${name}</span><small>${role}</small>
        </button></div>`;
    }).join("");
    return `<header class="plaza-heading"><h2 id="guide-title">${words("家庭日嚮導", "Family Day guides")}</h2>
      <div><span>${words("點角色，問活動", "Tap a guide to ask a question")}</span>
      <button class="plaza-motion" data-action="toggle-festival" type="button" aria-pressed="${playing}" aria-label="${words("首頁動畫與嚮導閒聊", "Home animation and guide chatter")}" title="${playing ? locale.t("暫停節慶動畫") : locale.t("播放節慶動畫")}">
      <span class="motion-play">${icon("play")}</span><span class="motion-pause">${icon("pause")}</span></button></div></header>
      <div class="guide-plaza" data-guide-plaza data-figures="still">
        <div class="plaza-landscape" aria-hidden="true"><i class="plaza-cloud"></i><i class="plaza-hills"></i><i class="plaza-ground"></i>
          <span class="plaza-pennants">${Array.from({length:7}, () => "<i></i>").join("")}</span></div>
        <div class="plaza-cast" role="group" aria-labelledby="guide-title">${actors}</div><canvas class="plaza-canvas" aria-hidden="true"></canvas>
      </div>`;
  }

  function mountHome(section, festivalMotion, dialog) {
    const plaza = section.querySelector("[data-guide-plaza]");
    const bubbles = new Map([...plaza.querySelectorAll("[data-aside]")].map(node => [node.dataset.aside, node]));
    const lifetime = new AbortController();
    let inView = !window.IntersectionObserver, requested = false, scene = null, timer = 0;
    let turn = 0, speaker = homeOrder[0];
    function changeSpeaker() {
      if (speaker) {
        bubbles.get(speaker).hidden = true;
        speaker = "";
      } else {
        turn++;
        speaker = homeOrder[turn % homeOrder.length];
        const lines = cast[speaker].asides;
        const line = Math.floor(turn / homeOrder.length) % lines.length;
        const bubble = bubbles.get(speaker);
        bubble.textContent = W(lines[line]);
        bubble.hidden = false;
      }
    }

    function sync() {
      clearTimeout(timer);
      if (lifetime.signal.aborted) return;
      const visible = inView && !document.hidden && !dialog.open;
      const animate = visible && festivalMotion.enabled;
      plaza.toggleAttribute("data-chat-open", dialog.open);
      plaza.toggleAttribute("data-animated", animate);
      if (!festivalMotion.enabled && !speaker) changeSpeaker();
      plaza.dataset.speaker = speaker;
      scene?.setState(animate, speaker);
      if (visible && !requested) {
        requested = true;
        import("./home-scene.js?v=1").then(({ createHomeScene }) => {
          if (lifetime.signal.aborted) return;
          scene = createHomeScene(plaza);
          scene?.setState(inView && !document.hidden && !dialog.open && festivalMotion.enabled, speaker);
        }).catch(() => { plaza.dataset.figures = "still"; });
      }
      if (animate) {
        // 每次只讓一位開口，完句後留一段安靜時間給家人看畫面。
        const delay = speaker ? 6200 + Math.random() * 1400 : 6500 + Math.random() * 3800;
        timer = setTimeout(() => { changeSpeaker(); sync(); }, delay);
      }
    }
    const viewport = window.IntersectionObserver && new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
    viewport?.observe(plaza);
    const modal = new MutationObserver(sync);
    modal.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    document.addEventListener("visibilitychange", sync, { signal: lifetime.signal });
    festivalMotion.subscribe(sync, { signal: lifetime.signal });
    sync();
    return {
      destroy() {
        lifetime.abort();
        clearTimeout(timer);
        viewport?.disconnect();
        modal.disconnect();
        scene?.destroy();
      }
    };
  }

  function mapCast() {
    return `<section class="guide-map-cast" aria-labelledby="guide-map-heading"><div class="guide-heading"><h2 id="guide-map-heading">${words("找嚮導問路", "Ask a guide")}</h2>
      <span>${words("點一下聊聊，拖到場域聽介紹，放在空地也能停留", "Tap to chat, drop on a venue for a tour, or leave your guide anywhere on the map")}</span></div>
      <div class="guide-choices">${mapGuideButtons()}</div></section>`;
  }

  window.FamilyDayGuides = { cast, props, venues, portraitSrc, placementChoices, hero, home, mountHome, speech, mapCast, rainbowTitle, poster, words };
})();
