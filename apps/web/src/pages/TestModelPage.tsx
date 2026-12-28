import { Canvas } from "@react-three/fiber";
import { OrbitControls, useGLTF, Bounds } from "@react-three/drei";
import { Suspense, useState } from "react";
import LightCenter from "@/components/three/LightCenter";

const MODELS = [
  "shotgun/with_hands.glb",
  "shotgun/main.glb",
  "shotgun/single_shell.glb",
  "items/beer.glb",
  "items/adrenaline.glb",
  "items/cigarettes.glb",
  "items/handsaw.glb",
  "items/burner_phone.glb",
  "items/inverter.glb",
  "tabletop/table.glb",
  "tabletop/health_counter.glb",
  "tabletop/shell_machine.glb",
  "characters/hands.glb",
  "characters/hands_on_table.glb",
  "environment/backroom_4.glb",
  "shotgun.glb",
];

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene} />;
}

export default function TestModelPage() {
  const [selected, setSelected] = useState(MODELS[0]);
  return (
    <div className="flex h-screen w-screen bg-black text-white">
      <div className="w-64 overflow-y-auto border-r border-white/10 p-3 text-xs">
        {MODELS.map((m) => (
          <button
            key={m}
            onClick={() => setSelected(m)}
            className={`block w-full truncate rounded p-1 text-left hover:bg-white/10 ${selected === m ? "bg-white/20 font-bold" : ""}`}
          >
            {m}
          </button>
        ))}
      </div>
      <div className="flex-1">
        <Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
          <ambientLight intensity={0.4} />
          <directionalLight position={[5, 10, 5]} intensity={1.2} />
          <Suspense fallback={null}>
            <Bounds fit clip observe margin={1.2}>
              <Model url={`/models/${selected}`} />
            </Bounds>
            <LightCenter position={[0, 7.75, 0]} />
          </Suspense>
          <OrbitControls />
        </Canvas>
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded bg-black/70 px-3 py-1 text-xs">
          {selected}
        </div>
      </div>
    </div>
  );
}
