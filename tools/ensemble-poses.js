import { Group, Vector3 } from "three";
import { createFavouriteDance, favouritePose, makeArms } from "../assets/family-guides/dance-poses.js?v=6";

const tau = 2*Math.PI;
const clamp = n => Math.max(0,Math.min(1,n));
const smooth = n => n*n*(3-2*n);

// 八拍手位：側踏掃手、打開、頭頂兩次拍點，再回到另一側。
const clapHands = [
  [0, [-1.10,1.54,.46], [1.16,1.63,.52]],
  [1, [.22,2.06,.89], [1.90,2.76,.66]],
  [2, [-1.87,2.82,.72], [-.25,2.17,.96]],
  [3, [-1.59,3.54,.55], [1.59,3.54,.55]],
  [4, [-.17,4.49,.35], [.17,4.49,.35]],
  [4.55, [-1.04,4.08,.45], [1.12,4.08,.45]],
  [5, [.02,4.44,.40], [.34,4.44,.40]],
  [5.65, [-1.39,3.62,.55], [1.51,3.80,.51]],
  [6.35, [-1.77,2.68,.63], [.68,2.30,.89]],
  [7.1, [-.70,1.75,.86], [1.36,1.78,.58]],
  [8, [-1.10,1.54,.46], [1.16,1.63,.52]]
];
function clapAt(beat) {
  const end=clapHands.findIndex(row=>row[0]>beat);
  const a=clapHands[end-1], b=clapHands[end];
  const t=smooth((beat-a[0])/(b[0]-a[0]));
  return [1,2].map(hand=>new Vector3().fromArray(a[hand]).lerp(new Vector3().fromArray(b[hand]),t));
}

function group(parent) {
  const result=new Group();
  parent.add(result);
  return result;
}

function makeMic(model,body) {
  const mic=group(body);
  const handle=model.solid(mic,model.disk,0x28787b,0,.28,0,.095,.58,.095);
  handle.rotation.z=.06;
  model.solid(mic,model.disk,0xffce6f,0,.52,0,.122,.14,.122);
  model.oval(mic,0x34494b,-.015,.73,0,.21,.242,.195);
  model.oval(mic,0xd1cfac,-.055,.82,.10,.12,.08,.09);
  return mic;
}

function makeNotes(model,body) {
  return [0x236f72,0xd2573c].map(color=>{
    const note=group(body);
    model.oval(note,color,0,0,0,.19,.129,.065).rotation.z=.30;
    model.solid(note,model.block,color,.13,.24,0,.077,.51,.064);
    model.solid(note,model.block,color,.24,.47,0,.28,.085,.064).rotation.z=-.32;
    return note;
  });
}

