import { Box3, BoxGeometry, CatmullRomCurve3, CircleGeometry, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { createDirectorSun } from "./director-sun/model.js?v=2";

// 從中庭草地出發，沿風味聚落的外側步道繞回文化體驗區。
const promenade = [
  [47.7,43],[48.15,46.45],[49.65,47.65],[50.95,48.35],[51.48,49.65],[51.43,51.25],[51.25,54],[51.3,57.7],[52.2,60.8],
  [53.45,63],[55.8,65.3],[56.1,67.2],[54.2,68.2],[51.5,62],[49.2,56.9],
  [45.8,54],[42.7,51.6],[39,50],[35.4,48],[34.8,43.7],[34.45,39.4],
  [34.55,37.2],[36.6,34],[37.3,29.1],[37.6,25.6],[38.5,23.4],[42,22.5],
  [45.6,21.8],[46.9,22.7],[49.5,27],[50,30.5],[49.6,34.3],[48.7,38.8]
];

/** 建立慧璟總監和她的散步路線，互動時原地轉向訪客。 */
export function createMapDirectorSun(size, landingSurfaces) {
  const root = new Group();
  const label=["慧璟總監","Director Hui-Jing"];
  root.name = label[0];
  const path=new CatmullRomCurve3(promenade.map(([u,v])=>new Vector3(
    (u/100-.5)*size.width,0,(v/100-.5)*size.depth)),true);
  const length=path.getLength(), heading=new Vector3();
  const ground=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,3);
  landingSurfaces.forEach(surface=>surface.updateWorldMatrix(true,false));
  let distance=0, greetingTime=0;
  function standOnPath() {
    path.getPointAt(distance/length,root.position);
    ground.ray.origin.copy(root.position).y=2;
    root.position.y=ground.intersectObjects(landingSurfaces,false)[0]?.point.y ?? 0;
  }
  standOnPath();
  root.rotation.y = .16;

  const model = createDirectorSun({ detail: "map" });
  model.scale.multiplyScalar(1.46);
  const rightLeg=model.getObjectByName("right-leg"), leftLeg=model.getObjectByName("left-leg");
  const skirt=model.getObjectByName("skirt-waist"), neck=model.getObjectByName("neck-pivot");
  const rest=neck.rotation.clone();
  const textures = new Set();
  model.traverse(part => {
    if (!part.isMesh) return;
    part.castShadow = part.receiveShadow = false;
    if (part.material.map) textures.add(part.material.map);
  });
  const bounds = new Box3().setFromObject(model);
  const span = bounds.getSize(new Vector3());
  const collider = new Mesh(new BoxGeometry(span.x, span.y, span.z), new MeshBasicMaterial({ visible: false }));
  collider.position.copy(bounds.getCenter(new Vector3()));
  collider.userData.directorSun = true;

  const shadow = new Mesh(new CircleGeometry(1.34, 28),
    new MeshBasicMaterial({ color: 0x655343, transparent: true, opacity: .20, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = .68;
  shadow.position.y = .02;
  root.add(shadow, model, collider);
  function update(camera,delta,animated,visitorGreeting,neighbor=null) {
    const greeting=visitorGreeting || neighbor!==null;
    const walking=animated && delta>0 && !greeting;
    if (walking) {
      distance=(distance+2.65*delta)%length;
      standOnPath();
      path.getTangentAt(distance/length,heading);
    } else if (visitorGreeting) {
      camera.getWorldDirection(heading).negate();
    } else if (neighbor) {
      heading.subVectors(neighbor,root.position);
    }
    if ((walking || greeting) && Math.hypot(heading.x,heading.z)>.001) {
      const difference=Math.atan2(heading.x,heading.z)-root.rotation.y;
      root.rotation.y+=Math.atan2(Math.sin(difference),Math.cos(difference))*(animated ? 1-Math.exp(-delta*6) : 1);
    }
    // 每一步的擺腿、裙襬與重心都以走過的距離計算，掉幀時不會加快踏步。
    const phase=distance*Math.PI/1.13, stride=animated && !greeting ? Math.sin(phase) : 0;
    rightLeg.rotation.x=-.27*stride; leftLeg.rotation.x=.27*stride;
    skirt.rotation.set(.013*Math.abs(stride),.025*stride,-.017*stride);
    model.position.y=.045*stride*stride;
    model.rotation.z=.012*stride;
    greetingTime=greeting && animated ? greetingTime+delta : 0;
    neck.rotation.x=rest.x+.085*Math.sin(Math.PI*Math.min(1,greetingTime/.94));
    neck.rotation.z=rest.z-.010*stride;
  }
  return { id:"director-sun", root, label, collider, update, headHeight: bounds.max.y + .15,
    disposeTextures() { for (const texture of textures) texture.dispose(); }
  };
}
