import { Aperture, FolderKanban, Gamepad2, MessageCircle } from "lucide-react";

export function OrbitArt({ games = false }: { games?: boolean }) {
  const Center = games ? Gamepad2 : Aperture;
  return (
    <div className="orbit-art" aria-hidden="true">
      <div className="orbit-field" />
      <div className="orbit-ring orbit-ring-inner" />
      <div className="orbit-ring orbit-ring-outer" />
      <div className="orbit-axis" />
      <div className="orbit-core">
        <Center strokeWidth={1.1} />
      </div>
      <span className="orbit-node orbit-node-chat">
        <MessageCircle strokeWidth={1.65} />
      </span>
      <span className="orbit-node orbit-node-work">
        <FolderKanban strokeWidth={1.65} />
      </span>
      <span className="orbit-node orbit-node-games">
        <Gamepad2 strokeWidth={1.65} />
      </span>
    </div>
  );
}
