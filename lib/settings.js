import { get, put } from './db.js';

export const SETTINGS_ID = 'platform_settings';

export const DEFAULT_SETTINGS = {
  id: SETTINGS_ID,
  platformName: 'Universal LMS',
  subtitle: 'Universal Training & Business Consultancy',
  supportEmail: 'universaltraining11@gmail.com',
  supportPhone: '09-33-88-44-00 / 09-11-97-23-93',
  headOffice: 'Sidist Killo, Yishak Building, 2nd Floor, Addis Ababa',
  defaultPriceEtb: 2500,
  passMark: 60,
  testDurationMin: 30,
  finalExamDurationMin: 60,
  allowSelfRegister: true,
};

export async function getSettings() {
  const saved = await get('setting', SETTINGS_ID);
  return { ...DEFAULT_SETTINGS, ...(saved || {}) };
}

export async function savePlatformSettings(patch) {
  const current = await getSettings();
  const next = {
    ...current,
    ...patch,
    id: SETTINGS_ID,
    updatedAt: new Date().toISOString(),
  };
  return put('setting', next);
}
