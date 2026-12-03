import { ExtrudeGeometry, Group, MathUtils, Shape, TorusGeometry } from "three";
import { posterInks } from "./poster-inks.js?v=1";

export const fairActivities = [
  { id:"garden", icon:"🌼", label:["澆花","Water flowers"], title:["走春小花圃","Spring flower bed"], at:[33.8,74.5], speechHeight:4.1,
    result:["喝飽水了，花瓣慢慢張開！","A little water and the flowers open!"] },
  { id:"rings", icon:"◎", label:["套圈圈","Toss a ring"], title:["童玩套圈圈","Ring toss"], at:[60.4,67.1], speechHeight:4.1,
    result:["套中了！下一個木樁在哪裡？","On the peg! Which one is next?"] },
  { id:"drum", icon:"🥁", label:["打鼓","Play the drum"], title:["迎春節奏鼓","Spring festival drum"], at:[89.0,34.8], speechHeight:4.1,
    result:["咚、咚、咚！跟著鼓棒打拍子。","Boom, boom, boom! Follow the beat."] }
];

// 三個道具有各自的動作進度，點選與角色示範都會操作地圖上的同一件道具。
export function createFairToys({ site, piece, box, round, orb }) {
  const { brown, gold, coral, aqua, leaf, cream } = posterInks;
  const teal = 0x337776;
  const ring = new TorusGeometry(1,.12,8,24);
  function garden(root) {
    piece(root,box,brown,0,.35,0,3.65,.68,1.85);
    piece(root,box,0x765443,0,.71,0,3.36,.13,1.61);
    const outline = new Shape();
    for (let i=0; i<=50; i++) {
      const angle=i*Math.PI/25, radius=.55+.18*Math.cos(angle*5);
      const x=Math.cos(angle)*radius, y=Math.sin(angle)*radius;
      if (i===0) outline.moveTo(x,y); else outline.lineTo(x,y);
    }
    const petal = new ExtrudeGeometry(outline,{depth:.08,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:1});
    const flowers = [-1.05,0,1.05].map((x,i) => {
      const stalk = new Group(); stalk.position.set(x,.74,0); root.add(stalk);
      piece(stalk,round,leaf,0,.63,0,.085,1.24,.085);
      piece(stalk,orb,leaf,-.20,.68,.04,.31,.105,.14).rotation.z=-.48;
      const head = new Group(); head.position.y=1.4; head.rotation.set(-1.18,.28,0); stalk.add(head);
      piece(head,petal,[coral,gold,aqua][i],0,0,0,.91,.91,1);
      piece(head,orb,cream,0,0,.14,.19,.19,.11);
      stalk.scale.setScalar(.74);
      return {stalk,head};
    });
    const can = new Group(); can.position.set(-1.03,1.95,1.51); root.add(can);
    piece(can,round,aqua,0,0,0,.47,.67,.45);
    piece(can,ring,teal,-.48,.13,0,.35,.35,.6);
    piece(can,round,aqua,.59,.13,0,.12,.79,.12).rotation.z=-.84;
    const drops = [0,1,2].map(()=>piece(root,orb,0x4097aa,0,0,0,.085,.15,.085));
    let flower=0;
    return {
      duration:3.1, start(){flower=(flower+1)%flowers.length;},
      pose(p) {
        can.rotation.z=-.70*Math.sin(Math.PI*p);
        flowers.forEach(({stalk,head},i) => {
          const bloom=MathUtils.smoothstep(p,.14+i*.11,.75+i*.08);
          stalk.scale.setScalar(.74+.35*bloom);
          stalk.rotation.z=.11*Math.sin(p*Math.PI*3+i)*Math.sin(Math.PI*p);
          if (i===flower) head.rotation.z=p*.42;
        });
        drops.forEach((drop,i) => {
          const fall=(p*3+i/3)%1;
          drop.visible=p>.10 && p<.86;
          drop.position.set(-.22+.49*fall,1.93-fall*1.15,1.36-.75*fall);
        });
      }
    };
  }

  function ringToss(root) {
    piece(root,box,teal,0,.26,0,3.85,.49,2.0);
    piece(root,box,cream,0,.53,0,3.67,.10,1.82);
    const pegs = [[-1.22,.14],[0,-.31],[1.22,.18]];
    pegs.forEach(([x,z],i) => {
      piece(root,round,brown,x,1.11,z,.13,1.12,.13);
      piece(root,orb,[gold,coral,aqua][i],x,1.69,z,.21,.22,.21);
    });
    const hoop = piece(root,ring,coral,0,0,0,.54,.54,.74);
    hoop.rotation.x=Math.PI/2;
    let peg=0;
    return {
      duration:1.65, start(){peg=(peg+1)%pegs.length;},
      pose(p) {
        const flight=MathUtils.smoothstep(p,.06,.86), [x,z]=pegs[peg];
        hoop.position.set(MathUtils.lerp(-.58,x,flight),MathUtils.lerp(1.55,.66,flight)+2.04*Math.sin(Math.PI*flight),MathUtils.lerp(1.85,z,flight));
        hoop.rotation.set(Math.PI/2+.38*Math.sin(Math.PI*flight),.25*Math.sin(flight*Math.PI*2),0);
      }
    };
  }

  function drum(root) {
    for (const x of [-.89,.89]) piece(root,box,brown,x,.50,0,.32,.96,1.36);
    piece(root,round,coral,0,1.53,0,1.24,1.48,1.24);
    for (const y of [.88,2.18]) piece(root,round,gold,0,y,0,1.28,.14,1.28);
    const skin=piece(root,round,cream,0,2.28,0,1.18,.12,1.18);
    const ripple=piece(root,ring,gold,0,2.36,0,.60,.60,.24);
    ripple.rotation.x=Math.PI/2;
    for(let i=0;i<8;i++) {
      const angle=i*Math.PI/4;
      piece(root,orb,gold,Math.cos(angle)*1.22,1.97,Math.sin(angle)*1.22,.09,.09,.09);
    }
    const sticks=[-.51,.51].map(x=>{
      const stick=new Group();stick.position.set(x,2.73,1.46);root.add(stick);
      piece(stick,round,brown,0,0,-.54,.075,1.08,.075).rotation.x=Math.PI/2;
      piece(stick,orb,coral,0,0,-1.10,.18,.18,.18);
      return stick;
    });
    return {
      duration:2.45,
      pose(p) {
        let hit=0;
        sticks.forEach((stick,i)=>{
          const beat=Math.max(0,Math.sin(p*Math.PI*7-i*Math.PI))*Math.sin(Math.PI*p);
          stick.rotation.x=.16-.61*beat;
          hit=Math.max(hit,beat);
        });
        skin.scale.y=.12-.055*hit;
        ripple.visible=p===1 || hit>.21;
        ripple.scale.x=ripple.scale.y=.46+.53*hit;
      }
    };
  }

  const builders={garden,rings:ringToss,drum};
  const sites={}, actions=new Map();
  for (const def of fairActivities) {
    const root=site(def.id,...def.at);
    const action=builders[def.id](root);
    action.pose(0); action.elapsed=action.duration;
    sites[def.id]=root;
    actions.set(def.id,action);
  }
  function activate(id,animate) {
    const action=actions.get(id);
    action.start?.();
    action.elapsed=animate ? 0 : action.duration;
    action.pose(animate ? 0 : 1);
    return fairActivities.find(def=>def.id===id).result;
  }
  function update(delta,animate) {
    for (const action of actions.values()) {
      if (action.elapsed>=action.duration) continue;
      action.elapsed=animate ? Math.min(action.duration,action.elapsed+delta) : action.duration;
      action.pose(action.elapsed/action.duration);
    }
  }
  return {sites,activate,update};
}
