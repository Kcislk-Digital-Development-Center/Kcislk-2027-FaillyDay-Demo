(() => {
  "use strict";
  // 圖集每一列是一套動作，每個角色都使用相同的列序。
  const frames = 16;
  const clips = [
    { name: "run", seconds: .68 }, { name: "hop", seconds: .96 },
    { name: "dance", seconds: 1.08 }, { name: "exercise", seconds: 1.42 },
    { name: "read", seconds: 2.20 }, { name: "flowers", seconds: 2.05 }, { name: "sing", seconds: 1.30 }
  ];
  const ids = ["green", "elementary", "secondary", "aqua"];
  const favouriteSteps = ["heel-pump", "wide-bounce", "v-hop", "cross-knee"];
  const signatureStep=favouriteSteps[0];
  const partnerClips = [
    ...["step-clap","kick-step","duet","pass"].map(name=>({name,frames:48})),
    ...favouriteSteps.map(name=>({name,frames:name===signatureStep ? 12 : frames}))
  ];
  let partnerRows=0;
  for (const clip of partnerClips) {
    clip.row=partnerRows;
    partnerRows+=Math.ceil(clip.frames/frames);
  }
  const partnerByName=new Map(partnerClips.map(clip=>[clip.name,clip]));
  const bar = 3.84; // 八拍共用同一個時鐘，換位後仍能踩在同一拍。
  const phraseSeconds=bar/2, signatureCycle=.48, signatureSeconds=8*signatureCycle;
  const favouriteSeconds=signatureSeconds+(favouriteSteps.length-1)*phraseSeconds;
  const ensembleSrc = id => "assets/family-guides/walk/" + id + "-ensemble.webp?v=" + (id === "elementary" ? 4 : 2);
  function danceAt(seconds) {
    const time=Math.max(0,seconds)%favouriteSeconds;
    const inProfile=time<signatureSeconds;
    const afterOpening=Math.max(0,time-signatureSeconds);
    const phrase=inProfile ? 0 : Math.min(favouriteSteps.length-1,1+Math.floor(afterOpening/phraseSeconds));
    const name=favouriteSteps[phrase], clip=partnerByName.get(name);
    const phase=inProfile ? (time/signatureCycle)%1 : (afterOpening%phraseSeconds*(name==="cross-knee" ? 2 : 3)/phraseSeconds)%1;
    return {name,phase,inProfile,frame:Math.floor(phase*clip.frames),row:clip.row};
  }
  const passSeconds = 3.0;
  const sceneLengths={medley:favouriteSeconds+bar,duet:bar*2,pass:passSeconds*2};
  const release = .14, caught = .42;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => x*x*(3-2*x);
  const mix = (a,b,t) => a+(b-a)*t;
  const mark = slot => (slot+.5+(Math.random()-.5)*.19)/ids.length;

  // 同一份握點軌跡也供 3D 出圖使用。座標相對於朝右角色的圖格，鏡射後仍對得上掌心。
  const gripKeys = [[0,0,0],[.065,-.055,.065],[release,.10,-.12],[.21,.115,-.14],
    [.34,.01,.015],[.50,-.025,.035],[.70,-.018,.03],[.84,.073,-.064],
    [.5+caught,.088,-.088],[.98,.015,.012],[1,0,0]];
  function passGrip(phase, mascot) {
    const t = (phase+1)%1;
    const end = gripKeys.findIndex(key => key[0]>t);
    const [a,x1,y1] = gripKeys[end-1], [b,x2,y2] = gripKeys[end];
    const u = smooth((t-a)/(b-a));
    return { x:(mascot ? .756 : .67)+mix(x1,x2,u), y:.645+mix(y1,y2,u) };
  }
  function shuffle(items) {
    const copy = [...items];
    for (let i=copy.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
  }

  function create(root, motion, icon, guides) {
    const track=root.querySelector(".walk-track"), toggle=root.querySelector("button");
    const nav=document.querySelector(".primary-nav");
    toggle.innerHTML=icon("pause")+icon("play");
    const actors=[];
    const ball=document.createElement("i");
    ball.className="walk-ball";
    ball.hidden=true;
    track.append(ball);
    let page="", home=null, observer=null, beforeGuideEnd=false, navHeight=0, away=false;
    let raf=0, last=0, clock=0, arrival=0, beatTime=0, beatLength=0;
    let trackWidth=0, trackHeight=0, size=0, ballSize=0, freshEntrance=true;
    let routine="", socialBag=shuffle(["duet","pass"]), stillBag=[], pair=[], seenFavouriteSet=false;
    let danceEnding=Math.random()<.5 ? "step-clap" : "kick-step";

    function buildCast() {
      for (const id of ids) {
        const node=document.createElement("div"), shadow=document.createElement("i");
        const sprite=document.createElement("span"), portrait=new Image();
        node.className="walk-actor";
        node.dataset.walkGuide=id;
        shadow.className="walk-shadow";
        sprite.className="walk-sprite";
        portrait.src=guides.figureSrc(id);
        portrait.alt="";
        sprite.append(portrait);
        node.append(shadow,sprite);
        track.append(node);
        const actor={ node,sprite,portrait,atlas:{}, frameKey:"", mascot:id==="green" || id==="aqua" };
        actors.push(actor);
        for (const kind of ["solo","partner"]) {
          const img=new Image();
          img.onload=()=>{
            actor.atlas[kind]=img.src;
            if (kind==="partner") actor.partnerSettled=true;
            if (!root.hidden && actor.activity) draw();
          };
          img.onerror=()=>{ if (kind==="partner") actor.partnerSettled=true; };
          img.src = kind === "partner" ? ensembleSrc(id) : "assets/family-guides/walk/" + id + ".webp" + (id === "elementary" ? "?v=3" : "");
        }
      }
    }

    function enterTrack() {
      const slots=shuffle([0,1,2,3]);
      actors.forEach((actor,index)=>{
        actor.slot=slots[index];
        actor.mark=actor.position=mark(actor.slot);
      });
      routine="";
      nextBeat();
    }

    function nextSocial() {
      if (!seenFavouriteSet) return "medley";
      if (!socialBag.length) socialBag=shuffle(["medley","duet","pass"]);
      return socialBag.pop();
    }

    function nextStill(previous, used) {
      const available=clip=>clip!==previous && !used.has(clip);
      if (!stillBag.some(available)) stillBag.push(...shuffle(["dance","exercise","read","flowers","sing"]));
      return stillBag.splice(stillBag.findIndex(available),1)[0];
    }

    function face(actor,mirrored) {
      if (actor.mirrored===mirrored) return;
      actor.mirrored=mirrored;
      actor.sprite.style.transform=mirrored ? "scaleX(-1)" : "";
    }

    function nextBeat() {
      const bySlot=[...actors].sort((a,b)=>a.slot-b.slot);
      routine=(!routine || routine==="roam") ? nextSocial() : "roam";
      root.dataset.routine=routine;
      const roaming=routine==="roam";
      const dancing=routine==="medley";
      if (dancing) danceEnding=danceEnding==="kick-step" ? "step-clap" : "kick-step";
      pair=roaming || dancing ? [] : bySlot.slice(1,3);
      const movers=roaming ? [bySlot[Math.random()<.5 ? 0 : 3],bySlot[Math.random()<.5 ? 1 : 2]] : [];
      if (roaming) [movers[0].slot,movers[1].slot]=[movers[1].slot,movers[0].slot];
      beatTime=0;
      beatLength=roaming ? 3.25+Math.random()*.4 : .64+sceneLengths[routine];
      const used=new Set();
      for (const actor of actors) {
        actor.from=actor.position;
        actor.mark=mark(actor.slot);
        actor.role=pair.indexOf(actor);
        const move=movers.indexOf(actor);
        if (dancing) actor.activity=favouriteSteps[0];
        else if (actor.role!==-1) actor.activity=routine;
        else if (move!==-1) actor.activity=move===0 ? "run" : "hop";
        else actor.activity=nextStill(actor.activity,used);
        used.add(actor.activity);
        actor.back=move===1;
        actor.delay=Math.random()*.26;
        actor.phase=Math.random();
        actor.rate=.92+Math.random()*.16;
        face(actor,!dancing && (actor.role===1 || move!==-1 && actor.mark<actor.from));
        actor.node.dataset.activity=actor.activity;
        actor.node.style.zIndex=actor.back ? "0" : move===0 ? "2" : "1";
      }
      ball.hidden=routine!=="pass";
    }

    function targetPosition(actor) {
      if (!pair.length) return actor.mark;
      if (actor.role<0) return actor.slot===0 ? .01 : .99;
      const spread=Math.min(.255, size*1.08/Math.max(1,trackWidth-size));
      return actor.role===0 ? .5-spread : .5+spread;
    }

    function partnerPhase(actor,time,step) {
      if (routine==="pass") return (time/passSeconds + actor.role*.5)%1;
      if (routine==="duet") {
        // 前八拍輪唱，後八拍一起舉起麥克風唱副歌。
        if (time<bar) return (time/bar+actor.role*.5)%1;
        return .035+((time-bar)%(bar/2))/(bar/2)*.395;
      }
      return step ? step.phase : ((time-favouriteSeconds)/bar)%1;
    }

    function paint(actor,time,step) {
      const clip=partnerByName.get(actor.activity);
      const partnered=clip && actor.atlas.partner;
      const atlas=partnered ? actor.atlas.partner : actor.atlas.solo;
      if (!atlas) return;
      const fallback=actor.activity==="duet" ? "sing" : "dance";
      const name=clip ? fallback : actor.activity;
      const index=clips.findIndex(solo=>solo.name===name);
      const count=partnered ? clip.frames : frames;
      const rows=partnered ? partnerRows : clips.length;
      const phase=clip ? partnerPhase(actor,time,step) : clock*actor.rate/clips[index].seconds+actor.phase;
      const frame=Math.floor((phase%1)*count);
      const row=(partnered ? clip.row : index)+Math.floor(frame/frames);
      const key=row*frames+frame%frames;
      if (actor.sheet!==atlas) {
        actor.sheet=atlas;
        actor.frameKey=-1;
        actor.sprite.style.backgroundImage='url("'+atlas+'")';
        actor.sprite.style.backgroundSize=(frames*100)+"% "+(rows*100)+"%";
        actor.portrait.hidden=true;
      }
      if (actor.frameKey!==key) {
        actor.sprite.style.backgroundPosition=(100*(frame%frames)/(frames-1))+"% "+(100*row/(rows-1))+"%";
        actor.frameKey=key;
      }
    }

    function hand(actor,phase) {
      const grip=passGrip(phase,actor.mascot);
      return { x:actor.x+size*(actor.mirrored ? 1-grip.x : grip.x),
        y:trackHeight-size-1+actor.y+size*grip.y };
    }

    function drawPass(time) {
      const cycle=(time/passSeconds)%1;
      const turn=cycle<.5 ? 0 : 1;
      const local=cycle-turn*.5;
      const sender=pair[turn], receiver=pair[1-turn];
      let point;
      if (local<release) point=hand(sender,local);
      else if (local>=caught) point=hand(receiver,.5+local);
      else {
        const from=hand(sender,release), to=hand(receiver,.5+caught);
        const u=(local-release)/(caught-release);
        const arc=Math.max(0,Math.min(size*.64,Math.abs(to.x-from.x)*.52,Math.min(from.y,to.y)-ballSize*.58));
        point={x:mix(from.x,to.x,u),y:mix(from.y,to.y,u)-4*u*(1-u)*arc};
      }
      ball.style.transform="translate3d("+(point.x-ballSize/2).toFixed(2)+"px,"+(point.y-ballSize/2).toFixed(2)+"px,0) rotate("+(cycle*720).toFixed(1)+"deg)";
      ball.style.opacity=String(Math.min(sender.opacity,receiver.opacity));
    }

    function draw() {
      if (!actors.length || !routine) return;
      const time=Math.max(0,beatTime-.64);
      const roaming=routine==="roam";
      const step=routine==="medley" && time<favouriteSeconds ? danceAt(time) : null;
      const dance=routine==="medley" ? step?.name || danceEnding : null;
      if (dance===danceEnding) seenFavouriteSet=true;
      for (const actor of actors) {
        if (dance) face(actor,!step?.inProfile && actor.slot%2===1);
        if (dance && actor.activity!==dance) {
          actor.activity=dance;
          actor.node.dataset.activity=dance;
        }
        const progress=clamp((beatTime-(roaming ? actor.delay : 0))/(roaming ? beatLength-.45 : .64));
        actor.position=mix(actor.from,targetPosition(actor),smooth(progress));
        const far=actor.back ? Math.sin(progress*Math.PI) : 0;
        actor.opacity=clamp((arrival-actor.delay)/.35);
        actor.x=actor.position*(trackWidth-size);
        actor.y=(1-smooth(actor.opacity))*.33*size-far*size*.13;
        actor.node.style.transform="translate3d("+actor.x.toFixed(1)+"px,"+actor.y.toFixed(1)+"px,0) scale("+(1-.18*far).toFixed(3)+")";
        actor.node.style.opacity=String(actor.opacity);
        paint(actor,time,step);
      }
      if (routine==="pass") drawPass(time);
    }

    function tick(now) {
      raf=0;
      if (root.hidden || !motion.enabled) return;
      if (!last || now-last>=1000/30-1) {
        const delta=last ? Math.min((now-last)/1000,.15) : 0;
        last=now; clock+=delta; arrival+=delta; beatTime+=delta;
        if (routine==="medley" && !seenFavouriteSet && arrival<6 && actors.some(actor=>!actor.partnerSettled)) {
          beatTime=Math.min(beatTime,.64);
        }
        if (beatTime>=beatLength) nextBeat();
        draw();
      }
      raf=requestAnimationFrame(tick);
    }

    function measure() {
      trackWidth=track.clientWidth;
      trackHeight=track.clientHeight;
      size=Math.min(trackHeight,trackWidth/4+7);
      ballSize=Math.max(11, size*.195);
      track.style.setProperty("--walk-ball-size",ballSize+"px");
      track.style.setProperty("--walk-figure",size+"px");
    }
    function sync() {
      const editing=document.activeElement?.matches('textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]');
      const visible=Boolean(page && !beforeGuideEnd && !document.hidden && !away && !editing &&
        !document.fullscreenElement && !document.querySelector("dialog[open]"));
      const entering=visible && root.hidden;
      root.hidden=!visible;
      const enabled=motion.enabled;
      toggle.setAttribute("aria-pressed",String(enabled));
      toggle.setAttribute("aria-label",guides.words("家庭日嚮導動畫","Guide animations"));
      toggle.title=enabled ? guides.words("暫停嚮導動畫","Pause guide animations") : guides.words("播放嚮導動畫","Play guide animations");
      if (visible && (entering || freshEntrance)) {
        if (!actors.length) buildCast();
        if (freshEntrance) {
          enterTrack();
          arrival=enabled ? 0 : 1;
          freshEntrance=false;
        }
        measure();
      }
      if (!visible || !enabled) {
        cancelAnimationFrame(raf); raf=0; last=0;
        if (visible) { arrival=1; draw(); }
      } else if (!raf) {
        draw();
        raf=requestAnimationFrame(tick);
      }
    }

    function checkHome() {
      const rect=home?.getBoundingClientRect();
      // 先讓出首頁主視覺與下一場，捲過嚮導舞台後才從頁底出場。
      const beforeEnd=Boolean(rect && rect.height && rect.bottom>0);
      if (home && beforeGuideEnd && !beforeEnd) freshEntrance=true;
      beforeGuideEnd=beforeEnd;
      sync();
    }
    function observeHome() {
      observer?.disconnect();
      if (home && window.IntersectionObserver) {
        observer=new IntersectionObserver(checkHome,{rootMargin:"0px 0px -"+navHeight+"px 0px"});
        observer.observe(home);
      }
      checkHome();
    }
    function updateNav() {
      const height=getComputedStyle(nav).position==="fixed" ? Math.ceil(nav.getBoundingClientRect().height) : 0;
      if (height!==navHeight) {
        navHeight=height;
        document.documentElement.style.setProperty("--walk-nav-bottom",height+"px");
        observeHome();
      }
    }
    new ResizeObserver(updateNav).observe(nav);
    new ResizeObserver(()=>{ if (!root.hidden) { measure(); draw(); } }).observe(track);
    window.addEventListener("scroll",()=>{
      if (home && (home.getBoundingClientRect().bottom>0)!==beforeGuideEnd) checkHome();
    },{passive:true});
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:["open"],subtree:true});
    document.addEventListener("visibilitychange",sync);
    document.addEventListener("fullscreenchange",sync);
    document.addEventListener("focusin",sync);
    document.addEventListener("focusout",()=>queueMicrotask(sync));
    window.addEventListener("pagehide",()=>{ away=true; sync(); });
    window.addEventListener("pageshow",()=>{ away=false; checkHome(); });
    motion.subscribe(sync);
    return {
      setPage(nextPage,section=null) {
        if (nextPage!==page) freshEntrance=true;
        page=nextPage;
        document.body.toggleAttribute("data-walk-page",Boolean(page));
        if (home!==section) { home=section; observeHome(); }
        else sync();
      }
    };
  }

  window.FamilyDayGuideWalk={ create,clips,frames,partnerClips,partnerRows,passGrip,danceAt,favouriteSeconds,signatureSeconds,ensembleSrc };
})();
