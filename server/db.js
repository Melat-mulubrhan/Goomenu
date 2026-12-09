import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { createLocalDb } from "./localDb.js";
import { createMongoDb } from "./mongoDb.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(projectRoot, ".env") });

export const useLocalDb = process.env.NODE_ENV === "test";
export const useMongoDb = !useLocalDb;
export const db = useLocalDb ? createLocalDb() : createMongoDb();

export async function connectDatabase() {
  if (useMongoDb) await db.connect();
}

export async function pingDatabase() {
  if (useMongoDb) await db.ping();
}

export async function closeDatabase() {
  if (useMongoDb) await db.close();
}
