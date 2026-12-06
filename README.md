# Huurbaken Server

Modular JavaScript backend using Express and the native MongoDB driver.

## Local setup

1. Install dependencies with `npm install`.
2. Add `PORT` and `MONGODB_URI` to your `.env` (see `.env.example`).
3. Run `npm run dev` for watch mode, or `npm start` for normal startup.

The database is **HuurbakenDB** and the property collection is **property**.
They are selected directly in `src/db/db.js`, like the previous project.

The server connects to MongoDB before listening. Never commit your `.env`.

## Structure

```text
src/
  config/index.js                 Environment configuration
  db/db.js                       MongoDB connection and collection exports
  middleware/globalErrorHandler.js
  utils/sendResponse.js
  app.js                         Express application and route registration
  server.js                      Database-first startup
```

Properties, users, and dashboard modules will be added under `src/modules/` with
their own route, controller, service, and validation files as needed.

Services can import the connected collection with:

```js
import { property } from "../../db/db.js";
```

Keep database queries in services, request/response handling in controllers, and
endpoint definitions in routes.

## Health check

`GET /` returns:

```json
{
  "success": true,
  "message": "Huurbaken server is running."
}
```

Unknown routes return JSON with HTTP 404. Errors use the same response shape and
do not expose stack traces or database credentials.
