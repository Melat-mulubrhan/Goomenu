import { MongoClient } from "mongodb";

let client;
let database;
let connectionPromise;

export async function connectMongo() {
  if (database) return database;
  if (connectionPromise) return connectionPromise;

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required to start the MongoDB backend.");
  }

  const databaseName = process.env.MONGODB_DB_NAME?.trim();
  const nextClient = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  client = nextClient;
  connectionPromise = (async () => {
    try {
      await nextClient.connect();
      const nextDatabase = nextClient.db(databaseName || undefined);
      await nextDatabase.command({ ping: 1 });
      await nextDatabase.collection("restaurants").createIndex(
        { email_normalized: 1 },
        {
          unique: true,
          partialFilterExpression: { email_normalized: { $type: "string" } },
          name: "restaurants_email_normalized_unique",
        }
      );
      await nextDatabase.collection("rate_limits").createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0, name: "rate_limits_expiration" }
      );
      database = nextDatabase;
      return nextDatabase;
    } catch (error) {
      try {
        await nextClient.close();
      } catch {
        console.error("MongoDB client cleanup failed after a connection error.");
      }
      if (client === nextClient) client = undefined;
      throw new Error(
        "MongoDB connection failed. Check MONGODB_URI, Atlas Network Access, and cluster availability.",
        { cause: error }
      );
    } finally {
      if (client === nextClient) connectionPromise = undefined;
    }
  })();

  return connectionPromise;
}

export function getMongoDatabase() {
  if (!database) {
    throw new Error("MongoDB is not connected. Connect to the database before handling requests.");
  }
  return database;
}

export async function pingMongo() {
  await getMongoDatabase().command({ ping: 1 });
}

export async function closeMongo() {
  const currentClient = client;
  client = undefined;
  database = undefined;
  connectionPromise = undefined;
  if (currentClient) await currentClient.close();
}
