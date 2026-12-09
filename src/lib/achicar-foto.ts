// Sólo navegador. Achica una foto antes de subirla (JPEG, lado mayor `lado` px): sube ~150 KB
// en vez de varios MB, y nunca choca con el tope de 4.5 MB de Vercel. El servidor la vuelve a
// codificar de todos modos (sin metadatos). Lo usan el Pool de Talentos y Mi perfil.
export async function achicarFoto(f: File, lado = 800): Promise<Blob> {
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
  const escala = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * escala));
  const h = Math.max(1, Math.round(bmp.height * escala));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("sin canvas");
  ctx.fillStyle = "#ffffff"; // un PNG transparente no queda negro al pasar a JPEG
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("sin blob"))), "image/jpeg", 0.85));
}
