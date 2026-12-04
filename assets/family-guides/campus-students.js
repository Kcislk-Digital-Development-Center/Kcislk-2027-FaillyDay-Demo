import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh,
  MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry, Vector3
} from "three";
import { createPerformers, fairHosts } from "./fair-performers.js?v=3";
import { createStudentFigure, schoolPlaid, studentFace, studentShapes } from "./student-model.js?v=1";
import { studentCast } from "./student-cast.js?v=1";

// 座標沿用場域圖百分比。新增的步道經過花圃、鼓和套圈圈攤位的觀眾側。
const walks = [
  { id:"mia", start:.04, speed:2.0, path:[[37.6,28.3],[36.1,27.5],[35.9,30.5],[38.8,32.4],[40.2,29.2]] },
  { id:"ethan", start:.38, speed:2.35, path:[[78.7,14.2],[80.0,16.2],[82.7,19.0],[85.1,17.3],[83.0,14.1]] },
  { id:"lily", start:.15, speed:2.15, path:[[57.9,67.3],[56.1,65.4],[55.2,62.5],[57.2,61.7],[58.0,64.0]] },
  { id:"leo", start:.69, speed:2.25, path:[[49.0,41.2],[48.0,39.0],[47.6,35.6],[49.2,36.4],[50.1,39.6]] },
  { id:"chloe", start:.12, speed:1.85, path:[[32.7,77.0],[33.1,78.5],[31.4,79.0],[29.5,78.1],[30.6,76.8]] },
  { id:"noah", start:.48, speed:2.10, path:[[90.0,38.2],[92.4,39.6],[93.8,42.2],[92.4,43.5],[90.8,41.1],[89.3,39.5]] },
  { id:"emma", start:.62, speed:2.0, path:[[40.0,30.3],[39.6,32.2],[37.6,32.9],[36.4,31.3],[37.9,30.0]] },
  { id:"oliver", start:.34, speed:1.8, path:[[57.55,68.95],[58.85,69.55],[59.65,70.7],[58.7,71.6],[57.25,70.45]] }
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

// 園藝志工與童玩攤主沿用原本的圍裙、制服帽和操作關節。
function createHostFigure(root,spec,index,part) {
  const body=joint(root), head=joint(body,0,3.12,0);
  const skin=skinTones[index%skinTones.length], hair=hairTones[index%hairTones.length];
  const grey=0x495365, white=0xfffcf0;
  const oval=(p,color,x,y,z,w,h,d)=>part("oval",p,color,x,y,z,w,h,d);
  const box=(p,color,x,y,z,w,h,d)=>part("box",p,color,x,y,z,w,h,d);
  oval(head,skin,0,.22,.04,.73,.79,.63);
  oval(head,hair,0,.65,-.06,.76,.50,.65);
  oval(head,hair,-.20,.68,.44,.55,.19,.22).rotation.z=.25;
  for (const side of [-1,1]) {
    oval(head,skin,side*.68,.17,0,.13,.20,.14);
    oval(head,0x332d32,side*.265,.25,.625,.076,.10,.048);
    oval(head,0xfff6e6,side*.265-.013,.277,.661,.021,.026,.013);
  }
  oval(head,skin,0,.07,.64,.09,.085,.07);
  oval(head,0x9f5348,0,-.095,.604,.105,.034,.022);
  oval(body,white,0,2.22,.025,.66,.84,.44);
  part("cone",body,white,0,1.95,.01,.58,.62,.39);
  if (spec.toy==="garden") {
    oval(head,hair,0,.19,-.43,.74,.66,.31);
    for(const side of [-1,1]) oval(head,hair,side*.63,.23,.08,.14,.53,.38);
    oval(head,spec.bag,0,.40,-.63,.24,.19,.15);
    oval(head,hair,0,.02,-.76,.31,.53,.32);
    part("cone",head,0xd6af60,0,.92,-.02,.97,.13,.81);
    oval(head,0xe6c97a,0,1.01,-.02,.60,.29,.54);
    box(body,spec.bag,0,2.12,.40,.97,1.03,.12);
    for (const side of [-1,1]) box(body,spec.bag,side*.37,2.72,.31,.11,.49,.12).rotation.z=side*.17;
    box(body,0xa6bb77,0,1.94,.48,.48,.27,.07);
  } else {
    oval(head,hair,.41,.62,.34,.32,.23,.28).rotation.z=-.14;
    oval(head,spec.bag,0,.84,-.03,.77,.31,.65);
    oval(head,0xedaf57,0,.80,.48,.70,.09,.46);
    for (const side of [-1,1]) {
      box(body,spec.bag,side*.30,2.25,.35,.43,.91,.17).rotation.z=side*.10;
      box(body,0xffd783,side*.30,2.05,.46,.34,.085,.04);
    }
  }
  box(body,grey,0,1.61,0,.98,.37,.59);
  box(body,0x3b3940,0,1.75,.026,1.00,.10,.61);
  box(body,0xbbaa7c,0,1.75,.35,.13,.095,.035);
  const arms=[], legs=[];
  for (const side of [-1,1]) {
    const arm=joint(body,side*.575,2.66,0);
    oval(arm,white,side*.075,-.22,.01,.22,.32,.24);
    oval(arm,skin,side*.12,-.57,.055,.137,.28,.15);
    oval(arm,skin,side*.13,-.80,.067,.155,.17,.16);
    arms.push(arm);
    const leg=joint(body,side*.262,1.49,0);
    oval(leg,grey,0,-.63,0,.215,.73,.236);
    oval(leg,0x302e31,0,-1.30,.117,.23,.16,.35);
    legs.push(leg);
  }
  return {body,head,legs,arms};
}

export function createCampusStudents(size,guides,toys) {
  const group=new Group(), students=[], helpers=[];
  const shapes={oval:new SphereGeometry(1,18,12),box:new BoxGeometry(1,1,1),
    cone:new CylinderGeometry(.77,1,1,16),...studentShapes()};
  const parts=new Map(Object.keys(shapes).map(key=>[key,[]]));
  const tint=new Color(), material=new MeshLambertMaterial({color:0xffffff});
  const plaid=schoolPlaid();
  const faces={faceOpen:studentFace(false),faceSmile:studentFace(true)};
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
    const design=studentCast[spec.id];
    const rig=design ? createStudentFigure(root,design,part,spec.toy==="drum") : createHostFigure(root,spec,i,part);
    const collider=new Mesh(pickShape,pickMaterial);
    collider.position.y=2.18;
    collider.scale.set(1.07,2.22,.86);
    root.add(collider);
    const path=new CatmullRomCurve3(spec.path.map(([u,v])=>new Vector3((u/100-.5)*size.width,.24,(v/100-.5)*size.depth)),true);
    path.getPointAt(spec.start,root.position);
    path.getTangentAt(spec.start,direction);
    root.rotation.y=Math.atan2(direction.x,direction.z);
    const person={id:spec.id,design,root,rig,shadow,collider,path,speed:spec.speed,length:path.getLength(),progress:spec.start,stride:i*1.6,headHeight:4.55*root.scale.y};
    if (spec.toy) helpers.push({...person,spec,station:toys.sites[spec.toy],workAge:null,audience:null,requested:false});
    else students.push({...person,greeting:null,lineIndex:0,cooldown:0,lastGuide:null,exchange:null,watching:null,detour:new Vector3()});
  }
  const performers=createPerformers(helpers,students,toys);
  const batches=[...parts].map(([name,instances])=>{
    const ink=faces[name] || (name.startsWith("check") ? plaid : material);
    const mesh=new InstancedMesh(shapes[name],ink,instances.length);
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
    const greeting=student.greeting;
    const gait=watching || greeting ? 0 : e ? (e.age<1.15 ? Math.sin(e.age*6)*Math.sin(Math.PI*e.age/1.15) : 0) : Math.sin(student.stride);
    const beat=e ? Math.max(0,Math.sin((e.age-.15)*Math.PI*1.03)) : 0;
    const responding=e && e.age>2.6;
    if(e) direction.subVectors(e.guide.root.position,student.root.position);
    else if (watching) direction.subVectors(watching.root.position,student.root.position);
    else if (greeting) direction.copy(greeting.toward);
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
    } else if (greeting && !e) {
      const {age}=greeting, gesture=student.design.gesture;
      const amount=MathUtils.smoothstep(age,0,.32)*(1-MathUtils.smoothstep(age,1.7,2.15));
      head.rotation.z=Math.sin(age*4)*amount*.09;
      if (gesture==="wave") {
        arms[1].rotation.set(-.52*amount,0,(2.39+Math.sin(age*12)*.20)*amount);
      } else if (gesture==="heart") {
        arms[0].rotation.set(-.96*amount,0,.70*amount);
        arms[1].rotation.set(-.96*amount,0,-.70*amount);
      } else {
        arms[0].rotation.z=-2.50*amount;arms[1].rotation.z=2.50*amount;
        body.position.y+=Math.abs(Math.sin(age*6))*.14*amount;
      }
    }
    if (!greeting) head.rotation.z=0;
  }
  function update(delta) {
    performers.update(delta);
    for(const student of students) {
      if (student.orcaRide) {
        student.orcaRide.sit();
        continue;
      }
      if(delta>0) {
        if(student.exchange) {
          const e=student.exchange;
          e.age+=delta;
          student.root.position.lerpVectors(e.origin,e.target,MathUtils.smoothstep(e.age,0,1.15));
          if(e.age>=exchangeLength || !available.has(e.guide.phase) ||
            e.guide.root.position.distanceToSquared(student.root.position)>release*release) finish(student);
        } else if (student.greeting) {
          student.greeting.age+=delta;
          if (student.greeting.age>=student.greeting.duration) student.greeting=null;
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
  function turnToGreet(student,position,animate,duration) {
    if (animate && !student.exchange && !student.watching && !student.orcaRide) {
      student.greeting={age:0,duration,toward:position.clone().sub(student.root.position).setY(0).normalize()};
    }
  }
  function receiveEnvelope(person,position,animate) {
    if (students.includes(person)) turnToGreet(person,position,animate,4.5);
  }
  function greet(student,cameraPosition,animate) {
    const lines=student.design.lines;
    const reply=student.watching?.spec.audience || lines[student.lineIndex++ % lines.length];
    turnToGreet(student,cameraPosition,animate,2.15);
    return reply;
  }
  function leaveActivity(person) {
    if (person.duty) interrupt(person.id);
    else {
      if (person.exchange) finish(person);
      if (person.watching) performers.releaseAudience(person.watching);
      if (person.audience) performers.releaseAudience(person);
      person.greeting=null;
    }
  }
  return {group,students,helpers,update,interrupt,leaveActivity,greet,receiveEnvelope,inviteHelper:performers.invite};
}
