import "./App.css";
import { useIsMobile } from "./hooks/common/useIsMobile";
import { DesktopView } from "./components/desktop/DesktopView";
import { MobileView } from "./components/mobile/MobileView";

function App() {
  const isMobile = useIsMobile();

  return isMobile ? <MobileView /> : <DesktopView />;
}

export default App;