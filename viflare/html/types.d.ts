declare function GetParentResourceName(): string;

interface Look { mode: string; theme: string; wallpaper: string; icons: string; carrier: string; frost: boolean; dnd: boolean; layout: string; sound: string; corner: string; volume: number; swap: boolean; home: string }
interface Choice { id: string; name: string; file?: string; ext?: string }
interface PhoneApp { id: string; name: string; icon: string; description: string; builtin: boolean; preinstalled: boolean; installed: boolean }
interface Phone {
  call(name: string, data?: unknown): Promise<any>;
  on(event: string, fn: (data: any) => void): void;
  home(): void;
  open(appId: string, data?: string): void;
  data?: string;
  apps(): PhoneApp[];
  icon(app: PhoneApp): HTMLElement;
  setInstalled(id: string, installed: boolean): void;
  look(): Look;
  setLook(change: Partial<Look>): void;
  ring(sound: string): void;
  el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, onclick?: () => void): HTMLElementTagNameMap[K];
  notice(text: string): void;
}
type Mount = (root: HTMLElement, phone: Phone) => void | Promise<void>;
declare var viflare: { app(id: string, mount: Mount): void };
