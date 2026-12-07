export type DimensionsMm = { length: number; width: number; height: number };

type Triangle = [[number, number, number], [number, number, number], [number, number, number]];

function decodeStl(input: Buffer): Triangle[] {
  if (input.length >= 84) {
    const count = input.readUInt32LE(80);
    if (84 + count * 50 === input.length) {
      const triangles: Triangle[] = [];
      for (let i = 0; i < count; i += 1) {
        const offset = 84 + i * 50 + 12;
        const vertex = (n: number): [number, number, number] => [
          input.readFloatLE(offset + n * 12), input.readFloatLE(offset + n * 12 + 4), input.readFloatLE(offset + n * 12 + 8)
        ];
        triangles.push([vertex(0), vertex(1), vertex(2)]);
      }
      return triangles;
    }
  }

  const text = input.toString('utf8');
  const vertexPattern = /^\s*vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s*$/gm;
  const vertices: [number, number, number][] = [];
  for (const match of text.matchAll(vertexPattern)) vertices.push([Number(match[1]), Number(match[2]), Number(match[3])]);
  if (!vertices.length || vertices.length % 3 !== 0) throw new Error('The worker STL is not a supported binary or ASCII STL file.');
  const triangles: Triangle[] = [];
  for (let i = 0; i < vertices.length; i += 3) triangles.push([vertices[i], vertices[i + 1], vertices[i + 2]]);
  return triangles;
}

function unitNormal(a: number[], b: number[], c: number[]): [number, number, number] {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const normal = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
  const length = Math.hypot(...normal) || 1;
  return [normal[0] / length, normal[1] / length, normal[2] / length];
}

export function scaleStlToDimensions(input: Buffer, dimensions: DimensionsMm): Buffer {
  if (input.length > 120 * 1024 * 1024) throw new Error('The source STL exceeds the 120 MB limit.');
  const triangles = decodeStl(input);
  if (!triangles.length || triangles.length > 2_000_000) throw new Error('The STL triangle count is outside the supported range.');
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const triangle of triangles) for (const vertex of triangle) for (let axis = 0; axis < 3; axis += 1) {
    min[axis] = Math.min(min[axis], vertex[axis]);
    max[axis] = Math.max(max[axis], vertex[axis]);
  }
  const target = [dimensions.length, dimensions.width, dimensions.height];
  const extents = max.map((value, axis) => value - min[axis]);
  if (extents.some(value => !Number.isFinite(value) || value <= 0)) throw new Error('The source STL has a zero-size or invalid axis.');
  const factors = target.map((value, axis) => value / extents[axis]);
  const center = min.map((value, axis) => (value + max[axis]) / 2);
  const output = Buffer.alloc(84 + triangles.length * 50);
  Buffer.from('Transform2Shape scaled coordinates in mm', 'ascii').copy(output, 0, 0, 80);
  output.writeUInt32LE(triangles.length, 80);
  const view = new DataView(output.buffer, output.byteOffset, output.byteLength);
  let offset = 84;
  for (const triangle of triangles) {
    const scaled = triangle.map(vertex => vertex.map((coordinate, axis) => (coordinate - center[axis]) * factors[axis]));
    const normal = unitNormal(scaled[0], scaled[1], scaled[2]);
    for (const value of normal) { view.setFloat32(offset, value, true); offset += 4; }
    for (const vertex of scaled) for (const value of vertex) { view.setFloat32(offset, value, true); offset += 4; }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return output;
}
