import { Group } from "three";

// 兩位校長沿用同一套圓臉、五官比例與微笑弧線。
export function addPrincipalFace(parent, elementary, trackEye, { oval, stroke, mouthAt, skin, ink, cream }) {
  const width = elementary ? 1 : 1.03;
  oval(parent, skin, 0, 3.04, .07, width, 1.045, .83);

  for (const side of [-1, 1]) {
    const earX = elementary ? .95 : .98;
    oval(parent, skin, side * earX, 3.02, .10, .18, .245, .165);
    oval(parent, 0xd59875, side * (earX + .085), 3.02, .21, .067, .126, .061);
    stroke(parent, elementary ? 0x594139 : 0x525050, [
      [side * .21, 3.40, .865], [side * .40, 3.50, .825], [side * .61, 3.39, .735]
    ], elementary ? .032 : .043);

    const eye = new Group();
    eye.position.set(side * .4, 3.13, .855);
    eye.rotation.y = side * .30;
    parent.add(eye);
    oval(eye, cream, 0, 0, 0, .20, .15, .065);
    const pupil = oval(eye, ink, 0, 0, .06, .087, .086, .035);
    // 地圖與首頁共用同一雙眼睛，只有視線追蹤由場景決定。
    trackEye?.(pupil, .10, .055);
  }

  const nose = elementary ? .80 : 1;
  oval(parent, 0xe1a57e, 0, 2.99, .892, .15 * nose, .19 * nose, .145 * nose);
  const lips = mouthAt(parent, 2.77);
  const smileZ = elementary ? .855 : .89;
  stroke(lips, ink, [
    [-.25, 2.78, smileZ], [0, 2.53, smileZ + .03], [.28, 2.79, smileZ - .01]
  ], elementary ? .036 : .045);
}
