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
        className="rounded-full ring-1 ring-white/15 transition-transform duration-300 group-hover:rotate-[-6deg]"
      />
      {withName && (
        <span className="font-display text-[1.35rem] font-bold leading-none tracking-wide text-white">
          Kuya <span className="text-chevron">Jet&rsquo;s</span>
        </span>
      )}
    </Link>
  );
}
