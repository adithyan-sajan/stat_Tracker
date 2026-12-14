import { loadImage, orientImage } from 'exif-js';

/**
 * Compress a photo file to reduce size while preserving orientation
 * @param file - The original photo file
 * @param maxWidth - Maximum width in pixels (default: 1200)
 * @param quality - JPEG quality 0-1 (default: 0.8)
 * @returns Compressed file
 */
export async function compressPhoto(
  file: File,
  maxWidth: number = 1200,
  quality: number = 0.8
): Promise<File> {
  // Load image and fix orientation using exif-js
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(imageUrl);
    const orientedCanvas = await orientImage(img);
    URL.revokeObjectURL(imageUrl);

    // Calculate new dimensions
    let { width, height } = orientedCanvas;
    if (width > maxWidth) {
      const ratio = maxWidth / width;
      width = maxWidth;
      height = Math.round(height * ratio);
    }

    // Create final canvas with compressed dimensions
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get canvas context');
    ctx.drawImage(orientedCanvas, 0, 0, width, height);

    // Convert to blob
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to compress image'));
            return;
          }
          const compressedFile = new File([blob], file.name, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
          resolve(compressedFile);
        },
        'image/jpeg',
        quality
      );
    });
  } catch (error) {
    URL.revokeObjectURL(imageUrl);
    throw error;
  }
}