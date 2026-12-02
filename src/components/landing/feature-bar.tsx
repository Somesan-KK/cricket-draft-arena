import { Castle, Trophy, Users } from "lucide-react";

const features = [
  {
    icon: Castle,
    title: "Strategic Drafting",
    copy: "Every pick shapes your victory.",
  },
  {
    icon: Users,
    title: "Build Your Legacy",
    copy: "Assemble the ultimate XI and lead them to glory.",
  },
  {
    icon: Trophy,
    title: "Compete & Rise",
    copy: "Climb the leaderboard and prove you're the best.",
  },
];

/** Three-up value panel anchored to the bottom of the hero. */
export function FeatureBar() {
  return (
    <div className="relative z-20 mx-auto mt-8 w-full max-w-[1000px] px-4 pb-6 sm:mt-10 sm:px-6 lg:pb-8">
      <ul className="grid grid-cols-1 gap-1 overflow-hidden rounded-3xl bg-[image:var(--gradient-panel)] p-2 shadow-[var(--shadow-panel)] backdrop-blur-sm sm:grid-cols-3 sm:gap-0">
        {features.map((feature) => (
          <li
            key={feature.title}
            className="group flex items-start gap-4 border-cream/12 px-5 py-4 sm:border-l sm:first:border-l-0"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-cream/70 text-cream transition-all duration-300 group-hover:scale-110 group-hover:border-cream group-hover:bg-cream/10">
              <feature.icon className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="text-left">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-cream sm:text-xs">
                {feature.title}
              </p>
              <p className="mt-1.5 text-[13px] leading-snug text-cream/70">
                {feature.copy}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
