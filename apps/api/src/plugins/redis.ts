import { Redis } from "ioredis";
import { config } from "../config.js";

function createRedisClient(label: string): Redis {
  const client = new Redis(config.redisUrl);
  client.on("error", (error) => {
    console.warn(`Redis (${label}) error:`, error.message);
  });
  return client;
}

export const redis = createRedisClient("main");
export const redisPub = createRedisClient("pub");
export const redisSub = createRedisClient("sub");