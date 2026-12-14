import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: number;
  onChange?: (value: number) => void;
  size?: number;
  className?: string;
};

export function StarRating({ value, onChange, size = 18, className }: Props) {
  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
        const filled = value >= n - 0.5;
        const star = (
          <Star
            key={n}
            width={size}
            height={size}
            className={cn(filled ? "fill-star text-star" : "text-muted-foreground")}
          />
        );
        if (!onChange) return star;
        return (
          <button
            key={n}
            type="button"
            aria-label={`Rate ${n} stars`}
            onClick={() => onChange(n)}
            className="transition-transform hover:scale-115"
          >
            {star}
          </button>
        );
      })}
    </div>
  );
}
