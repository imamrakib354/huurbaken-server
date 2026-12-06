# Huurbaken Server

Simple route–controller–service backend using JavaScript ES modules, Express,
Zod, and the MongoDB native driver. No TypeScript or Mongoose.

## Setup

1. Install dependencies with `npm install`.
2. Configure your existing `.env`:

   ```env
   PORT=5000
   MONGODB_URI=your-complete-mongodb-connection-uri
   BETTER_AUTH_URL=http://localhost:3000
   ```

3. Run `npm run dev` for watch mode, or `npm start` for normal startup.

The database is **HuurbakenDB**. Property submissions use **properties**, and
authentication reads Better Auth users from **user**. The earlier **property**
collection is not migrated, modified, or deleted.

Locally, the server connects to MongoDB before listening. On Vercel, requests
wait for the shared MongoDB connection before reaching a route. Never commit
your `.env`.

`BETTER_AUTH_URL` must match your frontend Better Auth URL. With its existing
default `jwt()` plugin, issuer and audience are that URL's origin and public
keys are fetched from `/api/auth/jwks`. The Next.js auth server must be running
for JWT verification. Do not use the Better Auth session cookie as a Bearer token.

The frontend appends `/api/v1` itself, so its `NEXT_PUBLIC_API_BASE_URL` should
be the backend origin, such as `http://localhost:5000`, without `/api/v1`.

## Vercel deployment

`vercel.json` selects Vercel's Express framework. Vercel can load the exported
application from `src/app.js`; `src/server.js` also exports it and only opens a
local port when `VERCEL` is not set. No build command or custom output directory
is needed for this JavaScript backend.

In the backend Vercel project's environment variables, configure:

- `MONGODB_URI`: the complete MongoDB connection URI.
- `BETTER_AUTH_URL`: the deployed frontend's Better Auth origin, not localhost.

Vercel sets `VERCEL` automatically; do not add it to your local `.env`. Ensure
Atlas network access permits connections from your Vercel deployment.

Set the frontend's `NEXT_PUBLIC_API_BASE_URL` to the deployed backend origin.
The frontend's Better Auth URL must match the backend's `BETTER_AUTH_URL`.
Redeploy the affected project after changing its environment variables.

MongoDB initialization is shared between concurrent requests and reused on warm
requests. Failed initialization is cleared so a later request can retry.

## Structure

- `property.route.js`: endpoint registration, authentication, guest rate limiting.
- `property.controller.js`: validate inputs, call services, send responses.
- `property.service.js`: database queries, ownership, acquisition rules.
- `property.validation.js`: strict Zod request schemas.
- `middleware/auth.js`: verify JWTs and retrieve current user roles from MongoDB.
- `middleware/globalErrorHandler.js`: centralized AppError and validation responses.

## API routes

Base URL: `http://localhost:5000/api/v1/properties`

| Method | Path | Access |
| --- | --- | --- |
| POST | `/` | Guest or seller |
| GET | `/` | Admin |
| GET | `/me` | Seller |
| GET | `/recent` | Public |
| GET | `/:id` | Owner or admin |
| PATCH | `/:id` | Seller owner, pending only |
| DELETE | `/:id` | Seller owner, pending only |
| PATCH | `/:id/status` | Admin |
| PATCH | `/:id/offer-response` | Seller owner, active unanswered offer only |

Use `Authorization: Bearer <JWT>` on authenticated requests and
`Content-Type: application/json` for JSON bodies. For a guest submission, omit
the Authorization header entirely. If a token is supplied, it must be valid.

JWT signature, expiration, issuer, and audience are checked using `jose`.
The current user must still exist in MongoDB and have the `seller` or `admin`
role. Role changes take effect immediately, even when an old JWT has another role.
Guests cannot later claim a submission merely by using the same email address.

Admin listing includes full property/contact information and a `seller` object
containing only `_id`, `name`, `email`, and `role` (or null for guests).

`/recent` returns up to six purchased, published properties, ordered by
`purchasedAt` descending. Only `_id`, `title`, `propertyType`, `city`, `size`,
`units`, `rentalStatus`, `imageUrl`, `purchasePrice`, and `purchasedAt` are public.
Contact information, addresses, descriptions, and seller IDs are never included.

## Postman request bodies

### Submit — POST /

```json
{
  "title": "Rented apartment in Rotterdam",
  "propertyType": "apartment",
  "city": "Rotterdam",
  "postalCode": "3011 AA",
  "address": "Example Street 10",
  "size": 85,
  "units": 1,
  "rentalStatus": "fully_rented",
  "monthlyRentalIncome": 1450,
  "expectedSellingPrice": 295000,
  "imageUrl": "https://example.com/apartment.jpg",
  "description": "A rented apartment with a long-term tenant.",
  "ownerName": "Alex de Vries",
  "email": "alex@example.com",
  "phone": "+31612345678",
  "privacyAcknowledged": true
}
```

Required: title, propertyType, city, postalCode, size, units, rentalStatus,
description, ownerName, email, and privacyAcknowledged (must be true).
Optional fields can be omitted. Size and selling price must be positive; units
must be a positive integer. Monthly rental income may be zero for vacant units.
Image URLs must use HTTP or HTTPS.

Property types: `apartment`, `house`, `residential_building`.
Rental statuses: `fully_rented`, `partially_rented`, `vacant`.

Identity, acquisition fields, timestamps, and all other unknown fields are
rejected in submissions and seller updates. The backend supplies defaults.

### Edit — PATCH /:id

```json
{
  "description": "Updated property details.",
  "expectedSellingPrice": 285000
}
```

