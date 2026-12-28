/* Les photos HEIC de l'iPhone, décodées sur l'ordinateur avec libheif quand le système ne sait pas les ouvrir. */
'use strict';
importScripts('../vendor/libheif.js');
onmessage = async ({ data }) => {
  try {
    const wasmBinary = await (await fetch('../vendor/libheif.wasm')).arrayBuffer(), H = libheif({ wasmBinary }); if (H.ready) await H.ready;
    const L = new H.HeifDecoder().decode(data); if (!L.length) throw new Error('format inconnu'); const i = L.find(x => x.is_primary && x.is_primary()) || L[0], w = i.get_width(), h = i.get_height(), d = new Uint8ClampedArray(w * h * 4);
    await new Promise((ok, non) => i.display({ data: d, width: w, height: h }, r => r ? ok() : non(new Error('illisible')))); postMessage({ w, h, image: d.buffer }, [d.buffer]);
  } catch (e) { postMessage({ m: String(e && e.message || e) }); }
};
