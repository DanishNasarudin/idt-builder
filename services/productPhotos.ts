import {
  createPhotoMatcher,
  productCore,
  productVariant,
  StockPhoto,
  suggestPhotos,
} from "@/lib/photo-matching";
import {
  NO_PRODUCT_PHOTOS,
  photoNameKey,
  ProductPhotos,
} from "@/lib/product-photos";
import fs from "fs/promises";
import path from "path";
import { getStocklistPhotos, sendPhotoReport } from "./stocklistPhotos";
import { CategoryType } from "./textDbPriceListActions";

const PHOTO_LIST = "stocklist-saved-photos.csv";
const OVERRIDES = "photos.json";
const PHOTO_KEY = /^[0-9a-f]{20}$/;
const PHOTO_URL = /^(https:\/\/\S+\/)([0-9a-f]{20})-(?:200|500)\.webp$/;

/** Matching is repeated only when the price list or a photo list changes. */
let lastResult: { input: string; photos: ProductPhotos } | null = null;

async function readOptional(fileName: string): Promise<string> {
  try {
    const filePath = path.join(process.cwd(), "pricelist", fileName);
    return (await fs.readFile(filePath, "utf-8")).replace(/^\uFEFF/, "");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error(`Could not read pricelist/${fileName}:`, error);
    }
    return "";
  }
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  for (const [, quoted, plain, end] of text.matchAll(
    /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g
  )) {
    rows[rows.length - 1].push(quoted?.replace(/""/g, '"') ?? plain ?? "");
    if (end !== ",") rows.push([]);
  }
  return rows;
}

