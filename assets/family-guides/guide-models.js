import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, MathUtils, Mesh, MeshStandardMaterial, QuadraticBezierCurve3, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3
} from "three";
import { addPrincipalHair } from "./principal-hair.js?v=3";
import { addElementaryFace } from "./elementary-face.js?v=4";

// 首頁和校園地圖共用同一套公仔幾何、衣著與隨身道具。
export function createGuideModels() {
  const materials = new Map();
  const sphere = new SphereGeometry(1, 16, 12);
  const block = new BoxGeometry(1, 1, 1);
  const disk = new CylinderGeometry(1, 1, 1, 32);
  const ink = 0x523c33, cream = 0xfff7e5, paprika = 0xd84c32, skin = 0xf0b993;

  function solid(parent, geometry, color, x, y, z, w = 1, h = 1, d = 1) {
    if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, roughness: .89 }));
    const mesh = new Mesh(geometry, materials.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  function oval(parent, color, x, y, z, w, h, d) {
    return solid(parent, sphere, color, x, y, z, w, h, d);
  }

  function stroke(parent, color, points, radius) {
    const curve = new QuadraticBezierCurve3(...points.map(p => new Vector3(...p)));
    return solid(parent, new TubeGeometry(curve, 10, radius, 6, false), color, 0, 0, 0);
  }

  function plate(parent, color, points, depth, x = 0, y = 0, z = 0) {
    const shape = new Shape();
    const last = points.at(-1);
    shape.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
    points.forEach(([px, py], i) => {
      const next = points[(i + 1) % points.length];
      shape.quadraticCurveTo(px, py, (px + next[0]) / 2, (py + next[1]) / 2);
    });
    const mesh = solid(parent, new ExtrudeGeometry(shape, { depth, bevelEnabled: true,
      bevelSegments: 2, bevelSize: .07, bevelThickness: .07, curveSegments: 4 }), color, x, y, z);
    return mesh;
  }

  // 嘴型繞嘴唇本身縮放，靜止時與地圖原本的公仔完全重合。
  function mouthAt(parent, y) {
    const joint = new Group(), lips = new Group();
    joint.name = "guide-mouth";
    joint.position.y = y;
    lips.position.y = -y;
    parent.add(joint);
    joint.add(lips);
    return lips;
  }

  function mascot(parent, green, trackEye) {
    if (green) {
      plate(parent, 0x81a674, [[-1.65,.22],[-2.04,.78],[-1.68,1.35],[-2,2],[-1.97,2.64],[-1.38,3.04],[-1.02,3.49],[-.38,3.31],[.26,3.7],[.83,3.26],[1.47,3.23],[1.67,2.65],[2.04,2.26],[1.78,1.61],[1.94,.91],[1.56,.52],[1.25,.08],[.61,.21],[.12,-.02],[-.52,.25],[-1.1,.08]], .78, 0, .19, -.4).name="mascot-shell";
    } else {
      oval(parent, 0x76c8ca, 0, 1.72, 0, 2.08, 1.66, .9);
    }
    const face = green ? .5 : .86;
    for (const [x,y] of [[-.65,2.76],[.12,3.02]]) {
      const eye=new Group();
      eye.name=x>0 ? "mascot-near-eye" : "mascot-far-eye";
      eye.position.set(x,y,face);
      parent.add(eye);
      oval(eye, cream, 0,0,0, .42, .44, .24);
      const pupil = oval(eye, green ? ink : 0x4f9099, -.04,-.04,.22, .19, .19, .07);
      trackEye?.(pupil, .18, .17, (px, py) =>
        .222 * Math.sqrt(1 - (px/.42)**2 - (py/.44)**2));
    }
    const lips = mouthAt(parent, green ? 2.23 : 2.08);
    if (green) {
      plate(lips, paprika, [[-.58,2.15],[.34,2.47],[.24,2.02],[-.11,1.88]], .06, 0, 0, .53);
    } else {
      stroke(lips, paprika, [[-.51,2.13,1.01],[.19,.96,1.04],[.98,2.13,.85]], .095);
    }
  }

  // 以左手握點作為隨身物的原點，走路、提起與示範時，提把或書脊都留在掌中。
  function principalKeepsake(parent, elementary) {
    const grip = new Group();
    grip.position.set(1.09,1.77,.58);
    parent.add(grip);
    oval(grip,skin,0,0,0,.19,.18,.16);
    const item = new Group();
    item.name = elementary ? "lantern" : "guidebook";
    grip.add(item);
    if (elementary) {
      const red=0xc73b32, warmRed=0xe45c3d, brass=0xeeba60;
      stroke(item,brass,[[-.24,-.33,0],[0,.24,0],[.24,-.33,0]],.035);
      oval(item,red,0,-.65,0,.46,.39,.36);
      for (const x of [-.21,0,.21]) {
        oval(item,warmRed,x,-.65,.012,.205,.385,.355-Math.abs(x)*.28);
      }
      for (const y of [-.31,-.98]) solid(item,disk,brass,0,y,0,.25,.10,.22);
      solid(item,disk,red,0,-1.13,0,.064,.24,.064);
      oval(item,brass,0,-1.03,0,.075,.07,.075);
    } else {
      item.rotation.set(-.16,-.18,-.10);
      solid(item,block,0xffe7b6,.18,-.07,0,.67,.84,.16);
      for (const z of [-.105,.105]) solid(item,block,0x167774,.18,-.07,z,.74,.94,.05);
      solid(item,block,0x145756,-.17,-.07,0,.082,.94,.25);
      solid(item,block,0xf5bf56,.21,.025,.142,.25,.25,.024).rotation.z=Math.PI/4;
      solid(item,block,0xfdf1cd,.21,.025,.159,.115,.115,.020).rotation.z=Math.PI/4;
      solid(item,block,0xd9523d,.40,-.54,.02,.10,.17,.04);
    }
    oval(grip,skin,-.095,.04,.145,.105,.09,.073);
    return item;
  }

  // 裙片從腰線垂到腳踝，整圈封合；步伐只帶動布料，側面也不會露出腿部模型。
  function formalSkirt(parent) {
    const profile=[[0,-1.125],[.96,-1.125],[.99,-1.10],[.975,-1.045],[.91,-.79],[.81,-.47],
      [.735,-.21],[.68,-.06],[.665,0],[0,0]];
    const geometry=new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),48);
    const position=geometry.attributes.position;
    for (let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const fold=1+.037*Math.cos(6*Math.atan2(x,z))*MathUtils.smoothstep(-y,.10,1.10);
      position.setXYZ(i,x*fold,y,z*fold*.72);
    }
    geometry.computeVertexNormals();
    const skirt=solid(parent,geometry,0x31445c,0,1.45,0);
    skirt.name="formal-long-skirt";
    solid(parent,disk,0x243448,0,1.45,0,.708,.10,.50);
    return skirt;
  }

  function principal(parent, elementary, trackEye) {
    const jacket = elementary ? 0x575965 : 0x2d4059;
    const legSpacing=elementary ? .33 : .43;
    const legs = [-legSpacing,legSpacing].map(x => {
      const leg = new Group();
      leg.position.set(x,1.13,0);
      parent.add(leg);
      if (elementary) {
        oval(leg,skin,0,-.76,0,.13,.22,.14);
        oval(leg,0x2d3036,0,-.93,.10,.265,.155,.355);
      } else {
        oval(leg,jacket,0,-.51,0,.26,.62,.25);
        oval(leg,ink,0,-.91,.13,.34,.19,.43);
      }
      return leg;
    });
    const skirt=elementary ? formalSkirt(parent) : null;
    oval(parent,jacket,0,elementary ? 1.80 : 1.5,0,elementary ? .84 : .91,elementary ? .64 : .93,.5);
    const rightArm = new Group();
    parent.add(rightArm);
    oval(rightArm,jacket,-.88,1.73,.06,.29,.54,.26).rotation.z=-.29;
    oval(rightArm,skin,-1.02,1.34,.135,.18,.20,.16);
    const leftArm = new Group();
    parent.add(leftArm);
    oval(leftArm,jacket,.87,1.78,.06,.31,.46,.28).rotation.z=.32;
    oval(leftArm,jacket,1.03,1.67,.33,.22,.22,.33).rotation.x=-.22;
    const keepsake = principalKeepsake(leftArm, elementary);
    const lips = mouthAt(parent, elementary ? 2.67 : 2.77);
    if (elementary) addElementaryFace(parent,skin,oval,lips,trackEye);
    else {
      oval(parent,skin,0,3.04,.07,1.03,1.045,.83);
      for (const side of [-1,1]) {
        oval(parent,skin,side*.98,3.02,.10,.18,.245,.165);
        oval(parent,0xd59875,side*1.065,3.02,.21,.067,.126,.061);
        stroke(parent,0x525050,[[side*.21,3.40,.865],[side*.40,3.50,.825],[side*.61,3.39,.735]],.043);
      }
      oval(parent,0xe1a57e,0,2.99,.892,.15,.19,.145);
      for (const x of [-.4,.4]) {
        if (trackEye) {
          // 眼白與瞳孔都留在鏡框內，讓投影時也看得出視線方向。
          const socket = new Group();
          socket.position.set(x, 3.13, .855);
          socket.rotation.y = Math.sign(x) * .30;
          parent.add(socket);
          oval(socket, cream, 0, 0, 0, .20, .15, .065);
          const pupil = oval(socket, ink, 0, 0, .06, .087, .086, .035);
          trackEye(pupil, .10, .055);
        } else {
          oval(parent,ink,x,3.13,.88,.11,.12,.055);
        }
      }
      stroke(lips,ink,[[-.25,2.78,.89],[0,2.53,.92],[.28,2.79,.88]],.045);
    }
    addPrincipalHair(parent,elementary);
    if (elementary) {
      plate(parent,cream,[[-.36,2.12],[.35,2.12],[0,1.74]],.03,0,0,.43);
      for (const side of [-1,1]) {
        plate(parent,0x65707b,[[side*.43,2.15],[side*.14,2.14],[side*.02,1.73],[side*.35,1.95]],.035,0,0,.465);
      }
      for (const y of [1.57,1.71]) oval(parent,0xc5a16d,0,y,.48,.040,.040,.028);
    } else {
      for (const side of [-1,1]) {
        const x=side*.43;
        const rim=[[-.335,.10],[-.25,.18],[.21,.18],[.345,.085],[.286,-.135],[.14,-.19],[-.205,-.166],[-.30,-.09]]
          .map(([dx,dy])=>new Vector3(x+dx,3.16+dy,.967-Math.abs(x+dx)*.13));
        solid(parent,new TubeGeometry(new CatmullRomCurve3(rim,true),36,.033,7,true),0x303437,0,0,0);
        stroke(parent,0x303437,[[side*.765,3.24,.86],[side*.94,3.19,.55],[side*1.01,3.13,.18]],.038);
      }
      stroke(parent,0x303437,[[-.14,3.20,.925],[0,3.29,.99],[.14,3.20,.925]],.04);
      plate(parent,cream,[[-.4,2.13],[.4,2.13],[0,1.37]],.04,0,0,.45);
      plate(parent,0x417e8c,[[-.12,2.06],[.12,2.06],[.13,1.57],[0,1.38],[-.12,1.57]],.045,0,0,.53);
    }
    return { legs, rightArm, leftArm, keepsake, skirt };
  }

  function addFigure(parent, id, trackEye) {
    if (id === "green" || id === "aqua") {
      mascot(parent, id === "green", trackEye);
      return null;
    }
    return principal(parent, id === "elementary", trackEye);
  }

  return { addFigure, solid, oval, stroke, disk, block, skin };
}
