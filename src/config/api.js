// src/config/api.js
export const API_URL = (
  import.meta.env.VITE_API_URL || 'https://erp-loja.onrender.com'
).replace(/\/$/, '');

export const INFINITEPAY_HANDLE =
  import.meta.env.VITE_INFINITEPAY_HANDLE || 'yuri-rodrigues07';

export const GOOGLE_SCOPES =
  'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/userinfo.email';
