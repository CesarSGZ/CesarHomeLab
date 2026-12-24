// Empleo storage, shared by the signed-in page (/control/api/empleo/status) and the door for Claude and the
// offer robot (/api/empleo). One row of personal_datasets; the key starts with empleo_.
import { applyOps, emptyDoc, compile } from '../../control/empleo-model.js';
import { makeStore } from './dataset-store.js';

export const DATASET = 'empleo', AGENT = 'empleo-agent';

export const { readDoc, writeOps, newAgentKey, agentKeyInfo, revokeAgentKey, agentAuthorised } =
  makeStore({ dataset: DATASET, agent: AGENT, prefix: 'empleo_', applyOps, emptyDoc });

// What is searched, where and how it is scored. It is private and the repository is public, so it only lives in this row.
const SEARCH = 'empleo-search';
export async function readSearch(env) {
  const row = await env.CONTROL_DB.prepare('SELECT payload FROM personal_datasets WHERE name = ?').bind(SEARCH).first();
  return row ? JSON.parse(row.payload) : null;
}
export async function saveSearch(env, search) {
  let ok = null;
  try { ok = compile(search); } catch { /* a broken pattern */ }
  if (!ok || JSON.stringify(search).length > 60_000) throw new Error('invalid_search');
  await env.CONTROL_DB.prepare('INSERT INTO personal_datasets(name,payload,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at')
    .bind(SEARCH, JSON.stringify(search), new Date().toISOString()).run();
  return search;
}