export function createEnsemblePose(model,body,rig,id,eyes,passGrip) {
  const mascot=!rig;
  if (rig) {
    rig.leftArm.visible=false;
    rig.rightArm.visible=false;
  }
  const dance=createFavouriteDance(model,body,rig,id);
  const gestures=group(body), arms=makeArms(model,gestures,id,mascot);
  const mike=makeMic(model,body), notes=makeNotes(model,body);
  const feet=rig ? [] : [-1,1].map(()=>model.oval(body,id==="green" ? 0x70955f : 0x5baeb2,0,.13,.26,.39,.18,.29));
  const lips=body.getObjectByName("guide-mouth");
  const point=(x,y,z=.60)=>new Vector3(mascot ? x*1.24 : x,mascot ? y*.88+.15 : y,mascot ? z+.30 : z);

  return (action,phase)=>{
    const beat=phase*8, a=phase*tau, pulse=Math.sin(beat*Math.PI), beatLift=Math.abs(pulse);
    const kick=action==="kick-step", clap=action==="step-clap", singing=action==="duet";
    let lean=0, turn=.03, tilt=0, rise=0, shift=0, stretch=1, gazeX=0, gazeY=0;
    let lift=0, extension=0, voice=0;
    const side=beat<4 ? -1 : 1;
    let hands;
    const favourite=favouritePose(action,phase);
    dance.setActive(Boolean(favourite));
    gestures.visible=!favourite;
    if (favourite) {
      dance.apply(favourite);
      mike.visible=false;
      notes.forEach(note=>{note.visible=false;});
      feet.forEach(foot=>{foot.visible=false;});
      lips.scale.y=1;
      for (const {pupil,rest,travelX,depthAt} of eyes) {
        const x=rest.x+favourite.gazeX*travelX;
        pupil.position.set(x,rest.y,depthAt ? depthAt(x,rest.y) : rest.z);
      }
      return;
    }
    if (rig) { rig.rightArm.visible=false; rig.leftArm.visible=false; }
    if (clap) {
      hands=clapAt(beat).map(v=>point(v.x,v.y,v.z));
      shift=.19*Math.sin(beat*Math.PI/2);
      lean=-.12*Math.sin(beat*Math.PI/2);
      turn=.22*Math.sin(a*2);
      rise=.16*beatLift;
      stretch=1+.035*pulse;
      gazeY=beat>=3 && beat<6 ? .78 : .10;
      gazeX=.55*Math.sin(beat*Math.PI/2);
    } else if (kick) {
      // 四拍完成提膝、側踢、收腳、落地，後四拍換腳。
      const step=beat%4;
      lift=Math.sin(Math.PI*clamp(step/3.5));
      extension=smooth(clamp(1-Math.abs(step-1.82)/.95));
      shift=-side*.28*lift;
      lean=side*.19*lift;
      turn=side*(.18+.16*lift);
      tilt=.09*lift;
      rise=.17*lift+.045*beatLift;
      gazeX=side*.55;
      hands=[point(-1.12,1.40,.60),point(1.12,1.40,.60)];
      hands[side<0 ? 1 : 0]=point(-side*(1.08+.32*lift),2.02+.53*lift,.83);
    } else if (singing) {
      // 前半圈唱、後半圈聽；兩名角色用同一段動畫輪流進句。
      voice=smooth(clamp(Math.min(phase/.04,(.5-phase)/.055)));
      turn=.34+.09*Math.sin(a*2);
      lean=.067*Math.sin(a*4);
      tilt=-.06*voice;
      rise=.095*beatLift;
      gazeX=.70;
      hands=[point(-1.27-.32*voice,1.80+.70*voice+.22*Math.sin(a*3),.65),
        point(.99-.53*voice,1.90+.58*voice,.81+.28*voice)];
    } else {
      turn=.40+.11*Math.cos(a*2);
      lean=.13*Math.sin(a*2-.3);
      rise=.09*(1-Math.cos(a*2))/2;
      stretch=1-.045*Math.cos(a*2);
      gazeX=.84;
      gazeY=.35-.48*Math.cos(a*2);
      hands=[point(-1.23,1.72+.29*Math.sin(a*2),.54),null];
    }

    body.position.set(shift,rise,0);
    body.rotation.set(tilt,turn,lean,"YXZ");
    body.scale.set(1/Math.sqrt(stretch),stretch,1);
    if (!hands[1]) {
      // 以同一個正交相機的圖格反算出握點，球由網頁單獨繪製，出手、接球都能對準。
      const grip=passGrip(phase,mascot);
      const world=new Vector3((grip.x-.5)*5.96,5.63-grip.y*5.96,1.17);
      body.updateWorldMatrix(true,false);
      hands[1]=body.worldToLocal(world).add(new Vector3(-.15,-.13,0));
    }
    arms.forEach((apply,i)=>apply(hands[i]));
    mike.visible=singing;
    if (singing) {
      mike.position.copy(hands[1]);
      mike.rotation.z=.30+.42*voice;
    }
    notes.forEach((note,i)=>{
      const t=(phase*4+i*.5)%1;
      note.visible=singing && voice>.18;
      note.position.set(-1.39-.63*t+.25*i,3.55+1.24*t,1.14);
      note.rotation.z=.18-.42*t;
      note.scale.setScalar((.55+.76*Math.sin(Math.PI*t))*voice);
    });
    lips.scale.y=singing ? 1+voice*(.33+.74*beatLift) : 1;
    for (const {pupil,rest,travelX,travelY,depthAt} of eyes) {
      const x=rest.x+gazeX*travelX, y=rest.y+gazeY*travelY;
      pupil.position.set(x,y,depthAt ? depthAt(x,y) : rest.z);
    }

    for (const [i,sign] of [-1,1].entries()) {
      const active=kick && sign===side;
      if (rig) {
        const leg=rig.legs[i];
        leg.visible=true;
        leg.rotation.x=active ? -.91*lift : clap ? sign*.32*pulse : 0;
        leg.rotation.z=active ? sign*(.22*lift+1.04*extension) : clap ? sign*.13*beatLift : 0;
      } else {
        const foot=feet[i];
        foot.visible=kick || clap;
        foot.position.set(sign*(.84+(active ? 1.42*extension : .16*beatLift)),.13+(active ? .62*lift+.28*extension : 0),.34);
        foot.rotation.z=active ? sign*.42*extension : 0;
      }
    }
    if (rig?.skirt) rig.skirt.rotation.z=kick ? side*.13*lift : lean*.36;
  };
}
