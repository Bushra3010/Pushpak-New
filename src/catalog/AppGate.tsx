import type { ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, ShieldCheck, Phone, MessageCircle } from 'lucide-react';
import { useDB } from '../data/store';
import { waLink } from './SiteLayout';

export const APK_URL = `${import.meta.env.BASE_URL}download/Pushpak-Parts.apk`;

/** True on an Android phone/tablet browser (not inside our own app). Also catches Chrome's "Desktop site" mode. */
export function isAndroidBrowser() {
  if (Capacitor.isNativePlatform()) return false;
  const ua = navigator.userAgent;
  const uaPlatform = (navigator as any).userAgentData?.platform as string | undefined;
  if (/Android/i.test(ua) || uaPlatform === 'Android') return true;
  // "Desktop site" on Android Chrome reports Linux x86_64 but still has a touch screen.
  return /Linux/i.test(ua) && !/CrOS/i.test(ua) && navigator.maxTouchPoints > 1;
}

/** Customer pages can't be screenshot-protected in a browser, so Android browsers must use the app. */
export default function AppGate({ children }: { children: ReactNode }) {
  const db = useDB();
  if (!isAndroidBrowser()) return <>{children}</>;
  const s = db.settings;
  return (
    <div className="app-gate">
      <div className="ag-card">
        <div className="ag-logo">P</div>
        <div className="ag-brand">PUSHPAK<small>REFRIGERATION CENTRE</small></div>
        <h1>Open the catalogue in the Pushpak app</h1>
        <p>Our parts catalogue is only available in the Pushpak Android app. It's free and takes a minute to install.</p>
        <a className="btn primary ag-dl" href={APK_URL} download="Pushpak-Parts.apk"><Download size={18} />Download the Pushpak app</a>
        <ol className="ag-steps">
          <li>Tap <b>Download</b> above.</li>
          <li>Open the downloaded file. If asked, allow <b>"Install unknown apps"</b> for your browser.</li>
          <li>Tap <b>Install</b>, then open <b>Pushpak</b> and sign in.</li>
        </ol>
        <div className="ag-note"><ShieldCheck size={16} />Prices and photos are for approved customers only.</div>
        <div className="ag-help">
          <a className="btn ghost" href={`tel:${s.phone}`}><Phone size={15} />Call</a>
          <a className="btn wa" href={waLink(s.whatsapp, 'Hello Pushpak, I need help installing the catalogue app.')} target="_blank" rel="noreferrer"><MessageCircle size={15} />WhatsApp</a>
        </div>
      </div>
    </div>
  );
}
