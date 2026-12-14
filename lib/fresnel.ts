import * as THREE from 'three';

/**
 * A shell that lights up where a surface turns away from the viewer, the way real glass shows
 * its edges as bright rims. Laid over a glass mesh with the same geometry.
 */
export function fresnelShell(geometry: THREE.BufferGeometry, color = 0xffffff, strength = 0.75, power = 2.6) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    uniforms: { c: { value: new THREE.Color(color) }, s: { value: strength }, p: { value: power } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 c; uniform float s; uniform float p;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), p);
        gl_FragColor = vec4(c, f * s);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.renderOrder = 4;
  return mesh;
}
