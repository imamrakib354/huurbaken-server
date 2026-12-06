import dotenv from "dotenv";
import path from "node:path";

dotenv.config({
  path: path.join(process.cwd(), ".env"),
  quiet: true,
});

const config = {
  port: Number(process.env.PORT) || 5000,
  mongodb_uri: process.env.MONGODB_URI,
  better_auth_url: process.env.BETTER_AUTH_URL,
};

export default config;
