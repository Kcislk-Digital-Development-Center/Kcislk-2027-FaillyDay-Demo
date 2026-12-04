import { Group, LatheGeometry, Matrix4, SplineCurve, Vector2, Vector3 } from "three";
import { catchChorusPose } from "./catch-chorus.js";
import { sorrySorryPose } from "./sorry-sorry.js";
import { createGongXiProps, gongXiPose } from "./gong-xi.js";
import { byeByeByePose } from "./bye-bye-bye.js";
import { principalColors } from "./principal-wardrobe.js";

const tau=2*Math.PI, up=new Vector3(0,1,0), direction=new Vector3();

function group(parent) {
  const result=new Group();
  parent.add(result);
  return result;
}

function link(mesh,start,end,radius) {
  const axis=direction.subVectors(end,start);
  mesh.position.copy(start).lerp(end,.5);
  mesh.scale.set(radius,axis.length()*.55,radius*.93);
  mesh.quaternion.setFromUnitVectors(up,axis.normalize());
}

export function makeArms(model,body,id,mascot) {
  const outfit=principalColors[id];
  const sleeve=mascot ? (id==="green" ? 0x739a66 : 0x62b3ba) : outfit.cloth;
  const palm=mascot ? (id==="green" ? 0x99b57e : 0x83cdcb) : outfit.skin;
  return [-1,1].map(side=>{
    const upper=model.oval(body,sleeve,0,0,0,1,1,1);
    const lower=model.oval(body,id==="elementary" ? palm : sleeve,0,0,0,1,1,1);
    const hand=group(body);
    model.oval(hand,palm,0,0,0,mascot ? .29 : .21,mascot ? .23 : .20,.19);
    const thumb=model.oval(hand,palm,side*.10,.07,.13,.095,.12,.085);
    let fingers;
    const shoulderHeight=mascot ? 1.87 : 2.01;
    const shoulder=new Vector3(side*(mascot ? 1.36 : .72),shoulderHeight,.12);
    const elbow=new Vector3();
    return (target,bentElbow,closedFist=false,point=0,spread=0,palmRoll=0,palmContact=0,shoulderLift=0,palmPitch=0)=>{
      shoulder.y=shoulderHeight+shoulderLift;
      if (bentElbow) elbow.copy(bentElbow);
      else {
        elbow.copy(shoulder).lerp(target,.49);
        elbow.x+=side*(mascot ? .23 : .28);
        elbow.y-=.11;
        elbow.z+=.14;
      }
      link(upper,shoulder,elbow,mascot ? .20 : .235);
      link(lower,elbow,target,mascot ? .17 : .20);
      hand.position.copy(target);
      hand.rotation.set(palmPitch,-side*palmContact*1.05,palmRoll,"ZXY");
      const size=closedFist ? 1.20-.15*spread : 1;
      hand.scale.set(size,size,size*(1-.38*palmContact));
      thumb.visible=closedFist;
      if (!fingers && (point || spread)) {
        fingers=[.060,.057,.054,.050].map(radius=>model.oval(hand,palm,0,.10,0,radius,.16,radius));
      }
      if (fingers) fingers.forEach((finger,i)=>{
        const lift=i===0 ? Math.max(point,spread) : spread;
        finger.visible=lift>.06;
        const offset=i-1.5;
        finger.position.set(offset*.09*side,.10+(.16-.023*Math.abs(offset))*lift,.055+.19*point);
        finger.scale.y=(.155-.023*Math.abs(offset)+.075*point)*lift;
        finger.rotation.set(.75*point,0,-offset*.23*side*spread*(1-.8*palmContact));
      });
    };
  });
}

