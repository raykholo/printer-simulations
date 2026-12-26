// Packed linear data, both faces seen from +Z. No colour conversion on upload.
import * as THREE from "./lib/three.module.js";

function face(texture) {
  texture.anisotropy = 1;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 1, alphaTest: .5
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      vec4 board = texture2D(map, vMapUv);
      float tin = 1.0 - smoothstep(.24, .38, board.g);
      vec3 mask = mix(vec3(.00368,.00402,.00478), vec3(.00913,.01033,.01161),
                      smoothstep(.13,.69,board.r));
      vec3 finish = mix(mask, vec3(.584,.571,.527), tin);
      diffuseColor = vec4(mix(finish, vec3(.922,.888,.791), board.b), board.a);
    `).replace("#include <roughnessmap_fragment>", "float roughnessFactor = board.g;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = .45 * tin;");
  };
  return material;
}

async function baked(url, [w,h,t]) {
  const loader = new THREE.TextureLoader();
  const maps = await Promise.all(["top","bottom"].map(side=>loader.loadAsync(url+side+".webp")));
  const group = new THREE.Group();
  const walls = new THREE.BoxGeometry(w,h,t);
  walls.setDrawRange(0,24); // four edges only, so drill holes remain open
  const rim = new THREE.Mesh(walls,new THREE.MeshStandardMaterial({color:0x101114}));
  rim.position.set(w/2,h/2,t/2);
  group.add(rim);
  maps.forEach((map,i)=>{
    const plane = new THREE.PlaneGeometry(w,h);
    if (i) {
      plane.rotateY(Math.PI);
      const uv = plane.attributes.uv;
      for(let j=0;j<uv.count;j++) uv.setX(j,1-uv.getX(j));
    }
    const mesh = new THREE.Mesh(plane,face(map));
    mesh.position.set(w/2,h/2,i?0:t);
    group.add(mesh);
  });
  return group;
}

export async function artwork(board, base) {
  const config = board.artwork;
  const group = await baked(base + config.folder + "/", config.size);
  group.applyMatrix4(new THREE.Matrix4().fromArray(board.place));
  // The export batches some pad faces with taller header pins of the same colour.
  const inverse=group.matrix.clone().invert(), point=new THREE.Vector3();
  function indices(material, positions, original) {
    if(material!==config.padMaterial) return original;
    const low=config.size[2], high=low+config.padHeight;
    function atPad(i) {
      const z=point.fromArray(positions,3*i).applyMatrix4(inverse).z;
      return z>=low-.0001 && z<=high+.0001;
    }
    const keep=[];
    for(let i=0;i<original.length;i+=3) {
      const a=original[i], b=original[i+1], c=original[i+2];
      if(!atPad(a)||!atPad(b)||!atPad(c)) keep.push(a,b,c);
    }
    return keep;
  }
  return {group, indices, omit:new Set(config.replaceMaterials)};
}
