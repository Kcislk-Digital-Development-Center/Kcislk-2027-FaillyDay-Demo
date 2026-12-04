import {
  Box3, CatmullRomCurve3, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3
} from "three";

import { createStations } from "./map-stations.js?v=1";
import { createGuideModels } from "./guide-models.js?v=9";
import { principalColors } from "./principal-wardrobe.js";

// 依校園圖的步道與空地配置路線。「終點」是角色站的位置，道具固定在一臂之外。
const routines = [
  { id: "green", path: [[57.6,68.8],[55.8,66.3],[54.4,62.0]], station: [54.1,59.5], floor: .25,
    accent: 0x81a674, speed: 2.5, offset: .08, work: ["揭蒸籠", "Lifting the steamer lid"], to: ["走向點心攤", "Walking to the snack stall"] },
  { id: "aqua", path: [[50.5,41.1],[49.8,38.1],[46.95,35.6]], station: [44.4,35.6], floor: .17,
    accent: 0x6abdc2, speed: 2.3, offset: .43, work: ["蓋紅包印章", "Stamping a red envelope"], to: ["走向印章桌", "Walking to the stamp table"] },
  { id: "elementary", path: [[34.8,28.2],[36.5,26.8],[38.5,25.2]], station: [40.6,25.0], floor: .18,
    accent: 0xe2b244, speed: 1.9, offset: .53, work: ["翻燈謎牌", "Turning the riddle card"], to: ["走向燈謎架", "Walking to the lantern riddles"] },
  { id: "secondary", path: [[78.7,15.7],[81.0,18.0],[82.4,21.7]], station: [84.5,21.8], floor: .19,
    accent: 0xe26446, speed: 2.2, offset: .15, work: ["敲迎賓鑼", "Sounding the welcome gong"], to: ["走向迎賓鑼", "Walking to the gong"] }
];

