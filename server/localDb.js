import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcrypt";

function dbFilePath() {
  return process.env.LOCAL_DB_PATH || path.join(process.cwd(), "data", "local-db.json");
}

function emptyDb() {
  const now = new Date().toISOString();
  const demoId = "11111111-1111-4111-8111-111111111111";
  let reviews = [];
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), "reviews.json"), "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) reviews = parsed;
  } catch {
    reviews = [];
  }

  return {
    admins: [
      {
        id: "admin-local",
        email: "melhadiya10@gmail.com",
        password_hash: bcrypt.hashSync("menunova123", 10),
        updated_at: now,
      },
    ],
    password_resets: [],
    restaurants: [
      {
        id: demoId,
        name: "Addis Burger House",
        owner: "Demo Owner",
        email: "owner@menunova.local",
        phone: "+251911000000",
        address: "Bole, Addis Ababa",
        password: bcrypt.hashSync("owner1234", 10),
        pin: bcrypt.hashSync("1234", 12),
        is_premium: true,
        service_mode: "waiter",
        status: "active",
        created_at: now,
        updated_at: now,
      },
    ],
    menus: [
      {
        restaurant_id: demoId,
        foods: [
          { id: "food-burger", name: "Cheese Burger", price: 350, description: "Beef patty with cheese", category: "Mains" },
          { id: "food-juice", name: "Fresh Mango Juice", price: 90, description: "Freshly squeezed mango", category: "Drinks" },
        ],
        updated_at: now,
      },
    ],
    orders_new: [],
    payment_records: [],
    commission_records: [],
    reset_requests: [],
    reviews,
    tables: [],
    staff: [],
    kitchen: [],
    inventory: [],
    campaigns: [],
    waiter_calls: [],
    attendance_records: [],
  };
}

function load() {
  try {
    const db = JSON.parse(fs.readFileSync(dbFilePath(), "utf8"));
    if (!Array.isArray(db.payment_records)) db.payment_records = [];
    if (!Array.isArray(db.commission_records)) db.commission_records = [];
    return db;
  } catch {
    const db = emptyDb();
    save(db);
    return db;
  }
}

function save(db) {
  const file = dbFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
}

function pick(row, columns) {
  if (!columns || columns.includes("*")) return { ...row };
  const out = {};
  for (const column of columns) {
    if (column in row) out[column] = row[column];
  }
  return out;
}

class Query {
  constructor(table) {
    this.table = table;
    this.filters = [];
    this.columns = null;
    this.sort = null;
    this.queryCollation = null;
    this.operation = "select";
    this.payload = null;
    this.conflict = null;
  }

  select(columns) {
    if (typeof columns === "string" && columns.trim()) {
      this.columns = columns.split(",").map((column) => column.trim()).filter(Boolean);
    }
    return this;
  }

  eq(column, value) {
    this.filters.push([column, value, false]);
    return this;
  }

  is(column, value) {
    this.filters.push([column, value, true]);
    return this;
  }

  collation(options) {
    this.queryCollation = options;
    return this;
  }

  order(column, options = {}) {
    this.sort = { column, ascending: options.ascending !== false };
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

  matches(row) {
    return this.filters.every(([column, value, isFilter]) => {
      const actualValue = column.split(".").reduce((current, part) => current?.[part], row);
      if (isFilter) {
        return actualValue === value || (value === null && actualValue === undefined);
      }
      const actual = String(actualValue);
      const expected = String(value);
      if (this.queryCollation?.strength <= 2) {
        return actual.localeCompare(expected, this.queryCollation.locale, { sensitivity: "accent" }) === 0;
      }
      return actual === expected;
    });
  }

  async exec() {
    const db = load();
    if (!Array.isArray(db[this.table])) db[this.table] = [];
    let rows = db[this.table].filter((row) => this.matches(row));

    if (this.sort) {
      const { column, ascending } = this.sort;
      rows = [...rows].sort((a, b) => {
        const left = a?.[column] ?? "";
        const right = b?.[column] ?? "";
        if (left === right) return 0;
        return (left > right ? 1 : -1) * (ascending ? 1 : -1);
      });
    }

    try {
      if (this.operation === "select") {
        const data = rows.map((row) => pick(row, this.columns));
        return pack(data, this.mode);
      }

      if (this.operation === "insert") {
        const row = {
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
          ...this.payload,
        };
        if (row._id != null && db[this.table].some((existing) => String(existing._id) === String(row._id))) {
          return { data: null, error: { message: "Duplicate _id.", code: 11000 } };
        }
        db[this.table].push(row);
        save(db);
        return pack([pick(row, this.columns)], this.mode);
      }

      if (this.operation === "update") {
        if (this.mode === "single" && rows.length !== 1) {
          return { data: null, error: { message: "No matching row.", code: "PGRST116" } };
        }
        const updated = [];
        db[this.table] = db[this.table].map((row) => {
          if (!this.matches(row)) return row;
          const next = { ...row, ...this.payload };
          updated.push(next);
          return next;
        });
        save(db);
        return pack(updated.map((row) => pick(row, this.columns)), this.mode);
      }

      if (this.operation === "upsert") {
        const keys = this.conflict.split(",").map((key) => key.trim()).filter(Boolean);
        const index = db[this.table].findIndex(
          (row) => keys.every((key) => String(row?.[key]) === String(this.payload?.[key]))
        );
        if (index >= 0) db[this.table][index] = { ...db[this.table][index], ...this.payload };
        else db[this.table].push({ id: crypto.randomUUID(), ...this.payload });
        save(db);
        return { data: null, error: null };
      }

      if (this.operation === "delete") {
        db[this.table] = db[this.table].filter((row) => !this.matches(row));
        save(db);
        return { data: null, error: null };
      }

      return { data: null, error: { message: "Unsupported operation." } };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  }
}

function pack(rows, mode) {
  if (mode === "maybe") return { data: rows[0] || null, error: null };
  if (mode === "single") {
    if (!rows[0]) return { data: null, error: { message: "No matching row.", code: "PGRST116" } };
    return { data: rows[0], error: null };
  }
  return { data: rows, error: null };
}

export function createLocalDb() {
  load();
  return {
    from(table) {
      return new Query(table);
    },
  };
}
