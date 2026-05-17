import fs from "node:fs/promises";
import path from "node:path";

import "dotenv/config";
import mongoose from "mongoose";
import type { AnyBulkWriteOperation } from "mongodb";

import { legacyDecimalToCentavos } from "../src/lib/money";
import { dbConnect } from "../src/lib/mongodb";

type MoneyPath = {
  path: string;
  array?: string;
};

type CollectionPlan = {
  name: string;
  fields: MoneyPath[];
};

type DocumentRecord = Record<string, unknown> & { _id: unknown };

type Change = {
  collection: string;
  id: string;
  field: string;
  from: number;
  to: number;
};

const plans: CollectionPlan[] = [
  {
    name: "products",
    fields: [{ path: "price" }, { path: "cost" }],
  },
  {
    name: "customers",
    fields: [{ path: "totalSpent" }],
  },
  {
    name: "orders",
    fields: [
      { path: "amountReceived" },
      { path: "change" },
      { path: "subtotal" },
      { path: "discount" },
      { path: "tax" },
      { path: "total" },
      { array: "items", path: "price" },
      { array: "items", path: "cost" },
      { array: "items", path: "discount" },
      { array: "items", path: "subtotal" },
      { array: "splitPayments", path: "amount" },
    ],
  },
  {
    name: "payments",
    fields: [{ path: "amount" }],
  },
  {
    name: "purchasebatches",
    fields: [
      { path: "totalAmount" },
      { array: "items", path: "unitPrice" },
      { array: "items", path: "subtotal" },
    ],
  },
  {
    name: "deliveries",
    fields: [{ path: "totalAmount" }],
  },
  {
    name: "sales",
    fields: [
      { path: "subtotal" },
      { path: "discount" },
      { path: "total" },
      { array: "items", path: "price" },
      { array: "items", path: "lineTotal" },
    ],
  },
  {
    name: "customerpayments",
    fields: [{ path: "amount" }],
  },
  {
    name: "expensebodegas",
    fields: [{ path: "amount" }],
  },
];

function usage() {
  return [
    "Usage: pnpm tsx scripts/migrate-money-to-centavos.ts [--dry-run] [--convert-integers]",
    "",
    "Converts legacy peso-decimal money values to integer centavos.",
    "By default, only non-integer money values are converted because integer pesos",
    "cannot be distinguished from already-migrated centavos. Use --convert-integers",
    "only on a verified legacy database backup.",
  ].join("\n");
}

function shouldConvert(value: number, convertIntegers: boolean) {
  if (!Number.isFinite(value) || value < 0) return false;
  return convertIntegers || !Number.isInteger(value);
}

function convertValue(value: number) {
  return legacyDecimalToCentavos(value);
}

function pushChange(
  changes: Change[],
  collection: string,
  id: unknown,
  field: string,
  from: number,
  to: number,
) {
  changes.push({ collection, id: String(id), field, from, to });
}

function patchDocument(
  doc: DocumentRecord,
  plan: CollectionPlan,
  convertIntegers: boolean,
) {
  const $set: Record<string, number> = {};
  const changes: Change[] = [];

  for (const field of plan.fields) {
    if (field.array) {
      const rows = doc[field.array];
      if (!Array.isArray(rows)) continue;
      rows.forEach((row, index) => {
        if (!row || typeof row !== "object") return;
        const value = (row as Record<string, unknown>)[field.path];
        if (typeof value !== "number" || !shouldConvert(value, convertIntegers)) {
          return;
        }
        const next = convertValue(value);
        const dotted = `${field.array}.${index}.${field.path}`;
        $set[dotted] = next;
        pushChange(changes, plan.name, doc._id, dotted, value, next);
      });
      continue;
    }

    const value = doc[field.path];
    if (typeof value !== "number" || !shouldConvert(value, convertIntegers)) {
      continue;
    }
    const next = convertValue(value);
    $set[field.path] = next;
    pushChange(changes, plan.name, doc._id, field.path, value, next);
  }

  return { $set, changes };
}

async function backupCollection(name: string, docs: DocumentRecord[]) {
  const backupDir = path.join(process.cwd(), "backups", "money-centavos");
  await fs.mkdir(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filePath = path.join(backupDir, `${stamp}-${name}.json`);
  await fs.writeFile(filePath, JSON.stringify(docs, null, 2));
  return filePath;
}

async function migrateCollection(
  plan: CollectionPlan,
  options: { dryRun: boolean; convertIntegers: boolean },
) {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connection is not ready");
  const collection = db.collection<DocumentRecord>(plan.name);
  const docs = await collection.find({}).toArray();
  const backupPath = await backupCollection(plan.name, docs);
  const operations: AnyBulkWriteOperation<DocumentRecord>[] = [];
  const changes: Change[] = [];

  for (const doc of docs) {
    const patch = patchDocument(doc, plan, options.convertIntegers);
    if (Object.keys(patch.$set).length === 0) continue;
    changes.push(...patch.changes);
    operations.push({
      updateOne: {
        filter: { _id: doc._id },
        update: { $set: patch.$set },
      },
    });
  }

  if (!options.dryRun && operations.length > 0) {
    await collection.bulkWrite(operations, { ordered: false });
  }

  return { backupPath, changes, operations: operations.length };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--help") || args.has("-h")) {
    console.log(usage());
    return;
  }

  const dryRun = args.has("--dry-run");
  const convertIntegers = args.has("--convert-integers");
  const unknownArgs = [...args].filter(
    (arg) => !["--dry-run", "--convert-integers"].includes(arg),
  );
  if (unknownArgs.length > 0) {
    throw new Error(`Unknown arguments: ${unknownArgs.join(", ")}\n${usage()}`);
  }

  await dbConnect();

  const results = [];
  for (const plan of plans) {
    results.push(await migrateCollection(plan, { dryRun, convertIntegers }));
  }

  const allChanges = results.flatMap((result) => result.changes);
  console.log(
    JSON.stringify(
      {
        dryRun,
        convertIntegers,
        changedFields: allChanges.length,
        changedDocuments: results.reduce((sum, result) => sum + result.operations, 0),
        backups: results.map((result) => result.backupPath),
        changes: allChanges,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
