import { Vector3 } from "three";
import { toyActions } from "./campus-toys.js?v=5";

export function attachNameplate(view, button) {
  const stem = document.createElement("span");
  stem.className = "map-nameplate-stem";
  stem.hidden = true;
  view.querySelector(".directory-model-leaders").append(stem);
  view.querySelector(".directory-model-labels").append(button);
  return stem;
}

// 名牌從頭頂找最近的空位，指引線畫在所有文字後方。
export function placeNameplate(target, head, bounds, occupied) {
  const { button, stem } = target;
  stem.hidden = button.hidden = !head;
  if (!head) return;
  const width = button.offsetWidth, height = button.offsetHeight;
  const gap = 3;
  const maxLeft = Math.max(2, bounds.width - width - 2);
  const maxTop = Math.max(2, bounds.height - height - 2);
  const centered = Math.round(Math.max(2, Math.min(head.x - width / 2, maxLeft)));
  const above = Math.round(Math.max(2, Math.min(head.y - height - 5, maxTop)));
  let best, lowest = Infinity;
  function tryRow(top) {
    const bottom = top + height;
    const neighbors = occupied.filter(box => top < box.bottom + gap && bottom > box.top - gap);
    const sides = neighbors.flatMap(box => [Math.floor(box.left - width - gap), Math.ceil(box.right + gap)]);
    for (const left of [centered, ...sides]) {
      if (left < 2 || left > maxLeft) continue;
      const score = Math.hypot(left - centered, top - above);
      const right = left + width;
      if (score >= lowest || neighbors.some(box => left < box.right + gap && right > box.left - gap)) continue;
      best = {left, top, right, bottom};
      lowest = score;
      if (!score) break;
    }
  }
  // 從頭頂往上找最近的空位，只有頭頂貼近畫面邊緣且整列被佔滿才改放下方。
  tryRow(above);
  if (lowest > 0) {
    const tops = occupied.map(box => Math.floor(box.top - gap - height));
    for (const top of [2, ...tops]) {
      if (top >= 2 && top < above && above - top < lowest) tryRow(top);
    }
  }
  if (!best) {
    for (const box of occupied) {
      const top = Math.ceil(box.bottom + gap);
      if (top > above && top <= maxTop && top - above < lowest) tryRow(top);
    }
  }
  best ??= {left: centered, top: above, right: centered + width, bottom: above + height};
  occupied.push(best);
  const stemX = Math.round(Math.max(best.left + 5, Math.min(head.x, best.right - 5)));
  const stemY = head.y < best.top ? best.top : best.bottom;
  const dx = Math.round(head.x - stemX), dy = Math.round(head.y - stemY);
  if (best.left !== target.labelX || best.top !== target.labelY) {
    button.style.transform = `translate(${best.left}px, ${best.top}px)`;
    target.labelX = best.left; target.labelY = best.top;
  }
  if (stemX !== target.stemX || stemY !== target.stemY) {
    stem.style.left = stemX + "px"; stem.style.top = stemY + "px";
    target.stemX = stemX; target.stemY = stemY;
  }
  if (dx !== target.lineX || dy !== target.lineY) {
    stem.style.width = Math.hypot(dx, dy) + "px";
    stem.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    target.lineX = dx; target.lineY = dy;
  }
}

function createSpeechBubble(className) {
  const element=document.createElement("div");
  element.className="map-dialogue "+className;
  element.hidden=true;
  const badge=document.createElement("strong");
  badge.className="map-speaker";
  const portrait=document.createElement("img");
  portrait.alt=""; portrait.width=24; portrait.height=24; portrait.hidden=true;
  const name=document.createElement("span"), line=document.createElement("span");
  line.className="map-speech-line";
  badge.append(portrait,name);
  element.append(badge,line);
  return {element,portrait,name,line};
}

const chairmanWishes = [
  { wish:["董事長，祝您新年快樂！","Happy New Year, Chairman!"],
    answer:["謝謝你！也祝你和家人平安健康！","Thank you! I wish you and your family good health."] },
  { wish:["董事長，恭喜發財！","Wishing you prosperity, Chairman!"],
    answer:["謝謝！也祝你福氣滿滿，今天玩得開心！","Thank you! May good fortune follow you. Enjoy Family Day!"] },
  { wish:["祝董事長萬事如意！","May all your wishes come true, Chairman!"],
    answer:["好，也祝你心想事成！有空再來找我聊聊。","And may your wishes come true, too! Come say hello again."] }
];

