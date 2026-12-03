import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial,
  SphereGeometry
} from "three";
import { posterInks } from "./poster-inks.js?v=1";
import { createFairToys, fairActivities } from "./campus-fair.js?v=1";

export const toyActions = [
  {id:"lantern",icon:"🏮",label:["點花燈","Lanterns"],title:["花燈架","Lantern arch"]},
  {id:"pinwheel",icon:"✥",label:["轉風車","Pinwheel"],title:["紙風車","Paper pinwheel"]},
  {id:"fortune",icon:"🎋",label:["抽春籤","Draw a wish"],title:["新春籤筒","New Year wishes"],speechHeight:5.5},
  ...fairActivities
];

const wishes=[
  ["春風送暖，好事成雙！","A warm spring breeze brings twice the joy!"],
  ["新歲平安，笑口常開！","May the new year bring peace and laughter!"],
  ["福氣滿袋，帶回家分享！","A pocketful of luck to share at home!"],
  ["步步生花，好運到家！","May good luck follow you home!"]
];

export function createCampusToys(size) {
  const group=new Group(), teal=0x377778;
  const {brown:wood, gold, coral:red} = posterInks;
  const box=new BoxGeometry(), round=new CylinderGeometry(1,1,1,16), orb=new SphereGeometry(1,16,12);
  const materials=new Map();
  function mat(color) {
    if(!materials.has(color)) materials.set(color,new MeshLambertMaterial({color}));
    return materials.get(color);
  }
  function piece(parent,shape,color,x,y,z,w,h,d) {
    const mesh=new Mesh(shape,typeof color==="number" ? mat(color) : color);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
  }
  function site(id,u,v) {
    const root=new Group();
    root.position.set((u/100-.5)*size.width,.26,(v/100-.5)*size.depth);
    root.userData.toyId=id;
    group.add(root);
    return root;
  }

  const lantern=site("lantern",42.4,26.2), shades=[];
  lantern.rotation.y=.18;
  for(const x of [-2.8,2.8]) {
    piece(lantern,round,teal,x,.22,0,.55,.4,.55);
    piece(lantern,round,wood,x,2.77,0,.19,5.4,.19);
    piece(lantern,orb,gold,x,5.58,0,.3,.34,.3);
  }
  piece(lantern,box,wood,0,5.22,0,6.40,.24,.33);
  const silk=new MeshLambertMaterial({color:red}), bright=new Color(posterInks.orange), unlit=new Color(red);
  for(const [i,x] of [-1.76,0,1.76].entries()) {
    const hanger=new Group();
    hanger.position.set(x,5.19,.04);lantern.add(hanger);shades.push(hanger);
    const h=i===1 ? .91 : .62;
    piece(hanger,round,gold,0,-h*.45,0,.047,h,.047);
    piece(hanger,orb,silk,0,-h-.59,0,.69,.76,.62);
    for(const y of [-h+.02,-h-1.15]) piece(hanger,round,gold,0,y,0,.40,.15,.38);
    for(const s of [-1,0,1]) piece(hanger,round,gold,s*.095,-h-1.46,0,.04,.54,.045);
  }
  const pinwheel=site("pinwheel",62.5,65.9);
  piece(pinwheel,round,teal,0,.23,0,.85,.42,.85);
  piece(pinwheel,round,wood,0,2.18,0,.18,4.18,.18);
  const wheel=new Group();wheel.position.set(0,4.23,.25);pinwheel.add(wheel);
  function facet(points,color) {
    const geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(points,3));geometry.computeVertexNormals();
    const material=new MeshLambertMaterial({color,side:DoubleSide});
    return new Mesh(geometry,material);
  }
  for(const [i,col] of [red,gold,posterInks.aqua,posterInks.leaf].entries()) {
    const blade=new Group();blade.rotation.z=i*Math.PI/2;
    blade.add(facet([0,0,.13,2.02,.42,0,1.86,1.57,-.05],col),
      facet([0,0,.13,1.86,1.57,-.05,.82,.95,.50],new Color(col).multiplyScalar(.75)));
    wheel.add(blade);
  }
  piece(wheel,orb,gold,0,0,.27,.27,.27,.16);

  const fortune=site("fortune",87.2,20.5);
  piece(fortune,round,teal,0,.28,0,1.48,.54,1.48);
  piece(fortune,round,wood,0,1.05,0,.69,1.32,.69);
  piece(fortune,round,gold,0,1.71,0,1.48,.22,1.48);
  const cup=new Group();cup.position.y=1.83;fortune.add(cup);
  piece(cup,new CylinderGeometry(1,.82,1,12),red,0,.84,0,.85,1.68,.85);
  for(const y of [.17,1.61]) piece(cup,round,gold,0,y,0,y>1 ? .88 : .75,.13,y>1 ? .88 : .75);
  piece(cup,round,0x713d32,0,1.689,0,.76,.03,.76);
  piece(cup,box,gold,0,.9,.785,.60,.60,.069).rotation.z=Math.PI/4;
  let slip;
  for(let i=0;i<7;i++) {
    const angle=i*2.4,r=i===0 ? 0 : .47;
    const stick=new Group();
    stick.position.set(Math.sin(angle)*r,1.6,Math.cos(angle)*r);
    stick.rotation.set(Math.cos(angle)*r*.35,angle,Math.sin(angle)*r*.4);
    cup.add(stick);
    piece(stick,box,0xf3d89d,0,.50,0,.17,1.40+(i%3)*.1,.075);
    piece(stick,box,red,0,1.18+(i%3)*.045,0,.178,.19,.082);
    if(i===0) slip=stick;
  }

  const fair=createFairToys({site,piece,box,round,orb});
  const sites={lantern,pinwheel,fortune,...fair.sites};
  let lit=false, swing=0, speed=0, shake=0, drawn=false, wish=-1;
  function activate(id,animate=true) {
    if(id==="lantern") {
      lit=!lit;
      silk.color.copy(lit ? bright : unlit);
      silk.emissive.setHex(lit ? 0xd86b14 : 0x000000);silk.emissiveIntensity=.62;
      swing=animate ? 1 : 0;
      return lit ? ["花燈亮了！","The lanterns are glowing!"] : ["花燈熄了，再點一次就會亮。","Lanterns off. Tap to light them again."];
    }
    if(id==="pinwheel") {
      if(animate) speed=Math.min(speed+11,19);
      else wheel.rotation.z+=Math.PI/4;
      return ["春風來了，風車轉囉！","A spring breeze for the pinwheel!"];
    }
    if(id==="fortune") {
      wish=(wish+1)%wishes.length;
      drawn=true;shake=animate ? 1 : 0;
      slip.position.y=animate ? 1.6 : 2.76;
      return wishes[wish];
    }
    if (fair.sites[id]) return fair.activate(id,animate);
  }
  function update(delta,animate) {
    fair.update(delta,animate);
    if(!animate) {speed=0;swing=0;shake=0;}
    swing=Math.max(0,swing-delta*.56);
    for(const [i,s] of shades.entries()) s.rotation.z=Math.sin((1-swing)*12+i*.32)*swing*.15;
    wheel.rotation.z-=speed*delta;speed*=Math.exp(-delta*1.3);
    shake=Math.max(0,shake-delta*.86);
    cup.rotation.z=Math.sin((1-shake)*18)*shake*.20;
    if(drawn) slip.position.y=1.60+1.16*(1-shake);
  }
  return {group,sites,activate,update};
}
