// src/components/QrCodeImage.jsx
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QrCodeImage({ value, size = 200, alt = 'QR Code', className = '' }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let ativo = true;
    if (!value) {
      setDataUrl('');
      return;
    }

    QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (ativo) setDataUrl(url);
      })
      .catch((erro) => {
        console.error('Erro ao gerar QR Code local:', erro);
        if (ativo) setDataUrl('');
      });

    return () => {
      ativo = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className={`bg-gray-100 rounded-lg animate-pulse flex items-center justify-center text-[10px] text-gray-400 font-bold ${className}`}
      >
        QR...
      </div>
    );
  }

  return <img src={dataUrl} alt={alt} className={className} />;
}
