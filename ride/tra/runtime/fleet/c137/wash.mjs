import * as T from "../../three.js";
export function wash136(low) {
  const cap = low ? 360 : 820, p = new Float32Array(cap * 9);
  const geo = new T.BufferGeometry(), attr = new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", attr);
  geo.setDrawRange(0, 0);
  const inverse = [0, 1, 2].map(() => new T.Matrix4()), valid = new T.Vector3();
  const mat = new T.ShaderMaterial({
    uniforms: { inverseCar: { value: inverse }, gain: { value: valid } },
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: `varying vec3 point136;
  void main(){point136=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(point136,1.);}`,
    fragmentShader: `uniform mat4 inverseCar[3];uniform vec3 gain; varying vec3 point136;
  void main(){
   float light=0.;
   for(int k=0;k<3;k++){
    vec3 p=(inverseCar[k]*vec4(point136,1.)).xyz;
    float a=smoothstep(1.5,1.85,abs(p.x))*(1.-smoothstep(2.8,6.,abs(p.x)));
    float b=1.-smoothstep(7.,10.4,abs(p.z));
    light+=a*b*gain[k]*exp(-pow(abs(p.y-2.13)*1.31,2.))*(.72+.28*cos(2.51*p.z));
   }
   gl_FragColor=vec4(.89,.84,.64,light*.177);
  }`
  });
  const patch = new T.Mesh(geo, mat);
  patch.frustumCulled = false;
  patch.visible = false;
  patch.name = "車窗投光";
  const eye = new T.Vector3(1e6, 0, 0), tmp = new T.Vector3();
  function update(scene, cam, cars, tunnel) {
    patch.visible = false;
    if (tunnel < 0.01 || !cars.length) return;
    if (cam.distanceToSquared(eye) > 16 || !geo.drawRange.count) {
      eye.copy(cam);
      const near = [];
      scene.traverseVisible((o) => {
        if (o.name !== "tunnel" || !o.geometry?.attributes?.position) return;
        const pos = o.geometry.attributes.position, ix = o.geometry.index?.array;
        for (let j = 0; j < (ix?.length || pos.count); j += 3) {
          const v = ix ? ix[j] : j;
          tmp.fromBufferAttribute(pos, v).applyMatrix4(o.matrixWorld);
          const dist = tmp.distanceToSquared(cam);
          if (dist < 2704) near.push({ dist, pos, ix, j, m: o.matrixWorld });
        }
      });
      near.sort((a, b) => a.dist - b.dist);
      let count = 0;
      const fix15 = typeof location === "undefined" || new URLSearchParams(location.search).get("nan15") !== "0";
      for (const { pos, ix, j, m } of near.slice(0, cap)) {
        const c0 = count;
        for (let i = j; i < j + 3; i++) tmp.fromBufferAttribute(pos, ix ? ix[i] : i).applyMatrix4(m).toArray(p, count++ * 3);
        if (fix15) {
          for (let k = c0 * 3; k < count * 3; k++) if (!Number.isFinite(p[k])) {
            count = c0;
            break;
          }
        }
      }
      attr.needsUpdate = true;
      geo.setDrawRange(0, count);
    }
    valid.set(0, 0, 0);
    cars.slice(0, 3).forEach((o, k) => {
      inverse[k].copy(o.matrixWorld).invert();
      valid.setComponent(k, tunnel);
    });
    patch.visible = geo.drawRange.count > 0;
  }
  return { patch, update, dispose() {
    geo.dispose();
    mat.dispose();
  } };
}
