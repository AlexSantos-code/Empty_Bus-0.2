/** Arquivos aceitos como foto de perfil. SVG fica de fora (pode carregar script) e o tamanho é limitado antes da leitura. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PHOTO_MAX_BYTES = 15 * 1024 * 1024;

/** Motivo para recusar o arquivo, ou '' se pode usar. */
export function photoProblem(file) {
  if (!PHOTO_TYPES.includes(file.type)) return 'Use uma foto JPG, PNG ou WebP.';
  if (file.size > PHOTO_MAX_BYTES) return 'A foto é grande demais (máximo 15 MB).';
  return '';
}
