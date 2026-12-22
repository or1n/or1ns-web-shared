// Worker for shared/js/frame-worker-pool.mjs. Tasks: "grey" { bitmap, x, y, w, h, outW, outH } -> { grey: ArrayBuffer (Uint8, outW*outH), outW, outH }.
self.onmessage = (e) => {
  const { id, task, payload } = e.data;
  try {
    if (task !== "grey") throw new Error("unknown task");
    const { bitmap, x, y, w, h, outW, outH } = payload, c = new OffscreenCanvas(outW, outH), cx = c.getContext("2d", { willReadFrequently: true });
    cx.drawImage(bitmap, x, y, w, h, 0, 0, outW, outH); bitmap.close?.();
    const d = cx.getImageData(0, 0, outW, outH).data, g = new Uint8Array(outW * outH);
    for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;
    self.postMessage({ id, result: { grey: g.buffer, outW, outH } }, [g.buffer]);
  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