Only the owner may edit or delete a pending property. Ownership and pending
status are included in the actual MongoDB update/delete filters.

### Review — PATCH /:id/status

```json
{
  "status": "under_review"
}
```

### Make an offer — PATCH /:id/status

```json
{
  "status": "offer_made",
  "offerPrice": 270000
}
```

### Complete a purchase — PATCH /:id/status

```json
{
  "status": "purchased",
  "purchasePrice": 275000,
  "publishOnHomepage": true
}
```

`purchasedAt` is recorded automatically. Admins can optionally supply an ISO
timestamp, e.g. `"purchasedAt": "2026-12-06T12:00:00.000Z"`, for a purchased property.
The existing date is kept when updating a purchased property unless replaced.
Leaving purchased status clears `purchasedAt` and unpublishes the property.
Publishing a non-purchased property is rejected.

Acquisition statuses: `pending`, `under_review`, `contacted`, `offer_made`,
`purchased`, `rejected`.

## Seller offer responses

New properties include:

```json
{
  "offerResponse": null,
  "counterOfferPrice": null,
  "offerVersion": 0,
  "offerRespondedAt": null
}
```

An admin issues or revises an offer using the existing
`PATCH /api/v1/properties/:id/status`:

```json
{
  "status": "offer_made",
  "offerPrice": 270000
}
```

This increments `offerVersion`, sets `offerResponse` to `"pending"`, and clears
`counterOfferPrice` and `offerRespondedAt`. Sending `offerPrice` while the property
is already `offer_made` also starts a new offer version. Explicitly sending
`status: "offer_made"` reissues the offer even if its price is unchanged.
Unrelated admin updates do not reset the seller's response.

The owning seller responds using
`PATCH /api/v1/properties/:id/offer-response` with their JWT and the `offerVersion`
from the latest property response:

```json
{
  "action": "accept",
  "offerVersion": 1
}
```

```json
{
  "action": "reject",
  "offerVersion": 1
}
```

```json
{
  "action": "counter",
  "offerVersion": 1,
  "counterOfferPrice": 275000
}
```

Counteroffers must be positive numbers. Only `counter` accepts a
`counterOfferPrice` field; unknown fields are rejected. The backend stores
`accepted`, `rejected`, or `countered` in `offerResponse`, records
`offerRespondedAt`, and updates `updatedAt`. It never changes Huurbaken's
`offerPrice` or automatically changes the property's status.

The MongoDB update matches ownership, active offer status, unanswered response,
and offer version atomically. A stale offer or repeated response returns 409;
wrong ownership returns 403. A new admin offer permits a new seller response.
The admin still completes a purchase separately using the existing positive
`purchasePrice` validation.

All owner/admin property responses include these negotiation fields. Legacy
documents default to version `0`; an existing active offer without response
fields is shown as `"pending"` and can be answered using version `0`. No migration
or bulk update is needed. The public `/recent` projection is unchanged and does
not expose any negotiation fields.

GET and DELETE requests have no body. `/me` always uses the authenticated user;
seller IDs or emails in query parameters are rejected.

## Responses and spam protection

Responses use `{ "success": true, "message": "...", "data": ... }`.
Submission returns HTTP 201. Errors use HTTP 400 (invalid input), 401 (missing or
invalid authentication), 403 (role or ownership), 404 (not found), 409 (property
no longer pending or changed concurrently), and 429 (submission rate exceeded).

Guests are limited to five POST requests per IP every fifteen minutes. This is
basic, in-memory protection for a single server process and resets on restart.
Authenticated sellers are not subject to the guest limiter. When deploying behind
a reverse proxy, configure Express `trust proxy` for your actual trusted proxy
topology before relying on per-client IP limits; never blindly trust all proxies.

`GET /` remains the root server health check.

## User profile APIs

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/v1/users` | Admin (existing user listing and property counts) |
| GET | `/api/v1/users/me` | Seller or admin |
| PATCH | `/api/v1/users/me` | Seller or admin |
| DELETE | `/api/v1/users/me/image` | Seller or admin |

Use `Authorization: Bearer <JWT>` for all four endpoints. Profile endpoints
always identify the user from the verified token, never a request body or query ID.
They return only `_id`, `name`, `email`, `image`, `role`, `createdAt`, and `updatedAt`.

PATCH uses `Content-Type: application/json`. Provide one or both fields:

```json
{
  "name": "Alex de Vries",
  "image": "https://i.ibb.co/example/profile.jpg"
}
```

Names are trimmed, non-empty, and at most 100 characters. Image URLs must use
HTTPS. Empty bodies and unknown fields (including email, role, and IDs) are
rejected. To clear an image through PATCH:

```json
{
  "image": null
}
```

GET and DELETE need no body. DELETE sets `image` to null and updates `updatedAt`;
it does not delete the user, properties, sessions, or authentication records.

### Better Auth session synchronization

The frontend's existing `updateUser` endpoint requires a Better Auth session
cookie, not the JWT used by these backend APIs. No custom user-update hooks or
secondary session storage are currently configured, so the backend updates the
shared Better Auth `user` document directly.

With approval, `huurbaken-client/lib/auth.ts` now disables session cookie caching.
Subsequent Better Auth session responses therefore read the updated user from
MongoDB, including for sessions that previously had a cached profile. Restart the
frontend server to load that setting. Existing client UI state still needs a
session refetch after a profile mutation; for example, call the `refetch()` method
returned by `authClient.useSession()`.

If custom Better Auth update hooks or secondary session storage are introduced
later, profile mutations should be integrated with those mechanisms too.
