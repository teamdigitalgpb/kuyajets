import Image from "next/image";
import Link from "next/link";

export function Logo({ size = 44, withName = true }: { size?: number; withName?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-3" aria-label="Kuya Jet's home">
      <Image
        src="/logo.png"
        alt=""
        width={size}
        height={size}
        priority
        className="rounded-[3px] ring-1 ring-white/15"
      />
      {withName && (
        <span className="font-display text-[1.6rem] font-black uppercase leading-none tracking-[0.04em] text-white">
          Kuya <span className="text-jet">Jet&rsquo;s</span>
        </span>
      )}
    </Link>
  );
}
