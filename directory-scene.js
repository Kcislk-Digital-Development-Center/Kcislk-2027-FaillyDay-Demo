import {
  Box3, BufferGeometry, DirectionalLight, Group, HemisphereLight, LineBasicMaterial, LineLoop, MathUtils,
  Mesh, MeshBasicMaterial, MOUSE, OrthographicCamera, PCFShadowMap, PlaneGeometry, Raycaster,
  Scene, ShadowMaterial, Shape, ShapeGeometry, TOUCH, Vector2, Vector3, WebGLRenderer
} from "three";
import { OrbitControls } from "./vendor/three/OrbitControls.js";
import { campusSize, createCampus } from "./directory-campus.js?v=8";
import { createFestivalDecorations } from "./directory-festival.js?v=6";
import { createCampusDetails } from "./assets/family-guides/campus-details.js?v=4";
import { createMapCharacters } from "./assets/family-guides/map-characters.js?v=15";
import { createCampusStudents } from "./assets/family-guides/campus-students.js?v=5";
import { createMapChairman } from "./assets/family-guides/map-chairman.js?v=6";
import { createMapDirectorSun } from "./assets/family-guides/map-director-sun.js?v=3";
import { createMapOrca } from "./assets/family-guides/map-orca.js?v=1";
import { createCampusToys } from "./assets/family-guides/campus-toys.js?v=5";
import { attachNameplate, bindCampusPlay, placeNameplate } from "./assets/family-guides/campus-play.js?v=16-chairman-greetings";
import { choosePropView } from "./assets/family-guides/prop-view.js?v=3";
import { bindGuideDrag } from "./assets/family-guides/guide-drag.js?v=7";
import { createVenueTour } from "./assets/family-guides/venue-tour.js?v=5";

const { t } = window.FamilyDayI18n;

const overviewTarget = new Vector3(0, 1.5, 0);
const overviewOffset = new Vector3(0,184,62);
const exploreOffset = new Vector3(12,133,112);
const exploreTarget = new Vector3(0,1.5,-2);
const overheadOffset = new Vector3(0, 150, .015);
const decorationFrameInterval = 1000 / 30;

