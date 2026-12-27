export type Role = "fan" | "admin";

export type PredictionBucket = "0-5" | "6-10" | "11+";

export type ExtraType = "wide" | "no_ball" | "bye" | "leg_bye" | null;

export type ReactionType = "fire" | "clap" | "shock" | "six";

export interface BallDTO {
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  batter: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: ExtraType;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  commentary: string | null;
  createdAt: string;
}

export interface ScoreboardDTO {
  innings: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  lastSeq: number;
  target?: number | null;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  points: number;
}

export interface ChatDTO {
  id: string;
  userName: string;
  text: string;
  createdAt: string;
}

export type WSEvent =
  | { type: "ball"; seq: number; ball: BallDTO; scoreboard: ScoreboardDTO }
  | { type: "commentary"; seq: number; text: string }
  | { type: "chat"; message: ChatDTO }
  | { type: "leaderboard"; entries: LeaderboardEntry[] }
  | { type: "summary"; innings: number; highlights: string[] }
  | { type: "reaction"; reaction: ReactionType; counts: Record<ReactionType, number> }
  | { type: "reset" };
