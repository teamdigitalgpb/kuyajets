"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ActionButton, ActionForm } from "@/components/admin/client";
import { deleteImage, makeMainImage, updateImageAlt, uploadImages } from "@/app/admin/(panel)/products/actions";

type Img = { id: number; thumb: string; alt: string };

export function PhotoManager({ productId, images, canEdit }: { productId: number; images: Img[]; canEdit: boolean }) {
  const [previews, setPreviews] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="grid gap-4">
      {images.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {images.map((im, i) => (
            <li key={im.id} className="overflow-hidden rounded-[3px] border-2 border-ink/15 bg-whitewash">
              <div className="relative aspect-[4/3]">
                <Image src={im.thumb} alt={im.alt} fill sizes="240px" className="object-cover" />
                {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-ink px-2 text-xs font-semibold text-board">Main photo</span>}
              </div>
              {canEdit && (
                <div className="grid gap-2 p-2">
                  <ActionForm action={updateImageAlt} submitLabel="Save" submitClass="abtn-ghost min-h-8 px-2 text-xs" className="flex items-end gap-2">
                    {() => (
                      <>
                        <input type="hidden" name="id" value={im.id} />
                        <label className="min-w-0 flex-1 text-xs">
                          <span className="sr-only">Photo description</span>
                          <input name="alt" defaultValue={im.alt} maxLength={200} placeholder="Describe the photo" className="admin-field min-h-8 text-xs" />
                        </label>
                      </>
                    )}
                  </ActionForm>
                  <div className="flex flex-wrap gap-1">
                    {i > 0 && <ActionButton action={makeMainImage} fields={{ id: im.id }} label="Make main" className="abtn-ghost min-h-8 px-2 text-xs" />}
                    <ActionButton action={deleteImage} fields={{ id: im.id }} label="Delete" confirm="Delete?" className="abtn-danger min-h-8 px-2 text-xs" />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No photos yet. The website shows a drawing of the category until you add one.</p>
      )}

      {canEdit && (
        <ActionForm
          action={uploadImages}
          submitLabel="Upload photos"
          pendingText="Uploading…"
          reset
          onSuccess={() => setPreviews([])}
          className="grid gap-3 rounded-[3px] border-2 border-dashed border-ink/25 p-4"
        >
          {(fe) => (
            <>
              <input type="hidden" name="productId" value={productId} />
              <label className="block">
                <span className="mb-1 block font-semibold">Add photos</span>
                <input
                  ref={fileRef}
                  type="file"
                  name="photos"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
                  multiple
                  className="block w-full text-sm file:mr-3 file:min-h-10 file:rounded-[3px] file:border-2 file:border-ink/25 file:bg-board file:px-3 file:font-semibold"
                  onChange={(e) => setPreviews([...(e.target.files ?? [])].slice(0, 8).map((f) => URL.createObjectURL(f)))}
                />
                <span className="mt-1 block text-sm text-muted">JPG, PNG, WebP or HEIC, up to 6 MB each, 8 at a time. Photos are resized and location data is removed.</span>
              </label>
              {fe.photos && <p className="text-sm font-semibold text-signal">{fe.photos}</p>}
              {previews.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {previews.map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src} src={src} alt="" className="size-16 rounded-[3px] object-cover" />
                  ))}
                </div>
              )}
            </>
          )}
        </ActionForm>
      )}
    </div>
  );
}
