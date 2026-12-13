export const AUTH_CALLBACK = 'hikibibox://auth/callback';
export const AUTH_STORAGE_KEY = 'hikibibox-auth';
export const PENDING_KEY = 'hikibibox-oauth-pending';
export const AUTH_TIMEOUT_MS = 10 * 60 * 1000;

export interface AuthStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

// Public publishable keys and legacy anon JWTs are allowed, never privileged keys.
export function authConfig(rawUrl: string | undefined, rawKey: string | undefined) {
  if (!rawUrl?.trim() && !rawKey?.trim()) return null;
  try {
    const url = new URL(rawUrl?.trim() ?? '');
    const key = rawKey?.trim() ?? '';
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co') ||
        url.username || url.password || url.port || url.search || url.hash || url.pathname !== '/') throw Error();
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
      const payload = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as {role?: string};
      if (key.split('.').length !== 3 || payload.role !== 'anon') throw Error();
    }
    return {url: url.origin, key};
  } catch { throw Error('Configura una URL HTTPS de Supabase y su clave pública Publishable o anon. No uses claves secretas.'); }
}

export function callbackCode(raw: string): string | null {
  if (raw.length > 4096) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'hikibibox:' || url.hostname !== 'auth' || url.pathname !== '/callback' ||
        url.port || url.username || url.password || url.hash) return null;
    if (url.searchParams.has('error')) throw Error('Google no completó la autorización. Inténtalo de nuevo.');
    const codes = url.searchParams.getAll('code');
    return codes.length === 1 && /^[A-Za-z0-9_-]{1,2048}$/.test(codes[0]) ? codes[0] : null;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Google no')) throw error;
    return null;
  }
}

export interface OAuthPort {
  authorize(redirect: string): Promise<string>;
  exchange(code: string): Promise<void>;
  open(url: string): Promise<void>;
  signOut(): Promise<void>;
}

export async function clearPending(storage: AuthStorage) {
  await storage.removeItem(PENDING_KEY);
  const indexKey = `${AUTH_STORAGE_KEY}-flows-code-verifier`;
  const index: unknown = JSON.parse(await storage.getItem(indexKey) ?? '[]');
  if (Array.isArray(index)) for (const id of index) {
    if (typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)) await storage.removeItem(`${AUTH_STORAGE_KEY}-flow-${id}-code-verifier`);
  }
  await storage.removeItem(indexKey);
  await storage.removeItem(`${AUTH_STORAGE_KEY}-code-verifier`);
}

// All callers (startup URL, live URL, buttons) share this instance and operation lock.
export class OAuthFlow {
  private working = false;
  private opening: Promise<void> | null = null;
  private consumed = new Set<string>();
  private port: OAuthPort;
  private storage: AuthStorage;
  private now: () => number;
  constructor(port: OAuthPort, storage: AuthStorage, now = Date.now) {this.port=port;this.storage=storage;this.now=now;}
  async start() {
    if (this.working) throw Error('Hay una operación de acceso en curso.');
    this.working = true;
    let opened!: () => void;
    this.opening = new Promise<void>(resolve => { opened = resolve; });
    try {
      await clearPending(this.storage);
      await this.storage.setItem(PENDING_KEY, String(this.now()));
      await this.port.open(await this.port.authorize(AUTH_CALLBACK));
    } catch {
      await clearPending(this.storage);
      throw Error('No se pudo abrir el acceso con Google. Revisa la conexión y la configuración.');
    } finally { this.working = false; this.opening = null; opened(); }
  }
  async accept(raw: string) {
    const code = callbackCode(raw);
    if (!code || this.consumed.has(code)) return false;
    // Windows may deliver the return while ShellExecute is still completing.
    // Wait for browser launch rather than silently dropping that callback.
    if (this.opening) await this.opening;
    if (!code || this.working || this.consumed.has(code)) return false;
    this.working = true;
    try {
      const stored = await this.storage.getItem(PENDING_KEY);
      const started = Number(stored);
      if (!stored || !Number.isFinite(started) || this.now() < started || this.now() - started > AUTH_TIMEOUT_MS) {
        throw Error('El acceso ha caducado o no se inició en esta aplicación. Vuelve a iniciar sesión.');
      }
      // Consume before exchange: duplicate delivery cannot exchange the same code twice.
      await this.storage.removeItem(PENDING_KEY);
      if (this.consumed.size >= 32) this.consumed.clear();
      this.consumed.add(code);
      try { await this.port.exchange(code); }
      catch { throw Error('No se pudo recuperar la sesión. Inicia el acceso con Google nuevamente.'); }
      return true;
    } finally { this.working = false; }
  }
  async cancel() {
    if (this.working) throw Error('Espera a que termine el acceso en curso.');
    this.working = true;
    try {await clearPending(this.storage);} finally {this.working = false;}
  }
  async signOut() {
    if (this.working) throw Error('Espera a que termine el acceso en curso.');
    this.working = true;
    try { await clearPending(this.storage); await this.port.signOut(); }
    finally { this.working = false; }
  }
}
