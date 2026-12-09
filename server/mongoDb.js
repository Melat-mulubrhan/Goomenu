import crypto from "crypto";
import { ObjectId } from "mongodb";
import { closeMongo, connectMongo, getMongoDatabase, pingMongo } from "./mongoConnection.js";

function projectFields(columns) {
  if (!columns?.length || columns.includes("*")) return undefined;
  return Object.fromEntries([
    ["_id", columns.includes("id") ? 1 : 0],
    ...columns.map((column) => [column, 1]),
  ]);
}

function pick(row, columns) {
  if (!row || !columns?.length || columns.includes("*")) return row;
  return Object.fromEntries(columns.flatMap((column) => {
    if (column === "id" && row.id === undefined && row._id !== undefined) {
      return [["id", String(row._id)]];
    }
    return column in row ? [[column, row[column]]] : [];
  }));
}

function equivalentValues(value) {
  if (typeof value !== "string") return [value];
  const values = [value];
  if (/^[0-9a-f]{24}$/i.test(value)) values.push(new ObjectId(value));
  if (/^-?\d+$/.test(value) && Number.isSafeInteger(Number(value))) values.push(Number(value));
  return values;
}

export function buildMongoFilter(filters) {
  const conditions = filters.map(([field, value]) => {
    const values = equivalentValues(value);
    const alternatives = values.map((candidate) => ({ [field]: candidate }));
    if (field === "id") {
      alternatives.push(...values.map((candidate) => ({ _id: candidate })));
    }
    return alternatives.length === 1 ? alternatives[0] : { $or: alternatives };
  });
  if (conditions.length < 2) return conditions[0] || {};
  return { $and: conditions };
}

function pack(rows, mode) {
  if (mode === "maybe") return { data: rows[0] || null, error: null };
  if (mode === "single") {
    if (!rows[0]) return { data: null, error: { message: "No matching row.", code: "PGRST116" } };
    return { data: rows[0], error: null };
  }
  return { data: rows, error: null };
}

class MongoQuery {
  constructor(getDatabase, collectionName) {
    this.getDatabase = getDatabase;
    this.collectionName = collectionName;
    this.filters = [];
    this.columns = null;
    this.sort = null;
    this.queryCollation = null;
    this.operation = "select";
    this.payload = null;
    this.conflict = null;
  }

  select(columns) {
    this.columns = typeof columns === "string" && columns.trim()
      ? columns.split(",").map((column) => column.trim()).filter(Boolean)
      : null;
    return this;
  }

  eq(column, value) {
    this.filters.push([column, value]);
    return this;
  }

  is(column, value) {
    this.filters.push([column, value]);
    return this;
  }

  collation(options) {
    this.queryCollation = options;
    return this;
  }

  order(column, options = {}) {
    this.sort = { [column]: options.ascending === false ? -1 : 1 };
    return this;
  }

  insert(row) {
    this.operation = "insert";
    this.payload = row;
    return this;
  }

  update(patch) {
    this.operation = "update";
    this.payload = patch;
    return this;
  }

  upsert(row, options = {}) {
    this.operation = "upsert";
    this.payload = row;
    this.conflict = options.onConflict || "id";
    return this;
  }

  delete() {
    this.operation = "delete";
    return this;
  }

  maybeSingle() {
    this.mode = "maybe";
    return this.exec();
  }

  single() {
    this.mode = "single";
    return this.exec();
  }

  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }

  async exec() {
    try {
      const collection = this.getDatabase().collection(this.collectionName);
      const filter = buildMongoFilter(this.filters);
      const projection = projectFields(this.columns);

      if (this.operation === "select") {
        const findOptions = {
          ...(projection ? { projection } : {}),
          ...(this.queryCollation ? { collation: this.queryCollation } : {}),
        };
        let cursor = collection.find(filter, findOptions);
        if (this.sort) cursor = cursor.sort(this.sort);
        return pack(await cursor.toArray(), this.mode);
      }

      if (this.operation === "insert") {
        const row = {
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
          ...this.payload,
        };
        await collection.insertOne(row);
        return pack([pick(row, this.columns)], this.mode);
      }

      if (this.operation === "update") {
        if (this.mode === "single") {
          const updated = await collection.findOneAndUpdate(
            filter,
            { $set: this.payload },
            { returnDocument: "after", ...(projection ? { projection } : {}) }
          );
          return pack(updated ? [pick(updated, this.columns)] : [], this.mode);
        }

        const matches = await collection.find(filter).toArray();
        await collection.updateMany(filter, { $set: this.payload });
        const updated = matches.map((row) => pick({ ...row, ...this.payload }, this.columns));
        return pack(updated, this.mode);
      }

      if (this.operation === "upsert") {
        const conflictFields = this.conflict.split(",").map((field) => field.trim()).filter(Boolean);
        const conflictFilter = buildMongoFilter(
          conflictFields.map((field) => [field, this.payload[field]])
        );
        await collection.updateOne(
          conflictFilter,
          { $set: this.payload },
          { upsert: true }
        );
        return { data: null, error: null };
      }

      if (this.operation === "delete") {
        await collection.deleteMany(filter);
        return { data: null, error: null };
      }

      return { data: null, error: { message: "Unsupported operation." } };
    } catch (error) {
      return { data: null, error: { message: error.message, code: error.code } };
    }
  }
}

export function createMongoDb() {
  return {
    from(collectionName) {
      return new MongoQuery(getMongoDatabase, collectionName);
    },
    async consumeRateLimit(key, max, windowMs) {
      const database = getMongoDatabase();
      const now = Date.now();
      const bucket = Math.floor(now / windowMs);
      const id = crypto.createHash("sha256").update(`${key}:${bucket}`).digest("hex");
      const expiresAt = new Date((bucket + 2) * windowMs);
      const collection = database.collection("rate_limits");
      const update = {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt },
      };
      let result;
      try {
        result = await collection.findOneAndUpdate(
          { _id: id },
          update,
          { upsert: true, returnDocument: "after" }
        );
      } catch (error) {
        if (error.code !== 11000) throw error;
        result = await collection.findOneAndUpdate(
          { _id: id },
          update,
          { returnDocument: "after" }
        );
      }
      const count = result?.count ?? result?.value?.count;
      if (!Number.isSafeInteger(count)) {
        throw new Error("MongoDB rate-limit counter returned an invalid result.");
      }
      return count <= max;
    },
    connect: connectMongo,
    ping: pingMongo,
    close: closeMongo,
  };
}
