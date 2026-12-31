import { Canvas } from "@react-three/fiber";
import { OrbitControls, Bounds, Stats } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { Model } from "@/components/three/Model";
import { ModelAnimated } from "@/components/three/ModelAnimated";
import { MeasureModel } from "@/components/three/MeasureModel";
import { Shotgun } from "@/components/three/Shotgun";
import { MuzzleFlash } from "@/components/three/MuzzleFlash";
import { useAnimationSequencer } from "@/hooks/use-animation-sequencer";
import { useQuality } from "@/hooks/use-quality";
import { useDevice } from "@/hooks/use-device";
import { MODELS } from "@/lib/three/models";
import { CLIPS, type ClipModelKey } from "@/lib/three/animations/clips";
import { useAnimationQueue } from "@/stores/animation-queue";
import type { ModelBounds } from "@/lib/three/measure";
import {
  SHOOT_SELF_SEQUENCE,
  SHOOT_OPPONENT_SEQUENCE,
} from "@/lib/three/animations/sequences";
import {
  GameSceneContent,
  type ScenePlayer,
} from "@/components/three/GameSceneContent";
import { CameraController } from "@/components/three/CameraController";
import type { CameraView } from "@/lib/three/cameras";
import {
  SCENE_SCALE,
  SEATS,
  activeSeats,
  type SeatId,
} from "@/lib/three/layout";
import LightCenter from "@/components/three/LightCenter";
import type { Item, ItemType } from "@buckshot/types";
import { ItemModel } from "@/components/three/ItemModel";

type Mode = "model" | "anim" | "clips" | "scene" | "items";
type SandboxCameraKind =
  "pov" | "tableCenter" | "shellMachine" | "inventory" | "focusCurrent";

function Sequencer() {
  useAnimationSequencer();
  return null;
}

