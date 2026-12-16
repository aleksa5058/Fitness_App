import { DecodeUTF8 } from "fflate";
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import { isAvailableAsync, shareAsync } from "expo-sharing";

type Contents = string | Uint8Array;
export type Destination = "save" | "share";
const maxAge = 24 * 60 * 60 * 1000;
const staging = () => new Directory(Paths.cache, "fitness-exports");

export function cleanStagedExports(now = Date.now()) {
  try {
    const folder = staging();
    if (!folder.exists) return;
    for (const entry of folder.list()) {
      if (
        !(entry instanceof File) ||
        !/^fitness-(stats|backup)-[\dT-]+\.(zip|json)$/.test(entry.name)
      )
        continue;
      const modified = entry.modificationTime;
      if (modified && now - modified > maxAge) entry.delete();
    }
  } catch {
    // A provider or the OS may clean this cache concurrently.
  }
}

export function fileStamp(now: Date) {
  return now.toISOString().replace(/[.:Z]/g, "-");
}

async function write(file: File, contents: Contents) {
  try {
    await file.write(contents);
  } catch (error) {
    try {
      if (file.exists) file.delete();
    } catch {
      /* Best-effort cleanup of this new file. */
    }
    throw error;
  }
}

export async function deliverFile(
  name: string,
  mime: string,
  contents: Contents,
  destination: Destination,
) {
  cleanStagedExports();
  if (destination === "save") {
    let folder;
    try {
      folder = await Directory.pickDirectoryAsync();
    } catch (error) {
      if (error instanceof Error && /cancel/i.test(error.message)) return "";
      throw error;
    }
    const file = folder.createFile(name, mime);
    await write(file, contents);
    return "Saved " + file.name;
  }
  if (!(await isAvailableAsync()))
    throw Error("Sharing is unavailable. Use Save to folder.");
  const folder = staging();
  folder.create({ idempotent: true });
  const file = new File(folder, name);
  file.create();
  await write(file, contents);
  try {
    await shareAsync(file.uri, {
      mimeType: mime,
      dialogTitle: "Fitness Tracker",
    });
  } catch (error) {
    try {
      file.delete();
    } catch {
      /* The cache is cleaned on the next launch. */
    }
    throw error;
  }
  return "Share sheet closed. Use Save to folder to keep a local copy.";
}

export async function pickJsonText(limit: number) {
  const result = await getDocumentAsync({
    type: "*/*",
    copyToCacheDirectory: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset.name.toLowerCase().endsWith(".json"))
    throw Error("Choose a .json file.");
  const oversize =
    "Choose a nonempty JSON file up to " + limit / (1024 * 1024) + " MiB.";
  if ((asset.size ?? 0) > limit) throw Error(oversize);

  const file = new File(asset.uri);
  const handle = file.open(FileMode.ReadOnly);
  try {
    const chunks: string[] = [];
    const decoder = new DecodeUTF8((text) => chunks.push(text));
    let size = 0;
    while (true) {
      const bytes = await handle.readBytes(
        Math.min(64 * 1024, limit + 1 - size),
      );
      size += bytes.length;
      if (size > limit) throw Error(oversize);
      if (!bytes.length) {
        decoder.push(bytes, true);
        break;
      }
      decoder.push(bytes);
    }
    if (!size) throw Error(oversize);
    return { name: asset.name, text: chunks.join("").replace(/^\uFEFF/, "") };
  } finally {
    handle.close();
  }
}
