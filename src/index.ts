import express, { NextFunction } from "express";
import { Request, Response } from "express";
import { Config } from "./config.js";
import { BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError, errorHandler } from "./errors.js";
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import { createUser, deleteAllUsers, getUserByEmail, updateUser, upgradeUser } from "./db/queries/users.js";
import { createChirp, deleteChirp, getAllChirps, getChirp } from "./db/queries/chirps.js";
import { hashPassword, checkPasswordHash, makeJWT, getBearerToken, validateJWT, makeRefreshToken, getAPIKey } from "./auth.js";
import { createRefreshToken, getUserFromRefreshToken, revokeRefreshToken } from "./db/queries/tokens.js";



function handlerReadiness(req: Request, res: Response) {
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.send("OK");
}

function handlerMetrics(req: Request, res: Response) {
    res.set("Content-Type", "text/html; charset=utf-8");
    res.send(`
  <html>
  <body>
    <h1>Welcome, Chirpy Admin</h1>
    <p>Chirpy has been visited ${Config.api.fileserverHits} times!</p>
  </body>
</html>`)
}

async function handlerReset(req: Request, res: Response) {
    res.set("Content-Type", "text/plain; charset=utf-8");
    if(Config.api.platform !== "dev") {
      throw new ForbiddenError("Reset is only allowed in dev environment");
    }
     Config.api.fileserverHits = 0;
    await deleteAllUsers();
    res.send("OK");
}

async function handlerCreateChirp(req: Request, res: Response) {
  res.header("Content-Type", "application/json");

  const token = getBearerToken(req);
  const userID = validateJWT(token, Config.secret);

  const parsedBody = req.body;
  const profaneWords = ["kerfuffle", "sharbert", "fornax"];

  if (!parsedBody.body) {
    throw new BadRequestError("Missing body field");
  }

  if (parsedBody.body.length > 140) {
    throw new BadRequestError("Chirp is too long. Max length is 140");
  }

  const cleanedBody = parsedBody.body
    .split(" ")
    .map((word: string) => profaneWords.includes(word.toLowerCase()) ? "****" : word)
    .join(" ");

  const chirp = await createChirp({ body: cleanedBody, user_id: userID });
  res.status(201).send(JSON.stringify({
    id: chirp.id,
    body: chirp.body,
    userId: chirp.user_id,
    createdAt: chirp.createdAt,
    updatedAt: chirp.updatedAt
  }));
}

async function handlerGetChirps(req: Request, res: Response) {
  res.header("Content-Type", "application/json");

  let authorId = "";
  const authorIdQuery = req.query.authorId;
  if (typeof authorIdQuery === "string") {
    authorId = authorIdQuery;
  }

  const sort = req.query.sort === "desc" ? "desc" : "asc";

  const chirps = await getAllChirps(authorId || undefined);

  const sorted = chirps.sort((a, b) => {
    if (sort === "desc") {
      return (b.createdAt).getTime() - (a.createdAt).getTime();
    }
    return (a.createdAt).getTime() - (b.createdAt).getTime();
  });

  res.send(JSON.stringify(sorted.map(chirp => ({
    id: chirp.id,
    body: chirp.body,
    userId: chirp.user_id,
    createdAt: chirp.createdAt,
    updatedAt: chirp.updatedAt
  }))));
}

async function handlerGetChirp(req: Request, res: Response) {
  res.header("Content-Type", "application/json");

  const chirpId = req.params.chirpId as string;
  const chirp = await getChirp(chirpId);

  if(!chirp){
    throw new NotFoundError("Chirp not found");
  }

  res.send(JSON.stringify({
    id: chirp.id,
    body: chirp.body,
    userId: chirp.user_id,
    createdAt: chirp.createdAt,
    updatedAt: chirp.updatedAt

  }));
}

async function handlerDeleteChirp(req: Request, res: Response) {
  res.header("Content-Type", "application/json");
  
  const token = getBearerToken(req);
  const userID = validateJWT(token, Config.secret);
  const chirpId = req.params.chirpId as string;
  
  const chirp = await getChirp(chirpId);

  if(!chirp){
    throw new NotFoundError("Chirp not found");
  }
  if(chirp.user_id !== userID){
    throw new ForbiddenError("You can only delete your own chirps");
  }
  
  await deleteChirp(chirpId);
  res.status(204).send();
}

async function handlerCreateUser(req: Request, res: Response) {
  res.header("Content-Type", "application/json");
  const parsedBody = req.body;
  if(!parsedBody.email){
    throw new BadRequestError("Missing email field");
  }
  if(typeof parsedBody.email !== "string"){
    throw new BadRequestError("Email must be a string");
  }
  if(!parsedBody.email.includes("@")){
    throw new BadRequestError("Invalid email format");
  }

  if(!parsedBody.password){
    throw new BadRequestError("Missing password field");
  }


  const hashedPassword = await hashPassword(parsedBody.password);
  const user = await createUser({ email: parsedBody.email, hashed_password: hashedPassword });
  res.status(201).send(JSON.stringify({
  id: user.id,
  email: user.email,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  isChirpyRed: user.is_chirpy_red
  
}));

}