function addLighting(scene) {
  const sun = new DirectionalLight(0xfffaf1, 2.12);
  sun.position.set(-53, 92, 44);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left:-155,right:155,top:140,bottom:-140,near:1,far:480});
  sun.position.multiplyScalar(1.85);
  sun.shadow.normalBias = .11;
  sun.shadow.bias = -.00015;
  const ground = new Mesh(new PlaneGeometry(campusSize.width*2,campusSize.width*2), new ShadowMaterial({ color: 0x573d27, opacity: .16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3.16;
  ground.receiveShadow = true;
  scene.add(new HemisphereLight(0xf4fbfa, 0xb7a99c, 1.65), sun, ground);
}

function createRegionGuides(centers) {
  const guides = new Group();
  const hitAreas = [];
  for (const [id, { outline }] of centers) {
    // 原圖的主舞台矩形是標題底色，俯視時以舞台地標定位。
    if (id === "stage") continue;
    const color = ["expo", "market", "club"].includes(id) ? 0xb58a24 : 0x39878c;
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

function labelFootprint(box, anchor = box.getCenter(new Vector3())) {
  const { min, max } = box;
  const corners = [min.x, max.x].flatMap(x => [min.y, max.y].flatMap(y => [min.z, max.z].map(z => new Vector3(x,y,z))));
  return { anchor, corners };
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

export function createDirectoryScene(view, centers, { imageFrameWidth, festivalMotion, onSelect, onTalk, onIntroduce, onZoomChange, onEffectsChange, onUnavailable }) {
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
  const { campus, landmarks, landingSurfaces, roofs } = createCampus(centers);
  const decorations = createFestivalDecorations(campusSize);
  const { guides, hitAreas } = createRegionGuides(centers);
  const characters = createMapCharacters(campusSize);
  const toys = createCampusToys(campusSize);
  const population = createCampusStudents(campusSize,characters.actors,toys);
  const orca=createMapOrca(campusSize);
  const chairman=createMapChairman(campusSize,roofs,landmarks);
  const directorSun=createMapDirectorSun(campusSize,landingSurfaces);
  const people=[...characters.actors,...population.students,...population.helpers];
  const chairmanGuests=[...people,directorSun];
  const fairground = createCampusDetails(campusSize);
  const { cast, words } = window.FamilyDayGuides;
  const section = view.closest(".directory-map");
  for (const actor of characters.actors) {
    actor.caption = section.querySelector(`[data-guide-status="${actor.id}"]`);
    actor.footprint = labelFootprint(actor.duty.bounds);
    const button = document.createElement("button");
    const name = words(...cast[actor.id].name);
    button.type = "button";
    button.className = "guide-beacon map-nameplate";
    button.textContent = name;
    button.dataset.action = "guide-map";
    button.dataset.guide = actor.id;
    button.setAttribute("aria-label", words("和" + name + "聊聊", "Talk to " + name));
    button.setAttribute("aria-haspopup", "dialog");
    button.title = name;
    button.hidden = true;
    actor.stem = attachNameplate(view, button);
    actor.button = button;
  }
  const pickTargets = characters.actors.flatMap(actor => [actor.root,actor.duty.station.group]);
  const peopleColliders=[...population.students,...population.helpers].map(person=>person.collider);
  pickTargets.push(...peopleColliders,...Object.values(toys.sites),orca.body,chairman.group,directorSun.collider);
  scene.add(campus,fairground,decorations.group,guides,characters.group,population.group,toys.group,orca.group,chairman.group,chairman.parcels,directorSun.root);

  const camera = new OrthographicCamera(-1, 1, 1, -1, .5, 420);
  camera.position.copy(overviewTarget).add(overviewOffset);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(overviewTarget);
  controls.minPolarAngle = .13;
  controls.maxPolarAngle = 1.14;
  controls.minZoom = 1;
  controls.maxZoom = 16;
  controls.maxTargetRadius = Math.hypot(campusSize.width,campusSize.depth)/2;
  controls.mouseButtons.LEFT = MOUSE.PAN;
  controls.mouseButtons.RIGHT = MOUSE.ROTATE;
  controls.touches.ONE = TOUCH.PAN;
  controls.touches.TWO = TOUCH.DOLLY_ROTATE;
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
    const box = new Box3().setFromObject(model);
    const anchor = model.position.clone().setY(box.max.y + .35);
    return { id, element, ...labelFootprint(box, anchor), width: 0, height: 0, leader: view.querySelector(`[data-model-leader="${id}"]`) };
  });
  // 幫可直接點選的道具預留畫面位置，也留出花燈搖擺與籤紙升起的空間。
  const toyFootprints = Object.values(toys.sites).map(root => labelFootprint(new Box3().setFromObject(root).expandByScalar(.65)));
  toyFootprints.push(labelFootprint(orca.bounds));
  pickTargets.push(...[...landmarks.values()].map(({model})=>model));
  const labelRay = new Vector3(), followTarget = new Vector3();
  const sightRay = new Raycaster(undefined,undefined,.08,26);
  const sightBlockers = [...landingSurfaces,...Array.from(landmarks.values(),entry=>entry.model),fairground];
  let sightBounds;
  const propObstacles = [
    ...sightBlockers, ...decorations.group.children.filter(node => node.isGroup),
    ...Object.values(toys.sites), ...Array.from(characters.duties.values(), duty => duty.station.group),
    ...characters.actors.map(actor => actor.body), ...peopleColliders, directorSun.collider
  ];
  const picking = new Raycaster();
  const pointer = new Vector2();
  const listeners = new AbortController();
  const { signal } = listeners;
  const activePointers = new Set();
  const bounds = {width:0,height:0};
  let toolbarBoxes = [];
  let venueLabelBoxes = [];
  let press = null;
  let selected = "";
  let perspective = "depth";
  let visible = false;
  let inViewport = false;
  let frame = 0;
  let motion = null;
  let cameraDirty = true;
  let actorsDirty = true;
  let fullOverview = false;
  let watchArrival = null;
  let decorationTime = 0;
  let lastDecorationFrame = null;

  const tour=createVenueTour({scene,centers,landmarks,landingSurfaces,roofs,campusSize,redraw:redrawCharacters});
  const canAnimate=()=>festivalMotion.enabled;
  const play=bindCampusPlay(view,{guideActors:characters.actors,population,toys,orca,chairman,directorSun,camera,words,cast,canAnimate,signal,redraw:redrawCharacters,onOverlayChange:measureOverlays,
    frame(point,width,height,{ prop, helper, orcaView, chairmanView } = {}) {
      characters.endIntro();
      watchArrival=null;
      const target=point.clone().add(new Vector3(0,2.5,0));
      let offset = overheadOffset;
      if (perspective !== "top") {
        offset = new Vector3(16,54,91);
        if (prop===directorSun.collider) offset.set(16,37,96);
        if (chairmanView) offset.set(-64,54,85);
        if (orcaView) {
          const forward=orca.group.getWorldDirection(new Vector3());
          const side=new Vector3(forward.z,0,-forward.x);
          if (side.x<0) side.negate();
          offset=side.multiplyScalar(82).addScaledVector(forward,43).setY(43);
        }
        if (helper) {
          // 從操作者的側前方看，手上的動作與桌面都能入鏡。
          const front=prop.position.clone().sub(helper.path.getPointAt(0)).setY(0).normalize();
          offset=new Vector3(-front.z,0,front.x).multiplyScalar(78).addScaledVector(front,37).setY(65);
        }
        if (prop) offset = choosePropView(prop, offset, propObstacles, null, helper);
      }
      moveCamera(target,offset,framedZoom(width,height),canAnimate());
    }
  });
  const dragging=bindGuideDrag(view,{camera,characters,controls,pick,tour,onTalk,onPlace:placeGuide,onStand:standGuide,
    hitsOrca(ray) {
      const hit=ray.intersectObject(orca.body,true)[0];
      return hit && hit.distance<(ray.intersectObjects(landingSurfaces,false)[0]?.distance ?? Infinity);
    },
    onLift() { motion=null;watchArrival=null;population.interrupt();play.clear(); }, redraw:redrawCharacters,signal});

  function studentVisible(student) {
    sightBounds ??= [...landingSurfaces,...Array.from(landmarks.values(),entry=>entry.model),...fairground.children,
      ...Object.values(toys.sites)].map(root=>({root,box:new Box3().setFromObject(root)}));
    sightRay.ray.origin.copy(student.root.position);
    sightRay.ray.origin.y+=student.headHeight*.78;
    camera.getWorldDirection(sightRay.ray.direction).negate();
    return !sightBounds.some(({root,box})=>sightRay.ray.intersectsBox(box) && sightRay.intersectObject(root,true).length);
  }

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


  function projectCharacters() {
    const occupied = toolbarBoxes.concat(venueLabelBoxes);
    for (const actor of characters.actors) {
      const {body,head,anchor,button} = actor;
      const p = body.localToWorld(anchor.copy(head)).project(camera);
      const inView = Math.abs(p.z) < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
      placeNameplate(actor, inView ? {x:(p.x+1)*bounds.width/2, y:(1-p.y)*bounds.height/2} : null, bounds, occupied);
      button.dataset.parked=String(Boolean(actor.visit));
      button.dataset.venue=actor.visit?.area || "";
      const phase = festivalMotion.enabled || ["carried","talking","parked","introducing","riding"].includes(actor.phase) ? actor.phase : "paused";
      if (button.dataset.phase===phase && button.dataset.station===actor.duty.id) continue;
      button.dataset.phase=phase;
      button.dataset.station=actor.duty.id;
      const caption = {
        going: actor.duty.spot.to, working: actor.duty.spot.work, returning: ["返回迎賓處","Returning to greet visitors"],
        waiting: ["迎接來賓","Greeting visitors"], talking: ["對話中","In conversation"],
        parked: ["在這裡迎賓","Greeting visitors here"], introducing: ["介紹這個場域","Introducing this venue"],
        queued: ["在道具旁等候","Waiting for the prop"], carried: ["拿起中","Being carried"],
        riding: ["騎著虎鯨乘風破浪","Riding the waves with the orca"],
        paused: actor.placed && actor.phase==="working" ? actor.duty.spot.work : ["動作已暫停","Animation paused"]
      }[phase];
      const text = words(...caption);
      button.title = words(...cast[actor.id].name) + " · " + text;
      if (actor.caption) actor.caption.textContent = text;
    }
    return occupied;
  }

  function projectLabels() {
    venueLabelBoxes=[];
    const projected = labels.map(label => ({label,model:projectModel(label)}));
    const occupied = projected.map(({model}) => model).concat(toolbarBoxes, toyFootprints.map(projectModel));
    occupied.push(projectModel(labelFootprint(new Box3().setFromObject(directorSun.collider))));
    // 場地文字避開整條動線；行走時只更新對話提示，不需要每幀重排七個地名。
    for (const actor of characters.actors) {
      const box = projectModel(actor.footprint);
      box.top -= 34;
      occupied.push(box);
    }
    const distanceToCenter = entry => Math.abs(entry.model.x - bounds.width / 2);
    projected.sort((a, b) => Number(b.label.id === selected) - Number(a.label.id === selected) || distanceToCenter(b) - distanceToCenter(a));
    for (const { label, model } of projected) {
      const { element, leader } = label;
      const box = model.inView ? chooseLabelBox(model, label, bounds, occupied) : null;
      element.dataset.labelVisible = String(Boolean(box));
      leader.hidden = !box;
      if (!box) continue;
      venueLabelBoxes.push(box);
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
    let delta = 0;
    if (movingDecorations) {
      if (lastDecorationFrame !== null) delta = Math.min((time - lastDecorationFrame) / 1000, .16);
      decorationTime += delta;
      decorations.animate(decorationTime);
      lastDecorationFrame = time;
    }
    if (cameraDirty || movingCamera || movingDecorations || actorsDirty) {
      actorsDirty = false;
      const animate=canAnimate();
      orca.update(delta);
      orca.scan(people,
        person=>!person.duty || !["carried","talking","introducing"].includes(person.phase),
        person=>{
          if (person.duty) characters.leaveStation(person);
          population.leaveActivity(person);
          play.boarded(person);
        },animate);
      characters.update(camera,delta,animate);
      population.update(animate ? delta : 0);
      chairman.update(chairmanGuests,camera,delta,animate,play.greetingChairman);
      const neighbor=chairman.isGreeting(directorSun) ? chairman.group.position : null;
      directorSun.update(camera,delta,animate,play.greetingDirector,neighbor);
      toys.update(animate ? delta : 0,animate);
      if(delta>0 && !movingCamera && play.followPoint(followTarget)) {
        const shift=followTarget.sub(controls.target).multiplyScalar(1-Math.exp(-delta*4));
        if(shift.lengthSq()>.00001) {
          controls.target.add(shift);camera.position.add(shift);controls.update();
        }
      }
      renderer.render(scene,camera);
      dragging.project();
      if (cameraDirty || movingCamera) projectLabels();
      const nameObstacles = projectCharacters();
      play.project(bounds,toolbarBoxes,nameObstacles);
      if (watchArrival?.phase==="working") {
        const arrived=watchArrival;
        watchArrival=null;
        frameActivity(arrived,true);
      }
    }
    if (cameraDirty || movingCamera) {
      cameraDirty = false;
      onZoomChange(camera.zoom, controls.minZoom, controls.maxZoom);
    }
    if (motion || runningEffects) requestDraw();
  }

  function requestDraw() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }

  function redrawCharacters() {
    actorsDirty = true;
    requestDraw();
  }

  function redrawCamera() {
    cameraDirty = true;
    requestDraw();
  }

  function updateEffects() {
    lastDecorationFrame = null;
    if(!canAnimate()) population.interrupt();
    onEffectsChange(festivalMotion.enabled);
    redrawCamera();
  }

  function measureOverlays() {
    const origin=view.getBoundingClientRect();
    toolbarBoxes=[...section.querySelectorAll("[data-map-overlay]")].map(el=>el.getBoundingClientRect())
      .filter(r=>r.width && r.height).map(r=>({
        left:r.left-origin.left,top:r.top-origin.top,right:r.right-origin.left,bottom:r.bottom-origin.top
      }));
    redrawCamera();
  }

  function resize() {
    if (!visible) return;
    bounds.width = Math.max(1, view.clientWidth);
    bounds.height = Math.max(1, view.clientHeight);
    const aspect = bounds.width / bounds.height;
    const halfHeight = campusSize.width * bounds.height / (2 * imageFrameWidth());
    Object.assign(camera, { left: -halfHeight * aspect, right: halfHeight * aspect, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    renderer.setSize(bounds.width,bounds.height,false);
    measureOverlays();
    for (const label of labels) {
      label.width = label.element.offsetWidth;
      label.height = label.element.offsetHeight;
    }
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


  function framedZoom(worldWidth,worldHeight) {
    const stage=view.parentElement;
    const unitsPerPixel=campusSize.width/imageFrameWidth();
    return MathUtils.clamp(Math.min(stage.clientWidth*unitsPerPixel/worldWidth,
      stage.clientHeight*unitsPerPixel/worldHeight),controls.minZoom,controls.maxZoom);
  }

  function focusCamera(animate,usePreset=false) {
    const landmark=landmarks.get(selected), overhead=perspective==="top";
    const exploring=!landmark && !overhead && !fullOverview;
    const target=landmark ? landmark.model.position.clone().add(new Vector3(0,2.8,0)) : exploring ? exploreTarget : overviewTarget;
    const offset=overhead ? overheadOffset : landmark && !usePreset ? camera.position.clone().sub(controls.target)
      : exploring || landmark ? exploreOffset : overviewOffset;
    const compact=view.parentElement.clientWidth<680;
    const zoom=landmark ? framedZoom(compact?49:76,58) : exploring ? (compact ? 3.25 : 2.22) : 1;
    moveCamera(target,offset,zoom,animate);
  }

  function setArea(id, animate = true, focus = true) {
    if (focus) {
      play.clear();
      characters.endIntro();
      watchArrival=null;
    }
    if (id) fullOverview = false;
    selected = id;
    for (const [areaId, landmark] of landmarks) landmark.rim.material = areaId === id ? landmark.active : landmark.accent;
    decorations.highlight(landmarks.get(id));
    if (focus) focusCamera(animate);
    else redrawCamera();
  }

  function setPerspective(next, refocus = false) {
    if (perspective === next && !refocus) return;
    watchArrival=null;
    play.stopFollowing();
    perspective = next;
    const overhead = next === "top";
    controls.enableRotate = !overhead;
    controls.minPolarAngle = overhead ? .0001 : .13;
    controls.mouseButtons.RIGHT = overhead ? MOUSE.PAN : MOUSE.ROTATE;
    controls.touches.TWO = overhead ? TOUCH.DOLLY_PAN : TOUCH.DOLLY_ROTATE;
    canvas.setAttribute("aria-label", t(overhead ? "俯視校園地圖。方向鍵平移。" : "3D 校園模型。方向鍵平移，按住 Shift 加方向鍵旋轉。"));
    guides.visible = overhead;
    focusCamera(!overhead, true);
  }

  function zoomBy(multiplier) {
    play.stopFollowing();
    watchArrival=null;
    const zoom = MathUtils.clamp((motion?.toZoom ?? camera.zoom) * multiplier, controls.minZoom, controls.maxZoom);
    moveCamera(controls.target, camera.position.clone().sub(controls.target), zoom, true);
  }

  function setTalking(id) {
    if(id) {watchArrival=null;population.interrupt(id);play.clear();}
    else characters.endIntro();
    characters.setTalking(id);
    if (visible) redrawCamera();
  }

  function watchGuide(id) {
    population.interrupt(id);
    play.clear();
    characters.endIntro();
    characters.resume(id);
    characters.update(camera,0);
    const actor = festivalMotion.enabled ? characters.watch(id) : characters.actors.find(item=>item.id===id);
    if (!actor) return;
    const close=actor.phase==="working" || !festivalMotion.enabled;
    watchArrival=close ? null : actor;
    frameActivity(actor,close);
  }

  function frameActivity(actor,close) {
    const target=close ? actor.root.position.clone().lerp(actor.duty.station.group.position,.35).add(new Vector3(0,2.7,0))
      : actor.duty.bounds.getCenter(new Vector3());
    const span=actor.duty.bounds.getSize(new Vector3());
    const forward=actor.duty.station.group.position.clone().sub(actor.duty.path.getPointAt(1)).setY(0).normalize();
    const side=new Vector3(forward.z,0,-forward.x);
    if(side.z<0) side.negate();
    const offset=side.multiplyScalar(68).addScaledVector(forward,85).setY(91);
    const zoom=close ? framedZoom(17,17.5) : framedZoom(Math.max(24,span.x+4),Math.max(26,span.z*.82+6));
    let viewOffset = offset;
    if (perspective === "top") viewOffset = overheadOffset;
    else if (close) viewOffset = choosePropView(actor.duty.station.group, offset, propObstacles, actor);
    moveCamera(target,viewOffset,zoom,true);
  }

  function placeGuide(id,stationId) {
    if (!visible) return;
    if (stationId==="orca") {
      const actor=characters.actors.find(person=>person.id===id);
      if (!actor) return;
      play.watchOrca();
      if (actor.orcaRide) return;
      population.interrupt(id);
      const bank=orca.group.localToWorld(new Vector3(2.25,0,0));
      characters.stand(id,bank,orca.group.position.clone().sub(bank).normalize());
      characters.update(camera,0);
      orca.board(actor,canAnimate());
      play.boarded(actor);
      redrawCharacters();
      return;
    }
    population.interrupt(id);
    play.clear();
    characters.endIntro();
    const actor=characters.place(id,stationId,festivalMotion.enabled);
    if (!actor) return;
    watchArrival=null;
    delete actor.button.dataset.phase;
    characters.update(camera,0);
    dragging.announce(id,words(...actor.duty.spot.work));
    frameActivity(actor,true);
  }

  function standGuide(id,area="",point=null) {
    if (!visible || (area && !landmarks.has(area)) || (!area && !point)) return;
    characters.endIntro();
    population.interrupt(id);
    play.clear();
    const where=point || tour.positionFor(area);
    const facing=camera.position.clone().sub(controls.target).setY(0).normalize();
    const actor=characters.stand(id,where,facing,area);
    if (!actor) return;
    watchArrival=null;
    characters.update(camera,0);
    if (area) {
      if (!point) {
        const target=landmarks.get(area).model.position.clone().lerp(where,.35).add(new Vector3(0,2.5,0));
        moveCamera(target,perspective==="top" ? overheadOffset : exploreOffset,framedZoom(30,32),true);
      }
      onIntroduce(area,id);
    }
    redrawCharacters();
  }

  function setVisible(value) {
    if (visible && !value) {
      dragging.cancel();
      characters.endIntro();
      for (const actor of characters.actors) {
        if (actor.caption) actor.caption.textContent = words(...cast[actor.id].role);
        delete actor.button.dataset.phase;
      }
    }
    visible = value;
    play.setVisible(value);
    if(!value) population.interrupt();
    controls.enabled = value;
    lastDecorationFrame = null;
    cancelAnimationFrame(frame);
    frame = 0;
    if (visible) resize();
  }

  controls.addEventListener("change", redrawCamera);
  controls.addEventListener("start", () => { motion=null;watchArrival=null;play.stopFollowing(); });
  reducedMotion.addEventListener("change", () => {
    controls.enableDamping = !reducedMotion.matches;
    updateEffects();
  }, { signal });
  festivalMotion.subscribe(updateEffects, { signal });
  document.addEventListener("visibilitychange", updateEffects, { signal });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    onUnavailable();
  }, { signal });

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    picking.setFromCamera(pointer,camera);
    let hit = picking.intersectObjects(pickTargets,true)[0]?.object;
    if (!hit && perspective === "top") hit = picking.intersectObjects(hitAreas)[0]?.object;
    while (hit && !hit.userData.chairman && !hit.userData.directorSun && !hit.userData.orca && !hit.userData.guideId && !hit.userData.stationGuide && !hit.userData.studentId && !hit.userData.helperId && !hit.userData.toyId && !hit.userData.areaId) hit=hit.parent;
    if (hit?.userData.studentId) {
      const student=population.students.find(person=>person.id===hit.userData.studentId);
      if (!studentVisible(student)) return;
    } else if (!hit || hit.userData.areaId) {
      const near=play.nearStudent(event.clientX-rect.left,event.clientY-rect.top,studentVisible);
      if (near) return near.root.userData;
    }
    return hit?.userData;
  }

  canvas.addEventListener("pointerdown", event => {
    press = event.button === 0 && !activePointers.size
      ? {id:event.pointerId, x:event.clientX, y:event.clientY, target:pick(event)} : null;
    activePointers.add(event.pointerId);
  }, { signal });
  canvas.addEventListener("pointermove", event => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press = null;
  }, { signal });
  canvas.addEventListener("pointerup", event => {
    activePointers.delete(event.pointerId);
    const tapped = press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 5;
    const target = press?.target;
    press = null;
    if (!tapped || !target) return;
    if(target.chairman) play.meetChairman();
    else if(target.directorSun) play.meetDirectorSun();
    else if(target.orca) play.watchOrca();
    else if(target.toyId) play.playToy(target.toyId);
    else if(target.studentId) play.greetStudent(target.studentId);
    else if(target.helperId) play.meetHelper(target.helperId);
    else if (target.guideId) onTalk(target.guideId);
    else if (target.stationGuide) {
      const duty=characters.duties.get(target.stationGuide);
      onTalk(duty.operator?.id || characters.actors.find(actor=>actor.duty===duty && !actor.visit)?.id || target.stationGuide);
    }
    else if (target.areaId) onSelect(target.areaId);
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
    setArea,setPerspective,zoomBy,setVisible,setTalking,watchGuide,placeGuide,standGuide,
    isParked(id) { return characters.actors.some(actor=>actor.id===id && actor.visit); },
    resumeGuide(id) { characters.resume(id);redrawCharacters(); },
    areaForGuide(id) {
      const actor = characters.actors.find(person => person.id === id);
      return actor?.visit?.area || cast[actor?.duty.id]?.area;
    },
    fitOverview() {fullOverview=true;},
    activityName(id) {
      const actor=characters.actors.find(item=>item.id===id);
      return actor ? words(...actor.duty.spot.work) : "";
    },
    destroy() {
      setVisible(false);
      observer.disconnect();
      visibilityObserver.disconnect();
      listeners.abort();
      controls.dispose();
      for (const actor of characters.actors) { actor.button.remove();actor.stem.remove(); }
      const geometries = new Set();
      const materials = new Set();
      scene.traverse(object => {
        if (object.isInstancedMesh) object.dispose();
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
      chairman.disposeTextures();
      directorSun.disposeTextures();
      renderer.dispose();
      if (!gl.isContextLost()) renderer.forceContextLoss();
    }
  };
}
