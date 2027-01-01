/** Photo addresses by normalised product name. See docs/DEVELOPMENT.md. */
export type ProductPhotos = {
  base: string;
  items: Record<string, string>;
};

export const NO_PRODUCT_PHOTOS: ProductPhotos = { base: "", items: {} };

/**
 * Ignores case, spacing and leading tags such as [PROMO] or (NEW!), so starting or
 * ending a promotion doesn't lose the photo. Everything else must match.
 */
export function photoNameKey(productName: string): string {
  return productName
    .replace(/^(\s*(\[[^\]]*\]|\([^)]*\)))+/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
