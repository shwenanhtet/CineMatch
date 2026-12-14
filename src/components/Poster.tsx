import { Film } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

export function Poster({
  src,
  alt,
  className,
}: {
  src?: string | null | undefined;
  alt: string;
  className?: string | undefined;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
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
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
