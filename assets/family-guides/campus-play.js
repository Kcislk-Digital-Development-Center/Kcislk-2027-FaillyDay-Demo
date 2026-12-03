import { Vector3 } from "three";
import { toyActions } from "./campus-toys.js?v=5";

export function bindCampusPlay(view,{population,toys,camera,words,cast,frame,redraw,canAnimate,signal}) {
  const bar=document.createElement("div");
  bar.className="campus-play";bar.hidden=true;
  bar.setAttribute("role","group");bar.setAttribute("aria-label",words("校園互動","Campus play"));
  const heading=document.createElement("strong");
  heading.className="campus-play-title";heading.textContent=words("校園互動","Campus play");
  bar.append(heading);
  const choices=[{id:"students",icon:"🎒",label:["找學生","Find a student"]},
    {id:"helpers",icon:"👋",label:["看夥伴示範","Meet the hosts"]},...toyActions];
  for(const {id,icon,label} of choices) {
    const button=document.createElement("button");
    button.type="button";button.dataset.campusAction=id;
    if(id==="students") button.title=words("跟著學生逛校園，再點一次可換人","Follow a student. Select again to switch.");
    if(id==="helpers") button.title=words("點一下看夥伴示範，再點一次可換人。","Follow a host to their activity. Select again to meet the next host.");
    const mark=document.createElement("span");
    mark.setAttribute("aria-hidden","true");mark.textContent=icon;
    button.append(mark,document.createTextNode(words(...label)));bar.append(button);
  }
  const status=document.createElement("span");
  status.className="sr-only";status.setAttribute("role","status");bar.append(status);
  view.closest(".directory-map-canvas").append(bar);

  const cloud=document.createElement("div");
  cloud.className="campus-speech";cloud.hidden=true;
  cloud.setAttribute("aria-hidden","true");
  const speaker=document.createElement("strong"),text=document.createElement("span");
  cloud.append(speaker,text);view.append(cloud);
  const projected=new Vector3();
  const studentName=words("康橋學生","KCIS student");
  let focused=null,manual=null,last=null,index=-1,helperIndex=-1,timer=0,following=false;
  function clear() {
    clearTimeout(timer);
    manual=null;last=null;focused=null;following=false;
    cloud.hidden=true;status.textContent="";
  }
  function say(root,height,name,lines,kind) {
    clearTimeout(timer);
    manual={root,height,name,lines,kind};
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
  function findStudent() {
    clear();
    index=(index+1)%population.students.length;
    focused=population.students[index];
    const position=focused.root.position.clone();
    if(focused.exchange) position.lerp(focused.exchange.guide.root.position,.43);
    frame(position,25,22,{exchange:focused.exchange});
    status.textContent=words("找到一位康橋學生。","You found a KCIS student.");
    if(canAnimate()) following=true;
    else greetStudent(focused.id);
  }
  function followPoint(target) {
    if(!following) return false;
    target.copy(focused.root.position);
    if(focused.exchange) target.lerp(focused.exchange.guide.root.position,.44);
    if(focused.station) target.lerp(focused.station.position,.38);
    target.y+=2.5;
    return true;
  }
  function greetStudent(id) {
    const student=population.students.find(s=>s.id===id);
    if(!student) return;
    clear();focused=student;
    say(student.root,4.53,studentName,student.watching?.spec.audience || ["嗨！一起逛家庭日吧！","Hi! Come explore Family Day with me!"],"student");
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
    say(helper.root,4.85,words(...helper.spec.name),lines,"helper");
    manual.helper=helper;
  }
  bar.addEventListener("click",event=>{
    const id=event.target.closest("[data-campus-action]")?.dataset.campusAction;
    if(!id) return;
    // 從頁面下方操作時，讓取景後的人物和頭頂對話一起回到螢幕內。
    if(!bar.closest("dialog[open]") && view.getBoundingClientRect().top < -24) {
      bar.scrollIntoView({block:"end",behavior:"instant"});
    }
    if(id==="students") findStudent();
    else if(id==="helpers") {
      helperIndex=(helperIndex+1)%population.helpers.length;
      meetHelper(population.helpers[helperIndex].id,true);
    } else playToy(id,true);
  },{signal});

  function position(root,height,bounds) {
    projected.copy(root.position);projected.y+=height;projected.project(camera);
    const x=(projected.x+1)*bounds.width/2,y=(1-projected.y)*bounds.height/2;
    if(Math.abs(projected.z)>=1 || x<12 || y<8 || x>bounds.width-12 || y>bounds.height-12) return null;
    return {x,y};
  }
  function social(e) {
    const reply=e.age>=2.6;
    return reply ? {root:e.guide.root,height:6.5,partner:e.student.root,partnerHeight:3.5,name:words(...cast[e.guide.id].name),lines:e.lines.reply,kind:e.guide.id}
      : {root:e.student.root,height:4.55,partner:e.guide.root,partnerHeight:5.15,name:studentName,lines:e.lines.call,kind:"student"};
  }
  function demoSpeech(helper) {
    if (helper.audience && helper.workAge>2.65) {
      return {root:helper.audience.root,height:4.55,name:studentName,lines:helper.spec.audience,kind:"student",partner:helper.root,partnerHeight:3.7};
    }
    return {root:helper.root,height:4.85,name:words(...helper.spec.name),lines:helper.spec.work,kind:"helper",
      partner:helper.audience?.root,partnerHeight:3.5};
  }
  function project(bounds,obstacles) {
    let speech=manual;
    if (manual?.helper && manual.helper.workAge!==null) speech=demoSpeech(manual.helper);
    if (!speech && focused?.station && focused.workAge!==null && canAnimate()) speech=demoSpeech(focused);
    let point=speech && position(speech.root,speech.height,bounds);
    if(!speech && canAnimate()) {
      const nearby=population.students.map(s=>s.exchange).filter(Boolean);
      const exchanges=[...new Set([focused?.exchange,last,...nearby])];
      for(const e of exchanges) {
        if(!e || e.student.exchange!==e) continue;
        const candidate=social(e), p=position(candidate.root,candidate.height,bounds);
        if(!p) continue;
        speech=candidate;point=p;last=e;break;
      }
      if (!speech) for (const helper of population.helpers) {
        if (helper.workAge===null) continue;
        const candidate=demoSpeech(helper), p=position(candidate.root,candidate.height,bounds);
        if (p) { speech=candidate;point=p;break; }
      }
    }
    if(!point || !speech || !view.isConnected) {cloud.hidden=true;return;}
    const line=words(...speech.lines);
    if(text.textContent!==line) text.textContent=line;
    if(speaker.textContent!==speech.name) speaker.textContent=speech.name;
    cloud.dataset.speaker=speech.kind;cloud.hidden=false;
    const w=cloud.offsetWidth,h=cloud.offsetHeight;
    const reserve=obstacles.slice();
    if(speech.partner) {
      const p=position(speech.partner,speech.partnerHeight,bounds);
      if(p) {
        const r=Math.max(11,bounds.width*camera.zoom/(camera.right-camera.left)*1.05);
        reserve.push({left:p.x-r,right:p.x+r,top:p.y-r,bottom:p.y+r});
      }
    }
    const clampLeft=value=>Math.max(4,Math.min(value,bounds.width-w-4));
    const candidates=[point.x-w/2,point.x-w+14,point.x-14].map(clampLeft);
    let x,top,below;
    // 先在頭頂往左右讓位，避開另一位說話者的臉以及地圖工具列。
    for(const flip of [false,true]) {
      const y=flip ? point.y+12 : point.y-h-9;
      if(y<3 || y+h>bounds.height-3) continue;
      x=candidates.find(left=>!reserve.some(b=>left<b.right && left+w>b.left && y<b.bottom && y+h>b.top));
      if(x!==undefined) {top=y;below=flip;break;}
    }
    if(top===undefined) {cloud.hidden=true;return;}
    cloud.dataset.below=String(below);
    cloud.style.setProperty("--tail",Math.round(Math.max(10,Math.min(w-12,point.x-x)))+"px");
    cloud.style.transform="translate("+Math.round(x)+"px,"+Math.round(top)+"px)";
  }
  function setVisible(value) {
    bar.hidden=!value;
    if(!value) clear();
  }
  signal.addEventListener("abort",()=>{clear();bar.remove();cloud.remove();},{once:true});
  return {project,setVisible,playToy,greetStudent,meetHelper,clear,followPoint,followExchange(){return following ? focused?.exchange : null;},stopFollowing(){following=false;}};
}
