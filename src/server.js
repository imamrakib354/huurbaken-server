import app from "./app.js";
import config from "./config/index.js";
import { client, initDB } from "./db/db.js";

const main = async () => {
  await initDB();

  const server = app.listen(config.port, () => {
    console.log(`Huurbaken server is running at http://localhost:${config.port}`);
  });

  server.on("error", async () => {
    console.error("Failed to start server. Check whether the port is already in use.");
    process.exitCode = 1;
    await client.close();
  });
};

if (!process.env.VERCEL) {
  main().catch((error) => {
    console.error(`Failed to start server: ${error.message}`);
    process.exitCode = 1;
  });
}

export default app;
