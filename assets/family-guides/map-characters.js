import {
  Box3, BoxGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  QuadraticBezierCurve3, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3
} from "three";

import { createStations } from "./map-stations.js?v=1";
import { addPrincipalHair } from "./principal-hair.js?v=3";
import { addElementaryFace } from "./elementary-face.js?v=2";

// 依校園圖的步道與空地配置路線。「終點」是角色站的位置，道具固定在一臂之外。
const routines = [
  { id: "green", path: [[57.6,68.8],[55.8,66.3],[54.4,62.35]], station: [52.3,62.4], floor: .25,
    accent: 0x81a674, speed: 2.5, offset: .08, work: ["揭蒸籠", "Lifting the steamer lid"], to: ["走向點心攤", "Walking to the snack stall"] },
  { id: "aqua", path: [[50.5,41.1],[50.2,37.9],[48.8,34.7]], station: [50.4,32.8], floor: .17,
    accent: 0x6abdc2, speed: 2.3, offset: .43, work: ["蓋紅包印章", "Stamping a red envelope"], to: ["走向印章桌", "Walking to the stamp table"] },
  { id: "elementary", path: [[34.8,28.2],[36.5,26.8],[38.5,25.2]], station: [40.6,25.0], floor: .18,
    accent: 0xe2b244, speed: 1.9, offset: .53, work: ["翻燈謎牌", "Turning the riddle card"], to: ["走向燈謎架", "Walking to the lantern riddles"] },
  { id: "secondary", path: [[78.7,15.7],[81.0,18.0],[82.4,21.7]], station: [84.5,21.8], floor: .19,
    accent: 0xe26446, speed: 2.2, offset: .15, work: ["敲迎賓鑼", "Sounding the welcome gong"], to: ["走向迎賓鑼", "Walking to the gong"] }
];

