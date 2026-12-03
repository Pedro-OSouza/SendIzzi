import QRCode from "react-qr-code";

interface QrCodeDisplayProps{
    url: string
}

export default function QrCodeDisplay({ url }: QrCodeDisplayProps){
    return(
        <div style={{ backgroundColor: "white", padding: "16px", borderRadius: "8px", margin: "20px 0" }}>
            <QRCode value={url} size={180} />
        </div>
    )
}