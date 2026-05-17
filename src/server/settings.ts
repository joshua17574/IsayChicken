import { DEFAULT_BRANCH_ID, getActiveBranchId } from "@/lib/branch";
import { dbConnect } from "@/lib/mongodb";
import { serializeSettings } from "@/lib/serializers";
import Settings, { type SettingsDoc } from "@/models/Settings";
import type { SerializedSettings } from "@/types";

/**
 * One-time backfill: an older release stored a single global Settings doc
 * with no `branchId`. Adopt it as the main branch's settings so it isn't
 * orphaned when we start filtering by `branchId`.
 */
async function adoptLegacyGlobalSettings() {
  await Settings.updateMany(
    { branchId: { $exists: false } },
    { $set: { branchId: DEFAULT_BRANCH_ID } },
  );
}

export async function getSettings(): Promise<SerializedSettings> {
  await dbConnect();
  await adoptLegacyGlobalSettings();
  const branchId = await getActiveBranchId();

  let doc = await Settings.findOne({ branchId }).lean<SettingsDoc>();
  if (!doc) {
    await Settings.create({ branchId });
    doc = await Settings.findOne({ branchId }).lean<SettingsDoc>();
  }
  if (!doc) throw new Error("Settings could not be initialized");
  return serializeSettings(doc);
}