async function handlerUpdateUser(req: Request, res: Response) {
  res.header("Content-Type", "application/json");

  const token = getBearerToken(req);
  const userID = validateJWT(token, Config.secret);

  const parsedBody = req.body;

  if (!parsedBody.email) {
    throw new BadRequestError("Missing email field");
  }
  if (!parsedBody.password) {
    throw new BadRequestError("Missing password field");
  }

  const hashedPassword = await hashPassword(parsedBody.password);
  const user = await updateUser(userID, parsedBody.email, hashedPassword);

  res.status(200).send(JSON.stringify({
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    isChirpyRed: user.is_chirpy_red
  }));
}

async function handlerLogin(req: Request, res: Response) {
  res.header("Content-Type", "application/json");
  const parsedBody = req.body;

  if (!parsedBody.email) {
    throw new BadRequestError("Missing email field");
  }
  if (typeof parsedBody.email !== "string") {
    throw new BadRequestError("Email must be a string");
  }
  if (!parsedBody.email.includes("@")) {
    throw new BadRequestError("Invalid email format");
  }
  if (!parsedBody.password) {
    throw new BadRequestError("Missing password field");
  }

  const user = await getUserByEmail(parsedBody.email);
  if (!user) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const passwordMatch = await checkPasswordHash(parsedBody.password, user.hashed_password);
  if (!passwordMatch) {
    throw new UnauthorizedError("Invalid email or password");
  }
  const ONE_HOUR = 60 * 60;
  const token = makeJWT(user.id, ONE_HOUR, Config.secret);
  const refreshToken = makeRefreshToken();

  const SIXTY_DAYS = 60 * 24 * 60 * 60 * 1000;
  await createRefreshToken({
    token: refreshToken,
    user_id: user.id,
    expires_at: new Date(Date.now() + SIXTY_DAYS),
    revoked_at: null,
  });

  res.send(JSON.stringify({
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    token: token,
    refreshToken: refreshToken,
    isChirpyRed: user.is_chirpy_red
  }));
}

async function handlerRefreshToken(req: Request, res: Response) {
  res.header("Content-Type", "application/json");

  const refreshToken = getBearerToken(req);
  const tokenRecord = await getUserFromRefreshToken(refreshToken);

  if (!tokenRecord) {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  const token = makeJWT(tokenRecord.user_id, 3600, Config.secret);
  res.status(200).send(JSON.stringify({ token }));
}

async function handlerRevokeToken(req: Request, res: Response) {
  const refreshToken = getBearerToken(req);
  await revokeRefreshToken(refreshToken);
  res.status(204).send();
}

function middlewareLogResponses(req: Request, res: Response, next: express.NextFunction) {
  res.on("finish", () => {
    const code = res.statusCode;
    if(code >= 400){
      console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${code}`);
    }
    
  });
  next();
}

function middlewareMetricsInc(req: Request, res: Response, next: express.NextFunction) {
  Config.api.fileserverHits += 1;
  next();
}

async function handlerUpgrade(req: Request, res: Response) {
  const parsedBody = req.body;

  if(parsedBody.event !== "user.upgraded"){
    res.status(204).send();
    return;
  }

  if(!parsedBody.data?.userId){
    throw new BadRequestError("Missing userId field in webhook data");
  }

  const apiKey = getAPIKey(req);
  if(apiKey !== Config.api.polkaKey){
    throw new UnauthorizedError("Invalid API key");
  }

  const userId = parsedBody.data.userId as string;
  const user = await upgradeUser(userId);
  
  if(!user){
    throw new NotFoundError("User not found");
  }

  res.status(204).send();

}
  
const migrationClient = postgres(Config.db.dbURL, { max: 1 });
await migrate(drizzle(migrationClient), Config.db.migrationConfig);

const app = express();
const PORT = 8080;

app.use("/app", middlewareMetricsInc);
app.use(middlewareLogResponses);
app.use(express.json());
app.use("/app", express.static("./src/app"));

app.get("/admin/metrics", handlerMetrics);
app.get("/api/healthz", handlerReadiness);
app.get("/api/chirps", handlerGetChirps);
app.get("/api/chirps/:chirpId", handlerGetChirp);

app.post("/admin/reset", handlerReset);
app.post("/api/users", handlerCreateUser);
app.post("/api/login", handlerLogin);
app.post("/api/chirps", handlerCreateChirp);
app.post("/api/refresh", handlerRefreshToken);
app.post("/api/revoke", handlerRevokeToken);
app.put("/api/users", handlerUpdateUser);
app.delete("/api/chirps/:chirpId", handlerDeleteChirp);
app.post("/api/polka/webhooks", handlerUpgrade);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});



