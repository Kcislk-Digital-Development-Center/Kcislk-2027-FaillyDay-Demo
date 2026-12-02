import {
  Box3, BufferGeometry, DirectionalLight, Group, HemisphereLight, LineBasicMaterial, LineLoop, MathUtils,
  Mesh, MeshBasicMaterial, MOUSE, OrthographicCamera, PCFShadowMap, PlaneGeometry, Raycaster,
  Scene, ShadowMaterial, Shape, ShapeGeometry, TOUCH, Vector2, Vector3, WebGLRenderer
} from "three";
import { OrbitControls } from "./vendor/three/OrbitControls.js";
import { campusSize, createCampus } from "./directory-campus.js?v=3";
import { createFestivalDecorations } from "./directory-festival.js?v=2";

const { t } = window.FamilyDayI18n;

const overviewTarget = new Vector3(0, 1.5, 0);
const overviewOffset = new Vector3(0, 140, 52);
const overheadOffset = new Vector3(0, 150, .015);
const decorationFrameInterval = 1000 / 30;

function addLighting(scene) {
  const sun = new DirectionalLight(0xfff2d9, 2.2);
  sun.position.set(-53, 92, 44);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 89, bottom: -89, near: 1, far: 208 });
  sun.shadow.normalBias = .11;
  sun.shadow.bias = -.00015;
  const ground = new Mesh(new PlaneGeometry(270, 270), new ShadowMaterial({ color: 0x573d27, opacity: .16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3.16;
  ground.receiveShadow = true;
  scene.add(new HemisphereLight(0xfff8e1, 0xa69fa4, 1.72), sun, ground);
}

function createRegionGuides(centers) {
  const guides = new Group();
  const hitAreas = [];
  for (const [id, { outline }] of centers) {
    // 原圖的主舞台矩形是標題底色，俯視時以舞台地標定位。
    if (id === "stage") continue;
    const color = ["expo", "market", "club"].includes(id) ? 0xb37e11 : 0x2c759c;
    const vertices = outline.map(([u, v]) => new Vector2((u - .5) * campusSize.width, (.5 - v) * campusSize.depth));
    const area = new Mesh(new ShapeGeometry(new Shape(vertices)),
      new MeshBasicMaterial({ color, transparent: true, opacity: .19, depthTest: false, depthWrite: false }));
    area.rotation.x = -Math.PI / 2;
    area.renderOrder = 2;
    area.userData.areaId = id;
    hitAreas.push(area);
    const edge = new LineLoop(new BufferGeometry().setFromPoints(vertices),
      new LineBasicMaterial({ color, transparent: true, opacity: .9, depthTest: false, depthWrite: false }));
    edge.rotation.x = -Math.PI / 2;
    edge.renderOrder = 3;
    guides.add(area, edge);
  }
  guides.visible = false;
  return { guides, hitAreas };
}

function chooseLabelBox(model, label, bounds, occupied) {
  const { width, height } = label;
  const gap = 4;
  const centered = model.x - width / 2;
  const above = model.top - height - gap;
  const below = model.bottom + gap;
  const choices = [
    [centered, above], [model.right + gap, model.y], [model.left - width - gap, model.y], [centered, below],
    [centered - width * .6, above], [centered + width * .6, above],
    [centered - width * .6, below], [centered + width * .6, below],
    [centered, above - height - gap], [centered, below + height + gap]
  ];
  const fitAt = (left, top) => {
    const l = MathUtils.clamp(left, 4, bounds.width - width - 4);
    const t = MathUtils.clamp(top, 4, bounds.height - height - 4);
    const box = { left: l, top: t, right: l + width, bottom: t + height };
    const overlap = occupied.some(other => box.left < other.right + 4 && box.right + 4 > other.left
      && box.top < other.bottom + 4 && box.bottom + 4 > other.top);
    return overlap ? null : box;
  };
  for (const [left, top] of choices) {
    const box = fitAt(left, top);
    if (box) return box;
  }
  let nearest = null;
  let distance = Infinity;
  for (let top = 4; top + height <= bounds.height - 4; top += 8) {
    for (let left = 4; left + width <= bounds.width - 4; left += 10) {
      const score = Math.hypot(left - centered, top - above);
      if (score >= distance) continue;
      const box = fitAt(left, top);
      if (!box) continue;
      nearest = box;
      distance = score;
    }
  }
  return nearest;
}

export function createDirectoryScene(view, centers, { imageFrameWidth, focusZoom, festivalMotion, onSelect, onZoomChange, onEffectsChange, onUnavailable }) {
  const canvas = view.querySelector("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!gl) return null;

  const renderer = new WebGLRenderer({ canvas, context: gl });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  addLighting(scene);
  const { campus, landmarks } = createCampus(centers);
  const decorations = createFestivalDecorations(campusSize);
  const { guides, hitAreas } = createRegionGuides(centers);
  scene.add(campus, decorations.group, guides);

  const camera = new OrthographicCamera(-1, 1, 1, -1, .5, 420);
  camera.position.copy(overviewTarget).add(overviewOffset);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(overviewTarget);
  controls.minPolarAngle = .13;
  controls.maxPolarAngle = 1.14;
  controls.minZoom = 1;
  controls.maxZoom = 3.4;
  controls.maxTargetRadius = 68;
  controls.screenSpacePanning = false;
  controls.rotateSpeed = .58;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  controls.enableDamping = !reducedMotion.matches;
  controls.dampingFactor = .14;
  controls.listenToKeyEvents(canvas);
  controls.update();

  const labels = [...view.querySelectorAll("[data-model-label]")].map(element => {
    const id = element.dataset.mapArea;
    const model = landmarks.get(id).model;
    const { min, max } = new Box3().setFromObject(model);
    const anchor = model.position.clone();
    anchor.y = max.y + .35;
    const corners = [min.x, max.x].flatMap(x => [min.y, max.y].flatMap(y => [min.z, max.z].map(z => new Vector3(x, y, z))));
    return { id, element, anchor, corners, width: 0, height: 0, leader: view.querySelector(`[data-model-leader="${id}"]`) };
  });
  const models = [...landmarks.values()].map(({ model }) => model);
  const labelRay = new Vector3();
  const picking = new Raycaster();
  const pointer = new Vector2();
  const listeners = new AbortController();
  const { signal } = listeners;
  const activePointers = new Set();
  const bounds = { width: 0, height: 0 };
  let press = null;
  let selected = "";
  let perspective = "depth";
  let visible = false;
  let inViewport = false;
  let frame = 0;
  let motion = null;
  let cameraDirty = true;
  let decorationTime = 0;
  let lastDecorationFrame = null;

  function projectModel(label) {
    const point = labelRay.copy(label.anchor).project(camera);
    const x = (point.x + 1) * bounds.width / 2;
    const y = (1 - point.y) * bounds.height / 2;
    const inView = Math.abs(point.x) < .98 && Math.abs(point.y) < .98 && Math.abs(point.z) < 1;
    const box = { x, y, inView, left: x, top: y, right: x, bottom: y };
    for (const corner of label.corners) {
      const projected = labelRay.copy(corner).project(camera);
      const cx = (projected.x + 1) * bounds.width / 2;
      const cy = (1 - projected.y) * bounds.height / 2;
      box.left = Math.min(box.left, cx);
      box.top = Math.min(box.top, cy);
      box.right = Math.max(box.right, cx);
      box.bottom = Math.max(box.bottom, cy);
    }
    return box;
  }

  function projectLabels() {
    const projected = labels.map(label => ({ label, model: projectModel(label) }));
    const occupied = projected.map(({ model }) => model);
    const distanceToCenter = entry => Math.abs(entry.model.x - bounds.width / 2);
    projected.sort((a, b) => Number(b.label.id === selected) - Number(a.label.id === selected) || distanceToCenter(b) - distanceToCenter(a));
    for (const { label, model } of projected) {
      const { element, leader } = label;
      const box = model.inView ? chooseLabelBox(model, label, bounds, occupied) : null;
      element.dataset.labelVisible = String(Boolean(box));
      leader.hidden = !box;
      if (!box) continue;
      occupied.push(box);
      element.style.transform = `translate(${Math.round(box.left)}px, ${Math.round(box.top)}px)`;
      const dx = MathUtils.clamp(model.x, box.left + 4, box.right - 4) - model.x;
      const dy = MathUtils.clamp(model.y, box.top, box.bottom) - model.y;
      leader.style.left = `${model.x}px`;
      leader.style.top = `${model.y}px`;
      leader.style.width = `${Math.hypot(dx, dy)}px`;
      leader.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    }
  }

  function draw(time) {
    frame = 0;
    if (!visible) return;
    const movingCamera = !!motion;
    if (motion) {
      const progress = MathUtils.clamp((time - motion.start) / 460, 0, 1);
      const eased = 1 - (1 - progress) ** 3;
      controls.target.lerpVectors(motion.fromTarget, motion.toTarget, eased);
      camera.position.lerpVectors(motion.fromPosition, motion.toPosition, eased);
      camera.zoom = MathUtils.lerp(motion.fromZoom, motion.toZoom, eased);
      camera.updateProjectionMatrix();
      if (progress === 1) motion = null;
    }
    controls.update();
    const runningEffects = inViewport && !document.hidden && festivalMotion.enabled;
    const movingDecorations = runningEffects && (lastDecorationFrame === null || time - lastDecorationFrame >= decorationFrameInterval);
    if (movingDecorations) {
      if (lastDecorationFrame !== null) decorationTime += Math.min((time - lastDecorationFrame) / 1000, .12);
      decorations.animate(decorationTime);
      lastDecorationFrame = time;
    }
    if (cameraDirty || movingCamera || movingDecorations) renderer.render(scene, camera);
    if (cameraDirty || movingCamera) {
      cameraDirty = false;
      projectLabels();
      onZoomChange(camera.zoom, controls.minZoom, controls.maxZoom);
    }
    if (motion || runningEffects) requestDraw();
  }

  function requestDraw() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }

  function redrawCamera() {
    cameraDirty = true;
    requestDraw();
  }

  function updateEffects() {
    lastDecorationFrame = null;
    onEffectsChange(festivalMotion.enabled);
    requestDraw();
  }

  function resize() {
    if (!visible) return;
    bounds.width = Math.max(1, view.clientWidth);
    bounds.height = Math.max(1, view.clientHeight);
    const aspect = bounds.width / bounds.height;
    const halfHeight = campusSize.width * bounds.height / (2 * imageFrameWidth());
    Object.assign(camera, { left: -halfHeight * aspect, right: halfHeight * aspect, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    renderer.setSize(bounds.width, bounds.height, false);
    for (const label of labels) {
      label.width = label.element.offsetWidth;
      label.height = label.element.offsetHeight;
    }
    redrawCamera();
  }

  function moveCamera(target, offset, zoom, animate) {
    const position = target.clone().add(offset);
    motion = null;
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
    if (animate && visible && !reducedMotion.matches) {
      motion = {
        start: performance.now(), fromTarget: controls.target.clone(), toTarget: target.clone(),
        fromPosition: camera.position.clone(), toPosition: position, fromZoom: camera.zoom, toZoom: zoom
      };
    } else {
      controls.target.copy(target);
      camera.position.copy(position);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      controls.update();
    }
    redrawCamera();
  }

  function focusCamera(animate, usePreset = false) {
    const landmark = landmarks.get(selected);
    const overhead = perspective === "top";
    const target = landmark ? landmark.model.position.clone().add(new Vector3(0, 2.8, 0)) : overviewTarget;
    const offset = overhead ? overheadOffset
      : landmark && !usePreset ? camera.position.clone().sub(controls.target) : overviewOffset;
    moveCamera(target, offset, landmark ? focusZoom : 1, animate);
  }

  function setArea(id, animate = true) {
    selected = id;
    for (const [areaId, landmark] of landmarks) landmark.rim.material = areaId === id ? landmark.active : landmark.accent;
    decorations.highlight(landmarks.get(id));
    focusCamera(animate);
  }

  function setPerspective(next, refocus = false) {
    if (perspective === next && !refocus) return;
    perspective = next;
    const overhead = next === "top";
    controls.enableRotate = !overhead;
    controls.minPolarAngle = overhead ? .0001 : .13;
    controls.mouseButtons.LEFT = overhead ? MOUSE.PAN : MOUSE.ROTATE;
    controls.touches.ONE = overhead ? TOUCH.PAN : TOUCH.ROTATE;
    canvas.setAttribute("aria-label", t(overhead ? "俯視校園地圖。方向鍵平移。" : "3D 校園模型。方向鍵平移，按住 Shift 加方向鍵旋轉。"));
    guides.visible = overhead;
    focusCamera(!overhead, true);
  }

  function zoomBy(multiplier) {
    const zoom = MathUtils.clamp((motion?.toZoom ?? camera.zoom) * multiplier, controls.minZoom, controls.maxZoom);
    moveCamera(controls.target, camera.position.clone().sub(controls.target), zoom, true);
  }

  function setVisible(value) {
    visible = value;
    controls.enabled = value;
    lastDecorationFrame = null;
    cancelAnimationFrame(frame);
    frame = 0;
    if (visible) resize();
  }

  controls.addEventListener("change", redrawCamera);
  controls.addEventListener("start", () => { motion = null; });
  reducedMotion.addEventListener("change", () => {
    controls.enableDamping = !reducedMotion.matches;
  }, { signal });
  festivalMotion.subscribe(updateEffects, { signal });
  document.addEventListener("visibilitychange", updateEffects, { signal });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    onUnavailable();
  }, { signal });
  canvas.addEventListener("pointerdown", event => {
    press = event.button === 0 && !activePointers.size ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    activePointers.add(event.pointerId);
  }, { signal });
  canvas.addEventListener("pointermove", event => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press = null;
  }, { signal });
  canvas.addEventListener("pointerup", event => {
    activePointers.delete(event.pointerId);
    const tapped = press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 5;
    press = null;
    if (!tapped) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    picking.setFromCamera(pointer, camera);
    let hit = picking.intersectObjects(models, true)[0]?.object;
    if (!hit && perspective === "top") hit = picking.intersectObjects(hitAreas)[0]?.object;
    while (hit && !hit.userData.areaId) hit = hit.parent;
    if (hit) onSelect(hit.userData.areaId);
  }, { signal });
  canvas.addEventListener("pointercancel", event => {
    activePointers.delete(event.pointerId);
    press = null;
  }, { signal });

  const observer = new ResizeObserver(resize);
  observer.observe(view);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    inViewport = entry.isIntersecting;
    lastDecorationFrame = null;
    requestDraw();
  });
  visibilityObserver.observe(view);
  updateEffects();
  return {
    setArea, setPerspective, zoomBy, setVisible,
    destroy() {
      setVisible(false);
      observer.disconnect();
      visibilityObserver.disconnect();
      listeners.abort();
      controls.dispose();
      const geometries = new Set();
      const materials = new Set();
      scene.traverse(object => {
        object.shadow?.dispose();
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) for (const material of [object.material].flat()) materials.add(material);
      });
      for (const { accent, active } of landmarks.values()) {
        materials.add(accent);
        materials.add(active);
      }
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) renderer.forceContextLoss();
    }
  };
}
