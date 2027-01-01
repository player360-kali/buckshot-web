import { BrowserRouter, Route, Routes } from "react-router-dom";
import { useSocketSetup } from "@/hooks/use-socket-setup";
import GamePage from "@/pages/GamePage";
import { AssetProgress } from "./components/AssetProgress";
import { loadAssets } from "@/lib/assets";
import LobbyPage from "@/pages/LobbyPage";
import DevPreviewPage from "./pages/DevPreviewPage";
import { StageContainer } from "./components/StageContainer";

void loadAssets();

function AppRoutes() {
  useSocketSetup();
  return (
    <Routes>
      <Route path="/" element={<LobbyPage />} />
      <Route
        path="/game"
        element={
          <StageContainer>
            <GamePage />
          </StageContainer>
        }
      />
      <Route path="/test" element={<DevPreviewPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
      <AssetProgress />
    </BrowserRouter>
  );
}
