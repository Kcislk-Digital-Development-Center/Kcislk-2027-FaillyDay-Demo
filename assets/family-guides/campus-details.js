import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshLambertMaterial,
  Object3D, SphereGeometry, Color } from "three";
import { posterInks } from "./poster-inks.js?v=1";

// 以原圖百分比落點配置可辨識的攤車、桌椅與器材；同一種幾何一起繪製，手機也不用逐件送出。
export function createCampusDetails(size) {
  const group=new Group(), anchor=new Object3D(), item=new Object3D();
  const shapes={
    box:new BoxGeometry(1,1,1), cylinder:new CylinderGeometry(1,1,1,20),
    ball:new SphereGeometry(1,14,10), cone:new ConeGeometry(1,1,12)
  };
  const batches={box:[],cylinder:[],ball:[],cone:[]};
  const { brown: wood, cream, aqua, coral, gold, leaf } = posterInks;
  const ink=0x484a40;

  function site(u,v,yaw,floor=.14) {
    anchor.position.set((u/100-.5)*size.width,floor,(v/100-.5)*size.depth);
    anchor.rotation.y=yaw;
    anchor.updateMatrix();
  }
  function draw(shape,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    item.position.set(x,y,z);
    item.rotation.set(rx,ry,rz);
    item.scale.set(w,h,d);
    item.updateMatrix();
    batches[shape].push({matrix:new Matrix4().multiplyMatrices(anchor.matrix,item.matrix),tint});
  }
  const box=(...args)=>draw("box",...args), round=(...args)=>draw("cylinder",...args), ball=(...args)=>draw("ball",...args);

  function truck(u,v,angle,color) {
    site(u,v,angle);
    box(ink,0,.72,0,7.8,.48,2.85);
    box(color,.73,2.28,0,6.05,2.94,2.96);
    box(color,-3.01,1.62,0,1.92,1.66,2.81);
    box(cream,-2.93,2.78,0,1.67,1.13,2.72);
    box(0x517579,-3.07,2.79,1.375,1.1,.72,.07);
    box(0x64848c,-3.78,2.79,0,.07,.7,2.32);
    box(cream,.72,3.8,0,6.16,.22,3.05);
    for(const x of [-2.68,2.63])for(const z of [-1.45,1.45]){
      round(ink,x,.67,z,.67,.26,.67,Math.PI/2);
      round(cream,x,.67,z*1.09,.32,.06,.32,Math.PI/2);
    }
    box(ink,1,2.61,1.52,3.96,1.36,.10);
    box(wood,1,1.91,1.82,4.16,.16,.75);
    for(let i=0;i<7;i++)box(i%2?cream:gold,-.91+i*.63,3.39,1.99,.64,.14,1.15,-.13);
    for(const x of [.18,1.12,1.8])round(cream,x,2.18,1.85,.15,.40,.15);
    for(const z of [-1.02,1.02])ball(gold,-4.04,1.46,z,.085,.17,.19);
    box(cream,-4.03,.93,0,.24,.20,2.7);
  }

  function table(x,z,w,d) {
    box(wood,x,1.48,z,w,.21,d);
    for(const sx of [-1,1])for(const sz of [-1,1])
      box(ink,x+sx*(w/2-.23),.73,z+sz*(d/2-.21),.19,1.41,.18);
  }
  function bench(x,z) {
    for(const i of [-1,0,1])box(wood,x,1.0,z+i*.28,3.45,.16,.23);
    for(const dx of [-1.18,1.18])box(ink,x+dx,.51,z,.27,.91,.73);
  }
  function picnic(u,v,angle,color) {
    site(u,v,angle);
    table(0,0,3.65,1.74);
    bench(0,-1.58);bench(0,1.58);
    round(wood,0,2.94,0,.095,3.04,.095);
    draw("cone",color,0,4.51,0,2.65,1.0,2.65);
    ball(cream,0,5.06,0,.14,.14,.14);
  }
  function tea(u,v,angle,floor) {
    site(u,v,angle,floor);
    table(0,0,4.65,2.10);
    round(ink,-1.14,2.15,-.08,.56,1.1,.56);
    round(gold,-1.14,2.75,-.08,.58,.11,.58);
    ball(0x507f79,.5,1.99,0,.67,.50,.55);
    round(cream,.5,2.42,0,.36,.14,.36);
    ball(wood,.5,2.55,0,.13,.09,.13);
    round(0x507f79,-.11,2.11,.14,.15,.79,.15,0,0,-.8);
    for(let j=0;j<3;j++)round(cream,.83+j*.42,1.79,.69,.17,.34,.17);
    box(coral,0,1.09,1.09,4.25,.67,.11);
  }

  function produce(u,v,angle,floor) {
    site(u,v,angle,floor);
    for(const [x,z] of [[-1.16,0],[1.15,.25],[.08,-1.69]]){
      box(wood,x,.46,z,2.07,.62,1.5);
      for(let j=0;j<3;j++)for(let i=0;i<2;i++){
        const cx=x+(j-1)*.55,cz=z+(i-.5)*.54;
        ball((j+i)%2?gold:coral,cx,.88,cz,.29,.34,.29);
        ball(leaf,cx+.09,1.19,cz,.13,.055,.19);
      }
      for(const edge of [-1,1])for(let h=0;h<2;h++)
        box(0xb68b61,x,.45+h*.38,z+edge*.77,2.18,.14,.10);
    }
  }
  function craftTable(u,v,angle,floor) {
    site(u,v,angle,floor);
    table(0,0,4.7,2.18);
    for(const x of [-1.28,-.62,.04])box(coral,x,1.62,.38,.53,.058,.91,0,x*.15);
    round(wood,1.08,1.9,-.17,.28,1.05,.28,0,0,Math.PI/2);
    box(ink,1.04,1.81,.52,.17,.15,.91);
    round(cream,-1.36,1.87,-.54,.24,.48,.24);
    for(const x of [-1.48,-1.3])round(wood,x,2.17,-.54,.045,.55,.045,0,0,x+.32);
  }
  function quietCorner(u,v,angle,floor) {
    site(u,v,angle,floor);
    for(const [i,color] of [aqua,leaf,gold].entries()){
      const x=(i-1)*1.65;
      box(color,x,.09,0,1.35,.08,3.6);
      round(color,x,.26,-1.66,.25,1.36,.25,0,0,Math.PI/2);
    }
    round(wood,2.87,.44,.34,.72,.83,.72);
    ball(gold,2.87,1.0,.34,.62,.33,.62);
  }

  truck(48.8,50.9,-.48,coral);
  truck(58.0,53.4,-.65,aqua);
  tea(59.8,63.4,.12,.24);
  tea(57.6,79.3,-.23,4.95);
  picnic(45.1,48.4,-.55,gold);
  picnic(61.4,71.3,-.35,aqua);
  picnic(42.3,39.8,-.15,cream);
  craftTable(45.2,29.5,-.28,.22);
  craftTable(69.6,33.9,.55,7.58);
  produce(45.6,62.5,-.45,5.68);
  quietCorner(25.6,55.0,-.16,5.76);
  site(87.5,27.2,-.43);bench(0,0);bench(0,2.4);

  const material=new MeshLambertMaterial({color:0xffffff}), tint=new Color();
  for(const [key,instances] of Object.entries(batches)){
    const mesh=new InstancedMesh(shapes[key],material,instances.length);
    instances.forEach(({matrix,tint:color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color));});
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}
