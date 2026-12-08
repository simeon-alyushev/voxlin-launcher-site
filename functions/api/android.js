// GET /api/android -> { available, version, size }: есть ли в последних релизах APK (сайт показывает кнопку, только если он есть)
import { findAsset, pick, json } from '../_gh.js';
export async function onRequestGet({ env }) {
  try {
    const f = await findAsset(env, 'android', pick);
    return f ? json({ available: true, version: f.release.tag_name, size: f.asset.size, fallback: f.fallback }) : json({ available: false });
  } catch (_) { return json({ available: false }); }
}
