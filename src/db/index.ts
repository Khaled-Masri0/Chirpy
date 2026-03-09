import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";
import { Config } from "../config.js";


const conn = postgres(Config.api.dbURL);
export const db = drizzle(conn, { schema });