// 腳掌相對於站姿的橫移、抬高、前伸。屈膝與交叉時，兩隻鞋仍各自接在小腿上。
function makeDanceLegs(model,body,id,mascot) {
  const legs=group(body);
  const elementary=id==="elementary";
  const spacing=mascot ? .78 : elementary ? .32 : .43;
  const outfit=principalColors[id], jacket=outfit?.lower, shoeColor=outfit?.shoes;
  const setFeet=[-1,1].map(sign=>{
    const hip=new Vector3(sign*spacing,1.17,0);
    const knee=new Vector3(), heel=new Vector3();
    const color=mascot ? (id==="green" ? 0x729661 : 0x5da9b1) : shoeColor;
    const upper=model.oval(legs,mascot ? color : jacket,0,0,0,1,1,1);
    const lower=model.oval(legs,mascot ? color : elementary ? outfit.skin : jacket,0,0,0,1,1,1);
    const sole=model.oval(legs,color,0,0,0,mascot ? .42 : .26,.16,.34);
    return (foot,direction,profile,bodyHeight,groundInverse,kneeOut,heading)=>{
      if (profile) {
        // 側看時膝蓋、腳跟和鞋尖各有軌跡，勾腿那一拍的小腿才能接近水平。
        const [kneeHeight,kneeReach,ankleHeight,ankleReach,pitch]=profile;
        hip.y=mascot ? .56 : 1.17;
        knee.set(sign*spacing,kneeHeight-bodyHeight,kneeReach);
        heel.set(sign*spacing,ankleHeight-bodyHeight,ankleReach);
        sole.rotation.set(pitch,0,0);
        sole.scale.z=mascot ? .43 : .40;
      } else {
        const [offset,height,forward]=foot, out=direction*offset;
        hip.y=mascot && groundInverse ? .54 : 1.17;
        heel.set(sign*spacing+out*(mascot ? 1.6 : 1),.16+height,.16+forward);
        if (heading) heel.applyAxisAngle(up,heading);
        if (groundInverse) heel.applyMatrix4(groundInverse);
        knee.copy(hip).lerp(heel,.50);
        knee.z+=.11+height*.78;
        knee.x+=sign*(.06+(.12+kneeOut)*height);
        sole.rotation.set(-.28*height,sign*.12,-out*.24);
        sole.scale.z=.34;
      }
      upper.visible=lower.visible=!mascot || Boolean(profile || groundInverse);
      if (upper.visible) {
        link(upper,hip,knee,elementary ? .15 : mascot ? .17 : .23);
        link(lower,knee,heel,elementary ? .13 : mascot ? .145 : .18);
      }
      sole.position.copy(heel);
      if (profile) {
        sole.position.z+=.11*Math.cos(sole.rotation.x);
        sole.position.y-=.11*Math.sin(sole.rotation.x);
      }
    };
  });
  return (pose,mirror,bodyHeight,groundInverse,heading)=>setFeet.forEach((move,i)=>{
    const side=mirror ? 1-i : i;
    const foot=(elementary && pose.skirtFeet ? pose.skirtFeet : pose.feet)?.[side];
    move(foot,mirror ? -1 : 1,pose.profileLegs?.[side],bodyHeight,groundInverse,pose.kneeOut ?? 0,heading);
  });
}

// 原舞每格 80 毫秒。手肘、拳頭記錄高度與前伸量；兩腿分別記錄膝、踝和腳掌俯角。
// 靠鏡頭的同一腳伸跟、收腳、勾到身後，另一腳始終承重。
const profileFrames=[
  {lift:.29, fist:[3.63,.99], elbow:[2.19,.53], lead:[1.34,1.10,.76,-.36,.98], support:[.82,.30,.28,-.04,.44]},
  {lift:.16, fist:[3.53,1.01],elbow:[2.10,.54], lead:[.87,.85,.22,.47,-.12],  support:[.72,.24,.21,-.24,.20]},
  {lift:0,   fist:[2.80,1.98],elbow:[2.02,.43], lead:[.69,.82,.18,1.52,-.26], support:[.63,.10,.17,-.46,.04]},
  {lift:.07, fist:[2.84,1.93],elbow:[2.03,.45], lead:[.91,1.02,.21,.82,-.15], support:[.67,.12,.19,-.38,.10]},
  {lift:.22, fist:[3.27,1.39],elbow:[2.16,.54], lead:[1.29,1.18,.65,.15,.67], support:[.83,.19,.22,-.26,.23]},
  {lift:.41, fist:[3.95,.74], elbow:[2.38,.54], lead:[1.52,1.07,1.10,-.48,1.34], support:[.96,.25,.30,-.15,.45]}
];

function profileShuffle(phase) {
  const sample=phase*profileFrames.length;
  const index=Math.floor(sample);
  const from=profileFrames[index%profileFrames.length], to=profileFrames[(index+1)%profileFrames.length];
  const fraction=sample-index, ease=fraction*fraction*(3-2*fraction);
  const blend=(a,b)=>a+(b-a)*ease;
  const joint=key=>from[key].map((value,i)=>blend(value,to[key][i]));
  const [height,reach]=joint("fist"), [elbowHeight,elbowReach]=joint("elbow");
  return {
    turn:-Math.PI/2, lean:0, rise:blend(from.lift,to.lift), shift:0, stretch:1, gazeX:0,
    hands:[[-.85,height-.14,reach-.22],[1.02,height,reach]],
    elbows:[[-.90,elbowHeight-.09,elbowReach-.09],[1.01,elbowHeight,elbowReach]],
    profileLegs:[joint("support"),joint("lead")]
  };
}

