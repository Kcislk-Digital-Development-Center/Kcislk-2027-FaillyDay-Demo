import { CatmullRomCurve3, DoubleSide, ExtrudeGeometry, Group, Mesh, Shape, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { finish, section, surface, turn } from "./director-sun/sculpt.js?v=2";

// 各截面由帽沿往帽頂排列。前沿微微抬高，兩側仍可看見董事長的鬢髮。
const crownSections = [
  [.60,.88,.78], [.64,.938,.826], [.70,.947,.838], [.83,.951,.844],
  [.96,.936,.829], [1.09,.896,.785], [1.22,.811,.70], [1.32,.681,.576],
  [1.40,.484,.405], [1.445,.275,.227], [1.46,.105,.086], [1.465,.001,.001]
];
const top = crownSections.at(-1)[0];
const bottom = crownSections[0][0];

function crownPoint(angle, height, lift = 0) {
  const [width, depth] = section(crownSections, height);
  const rise = (height - bottom) / (top - bottom);
  const fluting = .009 * Math.sin(Math.PI * rise) * Math.cos(8 * angle);
  const rimTilt = (1 - rise) ** 2 * .055 * Math.cos(angle);
  return new Vector3(
    (width + lift + fluting) * Math.sin(angle),
    height + rimTilt,
    -.023 + (depth + lift + fluting + .028 * (1 - Math.cos(angle))) * Math.cos(angle)
  );
}

function embroidery(parent, material, points, radius, detail) {
  const path = new CatmullRomCurve3(points);
  const geometry = new TubeGeometry(path, detail === "map" ? 14 : 32, radius, detail === "map" ? 5 : 8, false);
  const thread = new Mesh(geometry, material);
  parent.add(thread);
  return thread;
}

function makeWing(palette, detail) {
  const wing = new Group();
  const outline = new Shape();
  outline.moveTo(-.06, -.09);
  outline.bezierCurveTo(.15,-.104, .35,-.048, .53,.045);
  outline.bezierCurveTo(.71,.138, .814,.269, .813,.376);
  outline.bezierCurveTo(.812,.42, .783,.429, .756,.397);
  outline.bezierCurveTo(.72,.353, .678,.326, .635,.322);
  outline.bezierCurveTo(.667,.367, .675,.413, .643,.435);
  outline.bezierCurveTo(.608,.452, .573,.396, .536,.366);
  outline.bezierCurveTo(.484,.318, .411,.32, .34,.304);
  outline.bezierCurveTo(.154,.267, .065,.19, -.044,.135);
  outline.quadraticCurveTo(-.09,.07,-.06,-.09);
  outline.closePath();
  const geometry = new ExtrudeGeometry(outline, {
    depth:.062, bevelEnabled:true, bevelThickness:.013, bevelSize:.011,
    bevelSegments:detail === "map" ? 2 : 4, curveSegments:detail === "map" ? 8 : 16
  });
  wing.add(new Mesh(geometry, palette.gold));
  for (const front of [true,false]) {
    const inlay = new Mesh(geometry, palette.enamel);
    inlay.position.set(.019,.020,front ? .066 : -.033);
    inlay.scale.set(.948,.847,.42);
    wing.add(inlay);
    const emboss = front ? .104 : -.044;
    const stroke = (pairs,r) => embroidery(wing, palette.light, pairs.map(([x,y]) => new Vector3(x,y,emboss)), r, detail);
    stroke([[.038,.034],[.17,.045],[.32,.089],[.44,.157],[.54,.212],[.64,.243],[.712,.303]],.010);
    stroke([[.249,.074],[.318,.127],[.316,.178],[.367,.204],[.412,.189],[.421,.158],[.396,.145]],.009);
    stroke([[.471,.179],[.509,.227],[.500,.264],[.537,.282],[.567,.268]],.0072);
  }
  return wing;
}

export function addFortuneHat(head) {
  const hat = new Group();
  hat.name = "財神帽";
  head.add(hat);
  const detail = head.userData.figureDetail;
  const palette = {
    silk:finish(0xb73639,{roughness:.64,metalness:.055,side:DoubleSide}),
    cuff:finish(0x6c2736,{roughness:.62,metalness:.08,side:DoubleSide}),
    gold:finish(0xd49b48,{metalness:.39,roughness:.40,side:DoubleSide}),
    light:finish(0xf0c779,{metalness:.29,roughness:.39}),
    braid:finish(0xc38247,{metalness:.24,roughness:.51}),
    enamel:finish(0x982b35,{metalness:.14,roughness:.54}),
    jade:finish(0x257f6e,{metalness:.16,roughness:.30})
  };
  function band(material, low, high, lift) {
    return surface(hat, material, 96, 8, (u,v) => crownPoint((u-.5)*turn, high+(low-high)*v, lift));
  }
  const crown = surface(hat, palette.silk, 112, 42, (u,v) => crownPoint((u-.5)*turn, top+(bottom-top)*v));
  crown.name = "朱紅帽冠";
  band(palette.cuff,.611,.852,.009);
  band(palette.gold,.616,.655,.020);
  band(palette.light,.647,.657,.022);
  band(palette.gold,.826,.847,.018);
  const lining = surface(hat, palette.cuff, 96, 4, (u,v) => {
    const p = crownPoint((u-.5)*turn,bottom,.002);
    p.x *= 1-.16*v; p.z *= 1-.17*v; p.y += .043*v;
    return p;
  });
  lining.name = "帽沿";

  // 弧形金線沿帽冠縫合，帽翅正反兩面都有嵌色與金線。
  for (let i=0;i<8;i++) {
    const meridian = Math.PI/8 + turn*i/8;
    const points = [.851,.94,1.05,1.16,1.26,1.34,1.40,1.447].map(y => crownPoint(meridian,y,.003));
    embroidery(hat,palette.braid,points,.0065,detail);
  }
  for (const azimuth of [0,Math.PI]) {
    for (const hand of [-1,1]) {
      const stitch = (pairs,r) => embroidery(hat,palette.light,pairs.map(([angle,y]) => crownPoint(azimuth+hand*angle,y,.017)),r,detail);
      stitch([[.075,.936],[.188,.933],[.27,.977],[.345,1.025],[.423,1.031],[.478,1.013],[.483,.979],[.455,.963],[.426,.976]],.0095);
      stitch([[.215,.944],[.29,.911],[.389,.914],[.474,.946],[.531,.953],[.576,.944]],.007);
    }
  }

  const ball = new SphereGeometry(1, detail === "map" ? 16 : 32, detail === "map" ? 10 : 20);
  function jewel(name, material, x,y,z, sx,sy,sz) {
    const part = new Mesh(ball,material);
    part.name = name;
    part.position.set(x,y,z);
    part.scale.set(sx,sy,sz);
    hat.add(part);
    return part;
  }
  const center = crownPoint(0,.872,.023);
  jewel("金托",palette.gold,0,center.y,center.z,.117,.155,.047);
  jewel("如意翠玉",palette.jade,0,center.y,center.z+.032,.078,.112,.041);
  for (const side of [-1,1]) {
    for (const [angle,sz] of [[.43,.023],[.87,.020],[1.25,.017]]) {
      const p=crownPoint(side*angle,.735,.019);
      jewel("帽箍金釘",palette.braid,p.x,p.y,p.z,sz,sz,sz);
    }
  }
  jewel("頂座",palette.gold,0,1.457,-.023,.13,.035,.116);
  jewel("朱頂",palette.enamel,0,1.489,-.023,.085,.046,.078);
  const ingot = surface(hat, palette.gold, 40, 44, (u,v) => {
    const along=2*v-1, taper=Math.max(.001,1-along*along)**.58;
    const angle=u*turn, bowl=1.544+.084*along**4;
    return new Vector3(.17*along,bowl-.051*taper*Math.cos(angle),-.023+.092*taper*Math.sin(angle));
  });
  ingot.name = "帽頂金元寶";
  jewel("元寶珠心",palette.light,0,1.588,-.023,.093,.056,.068);

  const right = makeWing(palette,detail);
  const left = right.clone(true);
  for (const [wing, side] of [[left,1],[right,-1]]) {
    wing.name = side > 0 ? "左帽翅" : "右帽翅";
    wing.scale.x = side;
    wing.rotation.y = side*.51;
    wing.rotation.z = side*.04;
    wing.position.set(side*.80,.757,-.18);
    hat.add(wing);
  }
}
