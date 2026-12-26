let dbPromise: Promise<IDBDatabase> | undefined;
function open() {
  return (dbPromise ??= new Promise((ok, no) => {
    const r = indexedDB.open("lifeform-anatomy-geometry", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("glb");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
}
async function cached(key: string): Promise<ArrayBuffer | undefined> {
  const db = await open();
  return new Promise((ok, no) => {
    const r = db.transaction("glb").objectStore("glb").get(key);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
self.onmessage = async (e) => {
  const { url, rev, token } = e.data;
  const key = url + "@" + rev;
  try {
    let buf = await cached(key).catch(() => undefined);
    if (!buf) {
      const r = await fetch(url);
      if (!r.ok) throw Error("HTTP " + r.status);
      buf = await r.arrayBuffer();
      try {
        const db = await open();
        db.transaction("glb", "readwrite").objectStore("glb").put(buf, key);
      } catch {
        /* network result remains usable */
      }
    }
    self.postMessage({ token, buf }, { transfer: [buf] });
  } catch (err) {
    self.postMessage({ token, error: String(err) });
  }
};
