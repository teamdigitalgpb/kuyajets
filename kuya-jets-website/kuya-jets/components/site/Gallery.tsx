"use client";

import Image from "next/image";
import { useState } from "react";

type Img = { src: string; thumb: string; alt: string };

/** Main photo with selectable thumbnails. */
export function Gallery({ images, name }: { images: Img[]; name: string }) {
  const [i, setI] = useState(0);
  const cur = images[i]!;
  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden border-2 border-ink bg-whitewash">
        <Image key={cur.src} src={cur.src} alt={cur.alt || name} fill priority sizes="(max-width:1024px) 100vw, 50vw" className="animate-[fade_.25s_ease-out] object-contain" />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="More photos">
          {images.map((im, n) => (
            <li key={im.src}>
              <button
                type="button"
                onClick={() => setI(n)}
                aria-pressed={n === i}
                aria-label={`Show photo ${n + 1} of ${images.length}`}
                className="relative block size-20 overflow-hidden border-2 border-rule bg-whitewash aria-pressed:border-enamel"
              >
                <Image src={im.thumb} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