export function favouritePose(action,phase) {
  if (action==="bye-bye-bye") return byeByeByePose(phase);
  if (action==="gong-xi") return gongXiPose(phase);
  if (action==="sorry-sorry") return sorrySorryPose(phase);
  if (action==="catch-catch") return catchChorusPose(phase);
  if (action==="heel-pump") return profileShuffle(phase);
  const a=tau*phase, swing=Math.sin(a), weight=Math.cos(a), bounce=Math.abs(swing);
  const step=[-1,1].map(sign=>Math.max(0,sign*weight));
  if (action==="wide-bounce") {
    // a2fc35：寬站姿、雙肘彎曲，腳掌貼地而肩膀和膝蓋左右彈動。
    const dip=(1-Math.cos(2*a))/2;
    return {turn:.14*swing,lean:-.14*swing,rise:0,shift:.25*swing,stretch:.87+.15*(1-dip),gazeX:.40*swing,
      hands:[[-1.00+.12*swing,2.18+.34*dip,.83],[1.00+.12*swing,2.18+.34*dip,.83]],
      elbows:[[-1.35,1.50,.52],[1.35,1.50,.52]],
      feet:[-1,1].map(sign=>[sign*(.49+.08*dip)-.20*swing,.048*Math.max(0,sign*swing),.18])};
  }
  if (action==="v-hop") {
    // 7306a1：雙拳保持高 V，空中換膝，落地時腳踝交叉。
    return {turn:.10+.20*swing,lean:.115*weight,rise:.51*bounce,shift:.15*swing,stretch:.97+.07*bounce,gazeX:.35*swing,
      hands:[[-1.52+.14*weight,4.11+.20*swing,.38],[1.53+.14*weight,4.14-.20*swing,.40]],
      feet:step.map((lift,i)=>[(i===0 ? 1 : -1)*(.48*bounce-.12*lift),.15+.59*lift,.30-.44*bounce+.12*i])};
  }
  if (action==="cross-knee") {
    // 43d681：交臂時單膝提起，打開雙臂後用另一隻腳向外點地。
    const folded=Math.abs(weight)**1.4;
    return {turn:.20*swing,lean:-.14*weight,rise:.15*bounce,shift:.21*weight,stretch:1,gazeX:.48*swing,
      hands:[[-1.12+1.70*folded,2.05+.13*folded,1.03],[1.17-1.71*folded,1.98-.17*folded,1.18]],
      feet:step.map((lift,i)=>[(i===0 ? -1 : 1)*(.38*lift+.36*bounce),.78*lift,.69*lift+.37*bounce])};
  }
  return null;
}

// 海報上的吉祥物面向正前方。正側身時補出綠色公仔的圓背，把可見的眼睛與笑容轉到近側臉頰。
function mascotProfile(model,body,layer,id) {
  const green=id==="green", front=body.getObjectByName("mascot-shell");
  const near=body.getObjectByName("mascot-near-eye"), far=body.getObjectByName("mascot-far-eye");
  const eyeRest=near.position.clone(), mouth=body.getObjectByName("guide-mouth");
  let rounded;
  if (green) {
    const outline=[[0,.12],[.64,.21],[1.02,.38],[1.18,.62],[1.21,.95],[1.32,1.20],
      [1.45,1.47],[1.46,1.73],[1.37,2.03],[1.40,2.36],[1.34,2.65],[1.20,2.87],
      [1.12,3.10],[.91,3.29],[.65,3.51],[.34,3.61],[0,3.65]];
    const curve=new SplineCurve(outline.map(([r,y])=>new Vector2(r,y)));
    const shell=new LatheGeometry(curve.getPoints(42),28);
    const vertices=shell.getAttribute("position");
    for (let i=0;i<vertices.count;i++) {
      const x=vertices.getX(i), y=vertices.getY(i), z=vertices.getZ(i);
      const angle=Math.atan2(x,z), fade=Math.sin(Math.PI*(y-.12)/(3.65-.12));
      vertices.setY(i,y+.14*fade*Math.sin(2*angle+1.3*y));
      vertices.setZ(i,z*(1+.06*fade*Math.cos(3*angle-1.5*y))+.08*fade*Math.sin(2.2*y));
    }
    shell.computeVertexNormals();
    rounded=model.solid(layer,shell,0x81a674,0,0,-.20,1,1,.79);
    rounded.visible=false;
  }
  let shown=false;
  return active=>{
    if (shown===active) return;
    shown=active;
    if (rounded) { rounded.visible=active; front.visible=!active; }
    far.visible=!active;
    near.position.copy(eyeRest);
    if (active) near.position.set(green ? .86 : .81,eyeRest.y,green ? .71 : .79);
    near.rotation.y=active ? .96 : 0;
    mouth.rotation.y=active ? .82 : 0;
    mouth.position.x=active ? (green ? .80 : .82) : 0;
    mouth.position.z=active ? (green ? .23 : .10) : 0;
    mouth.scale.x=active ? .72 : 1;
  };
}

