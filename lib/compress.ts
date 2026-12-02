export const MAX_IMAGE_BYTES = 3_000_000;
export async function compressImage(file: File): Promise<File> {
  if (!file.size) throw new Error('这张图片是空文件，请重新选择。');
  if (file.size > 60_000_000) throw new Error('原图超过 60 MB，请先缩小图片。');
  let source: Blob = file;
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(source); }
  catch {
    if (/heic|heif/i.test(file.type + file.name)) {
      const { default: heic2any } = await import('heic2any');
      const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
      source = Array.isArray(converted) ? converted[0] : converted;
      bitmap = await createImageBitmap(source);
    } else throw new Error('无法读取图片，请选择 JPG、PNG、WebP 或 HEIC 照片。');
  }
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前浏览器无法处理图片，请换一个浏览器。');
    let scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    for (let round = 0; round < 8; round++) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.92, 0.84, 0.74, 0.62, 0.48]) {
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob && blob.size <= MAX_IMAGE_BYTES) return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', {type:'image/jpeg'});
      }
      scale *= 0.75;
    }
    throw new Error('图片压缩后仍然过大，请换一张照片。');
  } finally { bitmap.close(); }
}
