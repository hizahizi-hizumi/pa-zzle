export type WorkerEnv = {
  DB: D1Database;
  API_HOST?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  SYNC_EPOCH: string;
  LOCAL_ACCESS_SUBJECT?: string;
};
