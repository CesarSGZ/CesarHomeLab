// The owner's health data (steps, sleep, weight, food), one document with a record per day. Shared by the signed-in page
// (/control/api/training/health) and the door for his phone (/api/entreno-salud). The key starts with entreno_.
import { applyOps, emptyDoc } from '../../control/health-model.js';
import { makeStore } from './dataset-store.js';

export const DATASET = 'cesar-salud', AGENT = 'cesar-salud-agent';
export const { readDoc, writeOps, newAgentKey, agentKeyInfo, revokeAgentKey, agentAuthorised } =
  makeStore({ dataset: DATASET, agent: AGENT, prefix: 'entreno_', applyOps, emptyDoc });
