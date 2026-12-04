import { CircleGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { createSmilingChairman } from "./chairman-model.js?v=4";

import { createChairmanWalk } from "./chairman-walk.js?v=1";

const reach = 4.8;
const leave = 6.6;
const flightSeconds = 1.15;
const displaySeconds = 3.0;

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
  let recipient = null;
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
    recipient = person;
    group.dispatchEvent({type:"envelope-given",person,visitor:person===guest,animated});
  }

  function greetVisitor(camera, animated) {
    camera.getWorldDirection(facing).negate().setY(0).normalize();
    guest.root.position.copy(group.position).addScaledVector(facing, 3.7);
    guest.root.position.x += facing.z*2.2;
    guest.root.position.z -= facing.x*2.2;
    give(guest, animated);
  }

  function leaveVisitor() {
    const gift = deliveries.get(guest);
    if (gift) parcels.remove(gift.parcel);
    deliveries.delete(guest);
    if (recipient === guest) recipient = null;
  }

  function update(people, camera, delta, animated) {
    const walking=animated && !deliveries.size && delta>0;
    if (walking) route.walk(delta, people);
    root.position.y=walking ? .052*Math.abs(Math.sin(route.distance*1.85)) : 0;
    root.rotation.z=walking ? .013*Math.sin(route.distance*1.85) : 0;
    for (const person of people) {
      const p = person.root.position, center = group.position;
      const distance = Math.hypot(p.x-center.x, p.z-center.z);
      const eligible = !person.orcaRide && person.phase !== "carried" && Math.abs(p.y-center.y) < 1.5;
      if (!eligible || distance > leave) inside.delete(person);
      if (eligible && distance <= reach && !inside.has(person)) {
        inside.add(person);
        give(person, animated);
      }
    }
    for (const [person, gift] of deliveries) {
      const gone = person !== guest && (!inside.has(person) || person.orcaRide);
      const seconds=(performance.now()-gift.started)/1000;
      if (Math.max(gift.age,seconds) >= displaySeconds || (!animated && gone)) {
        parcels.remove(gift.parcel);
        deliveries.delete(person);
        if (recipient === person) recipient = null;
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
    const direction = recipient ? facing.subVectors(recipient.root.position, group.position) : route.heading;
    const target = Math.atan2(direction.x, direction.z);
    const turn = Math.atan2(Math.sin(target-root.rotation.y), Math.cos(target-root.rotation.y));
    root.rotation.y += turn * (animated ? 1-Math.exp(-delta*5) : 1);
    head.rotation.x = restingPitch + (recipient && animated ? .05*Math.sin(Math.PI*Math.min(1,deliveries.get(recipient).age/flightSeconds)) : 0);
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

  return {group, parcels, update, greetVisitor, leaveVisitor, disposeTextures,
    get recipient() { return recipient === guest ? null : recipient; }
  };
}
