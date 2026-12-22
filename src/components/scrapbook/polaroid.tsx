import Image from "next/image";

export function Polaroid({
  src,
  alt,
  caption,
  rotation = "-2deg",
  className = "",
}: {
  src: string;
  alt: string;
  caption: string;
  rotation?: string;
  className?: string;
}) {
  return (
    <figure className={`polaroid p-3 pb-7 ${className}`} style={{ transform: `rotate(${rotation})` }}>
      <div className="relative aspect-[4/5] overflow-hidden bg-[rgba(69,55,44,.08)]">
        <Image src={src} alt={alt} fill sizes="(max-width: 768px) 80vw, 320px" className="object-cover sepia-[.12]" />
      </div>
      <figcaption className="pt-3 text-center font-hand text-[20px] leading-none">{caption}</figcaption>
    </figure>
  );
}
