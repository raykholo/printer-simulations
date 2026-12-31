// Project the actual bed ink into a mask, once. A reflected ray from the
// glass intersects that mask at the moving cover, in bed coordinates.
export function reflections(THREE, groups, rise) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  let cover;
  const receivers = [];
  for (const g of groups.values()) {
    if (/^(1154-|2211-).*body 1$/.test(g.name)) receivers.push(g);
    if (!/^(Bed logo |Plus 190 |Extended\+ 190 )/.test(g.name)) continue;
    cover = g.clipObject;
    for (const list of g.by.values()) for (const [p,,indices] of list) {
      for (let j = 0; j < indices.length; j += 3) {
        ctx.beginPath();
        for (let k = j; k < j+3; ++k) {
          const i = 3*indices[k];
          ctx.lineTo((p[i]+100)*10.24, (260+rise-p[i+2])*8);
        }
        ctx.fill();
      }
    }
  }
  if (!cover) return;
  const mask = new THREE.CanvasTexture(canvas);
  for (const g of receivers) for (const mesh of g.clipObject.children) {
    if (!mesh.isMesh) continue;
    const glass = g.name.startsWith("1154-");
    const m = mesh.material = mesh.material.clone();
    const enabled = {value: 1};
    mesh.onBeforeRender = () => { enabled.value = +cover.visible; };
    m.customProgramCacheKey = () => glass ? "glassInk" : "rearRods";
    m.onBeforeCompile = shader => {
      shader.uniforms.bedInk = {value: mask};
      shader.uniforms.inkVisible = enabled;
      shader.vertexShader = "varying vec3 rest; varying vec3 eye;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", `#include <begin_vertex>
        rest = position;
        eye = cameraPosition - modelMatrix[3].xyz;`);
      shader.fragmentShader = `varying vec3 rest; varying vec3 eye;
        uniform sampler2D bedInk; uniform float inkVisible;
      ` + shader.fragmentShader.replace("#include <opaque_fragment>", (glass ? `
        if (rest.z > ${232.19+rise} && eye.z > rest.z && eye.y < rest.y) {
          vec3 ray = reflect(normalize(rest-eye), vec3(0.,0.,1.));
          vec3 hit = rest + ray * ((125.5-rest.y)/max(.0001,ray.y));
          vec2 uv = (hit.xz-vec2(-100.,${228+rise}.))/vec2(200.,32.);
          if (all(greaterThan(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)))) {
            float ink = inkVisible * texture2D(bedInk,uv).a;
            outgoingLight *= 1.-.82*ink;
            diffuseColor.a += .43*ink;
          }
        }
      ` : `
        if (rest.y < 168.81 && eye.y < rest.y) {
          float x = rest.x + (rest.x-eye.x)*20.8/max(.01,rest.y-eye.y);
          float d = abs(abs(x)-80.);
          outgoingLight *= 1.-.16*(1.-smoothstep(2.,12.,d));
        }
      `) + "\n#include <opaque_fragment>");
    };
  }
}
