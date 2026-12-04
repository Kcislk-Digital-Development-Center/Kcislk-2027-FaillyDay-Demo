import * as THREE from "three";
import { OrbitControls } from "../../../vendor/three/OrbitControls.js";
import { createSmilingChairman } from "../chairman-model.js?v=4";

const canvas = document.querySelector("#character");
const status = document.querySelector("#status");
const buttons = [...document.querySelectorAll("[data-view]")];
// 左右以角色本身為準。每個臉部視角共用同一個旋轉中心和取景大小。
function faceView(degrees) {
  const angle = THREE.MathUtils.degToRad(degrees);
  return { target: [0, 3.91, .035], eye: [10 * Math.sin(angle), 0, 10 * Math.cos(angle)], height: 3.10, width: 3.40 };
}
const views = {
  full:   { target: [0, 2.61, .03], eye: [-1.3, .40, 10.8], height: 5.60, width: 3.44 },
  face: faceView(0),
  left45: faceView(45), right45: faceView(-45),
  left90: faceView(90), right90: faceView(-90),
  packet: { target: [-.02, 1.98, .89], eye: [-1.95, .93, 10], height: 1.85, width: 1.71 }
};

function showCharacter() {
  const renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .99;
  const scene = new THREE.Scene();
  const model = createSmilingChairman();
  scene.add(model.root, new THREE.HemisphereLight(0xfff3e6, 0xded1c9, 1.10));
  for (const [x,y,z,color,power] of [[-5,7,7,0xffead8,2.04],[5,4,6,0xe2ebff,.85],[2,5,-4,0xffe8c5,1.65],[0,1,5,0xffede4,.21]]) {
    const light = new THREE.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }

  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .05, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minZoom = .72;
  controls.maxZoom = 3.4;
  controls.minPolarAngle = .38;
  controls.maxPolarAngle = Math.PI * .61;
  let active = "full";
  const draw = () => renderer.render(scene, camera);

  function fit() {
    const {clientWidth: width, clientHeight: height} = canvas;
    if (!width || !height) return;
    const aspect = width / height;
    const span = Math.max(views[active].height, views[active].width / aspect);
    renderer.setSize(width, height, false);
    camera.top = span / 2;
    camera.bottom = -span / 2;
    camera.right = span * aspect / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    draw();
  }

  function select(key) {
    active = key;
    const {target, eye} = views[key];
    controls.target.fromArray(target);
    camera.position.fromArray(eye).add(controls.target);
    camera.zoom = 1;
    controls.update();
    fit();
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.view === key));
  }

  canvas.addEventListener("keydown", event => {
    const offset = camera.position.clone().sub(controls.target);
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      offset.applyAxisAngle(new THREE.Vector3(0,1,0), event.key === "ArrowLeft" ? -.17 : .17);
      camera.position.copy(controls.target).add(offset);
    } else if (["+", "=", "-"].includes(event.key)) {
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * (event.key === "-" ? .87 : 1.15), controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
    } else return;
    event.preventDefault();
    controls.update();
    draw();
  });
  controls.addEventListener("change", draw);
  for (const button of buttons) button.addEventListener("click", () => select(button.dataset.view));
  new ResizeObserver(fit).observe(canvas.parentElement);
  const requested = new URLSearchParams(location.search).get("view");
  select(Object.hasOwn(views, requested) ? requested : "full");
  model.ready.then(loaded => {
    if (loaded.every(Boolean)) status.hidden = true;
    else status.textContent = "角色材質載入失敗，請重新整理。";
    draw();
  });
}

try {
  showCharacter();
} catch {
  status.textContent = "這個立體預覽需要支援 WebGL 2 的瀏覽器。";
}
