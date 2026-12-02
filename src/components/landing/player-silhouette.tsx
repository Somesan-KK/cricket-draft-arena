import { User } from "lucide-react";

export function PlayerSilhouette({ size = "md" }: { size?: "sm" | "md" | "lg" | "full" }) {
  const sizeClasses = {
    sm: "h-6 w-6 text-cream/30",
    md: "h-10 w-10 text-cream/40",
    lg: "h-16 w-16 text-cream/50",
    full: "h-full w-full text-cream/20 p-8",
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-black/20 overflow-hidden">
      <User className={sizeClasses[size]} />
    </div>
  );
}
