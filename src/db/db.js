import { MongoClient } from "mongodb";
import config from "../config/index.js";

export let client;
export let properties;
export let users;

let connectionPromise;

export const initDB = () => {
  if (!connectionPromise) {
    connectionPromise = (async () => {
      if (!config.mongodb_uri) {
        throw new Error("MONGODB_URI is required. Add your MongoDB connection URI to .env.");
      }

      try {
        client = new MongoClient(config.mongodb_uri, {
          serverSelectionTimeoutMS: 10000,
        });
        await client.connect();
        const database = client.db("HuurbakenDB");
        properties = database.collection("properties");
        users = database.collection("user");
        console.log("Connected to HuurbakenDB successfully.");
      } catch {
        await client?.close().catch(() => {});
        throw new Error("MongoDB connection failed. Check your MONGODB_URI and Atlas access settings.");
      }
    })().catch((error) => {
      // A failed cold start can retry on the next request.
      connectionPromise = undefined;
      throw error;
    });
  }

  return connectionPromise;
};
