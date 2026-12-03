import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry,
  Group, InstancedMesh, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D,
  RingGeometry, Shape, ShapeGeometry, SphereGeometry, Vector3
} from "three";
import { posterInks } from "./assets/family-guides/poster-inks.js?v=1";

export function createFestivalDecorations({ width, depth }) {
  const group = new Group();
  const movingLanterns = [];
  const movingFlags = [];
  const material = (color, options) => new MeshLambertMaterial({ color, ...options });
  const red = material(posterInks.coral);
  const orange = material(posterInks.orange);
  const gold = material(posterInks.gold);
  const cream = material(posterInks.cream);
  const jade = material(posterInks.leaf);
  const brown = material(0x76513a);
  const wood = material(posterInks.brown);
  const glow = material(posterInks.coral, { emissive: 0xc34d31, emissiveIntensity: .21 });
  const blossom = [material(0xd96954), material(0xeb9275), material(0xf5bc9a)];
  const paper = [red, gold, material(posterInks.aqua), jade, cream];
  const rope = new LineBasicMaterial({ color: posterInks.brown });
  const cube = new BoxGeometry();
  const column = new CylinderGeometry(1, 1, 1, 12);
  const lanternShape = new SphereGeometry(1, 10, 12);
  const pennant = new Shape().moveTo(-.51, 0).lineTo(.51, 0).lineTo(.05, -1.18).closePath();
  const pennantShape = new ShapeGeometry(pennant);
  for (const color of paper) color.side = DoubleSide;

  function place(object, u, v, angle = 0) {
    object.position.set((u / 100 - .5) * width, .14, (v / 100 - .5) * depth);
    object.rotation.y = angle;
    group.add(object);
  }

  function shape(parent, geometry, surface, x, y, z, sx, sy, sz, castShadow = false) {
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = castShadow;
    parent.add(mesh);
    return mesh;
  }

  function lantern(parent, x, y, z, scale, phase) {
    const hanger = new Group();
    hanger.position.set(x, y, z);
    hanger.scale.setScalar(scale);
    parent.add(hanger);
    shape(hanger, column, wood, 0, -.13, 0, .055, .3, .055);
    shape(hanger, lanternShape, glow, 0, -.97, 0, .8, .74, .8);
    shape(hanger, column, gold, 0, -.31, 0, .32, .15, .32);
    shape(hanger, column, gold, 0, -1.61, 0, .31, .14, .31);
    shape(hanger, column, gold, 0, -1.96, 0, .07, .56, .07);
    shape(hanger, column, red, 0, -2.24, 0, .12, .25, .12);
    movingLanterns.push({ hanger, phase });
  }

  function makeGate() {
    const gate = new Group();
    place(gate, 23.4, 73.5, -.38);
    for (const side of [-1, 1]) {
      const x = side * 3.55;
      shape(gate, cube, brown, x, .24, 0, 1.55, .48, 1.8, true);
      shape(gate, column, red, x, 2.88, 0, .44, 5.3, .44, true);
      shape(gate, column, gold, x, 4.86, 0, .56, .21, .56);
      shape(gate, cube, orange, x - side * .62, 3.52, .35, .56, 2.5, .14);
      lantern(gate, x - side * .61, 5.39, 1.05, .93, side);
    }
    shape(gate, cube, red, 0, 5.46, 0, 9.5, .64, 2.48, true);
    shape(gate, cube, brown, 0, 5.03, .66, 4.44, .99, .63);
    for (const x of [-1.11, 0, 1.11]) {
      shape(gate, cube, gold, x, 5.04, 1, .42, .42, .08).rotation.z = Math.PI / 4;
    }
    const roof = new Shape()
      .moveTo(-5.18, 0).quadraticCurveTo(-4.69, .06, -4.09, .48).lineTo(-2.52, 1.71)
      .quadraticCurveTo(0, 2.14, 2.52, 1.71).lineTo(4.09, .48).quadraticCurveTo(4.69, .06, 5.18, 0)
      .lineTo(5.07, -.3).quadraticCurveTo(0, -.11, -5.07, -.3).closePath();
    const roofModel = new ExtrudeGeometry(roof, { depth: 2.93, bevelEnabled: false });
    shape(gate, roofModel, red, 0, 6, -1.46, 1, 1, 1, true);
    shape(gate, cube, gold, 0, 6.84, .53, 5.42, .2, 1.08, true);
    shape(gate, cube, gold, 0, 5.79, .09, 10.18, .185, 3.17, true);
  }

  function bunting(u, v, angle, scale, sequence) {
    const stand = new Group();
    place(stand, u, v, angle);
    stand.scale.setScalar(scale);
    for (const x of [-6.4, 6.4]) {
      shape(stand, column, red, x, 2.81, 0, .18, 5.62, .18, true);
      shape(stand, lanternShape, gold, x, 5.69, 0, .25, .26, .25);
    }
    const curve = x => 4.72 + .022 * x * x;
    const cord = Array.from({ length: 17 }, (_, i) => {
      const x = (i - 8) * .8;
      return new Vector3(x, curve(x), 0);
    });
    stand.add(new Line(new BufferGeometry().setFromPoints(cord), rope));
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 1.36;
      if (i === 1 || i === 6) {
        lantern(stand, x, curve(x), 0, .72, sequence + i * .69);
        continue;
      }
      const flag = shape(stand, pennantShape, paper[(i + sequence) % paper.length], x, curve(x) + .02, 0, 1, 1, 1);
      movingFlags.push({ flag, phase: sequence + i * .81 });
    }
  }

  function stall(u, v, angle, accent) {
    const booth = new Group();
    place(booth, u, v, angle);
    shape(booth, cube, cream, 0, .13, 0, 4.29, .26, 2.81);
    shape(booth, cube, accent, 0, .81, .3, 3.42, 1.22, 1.88, true);
    shape(booth, cube, wood, 0, 1.48, .31, 3.66, .19, 2.0);
    for (const x of [-1.72, 1.72]) shape(booth, column, wood, x, 1.94, -.58, .09, 2.22, .09);
    for (let i = 0; i < 6; i++) {
      const stripe = shape(booth, cube, i % 2 ? cream : accent, (i - 2.5) * .65, 2.96, .01, .652, .19, 2.55, true);
      stripe.rotation.x = .16;
    }
  }

  function lanternStand(u, v, angle, phase) {
    const stand = new Group();
    place(stand, u, v, angle);
    shape(stand, cube, brown, 0, .23, 0, 1.65, .46, 1.7, true);
    shape(stand, column, red, 0, 3.4, 0, .27, 6.52, .27, true);
    shape(stand, cube, gold, 0, 6.57, 0, 5.12, .22, .44, true);
    shape(stand, lanternShape, gold, 0, 6.83, 0, .31, .29, .31);
    lantern(stand, -1.71, 6.42, .08, 1.24, phase);
    lantern(stand, 1.71, 6.42, .08, 1.24, phase + 1.46);
  }

  function plumTree(u, v, angle, scale) {
    const tree = new Group();
    place(tree, u, v, angle);
    tree.scale.setScalar(scale);
    shape(tree, column, wood, 0, 1.62, 0, .21, 3.22, .21, true);
    shape(tree, column, wood, .65, 2.26, .08, .16, 2.1, .16).rotation.z = -.76;
    shape(tree, column, wood, -.58, 2.43, -.2, .15, 1.72, .15).rotation.z = .72;
    const clusters = [[-1.14, 3.08, -.38, .96], [.93, 3.16, .34, 1.03], [.13, 3.92, -.36, 1.05],
      [-.53, 3.48, .75, .68], [.68, 3.79, -.87, .65], [1.57, 2.87, -.41, .61]];
    for (const [index, [x, y, z, radius]] of clusters.entries()) {
      shape(tree, lanternShape, blossom[index % blossom.length], x, y, z, radius, radius * .74, radius, true);
    }
  }

  makeGate();
  bunting(38.1, 43.7, .58, .94, 0);
  bunting(64.1, 58.6, -.73, .91, 2);
  bunting(68.1, 88.6, -.42, .83, 4);
  stall(57.5, 59.2, -.71, red);
  stall(61.3, 57.1, -.71, jade);
  stall(52.3, 46.2, -.67, orange);
  stall(50.1, 44.2, -.65, gold);
  lanternStand(31.8, 71.7, -.38, .65);
  lanternStand(90.1, 83.8, .57, 2.7);
  plumTree(13.5, 88.6, .17, 1.3);
  plumTree(92.8, 88.3, .8, 1.36);
  plumTree(45.3, 24.9, -.61, 1.08);

  const petalPositions = Array.from({ length: 30 }, (_, index) => ({
    x: (((index * 71) % 101) / 100 - .5) * width * .96,
    z: (((index * 43 + 23) % 101) / 100 - .5) * depth * .94,
    phase: index * 1.91,
    size: .65 + (index % 4) * .13
  }));
  const petals = new InstancedMesh(new CircleGeometry(.61, 4),
    new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, transparent: true, opacity: .76, depthWrite: false }), petalPositions.length);
  const petalColors = [posterInks.gold, posterInks.coral, posterInks.aqua, posterInks.orange].map(color => new Color(color));
  for (let i = 0; i < petalPositions.length; i++) petals.setColorAt(i, petalColors[i % petalColors.length]);
  petals.frustumCulled = false;
  const petal = new Object3D();

  const halo = new Mesh(new RingGeometry(5.03, 5.47, 48),
    new MeshBasicMaterial({ color: posterInks.gold, transparent: true, opacity: .86, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.visible = false;
  group.add(petals, halo);

  function animate(seconds) {
    for (const { hanger, phase } of movingLanterns) {
      hanger.rotation.z = Math.sin(seconds * 1.82 + phase) * .235;
      hanger.rotation.x = Math.cos(seconds * 1.42 + phase) * .106;
    }
    for (const { flag, phase } of movingFlags) {
      flag.rotation.x = .17 + Math.sin(seconds * 3.12 + phase) * .55;
      flag.rotation.y = Math.sin(seconds * 2.1 + phase) * .15;
    }
    glow.emissiveIntensity = .18 + (Math.sin(seconds * 1.53) + 1) * .082;
    for (const [index, { x, z, phase, size }] of petalPositions.entries()) {
      petal.position.set(x + Math.sin(seconds * .41 + phase) * 4.4,
        5.6 + ((phase + seconds * 2.1) % 16), z + Math.cos(seconds * .53 + phase) * 3.2);
      petal.rotation.set(.8 + Math.sin(seconds * 2 + phase) * .83, phase, seconds * 1.13 + phase);
      petal.scale.set(size, size * .72, size);
      petal.updateMatrix();
      petals.setMatrixAt(index, petal.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
    halo.scale.setScalar(1.035 + Math.sin(seconds * 3.1) * .035);
    halo.material.opacity = .775 + Math.sin(seconds * 3.1) * .17;
  }

  function highlight(landmark) {
    halo.visible = !!landmark;
    if (landmark) halo.position.copy(landmark.model.position).add(new Vector3(0, .22, 0));
  }

  animate(0);
  return { group, animate, highlight };
}
