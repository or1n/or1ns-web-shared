import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { read3mf, readZip } from "./threemf.mjs";

/** A one-file zip made here, so no binary fixture is kept. */
function zip(name, text) {
  const data = deflateRawSync(Buffer.from(text)), n = Buffer.from(name);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(n.length, 26);
  const dir = Buffer.alloc(46); dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(8, 10); dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(Buffer.byteLength(text), 24); dir.writeUInt16LE(n.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(local.length + n.length + data.length, 16);
  return Buffer.concat([local, n, data, dir, n, end]);
}

test("the objects of a 3MF come out with their name, colour, points and triangles", () => {
  const xml = `<model><resources><basematerials id="1"><base name="a" displaycolor="#112233FF"/></basematerials><object id="2" name="Lid &amp; box" pid="1" pindex="0"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources></model>`;
  const file = zip("3D/3dmodel.model", xml);
  assert.equal(readZip(file).size, 1);
  assert.deepEqual(read3mf(file), [{ name: "Lid & box", color: "#112233", v: [0, 0, 0, 1, 0, 0, 0, 1, 0], t: [0, 1, 2] }]);
  assert.throws(() => read3mf(Buffer.from("not a zip at all, much too plain")), /not a zip/);
});
