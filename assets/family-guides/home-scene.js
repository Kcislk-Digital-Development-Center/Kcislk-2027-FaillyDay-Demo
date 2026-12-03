import { DirectionalLight, Group, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import { createGuideModels } from "./guide-models.js?v=1";

const restingAngles = { green: .24, elementary: .16, secondary: -.13, aqua: -.24 };

// 四位公仔共用同一張透明畫布，位置和大小跟隨可用滑鼠、觸控及鍵盤操作的角色按鈕。
export function createHomeScene(plaza) {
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
    const rig = models.addFigure(body, id);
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
    return { id, socket, body, anchor, shoulder, rig, attention: 0 };
  });

  let running = false, speaker = "", pointed = "", frame = 0, last = 0, elapsed = 0, disposed = false;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  function draw(dt) {
    if (disposed || gl.isContextLost()) return;
    elapsed += dt;
    figures.forEach((figure, index) => {
      const { id, body, rig, shoulder } = figure;
      const target = running && (id === pointed || id === speaker) ? 1 : 0;
      figure.attention += (target - figure.attention) * (dt ? Math.min(1, dt * 5) : 1);
      const attention = figure.attention;
      const beat = running ? Math.sin(elapsed * 2.1 + index * 1.72) : 0;
      const nod = running ? Math.sin(elapsed * 4.7 + index) : 0;
      body.rotation.y = restingAngles[id] * (1 - .65 * attention) + beat * .055;
      body.rotation.x = .055 + nod * attention * .048;
      body.rotation.z = beat * (rig ? .014 : .029) + nod * attention * .022;
      body.position.y = running ? (beat + 1) * (rig ? .022 : .06) + attention * .065 : 0;
      if (rig) {
        shoulder.rotation.z = -.05 - attention * (.52 + .18 * nod);
        rig.keepsake.rotation.z = (id === "secondary" ? -.10 : 0) + beat * .04;
      } else {
        body.scale.set(1 - .012 * beat, 1 + .022 * beat, 1);
      }
    });
    renderer.render(scene, camera);
    plaza.dataset.figures = "live";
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

  function setState(animate, activeSpeaker) {
    running = animate;
    speaker = activeSpeaker;
    if (!running || gl.isContextLost()) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (!gl.isContextLost()) draw(0);
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  }
  const pointedGuide = element => element?.closest?.("[data-action='guide-home']")?.dataset.guide || "";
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
  canvas.addEventListener("webglcontextrestored", () => { layout(); setState(running, speaker); }, options);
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
