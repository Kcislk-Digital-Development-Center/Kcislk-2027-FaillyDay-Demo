import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh,
  MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry, Vector3
} from "three";
import { createPerformers, fairHosts } from "./fair-performers.js?v=1";

// 四條步道路線經過燈謎架、跑道、點心攤和印章桌。座標沿用場域圖的百分比。
const walks = [
  { id:"notebook", outfit:"skirt", hair:"bob", bag:0x258c90, start:.04, speed:2.0, path:[[37.6,28.3],[36.1,27.5],[35.9,30.5],[38.8,32.4],[40.2,29.2]] },
  { id:"satchel", outfit:"trousers", hair:"crop", bag:0xc65b41, start:.38, speed:2.35, path:[[78.7,14.2],[80.0,16.2],[82.7,19.0],[85.1,17.3],[83.0,14.1]] },
  { id:"ribbon", outfit:"skirt", hair:"pony", bag:0xe4ac37, start:.15, speed:2.15, path:[[57.9,67.3],[56.1,65.4],[55.2,62.5],[57.2,61.7],[58.0,64.0]] },
  { id:"backpack", outfit:"trousers", hair:"sweep", bag:0x417e69, start:.69, speed:2.25, path:[[49.0,41.2],[48.0,39.0],[47.6,35.6],[49.2,36.4],[50.1,39.6]] }
];

const encounters = {
  elementary: { gesture:"bow", call:["思玎校長好！","Good morning, Principal Sding!"], reply:["早安！今天想去哪一攤？","Good morning! Which stall will you visit first?"] },
  secondary: { gesture:"bow", call:["智源校長好！","Good morning, Principal Chih-Yuan!"], reply:["早安！祝你玩得開心！","Good morning! Enjoy Family Day!"] },
  green: { gesture:"five", call:["一起擊個掌！","High five!"], reply:["啪！新年快樂！","High five! Happy New Year!"] },
  aqua: { gesture:"hop", call:["要一起跳兩下嗎？","Shall we hop together?"], reply:["一、二！跟上囉！","One, two! Hop with me!"] }
};
const reach = 6.7, release = 8.6, exchangeLength = 5.4;
const available = new Set(["going","returning","waiting","parked"]);
const skinTones = [0xefba95,0xdba886,0xc99270,0xf1c39c];
const hairTones = [0x392e31,0x2d2c30,0x49342f,0x382d29];

function joint(parent,x=0,y=0,z=0) {
  const pivot=new Object3D();
  pivot.position.set(x,y,z);
  parent.add(pivot);
  return pivot;
}

