import WebSocket from "ws";
import { redisPub, redisSub } from "../plugins/redis.js";

export interface ClientSocket {
  ws: WebSocket;
  matchId: string;
  replaying: boolean;
  pending: string[];
}

class MatchHub {
  private rooms = new Map<string, Set<ClientSocket>>();

  constructor() {
    void redisSub.psubscribe("match:*").catch((error) => {
      console.warn("Redis psubscribe failed:", error);
    });
    redisSub.on("pmessage", (_pattern, channel, message) => {
      const matchId = channel.slice(6);
      const clients = this.rooms.get(matchId);
      if (!clients) {
        return;
      }

      for (const client of clients) {
        if (client.ws.readyState !== WebSocket.OPEN) {
          continue;
        }
        if (client.replaying) {
          client.pending.push(message);
        } else {
          client.ws.send(message);
        }
      }
    });
  }

  register(client: ClientSocket) {
    let clients = this.rooms.get(client.matchId);
    if (!clients) {
      clients = new Set<ClientSocket>();
      this.rooms.set(client.matchId, clients);
    }
    clients.add(client);
  }

  unregister(client: ClientSocket) {
    const clients = this.rooms.get(client.matchId);
    if (!clients) {
      return;
    }
    clients.delete(client);
    if (clients.size === 0) {
      this.rooms.delete(client.matchId);
    }
  }

  async publish(matchId: string, event: unknown) {
    await redisPub.publish(`match:${matchId}`, JSON.stringify(event));
  }
}

export const matchHub = new MatchHub();