export default function DevPreviewPage() {
  const device = useDevice();
  const quality = useQuality();
  const [mode, setMode] = useState<Mode>("scene");
  const [selectedPath, setSelectedPath] = useState<string>(MODELS.shotgun);
  const [selectedClipModel, setSelectedClipModel] =
    useState<ClipModelKey>("shotgun");
  const [selectedClip, setSelectedClip] = useState<string | null>(null);
  const [bounds, setBounds] = useState<ModelBounds | null>(null);
  const play = useAnimationQueue((s) => s.play);
  const current = useAnimationQueue((s) => s.current);

  const [previewPlayerCount, setPreviewPlayerCount] = useState<2 | 3 | 4>(4);

  // ── Sandbox state ──
  const [sandboxCurrentSeat, setSandboxCurrentSeat] = useState<SeatId>("N");
  const [sandboxPovSeat, setSandboxPovSeat] = useState<SeatId>("N");
  const [sandboxDirection, setSandboxDirection] = useState<"cw" | "ccw">("cw");
  const [sandboxHasWin, setSandboxHasWin] = useState(false);
  const [sandboxIsShellMachineOpen, setSandboxIsShellMachineOpen] =
    useState(false);
  const [sandboxIsShotgunLocked, setSandboxIsShotgunLocked] = useState(false);
  const [sandboxHp, setSandboxHp] = useState<Record<SeatId, number>>({
    N: 5,
    E: 5,
    S: 5,
    W: 5,
  });
  const [sandboxCameraKind, setSandboxCameraKind] =
    useState<SandboxCameraKind>("pov");
  const [sandboxIsBriefcaseOpen, setSandboxIsBriefcaseOpen] = useState(false);

  const [selectedItemType, setSelectedItemType] =
    useState<ItemType>("cigarettes");
  const [itemState, setItemState] = useState<"idle" | "active">("idle");

  const [debugInventories] = useState<Record<SeatId, Array<Item | null>>>({
    N: [
      { id: "n-1" as Item["id"], type: "adrenaline" },
      { id: "n-2" as Item["id"], type: "remote" },
      { id: "n-4" as Item["id"], type: "cigarettes" },
      { id: "n-5" as Item["id"], type: "hand_saw" },
      { id: "n-6" as Item["id"], type: "inverter" },
      { id: "n-3" as Item["id"], type: "burner_phone" },
      { id: "n-7" as Item["id"], type: "jammer" },
      { id: "n-8" as Item["id"], type: "magnifying_glass" },
    ],
    E: [
      { id: "e-1" as Item["id"], type: "adrenaline" },
      { id: "e-2" as Item["id"], type: "remote" },
      { id: "e-3" as Item["id"], type: "burner_phone" },
      { id: "e-4" as Item["id"], type: "cigarettes" },
      { id: "e-5" as Item["id"], type: "hand_saw" },
      { id: "e-7" as Item["id"], type: "jammer" },
      { id: "e-6" as Item["id"], type: "inverter" },
      { id: "e-8" as Item["id"], type: "magnifying_glass" },
    ],
    S: [
      { id: "s-1" as Item["id"], type: "adrenaline" },
      { id: "s-2" as Item["id"], type: "remote" },
      { id: "s-3" as Item["id"], type: "burner_phone" },
      { id: "s-4" as Item["id"], type: "cigarettes" },
      { id: "s-5" as Item["id"], type: "hand_saw" },
      { id: "s-6" as Item["id"], type: "inverter" },
      { id: "s-7" as Item["id"], type: "jammer" },
      { id: "s-8" as Item["id"], type: "magnifying_glass" },
    ],
    W: [
      { id: "w-1" as Item["id"], type: "adrenaline" },
      { id: "w-2" as Item["id"], type: "remote" },
      { id: "w-3" as Item["id"], type: "burner_phone" },
      { id: "w-4" as Item["id"], type: "cigarettes" },
      { id: "w-5" as Item["id"], type: "hand_saw" },
      { id: "w-6" as Item["id"], type: "inverter" },
      { id: "w-7" as Item["id"], type: "jammer" },
      { id: "w-8" as Item["id"], type: "beer" },
    ],
  });

  const activeSeatList = useMemo(
    () => activeSeats(previewPlayerCount),
    [previewPlayerCount],
  );

  useEffect(() => {
    if (!activeSeatList.includes(sandboxCurrentSeat))
      setSandboxCurrentSeat(activeSeatList[0]!);
    if (sandboxPovSeat && !activeSeatList.includes(sandboxPovSeat))
      setSandboxPovSeat(activeSeatList[0]!);
  }, [activeSeatList, sandboxCurrentSeat, sandboxPovSeat]);

  const previewPlayers: ScenePlayer[] = useMemo(() => {
    return activeSeatList.map((seat) => ({
      seat,
      hp: sandboxHp[seat] ?? 4,
      maxHp: 5,
      isCurrent: sandboxCurrentSeat === seat,
    }));
  }, [activeSeatList, sandboxHp, sandboxCurrentSeat]);

  const adjustHp = (seat: SeatId, delta: number) => {
    setSandboxHp((prev) => ({
      ...prev,
      [seat]: Math.max(0, Math.min(5, prev[seat] + delta)),
    }));
  };

  // Resolve sandbox camera kind → CameraView
  const cameraView: CameraView = useMemo(() => {
    if (sandboxCameraKind === "pov") {
      if (!sandboxPovSeat) return { kind: "tableCenter" };
      return { kind: "pov", seat: sandboxPovSeat };
    }
    if (sandboxCameraKind === "focusCurrent") {
      return { kind: "focusPlayer", seat: sandboxCurrentSeat };
    }
    if (sandboxCameraKind === "tableCenter") return { kind: "tableCenter" };
    if (sandboxCameraKind === "shellMachine") return { kind: "shellMachine" };
    return { kind: "inventory" };
  }, [sandboxCameraKind, sandboxPovSeat, sandboxCurrentSeat]);

  return (
    <div className="flex h-screen w-screen bg-black text-white">
      <div className="w-64 overflow-y-auto border-r border-white/10 p-3 text-xs">
        <div className="mb-2 rounded bg-white/5 p-2 text-[10px] text-white/60">
          Tier: {device.tier} · {device.isMobile ? "mobile" : "desktop"} ·{" "}
          {device.cores} cores
        </div>

        {bounds && (
          <div className="mb-2 rounded bg-white/5 p-2 text-[10px] text-white/60">
            Size: {bounds.size.map((n) => n.toFixed(2)).join(" × ")}
            <br />
            Min: {bounds.min.map((n) => n.toFixed(2)).join(", ")}
            <br />
            Max: {bounds.max.map((n) => n.toFixed(2)).join(", ")}
            <br />
            Center: {bounds.center.map((n) => n.toFixed(2)).join(", ")}
          </div>
        )}

        {current && (
          <div className="mb-2 rounded bg-blue-900/40 p-2 text-[10px]">
            Step: <span className="font-bold">{current.id}</span>
            <br />
            Name: {current.name}
          </div>
        )}

        <div className="mb-2 flex gap-1">
          {([2, 3, 4] as const).map((n) => (
            <button
              key={n}
              onClick={() => setPreviewPlayerCount(n)}
              className={`flex-1 rounded p-1 text-xs ${
                previewPlayerCount === n ? "bg-white/20" : "bg-white/5"
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        <div className="mb-3 flex flex-wrap gap-1">
          {(["model", "anim", "clips", "scene", "items"] as const).map((m) => (
            <button
              key={m}
              className={`flex-1 rounded p-1 text-xs ${
                mode === m ? "bg-white/20" : "bg-white/5"
              }`}
              onClick={() => {
                setMode(m);
                setBounds(null);
              }}
            >
              {m}
            </button>
          ))}
        </div>

        {mode === "model" && (
          <>
            <div className="mb-2 text-white/40">Static models:</div>
            {Object.entries(MODELS).map(([key, path]) => (
              <button
                key={key}
                onClick={() => {
                  setSelectedPath(path);
                  setBounds(null);
                }}
                className={`block w-full truncate rounded p-1 text-left hover:bg-white/10 ${
                  selectedPath === path ? "bg-white/20 font-bold" : ""
                }`}
              >
                {key}
              </button>
            ))}
          </>
        )}

        {mode === "anim" && (
          <>
            <div className="mb-2 text-white/40">Procedural actions:</div>
            <button
              className="mb-1 w-full rounded bg-blue-700 p-1 hover:bg-blue-600"
              onClick={() => play(SHOOT_SELF_SEQUENCE)}
            >
              Shoot self
            </button>
            <button
              className="mb-1 w-full rounded bg-red-700 p-1 hover:bg-red-600"
              onClick={() => play(SHOOT_OPPONENT_SEQUENCE)}
            >
              Shoot opponent
            </button>
          </>
        )}

        {mode === "items" && (
          <>
            <div className="mb-2 text-white/40">Items (9):</div>
            {(
              [
                "beer",
                "cigarettes",
                "hand_saw",
                "magnifying_glass",
                "inverter",
                "burner_phone",
                "adrenaline",
                "remote",
                "jammer",
              ] as const
            ).map((t) => (
              <button
                key={t}
                onClick={() => setSelectedItemType(t)}
                className={`block w-full truncate rounded p-1 text-left hover:bg-white/10 ${
                  selectedItemType === t ? "bg-white/20 font-bold" : ""
                }`}
              >
                {t}
              </button>
            ))}

            <div className="mt-3 mb-2 text-white/40">State:</div>
            <div className="flex gap-1">
              {(["idle", "active"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setItemState(s)}
                  className={`flex-1 rounded p-1 text-xs ${
                    itemState === s ? "bg-white/20 font-bold" : "bg-white/5"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </>
        )}

        {mode === "clips" && (
          <>
            <div className="mb-2 text-white/40">
              Models with clips ({Object.keys(CLIPS).length}):
            </div>
            {(Object.keys(CLIPS) as ClipModelKey[]).map((key) => (
              <button
                key={key}
                onClick={() => {
                  setSelectedClipModel(key);
                  setSelectedClip(null);
                  setBounds(null);
                }}
                className={`block w-full truncate rounded p-1 text-left hover:bg-white/10 ${
                  selectedClipModel === key ? "bg-white/20 font-bold" : ""
                }`}
              >
                {key}
              </button>
            ))}

            <div className="mb-2 mt-3 text-white/40">
              Clips ({CLIPS[selectedClipModel].clips.length}):
            </div>
            {CLIPS[selectedClipModel].clips.map((clip) => (
              <button
                key={clip}
                onClick={() => setSelectedClip(clip)}
                className={`block w-full truncate rounded p-1 text-left hover:bg-white/10 ${
                  selectedClip === clip ? "bg-white/20 font-bold" : ""
                }`}
              >
                {clip}
              </button>
            ))}
          </>
        )}

        {mode === "scene" && (
          <>
            <div className="mb-2 text-white/40">Current turn:</div>
            <div className="mb-3 flex gap-1">
              {activeSeatList.map((seat) => (
                <button
                  key={seat}
                  onClick={() => setSandboxCurrentSeat(seat)}
                  className={`flex-1 rounded p-1 text-xs ${
                    sandboxCurrentSeat === seat
                      ? "bg-amber-500/40 font-bold"
                      : "bg-white/5"
                  }`}
                >
                  {seat}
                </button>
              ))}
            </div>

            <div className="mb-2 text-white/40">POV seat:</div>
            <div className="mb-3 flex gap-1">
              {activeSeatList.map((seat) => (
                <button
                  key={seat}
                  onClick={() => setSandboxPovSeat(seat)}
                  className={`flex-1 rounded p-1 text-xs ${
                    sandboxPovSeat === seat ? "bg-white/20" : "bg-white/5"
                  }`}
                >
                  {seat}
                </button>
              ))}
            </div>

            <div className="mb-2 text-white/40">Camera view:</div>
            <div className="mb-3 grid grid-cols-3 gap-1">
              {(
                [
                  ["pov", "POV"],
                  ["shellMachine", "Machine"],
                  ["focusCurrent", "Focus"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setSandboxCameraKind(k)}
                  className={`rounded p-1 text-[10px] ${
                    sandboxCameraKind === k
                      ? "bg-white/20 font-bold"
                      : "bg-white/5"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mb-2 text-white/40">Turn direction:</div>
            <div className="mb-3 flex gap-1">
              <button
                onClick={() => setSandboxDirection("cw")}
                className={`flex-1 rounded p-1 text-xs ${
                  sandboxDirection === "cw" ? "bg-white/20" : "bg-white/5"
                }`}
              >
                CW →
              </button>
              <button
                onClick={() => setSandboxDirection("ccw")}
                className={`flex-1 rounded p-1 text-xs ${
                  sandboxDirection === "ccw" ? "bg-white/20" : "bg-white/5"
                }`}
              >
                ← CCW
              </button>
            </div>

            <div className="mb-2 text-white/40">HP per seat:</div>
            <div className="mb-3">
              {activeSeatList.map((seat) => (
                <div key={seat} className="mb-1 flex items-center gap-1">
                  <span className="w-6 text-xs text-white/60">{seat}</span>
                  <button
                    onClick={() => adjustHp(seat, -1)}
                    className="w-6 rounded bg-white/5 p-0.5 text-xs hover:bg-white/10"
                  >
                    −
                  </button>
                  <span className="w-4 text-center text-xs">
                    {sandboxHp[seat]}
                  </span>
                  <button
                    onClick={() => adjustHp(seat, +1)}
                    className="w-6 rounded bg-white/5 p-0.5 text-xs hover:bg-white/10"
                  >
                    +
                  </button>
                </div>
              ))}
            </div>

            <div className="mb-2 text-white/40">Win state:</div>
            <button
              onClick={() => setSandboxHasWin((v) => !v)}
              className={`mb-3 w-full rounded p-1 text-xs ${
                sandboxHasWin ? "bg-amber-500/40 font-bold" : "bg-white/5"
              }`}
            >
              {sandboxHasWin ? "WIN — ON" : "WIN — OFF"}
            </button>

            <div className="mb-2 text-white/40">Shell machine:</div>
            <button
              onClick={() => setSandboxIsShellMachineOpen((v) => !v)}
              className={`mb-3 w-full rounded p-1 text-xs ${
                sandboxIsShellMachineOpen
                  ? "bg-amber-500/40 font-bold"
                  : "bg-white/5"
              }`}
            >
              {sandboxIsShellMachineOpen ? "OPEN" : "CLOSED"}
            </button>

            <div className="mb-2 text-white/40">Shotgun lock:</div>
            <button
              onClick={() => setSandboxIsShotgunLocked((v) => !v)}
              className={`mb-3 w-full rounded p-1 text-xs ${
                sandboxIsShotgunLocked
                  ? "bg-amber-500/40 font-bold"
                  : "bg-white/5"
              }`}
            >
              {sandboxIsShotgunLocked ? "LOCKED" : "UNLOCKED"}
            </button>

            <div className="mb-2 text-white/40">Briefcase:</div>
            <button
              onClick={() => setSandboxIsBriefcaseOpen((v) => !v)}
              className={`mb-3 w-full rounded p-1 text-xs ${
                sandboxIsBriefcaseOpen
                  ? "bg-amber-500/40 font-bold"
                  : "bg-white/5"
              }`}
            >
              {sandboxIsBriefcaseOpen ? "OPEN" : "CLOSED"}
            </button>

            <p className="mt-2 text-[10px] text-white/40">
              Camera transitions 600ms. POV seat hides that player's head. God
              mode → no head hidden, camera falls back to Table view.
            </p>
          </>
        )}
      </div>

      <div className="flex-1">
        <Canvas
          shadows={quality.shadows}
          dpr={quality.dpr}
          camera={{
            position: SEATS.N.camera,
            fov: 58.5,
            near: 0.05,
            far: 4000,
          }}
          gl={{
            antialias: quality.antialias,
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
        >
          <color attach="background" args={["#050505"]} />
          <ambientLight intensity={0.4 * quality.environmentIntensity} />
          <directionalLight
            position={[5, 10, 5]}
            intensity={1.2}
            castShadow={quality.shadows}
            shadow-mapSize={[quality.shadowMapSize, quality.shadowMapSize]}
          />
          <Suspense fallback={null}>
            {mode === "model" && (
              <>
                <Bounds fit clip observe margin={1.2}>
                  <Model path={selectedPath} />
                </Bounds>
                <MeasureModel path={selectedPath} onMeasured={setBounds} />
              </>
            )}
            {mode === "anim" && (
              <>
                <Shotgun />
                <MuzzleFlash />
              </>
            )}
            {mode === "clips" && (
              <>
                <Bounds fit clip observe margin={1.2}>
                  <ModelAnimated
                    path={CLIPS[selectedClipModel].path}
                    clipName={selectedClip}
                  />
                </Bounds>
                <MeasureModel
                  path={CLIPS[selectedClipModel].path}
                  onMeasured={setBounds}
                />
              </>
            )}

            {mode === "scene" && (
              <>
                <CameraController view={cameraView} povSeat={sandboxPovSeat} />
                <GameSceneContent
                  players={previewPlayers}
                  showDebug
                  showGrid
                  isShellMachineOpen={sandboxIsShellMachineOpen}
                  isShotgunLocked={sandboxIsShotgunLocked}
                  isBriefcaseOpen={sandboxIsBriefcaseOpen}
                  turnDirection={sandboxDirection}
                  povSeat={sandboxPovSeat}
                  hasWin={sandboxHasWin}
                  shellTypes={["blank", "live"]}
                  mySeat={sandboxPovSeat}
                  inventory={debugInventories[sandboxPovSeat]}
                  inventories={debugInventories}
                  onItemClick={(item, slot) =>
                    console.log("item click:", item.type, "slot:", slot)
                  }
                />
              </>
            )}

            {mode === "items" && (
              <Bounds fit clip observe margin={1.2}>
                <ItemModel
                  scale={SCENE_SCALE}
                  type={selectedItemType}
                  state={itemState}
                />
              </Bounds>
            )}
            <LightCenter position={[0, 7.75, 0]} />
          </Suspense>
          <Sequencer />
          {mode !== "scene" && <OrbitControls />}
          {import.meta.env.DEV && <Stats />}
        </Canvas>
      </div>
    </div>
  );
}
