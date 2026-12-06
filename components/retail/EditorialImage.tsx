import "server-only";
import { getImageProps, type ImageProps } from "next/image";

type Props = Pick<ImageProps, "src" | "alt" | "sizes" | "quality" | "loading" | "fetchPriority" | "style">;

export function EditorialImage({ alt, ...options }: Props) {
  const { props } = getImageProps({ ...options, alt, fill: true });

  // Next generates the responsive WebP URLs on the server for these static photographs.
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} alt={alt} />;
}
