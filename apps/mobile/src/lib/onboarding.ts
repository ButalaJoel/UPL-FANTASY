import { storage } from './storage';

const KEY = 'upl.onboarded.v1';
export const hasOnboarded = async () => (await storage.get(KEY)) === '1';
export const markOnboarded = () => storage.set(KEY, '1');