// 同一批關節可穿校服、工作圍裙或攤主背心，所有人物共用幾何繪圖批次。
function createOutfit(root,spec,index,part) {
  const body=joint(root), head=joint(body,0,3.12,0);
  const skin=skinTones[index%skinTones.length], hair=hairTones[index%hairTones.length], grey=0x495365, white=0xfffcf0;
  const oval=(p,color,x,y,z,w,h,d)=>part("oval",p,color,x,y,z,w,h,d);
  const box=(p,color,x,y,z,w,h,d)=>part("box",p,color,x,y,z,w,h,d);
  oval(head,skin,0,.22,.04,.73,.79,.63);
  oval(head,hair,0,.65,-.06,.76,.50,.65);
  oval(head,hair,-.20,.68,.44,.55,.19,.22).rotation.z=.25;
  for(const side of [-1,1]) {
    oval(head,skin,side*.68,.17,0,.13,.20,.14);
    oval(head,0x332d32,side*.265,.25,.625,.076,.10,.048);
    oval(head,0xfff6e6,side*.265-.013,.277,.661,.021,.026,.013);
  }
  oval(head,skin,0,.07,.64,.09,.085,.07);
  oval(head,0x9f5348,0,-.095,.604,.105,.034,.022);
  if(spec.hair==="bob" || spec.hair==="pony") {
    oval(head,hair,0,.19,-.43,.74,.66,.31);
    for(const side of [-1,1]) oval(head,hair,side*.63,.23,.08,.14,.53,.38);
    if(spec.hair==="pony") {
      oval(head,spec.bag,0,.40,-.63,.24,.19,.15);
      oval(head,hair,0,.02,-.76,.31,.53,.32);
    }
  } else {
    const fringe=oval(head,hair,.41,.62,.34,.32,.23,.28);
    if(spec.hair==="sweep") {
      fringe.position.set(.18,.64,.47);fringe.scale.set(.58,.18,.24);fringe.rotation.z=-.39;
    } else fringe.rotation.z=-.14;
  }

  oval(body,white,0,2.22,.025,.66,.84,.44);
  part("cone",body,white,0,1.95,.01,.58,.62,.39);
  if (spec.toy==="garden") {
    part("cone",head,0xd6af60,0,.92,-.02,.97,.13,.81);
    oval(head,0xe6c97a,0,1.01,-.02,.60,.29,.54);
    box(body,spec.bag,0,2.12,.40,.97,1.03,.12);
    for (const side of [-1,1]) box(body,spec.bag,side*.37,2.72,.31,.11,.49,.12).rotation.z=side*.17;
    box(body,0xa6bb77,0,1.94,.48,.48,.27,.07);
  } else if (spec.toy==="rings") {
    oval(head,spec.bag,0,.84,-.03,.77,.31,.65);
    oval(head,0xedaf57,0,.80,.48,.70,.09,.46);
    for (const side of [-1,1]) {
      box(body,spec.bag,side*.30,2.25,.35,.43,.91,.17).rotation.z=side*.10;
      box(body,0xffd783,side*.30,2.05,.46,.34,.085,.04);
    }
  } else {
    for(const side of [-1,1]) box(body,0xf1eee5,side*.15,2.79,.385,.28,.24,.10).rotation.z=side*.55;
    box(body,0xa32841,0,2.39,.455,.18,.68,.07);
    box(body,0xdca649,0,2.36,.497,.18,.043,.02).rotation.z=.34;
    box(body,0xa32841,0,2.75,.43,.17,.15,.09).rotation.z=.77;
    box(body,0xe9e4d5,.38,2.38,.375,.27,.24,.08);
    oval(body,0x863b7b,.38,2.43,.427,.083,.066,.023);
    oval(body,0x00979a,.38,2.36,.427,.069,.035,.02);
    if (spec.toy==="drum") {
      part("cone",head,spec.bag,0,.65,-.02,.76,.15,.66);
      box(body,spec.bag,0,2.34,.50,.19,1.30,.07).rotation.z=-.68;
    } else {
      box(body,spec.bag,0,2.26,-.485,.77,.78,.31);
      for(const side of [-1,1]) box(body,spec.bag,side*.49,2.56,.197,.074,.57,.077).rotation.z=-side*.16;
    }
  }

  const skirt=spec.outfit==="skirt";
  if(skirt) {
    part("skirt",body,grey,0,1.43,.01,.73,.78,.52);
    for(const side of [-1,1]) box(body,0x374452,side*.31,1.40,.405,.045,.51,.035).rotation.z=-side*.1;
  } else {
    box(body,grey,0,1.61,0,.98,.37,.59);
    box(body,0x3b3940,0,1.75,.026,1.00,.10,.61);
    box(body,0xbbaa7c,0,1.75,.35,.13,.095,.035);
  }
  const arms=[],legs=[];
  for(const side of [-1,1]) {
    const arm=joint(body,side*.575,2.66,0);
    oval(arm,white,side*.075,-.22,.01,.22,.32,.24);
    oval(arm,skin,side*.12,-.57,.055,.137,.28,.15);
    oval(arm,skin,side*.13,-.80,.067,.155,.17,.16);
    arms.push(arm);
    const leg=joint(body,side*.262,1.49,0);
    oval(leg,skirt ? 0x41474d : grey,0,-.63,0,.215,.73,.236);
    oval(leg,0x302e31,0,-1.30,.117,.23,.16,.35);
    legs.push(leg);
  }
  return {body,head,legs,arms};
}

