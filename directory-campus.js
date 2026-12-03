import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry,
  InstancedMesh, Line, LineBasicMaterial, Mesh, MeshLambertMaterial, Object3D, RingGeometry, Shape, SphereGeometry,
  Vector2, Vector3
} from "three";
import { posterInks } from "./assets/family-guides/poster-inks.js?v=1";

// 以原場域圖的長寬比擴展可逛的校園，人物、攤車與桌面維持各自的尺寸。
export const campusSize = { width: 254.8, depth: 186.4 };

const palette = {
  cream: posterInks.cream, stone: 0xc4aa8c, walls: 0xe9dbc1, roof: 0x83afad,
  window: 0x41676b, paper: 0xfffcf1, grass: posterInks.leaf, grove: 0x699a80,
  road: 0xaf9782, track: 0x87c1c0, court: 0x559fa5, clay: 0xd78b62,
  ink: 0x674936, red: posterInks.coral, orange: posterInks.orange, gold: posterInks.gold,
  jade: posterInks.leaf, teal: posterInks.aqua, wood: posterInks.brown
};

// 位置依原空拍場域圖描繪，建築高度及細節採導覽用的示意比例。
const buildings = [
  { outline: [[50.7, 21.9], [64.8, 10.6], [68, 10.7], [85.2, 38], [86.3, 44.1], [70.2, 56.3], [52.3, 34.7]], height: 7.2, roof: 0x9dbcb6 },
  { outline: [[17.2, 21], [30.6, 22.5], [34.4, 25], [32.8, 41], [22, 41.5], [15.2, 37.5], [14, 34], [15.6, 23]], height: 5.7, roof: 0xadc7c2 },
  { outline: [[14.2, 42.3], [33, 46], [31.8, 63.4], [28.2, 67.4], [12.1, 64.7], [10.8, 59.8]], height: 5.4, roof: 0x689ca1 },
  { outline: [[35, 67.7], [43.3, 54.4], [48.6, 58.9], [50.5, 66], [57.6, 74.5], [54.5, 82], [48.7, 83.9]], height: 5.3, roof: 0x81adad },
  { outline: [[44.4, 79.7], [53.7, 71.2], [63.5, 84], [60.1, 91.3], [54.8, 93.3]], height: 4.5, roof: 0x99b6ac },
  { outline: [[73.4, 60.2], [84.7, 48.9], [94.6, 58.3], [98, 65], [94.7, 74.6], [84.5, 80.7]], height: 4.8, roof: 0xa9c1b6 },
  { outline: [[28.8, 0.8], [52.4, 0.8], [53.8, 9.7], [48.7, 13], [31, 11.8]], height: 4.4, roof: 0x83aaa9 },
  { outline: [[52.5, 0.8], [59.6, 0.8], [61.5, 9], [55.5, 13.1], [51.9, 8.5]], height: 3.9, roof: 0xbfb295 }
];

const trees = [
  [13.8, 6], [13.3, 12], [11.8, 19], [10.3, 26], [9.3, 33], [7.6, 40], [6.6, 47], [5.2, 54], [4.8, 61],
  [4, 77], [7, 80], [11, 82], [15, 84], [21, 86], [25, 89], [29, 91], [35, 93], [41, 97],
  [65, 4], [70, 5], [75, 7], [80, 4], [86, 5], [92, 4], [97, 7], [96, 17], [98, 27],
  [24, 6], [24, 11], [23, 16], [35, 17], [40, 18], [45, 19], [46, 26], [48, 29], [47, 37],
  [36, 39], [37, 44], [41, 47], [46, 45], [63, 61], [65, 64], [69, 67], [70, 70], [72, 73],
  [63, 75], [73, 79], [80, 82], [86, 82], [91, 85], [93, 90], [88, 95], [68, 96], [62, 96],
  [15, 93], [20, 95], [11, 96], [7, 92], [8, 86], [25, 97]
];

function at(u, v, height = 0) {
  return new Vector3((u / 100 - .5) * campusSize.width, height, (v / 100 - .5) * campusSize.depth);
}

