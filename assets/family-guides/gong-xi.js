import { Group } from "three";
import { posterInks as ink } from "./poster-inks.js";

// 舞台與圖集都以同一段音樂取樣。前三個八拍向前、向左、向右拜年。
const gestures = {
  greeting: { hands:[[-.12,1.93,1.20],[.11,1.99,1.07]], elbows:[[-.90,1.56,.65],[.90,1.56,.65]], open:[.53,.05] },
  pocket: { hands:[[.20,1.32,.90],[.64,1.34,.90]], elbows:[[-.62,1.24,.43],[.95,1.20,.42]], open:[.36,.32] },
  show: { hands:[[-.31,1.67,1.15],[.31,1.67,1.15]], elbows:[[-.82,1.39,.58],[.82,1.39,.58]], open:[.42,.42] },
  offer: { hands:[[-.56,1.80,1.75],[.09,1.80,1.75]], elbows:[[-.94,1.55,.90],[.70,1.52,.85]], open:[.66,.66] },
  rest: { hands:[[-.99,1.48,.59],[.99,1.48,.59]], elbows:[[-1.02,1.67,.32],[1.02,1.67,.32]], open:[.26,.26] },
  reach: { hands:[[-.65,1.68,.84],[1.43,2.01,.95]], elbows:[[-.93,1.42,.41],[1.06,1.64,.56]], open:[.27,.76] },
  ears: { hands:[[-1.20,3.22,.64],[1.20,3.22,.64]], elbows:[[-1.43,2.35,.55],[1.43,2.35,.55]], open:[.72,.72] }
};
const score = [
  [0,"greeting",0], [7.25,"greeting",0], [8.65,"greeting",-.60],
  [15.25,"greeting",-.60], [16.75,"greeting",.60], [23,"greeting",.60],
  [25,"pocket",.14], [27.5,"show",0], [29.7,"offer",-.14], [31.8,"offer",-.14],
  [34.2,"rest",0], [35.5,"rest",.16], [37.3,"reach",.42], [38.3,"reach",.42],
  [39.4,"ears",.10], [44.4,"ears",.08], [46.7,"greeting",0]
];
const mix = (a,b,t) => a + (b-a)*t;
function ease(time,start,end) {
  const t = Math.max(0,Math.min(1,(time-start)/(end-start)));
  return t*t*(3-2*t);
}

export function gongXiPose(phase) {
  // 附檔約 140 BPM，第一個強拍在 0.1 秒。每四拍完成一次拱手和點頭。
  const beat = Math.max(0,(Math.min(1,phase)*20.088163-.1)*140/60);
  let end=1;
  while (end<score.length-1 && beat>score[end][0]) end++;
  const [startBeat,fromName,fromTurn]=score[end-1], [endBeat,toName,toTurn]=score[end];
  const t=ease(beat,startBeat,endBeat), from=gestures[fromName], to=gestures[toName];
  const amount=name=>mix(Number(fromName===name),Number(toName===name),t);
  const gesturePoint=(part,i)=>from[part][i].map((v,k)=>mix(v,to[part][i][k],t));
  const greeting=amount("greeting"), ears=amount("ears"), turn=mix(fromTurn,toTurn,t);
  const bow=greeting*(1-Math.cos(beat*Math.PI/2))*.5;
  const hop=ears*Math.max(0,Math.sin((beat-39)*Math.PI));
  const stepBack=ease(beat,38.4,39.6)*(1-ease(beat,44.4,46.6));
  const hands=[gesturePoint("hands",0),gesturePoint("hands",1)];
  for (const hand of hands) { hand[1]+=.15*bow; hand[2]+=.32*bow; }
  const give=ease(beat,31.8,34);
  const mascotDrop=.28*greeting+.42*(amount("show")+amount("offer"))+.18*amount("pocket");
  return {
    hands, elbows:[gesturePoint("elbows",0),gesturePoint("elbows",1)],
    spread:[mix(from.open[0],to.open[0],t),mix(from.open[1],to.open[1],t)],
    clenched:true, palmRoll:[-.68*greeting-.28*ears,.54*greeting+.28*ears], palmContact:.56*greeting,
    turn, shift:.19*turn-.22*ears, pitch:.16*bow-.055*ears, lean:.045*turn+.075*ears,
    rise:.13*hop, stretch:1-.045*bow, gazeX:.64*turn+.27*ears,
    feet:[[-.06-.12*stepBack,.10*hop,.055-.22*stepBack],[.06-.08*stepBack,.12*hop,.055-.40*stepBack]], plantedFeet:true,
    mascotHandDrop:[mascotDrop,mascotDrop], mascotElbowDrop:.5*mascotDrop,
    newYear:beat<24 ? null : {
      packetSize:ease(beat,24.8,25.8)*(1-ease(beat,32.3,34.1)), give,
      standSize:ease(beat,34.2,35.5)*(1-ease(beat,44.9,46.6)),
      pop:(beat-39)/.93
    }
  };
}