export function createMapCharacters(size) {
  const group = new Group();
  const { addFigure, solid, oval, stroke, disk, block } = createGuideModels();
  const stations = createStations({solid, oval, stroke, disk, block});
  const shadowMaterial = new MeshBasicMaterial({color:0x614c38,transparent:true,opacity:.24,depthWrite:false});
  const onCampus = ([u,v],floor) => new Vector3((u/100-.5)*size.width,floor,(v/100-.5)*size.depth);
  const duties=new Map();
  const actors = routines.map(spot => {
    const root = new Group(), body = new Group();
    root.userData.guideId = spot.id;
    const path = new CatmullRomCurve3(spot.path.map(p => onCampus(p,spot.floor)));
    const station = stations[spot.id]();
    const workPoint=path.getPointAt(1);
    station.group.position.copy(onCampus(spot.station,spot.floor)).sub(workPoint).setLength(3.05).add(workPoint);
    station.group.userData.stationGuide = spot.id;
    group.add(station.group,root);
    const shadow = new Mesh(disk,shadowMaterial);
    shadow.scale.set(2.07,.025,1.37);
    shadow.position.y=.045;
    root.add(shadow,body);
    const isMascot = spot.id === "green" || spot.id === "aqua";
    const rig = addFigure(body, spot.id);
    // 地圖的建築陰影只烘焙一次，走動的公仔使用腳下隨行的圓影。
    if (rig) body.traverse(part => {
      if (part.isMesh) part.castShadow = part.receiveShadow = false;
    });
    body.rotation.order="YXZ";
    body.scale.setScalar(1.48);
    // 屋簷要讓出公仔與手持物的寬度，也預留被抓起時左右擺動的空間。
    const figureBounds=new Box3().setFromObject(body);
    const carryRadius=Math.hypot(Math.max(-figureBounds.min.x,figureBounds.max.x),
      Math.max(-figureBounds.min.z,figureBounds.max.z))+1.25;

    const outfit = principalColors[spot.id];
    const sleeveColor = outfit?.cloth ?? spot.accent;
    const lowerColor = spot.id === "elementary" ? outfit.skin : sleeveColor;
    const sleeve = solid(root,disk,sleeveColor,0,0,0,.26,1,.26);
    const forearm = solid(root,disk,lowerColor,0,0,0,.20,1,.20);
    const elbowJoint = oval(root,lowerColor,0,0,0,.24,.25,.24);
    const hand = oval(root,outfit?.skin ?? spot.accent,0,0,0,.28,.31,.28);
    const travel = path.getLength()/spot.speed;
    const workTime = 4.6, restTime = 1.4;
    const bounds = new Box3().setFromPoints(path.getPoints(16));
    bounds.expandByVector(new Vector3(3.15,0,3.15));
    bounds.max.y += 7.3;
    bounds.min.z -= 4;
    bounds.union(new Box3().setFromObject(station.group));
    const period=travel*2+workTime+restTime;
    const duty={id:spot.id,spot,station,path,bounds,travel,workTime,period,operator:null,queue:[]};
    duties.set(spot.id,duty);
    return {id:spot.id,duty,root,body,shadow,rig,carryRadius,sleeve,forearm,elbowJoint,hand, elapsed:spot.offset*period,
      lane:0,repeatWork:false,phase:"",anchor:new Vector3(),
      head:new Vector3(0,isMascot ? 4.15 : 4.47,0)};
  });

  // 石板沿實際行走曲線鋪設，讓放大的空地仍看得出角色要去哪裡。
  const stones = [...duties.values()].flatMap(({path}) => {
    const count=Math.ceil(path.getLength()/1.38);
    return Array.from({length:count},(_,i)=>({position:path.getPointAt((i+.5)/count),forward:path.getTangentAt((i+.5)/count)}));
  });
  const paving = new InstancedMesh(block,new MeshStandardMaterial({color:0xd8d1af,roughness:1}),stones.length);
  const stone = new Object3D();
  stones.forEach(({position,forward},i)=>{
    stone.position.copy(position);
    stone.position.y-=.035;
    stone.rotation.y=Math.atan2(forward.x,forward.z);
    stone.scale.set(1.74,.06,1.03);
    stone.updateMatrix();
    paving.setMatrixAt(i,stone.matrix);
  });
  group.add(paving);

  const tangent = new Vector3(), right = new Vector3(), shoulder = new Vector3(), grip = new Vector3(), axis = new Vector3();
  const elbow = new Vector3(), up = new Vector3(0,1,0);
  let talking = "", presenting = "", held = null;
  const carryPoint=new Vector3();
  let carryAge=0, pull=0;

  function reachArm(actor,amount,greeting) {
    const {body,root,rig,sleeve,forearm,elbowJoint,hand} = actor;
    const {station}=actor.duty;
    const reaching = amount>.001;
    sleeve.visible = forearm.visible = elbowJoint.visible = hand.visible = reaching;
    if (rig) rig.rightArm.visible = !reaching;
    if (!reaching) return;
    if (greeting) {
      grip.lerpVectors(root.position,greeting.student.root.position,.65);
      grip.y=root.position.y+3.04;
    } else station.grip.getWorldPosition(grip);
    const useLeftSide=Boolean(rig) || axis.subVectors(grip,root.position).dot(right)<0;
    const side=useLeftSide ? -1 : 1;
    body.localToWorld(shoulder.set(side*(rig ? .71 : 1.13),rig ? 1.94 : 1.44,.21));
    root.worldToLocal(shoulder);
    root.worldToLocal(grip);
    hand.position.copy(shoulder).lerp(grip,amount);
    elbow.lerpVectors(shoulder,hand.position,.49);
    elbow.y-=.26*amount;
    elbow.z+=.23*amount;
    elbowJoint.position.copy(elbow);
    placeLimb(sleeve,shoulder,elbow);
    placeLimb(forearm,elbow,hand.position);
  }

  function placeLimb(mesh,from,to) {
    axis.subVectors(to,from);
    mesh.position.copy(from).addScaledVector(axis,.5);
    mesh.scale.y=Math.max(.02,axis.length());
    mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  }

  function update(camera,delta,animateCarry=true) {
    if (held && animateCarry) {
      carryAge+=delta;
      pull*=Math.exp(-delta*4.2);
    }
    right.setFromMatrixColumn(camera.matrixWorld,0);
    for(const duty of duties.values()) duty.station.perform(0);
    for (const actor of actors) {
      const {root,body,rig,duty} = actor;
      if (actor.orcaRide) {
        actor.phase="riding";
        actor.orcaRide.sit();
        continue;
      }
      const {station,path,travel,workTime,period} = duty;
      const carrying=held===actor;
      const greeting=!carrying && talking!==actor.id && presenting!==actor.id ? actor.studentEncounter : null;
      const replying=greeting && greeting.age>=2.6;
      const beat=replying ? Math.max(0,Math.sin((greeting.age-2.6)*Math.PI*1.03)) : 0;
      const step=talking===actor.id || carrying || actor.visit || greeting ? 0 : delta;
      if (step>0) {
        actor.elapsed = (actor.elapsed+step)%period;
        if (actor.repeatWork && actor.elapsed>=travel+workTime) {
          actor.elapsed-=workTime;
          actor.repeatWork=false;
        }
      }
      const time = actor.elapsed;
      const workEnd = travel + workTime, backEnd = workEnd + travel;
      let phase = actor.visit ? (presenting===actor.id ? "introducing" : "parked") : time<travel ? "going" : time<workEnd ? "working" : time<backEnd ? "returning" : "waiting";
      if (phase==="working") {
        if (!duty.operator && (!duty.queue.length || duty.queue[0]===actor)) {
          if (duty.queue[0]===actor) duty.queue.shift();
          duty.operator=actor;
        }
        if (duty.operator!==actor) {
          if (!duty.queue.includes(actor)) duty.queue.push(actor);
          actor.elapsed=travel;
          phase="queued";
        }
      } else if (duty.operator===actor) duty.operator=null;
      actor.phase = held===actor ? "carried" : talking===actor.id ? "talking" : phase;
      const going = phase === "going", returning = phase === "returning";
      const walk = going ? time/travel : returning ? 1-(time-workEnd)/travel : phase === "working" || phase==="queued" ? 1 : 0;
      const progress = phase === "working" ? (time-travel)/workTime : 0;
      const u = MathUtils.smoothstep(walk,0,1);
      path.getPointAt(u,root.position);
      if (actor.lane || phase==="queued") {
        path.getTangentAt(u,tangent);
        const lane=phase==="queued" ? 4.3+2.9*duty.queue.indexOf(actor) : (1-u)*actor.lane*2.8;
        root.position.x-=tangent.z*lane;
        root.position.z+=tangent.x*lane;
      }
      if (actor.visit) root.position.copy(actor.visit.point);
      if (carrying) root.position.copy(carryPoint);
      if (going || returning) {
        path.getTangentAt(u,tangent).multiplyScalar(returning ? -1 : 1);
      } else if (actor.visit) tangent.copy(actor.visit.facing);
      else tangent.subVectors(station.group.position,root.position).normalize();
      if(greeting) tangent.subVectors(greeting.student.root.position,root.position);
      const stride = (greeting ? 0 : 1) * Math.sin(time*6.6) * Math.sin(Math.PI*walk);
      // 模型面向行進方向或手邊的道具，繞到側面也能看到完整的髮型。
      const heading=Math.atan2(tangent.x,tangent.z);
      const turn=actor.heading===undefined ? 0 : Math.atan2(Math.sin(heading-actor.heading),Math.cos(heading-actor.heading));
      actor.heading=actor.heading===undefined ? heading : actor.heading+turn*(1-Math.exp(-(greeting ? delta : step)*6));
      const leaning=Math.sin(progress*Math.PI);
      const sway=carrying && animateCarry ? .16*Math.sin(carryAge*5.4)+pull*.23 : 0;
      const swing=Math.sin(sway)*body.scale.y*(rig ? 3.65 : 2.8);
      body.rotation.set(carrying ? -.07 : .105*leaning+(rig ? beat*.17 : 0),actor.heading,carrying ? sway : stride*.055,"YXZ");
      body.position.set(Math.cos(actor.heading)*swing,carrying ? 2.65 : .16+Math.abs(stride)*(rig ? .24 : .62),-Math.sin(actor.heading)*swing);
      if(greeting?.lines.gesture==="hop") body.position.y+=beat*.70;
      body.scale.y=1.48*(1+(rig ? 0 : Math.abs(stride)*.055));
      if (rig) {
        const stepAngle=carrying ? sway*.72 : stride*(rig.skirt ? .29 : .64);
        rig.legs.forEach((leg,i) => {leg.rotation.x=(i ? -1 : 1)*stepAngle;});
        if (rig.skirt) rig.skirt.rotation.set(stride*.018,stride*.035,carrying ? -sway*.16 : stride*.014);
        rig.keepsake.rotation.z=(actor.id==="secondary" ? -.10 : 0)+(carrying ? -sway*.56 : stride*.052);
      }
      if (duty.operator===actor) station.perform(progress);
      const reach = held===actor ? 0 : MathUtils.smoothstep(progress,.03,.15)*(1-MathUtils.smoothstep(progress,.89,.99));
      const highFive=greeting?.lines.gesture==="five" ? MathUtils.smoothstep(greeting.age,.85,1.65)*(.76+beat*.24) : 0;
      reachArm(actor,Math.max(reach,highFive),highFive ? greeting : null);
    }
  }

  function watch(id) {
    const actor = actors.find(item=>item.id===id);
    if (!actor) return;
    // 返程時收到示範要求，從現在的位置折返，避免瞬移到道具旁。
    const {travel,workTime}=actor.duty, elapsed=actor.elapsed;
    if (elapsed>=travel+workTime) actor.elapsed = Math.max(0,travel*2+workTime-elapsed);
    else if (elapsed>travel+.4) actor.repeatWork=true;
    return actor;
  }

  function leaveStation(actor) {
    const {duty}=actor;
    if (duty.operator===actor) duty.operator=null;
    duty.queue=duty.queue.filter(item=>item!==actor);
  }

  function place(id,stationId,animated) {
    const actor=actors.find(item=>item.id===id), next=duties.get(stationId);
    if (!actor || !next) return null;
    actor.orcaRide?.end();
    actor.visit=null;
    leaveStation(actor);
    // 手動放下有優先權。原本使用道具的嚮導在旁等候，始終只有一人操作同一件物品。
    if (next.operator && next.operator!==actor) {
      const previousOperator=next.operator;
      previousOperator.elapsed=next.travel;
      previousOperator.repeatWork=false;
      if (!next.queue.includes(previousOperator)) next.queue.unshift(previousOperator);
    }
    next.queue=next.queue.filter(item=>item!==actor);
    next.operator=actor;
    actor.duty=next;
    actor.elapsed=next.travel+(animated ? .02 : next.workTime*(stationId==="secondary" ? .41 : stationId==="aqua" ? .43 : .53));
    actor.repeatWork=false;
    actor.heading=undefined;
    actor.root.position.copy(next.path.getPointAt(1));
    actor.placed=true;
    for (const duty of duties.values()) actors.filter(a=>a.duty===duty).forEach((a,i)=>{a.lane=i;});
    held=null;talking="";
    return actor;
  }

  function stand(id,point,facing,area="") {
    const actor=actors.find(item=>item.id===id);
    if (!actor) return;
    actor.orcaRide?.end();
    leaveStation(actor);
    actor.visit={area,point:point.clone(),facing:facing.clone()};
    actor.heading=Math.atan2(facing.x,facing.z);
    presenting=area ? id : "";
    talking="";
    held=null;
    return actor;
  }
  function resume(id) {
    const actor=actors.find(item=>item.id===id);
    actor?.orcaRide?.end();
    if (!actor?.visit) return;
    actor.visit=null;
    actor.heading=undefined;
    if (presenting===id) presenting="";
  }
  function lift(id) {
    carryAge=0;
    pull=0;
    held=actors.find(a=>a.id===id)??null;
    if (held) {
      carryPoint.copy(held.root.position);
      held.orcaRide?.end();
      held.root.position.copy(carryPoint);
    }
    return held;
  }
  return {group,actors,duties,update,watch,place,lift,stand,resume,leaveStation,endIntro(){presenting="";},
    moveHeld(point,dx=0){
      if (!held) return;
      carryPoint.copy(point);
      pull=MathUtils.clamp(pull+dx*.032,-1,1);
    },
    release(){held=null;}, setTalking(id){talking=id;}};

}