/** Stocklist: Manage photos > Download saved list. */
function parsePhotoList(text: string): { base: string; photos: StockPhoto[] } {
  const [header = [], ...rows] = parseCsv(text);
  const columns = [
    "item_number",
    "item_name",
    "category",
    "brand",
    "photo_url",
  ];
  const [numberAt, nameAt, categoryAt, brandAt, urlAt] = columns.map((column) =>
    header.indexOf(column)
  );
  const photos: StockPhoto[] = [];
  let base = "";

  if (text && [numberAt, nameAt, categoryAt, brandAt, urlAt].includes(-1)) {
    console.error(`Ignoring pricelist/${PHOTO_LIST}: unexpected columns`);
    return { base, photos };
  }
  for (const row of rows) {
    const url = PHOTO_URL.exec(row[urlAt] ?? "");
    if (!url || !row[nameAt]) continue;
    base ||= url[1];
    if (url[1] !== base) continue;
    photos.push({
      itemNumber: row[numberAt].replace(/^'/, ""),
      name: row[nameAt],
      category: row[categoryAt],
      brand: row[brandAt],
      key: url[2],
    });
  }
  return { base, photos };
}

/** Hand-made links: a Stocklist item number, a photo key, or "" for none. */
function parseOverrides(text: string): {
  base: string;
  keys: Map<string, string>;
} {
  const none = { base: "", keys: new Map<string, string>() };
  if (!text.trim()) return none;
  try {
    const { base = "", items } = JSON.parse(text);
    if (
      typeof base !== "string" ||
      (base && new URL(base).protocol !== "https:")
    ) {
      throw new Error('"base" must be an https address');
    }
    if (!items || typeof items !== "object" || Array.isArray(items)) {
      throw new Error('"items" must map product names to items');
    }
    const keys = new Map<string, string>();
    for (const [name, key] of Object.entries(items)) {
      if (typeof key === "string") keys.set(photoNameKey(name), key.trim());
    }
    return { base: base && !base.endsWith("/") ? `${base}/` : base, keys };
  } catch (error) {
    console.error(`Ignoring pricelist/${OVERRIDES}:`, error);
    return none;
  }
}

/**
 * Names often hold the normal price, warranty or specs: "GSK750 V2 (.../N/P:
 * RM599)". When those change, the link still belongs to the product, as long as
 * only one product and one unused link share the rest of the name, and colour,
 * capacity and the like, which can be in the specs, are the same.
 */
function followRenamedProducts(
  linkNames: Map<string, string>,
  productNames: string[]
): Map<string, string> {
  const onList = new Set(productNames.map(photoNameKey));
  type Group = { links: string[]; products: Map<string, string> };
  const byCore = new Map<string, Group>();
  for (const [name, productName] of Array.from(linkNames)) {
    if (onList.has(name)) continue;
    const core = productCore(productName);
    const group: Group = byCore.get(core) ?? { links: [], products: new Map() };
    group.links.push(name);
    if (core) byCore.set(core, group);
  }
  const renamed = new Map<string, string>();
  if (byCore.size === 0) return renamed;
  for (const productName of productNames) {
    byCore
      .get(productCore(productName))
      ?.products.set(photoNameKey(productName), productName);
  }
  for (const { links, products } of Array.from(byCore.values())) {
    if (links.length !== 1 || products.size !== 1) continue;
    const [[product, productName]] = Array.from(products);
    const linkedName = linkNames.get(links[0]) ?? links[0];
    if (linkNames.has(product)) continue;
    if (productVariant(productName) !== productVariant(linkedName)) continue;
    renamed.set(product, links[0]);
  }
  return renamed;
}

/**
 * Finds photos for the products on the price list, using Stocklist's own list
 * or, without one, the exported CSV. Photos are decoration, so a missing or
 * broken list means "no photos", never a broken builder page.
 *
 * Server only, on purpose without "use server". The browser gets the photos in
 * use (app/api/product-photos), without Stocklist names or item numbers.
 */
async function findPhotos(priceList: CategoryType[]): Promise<ProductPhotos> {
  const [stocklist, overridesText] = await Promise.all([
    getStocklistPhotos(),
    readOptional(OVERRIDES),
  ]);
  const listText = stocklist ? "" : await readOptional(PHOTO_LIST);

  const names = priceList.map(({ category_name, products }) => ({
    category: category_name,
    products: products
      .filter(({ is_label }) => !is_label)
      .map(({ product_name }) => product_name),
  }));
  const input = JSON.stringify([
    stocklist?.version,
    listText,
    overridesText,
    names,
  ]);
  if (lastResult?.input === input) return lastResult.photos;

  const list = stocklist ?? parsePhotoList(listText);
  // Switched off in Stocklist: no photos at all, hand-made links included.
  const isOff = stocklist?.enabled === false;
  const overrides = parseOverrides(isOff ? "" : overridesText);
  // Links made in Stocklist win over the local file.
  const linkNames = new Map(
    Array.from(overrides.keys.keys(), (name) => [name, name])
  );
  for (const [productName, item] of stocklist?.links ?? []) {
    const name = photoNameKey(productName);
    overrides.keys.set(name, item.trim());
    linkNames.set(name, productName);
  }
  const renamed = followRenamedProducts(
    linkNames,
    names.flatMap(({ products }) => products)
  );
  const match = createPhotoMatcher(list.photos);
  const base = list.base || overrides.base;
  const keyByItem = new Map(
    list.photos.map(({ itemNumber, key }) => [itemNumber.trim(), key])
  );

  const items: Record<string, string> = {};
  const used = new Set<string>();
  let withPhoto = 0;
  const missing: { name: string; category: string }[] = [];
  for (const { category, products } of names) {
    for (const productName of products) {
      const name = photoNameKey(productName);
      const linkName = renamed.get(name) ?? name;
      const link = overrides.keys.get(linkName);
      linkNames.delete(linkName);
      let key: string | undefined;
      if (link === undefined) {
        const result = match(productName, category);
        if (result.status === "matched") key = result.photo.key;
      } else {
        key = PHOTO_KEY.test(link) ? link : keyByItem.get(link);
      }
      if (key) {
        items[name] = key;
        used.add(key);
        withPhoto += 1;
      } else if (link !== "") {
        // "" means: never show a photo.
        missing.push({ name: productName, category });
      }
    }
  }

  const photos = base ? { base, items } : NO_PRODUCT_PHOTOS;
  lastResult = { input, photos };

  if (stocklist?.enabled) {
    const total = names.reduce((sum, { products }) => sum + products.length, 0);
    sendPhotoReport(() => ({
      total,
      withPhoto,
      missing: names.map(({ category }) => [
        category,
        missing
          .filter((product) => product.category === category)
          .map(({ name }) => name),
      ]),
      unusedLinks: Array.from(linkNames.values()),
      // A photo that nothing uses is the best sign of a name that differs.
      suggestions: suggestPhotos(
        list.photos.filter(({ key }) => !used.has(key)),
        missing
      ).map(({ product, photo }) => [product, photo.itemNumber]),
    }));
  }
  return photos;
}

export async function getProductPhotos(
  priceList: CategoryType[]
): Promise<ProductPhotos> {
  try {
    return await findPhotos(priceList);
  } catch (error) {
    console.error("Product photos:", error);
    return NO_PRODUCT_PHOTOS;
  }
}
