(() => {
  "use strict";
  // 圖集每一列是一套動作，每個角色都使用相同的列序。
  const frames = 16;
  const clips = [
    { name: "run", seconds: .68 }, { name: "hop", seconds: .96 },
    { name: "dance", seconds: 1.08 }, { name: "exercise", seconds: 1.42 },
    { name: "read", seconds: 2.20 }, { name: "flowers", seconds: 2.05 }, { name: "sing", seconds: 1.30 }
  ];
  const ids = ["green","elementary","secondary","aqua"];
  const clamp = x => Math.max(0,Math.min(1,x));
  const smooth = x => x*x*(3-2*x);
  const mark = slot => (slot+.5+(Math.random()-.5)*.28)/ids.length;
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
    let page="", home=null, observer=null, homeInView=false, navHeight=0, away=false;
    let raf=0, last=0, clock=0, arrival=0, beatTime=0, beatLength=0, round=0;
    let trackWidth=0, size=0, stillBag=[], freshEntrance=true;

    function buildCast() {
      for (const id of ids) {
        const node=document.createElement("div");
        node.className="walk-actor";
        node.dataset.walkGuide=id;
        const shadow=document.createElement("i"), sprite=document.createElement("span"), image=new Image();
        shadow.className="walk-shadow";
        sprite.className="walk-sprite";
        sprite.style.backgroundSize=frames*100+"% "+clips.length*100+"%";
        image.src=guides.figureSrc(id);
        image.alt="";
        sprite.append(image);
        node.append(shadow,sprite);
        track.append(node);
        const atlas=new Image();
        atlas.onload=()=>{
          sprite.style.backgroundImage='url("'+atlas.src+'")';
          image.hidden=true;
        };
        atlas.src="assets/family-guides/walk/"+id+".webp";
        actors.push({node,sprite,clip:-1,frame:-1});
      }
    }
    function enterTrack() {
      const slots=shuffle([0,1,2,3]);
      actors.forEach((actor,index)=>{
        actor.slot=slots[index];
        actor.to=mark(actor.slot);
      });
      round=0;
      nextBeat();
    }

    function nextStill(previous, used) {
      // 輪流從洗過的牌堆抽動作，短短幾輪就有機會看到所有道具。
      let index=stillBag.findIndex(clip=>clip!==previous && !used.has(clip));
      if (index<0) {
        stillBag.push(...shuffle([2,3,4,5,6]));
        index=stillBag.findIndex(clip=>clip!==previous && !used.has(clip));
      }
      return stillBag.splice(index,1)[0];
    }

    function nextBeat() {
      const order=shuffle(actors), travel=round%2===0, used=new Set();
      if (travel) [order[0].slot,order[1].slot]=[order[1].slot,order[0].slot];
      beatTime=0;
      beatLength=4.5+Math.random()*1.6;
      for (const [i,actor] of order.entries()) {
        actor.from=actor.to;
        const moving=travel && i<2;
        actor.to=moving ? mark(actor.slot) : actor.from;
        actor.clip=moving ? i : nextStill(actor.clip,used);
        used.add(actor.clip);
        actor.back=moving && i===1;
        actor.delay=Math.random()*.46;
        actor.phase=Math.random();
        actor.rate=.90+Math.random()*.20;
        actor.frame=-1;
        actor.node.dataset.activity=clips[actor.clip].name;
        actor.sprite.style.transform=moving && actor.to<actor.from ? "scaleX(-1)" : "";
      }
      round++;
    }

    function draw() {
      for (const actor of actors) {
        const progress=clamp((beatTime-actor.delay)/(beatLength-.8));
        const stride=smooth(progress);
        const x=(actor.from+(actor.to-actor.from)*stride)*(trackWidth-size);
        const far=actor.back ? Math.sin(progress*Math.PI) : 0;
        const enter=clamp((arrival-actor.delay)/.36);
        const y=(1-smooth(enter))*.35*size-far*size*.15;
        actor.node.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,0) scale("+(1-.20*far).toFixed(3)+")";
        actor.node.style.opacity=String(enter);
        actor.node.style.zIndex=actor.back ? "0" : actor.clip===0 ? "2" : "1";
        const phase=clock*actor.rate/clips[actor.clip].seconds+actor.phase;
        const frame=Math.floor((phase%1)*frames);
        if (frame!==actor.frame) {
          actor.sprite.style.backgroundPosition=(100*frame/(frames-1))+"% "+(100*actor.clip/(clips.length-1))+"%";
          actor.frame=frame;
        }
      }
    }

    function tick(now) {
      raf=0;
      if (root.hidden || !motion.enabled) return;
      if (!last || now-last>=1000/30-1) {
        const delta=last ? Math.min((now-last)/1000,.15) : 0;
        last=now; clock+=delta; arrival+=delta; beatTime+=delta;
        if (beatTime>=beatLength) nextBeat();
        draw();
      }
      raf=requestAnimationFrame(tick);
    }

    function measure() {
      trackWidth=track.clientWidth;
      size=Math.min(track.clientHeight,trackWidth/4+8);
      track.style.setProperty("--walk-figure",size+"px");
    }
    function sync() {
      const editing=document.activeElement?.matches('textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]');
      const visible=Boolean(page && !homeInView && !document.hidden && !away && !editing &&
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
      const inView=Boolean(rect && rect.height && rect.bottom>0 && rect.top<document.documentElement.clientHeight-navHeight);
      if (home && homeInView && !inView) freshEntrance=true;
      homeInView=inView;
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
    if (!window.IntersectionObserver) window.addEventListener("scroll",()=>{if(home) checkHome();},{passive:true});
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

  window.FamilyDayGuideWalk={ create,clips,frames };
})();
