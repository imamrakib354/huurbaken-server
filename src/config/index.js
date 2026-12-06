import dotenv from "dotenv";
import path from "node:path";

dotenv.config({
  path: path.join(process.cwd(), ".env"),
  quiet: true,
});

const config = {
  port: Number(process.env.PORT) || 5000,
  mongodb_uri: process.env.MONGODB_URI,
};

export default config;