// 首頁即時公仔與底部圖集共用相同的手位、換腳與衣著。收起舞姿後恢復公仔原本的四肢。
export function createFavouriteDance(model,body,rig,id) {
  const mascot=!rig, layer=group(body);
  layer.visible=false;
  const arms=makeArms(model,layer,id,mascot), placeFeet=makeDanceLegs(model,layer,id,mascot);
  const setMascotProfile=mascot ? mascotProfile(model,body,layer,id) : null;
  const hands=[new Vector3(),new Vector3()], elbows=[new Vector3(),new Vector3()];
  const groundInverse=new Matrix4();
  let newYearProps;
  function target(vector,coords,mirror,profile) {
    const [x,y,z]=coords;
    const width=mascot ? (profile ? 1.70 : 1.24) : 1;
    return vector.set(x*(mirror ? -1 : 1)*width,mascot ? y*.88+.15 : y,mascot ? z+.30 : z);
  }
  function setActive(active) {
    if (layer.visible===active) return;
    layer.visible=active;
    if (rig) for (const limb of [rig.rightArm,rig.leftArm,...rig.legs]) limb.visible=!active;
    if (!active) {
      newYearProps?.(null);
      setMascotProfile?.(false);
      body.scale.set(1,1,1);
      if (rig?.head) rig.head.rotation.x=0;
      if (rig?.skirt) rig.skirt.rotation.z=0;
    }
  }
  function apply(pose,mirror=false) {
    const sign=mirror ? -1 : 1;
    const profile=Boolean(pose.profileLegs);
    const height=pose.rise+(profile ? (mascot ? .78 : .32) : 0);
    body.position.set(sign*pose.shift,height,0);
    const nod=pose.headPitch ?? 0;
    const turn=mascot ? (pose.mascotTurn ?? pose.turn) : pose.turn;
    body.rotation.set((pose.pitch ?? 0)+(mascot ? .70*nod : 0),sign*turn,sign*pose.lean,"YXZ");
    if (rig?.head) rig.head.rotation.x=nod;
    body.scale.set(1/Math.sqrt(pose.stretch),pose.stretch,1);
    setMascotProfile?.(profile);
    arms.forEach((move,i)=>{
      const side=mirror ? 1-i : i;
      const hand=target(hands[i],pose.hands[side],mirror,profile);
      if (mascot && pose.mascotHandDrop) hand.y-=pose.mascotHandDrop[side];
      const elbow=pose.elbows && target(elbows[i],pose.elbows[side],mirror,profile);
      if (mascot && elbow && pose.mascotElbowDrop) elbow.y-=pose.mascotElbowDrop;
      move(hand,elbow,profile || pose.clenched,pose.pointing?.[side],pose.spread?.[side],
        sign*(pose.palmRoll?.[side] ?? 0),pose.palmContact,pose.shoulderLift?.[side],pose.palmPitch?.[side]);
    });
    if (pose.newYear && !newYearProps) newYearProps=createGongXiProps(model,layer,body.parent,mascot);
    newYearProps?.(pose.newYear,hands);
    if (pose.plantedFeet) {
      // 寬站擺髖時腳掌留在舞台上；只反算角色自己的位移，首頁與圖集的縮放可各自不同。
      body.updateMatrix();
      groundInverse.copy(body.matrix).invert();
    }
    placeFeet(pose,mirror,height,pose.plantedFeet ? groundInverse : null,pose.pivotFeet ? sign*turn : 0);
    if (rig?.skirt) rig.skirt.rotation.z=sign*pose.lean*.36;
  }
  return {setActive,apply};
}
