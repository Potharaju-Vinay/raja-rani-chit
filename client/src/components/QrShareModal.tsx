import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { TranslationPack } from '../i18n/translations';

interface QrShareModalProps {
  roomCode: string;
  inviteUrl: string;
  lanInviteUrl?: string | null;
  onClose: () => void;
  t: TranslationPack;
}

export default function QrShareModal({
  roomCode,
  inviteUrl,
  lanInviteUrl,
  onClose,
  t,
}: QrShareModalProps) {
  const activeUrl = lanInviteUrl || inviteUrl;
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(activeUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#3b1518', light: '#fbf3e4' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{t.shareInvite}</h3>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="qr-box">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt={`QR code for room ${roomCode}`} width={220} height={220} />
          ) : null}
          <div className="room-code-big">{roomCode}</div>
          {lanInviteUrl && <span className="badge badge-host">{t.lanShareLabel}</span>}
          <p className="invite-url-text">{activeUrl}</p>
          <button type="button" className="btn btn-primary" onClick={handleCopy}>
            {copied ? t.copied : t.copyLink}
          </button>
        </div>
      </div>
    </div>
  );
}
