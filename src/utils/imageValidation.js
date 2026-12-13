export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXTENSION_RE = /\.(jpe?g|png|webp)$/i;

export function validateSelectedImage(file) {
  if (!file) {
    return { valid: false, error: 'Please select an image file.' };
  }

  const mime = (file.type || '').toLowerCase();
  const hasAllowedMime = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : false;
  const hasAllowedExt = ALLOWED_EXTENSION_RE.test(file.name || '');

  if (!hasAllowedMime && !hasAllowedExt) {
    return {
      valid: false,
      error: 'Unsupported file type. Please choose a JPG, JPEG, PNG, or WEBP image.',
    };
  }

  if (mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      error: 'Unsupported file type. Please choose a JPG, JPEG, PNG, or WEBP image.',
    };
  }

  if (file.size === 0) {
    return { valid: false, error: 'The selected image file is empty.' };
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Image exceeds the 5 MB size limit. Please choose a smaller image.',
    };
  }

  return { valid: true, error: '' };
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
