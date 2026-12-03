import React from 'react';
import { useQrScanner } from '../../hooks/mobile/useQrScanner';

interface QrScannerViewProps {
  onScanSuccess: (url: string) => void;
}

const CAMERA_VIEW_ID = 'qr-camera-viewport';

export const QrScannerView: React.FC<QrScannerViewProps> = ({ onScanSuccess }) => {
  const { isScanning, error } = useQrScanner({
    elementId: CAMERA_VIEW_ID,
    onScanSuccess,
  });

  return (
    <div style={styles.container}>
      <h3 style={styles.title}>Escanear QR Code do Desktop</h3>
      <p style={styles.subtitle}>Aponte a câmera para a tela do seu computador</p>

      <div style={styles.cameraBox}>
        <div id={CAMERA_VIEW_ID} style={styles.viewport} />
        {!isScanning && !error && (
          <p style={styles.loadingText}>Iniciando câmera...</p>
        )}
      </div>

      {error && <p style={styles.errorText}>{error}</p>}

      {/* CSS global injetado para controlar os elementos gerados pela biblioteca */}
      <style>{`
        #${CAMERA_VIEW_ID} video {
          width: 100% !important;
          height: 100% !important;
          object-fit: cover !important;
          border-radius: 12px;
        }
        #${CAMERA_VIEW_ID} img {
          display: none !important;
        }
      `}</style>
    </div>
  );
};

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    width: '100%',
  },
  title: {
    fontSize: '1.2rem',
    fontWeight: 'bold' as const,
    color: '#cdd6f4',
    marginBottom: '0.25rem',
  },
  subtitle: {
    fontSize: '0.875rem',
    color: '#a6adc8',
    marginBottom: '1rem',
  },
  cameraBox: {
    position: 'relative' as const,
    width: '100%',
    maxWidth: '280px',
    height: '280px',
    backgroundColor: '#000',
    borderRadius: '12px',
    overflow: 'hidden',
    border: '2px solid #45475a',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewport: {
    width: '100%',
    height: '100%',
  },
  loadingText: {
    position: 'absolute' as const,
    color: '#a6adc8',
    fontSize: '0.9rem',
  },
  errorText: {
    color: '#f38ba8',
    fontSize: '0.85rem',
    marginTop: '0.75rem',
    textAlign: 'center' as const,
  },
};