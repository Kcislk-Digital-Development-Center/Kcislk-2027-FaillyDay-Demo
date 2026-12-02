import { Group, MathUtils, TorusGeometry } from "three";

const { smoothstep } = MathUtils;
const wood = 0x99674a, dark = 0x654937, bamboo = 0xd8aa60;
const teal = 0x488786, red = 0xd95840, gold = 0xf0c24c, cream = 0xfff0d0;

// 每項道具都有實際握點，角色的手會跟著鍋蓋、印章、謎牌或鑼槌移動。
export function createStations({ solid, oval, stroke, disk, block }) {
  function part(parent, x, y, z) {
    const object = new Group();
    object.position.set(x,y,z);
    parent.add(object);
    return object;
  }

  function box(parent, color, x, y, z, w, h, d) {
    return solid(parent,block,color,x,y,z,w,h,d);
  }

  function round(parent, color, x, y, z, r, h) {
    return solid(parent,disk,color,x,y,z,r,h,r);
  }

  function counter(parent, topColor) {
    for (const x of [-1.48,1.48]) for (const z of [-.95,.95]) {
      box(parent,wood,x,.86,z,.28,1.6,.28);
    }
    box(parent,teal,0,1.05,0,3.22,.78,1.96);
    box(parent,topColor,0,1.76,0,3.95,.3,2.72);
  }

  function frame(parent) {
    for (const x of [-1.85,1.85]) {
      box(parent,dark,x,.14,0,.68,.28,1.45);
      box(parent,wood,x,1.93,0,.29,3.65,.31);
    }
    box(parent,wood,0,3.84,0,4.25,.36,.42);
  }

  function steamer() {
    const group = new Group();
    counter(group,cream);
    round(group,bamboo,0,2.4,0,1.37,.95);
    round(group,dark,0,2.91,0,1.28,.09);
    for (const y of [2.04,2.4,2.72]) round(group,wood,0,y,0,1.39,.09);
    for (const [x,z] of [[-.55,.3],[.55,.32],[0,-.57]]) oval(group,cream,x,3,z,.44,.32,.44);
    const hinge = part(group,0,2.93,-1.2);
    round(hinge,bamboo,0,.06,1.21,1.45,.21);
    round(hinge,wood,0,.19,1.21,1.31,.065);
    oval(hinge,bamboo,0,.24,1.21,1.22,.16,1.22);
    const grip = oval(hinge,dark,.03,.48,1.77,.28,.19,.18);
    const steam = [-.61,.03,.6].map((x,i) =>
      stroke(group,0xfff9e7,[[x,0,.1],[x+.5,.6,.05],[x-.14,1.17,.15+i*.1]],.095));
    return {group,grip,perform(p) {
      const open = smoothstep(p,.15,.36)*(1-smoothstep(p,.66,.86));
      hinge.rotation.x = -1.23*open;
      steam.forEach((wisp,i) => {
        const rise = (p*3.4+i*.30)%1;
        wisp.visible = open>.3;
        wisp.position.y = 3.02 + rise*1.25;
        wisp.scale.setScalar(.34 + .57*open*Math.sin(rise*Math.PI));
      });
    }};
  }

  function stamp() {
    const group = new Group();
    counter(group,bamboo);
    const envelope = part(group,0,1.95,.1);
    box(envelope,red,0,0,0,2.16,.08,1.6);
    const seal = box(envelope,gold,0,.06,0,.66,.055,.66);
    seal.rotation.y = Math.PI/4;
    for (const z of [-.85,-.6]) box(group,red,1.43,1.98,z,.66,.09,.47);
    const stampBlock = part(group,0,2.98,.1);
    box(stampBlock,wood,0,0,0,1.04,.42,.92);
    box(stampBlock,red,0,-.25,0,.86,.09,.75);
    round(stampBlock,teal,0,.44,0,.23,.54);
    const grip = oval(stampBlock,dark,0,.76,0,.36,.17,.33);
    return {group,grip,perform(p) {
      const down = smoothstep(p,.21,.36)*(1-smoothstep(p,.47,.67));
      stampBlock.position.y = 2.98 - .69*down;
      seal.visible = p>=.35 && p<.94;
      envelope.position.x = .95*smoothstep(p,.66,.86)*(1-smoothstep(p,.94,1));
    }};
  }

  function riddle() {
    const group = new Group();
    frame(group);
    const lantern = part(group,-1.05,3.62,0);
    round(lantern,gold,0,-.24,0,.12,.46);
    oval(lantern,red,0,-.94,0,.65,.72,.63);
    round(lantern,gold,0,-1.56,0,.32,.14);
    round(lantern,gold,0,-1.86,0,.09,.48);
    const rack = part(group,.65,2.05,0);
    rack.rotation.x = -.32;
    const sign = part(rack,0,0,0);
    box(sign,red,0,0,0,1.85,2.16,.21);
    box(sign,teal,0,0,-.12,1.82,2.1,.08);
    stroke(sign,cream,[[-.38,.34,.16],[.09,1,.16],[.4,.49,.16]],.105);
    stroke(sign,cream,[[.4,.49,.16],[.6,.17,.16],[0,-.06,.16]],.105);
    oval(sign,cream,0,-.53,.16,.12,.12,.07);
    box(sign,gold,0,0,-.2,.78,.78,.09).rotation.z=Math.PI/4;
    const grip = part(sign,.85,-.52,.16);
    return {group,grip,perform(p) {
      const flip = smoothstep(p,.19,.47)*(1-smoothstep(p,.69,.91));
      sign.rotation.y = Math.PI*flip;
      lantern.rotation.z = Math.sin(p*Math.PI*5)*flip*.15;
    }};
  }

  function gong() {
    const group = new Group();
    frame(group);
    const hanger = part(group,0,3.65,0);
    for (const x of [-.63,.63]) box(hanger,dark,x,-.4,0,.09,.88,.1);
    const face = part(hanger,0,-1.62,0);
    solid(face,disk,bamboo,0,0,0,1.42,.27,1.42).rotation.x=Math.PI/2;
    const ring = solid(face,new TorusGeometry(1.09,.095,8,30),gold,0,0,.16);
    oval(face,gold,0,0,.23,.42,.41,.19);
    const mallet = part(group,-1.1,1.09,1.18);
    const grip = part(mallet,0,.35,0);
    const shaft = box(mallet,dark,0,.79,0,.16,1.58,.16);
    shaft.rotation.z = -.27;
    oval(mallet,red,.23,1.57,0,.35,.35,.35);
    return {group,grip,perform(p) {
      const hit = .39;
      const lead = smoothstep(p,.12,.28)*(1-smoothstep(p,.28,hit));
      const strike = smoothstep(p,.28,hit)*(1-smoothstep(p,hit,.64));
      mallet.rotation.set(lead*.48-strike*.49,0,-.65*strike);
      const elapsed = Math.max(0,p-hit);
      const decay = Math.exp(-elapsed*7)*(1-smoothstep(p,.84,1));
      hanger.rotation.x = Math.sin(elapsed*38)*decay*.36;
      ring.scale.setScalar(1+Math.abs(Math.sin(elapsed*28))*decay*.24);
    }};
  }

  return {green:steamer,aqua:stamp,elementary:riddle,secondary:gong};
}
