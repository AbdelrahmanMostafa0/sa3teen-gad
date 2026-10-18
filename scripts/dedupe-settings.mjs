// Removes duplicate settings documents (several per userId/guestId) created by
// a get-or-create race, keeping the most recently updated one. Required before
// the unique indexes on settings can be built.
//
//   npm run migrate:dedupe-settings            # dry run
//   npm run migrate:dedupe-settings -- --apply # delete duplicates
import mongoose from "mongoose";

const apply = process.argv.includes("--apply");
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");

await mongoose.connect(uri, { dbName: process.env.MONGODB_DB ?? "sa3teen-gad" });
const settings = mongoose.connection.collection("settings");

let removed = 0;
for (const field of ["userId", "guestId"]) {
  const groups = settings.aggregate([
    { $match: { [field]: { $type: "string" } } },
    { $sort: { updatedAt: -1, _id: -1 } },
    { $group: { _id: `$${field}`, ids: { $push: "$_id" }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  for await (const group of groups) {
    const [keep, ...extra] = group.ids;
    console.log(`${field}=${group._id}: keeping ${keep}, removing ${extra.length}`);
    if (apply) await settings.deleteMany({ _id: { $in: extra } });
    removed += extra.length;
  }
}

console.log(apply ? `Removed ${removed} duplicates.` : `Dry run: ${removed} duplicates would be removed. Re-run with --apply.`);
await mongoose.disconnect();
