/**
 * Gradient sky dome with sun disc + halo, a moon, and twinkling stars.
 * One draw call (shader-cookbook "Gradient Sky Dome", extended).
 */
import * as THREE from 'three';

export function createSky() {
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uBelow: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0.3, 0.5, -0.8).normalize() },
    uStars: { value: 0 },
    uNight: { value: 0 },
    uTime: { value: 0 },
    uDim: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uTop, uHorizon, uBelow, uSunColor, uSunDir;
      uniform float uStars, uNight, uTime, uDim;
      float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 col = y > 0.0
          ? mix(uHorizon, uTop, pow(clamp(y, 0.0, 1.0), 0.55))
          : mix(uHorizon, uBelow, pow(clamp(-y * 2.2, 0.0, 1.0), 0.7));
        // sun / moon
        vec3 sd = normalize(uSunDir);
        float sdot = clamp(dot(d, sd), 0.0, 1.0);
        float disc = smoothstep(0.9993, 0.9996, sdot);
        float halo = pow(sdot, 12.0) * 0.35 + pow(sdot, 140.0) * 0.45;
        vec3 discCol = mix(vec3(1.0, 0.97, 0.88), vec3(0.95, 0.96, 1.0), uNight);
        col += uSunColor * halo * (1.0 - uNight * 0.5);
        col = mix(col, discCol * 1.4, disc);
        // stars
        if (uStars > 0.01 && y > -0.05) {
          vec3 g = d * 180.0;
          vec3 id = floor(g);
          vec3 f = fract(g) - 0.5;
          float r = h31(id);
          float star = step(0.985, r) * smoothstep(0.32, 0.0, length(f));
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + r * 3.0) + r * 50.0);
          col += vec3(0.9, 0.93, 1.0) * star * tw * uStars * smoothstep(-0.05, 0.25, y) * 1.4;
        }
        col *= 1.0 - uDim * 0.55;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}
