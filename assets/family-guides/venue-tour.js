import { MathUtils, Matrix3, Mesh, MeshBasicMaterial, Plane, Raycaster, RingGeometry, Vector3 } from "three";

export function insideOutline(x,z,points) {
  let inside=false;
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const [ax,az]=points[i], [bx,bz]=points[j];
    if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}

export function distanceToEdge(x,z,outline) {
  let nearestSquared=Infinity;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++) {
    const [ax,az]=outline[j], [bx,bz]=outline[i];
    const dx=bx-ax, dz=bz-az;
    const along=MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1),0,1);
    const gapX=x-(ax+along*dx), gapZ=z-(az+along*dz);
    nearestSquared=Math.min(nearestSquared,gapX*gapX+gapZ*gapZ);
  }
  return Math.sqrt(nearestSquared);
}

export function createVenueTour({scene, centers, landmarks, landingSurfaces, roofs=[], campusSize, redraw}) {
  const models=[...landmarks.values()].map(item=>item.model);
  const outside=new Plane(new Vector3(0,1,0),3.15), normal=new Vector3();
  const normalMatrix=new Matrix3(), insideWall=new Vector3(), vertical=new Raycaster(undefined,new Vector3(0,-1,0));
  const ceiling=Math.max(0,...roofs.map(roof=>roof.top))+campusSize.depth;
  const ring=new Mesh(new RingGeometry(1.55,1.78,36),new MeshBasicMaterial({color:0x147773,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  ring.rotation.x=-Math.PI/2;
  ring.visible=false;
  scene.add(ring);

  function surfaceBelow(x,z) {
    vertical.ray.origin.set(x,ceiling,z);
    return vertical.intersectObjects(landingSurfaces,false)[0]?.point;
  }

  // 點到外牆時從牆內側往下找屋頂，避免採用被外牆擋住的地面交點。
  function groundAt(ray) {
    const hit=ray.intersectObjects(landingSurfaces,false)[0];
    if(!hit) return ray.ray.intersectPlane(outside,new Vector3());
    normal.copy(hit.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(hit.object.matrixWorld));
    if(normal.y>.65) return hit.point;
    insideWall.copy(hit.point).addScaledVector(normal,-.06);
    const roof=surfaceBelow(insideWall.x,insideWall.z);
    if(!roof) return hit.point;
    // 細屋簷有腳掌支撐時仍對準游標，較低的外牆則落在牆頂內側。
    if(ray.ray.direction.y<-.001) {
      const aligned=hit.point.clone().addScaledVector(ray.ray.direction,(roof.y-hit.point.y)/ray.ray.direction.y);
      if(aligned.distanceToSquared(roof)<.2**2) return aligned;
    }
    return roof;
  }

  // 先讓整個公仔越過屋簷，離開屋簷後才隨拖移距離降低高度。
  function carryHeight(point,radius) {
    let height=point.y;
    for(const {outline,top} of roofs) {
      if(top<=height) continue;
      const gap=insideOutline(point.x,point.z,outline) ? 0 : distanceToEdge(point.x,point.z,outline);
      const lift=1-MathUtils.smoothstep(gap,radius,radius+2);
      height=Math.max(height,MathUtils.lerp(point.y,top,lift));
    }
    return height;
  }

  function targetAt(ray,label="",point=groundAt(ray)) {
    if (!point) return null;
    if (label) return {area:label,point};
    let part=ray.intersectObjects(models,true)[0]?.object;
    while (part && !part.userData.areaId) part=part.parent;
    if (part) return {area:part.userData.areaId,point};
    const stage=landmarks.get("stage").model.position;
    if (Math.hypot(point.x-stage.x,point.z-stage.z)<8) return {area:"stage",point};
    const x=point.x/campusSize.width+.5,z=point.z/campusSize.depth+.5;
    for (const [id,{outline}] of centers) {
      if (id!=="stage" && insideOutline(x,z,outline)) return {area:id,point};
    }
    return {area:"",point};
  }
  function positionFor(area) {
    const spot=landmarks.get(area).model.position.clone().add(new Vector3(-5.4,.05,2.9));
    return surfaceBelow(spot.x,spot.z) || spot;
  }
  function preview(target) {
    const point=target?.point || (target?.area ? positionFor(target.area) : null);
    ring.visible=Boolean(point);
    if (point) {
      ring.position.copy(point);
      ring.position.y+=.045;
      ring.material.color.setHex(target.area ? 0xdf9135 : 0x127875);
    }
    redraw();
  }
  return {groundAt,carryHeight,targetAt,positionFor,preview};
}
