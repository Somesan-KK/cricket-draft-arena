import { PlayerImage } from "@/components/shared/player-image";

const players = [
  { id: 1, name: "Virat K.", fullName: "Virat Kohli", rating: 96, role: "BAT", tilt: -3 },
  { id: 22, name: "B. Stokes", fullName: "Ben Stokes", rating: 90, role: "AR", tilt: -1.5 },
  { id: 4, name: "J. Bumrah", fullName: "Jasprit Bumrah", rating: 94, role: "BOWL", tilt: 0 },
  { id: 5, name: "R. Jadeja", fullName: "Ravindra Jadeja", rating: 88, role: "AR", tilt: 1.5 },
  { id: 36, name: "K. Rabada", fullName: "Kagiso Rabada", rating: 90, role: "BOWL", tilt: 3 },
];

/** Fixed rack of draftable player cards sitting on the left of the scene,
    tilted slightly to feel like cards resting on the bench rather than a
    perfectly flat, front-facing UI strip. */
export function PlayerCardRack() {
  return (
    <div className="pointer-events-none absolute bottom-[22%] left-0 z-20 hidden w-[32%] max-w-[460px] lg:block">
      <ul className="pointer-events-auto flex items-end justify-start pl-6">
        {players.map((player, index) => (
          <li
            key={player.name}
            className="group relative -mr-2 w-[19%] min-w-[92px] origin-bottom rounded-xl border border-cream/15 bg-[image:var(--gradient-card)] p-2.5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)] lg:-mr-1.5 lg:p-3"
            style={{ zIndex: index, transform: `rotate(${player.tilt}deg)` }}
          >
            <PlayerImage
              player={{ id: player.id, name: player.fullName }}
              variant="thumbnail"
              aspectRatio="4/5"
              showInitials={false}
              className="mx-auto mb-2 w-11 lg:w-12 rounded-lg border-cream/25 shadow-xs"
            />
            <p className="truncate text-[9.5px] font-bold uppercase tracking-tight text-cream lg:text-[11px]">
              {player.name}
            </p>
            <p className="mt-0.5 text-lg font-extrabold leading-none text-cream lg:text-2xl">
              {player.rating}
            </p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[0.18em] text-cream/60 lg:text-[9px]">
              {player.role}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-1 ml-2 h-2.5 w-[92%] rounded-sm bg-forest-deep/80 shadow-[0_10px_20px_rgba(31,58,44,0.25)]" />
    </div>
  );
}
