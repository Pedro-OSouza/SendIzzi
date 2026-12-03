import { useNetworkingInfo } from "../../hooks/useNetworkInfo";
import { useUploadDir } from "../../hooks/desktop/useUploadDir";
import { useAutostart } from "../../hooks/desktop/useAutostart";
import { Header } from "../Header";
import { LoadingState, ErrorState } from "../LoadingState";
import { NetworkCard } from "../NetworkCard";
import { DestinationFolderCard } from "./DestinationFolderCard";
import { AutostartToggle } from "./AutostartToggle";

export function DesktopView() {
  const { data, token, isLoading, error } = useNetworkingInfo();
  const {
    uploadDir,
    isUpdating,
    error: uploadDirError,
    selectUploadDir,
  } = useUploadDir();
  const {
    enabled: autostartEnabled,
    isLoading: autostartLoading,
    error: autostartError,
    toggleAutostart,
  } = useAutostart();

  return (
    <main style={styles.appLayout}>
      <Header />

      {isLoading && <LoadingState />}
      {error && <ErrorState message={error} />}
      {data && <NetworkCard info={data} token={token} />}

      <DestinationFolderCard
        uploadDir={uploadDir}
        isUpdating={isUpdating}
        error={uploadDirError}
        onSelectFolder={selectUploadDir}
      />

      <AutostartToggle
        enabled={autostartEnabled}
        isLoading={autostartLoading}
        error={autostartError}
        onToggle={toggleAutostart}
      />
    </main>
  );
}

const styles = {
  appLayout: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
    backgroundColor: "#1e1e2e",
    color: "#cdd6f4",
    fontFamily: "system-ui, sans-serif",
  },
};