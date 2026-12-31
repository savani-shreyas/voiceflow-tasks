/// <reference types="vite/client" />

interface DesktopAPI {
  isElectron: boolean;
  getAutoStartStatus: () => Promise<{ enabled: boolean; delaySec: number; platform: string }>;
  setAutoStart: (enabled: boolean, delaySec?: number) => Promise<{ ok: boolean; enabled: boolean; delaySec: number; message?: string }>;
  showAlarmWindow: (payload: { title: string; body: string }) => Promise<void>;
  notify: (payload: { title: string; body: string }) => Promise<void>;
}

declare global {
  interface Window {
    desktopAPI?: DesktopAPI;
  }
}

export {};
