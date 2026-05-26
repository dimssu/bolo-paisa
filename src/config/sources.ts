import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const SourceSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z0-9_-]+$/, 'source id must be lowercase alphanumeric, underscore, or hyphen'),
  name: z.string().min(1),
  allowed_origins: z.array(z.string().url()).min(1),
  default_currency: z.string().length(3).default('INR'),
  webhook_secret_env: z.string().min(1).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type SourceConfig = z.infer<typeof SourceSchema>;

const FileSchema = z.object({
  $schema: z.string().optional(),
  sources: z.array(SourceSchema).min(1),
});

const CONFIG_PATH = path.resolve(process.cwd(), 'sources.config.json');

interface LoadedRegistry {
  byId: Map<string, SourceConfig>;
  list: SourceConfig[];
  originsAllowlist: Set<string>;
}

let registry: LoadedRegistry | null = null;

export function loadSources(): LoadedRegistry {
  if (registry) return registry;

  if (!fs.existsSync(CONFIG_PATH)) {
    // eslint-disable-next-line no-console
    console.error(`[config] sources.config.json not found at ${CONFIG_PATH}`);
    process.exit(1);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[config] sources.config.json is not valid JSON:', (err as Error).message);
    process.exit(1);
  }

  const parsed = FileSchema.safeParse(raw);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `  • ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    // eslint-disable-next-line no-console
    console.error(`[config] sources.config.json failed validation:\n${formatted}`);
    process.exit(1);
  }

  const byId = new Map<string, SourceConfig>();
  for (const src of parsed.data.sources) {
    if (byId.has(src.id)) {
      // eslint-disable-next-line no-console
      console.error(`[config] duplicate source id: ${src.id}`);
      process.exit(1);
    }
    byId.set(src.id, src);
  }

  const origins = new Set<string>();
  for (const src of parsed.data.sources) {
    for (const o of src.allowed_origins) origins.add(o);
  }

  registry = { byId, list: parsed.data.sources, originsAllowlist: origins };
  return registry;
}

export function getSource(sourceId: string): SourceConfig | null {
  return loadSources().byId.get(sourceId) ?? null;
}

export function listSources(): SourceConfig[] {
  return loadSources().list;
}

export function getOriginsAllowlist(): string[] {
  return [...loadSources().originsAllowlist];
}

export function isOriginAllowedForSource(origin: string, sourceId: string): boolean {
  const src = getSource(sourceId);
  if (!src) return false;
  return src.allowed_origins.includes(origin);
}
