import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load local overrides first, then standard .env so exported local runs work smoothly
const envLocalPath = path.resolve(process.cwd(), '.env.local');
const envPath = path.resolve(process.cwd(), '.env');

if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, override: false });
}
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath, override: false });
}

export function getConfiguredGeminiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
  const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (
    !cleaned ||
    cleaned === 'MY_GEMINI_API_KEY' ||
    cleaned === 'YOUR_GEMINI_API_KEY' ||
    cleaned === 'REPLACE_WITH_YOUR_KEY'
  ) {
    return null;
  }
  return cleaned;
}

export function getConfiguredMapsKey(): string | null {
  const raw = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
  const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  return cleaned || null;
}
