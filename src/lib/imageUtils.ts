import { VALIDATION } from '../types';

/**
 * Compresses an uploaded image file to a JPEG data URL under Firestore's safe budget.
 */
export async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload an image file (JPG, PNG, or WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the uploaded image.'));
    el.src = dataUrl;
  });

  const maxWidth = 960;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image compression is not supported in this browser.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.78;
  let output = canvas.toDataURL('image/jpeg', quality);
  while (output.length > VALIDATION.IMAGE_DATA_MAX && quality > 0.35) {
    quality -= 0.1;
    output = canvas.toDataURL('image/jpeg', quality);
  }

  if (output.length > VALIDATION.IMAGE_DATA_MAX) {
    // Shrink dimensions further
    const scale = 0.65;
    canvas.width = Math.max(320, Math.round(width * scale));
    canvas.height = Math.max(220, Math.round(height * scale));
    const ctx2 = canvas.getContext('2d');
    if (!ctx2) throw new Error('Could not resize image.');
    ctx2.fillStyle = '#FFFFFF';
    ctx2.fillRect(0, 0, canvas.width, canvas.height);
    ctx2.drawImage(img, 0, 0, canvas.width, canvas.height);
    output = canvas.toDataURL('image/jpeg', 0.65);
  }

  if (output.length > VALIDATION.IMAGE_DATA_MAX) {
    throw new Error('This image is too detailed to upload. Please try a smaller screenshot.');
  }

  return output;
}