export function createMapCharacters(size) {
  const group = new Group();
  const materials = new Map();
  const sphere = new SphereGeometry(1, 16, 12);
  const block = new BoxGeometry(1, 1, 1);
  const disk = new CylinderGeometry(1, 1, 1, 32);
  const ink = 0x523c33, cream = 0xfff7e5, paprika = 0xd84c32, skin = 0xf0b993;

  function solid(parent, geometry, color, x, y, z, w = 1, h = 1, d = 1) {
    if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, roughness: .89 }));
    const mesh = new Mesh(geometry, materials.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  function oval(parent, color, x, y, z, w, h, d) {
    return solid(parent, sphere, color, x, y, z, w, h, d);
  }

  function stroke(parent, color, points, radius) {
    const curve = new QuadraticBezierCurve3(...points.map(p => new Vector3(...p)));
    return solid(parent, new TubeGeometry(curve, 10, radius, 6, false), color, 0, 0, 0);
  }

  function plate(parent, color, points, depth, x = 0, y = 0, z = 0) {
    const shape = new Shape();
    const last = points.at(-1);
    shape.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
    points.forEach(([px, py], i) => {
      const next = points[(i + 1) % points.length];
      shape.quadraticCurveTo(px, py, (px + next[0]) / 2, (py + next[1]) / 2);
    });
    const mesh = solid(parent, new ExtrudeGeometry(shape, { depth, bevelEnabled: true,
      bevelSegments: 2, bevelSize: .07, bevelThickness: .07, curveSegments: 4 }), color, x, y, z);
    return mesh;
  }

  function mascot(parent, green) {
    if (green) {
      plate(parent, 0x81a674, [[-1.65,.22],[-2.04,.78],[-1.68,1.35],[-2,2],[-1.97,2.64],[-1.38,3.04],[-1.02,3.49],[-.38,3.31],[.26,3.7],[.83,3.26],[1.47,3.23],[1.67,2.65],[2.04,2.26],[1.78,1.61],[1.94,.91],[1.56,.52],[1.25,.08],[.61,.21],[.12,-.02],[-.52,.25],[-1.1,.08]], .78, 0, .19, -.4);
    } else {
      oval(parent, 0x76c8ca, 0, 1.72, 0, 2.08, 1.66, .9);
    }
    const face = green ? .5 : .86;
    for (const [x,y] of [[-.65,2.76],[.12,3.02]]) {
      oval(parent, cream, x, y, face, .42, .44, .24);
      oval(parent, green ? ink : 0x4f9099, x-.04, y-.04, face+.22, .19, .19, .07);
    }
    if (green) {
      plate(parent, paprika, [[-.58,2.15],[.34,2.47],[.24,2.02],[-.11,1.88]], .06, 0, 0, .53);
    } else {
      stroke(parent, paprika, [[-.51,2.13,1.01],[.19,.96,1.04],[.98,2.13,.85]], .095);
    }
  }

  // 以左手握點作為隨身物的原點，走路、提起與示範時，提把或書脊都留在掌中。
  function principalKeepsake(parent, elementary) {
    const grip = new Group();
    grip.position.set(1.09,1.77,.58);
    parent.add(grip);
    oval(grip,skin,0,0,0,.19,.18,.16);
    const item = new Group();
    item.name = elementary ? "lantern" : "guidebook";
    grip.add(item);
    if (elementary) {
      const red=0xc73b32, warmRed=0xe45c3d, brass=0xeeba60;
      stroke(item,brass,[[-.24,-.33,0],[0,.24,0],[.24,-.33,0]],.035);
      oval(item,red,0,-.65,0,.46,.39,.36);
      for (const x of [-.21,0,.21]) {
        oval(item,warmRed,x,-.65,.012,.205,.385,.355-Math.abs(x)*.28);
      }
      for (const y of [-.31,-.98]) solid(item,disk,brass,0,y,0,.25,.10,.22);
      solid(item,disk,red,0,-1.13,0,.064,.24,.064);
      oval(item,brass,0,-1.03,0,.075,.07,.075);
    } else {
      item.rotation.set(-.16,-.18,-.10);
      solid(item,block,0xffe7b6,.18,-.07,0,.67,.84,.16);
      for (const z of [-.105,.105]) solid(item,block,0x167774,.18,-.07,z,.74,.94,.05);
      solid(item,block,0x145756,-.17,-.07,0,.082,.94,.25);
      solid(item,block,0xf5bf56,.21,.025,.142,.25,.25,.024).rotation.z=Math.PI/4;
      solid(item,block,0xfdf1cd,.21,.025,.159,.115,.115,.020).rotation.z=Math.PI/4;
      solid(item,block,0xd9523d,.40,-.54,.02,.10,.17,.04);
    }
    oval(grip,skin,-.095,.04,.145,.105,.09,.073);
    return item;
  }

  // 裙片從腰線垂到腳踝，整圈封合；步伐只帶動布料，側面也不會露出腿部模型。
  function formalSkirt(parent) {
    const profile=[[0,-1.125],[.96,-1.125],[.99,-1.10],[.975,-1.045],[.91,-.79],[.81,-.47],
      [.735,-.21],[.68,-.06],[.665,0],[0,0]];
    const geometry=new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),48);
    const position=geometry.attributes.position;
    for (let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const fold=1+.037*Math.cos(6*Math.atan2(x,z))*MathUtils.smoothstep(-y,.10,1.10);
      position.setXYZ(i,x*fold,y,z*fold*.72);
    }
    geometry.computeVertexNormals();
    const skirt=solid(parent,geometry,0x31445c,0,1.45,0);
    skirt.name="formal-long-skirt";
    solid(parent,disk,0x243448,0,1.45,0,.708,.10,.50);
    return skirt;
  }

  function principal(parent, elementary) {
    const jacket = elementary ? 0x575965 : 0x2d4059;
    const legSpacing=elementary ? .33 : .43;
    const legs = [-legSpacing,legSpacing].map(x => {
      const leg = new Group();
      leg.position.set(x,1.13,0);
      parent.add(leg);
      if (elementary) {
        oval(leg,skin,0,-.76,0,.13,.22,.14);
        oval(leg,0x2d3036,0,-.93,.10,.265,.155,.355);
      } else {
        oval(leg,jacket,0,-.51,0,.26,.62,.25);
        oval(leg,ink,0,-.91,.13,.34,.19,.43);
      }
      return leg;
    });
    const skirt=elementary ? formalSkirt(parent) : null;
    oval(parent,jacket,0,elementary ? 1.80 : 1.5,0,elementary ? .84 : .91,elementary ? .64 : .93,.5);
    const rightArm = new Group();
    parent.add(rightArm);
    oval(rightArm,jacket,-.88,1.73,.06,.29,.54,.26).rotation.z=-.29;
    oval(rightArm,skin,-1.02,1.34,.135,.18,.20,.16);
    oval(parent,jacket,.87,1.78,.06,.31,.46,.28).rotation.z=.32;
    oval(parent,jacket,1.03,1.67,.33,.22,.22,.33).rotation.x=-.22;
    const keepsake = principalKeepsake(parent, elementary);
    if (elementary) addElementaryFace(parent,skin,oval);
    else {
      oval(parent,skin,0,3.04,.07,1.03,1.045,.83);
      for (const side of [-1,1]) {
        oval(parent,skin,side*.98,3.02,.10,.18,.245,.165);
        oval(parent,0xd59875,side*1.065,3.02,.21,.067,.126,.061);
        stroke(parent,0x525050,[[side*.21,3.40,.865],[side*.40,3.50,.825],[side*.61,3.39,.735]],.043);
      }
      oval(parent,0xe1a57e,0,2.99,.892,.15,.19,.145);
      for (const x of [-.4,.4]) oval(parent,ink,x,3.13,.88,.11,.12,.055);
      stroke(parent,ink,[[-.25,2.78,.89],[0,2.53,.92],[.28,2.79,.88]],.045);
    }
    addPrincipalHair(parent,elementary);
    if (elementary) {
      plate(parent,cream,[[-.36,2.12],[.35,2.12],[0,1.74]],.03,0,0,.43);
      for (const side of [-1,1]) {
        plate(parent,0x65707b,[[side*.43,2.15],[side*.14,2.14],[side*.02,1.73],[side*.35,1.95]],.035,0,0,.465);
      }
      for (const y of [1.57,1.71]) oval(parent,0xc5a16d,0,y,.48,.040,.040,.028);
    } else {
      for (const side of [-1,1]) {
        const x=side*.43;
        const rim=[[-.335,.10],[-.25,.18],[.21,.18],[.345,.085],[.286,-.135],[.14,-.19],[-.205,-.166],[-.30,-.09]]
          .map(([dx,dy])=>new Vector3(x+dx,3.16+dy,.967-Math.abs(x+dx)*.13));
        solid(parent,new TubeGeometry(new CatmullRomCurve3(rim,true),36,.033,7,true),0x303437,0,0,0);
        stroke(parent,0x303437,[[side*.765,3.24,.86],[side*.94,3.19,.55],[side*1.01,3.13,.18]],.038);
      }
      stroke(parent,0x303437,[[-.14,3.20,.925],[0,3.29,.99],[.14,3.20,.925]],.04);
      plate(parent,cream,[[-.4,2.13],[.4,2.13],[0,1.37]],.04,0,0,.45);
      plate(parent,0x417e8c,[[-.12,2.06],[.12,2.06],[.13,1.57],[0,1.38],[-.12,1.57]],.045,0,0,.53);
    }
    return { legs, rightArm, keepsake, skirt };
  }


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
    const rig = isMascot ? null : principal(body,spot.id === "elementary");
    if (isMascot) mascot(body,spot.id === "green");
    body.rotation.order="YXZ";
    body.scale.setScalar(1.48);

    const sleeveColor = isMascot ? spot.accent : spot.id === "elementary" ? 0x575965 : 0x2d4059;
    const sleeve = solid(root,disk,sleeveColor,0,0,0,.26,1,.26);
    const forearm = solid(root,disk,sleeveColor,0,0,0,.20,1,.20);
    const elbowJoint = oval(root,sleeveColor,0,0,0,.24,.25,.24);
    const hand = oval(root,isMascot ? spot.accent : skin,0,0,0,.28,.31,.28);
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
    return {id:spot.id,duty,root,body,rig,sleeve,forearm,elbowJoint,hand, elapsed:spot.offset*period,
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

  function reachForProp(actor, amount) {
    const {body,root,rig,sleeve,forearm,elbowJoint,hand} = actor;
    const {station}=actor.duty;
    const reaching = amount>.001;
    sleeve.visible = forearm.visible = elbowJoint.visible = hand.visible = reaching;
    if (rig) rig.rightArm.visible = !reaching;
    if (!reaching) return;
    station.grip.getWorldPosition(grip);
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
      const {station,path,travel,workTime,period} = duty;
      const carrying=held===actor;
      const step=talking===actor.id || carrying || actor.visit ? 0 : delta;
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
      const stride = Math.sin(time*6.6) * Math.sin(Math.PI*walk);
      // 模型面向行進方向或手邊的道具，繞到側面也能看到完整的髮型。
      const heading=Math.atan2(tangent.x,tangent.z);
      const turn=actor.heading===undefined ? 0 : Math.atan2(Math.sin(heading-actor.heading),Math.cos(heading-actor.heading));
      actor.heading=actor.heading===undefined ? heading : actor.heading+turn*(1-Math.exp(-step*6));
      const leaning=Math.sin(progress*Math.PI);
      const sway=carrying && animateCarry ? .16*Math.sin(carryAge*5.4)+pull*.23 : 0;
      const swing=Math.sin(sway)*body.scale.y*(rig ? 3.65 : 2.8);
      body.rotation.set(carrying ? -.07 : .105*leaning,actor.heading,carrying ? sway : stride*.055,"YXZ");
      body.position.set(Math.cos(actor.heading)*swing,carrying ? 2.65 : .16+Math.abs(stride)*(rig ? .24 : .62),-Math.sin(actor.heading)*swing);
      body.scale.y=1.48*(1+(rig ? 0 : Math.abs(stride)*.055));
      if (rig) {
        const stepAngle=carrying ? sway*.72 : stride*(rig.skirt ? .29 : .64);
        rig.legs.forEach((leg,i) => {leg.rotation.x=(i ? -1 : 1)*stepAngle;});
        if (rig.skirt) rig.skirt.rotation.set(stride*.018,stride*.035,carrying ? -sway*.16 : stride*.014);
        rig.keepsake.rotation.z=(actor.id==="secondary" ? -.10 : 0)+(carrying ? -sway*.56 : stride*.052);
      }
      if (duty.operator===actor) station.perform(progress);
      const reach = held===actor ? 0 : MathUtils.smoothstep(progress,.03,.15)*(1-MathUtils.smoothstep(progress,.89,.99));
      reachForProp(actor,reach);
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

  function place(id,stationId,animated) {
    const actor=actors.find(item=>item.id===id), next=duties.get(stationId);
    if (!actor || !next) return null;
    actor.visit=null;
    const previous=actor.duty;
    if (previous.operator===actor) previous.operator=null;
    previous.queue=previous.queue.filter(item=>item!==actor);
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
    const duty=actor.duty;
    if (duty.operator===actor) duty.operator=null;
    duty.queue=duty.queue.filter(item=>item!==actor);
    actor.visit={area,point:point.clone(),facing:facing.clone()};
    actor.heading=Math.atan2(facing.x,facing.z);
    presenting=area ? id : "";
    talking="";
    held=null;
    return actor;
  }
  function resume(id) {
    const actor=actors.find(item=>item.id===id);
    if (!actor?.visit) return;
    actor.visit=null;
    actor.heading=undefined;
    if (presenting===id) presenting="";
  }
  function lift(id) {
    carryAge=0;
    pull=0;
    held=actors.find(a=>a.id===id)??null;
    if (held) carryPoint.copy(held.root.position);
    return held;
  }
  return {group,actors,duties,update,watch,place,lift,stand,resume,endIntro(){presenting="";},
    moveHeld(point,dx=0){
      if (!held) return;
      carryPoint.copy(point);
      pull=MathUtils.clamp(pull+dx*.032,-1,1);
    },
    release(){held=null;}, setTalking(id){talking=id;}};

}