export function bindCampusPlay(view,{guideActors=[],population,toys,orca,chairman,directorSun,camera,words,cast,frame,redraw,onOverlayChange,canAnimate,signal}) {
  const bar=document.createElement("div");
  bar.className="campus-play";bar.hidden=true;
  bar.setAttribute("role","group");bar.setAttribute("aria-label",words("校園互動","Campus play"));
  const heading=document.createElement("strong");
  heading.className="campus-play-title";heading.textContent=words("校園互動","Campus play");
  bar.append(heading);
  const chairmanHeight=7.66; // 紅包對話和名牌共用帽頂上方的位置。
  const chairmanLabel=["董事長","Chairman"], directorLabel=directorSun.label;
  const choices=[{id:"chairman",icon:"🧧",label:chairmanLabel},{id:"director-sun",icon:"👓",label:directorLabel},
    {id:"orca",icon:"🐋",label:["看虎鯨","Find the orca"]},{id:"helpers",icon:"👋",label:["看夥伴示範","Meet the hosts"]},...toyActions];
  for(const {id,icon,label} of choices) {
    const button=document.createElement("button");
    button.type="button";button.dataset.campusAction=id;
    if(id==="helpers") button.title=words("點一下看夥伴示範，再點一次可換人。","Follow a host to their activity. Select again to meet the next host.");
    const mark=document.createElement("span");
    mark.setAttribute("aria-hidden","true");mark.textContent=icon;
    button.append(mark,document.createTextNode(words(...label)));bar.append(button);
  }
  const thanks=words("謝謝董事長！新年快樂，恭喜發財！","Thank you, Chairman! Happy New Year and best wishes for prosperity!");
  const synth=window.speechSynthesis;
  let readAloud=false;
  function readGreeting(text,requested=false) {
    if(!readAloud || document.hidden) return;
    if(requested) synth.cancel();
    else if(synth.speaking || synth.pending) return;
    const voiceLine=new SpeechSynthesisUtterance(text);
    voiceLine.lang=words("zh-TW","en-US");
    synth.speak(voiceLine);
  }
  if(synth && typeof window.SpeechSynthesisUtterance==="function") {
    const voice=document.createElement("button");
    voice.type="button";voice.textContent=words("朗讀拜年","Read greetings aloud");voice.setAttribute("aria-pressed","false");
    voice.addEventListener("click",()=>{
      readAloud=!readAloud;voice.setAttribute("aria-pressed",String(readAloud));
      if(!readAloud)synth.cancel();
    },{signal});
    bar.append(voice);
  }
  const status=document.createElement("span");
  status.className="campus-play-status";status.setAttribute("role","status");
  view.append(status);
  view.closest(".directory-map-canvas").querySelector("[data-campus-shortcuts]").append(bar);

  const wishButton=document.createElement("button");
  wishButton.type="button";
  wishButton.className="button button-small chairman-wish";
  wishButton.dataset.chairmanWish="";
  wishButton.dataset.mapOverlay="";
  wishButton.textContent=words("向董事長拜年","Greet the Chairman");
  wishButton.hidden=true;
  view.closest(".directory-map-canvas").querySelector(".directory-map-footer").append(wishButton);
  wishButton.addEventListener("click",returnGreeting,{signal});
  function showWish(visible) {
    if(visible===!wishButton.hidden) return;
    wishButton.hidden=!visible;
    onOverlayChange();
  }

  const dialogue=createSpeechBubble("campus-speech");
  const cloud=dialogue.element;
  cloud.setAttribute("aria-hidden","true");
  view.append(cloud);
  function setSpeech(bubble,id,name,line,studentId) {
    if (bubble.element.dataset.voice!==id) {
      bubble.element.dataset.voice=id;
      const src=studentId ? "assets/students/"+studentId+".webp" : cast[id] ? window.FamilyDayGuides.figureSrc(id) : "";
      bubble.portrait.hidden=!src;
      if (src) bubble.portrait.src=src;
    }
    if (bubble.name.textContent!==name) bubble.name.textContent=name;
    if (bubble.line.textContent!==line) bubble.line.textContent=line;
  }
  const projected=new Vector3();
  const hosts=population.helpers.filter(helper=>!helper.design);
  const students=[...population.students,...population.helpers.filter(helper=>helper.design)];
  const targets=students.map(student=>{
    const button=document.createElement("button");
    button.type="button";button.className="campus-student-target map-nameplate";button.hidden=true;
    button.dataset.student=student.id;
    button.textContent=student.design.name;
    button.setAttribute("aria-label",words("向 "+student.design.name+" 打招呼","Say hi to "+student.design.name));
    button.addEventListener("click",()=>student.station ? meetHelper(student.id) : greetStudent(student.id),{signal});
    const stem = attachNameplate(view, button);
    return {id:student.id,student,button,stem,x:0,y:0};
  });
  const name = words(...chairmanLabel), directorName = words(...directorLabel);
  const greeterTargets = [
    {id:"chairman", label:name, root:chairman.group, height:chairmanHeight, faceHeight:4.85, greet:meetChairman},
    {id:"director-sun", label:directorName, root:directorSun.root, height:directorSun.headHeight,
      faceHeight:directorSun.headHeight*.75, greet:meetDirectorSun}
  ].map(person=>{
    const button=document.createElement("button");
    button.type="button";button.className="map-nameplate";button.hidden=true;
    button.setAttribute("data-"+person.id,"");button.textContent=person.label;
    button.addEventListener("click",person.greet,{signal});
    return {...person,button,stem:attachNameplate(view,button)};
  });

  const nameplates=new Map([...guideActors,...targets,...greeterTargets].map(target=>[target.id,target]));
  const visibleVoices=new Set();
  // 只有地圖上看得到的發言才標亮；同時收到紅包的角色各自保留自己的名牌。
  function updateSpeakingLabels() {
    for (const [id,{button,stem}] of nameplates) {
      const speaking=visibleVoices.has(id);
      if (speaking===button.hasAttribute("data-voice")) continue;
      if (speaking) { button.dataset.voice=id; stem.dataset.voice=id; }
      else { delete button.dataset.voice; delete stem.dataset.voice; }
    }
  }
  const replies=new Map();
  function forgetReply(person) {
    const reply=replies.get(person);
    if(!reply)return;
    clearTimeout(reply.start);clearTimeout(reply.end);
    reply.button.remove();reply.stem.remove();replies.delete(person);
  }
  function recipientName(person) {
    return person.design?.name || words(...(person.label || cast[person.id]?.name || person.spec.name));
  }
  function onEnvelope({person,visitor,animated}) {
    forgetReply(person);
    if(!visitor) population.receiveEnvelope(person,chairman.group.position,animated);
    const who=visitor ? words("你","You") : recipientName(person);
    const greeting=createSpeechBubble("gift-reply");
    setSpeech(greeting,person.id,who,thanks,person.design ? person.id : null);
    const bubble=greeting.element;
    const reply={button:bubble,stem:attachNameplate(view,bubble),ready:false};
    reply.stem.dataset.voice=person.id;
    replies.set(person,reply);
    reply.start=setTimeout(()=>{
      reply.ready=true;
      if(visitor && focused===chairman) {
        if(manual?.kind==="chairman") manual=null;
        showWish(true);
      }
      const rect=view.getBoundingClientRect();
      const onScreen=position(person.root,person.headHeight||5.9,rect,0);
      if(onScreen && !document.hidden && rect.bottom>0 && rect.top<innerHeight && (visitor || !manual)) {
        status.textContent=who+" · "+thanks;
        readGreeting(thanks);
      }
      redraw();
      reply.end=setTimeout(()=>{forgetReply(person);redraw();},3200);
    },animated ? 1250 : 900);
  }
  chairman.group.addEventListener("envelope-given",onEnvelope);
  let focused=null,manual=null,last=null,helperIndex=-1,timer=0,following=false;
  let currentGuest=null, wishIndex=0, wishTimer=0;
  function clear() {
    clearTimeout(timer);
    clearTimeout(wishTimer);
    wishTimer=0;
    wishButton.removeAttribute("aria-disabled");
    showWish(false);
    if(currentGuest) forgetReply(currentGuest);
    currentGuest=null;
    chairman.leaveVisitor();
    manual=null;last=null;focused=null;following=false;
    cloud.hidden=true;status.textContent="";
    visibleVoices.clear();updateSpeakingLabels();
  }
  function say(root,height,name,lines,kind,studentId) {
    clearTimeout(timer);
    manual={root,height,name,lines,kind,studentId};
    status.textContent=name+" · "+words(...lines);
    timer=setTimeout(()=>{manual=null;redraw();},4900);
    redraw();
  }
  function playToy(id,focus=false) {
    const root=toys.sites[id];
    if(!root) return;
    clear();
    const def=toyActions.find(item=>item.id===id);
    if(focus) frame(root.position,17,16,{prop:root,helper:population.helpers.find(person=>person.station===root)});
    say(root,def.speechHeight ?? 6.4,words(...def.title),toys.activate(id,canAnimate()),"toy");
  }
  function followPoint(target) {
    if(!following) return false;
    if (focused===chairman) {target.copy(chairman.group.position);target.y+=2.5;return true;}
    if (focused===directorSun) {target.copy(directorSun.root.position);target.y+=2.5;return true;}
    if (focused===orca) {
      target.copy(orca.group.position);target.y+=3;
      return true;
    }
    target.copy(focused.root.position);
    target.lerp(focused.station.position,.38);
    target.y+=2.5;
    return true;
  }
  function followChairman() {
    if (!following) {
      frame(chairman.group.position,22,19,{prop:chairman.group,chairmanView:true});
      following=true;
    }
  }
  function meetChairman() {
    if(focused===chairman) {
      followChairman();
      if(!wishButton.hidden) returnGreeting();
      return;
    }
    clear();
    focused=chairman;
    followChairman();
    currentGuest=chairman.greetVisitor(camera,canAnimate());
    say(chairman.group,chairmanHeight,name,
      ["這個紅包送給你，祝你新年快樂！","A red envelope for you. Happy New Year!"],"chairman");
  }
  function returnGreeting() {
    if(focused!==chairman || !currentGuest || wishButton.hidden || wishTimer) return;
    followChairman();
    forgetReply(currentGuest);
    chairman.faceVisitor(camera);
    const exchange=chairmanWishes[wishIndex++ % chairmanWishes.length];
    wishButton.setAttribute("aria-disabled","true");
    say(currentGuest.root,currentGuest.headHeight,words("你","You"),exchange.wish,"visitor");
    wishTimer=setTimeout(()=>{
      wishTimer=0;
      wishButton.removeAttribute("aria-disabled");
      chairman.faceVisitor(camera);
      say(chairman.group,chairmanHeight,name,exchange.answer,"chairman");
      readGreeting(words(...exchange.answer),true);
    },1850);
  }
  function meetDirectorSun() {
    clear();
    focused=directorSun; following=true;
    frame(directorSun.root.position,15,13,{prop:directorSun.collider});
    say(directorSun.root,directorSun.headHeight,directorName,
      ["很高興見到你。陪我逛逛校園吧！","It’s lovely to see you. Shall we take a walk around campus?"],"director-sun");
  }
  function watchOrca() {
    clear();
    frame(orca.group.position,26,20,{orcaView:true});
    focused=orca; following=true;
    say(orca.group,7,words("康橋虎鯨","Kang Chiao Orca"),
      ["把嚮導拖到我背上，一起乘風破浪！","Drag a guide onto my back and ride the waves!"],"orca");
  }
  function boarded(person) {
    if (focused!==orca) return;
    const name=person.design?.name || words(...(cast[person.id]?.name || person.spec.name));
    say(orca.group,9,words("乘風破浪","Riding the waves"),[name+" 騎上虎鯨了！",name+" hopped aboard!"],"orca");
  }
  function greetStudent(id) {
    const student=population.students.find(s=>s.id===id);
    if(!student) return;
    clear();focused=student;
    const reply=population.greet(student,camera.position,canAnimate());
    say(student.root,student.headHeight,student.design.name,reply,"student",student.id);
  }
  function meetHelper(id,focus=false) {
    const helper=population.helpers.find(person=>person.id===id);
    if (!helper) return;
    clear();
    focused=helper;
    const animate=canAnimate(), lines=population.inviteHelper(helper,animate);
    if (focus) {
      const target=helper.root.position.clone().lerp(helper.station.position,.38);
      frame(target,20,18,{prop:helper.station,helper});
      following=animate;
    }
    say(helper.root,4.85,helper.design?.name || words(...helper.spec.name),lines,"helper",helper.design ? helper.id : undefined);
    manual.helper=helper;
  }
  bar.addEventListener("click",event=>{
    const id=event.target.closest("[data-campus-action]")?.dataset.campusAction;
    if(!id) return;
    if(id==="helpers") {
      helperIndex=(helperIndex+1)%hosts.length;
      meetHelper(hosts[helperIndex].id,true);
    } else if (id==="chairman") meetChairman();
    else if (id==="director-sun") meetDirectorSun();
    else if (id==="orca") watchOrca();
    else playToy(id,true);
  },{signal});

  function position(root,height,bounds,margin=8) {
    projected.copy(root.position);projected.y+=height;projected.project(camera);
    const x=(projected.x+1)*bounds.width/2,y=(1-projected.y)*bounds.height/2;
    if(Math.abs(projected.z)>=1 || x<margin || y<margin || x>bounds.width-margin || y>bounds.height-margin) return null;
    return {x,y};
  }
  function social(e) {
    const reply=e.age>=2.6;
    return reply ? {root:e.guide.root,height:6.5,partner:e.student.root,partnerHeight:3.5,name:words(...cast[e.guide.id].name),lines:e.lines.reply,kind:e.guide.id}
      : {root:e.student.root,height:e.student.headHeight,partner:e.guide.root,partnerHeight:5.15,name:e.student.design.name,studentId:e.student.id,lines:e.lines.call,kind:"student"};
  }
  function demoSpeech(helper) {
    if (helper.audience && helper.workAge>2.65) {
      const guest=helper.audience;
      return {root:guest.root,height:guest.headHeight,name:guest.design.name,studentId:guest.id,lines:helper.spec.audience,kind:"student",partner:helper.root,partnerHeight:3.7};
    }
    return {root:helper.root,height:4.85,name:helper.design?.name || words(...helper.spec.name),studentId:helper.design ? helper.id : undefined,lines:helper.spec.work,kind:"helper",
      partner:helper.audience?.root,partnerHeight:3.5};
  }
  function projectTargets(bounds, occupied) {
    for (const target of greeterTargets) placeNameplate(target,position(target.root,target.height,bounds,0),bounds,occupied);
    for (const target of targets) {
      const {student} = target;
      const head = position(student.root, student.headHeight, bounds, 0);
      placeNameplate(target, head, bounds, occupied);
      if (!head) continue;
      const center = position(student.root, student.headHeight * .58, bounds, 0) || head;
      target.x = center.x; target.y = center.y;
    }
  }
  function project(bounds,tools,obstacles) {
    const unit=bounds.width*camera.zoom/(camera.right-camera.left);
    for (const target of greeterTargets) {
      const face=position(target.root,target.faceHeight,bounds,0);
      if(face) obstacles.push({left:face.x-1.55*unit,right:face.x+1.55*unit,top:face.y-1.5*unit,bottom:face.y+1.5*unit});
    }
    projectTargets(bounds,obstacles);
    visibleVoices.clear();
    for (const [person,reply] of replies) {
      if(!reply.ready)continue;
      const head=position(person.root,person.headHeight || 6.4,bounds,0);
      placeNameplate(reply,head,bounds,obstacles);
      if(head)visibleVoices.add(person.id);
    }
    const voice=projectSpeech(bounds,tools,obstacles);
    if(voice) visibleVoices.add(voice);
    updateSpeakingLabels();
  }
  function projectSpeech(bounds,tools,obstacles) {
    let speech=manual;
    const recipient=chairman.recipient;
    if (!speech && recipient && !replies.get(recipient)?.ready && position(chairman.group,chairmanHeight,bounds)) {
      const personName=recipientName(recipient);
      speech={root:chairman.group,height:chairmanHeight,name,kind:"chairman",partner:recipient.root,partnerHeight:3.6,
        lines:[personName+"，這個紅包送給你！", "Happy New Year, "+personName+"! This red envelope is for you!"]};
    }
    if (manual?.helper && manual.helper.workAge!==null) speech=demoSpeech(manual.helper);
    if (!speech && focused?.station && !focused.orcaRide && focused.workAge!==null && canAnimate()) speech=demoSpeech(focused);
    let point=speech && (position(speech.root,speech.height,bounds) || position(speech.root,speech.height*.66,bounds));
    if(!speech && !visibleVoices.size && canAnimate()) {
      const nearby=population.students.map(s=>s.exchange).filter(Boolean);
      const exchanges=[...new Set([focused?.exchange,last,...nearby])];
      for(const e of exchanges) {
        if(!e || e.student.exchange!==e) continue;
        const candidate=social(e), p=position(candidate.root,candidate.height,bounds);
        if(!p) continue;
        speech=candidate;point=p;last=e;break;
      }
      if (!speech) for (const helper of population.helpers) {
        if (helper.orcaRide || helper.workAge===null) continue;
        const candidate=demoSpeech(helper), p=position(candidate.root,candidate.height,bounds);
        if (p) { speech=candidate;point=p;break; }
      }
    }
    if(!point || !speech || !view.isConnected) {cloud.hidden=true;return;}
    const voice=speech.studentId || speech.root.userData.helperId || speech.kind;
    setSpeech(dialogue,voice,speech.name,words(...speech.lines),speech.studentId);
    cloud.dataset.speaker=speech.kind;cloud.hidden=false;
    const w=cloud.offsetWidth,h=cloud.offsetHeight;
    // 泡泡指向排好的名牌，名牌的引線再指回人物。
    const label=nameplates.get(voice);
    const anchor=label && !label.button.hidden
      ? {x:label.labelX+label.button.offsetWidth/2,top:label.labelY,bottom:label.labelY+label.button.offsetHeight}
      : {x:point.x,top:point.y,bottom:point.y};
    const reserve=obstacles.slice();
    if(speech.partner) {
      const p=position(speech.partner,speech.partnerHeight,bounds);
      if(p) {
        const r=Math.max(11,bounds.width*camera.zoom/(camera.right-camera.left)*1.05);
        reserve.push({left:p.x-r,right:p.x+r,top:p.y-r,bottom:p.y+r});
      }
    }
    const clampLeft=value=>Math.max(4,Math.min(value,bounds.width-w-4));
    const candidates=[anchor.x-w/2,anchor.x-w+14,anchor.x-14].map(clampLeft);
    let x,top,below;
    // 先在頭頂往左右讓位，避開另一位說話者的臉以及地圖工具列。
    for(const flip of [false,true]) {
      const y=flip ? anchor.bottom+12 : anchor.top-h-9;
      if(y<3 || y+h>bounds.height-3) continue;
      x=candidates.find(left=>!reserve.some(b=>left<b.right && left+w>b.left && y<b.bottom && y+h>b.top));
      if(x!==undefined) {top=y;below=flip;break;}
    }
    if(top===undefined && manual) {
      // 主動點到的人一定要能聽到回應。邊緣空間不足時，對話可暫時蓋過場名，優先避開操作鈕。
      let best=Infinity;
      for (const flip of [false,true]) {
        const y=Math.max(3,Math.min(flip ? anchor.bottom+12 : anchor.top-h-9,bounds.height-h-3));
        for (const left of candidates) {
          const overlap=tools.reduce((sum,b)=>sum+
            Math.max(0,Math.min(left+w,b.right)-Math.max(left,b.left))*
            Math.max(0,Math.min(y+h,b.bottom)-Math.max(y,b.top)),0);
          const faceUnder=left<point.x+5 && left+w>point.x-5 && y<point.y+15 && y+h>point.y;
          const score=overlap*10+(faceUnder ? 300 : 0)+Math.abs(left+w/2-anchor.x)*.05;
          if (score<best) { best=score;x=left;top=y;below=flip; }
        }
      }
    }
    if(top===undefined) {cloud.hidden=true;return;}
    cloud.dataset.below=String(below);
    cloud.style.setProperty("--tail",Math.round(Math.max(10,Math.min(w-12,anchor.x-x)))+"px");
    cloud.style.transform="translate("+Math.round(x)+"px,"+Math.round(top)+"px)";
    return voice;
  }
  function setVisible(value) {
    bar.hidden=!value;
    if(!value) {clear();for(const person of [...replies.keys()])forgetReply(person);}
  }
  // 縮小時學生可能只佔幾個像素。以可見人物的中心補足點選範圍，仍由畫布接手平移和縮放。
  function nearStudent(x,y,visible) {
    let closest=null, best=18*18;
    for (const target of targets) {
      if (target.button.hidden) continue;
      const d=(x-target.x)**2+(y-target.y)**2;
      if (d<best && visible(target.student)) { closest=target.student;best=d; }
    }
    return closest;
  }
  signal.addEventListener("abort",()=>{
    clear();bar.remove();cloud.remove();status.remove();wishButton.remove();
    for (const {button,stem} of greeterTargets) {button.remove();stem.remove();}
    chairman.group.removeEventListener("envelope-given",onEnvelope);
    for(const person of [...replies.keys()])forgetReply(person);
    if(readAloud && synth?.speaking)synth.cancel();
    for (const {button,stem} of targets) { button.remove();stem.remove(); }
  },{once:true});
  return {project,setVisible,playToy,meetChairman,meetDirectorSun,watchOrca,boarded,greetStudent,meetHelper,clear,followPoint,nearStudent,
    get greetingChairman(){return focused===chairman && (manual?.kind==="visitor" || manual?.kind==="chairman");},
    get greetingDirector(){return manual?.kind==="director-sun";},stopFollowing(){following=false;}};
}
