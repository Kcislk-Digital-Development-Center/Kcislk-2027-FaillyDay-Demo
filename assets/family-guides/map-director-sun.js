import { Box3, BoxGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { createDirectorSun } from "./director-sun/model.js";

/** 把孫總監放在中庭草地東南側，名牌及點選範圍隨公仔實際尺寸取得。 */
export function createMapDirectorSun(size) {
  const root = new Group();
  root.name = "孫總監";
  root.position.set((.477 - .5) * size.width, .12, (.430 - .5) * size.depth);
  root.rotation.y = .16;

  const model = createDirectorSun({ detail: "map" });
  model.scale.multiplyScalar(1.46);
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
  return { root, collider, headHeight: bounds.max.y + .15,
    disposeTextures() { for (const texture of textures) texture.dispose(); }
  };
}
