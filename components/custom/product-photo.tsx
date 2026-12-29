"use client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  NO_PRODUCT_PHOTOS,
  photoNameKey,
  ProductPhotos,
} from "@/lib/product-photos";
import { cn } from "@/lib/utils";
import { ImageIcon } from "lucide-react";
import Image from "next/image";
import React from "react";
import { useMediaQuery } from "usehooks-ts";

const PhotosContext = React.createContext<ProductPhotos>(NO_PRODUCT_PHOTOS);

/**
 * Phones and tablets have no room for the buttons, so only computers load the
 * photo addresses, after the page. Without them there are just no buttons.
 */
export function ProductPhotosProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [photos, setPhotos] = React.useState(NO_PRODUCT_PHOTOS);
  const isDesktop = useMediaQuery(
    "(hover: hover) and (pointer: fine) and (min-width: 768px)",
    { initializeWithValue: false }
  );
  React.useEffect(() => {
    if (!isDesktop) return;
    const controller = new AbortController();
    fetch("/api/product-photos", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : NO_PRODUCT_PHOTOS))
      .then(setPhotos)
      .catch(() => {});
    return () => controller.abort();
  }, [isDesktop]);
  return (
    <PhotosContext.Provider value={isDesktop ? photos : NO_PRODUCT_PHOTOS}>
      {children}
    </PhotosContext.Provider>
  );
}

/** For a list's popover: closing a photo must not close the list behind it. */
export function keepListOpen(event: Event) {
  if (document.querySelector("[data-product-photo]")) event.preventDefault();
}

/** Large photo, or the small one if there is no large file. */
function LargePhoto({ address, alt }: { address: string; alt: string }) {
  const sources = [`${address}-500.webp`, `${address}-200.webp`];
  const [index, setIndex] = React.useState(0);

  if (index >= sources.length) {
    return <p className="py-16 text-center">This photo could not be loaded.</p>;
  }
  return (
    <Image
      src={sources[index]}
      alt={alt}
      width={500}
      height={500}
      className="!block aspect-square w-full"
      onError={() => setIndex(index + 1)}
    />
  );
}

/**
 * Image button for a product that has a photo; nothing for the others. Opens
 * the photo without picking the product. Nothing loads until it is clicked.
 */
export function ProductPhotoButton({
  productName,
  place,
}: {
  productName: string | undefined;
  /** "list": beside the price. "row": a box like the quantity. */
  place: "list" | "row";
}) {
  const { base, items } = React.useContext(PhotosContext);
  const [open, setOpen] = React.useState(false);
  const wrapperRef = React.useRef<HTMLSpanElement>(null);

  if (!productName) return null;
  const name = photoNameKey(productName);
  if (!Object.prototype.hasOwnProperty.call(items, name)) return null;

  // The list would treat clicks and keys in here, or in the dialog, as its own.
  const stop = (event: React.SyntheticEvent) => event.stopPropagation();

  return (
    <span
      ref={wrapperRef}
      className={place === "row" ? "ml-2 flex self-stretch" : "ml-2 flex"}
      onClick={stop}
      onKeyDown={stop}
    >
      <button
        type="button"
        aria-label={`View photo of ${productName}`}
        title="View photo"
        tabIndex={place === "list" ? -1 : undefined}
        onClick={() => setOpen(true)}
        className={cn(
          "flex shrink-0 items-center justify-center bg-white text-black transition-colors hover:bg-primary hover:text-white",
          place === "row"
            ? "min-h-10 w-10 rounded-md"
            : "h-[18px] w-6 self-center rounded border border-zinc-400 hover:border-white hover:bg-zinc-900"
        )}
      >
        <ImageIcon className={place === "row" ? "h-4 w-4" : "h-3 w-3"} />
      </button>
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent
            data-product-photo
            // Above the navbar, which is z-[100]
            className="z-[110] max-w-[min(540px,75vh)] rounded-lg border-zinc-700 bg-[#191c1e] text-white"
            // keepListOpen cancels the key press for the dialog too
            onEscapeKeyDown={() => setOpen(false)}
            onCloseAutoFocus={(event) => {
              // Back to the list's search box, so typing and arrows still work
              const search = wrapperRef.current
                ?.closest("[cmdk-root]")
                ?.querySelector("input");
              if (search) {
                event.preventDefault();
                search.focus();
              }
            }}
          >
            <LargePhoto address={`${base}${items[name]}`} alt={productName} />
            <DialogTitle className="text-base leading-snug">
              {productName}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Product photo
            </DialogDescription>
          </DialogContent>
        </Dialog>
      )}
    </span>
  );
}
