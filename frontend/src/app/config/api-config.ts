declare global {
  interface Window {
    teamPulseConfig?: {
      apiBaseUrl?: string;
      socketUrl?: string;
    };
  }
}

const runtimeConfig = window.teamPulseConfig;

export const API_BASE_URL =
  runtimeConfig?.apiBaseUrl?.trim().replace(/\/+$/, '') || 'http://localhost:5000/api';
export const SOCKET_URL =
  runtimeConfig?.socketUrl?.trim().replace(/\/+$/, '') || 'http://localhost:5000';
