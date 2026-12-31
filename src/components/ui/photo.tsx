import Image, { type ImageProps } from "next/image";
import { isFileUrl } from "@/lib/file-rules";

/** Photos uploaded here are already resized, and the image service can only read public files. */
export function Photo({ alt, ...props }: ImageProps) {
  return <Image {...props} alt={alt} unoptimized={typeof props.src === "string" && isFileUrl(props.src)} />;
}
