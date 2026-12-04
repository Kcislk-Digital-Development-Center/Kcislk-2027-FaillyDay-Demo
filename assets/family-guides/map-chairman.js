import { CircleGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { createSmilingChairman } from "./chairman-model.js?v=4";

import { createChairmanWalk } from "./chairman-walk.js?v=2";

const reach = 5.8;
const leave = 8;
const notice = 13;
const flightSeconds = 1.15;
const displaySeconds = 4.6; // 留到收禮者說完拜年詞。

// 迎賓鑼旁的步道同時經過學生與校長。距離使用校園世界座標，樓層不同不算相遇。
export function createMapChairman(size, roofs, landmarks) {
  const group = new Group();
  const { root, head, envelope, packetBody } = createSmilingChairman({ detail: "map" });
  const restingPitch = head.rotation.x;
  root.scale.setScalar(1.34);
  group.position.set((.814 - .5) * size.width, .22, (.1645 - .5) * size.depth);
  group.userData.chairman = true;
  const route = createChairmanWalk(size, roofs, landmarks, group.position);
  root.traverse(part => { part.castShadow = false; });
  const shade = new Mesh(new CircleGeometry(1.24, 24),
    new MeshBasicMaterial({color:0x62503f, transparent:true, opacity:.22, depthWrite:false}));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = .025;
  group.add(shade, root);
  const parcels = new Group();
  parcels.name = "紅包發放";
  const inside = new Set(), deliveries = new Map();
  const destination = new Vector3(), facing = new Vector3();
  const greetedAtDistance = new WeakMap();
  let recipient = null, bowAge = 0;
  const guest = {id:"visitor",root:new Group(), headHeight:4.2};

  function give(person, animated) {
    const previous = deliveries.get(person);
    if (previous) parcels.remove(previous.parcel);
    const parcel = packetBody.clone();
    parcel.name = "祝福紅包";
    parcel.userData.recipient = person.id || "visitor";
    parcel.scale.setScalar(2);
    parcels.add(parcel);
    deliveries.set(person, { parcel, from:envelope.getWorldPosition(new Vector3()), started:performance.now(), age:animated ? 0 : flightSeconds });
    if(person!==guest) greetedAtDistance.set(person,route.distance);
    recipient = person;
    bowAge = 0;
    group.dispatchEvent({type:"envelope-given",person,visitor:person===guest,animated});
  }

  function faceVisitor(camera) {
    camera.getWorldDirection(facing).negate().setY(0).normalize();
    guest.root.position.copy(group.position).addScaledVector(facing, 3.7);
    guest.root.position.x += facing.z*2.2;
    guest.root.position.z -= facing.x*2.2;
    bowAge = 0;
    return guest;
  }

  function greetVisitor(camera, animated) {
    faceVisitor(camera);
    give(guest, animated);
    return guest;
  }

  function leaveVisitor() {
    const gift = deliveries.get(guest);
    if (gift) parcels.remove(gift.parcel);
    deliveries.delete(guest);
    if (recipient === guest) recipient = null;
  }

  function update(people, camera, delta, animated, greetingVisitor=false) {
    let nearby=null, nearestDistance=notice;
    for (const person of people) {
      const p=person.root.position, center=group.position;
      const eligible=!person.orcaRide && person.phase!=="carried" && Math.abs(p.y-center.y)<1.5;
      const distance=Math.hypot(p.x-center.x,p.z-center.z);
      if(!eligible || distance>leave) inside.delete(person);
      if(!eligible || inside.has(person)) continue;
      if(distance<=reach) {
        inside.add(person);
        give(person,animated);
      } else if(distance<nearestDistance && route.distance-(greetedAtDistance.get(person) ?? -Infinity)>16) {
        nearby=person;
        nearestDistance=distance;
      }
    }
    const before=route.distance;
    if(animated && !deliveries.size && !greetingVisitor) route.walk(delta,people,nearby,reach);
    const step=route.distance>before ? Math.sin(route.distance*2.05) : 0;
    root.position.y=.032*step*step;
    root.rotation.z=.008*step;
    for (const [person, gift] of deliveries) {
      const gone = person !== guest && (!inside.has(person) || person.orcaRide);
      const seconds=(performance.now()-gift.started)/1000;
      if (Math.max(gift.age,seconds) >= displaySeconds || (!animated && gone)) {
        parcels.remove(gift.parcel);
        deliveries.delete(person);
        if (recipient === person) recipient = deliveries.size ? [...deliveries.keys()].at(-1) : null;
        continue;
      }
      gift.age = animated ? Math.max(gift.age + delta,seconds) : Math.max(flightSeconds, gift.age);
      destination.copy(person.root.position);
      destination.y += (person.headHeight || 5.9) * .61;
      camera.getWorldDirection(facing).negate().setY(0).normalize();
      destination.addScaledVector(facing, .88);
      const t = MathUtils.smoothstep(gift.age, 0, flightSeconds);
      gift.parcel.position.lerpVectors(gift.from, destination, t);
      gift.parcel.position.y += 1.25 * Math.sin(Math.PI*t);
      gift.parcel.quaternion.copy(camera.quaternion);
      gift.parcel.rotateZ(.13 * Math.sin(Math.PI*t) - .10);
    }
    const listener=greetingVisitor || deliveries.has(guest) ? guest : recipient;
    const direction=listener ? facing.subVectors(listener.root.position,group.position) : route.heading;
    const target = Math.atan2(direction.x, direction.z);
    const turn = Math.atan2(Math.sin(target-root.rotation.y), Math.cos(target-root.rotation.y));
    root.rotation.y += turn * (animated ? 1-Math.exp(-delta*3.7) : 1);
    bowAge=listener && animated ? bowAge+delta : 0;
    head.rotation.x=restingPitch+.13*Math.sin(Math.PI*Math.min(1,bowAge/1.4));
  }

  // 模型和傳遞中的紅包共用布料、印花與幾何，離開地圖時只釋放一次印花。
  function disposeTextures() {
    const textures = new Set();
    root.traverse(part => {
      for (const texture of [part.material?.map, part.material?.bumpMap]) {
        if (texture) textures.add(texture);
      }
    });
    for (const texture of textures) texture.dispose();
  }

  return {group, parcels, update, greetVisitor, faceVisitor, leaveVisitor, disposeTextures,
    isGreeting(person) { return deliveries.has(person); },
    get recipient() { return recipient === guest ? null : recipient; }
  };
}
