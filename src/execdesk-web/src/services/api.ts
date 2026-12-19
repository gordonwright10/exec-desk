import type { ExecDeskApiClient } from './clientInterface';
import { httpApiClient } from './httpApiClient';
import { localDemoEngine } from './localDemoEngine';

export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true';
export const api: ExecDeskApiClient = isDemoMode ? localDemoEngine : httpApiClient;
