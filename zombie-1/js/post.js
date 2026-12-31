// The picture after the 3D is drawn: glow, colour, grain and, for the hospital, a coarse old-console image.
import * as THREE from 'three';

const quad = (fragment, uniforms) => new THREE.ShaderMaterial({
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vUv; ${fragment}`, uniforms, depthTest: false, depthWrite: false,
});

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.bright = quad('uniform sampler2D map; void main(){ vec3 c = texture2D(map, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c * smoothstep(0.7, 1.6, l), 4.0), 1.0); }', { map: { value: null } });
    this.blur = quad(`uniform sampler2D map; uniform vec2 step;
      void main(){ vec3 c = texture2D(map, vUv).rgb * 0.227;
        c += (texture2D(map, vUv + step * 1.38).rgb + texture2D(map, vUv - step * 1.38).rgb) * 0.316;
        c += (texture2D(map, vUv + step * 3.23).rgb + texture2D(map, vUv - step * 3.23).rgb) * 0.07;
        gl_FragColor = vec4(c, 1.0); }`, { map: { value: null }, step: { value: new THREE.Vector2() } });
    this.final = quad(`
      uniform sampler2D map, glow; uniform float exposure, tone, grain, vignette, bloom, levels, time, hurt, fade; uniform vec3 tint; uniform vec2 size;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float bayer(vec2 p){ vec2 a = mod(floor(p), 4.0); float v = 0.0;
        v += mod(a.x + a.y, 2.0) * 2.0 + mod(a.y, 2.0); vec2 b = floor(a / 2.0); v = v * 4.0 + mod(b.x + b.y, 2.0) * 2.0 + mod(b.y, 2.0); return (v + 0.5) / 16.0; }
      vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main(){
        vec3 c = texture2D(map, vUv).rgb + texture2D(glow, vUv).rgb * bloom;
        c *= exposure * tint;
        c = tone > 0.5 ? film(c) : c / (1.0 + max(c - 0.7, 0.0));
        c = pow(max(c, 0.0), vec3(1.0 / 2.2));
        vec2 q = vUv - 0.5;
        c *= 1.0 - smoothstep(0.25, 0.95, length(q * vec2(1.15, 1.0))) * vignette;
        vec2 px = floor(vUv * size);
        c += (hash(px + floor(time * 18.0)) - 0.5) * grain;
        c = mix(c, vec3(0.32, 0.02, 0.02) * (0.4 + c), hurt * smoothstep(0.1, 0.75, length(q)));
        if (levels > 0.5) c = floor(c * levels + bayer(px)) / levels;
        gl_FragColor = vec4(c * (1.0 - fade), 1.0);
      }`, {
      map: { value: null }, glow: { value: null }, exposure: { value: 1 }, tone: { value: 0 }, grain: { value: 0 }, vignette: { value: 0 }, bloom: { value: 0 },
      levels: { value: 0 }, time: { value: 0 }, hurt: { value: 0 }, fade: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, size: { value: new THREE.Vector2(1, 1) },
    });
  }

  setLook(render) {
    this.look = render;
    const u = this.final.uniforms;
    for (const key of ['exposure', 'tone', 'grain', 'vignette', 'bloom', 'levels']) u[key].value = render[key];
    u.tint.value.fromArray(render.tint);
    this.resize();
  }

  resize() {
    if (!this.look) return;
    const full = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const h = this.look.height || full.y;
    const w = Math.max(2, Math.round(h * full.x / full.y));
    for (const t of [this.main, this.a, this.b]) t?.dispose();
    const coarse = this.look.height > 0;
    const filter = coarse ? THREE.NearestFilter : THREE.LinearFilter;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: coarse ? 0 : 4, magFilter: filter, minFilter: filter });
    const small = { type: THREE.HalfFloatType, depthBuffer: false };
    this.a = new THREE.WebGLRenderTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), small);
    this.b = this.a.clone();
    this.final.uniforms.size.value.set(w, h);
  }

  pass(material, target) {
    this.mesh.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  render(scene, camera, time) {
    this.renderer.setRenderTarget(this.main);
    this.renderer.render(scene, camera);
    if (this.look.bloom > 0) {
      this.bright.uniforms.map.value = this.main.texture;
      this.pass(this.bright, this.a);
      for (let i = 0; i < 3; i++) {
        const k = 1 + i * 1.3;
        this.blur.uniforms.map.value = this.a.texture;
        this.blur.uniforms.step.value.set(k / this.a.width, 0);
        this.pass(this.blur, this.b);
        this.blur.uniforms.map.value = this.b.texture;
        this.blur.uniforms.step.value.set(0, k / this.a.height);
        this.pass(this.blur, this.a);
      }
    }
    this.final.uniforms.map.value = this.main.texture;
    this.final.uniforms.glow.value = this.a.texture;
    this.final.uniforms.time.value = time;
    this.pass(this.final, null);
  }
}
