import { getBotManagement, putBotManagement, type BotManagementPatch } from '../io/cloudflare/bot-management.js';
import { getSmartTieredCache, setSmartTieredCache } from '../io/cloudflare/cache.js';
import { getZoneSetting, setZoneSetting, type OnOff, type ZoneSettingId } from '../io/cloudflare/settings.js';
import type { Zone } from '../io/cloudflare/zones.js';
import type { OptimizationId } from '../lib/optimizations.js';
import { COMPRESSION_RULES, ZSTD, type CompressionKind } from '../lib/shared-compression.js';
import type { StageContext } from './context.js';
import { writeSharedRules, type SharedPhase } from './zone-rules.js';

/** Desired value of each plain on/off zone setting GeoHarness manages (citation cf-speed). */
const SETTINGS: Partial<Record<OptimizationId, { id: ZoneSettingId; value: OnOff }>> = {
  email_obfuscation: { id: 'email_obfuscation', value: 'off' },
  rocket_loader: { id: 'rocket_loader', value: 'off' },
  early_hints: { id: 'early_hints', value: 'on' },
  http3: { id: 'http3', value: 'on' },
  brotli: { id: 'brotli', value: 'on' },
};

/**
 * The zone's one shared Compression Rule. No budget check: merging never holds more rules than the zone already does,
 * except the first rule on a zone with none, and Cloudflare's own refusal names its limit.
 */
const COMPRESSION_PHASE: SharedPhase<CompressionKind> = {
  phase: 'http_response_compression', name: 'Compression', family: COMPRESSION_RULES, budget: () => undefined,
};

export interface ZoneTarget { zone: Zone; hosts: string[] }

/** Applies each enabled optimization only when it differs; returns human-readable changes. */
export async function applyOptimizations(ctx: StageContext, t: ZoneTarget, enabled: OptimizationId[]): Promise<string[]> {
  const changes: string[] = [];
  const on = new Set(enabled);
  for (const [opt, s] of Object.entries(SETTINGS) as [OptimizationId, { id: ZoneSettingId; value: OnOff }][]) {
    if (!on.has(opt)) continue;
    const current = await getZoneSetting(ctx.cf, t.zone.id, s.id);
    if (current === s.value) continue;
    await setZoneSetting(ctx.cf, t.zone.id, s.id, s.value);
    changes.push(`${s.id}: ${String(current)} → ${s.value}`);
  }
  if (on.has('smart_tiered_cache')) {
    const current = await getSmartTieredCache(ctx.cf, t.zone.id);
    if (current !== 'on') {
      await setSmartTieredCache(ctx.cf, t.zone.id, 'on');
      changes.push(`smart tiered cache: ${String(current)} → on`);
    }
  }
  if (on.has('zstd')) changes.push(...await writeSharedRules(ctx, t.zone, COMPRESSION_PHASE, { kinds: [ZSTD], hosts: t.hosts }));
  if (on.has('bot_fight_mode') || on.has('ai_bots_protection')) {
    const current = await getBotManagement(ctx.cf, t.zone.id);
    const patch: BotManagementPatch = {};
    if (on.has('bot_fight_mode') && current.fight_mode !== false) patch.fight_mode = false;
    if (on.has('ai_bots_protection') && current.ai_bots_protection !== 'disabled') patch.ai_bots_protection = 'disabled';
    if (Object.keys(patch).length > 0) {
      await putBotManagement(ctx.cf, t.zone.id, patch);
      changes.push(`bot management: ${JSON.stringify(patch)}`);
    }
  }
  return changes;
}
