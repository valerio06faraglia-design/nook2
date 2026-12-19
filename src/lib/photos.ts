/**
 * Legge le foto scelte dall'utente (galleria o fotocamera), le ridimensiona
 * e le comprime in JPEG, così occupano poco spazio sul dispositivo.
 */
export async function compressImage(file: File, maxSide = 1280, quality = 0.8): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Formato immagine non supportato'));
      i.src = url;
    });
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Impossibile elaborare la foto');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function compressAll(files: FileList | File[] | null, max = 6): Promise<{ ok: string[]; failed: number }> {
  const list = Array.from(files ?? []).slice(0, max);
  const ok: string[] = [];
  let failed = 0;
  for (const f of list) {
    try { ok.push(await compressImage(f)); } catch { failed++; }
  }
  return { ok, failed };
}
