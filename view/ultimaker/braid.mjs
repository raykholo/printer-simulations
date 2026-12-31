// Crossed yarns on the existing tube. A unit circle avoids a UV seam.
// Rings use the recorded cable's equal arc length sample intervals.
export function braidLook(THREE, mesh, rings, sides, length) {
  const yarn = new Float32Array(rings * sides * 3);
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const angle = j * 2 * Math.PI / sides;
      yarn.set([Math.cos(angle), Math.sin(angle), length * i / (rings - 1)],
               3 * (i * sides + j));
    }
  }
  mesh.geometry.setAttribute("yarn", new THREE.BufferAttribute(yarn, 3));
  mesh.material.onBeforeCompile = shader => {
    shader.vertexShader = "attribute vec3 yarn; varying vec3 vYarn;\n" +
      shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvYarn = yarn;");
    shader.fragmentShader = "varying vec3 vYarn;\n" +
      shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float arc = atan(vYarn.y, vYarn.x) * 16.;
        float run = vYarn.z * 2.0943951;
        vec2 yarns = smoothstep(vec2(-.3), vec2(.75), cos(vec2(arc + run, arc - run)));
        float weave = max(yarns.x, yarns.y);
        float detail = 1. - smoothstep(1., 3., fwidth(run) + 16. * length(fwidth(vYarn.xy)));
        diffuseColor.rgb *= mix(1., .36 + weave * 1.55, detail);
      `);
  };
}
