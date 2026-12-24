function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function optimizeScreenshot(
  file: File
): Promise<{ dataUrl: string; type: string; size: number }> {
  const rawUrl = await readFileAsDataUrl(file);
  if (file.size <= 450 * 1024 || typeof document === 'undefined') {
    return { dataUrl: rawUrl, type: file.type, size: file.size };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1600;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawUrl, type: file.type, size: file.size });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const outType = 'image/webp';
      const outUrl = canvas.toDataURL(outType, 0.85);
      const approxBytes = Math.round((outUrl.length * 3) / 4);
      if (approxBytes < file.size) {
        resolve({ dataUrl: outUrl, type: outType, size: approxBytes });
      } else {
        resolve({ dataUrl: rawUrl, type: file.type, size: file.size });
      }
    };
    img.onerror = () => resolve({ dataUrl: rawUrl, type: file.type, size: file.size });
    img.src = rawUrl;
  });
}
