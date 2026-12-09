import crypto from "node:crypto";
import { Buffer } from "node:buffer";
import process from "node:process";
import { emitKeypressEvents } from "node:readline";
import readline from "node:readline/promises";
import bcrypt from "bcrypt";
import { db, closeDatabase, connectDatabase, useLocalDb } from "../server/db.js";

const INITIAL_ADMIN_MONGO_ID = "menunova-initial-admin";
const BCRYPT_ROUNDS = 10;

class SetupError extends Error {}

function ask(question) {
  const interfaceInstance = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return interfaceInstance.question(question).finally(() => interfaceInstance.close());
}

function askHidden(question) {
  const input = process.stdin;
  const output = process.stdout;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    throw new SetupError("Run this command from an interactive terminal to enter credentials securely.");
  }

  const previousRawMode = input.isRaw;
  let onKeypress;
  let onInputError;
  let onInputClose;
  output.write(question);

  const restoreTerminal = () => {
    if (onKeypress) input.removeListener("keypress", onKeypress);
    if (onInputError) input.removeListener("error", onInputError);
    if (onInputClose) input.removeListener("close", onInputClose);
    try {
      input.setRawMode(previousRawMode);
    } finally {
      output.write("\n");
    }
  };

  try {
    emitKeypressEvents(input);
    input.setRawMode(true);
    input.resume();

    return new Promise((resolve, reject) => {
      let value = "";
      onInputError = () => reject(new SetupError("Could not read terminal input."));
      onInputClose = () => reject(new SetupError("Terminal input closed; setup cancelled."));
      onKeypress = (character, key) => {
        if (key?.ctrl && key.name === "c") {
          reject(new SetupError("Setup cancelled."));
        } else if (key?.name === "return") {
          resolve(value);
        } else if (key?.name === "backspace") {
          value = value.slice(0, -1);
        } else if (character && !key?.ctrl && !key?.meta) {
          value += character;
        }
      };

      input.on("error", onInputError);
      input.on("close", onInputClose);
      input.on("keypress", onKeypress);
    }).finally(() => {
      restoreTerminal();
    });
  } catch (error) {
    restoreTerminal();
    throw error;
  }
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function provisionAdmin() {
  if (useLocalDb || process.env.NODE_ENV?.trim().toLowerCase() === "test") {
    throw new SetupError("Admin provisioning cannot run with NODE_ENV=test; use a non-test environment to select MongoDB.");
  }

  const email = (await ask("Initial admin email: ")).trim().toLowerCase();
  if (!validEmail(email)) {
    throw new SetupError("Enter a valid email address.");
  }

  const password = await askHidden("Initial admin password (input hidden): ");
  if (password.length < 12) {
    throw new SetupError("Use a password with at least 12 characters.");
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new SetupError("The password must be no more than 72 UTF-8 bytes.");
  }

  const confirmation = await askHidden("Confirm password (input hidden): ");
  if (password !== confirmation) {
    throw new SetupError("The passwords do not match.");
  }

  try {
    await connectDatabase();
  } catch {
    throw new SetupError("Could not connect to MongoDB. Check the server-side database configuration and Atlas availability.");
  }

  const { data: existingAdmin, error: lookupError } = await db
    .from("admins")
    .select("id")
    .maybeSingle();

  if (lookupError) {
    throw new SetupError("Could not verify the admins collection; no account was created.");
  }
  if (existingAdmin) {
    throw new SetupError("The admins collection already contains an account; no account was created.");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const { error: insertError } = await db.from("admins").insert({
    _id: INITIAL_ADMIN_MONGO_ID,
    id: crypto.randomUUID(),
    email,
    password_hash: passwordHash,
    updated_at: new Date().toISOString(),
  });

  if (insertError) {
    throw new SetupError("Could not create the initial admin. Another setup may have completed; inspect the admins collection before retrying.");
  }
}

let failed = false;
try {
  await provisionAdmin();
  console.log("Initial admin account created. You can now sign in through /admin-login.");
} catch (error) {
  failed = true;
  console.error(error instanceof SetupError ? error.message : "Admin provisioning failed; no credentials or database details were displayed.");
} finally {
  try {
    await closeDatabase();
  } catch {
    failed = true;
    console.error("Could not close the MongoDB connection cleanly.");
  }
}

if (failed) process.exitCode = 1;
