import { dbConnect } from "@/lib/mongodb";
import { serializeSettings } from "@/lib/serializers";
import Settings from "@/models/Settings";
import type { SerializedSettings } from "@/types";

export async function getSettings(): Promise<SerializedSettings> {
  await dbConnect();
  let doc = await Settings.findOne();
  if (!doc) doc = await Settings.create({});
  return serializeSettings(doc);
}
