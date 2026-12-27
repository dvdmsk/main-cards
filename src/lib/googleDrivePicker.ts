interface PickerDocument {
  id: string;
  name: string;
  url?: string;
}

interface PickerResponse {
  action: string;
  docs?: PickerDocument[];
}

interface TokenResponse {
  access_token?: string;
  error?: string;
}

declare global {
  interface Window {
    gapi?: {
      load: (api: string, cb: () => void) => void;
    };
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
            error_callback?: (error: { message?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
      picker?: {
        Action: { PICKED: string; CANCEL: string };
        ViewId: { DOCS: string };
        DocsView: new (viewId: string) => {
          setIncludeFolders: (include: boolean) => unknown;
          setSelectFolderEnabled: (enabled: boolean) => unknown;
        };
        PickerBuilder: new () => {
          setOAuthToken: (token: string) => ReturnType<Window['google'] extends { picker?: { PickerBuilder: new () => infer T } } ? () => T : never>;
          setDeveloperKey: (key: string) => ReturnType<Window['google'] extends { picker?: { PickerBuilder: new () => infer T } } ? () => T : never>;
          setAppId: (id: string) => ReturnType<Window['google'] extends { picker?: { PickerBuilder: new () => infer T } } ? () => T : never>;
          addView: (view: unknown) => ReturnType<Window['google'] extends { picker?: { PickerBuilder: new () => infer T } } ? () => T : never>;
          setLocale: (locale: string) => ReturnType<Window['google'] extends { picker?: { PickerBuilder: new () => infer T } } ? () => T : never>;
          setCallback: (cb: (data: PickerResponse) => void) => ReturnType<Window['google'] extends { picker?: { PickerBuilder: new () => infer T } } ? () => T : never>;
          build: () => { setVisible: (visible: boolean) => void };
        };
      };
    };
  }
}

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

let cachedToken: string | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') { resolve(); return; }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Не вдалося завантажити ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => {
      script.dataset.loaded = 'true';
      resolve();
    }, { once: true });
    script.addEventListener('error', () => reject(new Error(`Не вдалося завантажити ${src}`)), { once: true });
    document.head.appendChild(script);
  });
}

function getConfig() {
  const apiKey = (import.meta.env.VITE_GOOGLE_PICKER_API_KEY || import.meta.env.VITE_FIREBASE_API_KEY || '') as string;
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '') as string;
  const appId = (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '') as string;
  return { apiKey, clientId, appId };
}

export function isGoogleDrivePickerConfigured(): boolean {
  const { apiKey, clientId } = getConfig();
  return Boolean(apiKey && clientId);
}

export function extractGoogleDriveFileId(url: string): string | null {
  if (!url) return null;
  const fileMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch) return fileMatch[1];
  const docsMatch = url.match(/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/i);
  if (docsMatch) return docsMatch[1];
  const openMatch = url.match(/drive\.google\.com\/open\?.*?id=([a-zA-Z0-9_-]+)/i);
  if (openMatch) return openMatch[1];
  return null;
}

export function googleDrivePreviewUrl(url: string): string | null {
  const id = extractGoogleDriveFileId(url);
  if (!id) return null;
  if (/docs\.google\.com\/document\/d\//i.test(url)) return `https://docs.google.com/document/d/${id}/preview`;
  if (/docs\.google\.com\/spreadsheets\/d\//i.test(url)) return `https://docs.google.com/spreadsheets/d/${id}/preview`;
  if (/docs\.google\.com\/presentation\/d\//i.test(url)) return `https://docs.google.com/presentation/d/${id}/preview`;
  return `https://drive.google.com/file/d/${id}/preview`;
}

export function googleDriveThumbnailUrl(url: string): string | null {
  const id = extractGoogleDriveFileId(url);
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w480` : null;
}

async function ensurePickerLoaded(): Promise<void> {
  await Promise.all([
    loadScript('https://apis.google.com/js/api.js'),
    loadScript('https://accounts.google.com/gsi/client'),
  ]);
  await new Promise<void>((resolve) => {
    if (window.google?.picker) { resolve(); return; }
    window.gapi?.load('picker', () => resolve());
  });
}

function requestDriveToken(clientId: string): Promise<string> {
  if (cachedToken) return Promise.resolve(cachedToken);
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google OAuth клієнт недоступний.'));
      return;
    }
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error('Доступ до Google Диска не надано.'));
          return;
        }
        cachedToken = response.access_token;
        resolve(response.access_token);
      },
      error_callback: () => {
        reject(new Error('Вікно авторизації Google закрито.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export async function pickGoogleDriveFile(): Promise<{ url: string; name: string } | null> {
  const { apiKey, clientId, appId } = getConfig();
  if (!apiKey || !clientId) {
    throw new Error('Не налаштовано VITE_GOOGLE_PICKER_API_KEY або VITE_GOOGLE_CLIENT_ID.');
  }

  await ensurePickerLoaded();
  const token = await requestDriveToken(clientId);
  const pickerApi = window.google?.picker;
  if (!pickerApi) throw new Error('Google Picker API не завантажився.');

  return new Promise((resolve) => {
    const docsView = new pickerApi.DocsView(pickerApi.ViewId.DOCS);
    docsView.setIncludeFolders(true);
    docsView.setSelectFolderEnabled(true);

    const builder = new pickerApi.PickerBuilder();
    builder.setOAuthToken(token);
    builder.setDeveloperKey(apiKey);
    if (appId) builder.setAppId(appId);
    builder.setLocale('uk');
    builder.addView(docsView);
    builder.setCallback((data) => {
      if (data.action === pickerApi.Action.PICKED && data.docs?.[0]) {
        const doc = data.docs[0];
        const url = doc.url || `https://drive.google.com/file/d/${doc.id}/view`;
        resolve({ url, name: doc.name });
      } else if (data.action === pickerApi.Action.CANCEL) {
        resolve(null);
      }
    });
    const picker = builder.build();
    picker.setVisible(true);
  });
}
