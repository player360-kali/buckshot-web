import type { FC } from "react";

interface LightCenterProps {
  position?: [number, number, number];
  intensity?: number;
  color?: string;
  distance?: number;
  castShadow?: boolean;
}

const LightCenter: FC<LightCenterProps> = ({
  position = [0, 0, 0],
  intensity = 6.715,
  color = "#df6a3e",
  distance = 31.249,
  castShadow = true,
}) => {
  return (
    <pointLight
      name="light_center"
      position={position}
      color={color}
      intensity={intensity}
      distance={distance}
      decay={2}
      castShadow={castShadow}
      shadow-bias={-0.1}
      shadow-normalBias={1.0}
      shadow-radius={3.948}
    />
  );
};

export default LightCenter;
