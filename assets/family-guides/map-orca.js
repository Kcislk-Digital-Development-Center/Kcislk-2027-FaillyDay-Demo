import { Box3, CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { createOrcaModel } from "./orca-model.js?v=1";

export function createMapOrca(size) {
  const {group,body,pose}=createOrcaModel();
  group.userData.orca=true;
  const path=new CatmullRomCurve3([[91,40],[90.7,36.5],[90.6,32],[90.1,29.1],
    [92.6,28.6],[95.3,33.6],[95.7,38.3],[93.6,40.8]].map(([u,v])=>
    new Vector3((u/100-.5)*size.width,.32,(v/100-.5)*size.depth)),true);
  const lap=path.getLength()/5.8;
  const bounds=new Box3().setFromPoints(path.getPoints(48)).expandByVector(new Vector3(5,0,5));
  bounds.max.y+=8;
  // 背鰭前後各有一排；同時碰到的夥伴並排坐，每個人各自搭滿一圈。
  const rows=[{z:1.45,height:1.92,width:1.88,seats:[]},{z:-2.40,height:1.11,width:.98,seats:[]}];
  const justLanded=new Set();
  const tangent=new Vector3(), local=new Vector3(), back=new Vector3();
  let elapsed=0;

  function touching(person) {
    local.copy(person.root.position);
    group.worldToLocal(local);
    // 使用人物腳下的橢圓接觸區；屋頂人物與地面虎鯨即使投影重疊也不會上座。
    return Math.abs(local.y)<1.65 && (local.x/(2.45*body.scale.x))**2+((local.z-.15)/4.85)**2<=1;
  }

  function board(person,animate=true) {
    if (person.orcaRide) return;
    const row=rows[0].seats.length<=rows[1].seats.length ? rows[0] : rows[1];
    const {root,rig,shadow}=person, figure=person.body || rig.body;
    const origin=root.position.clone(), rotation=root.rotation.clone(), start=elapsed;
    const seat={person,until:start+lap,x:0};
    row.seats.push(seat);
    shadow.visible=false;
    if (person.sleeve) {
      for (const limb of [person.sleeve,person.hand,person.elbowJoint,person.forearm]) limb.visible=false;
      if (rig) rig.rightArm.visible=true;
    }
    function end() {
      row.seats.splice(row.seats.indexOf(seat),1);
      person.orcaRide=null;
      justLanded.add(person);
      root.position.copy(origin); root.rotation.copy(rotation);
      shadow.visible=true;
      for (const leg of rig?.legs || []) leg.rotation.set(0,0,0);
    }
    function sit() {
      const age=elapsed-start;
      const weight=Math.min(animate ? MathUtils.smoothstep(age,0,.44) : 1,MathUtils.smoothstep(lap-age,0,.44));
      const offset=seat.x/row.width;
      back.set(seat.x,row.height*Math.sqrt(1-offset**2),row.z);
      body.localToWorld(back);
      // 座標以臀部接觸鯨背換算；沒有腿部關節的市集公仔直接坐在背上。
      if (rig) back.y-=(person.body ? 1.13*figure.scale.y : 1.40*root.scale.y)*.77;
      root.position.lerpVectors(origin,back,weight);
      root.position.y+=Math.sin(weight*Math.PI)*1.15;
      root.rotation.set(body.rotation.x*.55,group.rotation.y,body.rotation.z*.65,"YXZ");
      figure.position.set(0,0,0); figure.rotation.set(-.09,0,0);
      if (rig?.head) rig.head.rotation.set(0,0,0);
      for(const [i,leg] of (rig?.legs || []).entries()) leg.rotation.set(-.81,0,i ? .52 : -.52);
      for(const [i,arm] of (rig?.arms || []).entries()) arm.rotation.set(-.57,0,i ? .62 : -.62);
      root.updateMatrixWorld(true);
    }
    person.orcaRide={end,sit};
  }

  function update(delta) {
    elapsed+=delta;
    const fraction=elapsed/lap%1;
    path.getPointAt(fraction,group.position);
    path.getTangentAt(fraction,tangent);
    group.rotation.y=Math.atan2(tangent.x,tangent.z);
    for (const row of rows) {
      for (let i=row.seats.length-1;i>=0;i--) {
        const seat=row.seats[i];
        if (elapsed>=seat.until) seat.person.orcaRide.end();
      }
      for (const [i,seat] of row.seats.entries()) {
        const n=row.seats.length, x=n===1 ? 0 : row.width*(i/(n-1)-.5)*1.35;
        seat.x=MathUtils.lerp(seat.x,x,delta ? 1-Math.exp(-delta*8) : 1);
      }
    }
    const columns=Math.max(...rows.map(row=>row.seats.length));
    body.scale.x=MathUtils.lerp(body.scale.x,1+.42*Math.max(0,columns-1),delta ? 1-Math.exp(-delta*6) : 1);
    pose(elapsed,columns>0);
    group.updateMatrixWorld(true);
  }
  function scan(people,canBoard,onBoard,animate) {
    for(const person of people) {
      if (person.orcaRide) continue;
      if (!touching(person)) {justLanded.delete(person);continue;}
      if (!justLanded.has(person) && canBoard(person)) {
        onBoard(person);
        board(person,animate);
      }
    }
  }
  update(0);
  return {group,body,bounds,update,board,scan};
}