export function createCampus(centers) {
  const campus = new Group();
  const materials = new Map();
  const windowPositions = [];
  const landingSurfaces = [], roofs = [];
  const unitBox = new BoxGeometry();
  const sphere = new SphereGeometry(1, 14, 10);
  const getMaterial = color => {
    if (!materials.has(color)) materials.set(color, new MeshLambertMaterial({ color }));
    return materials.get(color);
  };

  function addMesh(parent, geometry, color, x, y, z) {
    const mesh = new Mesh(geometry, getMaterial(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function box(parent, x, y, z, width, height, depth, color) {
    const mesh = addMesh(parent, unitBox, color, x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.castShadow = height > .24;
    return mesh;
  }

  function cylinder(parent, x, y, z, top, bottom, height, color, segments = 18) {
    return addMesh(parent, new CylinderGeometry(top, bottom, height, segments), color, x, y, z);
  }

  function ball(parent, x, y, z, width, height, depth, color) {
    const mesh = addMesh(parent, sphere, color, x, y, z);
    mesh.scale.set(width, height, depth);
    return mesh;
  }

  function prism(points, elevation, height, top, side = top) {
    const shape = new Shape(points.map(([u, v]) => {
      const point = at(u, v);
      return new Vector2(point.x, -point.z);
    }));
    const mesh = addMesh(campus, new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }), top, 0, elevation, 0);
    mesh.material = [getMaterial(top), getMaterial(side)];
    mesh.rotation.x = -Math.PI / 2;
    mesh.castShadow = height > 1;
    landingSurfaces.push(mesh);
    return mesh;
  }

  function addRoofPanel(mesh) {
    landingSurfaces.push(mesh);
    const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,z])=>mesh.localToWorld(new Vector3(x,.5,z)));
    roofs.push({outline:corners.map(p=>[p.x,p.z]),top:Math.max(...corners.map(p=>p.y))});
  }

  function createBuilding({ outline, height, roof }) {
    prism(outline, 0, height, palette.walls);
    const roofThickness=.34;
    prism(outline,height,roofThickness,roof,palette.stone);
    const corners = outline.map(([u, v]) => at(u, v));
    roofs.push({outline:corners.map(p=>[p.x,p.z]),top:height+roofThickness});
    for (const [index, start] of corners.entries()) {
      const end = corners[(index + 1) % corners.length];
      const span = end.distanceTo(start);
      const columns = Math.floor(span / 3.3);
      if (span < 3) continue;
      for (let column = 0; column < columns; column++) {
        const point = start.clone().lerp(end, (column + .5) / columns);
        const rotation = -Math.atan2(end.z - start.z, end.x - start.x);
        for (const floor of [height * .39, height * .73]) {
          windowPositions.push([point.x, floor, point.z, rotation]);
        }
      }
    }
  }

  function court(u, v, elevation, width, depth, angle, color = palette.court) {
    const surface = new Group();
    surface.position.copy(at(u, v, elevation));
    surface.rotation.y = angle;
    surface.scale.set(2,1,2);
    campus.add(surface);
    landingSurfaces.push(box(surface, 0, 0, 0, width, .14, depth, color));
    for (const side of [-1, 1]) {
      box(surface, side * (width / 2 - .5), .08, 0, .14, .02, depth - .9, palette.paper);
      box(surface, 0, .08, side * (depth / 2 - .5), width - 1, .02, .14, palette.paper);
      box(surface, 0, .08, side * (depth / 2 - 2.1), width * .3, .02, 3.2, palette.clay);
    }
    box(surface, 0, .08, 0, width - 1, .02, .12, palette.paper);
    const center = addMesh(surface, new RingGeometry(1.05, 1.16, 24), palette.paper, 0, .096, 0);
    center.rotation.x = -Math.PI / 2;
    center.castShadow = false;
  }

  function addTrees() {
    const trunk = new InstancedMesh(new CylinderGeometry(.17, .25, 2.3, 6), getMaterial(palette.wood), trees.length);
    const crown = new InstancedMesh(new IcosahedronGeometry(1, 1), getMaterial(0xffffff), trees.length);
    const transform = new Object3D();
    const leafColors = [0x73a285, posterInks.leaf, 0x59826a, 0x9eb989];
    for (const [index, [u, v]] of trees.entries()) {
      const scale = .76 + (index % 6) * .09;
      transform.position.copy(at(u, v, 1.05));
      transform.scale.setScalar(scale);
      transform.updateMatrix();
      trunk.setMatrixAt(index, transform.matrix);
      transform.position.y = 2.45 * scale;
      transform.scale.set(1.45 * scale, 1.7 * scale, 1.45 * scale);
      transform.rotation.y = index * .84;
      transform.updateMatrix();
      crown.setMatrixAt(index, transform.matrix);
      crown.setColorAt(index, new Color(leafColors[index % leafColors.length]));
    }
    crown.castShadow = true;
    campus.add(trunk, crown);
  }

  box(campus, 0, -2.5, 0, campusSize.width + .45, 1.3, campusSize.depth + .45, palette.ink);
  landingSurfaces.push(box(campus, 0, -1, 0, campusSize.width, 2, campusSize.depth, palette.cream));
  box(campus, 0, -1.93, 0, campusSize.width + .57, .21, campusSize.depth + .57, palette.gold);
  prism([[0, 80], [11, 80], [30, 88], [40, 100], [0, 100]], .02, .08, palette.grass);
  prism([[63, 0], [100, 0], [100, 25], [88, 23], [76, 14]], .02, .08, palette.grove);
  prism([[16.2, 0], [21.6, 0], [19.9, 12], [17.2, 26], [14.7, 43], [12.1, 56.6], [10.9, 65.3],
    [13.5, 68.2], [23.3, 71.9], [34.8, 76.4], [45.3, 84.4], [58.2, 100], [51.7, 100], [42.5, 88.8],
    [34, 81.5], [17.7, 74.6], [9, 73.2], [5.2, 68.6], [5.4, 64.3], [6.8, 58.5], [9.6, 38], [12.9, 24], [14.6, 11]], .02, .08, palette.road);
  prism([[29, 24.7], [46.8, 27], [52.1, 35.3], [49.8, 45.7], [33.7, 44]], .02, .1, palette.grass);
  prism([[42, 52.8], [53.9, 40.5], [69.9, 55.9], [63.4, 62], [69.6, 72.9], [64.2, 78.6], [53.8, 66.7]], .02, .1, 0xa7c099);
  prism([[79.8, 20.4], [81.7, 14.6], [84.3, 12.4], [87.2, 11.7], [90.3, 12.4], [93.7, 15.3], [97.6, 21.3],
    [100, 28.2], [100, 57.1], [96.8, 55.9], [92.7, 50], [88.3, 41.5], [84.5, 33.6], [80.5, 27.1]], .03, .12, palette.track);
  prism([[86.3, 29.4], [93.6, 22.5], [100, 34.4], [100, 45.3], [96.55, 49.7]], .16, .04, palette.grass);
  const lanePaint = new LineBasicMaterial({ color: 0xf9f5e7 });
  for (const offset of [0, 1.2, 2.4]) {
    const lane = [[80.7 + offset * .45, 22.2 + offset], [82.4, 16.1 + offset], [84.9, 13.7 + offset],
      [87.3, 12.9 + offset], [90, 13.6 + offset], [93.1, 16.3 + offset], [96.7, 22.2 + offset], [99.8, 28.3 + offset]];
    campus.add(new Line(new BufferGeometry().setFromPoints(lane.map(([u, v]) => at(u, v, .22))), lanePaint));
  }
  const pitchMarks = [[99.7, 34.9], [93.4, 23.4], [87.1, 29.7], [96.6, 48.6], [99.7, 44.6]];
  campus.add(new Line(new BufferGeometry().setFromPoints(pitchMarks.map(([u, v]) => at(u, v, .23))), lanePaint));
  prism([[25.2, 15], [30.1, 13.9], [52.1, 35], [51.4, 37.1]], .14, .06, palette.paper);
  prism([[31.4, 49], [47.6, 36.7], [49.7, 38.4], [34, 51]], .14, .06, palette.paper);
  prism([[38.1, 52.8], [56.7, 40.5], [59, 42.6], [41, 55.1]], .2, .08, palette.paper);
  buildings.forEach(createBuilding);
  const gymRoof = new Group();
  gymRoof.position.copy(at(66.5, 31.6, 7.56));
  gymRoof.rotation.y = .72;
  gymRoof.scale.set(2,1,2);
  for (const x of [-5.8, 0, 5.8]) landingSurfaces.push(box(gymRoof,x,.18,0,1.15,.36,11,0xb5ceca));
  campus.add(gymRoof);
  court(36.2, 5.4, 4.83, 11.7, 6.6, -.06);
  court(46.6, 6.1, 4.83, 11.7, 6.6, -.06, palette.clay);
  court(55.2, 53, .25, 16.9, 10.6, -.73);
  court(67.8, 90, .23, 12.4, 9.8, -.66);
  court(78.5, 87.9, .23, 12.4, 9.8, -.66);
  const panels = new Group();
  panels.position.copy(at(22.4, 54.5, 5.76));
  panels.rotation.y = -.17;
  panels.scale.set(2,1,2);
  for (const x of [-6.1, 0, 6.1]) {
    for (const z of [-3.2, 1.4]) {
      landingSurfaces.push(box(panels,x,.04,z,5.6,.14,3.8,0x436b73));
      box(panels, x, .12, z, 5.6, .02, .1, 0xb0cbc9);
    }
  }
  campus.add(panels);

  const windows = new InstancedMesh(unitBox, getMaterial(palette.window), windowPositions.length);
  const windowTransform = new Object3D();
  windowTransform.scale.set(1.88, .75, .14);
  for (const [index, [x, y, z, rotation]] of windowPositions.entries()) {
    windowTransform.position.set(x, y, z);
    windowTransform.rotation.y = rotation;
    windowTransform.updateMatrix();
    windows.setMatrixAt(index, windowTransform.matrix);
  }
  campus.add(windows);
  addTrees();

  function stage(parent) {
    box(parent, 0, 1.15, 0, 7.6, .85, 4.8, palette.red);
    box(parent, 0, 3.25, -1.9, 7.2, 3.7, .4, palette.ink);
    for (const side of [-1, 1]) {
      cylinder(parent, side * 3.32, 3.4, 1.6, .24, .29, 4.45, palette.red);
      box(parent, side * 2.68, 3.3, -1.59, 1.27, 3.6, .42, palette.red);
    }
    addRoofPanel(box(parent,0,5.64,-.15,8,.5,4.5,palette.gold));
    addRoofPanel(box(parent,0,5.97,-.15,7.25,.19,3.85,palette.red));
    cylinder(parent, 0, 2.32, .55, .12, .12, 1.6, palette.stone, 8);
    ball(parent, 0, 3.14, .54, .28, .34, .27, palette.paper);
  }

  function craft(parent) {
    for (const x of [-2.4, 2.4]) {
      for (const z of [-1.5, 1.5]) box(parent, x, 1.65, z, .55, 1.85, .55, palette.wood);
    }
    box(parent, 0, 2.67, 0, 6.4, .45, 4.1, palette.wood);
    const carving = cylinder(parent, .95, 4.33, -.62, 1.7, 1.7, .55, palette.gold);
    carving.rotation.x = Math.PI / 2;
    for (let petal = 0; petal < 6; petal++) {
      const angle = petal * Math.PI / 3;
      ball(parent, .95 + Math.cos(angle) * .72, 4.33 + Math.sin(angle) * .72, -.29, .29, .29, .08, palette.wood);
    }
    box(parent, -1.9, 3, 1, 1.75, .22, 1.65, palette.teal);
  }

  function market(parent) {
    box(parent, 0, 1.9, .35, 6.2, 2.1, 3.85, palette.wood);
    box(parent, 0, 1.85, 2.34, 5.56, 1.56, .11, palette.teal);
    box(parent, 0, 3.07, .39, 6.6, .28, 4.25, palette.paper);
    for (const x of [-2.9, 2.9]) box(parent, x, 4.26, -1, .3, 2.55, .37, palette.wood);
    for (let stripe = 0; stripe < 7; stripe++) {
      const awning = box(parent, (stripe - 3) * 1.02, 5.58, .21, 1.024, .23, 4.76, stripe % 2 ? palette.paper : palette.orange);
      awning.rotation.x = .11;
      addRoofPanel(awning);
    }
    ball(parent, -.83, 3.5, 1.14, .74, .29, .6, palette.gold);
    cylinder(parent, 1.08, 3.54, 1.16, .37, .29, .69, palette.red);
  }

  function club(parent) {
    cylinder(parent, 0, 1.68, 0, 2.55, 2.07, 1.92, palette.wood);
    cylinder(parent, 0, 2.67, 0, 2.64, 2.64, .24, palette.gold);
    ball(parent, -.58, 3.1, -.08, 1.62, 1.56, 1.61, palette.jade);
    cylinder(parent, -.58, 4.51, -.08, .93, 1.07, .37, palette.teal);
    ball(parent, 1.47, 3.66, .28, .66, 1.36, .67, palette.orange);
  }

  function culture(parent) {
    for (const x of [-2.91, 2.91]) cylinder(parent, x, 3.1, -.25, .26, .31, 4.73, palette.red);
    box(parent, 0, 5.47, -.25, 7.5, .41, 1.05, palette.gold);
    for (const [x, scale] of [[-2.18, .62], [0, 1], [2.18, .62]]) {
      const y = 4.3 - scale * .15;
      ball(parent, x, y, -.19, scale * 1.18, scale * 1.07, scale, palette.red);
      cylinder(parent, x, y + scale * 1.04, -.19, scale * .41, scale * .41, .2, palette.gold);
      cylinder(parent, x, y - scale * 1.05, -.19, scale * .19, scale * .19, scale * .38, palette.gold);
    }
    const packet = box(parent, 1.02, 1.31, 1.86, 2.2, .17, 1.43, palette.ink);
    packet.rotation.y = -.29;
  }

  function food(parent) {
    box(parent, 0, 1.77, -.65, 5.52, 2, 3.38, palette.wood);
    box(parent, 0, 2.88, -.65, 4.81, .27, 2.98, palette.paper);
    box(parent, 0, 3.45, -.67, 3.77, 1.17, 2.55, palette.cream);
    box(parent, -.51, 1.53, 2.13, 1.8, 1.68, 1.7, palette.paper);
    ball(parent, 1.29, 1.1, 2.3, .38, .38, .36, palette.gold);
    ball(parent, 2.01, 1.1, 2.03, .35, .36, .35, palette.gold);
  }

  function wellness(parent) {
    box(parent, 0, 1, .37, 6.05, .36, 4.09, palette.teal);
    const roll = cylinder(parent, -1.82, 1.55, 1.12, .69, .69, 3.53, palette.jade);
    roll.rotation.z = Math.PI / 2;
    cylinder(parent, .77, 1.44, -.6, 1.56, 1.64, .55, palette.ink);
    cylinder(parent, .77, 2.38, -.6, 1.48, .91, 1.35, palette.gold);
    cylinder(parent, .77, 3.08, -.6, 1.46, 1.46, .04, palette.wood);
    const mallet = cylinder(parent, 1.59, 1.29, 1.76, .19, .28, 2.2, palette.wood);
    mallet.rotation.set(1.4, 0, .57);
  }

  // 展臺底座避開體育館屋脊及創生俱樂部兩段屋面的高低差，位移沿用場域圖百分比。
  const models = {
    stage: [7.56, palette.red, stage], expo: [7.56, palette.gold, craft, -1, 0], market: [.34, palette.orange, market],
    club: [4.85, palette.jade, club, 1, 2], culture: [.15, palette.ink, culture],
    food: [5.65, palette.gold, food], wellness: [5.77, palette.teal, wellness]
  };
  const landmarks = new Map();
  for (const [id, [height, accent, draw, du=0, dv=0]] of Object.entries(models)) {
    const point = centers.get(id);
    const model = new Group();
    model.position.copy(at(point.x*100+du,point.y*100+dv,height));
    model.rotation.y = .14;
    model.userData.areaId = id;
    const rim = cylinder(model, 0, .22, 0, 4.8, 4.91, .44, accent);
    cylinder(model, 0, .57, 0, 4.61, 4.8, .31, palette.paper);
    draw(model);
    campus.add(model);
    landmarks.set(id, { model, rim, accent: getMaterial(accent), active: getMaterial(palette.ink) });
  }

  return { campus, landmarks, landingSurfaces, roofs };
}
