import { ObjectId } from "mongodb";
import { createRemoteJWKSet, jwtVerify } from "jose";
import config from "../config/index.js";
import { users } from "../db/db.js";
import { AppError } from "./globalErrorHandler.js";

let authOrigin;
let JWKS;

const authenticate = async (req) => {
  const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || "");

  if (!match) {
    throw new AppError(401, "A Bearer token is required.");
  }

  if (!JWKS) {
    if (!config.better_auth_url) {
      throw new AppError(500, "BETTER_AUTH_URL is not configured.");
    }
    authOrigin = new URL(config.better_auth_url).origin;
    JWKS = createRemoteJWKSet(new URL("/api/auth/jwks", authOrigin));
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(match[1], JWKS, {
      issuer: authOrigin,
      audience: authOrigin,
      requiredClaims: ["sub", "exp"],
    }));
  } catch {
    throw new AppError(401, "Invalid or expired token.");
  }

  if (typeof payload.sub !== "string" || !payload.sub.trim()) {
    throw new AppError(401, "Invalid user identity.");
  }

  const user = await users.findOne(
    { _id: ObjectId.isValid(payload.sub) ? new ObjectId(payload.sub) : payload.sub },
    { projection: { _id: 1, name: 1, email: 1, role: 1, banned: 1 } },
  );

  if (!user) {
    throw new AppError(401, "User no longer exists.");
  }
  if (user.banned === true || !["seller", "admin"].includes(user.role)) {
    throw new AppError(403, "This account is not allowed to access properties.");
  }

  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
};

export const auth = (...roles) => async (req, res, next) => {
  await authenticate(req);
  if (roles.length && !roles.includes(req.user.role)) {
    throw new AppError(403, "You do not have permission to perform this action.");
  }
  next();
};

export const optionalAuth = () => async (req, res, next) => {
  if (req.headers.authorization !== undefined) {
    await authenticate(req);
  }
  next();
};

export default auth;
