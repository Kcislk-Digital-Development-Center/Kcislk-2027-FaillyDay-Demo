import { MathUtils, Vector3 } from "three";

// 每條步道的第一點是實際操作的位置。回到這裡才停下示範，沿途都走在地面上。
export const fairHosts = [
  { id:"gardener", toy:"garden", name:["園藝志工","Garden volunteer"], outfit:"trousers", hair:"pony", bag:0x578663,
    start:.72, speed:2.15, path:[[33.8,75.82],[32.2,77.7],[30.0,77.5],[29.9,75.5],[31.3,75.0],[32.65,75.82]],
    invite:["跟我走，花圃就在前面。","Come with me to the flower bed."], work:["水要慢慢澆，看花瓣打開了！","Water gently. See the petals open!"],
    audience:["我看到花開了！","I saw the flower open!"] },
  { id:"gamehost", toy:"rings", name:["童玩攤主","Ring toss host"], outfit:"trousers", hair:"crop", bag:0xc96442,
    start:.88, speed:2.35, path:[[60.38,68.55],[59.1,69.5],[57.5,68.6],[57.7,66.6],[58.85,67.45],[59.5,68.62]],
    invite:["來套圈圈，我帶你找木樁。","Come along. I’ll show you the pegs."], work:["瞄準木樁，手腕輕輕往前送！","Aim for the peg and flick your wrist!"],
    audience:["套中了！換我試試看。","It landed! Can I try next?"] },
  { id:"ruby", toy:"drum", name:["Ruby · 學生鼓手","Ruby · Student drummer"],
    start:.46, speed:2.50, path:[[89.0,36.3],[88.6,38.7],[90.9,40.0],[92.1,38.1],[90.7,36.65]],
    invite:["我在練鼓！想聽我打一段嗎？","I’m practicing the drum. Want to hear a beat?"], work:["左、右、左！跟我一起打拍子。","Left, right, left! Keep the beat with me."],
    audience:["我也跟上拍子了！","I’ve got the beat too!"] }
];

export function createPerformers(helpers,students,toys) {
  const forward=new Vector3();
  function takePosition(helper) {
    helper.progress=0;
    helper.path.getPointAt(0,helper.root.position);
    helper.workAge=0;
    helper.requested=false;
    helper.played=false;
  }
  function releaseAudience(helper) {
    if (helper.audience) helper.audience.watching=null;
    helper.audience=null;
  }
  function invite(helper,animate) {
    helper.orcaRide?.end();
    if (!animate) {
      takePosition(helper);
      helper.workAge=1.35;
      helper.played=true;
      toys.activate(helper.spec.toy,false);
    } else if (helper.workAge!==null) {
      helper.workAge=0;
      helper.played=false;
    } else {
      helper.requested=true;
      helper.reverse=helper.progress<.5;
    }
    return helper.workAge===null ? helper.spec.invite : helper.spec.work;
  }
  function perform(helper,delta) {
    const working=helper.workAge!==null;
    const {body,head,arms,legs}=helper.rig;
    if (working) forward.subVectors(helper.station.position,helper.root.position);
    else {
      helper.path.getTangentAt(helper.progress,forward);
      if (helper.requested && helper.reverse) forward.negate();
    }
    const target=Math.atan2(forward.x,forward.z);
    const turn=MathUtils.euclideanModulo(target-helper.root.rotation.y+Math.PI,Math.PI*2)-Math.PI;
    helper.root.rotation.y+=turn*(delta ? 1-Math.exp(-delta*9) : 1);
    const gait=working ? 0 : Math.sin(helper.stride);
    body.position.y=.045+Math.abs(gait)*.095;
    body.rotation.x=0; head.rotation.x=0;
    legs[0].rotation.x=gait*.47;legs[1].rotation.x=-gait*.47;
    arms[0].rotation.set(-gait*.43,0,-.12);arms[1].rotation.set(gait*.43,0,.12);
    if (!working) return;
    const age=helper.workAge;
    const strength=MathUtils.smoothstep(age,0,.65)*(1-MathUtils.smoothstep(age,3.5,4.4));
    if (helper.spec.toy==="garden") {
      body.rotation.x=.21*strength;head.rotation.x=.13*strength;
      arms[0].rotation.x=-.94*strength;arms[1].rotation.set(-1.12*strength,0,.13+.26*strength);
    } else if (helper.spec.toy==="rings") {
      const toss=MathUtils.smoothstep(age,.50,1.10)*(1-MathUtils.smoothstep(age,1.25,2.0));
      arms[1].rotation.x=.35*strength-1.68*toss;body.rotation.x=.13*strength;
    } else {
      arms.forEach((arm,i)=>{arm.rotation.x=-(.78+.56*Math.sin((age-.66)*9+i*Math.PI))*strength;});
    }
  }
  function update(delta) {
    for (const helper of helpers) {
      if (helper.orcaRide) {
        helper.orcaRide.sit();
        continue;
      }
      if (delta && helper.workAge===null) {
        const sign=helper.requested && helper.reverse ? -1 : 1;
        const progress=helper.progress+sign*delta*helper.speed*(helper.requested ? 1.35 : 1)/helper.length;
        if (progress<0 || progress>=1) takePosition(helper);
        else {
          helper.progress=progress; helper.path.getPointAt(progress,helper.root.position);
          helper.stride+=delta*helper.speed*2.8;
        }
      } else if (delta) {
        helper.workAge+=delta;
        if (!helper.played && helper.workAge>=.72) {
          toys.activate(helper.spec.toy,true);
          helper.played=true;
        }
        if (!helper.audience && helper.workAge<2.0) {
          const guest=students.find(s=>{
            if (s.orcaRide || s.exchange || s.watching || s.greeting) return false;
            const distance=s.root.position.distanceToSquared(helper.root.position);
            return distance>2.2**2 && distance<8.6**2;
          });
          if (guest) { helper.audience=guest; guest.watching=helper; }
        }
        if (helper.workAge>=4.4) {
          releaseAudience(helper);
          helper.workAge=null;
        }
      }
      perform(helper,delta);
      helper.root.updateMatrixWorld(true);
    }
  }
  return {invite,update,releaseAudience,clearAudience:()=>helpers.forEach(releaseAudience)};
}
