// ?bench=1: render N frames back to back on the real GPU and report frame times into window.__bench.
// Each frame is closed by a 1-pixel readPixels, so the time covers the CPU work and the GPU finishing it.
// Query: bench=1 [&n=240] [&p=0]. Runs with post, then without (scene straight to the canvas).

const stats = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const q = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))];
  return { median: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), min: +s[0].toFixed(2) };
};

export async function runBench({ renderer, frame, setPost, scene, n = 240 }){
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const pass = (withPost) => {
    setPost(withPost);
    for (let i = 0; i < 30; i++){ frame(1 / 60); sync(); }   // warm up (shader compile, buffers)
    const t = [];
    for (let i = 0; i < n; i++){
      const t0 = performance.now();
      frame(1 / 60);
      sync();
      t.push(performance.now() - t0);
    }
    return stats(t);
  };
  const post = pass(true);
  renderer.info.autoReset = false;
  renderer.info.reset();
  frame(1 / 60);
  const calls = renderer.info.render.calls, triangles = renderer.info.render.triangles;
  renderer.info.autoReset = true;
  const noPost = pass(false);
  setPost(true);
  const instances = {};
  scene.traverse((o) => {
    if (!o.visible) return;
    const g = o.geometry;
    if (g && g.isInstancedBufferGeometry) instances[o.name || o.uuid.slice(0, 6)] = g.instanceCount;
    else if (o.isInstancedMesh) instances[o.name || o.uuid.slice(0, 6)] = o.count;
  });
  const c = renderer.domElement;
  window.__bench = {
    w: c.clientWidth, h: c.clientHeight, dpr: renderer.getPixelRatio(), frames: n,
    post, noPost, calls, triangles, instances,
    totalInstances: Object.values(instances).reduce((a, b) => a + b, 0),
  };
  return window.__bench;
}
