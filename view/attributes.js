// Accessors produced by build_model.py. The scene batches transformed normals
// into Float32Arrays, so expand KHR_mesh_quantization before applying matrices.
export function attributeReader(glb, model, start) {
  return i => {
    const a=model.accessors[i], v=model.bufferViews[a.bufferView];
    const offset=glb.byteOffset+start+(v.byteOffset||0)+(a.byteOffset||0);
    if (a.componentType===5120 && a.normalized && a.type==="VEC3" && v.byteStride===4) {
      const bytes=new Int8Array(glb.buffer,offset,4*a.count);
      const result=new Float32Array(3*a.count);
      for(let j=0;j<a.count;j++)
        for(let k=0;k<3;k++) result[3*j+k]=Math.max(-1,bytes[4*j+k]/127);
      return result;
    }
    const width={SCALAR:1,VEC3:3}[a.type];
    const Type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];
    if(!Type || !width || v.byteStride) throw Error("Unsupported model attribute "+i);
    return new Type(glb.buffer.slice(offset,offset+a.count*width*Type.BYTES_PER_ELEMENT));
  };
}
