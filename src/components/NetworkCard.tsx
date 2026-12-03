import { NetworkInfo } from "../types/network";
import QrCodeDisplay from "./QrCodeDisplay";

interface NetWorkCardProps{
    info: NetworkInfo;
    token?: string;
}

export function NetworkCard({ info, token }: NetWorkCardProps){
    const serverUrl = `http://${info.ip}:${info.port}`
    const qrPayload = token ? JSON.stringify({ url: serverUrl, token }) : serverUrl

    return(
        <>
            <div style={{ backgroundColor: "#313244", padding: "24px", borderRadius: "16px", textAlign: "center" }}>
                <h2>{info.name_pc}</h2>
                <p style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#a6e3a1", margin: "10px 0" }}>
                    {serverUrl}
                </p>

                <QrCodeDisplay url={qrPayload} />

                <p style={{ fontSize: "0.85rem", color: "#bac2de", maxWidth: "260px", margin: "0 auto" }}>
                    Escaneie o QrCode com o celular para iniciar a transferência de arquivos.
                </p>
            </div>
        </>
    )
}

