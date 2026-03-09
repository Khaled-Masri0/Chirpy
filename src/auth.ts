import argon2 from "argon2";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";
import { UnauthorizedError } from "./errors.js";
import type { Request } from "express";
import crypto from "crypto";

export async function hashPassword(password: string): Promise<string> {
    return await argon2.hash(password);
}

export async function checkPasswordHash(password: string, hash: string): Promise<boolean> {
    return await argon2.verify(hash, password);
}

export function makeJWT(userID: string, expiresIn: number, secret: string): string{
    const iat = Math.floor(Date.now() / 1000);
    const payload: payload = {
       iss: "chirpy",
       sub: userID,
       iat: iat,
       exp: iat + expiresIn,
};
return jwt.sign(payload, secret);
}

type payload = Pick<JwtPayload, "iss" | "sub" | "iat" | "exp">;

export function validateJWT(tokenString: string, secret: string): string {
    try {
        const decoded = jwt.verify(tokenString, secret) as payload;
        if (!decoded.sub) {
            throw new UnauthorizedError("Invalid token");
        }
        return decoded.sub;
    } catch (error) {
        throw new UnauthorizedError("Invalid token");
    }
}

export function getBearerToken(req: Request): string {
    const authHeader = req.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new UnauthorizedError("Missing or invalid Authorization header");
    }
   return authHeader.split(" ")[1].trim();
}

export function makeRefreshToken(): string {
    return crypto.randomBytes(32).toString("hex");
}

export function getAPIKey(req: Request): string {
    const authHeader = req.get("Authorization");
    if (!authHeader || !authHeader.startsWith("ApiKey ")) {
        throw new UnauthorizedError("Missing or invalid Authorization header");
    }
    return authHeader.split(" ")[1].trim();
}