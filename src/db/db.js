import { MongoClient } from "mongodb";
import config from "../config/index.js";

export let client;
export let property;

export const initDB = async () => {
  if (!config.mongodb_uri) {
    throw new Error("MONGODB_URI is required. Add your MongoDB connection URI to .env.");
  }

  try {
    client = new MongoClient(config.mongodb_uri);
    await client.connect();
    const database = client.db("HuurbakenDB");
    property = database.collection("property");
    console.log("Connected to HuurbakenDB successfully.");
  } catch {
    await client?.close();
    throw new Error("MongoDB connection failed. Check your MONGODB_URI and Atlas access settings.");
  }
};
