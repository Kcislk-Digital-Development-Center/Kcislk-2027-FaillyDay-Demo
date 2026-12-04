import { Box3, MathUtils, Raycaster, Vector3 } from "three";

// 正交鏡頭的視線互相平行。從道具與示範動作往鏡頭取樣，只在使用者要求近看時選一次角度。
export function choosePropView(prop, preferred, obstacles, guide = null, helper = null) {
  const box = new Box3().setFromObject(prop);
  const center = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3());
  const distance = preferred.length();
  const ray = new Raycaster(undefined, undefined, .07, distance);
  const blockers = obstacles.map(root => {
    root.updateWorldMatrix(true, false);
    return { root, box: new Box3().setFromObject(root) };
  }).filter(entry => entry.box.max.y > box.min.y && entry.box.distanceToPoint(center) < distance);
  const left = center.clone(), right = center.clone();
  const samples = [
    { point: center, owner: prop }, { point: left, owner: prop }, { point: right, owner: prop },
    { point: center.clone().setY(box.min.y + size.y * .20), owner: prop },
    { point: center.clone().setY(box.min.y + size.y * .83), owner: prop }
  ];
  if (guide) samples.push(
    { point: guide.duty.station.grip.getWorldPosition(new Vector3()), owner: prop, weight: 2 },
    { point: guide.root.localToWorld(guide.head.clone()), owner: guide.body, weight: 2 }
  );
  if (helper) {
    const face=new Vector3(0,3.6,0);
    samples.push(
      { point:helper.root.position.clone().add(face),owner:helper.collider,weight:2 },
      { point:helper.path.getPointAt(0).add(face),owner:helper.collider,weight:2 }
    );
  }

  const yaw = Math.atan2(preferred.x, preferred.z);
  const elevation = Math.atan2(preferred.y, Math.hypot(preferred.x, preferred.z));
  const candidates = [[0, 0], [-25, 0], [25, 0], [0, 14], [-45, 0], [45, 0], [-30, 18], [30, 18], [0, 28]];
  if (helper || prop.userData.chairman) candidates.push([-125,0],[125,0],[-105,12],[105,12]);
  // 風車葉片、燈籠架都有中空處。近看時也要避開整個輪廓，不能只靠網格相交。
  const silhouettes=blockers.filter(({root})=>root!==prop && (root.userData.toyId || root.userData.stationGuide))
    .map(({box})=>box.clone().expandByScalar(.8));
  let best = preferred, fewest = Infinity;
  for (const [turn, lift] of candidates) {
    const heading = yaw + MathUtils.degToRad(turn);
    const pitch = Math.min(elevation + MathUtils.degToRad(lift), MathUtils.degToRad(75));
    const direction = new Vector3(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch));
    const side = new Vector3(Math.cos(heading), 0, -Math.sin(heading));
    const spread = .32 * (Math.abs(side.x) * size.x + Math.abs(side.z) * size.z);
    left.copy(center).addScaledVector(side, -spread);
    right.copy(center).addScaledVector(side, spread);
    let blocked = 0;
    for (const { point, owner, weight = 1 } of samples) {
      ray.set(point, direction);
      if (silhouettes.some(box=>ray.ray.intersectsBox(box))) blocked+=weight;
      if (blockers.some(({ root, box }) => root !== owner && ray.ray.intersectsBox(box)
        && ray.intersectObject(root, true).length > 0)) blocked += weight;
      if (blocked >= fewest) break;
    }
    if (blocked < fewest) {
      fewest = blocked;
      best = turn || lift ? direction.multiplyScalar(distance) : preferred;
      if (!blocked) break;
    }
  }
  return best;
}
