import { Group, Vector3 } from "three";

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
  const sleeve=mascot ? (id==="green" ? 0x739a66 : 0x62b3ba) : (id==="elementary" ? 0x575965 : 0x2d4059);
  const palm=mascot ? (id==="green" ? 0x99b57e : 0x83cdcb) : model.skin;
  return [-1,1].map(side=>{
    const upper=model.oval(body,sleeve,0,0,0,1,1,1);
    const lower=model.oval(body,sleeve,0,0,0,1,1,1);
    const hand=model.oval(body,palm,0,0,0,mascot ? .29 : .21,mascot ? .23 : .20,.19);
    const shoulder=new Vector3(side*(mascot ? 1.36 : .72),mascot ? 1.87 : 2.01,.12);
    const elbow=new Vector3();
    return (target,bentElbow)=>{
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
    };
  });
}

// 腳掌相對於站姿的橫移、抬高、前伸。屈膝與交叉時，兩隻鞋仍各自接在小腿上。
function makeDanceLegs(model,body,id,mascot) {
  const legs=group(body);
  const elementary=id==="elementary";
  const spacing=mascot ? .78 : elementary ? .32 : .43;
  const jacket=0x2d4059, shoeColor=elementary ? 0x2d3036 : 0x49382f;
  const setFeet=[-1,1].map(sign=>{
    const hip=new Vector3(sign*spacing,1.17,0);
    const knee=new Vector3(), heel=new Vector3();
    const upper=mascot ? null : model.oval(legs,jacket,0,0,0,1,1,1);
    const lower=mascot ? null : model.oval(legs,elementary ? model.skin : jacket,0,0,0,1,1,1);
    const color=mascot ? (id==="green" ? 0x729661 : 0x5da9b1) : shoeColor;
    const sole=model.oval(legs,color,0,0,0,mascot ? .42 : .26,.16,.34);
    return ([offset,height,forward],direction)=>{
      const out=direction*offset;
      heel.set(sign*spacing+out*(mascot ? 1.6 : 1),.16+height,.16+forward);
      if (upper) {
        knee.copy(hip).lerp(heel,.50);
        knee.z+=.11+height*.78;
        knee.x+=sign*(.06+.12*height);
        link(upper,hip,knee,elementary ? .15 : .23);
        link(lower,knee,heel,elementary ? .13 : .18);
      }
      sole.position.copy(heel);
      sole.rotation.set(-.28*height,sign*.12,-out*.24);
    };
  });
  return (feet,mirror)=>setFeet.forEach((move,i)=>move(feet[mirror ? 1-i : i],mirror ? -1 : 1));
}

export function favouritePose(action,phase) {
  const a=tau*phase, swing=Math.sin(a), weight=Math.cos(a), bounce=Math.abs(swing);
  const step=[-1,1].map(sign=>Math.max(0,sign*weight));
  if (action==="heel-pump") {
    // de598e：身體轉側，手從臉旁往前推，後腳收起再換腳。
    const push=(1-weight)/2;
    return {turn:-.70+.15*swing,lean:.12+.09*swing,rise:.20*bounce,shift:.19*swing,stretch:1, gazeX:-.65,
      hands:[[-1.11-.76*push,2.97-.57*push,.95],[.76-.48*push,2.62+.19*weight,1.0]],
      feet:step.map((lift,i)=>[(i===0 ? 1 : -1)*(.27*lift-.14),.65*lift,.56-.98*lift])};
  }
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

// 首頁即時公仔與底部圖集共用相同的手位、換腳與衣著。收起舞姿後恢復公仔原本的四肢。
export function createFavouriteDance(model,body,rig,id) {
  const mascot=!rig, layer=group(body);
  layer.visible=false;
  const arms=makeArms(model,layer,id,mascot), placeFeet=makeDanceLegs(model,layer,id,mascot);
  const hands=[new Vector3(),new Vector3()], elbows=[new Vector3(),new Vector3()];
  function target(vector,coords,mirror) {
    const [x,y,z]=coords;
    return vector.set(x*(mirror ? -1 : 1)*(mascot ? 1.24 : 1),mascot ? y*.88+.15 : y,mascot ? z+.30 : z);
  }
  function setActive(active) {
    if (layer.visible===active) return;
    layer.visible=active;
    if (rig) for (const limb of [rig.rightArm,rig.leftArm,...rig.legs]) limb.visible=!active;
    if (!active) {
      body.scale.set(1,1,1);
      if (rig?.skirt) rig.skirt.rotation.z=0;
    }
  }
  function apply(pose,mirror=false) {
    const sign=mirror ? -1 : 1;
    body.position.set(sign*pose.shift,pose.rise,0);
    body.rotation.set(0,sign*pose.turn,sign*pose.lean,"YXZ");
    body.scale.set(1/Math.sqrt(pose.stretch),pose.stretch,1);
    arms.forEach((move,i)=>{
      const side=mirror ? 1-i : i;
      move(target(hands[i],pose.hands[side],mirror),pose.elbows && target(elbows[i],pose.elbows[side],mirror));
    });
    placeFeet(pose.feet,mirror);
    if (rig?.skirt) rig.skirt.rotation.z=sign*pose.lean*.36;
  }
  return {setActive,apply};
}
