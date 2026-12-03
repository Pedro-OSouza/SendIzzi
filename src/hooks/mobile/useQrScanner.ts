import { useEffect, useState } from 'react';
import { Html5Qrcode, QrcodeSuccessCallback } from 'html5-qrcode';

interface UseQrScannerProps {
  elementId: string;
  onScanSuccess: (decodedText: string) => void;
}

export function useQrScanner({ elementId, onScanSuccess }: UseQrScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const html5Qrcode = new Html5Qrcode(elementId);

    const handleSuccess: QrcodeSuccessCallback = (decodedText) => {
      if (html5Qrcode.isScanning) {
        html5Qrcode.stop().then(() => {
          if (isMounted) setIsScanning(false);
          onScanSuccess(decodedText);
        }).catch(console.error);
      }
      return decodedText;
    };

    // Pequeno atraso para garantir que o DOM do container esteja 100% pronto
    const timer = setTimeout(() => {
      if (!isMounted) return;

      html5Qrcode
        .start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          handleSuccess,
          () => {}
        )
        .then(() => {
          if (isMounted) setIsScanning(true);
        })
        .catch((err) => {
          console.error("Erro ao iniciar câmera:", err);
          if (isMounted) {
            setError('Permissão de câmera negada ou dispositivo indisponível.');
          }
        });
    }, 100);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      if (html5Qrcode.isScanning) {
        html5Qrcode.stop().catch(console.error);
      }
    };
  }, [elementId]);

  return { isScanning, error };
}