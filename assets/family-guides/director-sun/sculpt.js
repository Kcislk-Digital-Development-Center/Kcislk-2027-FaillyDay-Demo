import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  SphereGeometry, TubeGeometry, Vector2, Vector3
} from "three";

// 雕塑以設計稿的正視座標定位，深度獨立建模。鞋底是角色的地面原點。
export const point = (x, y, depth) => new Vector3(x - 545, 1317 - y, depth);
export const turn = 2 * Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const finish = (color, options = {}) => new MeshStandardMaterial({ color, roughness: .72, ...options });

export function attach(parent, geometry, material) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// 校園全景與近拍共用輪廓、五官及材質，地圖只降低曲面分段數。
function usesMapDetail(parent) {
  for (let node = parent; node; node = node.parent) {
    const detail = node.userData.figureDetail ?? node.userData.directorDetail;
    if (detail) return detail === "map";
  }
  return false;
}

const sphere = new SphereGeometry(1, 36, 24);
const mapSphere = new SphereGeometry(1, 16, 12);
export function oval(parent, mat, x, y, z, rx, ry, rz) {
  const mesh = attach(parent, usesMapDetail(parent) ? mapSphere : sphere, mat);
  mesh.position.copy(point(x, y, z));
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

// 放樣輪廓逐段保形插值，保留袖口、下巴和鞋底等明確的轉折。
export function section(rows, y) {
  if (y <= rows[0][0]) return rows[0].slice(1);
  if (y >= rows.at(-1)[0]) return rows.at(-1).slice(1);
  const i = rows.findIndex(row => row[0] >= y);
  const a = rows[i - 1], b = rows[i], prev = rows[Math.max(0, i - 2)], next = rows[Math.min(i + 1, rows.length - 1)];
  const span = b[0] - a[0], t = (y - a[0]) / span, t2 = t * t, t3 = t2 * t;
  function tangent(m, n) { return m * n > 0 ? 2 * m * n / (m + n) : 0; }
  return b.slice(1).map((value, k) => {
    const j = k + 1, m = (value - a[j]) / span;
    const v0 = a === prev ? m : tangent((a[j] - prev[j]) / (a[0] - prev[0]), m);
    const v1 = b === next ? m : tangent(m, (next[j] - value) / (next[0] - b[0]));
    return (2*t3-3*t2+1)*a[j] + (t3-2*t2+t)*span*v0 + (-2*t3+3*t2)*value + (t3-t2)*span*v1;
  });
}

export function surface(parent, material, columns, rows, sample, { wrap = true, uvAt } = {}) {
  if (usesMapDetail(parent)) {
    columns = Math.min(columns, Math.max(6, Math.ceil(columns * .4)));
    rows = Math.min(rows, Math.max(5, Math.ceil(rows * .4)));
  }
  const coords = [], tex = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows, p = sample(u, v);
      coords.push(p.x, p.y, p.z);
      const uv = uvAt ? uvAt(u, v, p) : new Vector2(u, 1 - v);
      tex.push(uv.x, uv.y);
      if (i < columns && j < rows) {
        const a = j * (columns + 1) + i, b = a + columns + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(coords, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(tex, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (wrap) {
    const normals = geometry.attributes.normal, n = new Vector3(), m = new Vector3();
    for (let j = 0; j <= rows; j++) {
      const a = j * (columns + 1), b = a + columns;
      n.fromBufferAttribute(normals, a).add(m.fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, n.x, n.y, n.z);
      normals.setXYZ(b, n.x, n.y, n.z);
    }
  }
  return attach(parent, geometry, material);
}

// 每個截面依序為稿面高度、中心 X、左右半徑、前後半徑、中心深度。
export function form(parent, material, rows, { columns = 72, rings = 44, shape, uvAt } = {}) {
  let lastY, profile;
  return surface(parent, material, columns, rings, (u, v) => {
    const y = rows[0][0] + (rows.at(-1)[0] - rows[0][0]) * v, angle = (u - .5) * turn;
    if (y !== lastY) { profile = section(rows, y); lastY = y; }
    const [cx, rx, rz, cz] = profile;
    const p = point(cx + rx * Math.sin(angle), y, cz + rz * Math.cos(angle));
    shape?.(p, angle, v, cx, cz);
    return p;
  }, { uvAt });
}

export function cord(parent, material, points, radius, closed = false, steps = 32) {
  const path = new CatmullRomCurve3(points.map(p => point(...p)), closed);
  const mapDetail = usesMapDetail(parent);
  return attach(parent, new TubeGeometry(path, mapDetail ? Math.ceil(steps / 2) : steps, radius, mapDetail ? 6 : 8, closed), material);
}

export function tapered(parent, material, points, radii, flat = 1) {
  const path = new CatmullRomCurve3(points.map(p => point(...p)));
  const radiiAt = radii.map((r, i) => [i / (radii.length - 1), r]);
  return surface(parent, material, 20, 24, (u, v) => {
    const axis = path.getTangent(v), across = new Vector3(-axis.y, axis.x, 0).normalize();
    const front = new Vector3().crossVectors(axis, across).normalize();
    const r = section(radiiAt, v)[0], a = u * turn;
    return path.getPoint(v).addScaledVector(across, r * Math.cos(a)).addScaledVector(front, -r * flat * Math.sin(a));
  });
}
