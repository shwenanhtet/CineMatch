import { Film } from "lucide-react";
import { useEffect, useState } from "react";

import { optimizePosterUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

export function Poster({
  src,
  alt,
  className,
  width = 600,
}: {
  src?: string | null | undefined;
  alt: string;
  className?: string | undefined;
  width?: number | undefined;
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = optimizePosterUrl(src, width);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={cn(
          "poster-fallback flex items-center justify-center text-muted-foreground",
          className,
        )}
        aria-label={alt}
      >
        <Film className="h-10 w-10 opacity-60" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
