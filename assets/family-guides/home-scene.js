import { DirectionalLight, Group, HemisphereLight, OrthographicCamera, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { createGuideModels } from "./guide-models.js?v=8";
import { createFavouriteDance, favouritePose } from "./dance-poses.js?v=6";

const restingAngles = { green: .24, elementary: .16, secondary: -.13, aqua: -.24 };

// 四位公仔共用同一張透明畫布，位置和大小跟隨可用滑鼠、觸控及鍵盤操作的角色按鈕。
export function createHomeScene(plaza, sampleDance) {
  const canvas = plaza.querySelector("canvas");
  const settings = { alpha: true, antialias: true, powerPreference: "low-power" };
  const gl = canvas.getContext("webgl2", settings);
  if (!gl) return null;

  const renderer = new WebGLRenderer({ ...settings, canvas, context: gl });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 3000);
  camera.position.z = 1400;
  scene.add(new HemisphereLight(0xfff7e3, 0xbab3a8, 1.85));
  const sun = new DirectionalLight(0xffe8bd, 2.05);
  sun.position.set(-4, 8, 7);
  const fill = new DirectionalLight(0xcceaf0, .70);
  fill.position.set(6, 4, -2);
  scene.add(sun, fill);

  const models = createGuideModels();
  const figures = [...plaza.querySelectorAll("[data-guide-socket]")].map(socket => {
    const id = socket.dataset.guideSocket;
    const anchor = new Group();
    const body = new Group();
    const eyes = [], eyeCenter = new Vector3();
    const rig = models.addFigure(body, id, (pupil, travelX, travelY, depthAt) => {
      pupil.name = "guide-pupil";
      eyes.push({ pupil, rest: pupil.position.clone(), travelX, travelY, depthAt });
      eyeCenter.add(body.worldToLocal(pupil.getWorldPosition(new Vector3())));
    });
    eyeCenter.divideScalar(eyes.length);
    let shoulder;
    if (rig) {
      // 問候時以肩膀為軸抬手，左手仍提著燈籠或導覽手冊。
      shoulder = new Group();
      shoulder.position.set(-.83, 2.03, .04);
      body.add(shoulder);
      shoulder.add(rig.rightArm);
      rig.rightArm.position.copy(shoulder.position).multiplyScalar(-1);
    }
    body.rotation.order = "YXZ";
    scene.add(anchor);
    anchor.add(body);
    const dance=createFavouriteDance(models,body,rig,id);
    return { id, socket, body, anchor, shoulder, rig, eyes, eyeCenter, dance, gaze: new Vector2(),
      mouth: body.getObjectByName("guide-mouth"), angle: restingAngles[id], attention: 0 };
  });

  const byId = new Map(figures.map(figure => [figure.id, figure]));
  let running = false, speaker = "", partner = "", delivering = false, pointed = "", dancing = false;
  let frame = 0, last = 0, elapsed = 0, disposed = false;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const cursor = new Vector2(), stageCursor = new Vector2(), targetGaze = new Vector2(), eyeWorld = new Vector3();
  let tracking = false;
  // 以每位角色雙眼的實際位置對準游標，轉身、捲動及手機換排後仍各自看向同一點。
  function aimEyes(figure, blend, restingX=0) {
    targetGaze.set(restingX, 0);
    if (tracking) {
      figure.body.localToWorld(eyeWorld.copy(figure.eyeCenter));
      targetGaze.set(stageCursor.x - eyeWorld.x, stageCursor.y - eyeWorld.y);
      targetGaze.divideScalar(Math.hypot(targetGaze.x, targetGaze.y, figure.anchor.scale.x * 1.4));
    }
    figure.gaze.lerp(targetGaze, blend);
    for (const { pupil, rest, travelX, travelY, depthAt } of figure.eyes) {
      const x = rest.x + figure.gaze.x * travelX, y = rest.y + figure.gaze.y * travelY;
      pupil.position.set(x, y, depthAt ? depthAt(x, y) : rest.z);
    }
  }

  function draw(dt) {
    if (disposed || gl.isContextLost()) return;
    elapsed += dt;
    if (tracking) {
      const box = canvas.getBoundingClientRect();
      stageCursor.set(cursor.x - box.left - box.width / 2, box.top + box.height / 2 - cursor.y);
    }
    const gazeBlend = dt ? 1 - Math.exp(-14 * dt) : 1;
    const lead = byId.get(speaker), companion = byId.get(partner);
    const step = running && dancing ? sampleDance() : null;
    const pose = step && favouritePose(step.name,step.phase);
    if (step && plaza.dataset.danceStep!==step.name) plaza.dataset.danceStep=step.name;
    figures.forEach((figure, index) => {
      const { id, body, rig, shoulder, mouth } = figure;
      figure.dance.setActive(Boolean(pose));
      if (pose) {
        const mirror=step.mirrorAlternates && index%2===1;
        figure.dance.apply(pose,mirror);
        mouth.scale.y=1;
        aimEyes(figure,gazeBlend,pose.gazeX*(mirror ? -1 : 1));
        return;
      }
      const talking = id === speaker && delivering && running;
      const listening = id === partner && Boolean(lead);
      const other = listening ? lead : id === speaker ? companion : null;
      const ease = dt ? Math.min(1, dt * 6) : 1;
      const emphasis = running && (talking || id === pointed && !other) ? 1 : 0;
      figure.attention += (emphasis - figure.attention) * ease;
      const beat = running ? Math.sin(elapsed * 2.1 + index * 1.72) : 0;
      const syllable = running ? (.5 + .5 * Math.sin(elapsed * 16 + .7 * Math.sin(elapsed * 5))) : 0;
      const nod = running ? Math.sin(elapsed * (listening ? 3.4 : 4.7) + index) : 0;
      // 以實際的畫面站位決定轉頭方向，兩排的手機版也能看向接話的同伴。
      const dx = other ? other.anchor.position.x - figure.anchor.position.x : 0;
      const dy = other ? other.anchor.position.y - figure.anchor.position.y : 0;
      const distance = Math.hypot(dx, dy) || 1;
      const towards = dx / distance, height = dy / distance;
      const angle = other ? towards * (listening ? .62 : .46) : restingAngles[id] * (1 - .65 * figure.attention);
      figure.angle += (angle - figure.angle) * ease;
      body.rotation.y = figure.angle + beat * .035;
      body.rotation.x = .055 - height * .14 + nod * (listening ? .075 : .045 * figure.attention);
      body.rotation.z = beat * (rig ? .014 : .028) - towards * (listening ? .052 : .028);
      body.position.x += (towards * (other ? .11 : 0) - body.position.x) * ease;
      body.position.y = running ? (beat + 1) * (rig ? .022 : .055) + figure.attention * .065 : 0;
      mouth.scale.y = 1 + (talking ? syllable * (rig ? .32 : .40) : 0);
      if (rig) {
        shoulder.rotation.z = -.05 - figure.attention * (.46 + .22 * nod) - (listening ? .075 : 0);
        rig.keepsake.rotation.z = (id === "secondary" ? -.10 : 0) + beat * .035 + towards * .035;
      } else {
        body.scale.set(1 - .012 * beat, 1 + .022 * beat + (listening ? nod * .013 : 0), 1);
      }
      aimEyes(figure, gazeBlend);
    });
    renderer.render(scene, camera);
    if (plaza.dataset.figures!=="live") plaza.dataset.figures = "live";
  }

  function layout() {
    if (disposed) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    renderer.setSize(Math.round(box.width), Math.round(box.height), false);
    camera.left = -box.width / 2;
    camera.right = box.width / 2;
    camera.top = box.height / 2;
    camera.bottom = -box.height / 2;
    camera.updateProjectionMatrix();
    for (const { socket, anchor } of figures) {
      const spot = socket.getBoundingClientRect();
      anchor.scale.setScalar(Math.min(spot.width, spot.height) / 4.66);
      anchor.position.set(spot.left + spot.width / 2 - box.left - box.width / 2,
        box.height / 2 - (spot.bottom - box.top) + .055 * spot.height, 0);
    }
    draw(0);
  }

  function tick(now) {
    frame = 0;
    if (!running || disposed || gl.isContextLost()) return;
    const ms = now - last;
    if (!last || ms >= 1000 / 30 - 1) {
      draw(last ? Math.min(ms / 1000, .085) : 0);
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function setState(animate, cue) {
    running = animate;
    speaker = cue.speaker;
    partner = cue.partner;
    delivering = cue.speaking;
    dancing = Boolean(cue.dance);
    if (!running || gl.isContextLost()) {
      tracking = false;
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (!gl.isContextLost()) draw(0);
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  }
  const pointedGuide = element => element?.closest?.("[data-action='guide-home']")?.dataset.guide || "";
  const clearGaze = () => { tracking = false; };
  window.addEventListener("pointermove", event => {
    tracking = running && event.pointerType === "mouse";
    if (tracking) cursor.set(event.clientX, event.clientY);
  }, { ...options, passive: true });
  window.addEventListener("pointerdown", event => { if (event.pointerType !== "mouse") clearGaze(); }, options);
  window.addEventListener("pointerout", event => { if (!event.relatedTarget) clearGaze(); }, options);
  window.addEventListener("pointercancel", clearGaze, options);
  window.addEventListener("blur", clearGaze, options);
  plaza.addEventListener("pointerover", event => { if (event.pointerType !== "touch") pointed = pointedGuide(event.target); }, options);
  plaza.addEventListener("pointerleave", () => { pointed = ""; }, options);
  plaza.addEventListener("focusin", event => { pointed = pointedGuide(event.target); }, options);
  plaza.addEventListener("focusout", event => { pointed = pointedGuide(event.relatedTarget); }, options);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    plaza.dataset.figures = "still";
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }, options);
  canvas.addEventListener("webglcontextrestored", () => { layout(); setState(running, { speaker, partner, speaking: delivering, dance:dancing }); }, options);
  const resize = new ResizeObserver(layout);
  resize.observe(plaza);
  for (const { socket } of figures) resize.observe(socket);
  layout();

  return {
    setState,
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      listeners.abort();
      const geometries = new Set(), materials = new Set();
      scene.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) renderer.forceContextLoss();
    }
  };
}
