declare function GetParentResourceName(): string;

interface Look { mode: string; theme: string; wallpaper: string; icons: string; carrier: string; frost: boolean; dnd: boolean; airplane?: boolean; hideid?: boolean; online?: boolean; layout: string; sound: string; ringtone: string; case: string; corner: string; volume: number; swap: boolean; home: string; muted: string }
interface Choice { id: string; name: string; file?: string; ext?: string; group?: string; price?: number }
interface PhoneApp { id: string; name: string; icon: string; description: string; builtin: boolean; preinstalled: boolean; installed: boolean; badge?: string }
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
  keepLook(): void;
  tryOn(kind: string, id: string): void;
  preview(kind: string, item: { id: string; file?: string; ext?: string }): HTMLElement;
  ring(sound: string): void;
  pickPhoto(): Promise<{ id: number; thumb: string } | null>;
  /** A time of day in minutes after midnight, or null for none yet. */
  timePicker(label: string, value: number | null, pick: (minutes: number) => void): HTMLElement;
  el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, onclick?: () => void): HTMLElementTagNameMap[K];
  notice(text: string): void;
  /** The round initial beside a name or number. */
  face(name: string): HTMLSpanElement;
  back(label: string, onclick: () => void): HTMLButtonElement;
}
type Mount = (root: HTMLElement, phone: Phone) => void | Promise<void>;
declare var viflare: { app(id: string, mount: Mount): void };