export function createCampusStudents(size,guides,toys) {
  const group=new Group(), students=[], helpers=[];
  const shapes={oval:new SphereGeometry(1,12,9),box:new BoxGeometry(1,1,1),
    cone:new CylinderGeometry(.77,1,1,12),skirt:new CylinderGeometry(.65,1,1,12)};
  const parts=new Map(Object.keys(shapes).map(key=>[key,[]]));
  const tint=new Color(), material=new MeshLambertMaterial({color:0xffffff});
  const pickShape=new SphereGeometry(1,8,7), pickMaterial=new MeshBasicMaterial({visible:false});
  const shadowShape=new CylinderGeometry(1,1,.025,20);
  const shadowInk=new MeshBasicMaterial({color:0x655b45,transparent:true,opacity:.21,depthWrite:false});
  const direction=new Vector3();
  function part(type,parent,color,x,y,z,w,h,d) {
    const pivot=joint(parent,x,y,z);
    pivot.scale.set(w,h,d);
    parts.get(type).push({pivot,color});
    return pivot;
  }
  for(const [i,spec] of [...walks,...(toys ? fairHosts : [])].entries()) {
    const root=new Group();
    root.userData[spec.toy ? "helperId" : "studentId"]=spec.id;
    group.add(root);
    const shadow=new Mesh(shadowShape,shadowInk);
    shadow.scale.set(.83,1,.55);shadow.position.y=.014;root.add(shadow);
    const rig=createOutfit(root,spec,i,part);
    const collider=new Mesh(pickShape,pickMaterial);
    collider.position.y=2.28;
    collider.scale.set(1.03,2.23,.82);
    root.add(collider);
    const path=new CatmullRomCurve3(spec.path.map(([u,v])=>new Vector3((u/100-.5)*size.width,.24,(v/100-.5)*size.depth)),true);
    path.getPointAt(spec.start,root.position);
    path.getTangentAt(spec.start,direction);
    root.rotation.y=Math.atan2(direction.x,direction.z);
    const person={id:spec.id,root,rig,collider,path,speed:spec.speed,length:path.getLength(),progress:spec.start,stride:i*1.6};
    if (spec.toy) helpers.push({...person,spec,station:toys.sites[spec.toy],workAge:null,audience:null,requested:false});
    else students.push({...person,cooldown:0,lastGuide:null,exchange:null,watching:null,detour:new Vector3()});
  }
  const performers=createPerformers(helpers,students,toys);
  const batches=[...parts].map(([name,instances])=>{
    const mesh=new InstancedMesh(shapes[name],material,instances.length);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled=false;
    instances.forEach(({color},i)=>mesh.setColorAt(i,tint.setHex(color)));
    group.add(mesh);
    return {mesh,instances};
  });

  function finish(student) {
    const exchange=student.exchange;
    if(!exchange) return;
    if(exchange.guide.studentEncounter===exchange) exchange.guide.studentEncounter=null;
    student.detour.copy(student.root.position).sub(exchange.origin);
    student.lastGuide=exchange.guide;
    student.cooldown=10;
    student.exchange=null;
  }
  function interrupt(guideId) {
    for(const s of students) if(s.exchange && (!guideId || s.exchange.guide.id===guideId)) finish(s);
    if (!guideId) performers.clearAudience();
  }
  function meet(student) {
    const origin=student.root.position;
    let nearest=null, best=reach*reach;
    for(const guide of guides) {
      if(guide===student.lastGuide || guide.studentEncounter || !available.has(guide.phase)) continue;
      if(Math.abs(guide.root.position.y-origin.y)>1.5) continue;
      const d=origin.distanceToSquared(guide.root.position);
      if(d<best && d>2.15*2.15) {nearest=guide;best=d;}
    }
    if(!nearest) return;
    const originAtMeeting=origin.clone(), toward=nearest.root.position.clone().sub(origin).setY(0);
    const comfort=nearest.id==="green" ? 2.65 : 3.9;
    const target=origin.clone().addScaledVector(toward.normalize(),Math.max(0,Math.sqrt(best)-comfort));
    const exchange={student,guide:nearest,lines:encounters[nearest.id],age:0,origin:originAtMeeting,target};
    student.exchange=nearest.studentEncounter=exchange;
  }
  function pose(student,delta) {
    const {body,head,arms,legs}=student.rig;
    const e=student.exchange, wave=e?.lines.gesture==="five", hop=e?.lines.gesture==="hop";
    const watching=student.watching;
    const gait=watching ? 0 : e ? (e.age<1.15 ? Math.sin(e.age*6)*Math.sin(Math.PI*e.age/1.15) : 0) : Math.sin(student.stride);
    const beat=e ? Math.max(0,Math.sin((e.age-.15)*Math.PI*1.03)) : 0;
    const responding=e && e.age>2.6;
    if(e) direction.subVectors(e.guide.root.position,student.root.position);
    else if (watching) direction.subVectors(watching.root.position,student.root.position);
    else student.path.getTangentAt(student.progress,direction);
    const heading=Math.atan2(direction.x,direction.z);
    const turn=MathUtils.euclideanModulo(heading-student.root.rotation.y+Math.PI,2*Math.PI)-Math.PI;
    student.root.rotation.y+=turn*(1-Math.exp(-delta*8));
    body.position.y=.04+Math.abs(gait)*.12+(hop && responding ? beat*.46 : 0);
    body.rotation.x=e?.lines.gesture==="bow" && !responding ? beat*.15 : 0;
    head.rotation.x=e?.lines.gesture==="bow" && !responding ? beat*.22 : 0;
    legs[0].rotation.x=gait*.47; legs[1].rotation.x=-gait*.47;
    arms[0].rotation.x=wave ? -1.55-beat*.35 : -gait*.44;
    arms[0].rotation.z=wave ? -.72 : -.12;
    arms[1].rotation.x=hop ? -.36-beat*.55 : gait*.44;
    arms[1].rotation.z=hop ? .58 : .12;
    if (watching) {
      const clap=Math.abs(Math.sin(watching.workAge*5))*.35;
      arms[0].rotation.set(-.90,0,.40+clap);arms[1].rotation.set(-.90,0,-.40-clap);
    }
  }
  function update(delta) {
    performers.update(delta);
    for(const student of students) {
      if(delta>0) {
        if(student.exchange) {
          const e=student.exchange;
          e.age+=delta;
          student.root.position.lerpVectors(e.origin,e.target,MathUtils.smoothstep(e.age,0,1.15));
          if(e.age>=exchangeLength || !available.has(e.guide.phase) ||
            e.guide.root.position.distanceToSquared(student.root.position)>release*release) finish(student);
        } else if (!student.watching) {
          student.progress=(student.progress+delta*student.speed/student.length)%1;
          student.path.getPointAt(student.progress,student.root.position);
          student.detour.multiplyScalar(Math.exp(-delta*3.3));
          student.root.position.add(student.detour);
          student.stride+=delta*student.speed*2.8;
          student.cooldown=Math.max(0,student.cooldown-delta);
          if(student.lastGuide && student.root.position.distanceToSquared(student.lastGuide.root.position)>release*release) student.lastGuide=null;
          if(!student.cooldown) meet(student);
        }
      }
      pose(student,delta);
      student.root.updateMatrixWorld(true);
    }
    for(const {mesh,instances} of batches) {
      instances.forEach(({pivot},i)=>mesh.setMatrixAt(i,pivot.matrixWorld));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update(0);
  return {group,students,helpers,update,interrupt,inviteHelper:performers.invite};
}