// 紅包跟著雙手遞出。鞭炮架放在角色的站位旁，角色退步摀耳時仍留在原地。
export function createGongXiProps(model,limbs,anchor,mascot) {
  const {solid,oval,block,disk}=model;
  const packet=new Group(), stand=new Group();
  packet.name="gift-envelope"; stand.name="firecracker-stand";
  limbs.add(packet); anchor.add(stand);
  solid(packet,block,0xc83527,0,0,0,.76,.94,.105);
  for (const side of [-1,1]) {
    solid(packet,block,ink.gold,side*.167,.289,.061,.39,.047,.016).rotation.z=side*.41;
  }
  solid(packet,block,0xf8c349,0,-.04,.065,.24,.24,.02).rotation.z=Math.PI/4;
  oval(packet,0xa93023,0,-.04,.083,.048,.048,.009);
  stand.position.set(mascot ? 2.04 : 1.72,0,.58);
  solid(stand,disk,ink.brown,.36,1.85,0,.052,3.56,.052);
  oval(stand,ink.brown,.36,.09,0,.30,.085,.22);
  solid(stand,block,ink.brown,.14,3.64,0,.55,.085,.085);
  solid(stand,disk,ink.gold,0,2.43,.02,.027,2.42,.027);
  const crackers=Array.from({length:6},(_,i)=>{
    const shell=new Group(), side=i%2 ? 1 : -1;
    stand.add(shell);
    shell.position.set(side*.12,1.4+i*.36,.065);
    shell.rotation.z=side*.52;
    solid(shell,disk,i%2 ? ink.coral : 0xb83224,0,0,0,.12,.42,.12);
    for (const y of [-.15,.15]) solid(shell,disk,0xffce65,0,y,0,.125,.055,.125);
    return shell;
  });
  const sparks=Array.from({length:6},(_,i)=>{
    const angle=i*Math.PI/3+.21;
    const mesh=solid(stand,block,i%2 ? 0xf2a72a : 0xffce55,0,0,.16);
    mesh.rotation.z=angle-Math.PI/2;
    return {mesh,x:Math.cos(angle),y:Math.sin(angle)};
  });
  return (cue,hands)=>{
    packet.visible=Boolean(cue?.packetSize);
    if (packet.visible) {
      packet.position.copy(hands[0]).lerp(hands[1],.5);
      packet.position.x-=.43*cue.give;
      packet.position.y+=.10+.16*Math.sin(Math.PI*cue.give);
      packet.position.z+=.19+.65*cue.give;
      packet.rotation.z=.09+.28*cue.give;
      packet.scale.setScalar(cue.packetSize);
    }
    stand.visible=Boolean(cue?.standSize);
    if (!stand.visible) return;
    stand.scale.setScalar(cue.standSize);
    const burst=Math.floor(cue.pop), source=crackers[burst], fraction=cue.pop-burst;
    crackers.forEach((shell,i)=>{shell.visible=i>burst;});
    const reach=.15+.45*fraction, glow=Math.sin(Math.PI*fraction);
    for (const {mesh,x,y} of sparks) {
      mesh.visible=Boolean(source);
      if (!source) continue;
      mesh.position.set(source.position.x+x*reach,source.position.y+y*reach,.19);
      mesh.scale.set(.076*glow,(.12+.14*glow)*glow,.035);
    }
  };
}
