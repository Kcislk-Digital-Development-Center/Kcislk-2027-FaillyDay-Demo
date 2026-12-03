(() => {
  "use strict";

  const guides = window.FamilyDayGuides;
  const { cast, topics, words } = guides;
  const local = pair => words(...pair);

  // 同一段閒聊的兩句要前後呼應，讓動作和台詞都能指向真正的對話對象。
  const exchanges = [
    [["green", "逛完市集，你想去哪？", "Where to after the market?"], ["aqua", "去草地！我想印紅包袋。", "The lawn! Let’s print red envelopes."]],
    [["elementary", "看完表演，陪我猜燈謎？", "Riddles after the show?"], ["secondary", "好！我們中庭草地見。", "See you on the courtyard lawn!"]],
    [["aqua", "校長，你手上提的是什麼？", "What are you carrying?"], ["elementary", "一盞燈籠！要挑戰燈謎嗎？", "A lantern! Up for a riddle?"]],
    [["secondary", "想買點心，往哪裡走？", "Which way to the snacks?"], ["green", "跟我來，餐車在籃球場！", "Follow me to the basketball court!"]],
    [["green", "買完點心，還有券怎麼查？", "How many vouchers are left?"], ["elementary", "打開「我的餐食」看看！", "Look in your meal wallet!"]],
    [["aqua", "看秀跟手作，都想去耶！", "A show or a craft? I want both!"], ["secondary", "來，一起看時間表。", "Let’s check the timetable together."]]
  ];

  // 第一位嚮導回答後，可把追問交給同伴；如果自己就是首選同伴，就換另一位回應。
  const followups = {
    market: {
      pair: ["elementary", "green"], next: "wallet",
      ask: ["我想分兩攤換，可以嗎？", "Can I use my vouchers at two stalls?"],
      line: ["可以！比如在點心攤用一張，再到飲料攤用一張。兩攤都出示同一個家庭 QR Code，每次告訴攤商要用幾張就好。", "Yes! Use one voucher at a snack stall and another at a drink stall. Show the same family QR code at both and say how many vouchers you want to use."]
    },
    culture: {
      pair: ["aqua", "elementary"], next: "culture",
      ask: ["除了猜燈謎，還能動手做什麼？", "What can we make after the riddles?"],
      line: ["我想先印個紅包袋，再去看看祈福御守。兩樣都在中庭草地的新春文化體驗區，到攤位看這一輪開了哪些體驗吧。", "I’d print a red envelope, then look for the lucky charms. Both are on the courtyard lawn. Drop by the stalls to see what’s running this round."]
    },
    stage: {
      pair: ["elementary", "secondary"], next: "now",
      ask: ["帶孩子看表演，怎麼抓時間？", "How do we time a show with the kids?"],
      line: ["我會先打開時間表，找「體育館・主舞台」那一欄。紅線就是目前時刻，往下一格看，就知道接下來還能趕上哪一場。", "I’d open the timetable and find the gym’s main-stage column. The red line marks the current time. Look just below it to see which show you can catch next."]
    },
    now: {
      pair: ["secondary", "aqua"], next: "mine",
      ask: ["會跟我們報的場次撞時間嗎？", "Could that overlap with our booking?"],
      line: ["先看「我的報名」，把你們家的開始時間和地點對一下。兩場隔得近的話，在首頁點自己的場地，就能先看地圖再出發。", "Open My Bookings and check your family’s start time and venue. If two sessions are close together, tap your venue on the home page to see where to go."]
    },
    updates: {
      pair: ["aqua", "secondary"], next: "crafts",
      ask: ["現在還能挑哪些手作？", "Where can I find an open workshop?"],
      line: ["跟我打開「手作報名」吧。先挑喜歡的手作，再看每個時段旁的剩餘席次，這樣全家就知道哪場還坐得下。", "Come with me to Workshops. Pick a craft, then check the remaining seats beside each session to find room for your family."]
    },
    crafts: {
      pair: ["secondary", "elementary"], next: "mine",
      ask: ["一家人報同一場，怎麼報到？", "How do we check in as a family?"],
      line: ["到了場地，出示你們家的 QR Code。工作人員掃一次就能看見這場報了幾位。出發前也可以到「我的報名」核對人數。", "At the venue, show your family QR code. One scan tells staff how many people you booked for that session. You can check that number in My Bookings before you go."]
    },
    mine: {
      pair: ["aqua", "secondary"], next: "mine",
      ask: ["我想換一場手作，怎麼辦？", "What if we want to switch workshops?"],
      line: ["到「我的報名」找到原本那一場。先看看新場次的名額，再取消原場、回報名頁選新的。記得最後核對開始時間喔！", "Find your original session in My Bookings. Check availability for the new session first, then cancel the old one and book the new one. Double-check the start time before you go!"]
    },
    wallet: {
      pair: ["green", "elementary"], next: "wallet",
      ask: ["領便當也用這個 QR Code 嗎？", "Do we use this QR code for lunch too?"],
      line: ["就是它！主餐按家庭日報名人數準備，一戶一次領齊。點心飲料券則可以分次用。領完打開「我的餐食」，就看得到紀錄。", "That’s the one! Your family collects all its lunches together, one per registered person. Snack and drink vouchers can be used on separate visits. Your meal wallet shows the record."]
    }
  };

  function mount(section, motion, dialog, getContext) {
    const plaza = section.querySelector("[data-guide-plaza]");
    const speech = plaza.querySelector("#plaza-speech");
    const panel = section.querySelector("#plaza-conversation");
    const options = panel.querySelector("[data-rpg-options]");
    const ink = speech.querySelector("[data-line-ink]"), rest = speech.querySelector("[data-line-rest]");
    const readButton = panel.querySelector("[data-rpg=read]"), voiceNote = panel.querySelector("[data-voice-note]");
    const announce = section.querySelector("[data-rpg-announce]");
    const replayButton=section.querySelector("[data-replay-step]");
    const actors = new Map([...plaza.querySelectorAll(".plaza-actor")].map((button, index) => [button.dataset.guide, {
      button, index, spot: button.closest(".plaza-spot"), bubble: button.closest(".plaza-spot").querySelector("[data-aside]")
    }]));
    const lifetime = new AbortController(), events = { signal: lifetime.signal };
    const synth = window.speechSynthesis;
    const steps = window.FamilyDayGuideWalk;
    const hasDance = typeof steps?.ensembleSrc === "function";
    if (replayButton) replayButton.hidden=!hasDance;
    readButton.hidden = !synth || typeof window.SpeechSynthesisUtterance !== "function";
    let scene = null, requested = false, sceneChecked = false, inView = !window.IntersectionObserver;
    let episode = 0, beat = hasDance ? 2 : 0, idleTimer = 0;
    let chat = null, delivering = false, talkTimer = 0, inkFrame = 0;
    let voiceEnabled = false, utterance = null;
    const visible = () => inView && !document.hidden && !dialog.open;
    let danceStart=null, danceHeld=0, spriteFrame=0, paintedFrame=-1;
    let replaying=false, loadedSprites=0;
    const sprites=[], canAnimate=()=>motion.enabled || replaying;
    const danceReady=()=>sceneChecked && (plaza.dataset.figures==="live" || loadedSprites===actors.size);
    const danceDuration=()=>replaying ? steps.signatureSeconds : steps.favouriteSeconds;
    const danceMS=()=>danceHeld+(danceStart===null ? 0 : performance.now()-danceStart);
    const sampleDance=()=>steps.danceAt(Math.min(danceMS()/1000,danceDuration()-.001));

    function updateDanceClock(cue,animate) {
      if (!cue.dance) { danceHeld=0; danceStart=null; }
      else if (animate && danceStart===null) danceStart=performance.now();
      else if (!animate && danceStart!==null) { danceHeld=danceMS(); danceStart=null; }
      plaza.toggleAttribute("data-dancing",Boolean(cue.dance && animate));
      if (!plaza.hasAttribute("data-dancing")) delete plaza.dataset.danceStep;
    }

    // 沒有 WebGL 或繪圖環境中斷時，才載入同一支舞的透明圖集。
    function drawSprites() {
      spriteFrame=0;
      const step=sampleDance(), key=step.row*steps.frames+step.frame;
      if (key!==paintedFrame) {
        paintedFrame=key;
        const position=(100*step.frame/(steps.frames-1))+"% "+(100*step.row/(steps.partnerRows-1))+"%";
        for (const sprite of sprites) sprite.style.backgroundPosition=position;
        plaza.dataset.danceStep=step.name;
      }
      spriteFrame=requestAnimationFrame(drawSprites);
    }
    function syncSprites() {
      const wantSprites=sceneChecked && visible() && canAnimate() && currentCue().dance && plaza.dataset.figures!=="live";
      if (wantSprites && !sprites.length) for (const [id,{button}] of actors) {
        const sprite=document.createElement("span"), image=new Image();
        sprite.className="plaza-dance-sprite";
        sprite.setAttribute("aria-hidden","true");
        sprite.style.backgroundSize=(steps.frames*100)+"% "+(steps.partnerRows*100)+"%";
        button.querySelector(".plaza-figure").append(sprite);
        sprites.push(sprite);
        const settled=()=>{
          if (lifetime.signal.aborted) return;
          if (image.naturalWidth) {
            sprite.style.backgroundImage='url("'+image.src+'")';
            sprite.dataset.ready="";
          }
          if (++loadedSprites===actors.size) sync();
        };
        image.onload=settled;
        image.onerror=settled;
        image.src=steps.ensembleSrc(id);
      }
      if (!wantSprites || !plaza.hasAttribute("data-dancing")) {
        cancelAnimationFrame(spriteFrame); spriteFrame=0; paintedFrame=-1;
        return;
      }
      if (!spriteFrame) drawSprites();
    }

    function currentCue() {
      if (chat) return { speaker: chat.speaker, partner: chat.partner, speaking: delivering || Boolean(utterance), line: "" };
      if (beat === 2 && canAnimate()) return { speaker:"", partner:"", speaking:false, line:"", dance:hasDance };
      const lineIndex=beat===2 ? 0 : beat;
      const pair = exchanges[episode], [speaker, zh, en] = pair[lineIndex];
      return { speaker, partner: pair[1-lineIndex][0], speaking: true, line: words(zh, en) };
    }

    function paintCast() {
      const cue = currentCue();
      plaza.dataset.speaker = cue.speaker;
      plaza.dataset.partner = cue.partner;
      plaza.toggleAttribute("data-conversation", Boolean(chat));
      for (const [id, { button, spot, bubble }] of actors) {
        const leads = id === cue.speaker, listens = id === cue.partner;
        spot.dataset.part = leads ? "speaker" : listens ? "listener" : "";
        button.setAttribute("aria-expanded", String(Boolean(chat) && leads));
        bubble.hidden = Boolean(chat) || !leads;
        const text = leads && !chat ? cue.line : "";
        if (bubble.textContent !== text) bubble.textContent = text;
      }
      const animate=visible() && canAnimate();
      updateDanceClock(cue,animate && danceReady());
      scene?.setState(animate,cue);
      syncSprites();
    }

    function finishInk() {
      cancelAnimationFrame(inkFrame);
      inkFrame = 0;
      ink.textContent = chat?.line || "";
      rest.textContent = "";
    }

    function writeLine() {
      finishInk();
      if (!motion.enabled || !visible()) return;
      const letters = Array.from(chat.line);
      const duration = Math.min(1150, Math.max(340, letters.length * 18));
      const start = performance.now();
      function write(now) {
        const count = Math.min(letters.length, Math.ceil(letters.length * (now - start) / duration));
        ink.textContent = letters.slice(0, count).join("");
        rest.textContent = letters.slice(count).join("");
        inkFrame = count < letters.length ? requestAnimationFrame(write) : 0;
      }
      write(start);
    }

    function stopReading() {
      if (!utterance) return;
      utterance = null;
      synth.cancel();
    }

    function readLine() {
      stopReading();
      if (!voiceEnabled || !chat || !visible()) return;
      const line = new SpeechSynthesisUtterance(chat.line);
      utterance = line;
      line.lang = document.documentElement.lang === "en" ? "en-US" : "zh-TW";
      const voices = synth.getVoices();
      const sameLanguage = voices.filter(voice => voice.lang.toLowerCase().startsWith(line.lang.slice(0, 2)));
      const voice = sameLanguage.find(v => v.localService && v.lang.toLowerCase() === line.lang.toLowerCase())
        || sameLanguage.find(v => v.localService);
      if (voice) line.voice = voice;
      line.onend = () => { if (utterance === line) { utterance = null; paintCast(); } };
      line.onerror = () => {
        if (utterance !== line) return;
        utterance = null;
        voiceEnabled = false;
        readButton.setAttribute("aria-pressed", "false");
        voiceNote.textContent = words("這台裝置暫時無法朗讀，可繼續選擇對話。", "Read-aloud is unavailable on this device. You can still choose a reply.");
        voiceNote.hidden = false;
        paintCast();
      };
      try { synth.speak(line); } catch { line.onerror(); }
      paintCast();
    }

    function sync() {
      clearTimeout(idleTimer);
      if (lifetime.signal.aborted) return;
      const onScreen = visible(), animate = onScreen && canAnimate();
      plaza.toggleAttribute("data-chat-open", dialog.open);
      plaza.toggleAttribute("data-animated", animate);
      if (!onScreen) stopReading();
      if (!animate) finishInk();
      paintCast();
      if (onScreen && !requested) {
        requested = true;
        import("./home-scene.js?v=5").then(({ createHomeScene }) => {
          if (lifetime.signal.aborted) return;
          scene = createHomeScene(plaza,sampleDance);
        }).catch(() => { plaza.dataset.figures = "still"; }).finally(()=>{
          if (lifetime.signal.aborted) return;
          sceneChecked=true;
          sync();
        });
      }
      if (!chat && animate && (beat!==2 || !hasDance || danceReady())) {
        const delay = beat===2 && hasDance ? Math.max(40,danceDuration()*1000-danceMS())
          : beat===2 ? 7400 : 5100+Math.random()*900;
        idleTimer = setTimeout(() => {
          replaying=false;
          beat = (beat + 1) % 3;
          if (beat === 2) episode = (episode + 1) % exchanges.length;
          sync();
        }, delay);
      }
    }

    function choice(action, label, value, hint) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.rpg = action;
      if (value) button.dataset.value = value;
      if (hint) {
        const small = document.createElement("small");
        small.textContent = hint;
        button.append(small);
      }
      button.append(document.createTextNode(label));
      options.append(button);
    }

    function destination(key) {
      const link = document.createElement("a"), target = guides.topicLink(key);
      link.href = target.href;
      link.textContent = target.label;
      options.append(link);
    }

    function present(source, topic = "", phase = "menu") {
      if (!Object.hasOwn(cast, source)) return;
      const guide = cast[source];
      if (topic && !guide.topics.includes(topic)) return;
      const branch = followups[topic];
      const friend = branch?.pair.find(id => id !== source) || "";
      const reply = phase === "reply", speaker = reply ? friend : source;
      const speakerName = local(cast[speaker].name);
      const line = reply ? local(branch.line) : guides.lineFor(source, topic, getContext());
      replaying=false;
      stopReading();
      clearTimeout(talkTimer);
      chat = { source, topic, phase, speaker, partner: reply ? source : friend, line };
      const slot = actors.get(speaker).index;
      // 寬螢幕讓氣泡橫跨兩位角色，小螢幕橫跨整排。尖角始終對準發話者。
      speech.style.setProperty("--pair-start", 1 + 2 * Math.floor(slot / 2));
      speech.style.setProperty("--pair-tip", slot % 2 ? "75%" : "25%");
      speech.style.setProperty("--row-tip", (slot + .5) * 100 / actors.size + "%");
      speech.querySelector("#rpg-speaker").textContent = speakerName;
      const principal = speaker === "elementary" || speaker === "secondary";
      speech.querySelector("[data-rpg-role]").textContent = local(cast[speaker].role) + (principal ? words(" · 示範對話", " · Sample dialogue") : "");
      speech.hidden = false;
      panel.hidden = false;
      panel.dataset.turn = phase;
      panel.dataset.speaker = speaker;
      voiceNote.hidden = true;
      options.replaceChildren();
      if (!topic) {
        for (const key of guide.topics) choice("topic", local(topics[key].question), key);
      } else if (!reply) {
        const friendName = local(cast[friend].name);
        choice("reply", local(branch.ask), "", words("請" + friendName + "接話", "Ask " + friendName));
        destination(topic);
        choice("menu", words("我還想問別的。", "I have another question."), speaker);
      } else {
        destination(branch.next);
        choice("menu", words("我還想問" + speakerName + "。", "Ask " + speakerName + " more"), speaker);
        choice("back", words("回到剛才的問題", "Back to my last question"));
      }
      delivering = true;
      const letterTime = document.documentElement.lang === "en" ? 43 : 90;
      talkTimer = setTimeout(() => { delivering = false; paintCast(); }, Math.min(5500, Math.max(1700, line.length * letterTime)));
      sync();
      writeLine();
      readLine();
      announce.textContent = words(speakerName + "說，", speakerName + " says, ") + line;
      options.firstElementChild.focus({ preventScroll: true });
      // 手機把角色縮成一列，讓公仔、台詞和可選回覆能同時留在畫面上。
      const fits = section.offsetHeight < innerHeight - 90;
      (fits ? section : speech).scrollIntoView({ block: fits ? "nearest" : "start", inline: "nearest", behavior: "instant" });
    }

    function leave(focusTarget = actors.get(chat.source).button) {
      stopReading();
      clearTimeout(talkTimer);
      voiceEnabled = false;
      readButton.setAttribute("aria-pressed", "false");
      chat = null;
      delivering = false;
      finishInk();
      speech.hidden = true;
      panel.hidden = true;
      announce.textContent = "";
      beat = hasDance ? 2 : 0;
      episode = (episode + 1) % exchanges.length;
      sync();
      if (focusTarget) {
        focusTarget.focus({ preventScroll: true });
        focusTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      }
    }

    section.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button || dialog.open) return;
      if (button===replayButton && hasDance) {
        if (chat) leave(null);
        beat=2;
        replaying=true;
        danceHeld=0;
        danceStart=null;
        if (!inView) plaza.scrollIntoView({block:"nearest",behavior:"instant"});
        sync();
        return;
      }
      if (button.dataset.action === "guide-home") {
        const id = button.dataset.guide;
        if (chat?.speaker === id) leave(button);
        else present(id);
        return;
      }
      if (!chat) return;
      switch (button.dataset.rpg) {
        case "topic": present(chat.speaker, button.dataset.value, "answer"); break;
        case "reply": present(chat.source, chat.topic, "reply"); break;
        case "back": present(chat.source, chat.topic, "answer"); break;
        case "menu": present(button.dataset.value); break;
        case "leave": leave(); break;
        case "read":
          voiceEnabled = !voiceEnabled;
          readButton.setAttribute("aria-pressed", String(voiceEnabled));
          voiceNote.hidden = true;
          readLine();
          paintCast();
          break;
      }
    }, events);
    section.addEventListener("keydown", event => {
      if (!chat || dialog.open) return;
      if (event.key === "Escape") { event.preventDefault(); leave(); return; }
      if (!options.contains(event.target)) return;
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const items = [...options.children], index = items.indexOf(event.target);
      event.preventDefault();
      items[(index + step + items.length) % items.length].focus();
    }, events);

    // 至少四分之一的舞台入鏡才開舞，避免訪客還在讀首頁時錯過第一輪。
    const viewport = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      inView=entry.isIntersecting && entry.intersectionRatio>=.25;
      if (!entry.isIntersecting && !chat && !replaying) {
        beat=hasDance ? 2 : 0;
        danceStart=null; danceHeld=0;
      }
      sync();
    },{threshold:[0,.25]});
    viewport?.observe(plaza);
    const modal = new MutationObserver(sync);
    modal.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    const graphics = new MutationObserver(sync);
    graphics.observe(plaza,{attributes:true,attributeFilter:["data-figures"]});
    document.addEventListener("visibilitychange", sync, events);
    window.addEventListener("pagehide", event => {
      // 瀏覽器快取整頁前先收合，按上一頁回來時從四位嚮導開始。
      if (event.persisted && chat) leave(null);
      else stopReading();
    }, events);
    motion.subscribe(()=>{ replaying=false; sync(); }, events);
    sync();
    return {
      destroy() {
        lifetime.abort();
        clearTimeout(idleTimer);
        clearTimeout(talkTimer);
        cancelAnimationFrame(inkFrame);
        cancelAnimationFrame(spriteFrame);
        stopReading();
        viewport?.disconnect();
        modal.disconnect();
        graphics.disconnect();
        scene?.destroy();
      }
    };
  }

  window.FamilyDayPlaza = { mount };
})();
