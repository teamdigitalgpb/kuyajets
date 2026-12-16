/* eslint-disable @next/next/no-img-element */
import logo from "../../public/logo.png";
type P = { src: string; alt: string; width?: number; height?: number; fill?: boolean; className?: string; priority?: boolean; sizes?: string };
export default function Image({ src, alt, width, height, fill, className = "" }: P) {
  const s = src === "/logo.png" ? (logo as unknown as string) : src;
  return <img src={s} alt={alt} width={width} height={height} className={(fill ? "absolute inset-0 h-full w-full " : "") + className} />;
}
