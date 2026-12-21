// Barcode-Erkennung im Hintergrund-Thread (zxing-wasm, funktioniert auch in iOS Safari)
importScripts('vendor/zxing-reader.js');

ZXingWASM.prepareZXingModule({
  overrides: {
    locateFile: (path, prefix) => path.endsWith('.wasm') ? new URL('vendor/zxing_reader.wasm', self.location.href).href : prefix + path,
  },
  fireImmediately: true,
}).then(() => postMessage({ type: 'ready' }), e => postMessage({ type: 'error', message: String(e) }));

const OPTS = {
  formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
  tryHarder: true,
  tryRotate: true,
  maxNumberOfSymbols: 12,
};

onmessage = async ({ data }) => {
  try {
    const res = await ZXingWASM.readBarcodes(data.image, OPTS);
    const codes = res.filter(r => r.isValid).map(r => {
      const p = r.position;
      const xs = [p.topLeft.x, p.topRight.x, p.bottomLeft.x, p.bottomRight.x];
      const ys = [p.topLeft.y, p.topRight.y, p.bottomLeft.y, p.bottomRight.y];
      return {
        text: r.text,
        x: xs.reduce((a, b) => a + b) / 4, y: ys.reduce((a, b) => a + b) / 4,
        w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys),
      };
    });
    postMessage({ type: 'result', id: data.id, codes });
  } catch (e) {
    postMessage({ type: 'result', id: data.id, codes: [], error: String(e) });
  }
};
