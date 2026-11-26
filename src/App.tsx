import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check, Copy, DownloadSimple, Globe, QrCode, Trash, UploadSimple, X,
} from '@phosphor-icons/react';
import { dicts, initialLang, t, type Lang } from './i18n';

type QrType = 'url' | 'text' | 'contact' | 'wifi';
type HistoryItem = { id: string; type: QrType; content: string; label: string; date: string };

const LANG_KEY = '059-qrkit-lang';
const HIST_KEY = '059-qrkit-history-v1';
const PRESETS = ['#181818', '#0f766e', '#5b4fe9', '#be185d'];

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HIST_KEY);
    return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => initialLang(LANG_KEY));
  const dict = dicts[lang];
  const tr = (k: string) => t(dict, k);
  const [type, setType] = useState<QrType>('url');
  const [text, setText] = useState('https://example.com');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [ssid, setSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiSec, setWifiSec] = useState('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);
  const [dark, setDark] = useState('#181818');
  const [light, setLight] = useState('#ffffff');
  const [level, setLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [dataUrl, setDataUrl] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);
  const [legal, setLegal] = useState<'privacy' | 'terms' | null>(null);

  const content = type === 'url' || type === 'text'
    ? text
    : type === 'contact'
      ? `BEGIN:VCARD\nVERSION:3.0\nFN:${contactName}\nTEL:${contactPhone}\nEMAIL:${contactEmail}\nEND:VCARD`
      : `WIFI:T:${wifiSec};S:${ssid};P:${wifiPass};H:${wifiHidden ? 'true' : 'false'};;`;

  const hasContent = type === 'contact'
    ? contactName.trim().length > 0
    : type === 'wifi'
      ? ssid.trim().length > 0
      : text.trim().length > 0;

  const generate = useCallback(async (value: string) => {
    if (!value.trim()) { setDataUrl(''); return; }
    try {
      const url = await QRCode.toDataURL(value, {
        errorCorrectionLevel: level,
        color: { dark, light },
        width: 512,
        margin: 2,
      });
      setDataUrl(url);
      setError('');
    } catch {
      setDataUrl('');
      setError(tr('contentError'));
    }
  }, [level, dark, light, tr]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* storage unavailable */ }
  }, [lang]);

  useEffect(() => {
    try { localStorage.setItem(HIST_KEY, JSON.stringify(history)); } catch { /* storage unavailable */ }
  }, [history]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (hasContent) void generate(content);
    else setDataUrl('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, level, dark, light]);

  function saveToHistory() {
    if (!hasContent || !dataUrl) { setError(tr('contentError')); return; }
    const label = type === 'contact' ? contactName : type === 'wifi' ? ssid : text;
    const item: HistoryItem = {
      id: `q${Date.now()}`,
      type,
      content,
      label: label.slice(0, 60),
      date: new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB'),
    };
    setHistory((h) => [item, ...h].slice(0, 24));
    setToast(tr('generated'));
  }

  function loadItem(item: HistoryItem) {
    setType(item.type);
    if (item.type === 'url' || item.type === 'text') setText(item.content);
    if (item.type === 'contact') {
      const get = (k: string) => item.content.split('\n').find((l) => l.startsWith(k))?.slice(k.length + 1) ?? '';
      setContactName(get('FN'));
      setContactPhone(get('TEL'));
      setContactEmail(get('EMAIL'));
    }
    if (item.type === 'wifi') {
      const m = item.content.match(/S:([^;]*);P:([^;]*);/);
      if (m) { setSsid(m[1]); setWifiPass(m[2]); }
    }
    document.getElementById('generator')?.scrollIntoView({ behavior: 'smooth' });
  }

  async function downloadPng() {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'qrkit-code.png';
    a.click();
  }

  async function downloadSvg() {
    if (!content.trim()) return;
    try {
      const svg = await QRCode.toString(content, {
        type: 'svg',
        errorCorrectionLevel: level,
        color: { dark, light },
        margin: 2,
      });
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'qrkit-code.svg';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError(tr('contentError'));
    }
  }

  async function copyContent() {
    try {
      await navigator.clipboard.writeText(content);
      setToast(tr('copied'));
    } catch {
      setToast(tr('copyFailed'));
    }
  }

  const typeTabs: { id: QrType; label: string }[] = [
    { id: 'url', label: tr('typeUrl') },
    { id: 'text', label: tr('typeText') },
    { id: 'contact', label: tr('typeContact') },
    { id: 'wifi', label: tr('typeWifi') },
  ];

  return (
    <div className="min-h-screen bg-white text-[#181818]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-sm">
        {lang === 'ar' ? 'تخطَّ إلى المحتوى' : 'Skip to content'}
      </a>
      <header className="sticky top-4 z-40 mx-auto max-w-6xl px-4">
        <nav className="flex items-center justify-between rounded-2xl border border-[#e3e3e3] bg-white/90 px-4 py-2 backdrop-blur" aria-label="Main">
          <span className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f766e] text-white"><QrCode size={18} weight="bold" /></span>
            <span className="title-1">{tr('brand')}</span>
          </span>
          <button type="button" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} className="button-sm flex items-center gap-2 rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">
            <Globe size={16} />{tr('langSwitch')}
          </button>
        </nav>
      </header>

      <main id="main">
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-8 text-center">
          <h1 className="heading-1 hero-gradient-light mx-auto max-w-[680px]">{tr('heroTitle')}</h1>
          <p className="body-3 mx-auto mt-4 max-w-[680px] text-[#666666]">{tr('heroSub')}</p>
          <div className="mt-8">
            <button type="button" onClick={() => document.getElementById('generator')?.scrollIntoView({ behavior: 'smooth' })} className="button-md rounded-xl bg-[#0f766e] px-3 py-2 text-white motion-hover hover:bg-[#0d5f59] active:scale-[0.98]">{tr('heroCta')}</button>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8" aria-label="Tagline">
          <p className="heading-3 mx-auto max-w-[680px] text-center">{tr('tagline')}</p>
        </section>

        <section id="generator" className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1fr_380px]">
          <div className="rounded-2xl border border-[#e3e3e3] p-4 sm:p-6">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Code type">
              {typeTabs.map((tab) => (
                <button key={tab.id} type="button" role="tab" aria-selected={type === tab.id} onClick={() => setType(tab.id)} className={`button-sm rounded-lg px-3 py-2 motion-hover active:scale-[0.98] ${type === tab.id ? 'bg-[#181818] text-white' : 'border border-[#e3e3e3] hover:bg-[#f5f5f4]'}`}>{tab.label}</button>
              ))}
            </div>

            <div className="mt-6 space-y-4">
              {(type === 'url' || type === 'text') && (
                <div>
                  <label htmlFor="content" className="title-4 block">{tr('contentLabel')}</label>
                  {type === 'text' ? (
                    <textarea id="content" value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={tr('contentPh')} className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2" />
                  ) : (
                    <input id="content" value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('contentPh')} dir="ltr" className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2" />
                  )}
                </div>
              )}
              {type === 'contact' && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="c-name" className="title-4 block">{tr('contactName')}</label>
                    <input id="c-name" value={contactName} onChange={(e) => setContactName(e.target.value)} className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2" />
                  </div>
                  <div>
                    <label htmlFor="c-phone" className="title-4 block">{tr('contactPhone')}</label>
                    <input id="c-phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} dir="ltr" className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2" />
                  </div>
                  <div>
                    <label htmlFor="c-email" className="title-4 block">{tr('contactEmail')}</label>
                    <input id="c-email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} dir="ltr" className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2" />
                  </div>
                </div>
              )}
              {type === 'wifi' && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ssid" className="title-4 block">{tr('ssid')}</label>
                      <input id="ssid" value={ssid} onChange={(e) => setSsid(e.target.value)} className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2" />
                    </div>
                    <div>
                      <label htmlFor="wifi-pass" className="title-4 block">{tr('password')}</label>
                      <input id="wifi-pass" type="password" value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2" />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <label htmlFor="sec" className="title-4 block">{tr('security')}</label>
                      <select id="sec" value={wifiSec} onChange={(e) => setWifiSec(e.target.value)} className="body-3 mt-2 rounded-xl border border-[#e3e3e3] px-3 py-2">
                        <option value="WPA">WPA / WPA2</option>
                        <option value="WEP">WEP</option>
                        <option value="nopass">Open</option>
                      </select>
                    </div>
                    <label className="body-5 mt-6 flex items-center gap-2">
                      <input type="checkbox" checked={wifiHidden} onChange={(e) => setWifiHidden(e.target.checked)} className="h-4 w-4 accent-[#0f766e]" />
                      {tr('wifiHidden')}
                    </label>
                  </div>
                </div>
              )}
              {error && <p className="caption-2 text-[#c2410c]" role="alert">{error}</p>}

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <span className="title-4 block">{tr('colorDark')}</span>
                  <div className="mt-2 flex items-center gap-2">
                    {PRESETS.map((c) => (
                      <button key={c} type="button" aria-label={c} onClick={() => setDark(c)} className={`h-8 w-8 rounded-full motion-hover active:scale-[0.98] ${dark === c ? 'ring-2 ring-[#181818] ring-offset-2' : ''}`} style={{ backgroundColor: c }} />
                    ))}
                    <input type="color" value={dark} onChange={(e) => setDark(e.target.value)} aria-label={tr('colorDark')} className="h-8 w-8 cursor-pointer rounded-full border border-[#e3e3e3]" />
                  </div>
                </div>
                <div>
                  <span className="title-4 block">{tr('colorLight')}</span>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" aria-label={tr('light')} onClick={() => setLight('#ffffff')} className={`h-8 w-8 rounded-full border border-[#e3e3e3] motion-hover active:scale-[0.98] ${light === '#ffffff' ? 'ring-2 ring-[#181818] ring-offset-2' : ''}`} style={{ backgroundColor: '#ffffff' }} />
                    <button type="button" aria-label={tr('dark')} onClick={() => setLight('#181818')} className={`h-8 w-8 rounded-full motion-hover active:scale-[0.98] ${light === '#181818' ? 'ring-2 ring-[#181818] ring-offset-2' : ''}`} style={{ backgroundColor: '#181818' }} />
                    <input type="color" value={light} onChange={(e) => setLight(e.target.value)} aria-label={tr('colorLight')} className="h-8 w-8 cursor-pointer rounded-full border border-[#e3e3e3]" />
                  </div>
                </div>
                <div>
                  <label htmlFor="level" className="title-4 block">{tr('errorLevel')}</label>
                  <select id="level" value={level} onChange={(e) => setLevel(e.target.value as 'L' | 'M' | 'Q' | 'H')} className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2">
                    <option value="L">L · 7%</option>
                    <option value="M">M · 15%</option>
                    <option value="Q">Q · 25%</option>
                    <option value="H">H · 30%</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button type="button" onClick={saveToHistory} disabled={!hasContent} className="button-sm flex items-center gap-2 rounded-xl bg-[#0f766e] px-3 py-2 text-white motion-hover hover:bg-[#0d5f59] active:scale-[0.98] disabled:opacity-50"><UploadSimple size={16} />{tr('generated')}</button>
                <button type="button" onClick={copyContent} className="button-sm flex items-center gap-2 rounded-xl border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]"><Copy size={16} />{tr('copyContent')}</button>
              </div>
            </div>
          </div>

          <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-[#e3e3e3] p-4 text-center sm:p-6">
              <h2 className="heading-6">{tr('generated')}</h2>
              <div className="mx-auto mt-4 flex aspect-square max-w-[280px] items-center justify-center rounded-2xl bg-[#f5f5f4] p-4">
                {dataUrl ? (
                  <img src={dataUrl} alt={tr('qrAlt')} className="h-full w-full rounded-lg" />
                ) : (
                  <span className="flex flex-col items-center gap-2 text-[#9b9b9b]"><QrCode size={48} /><span className="caption-2">{tr('contentError')}</span></span>
                )}
              </div>
              <p className="caption-2 mt-4 text-[#666666]">{tr('generatedNote')}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={downloadPng} disabled={!dataUrl} className="button-sm flex items-center gap-2 rounded-xl bg-[#181818] px-3 py-2 text-white motion-hover active:scale-[0.98] disabled:opacity-50"><DownloadSimple size={16} />{tr('downloadPng')}</button>
                <button type="button" onClick={downloadSvg} disabled={!hasContent} className="button-sm flex items-center gap-2 rounded-xl border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98] disabled:opacity-50"><DownloadSimple size={16} />{tr('downloadSvg')}</button>
              </div>
            </div>

            <section className="rounded-2xl border border-[#e3e3e3] p-4 sm:p-6" aria-labelledby="hist-h">
              <div className="flex items-center justify-between gap-2">
                <h2 id="hist-h" className="heading-6">{tr('historyTitle')}</h2>
                {history.length > 0 && (
                  <button type="button" onClick={() => setHistory([])} className="button-sm flex items-center gap-1 rounded-lg border border-[#e3e3e3] px-2 py-1 text-[#c2410c] motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]"><Trash size={14} />{tr('clearHistory')}</button>
                )}
              </div>
              {history.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-[#e3e3e3] p-6 text-center">
                  <QrCode size={32} className="mx-auto text-[#9b9b9b]" />
                  <p className="title-2 mt-4">{tr('emptyHistory')}</p>
                  <p className="body-6 mt-2 text-[#666666]">{tr('emptyHistoryBody')}</p>
                </div>
              ) : (
                <ul className="mt-4 space-y-2">
                  {history.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 rounded-xl border border-[#e3e3e3] px-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="body-5 block truncate" dir="ltr">{item.label}</span>
                        <span className="caption-5 block text-[#666666]">{tr(`type${item.type[0].toUpperCase()}${item.type.slice(1)}`)} · {item.date}</span>
                      </span>
                      <button type="button" onClick={() => loadItem(item)} className="button-sm flex items-center gap-1 rounded-lg bg-[#e6f4f2] px-2 py-1 text-[#0f766e] motion-hover hover:bg-[#d3ebe8] active:scale-[0.98]"><Check size={14} />{tr('load')}</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </section>
      </main>

      <footer className="border-t border-[#e3e3e3] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <p className="caption-2 text-[#666666]">{tr('footerNote')}</p>
          <span className="flex gap-4">
            <button type="button" onClick={() => setLegal('privacy')} className="caption-2 underline motion-hover hover:text-[#0f766e]">{tr('privacy')}</button>
            <button type="button" onClick={() => setLegal('terms')} className="caption-2 underline motion-hover hover:text-[#0f766e]">{tr('terms')}</button>
          </span>
        </div>
      </footer>

      {legal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={tr(legal)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <div className="flex items-center justify-between"><h2 className="heading-6">{tr(legal)}</h2><button type="button" onClick={() => setLegal(null)} className="rounded-lg p-2 motion-hover hover:bg-[#f5f5f4]" aria-label={tr('close')}><X size={18} /></button></div>
            <p className="body-3 mt-4 text-[#666666]">{tr(legal === 'privacy' ? 'privacyBody' : 'termsBody')}</p>
            <button type="button" onClick={() => setLegal(null)} className="button-sm mt-6 rounded-xl bg-[#181818] px-3 py-2 text-white motion-hover active:scale-[0.98]">{tr('close')}</button>
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#181818] px-4 py-2 text-sm text-white shadow-lg" role="status">{toast}</div>
      )}
    </div>
  );
}
