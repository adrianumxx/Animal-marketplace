import { ListingDocument, StoredFile } from "@/lib/models";
import { getStore } from "@/lib/db/store";
import { fileKind, fileUrl, splitBytes } from "@/lib/file-rules";

/** A row in the database can hold about 2 MB, so a file is kept in several parts. */
export const FILE_PARTS_TABLE = "CREATE TABLE IF NOT EXISTS file_parts (file_id TEXT NOT NULL, part INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (file_id, part))";
const MAX_FILES_PER_PERSON = 300;

/** An expected refusal, with the HTTP status the API should answer. */
export class FileError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "FileError";
    this.status = status;
  }
}

interface NewFile { ownerId: string; purpose: "photo" | "document"; bytes: Uint8Array }

/** The content decides the type, not the name or what the browser says. */
export async function saveFile({ ownerId, purpose, bytes }: NewFile): Promise<{ url: string; mimeType: string }> {
  const mimeType = fileKind(bytes);
  if (!mimeType || (purpose === "photo" && !mimeType.startsWith("image/"))) throw new FileError("Unsupported file type", 400);
  if ((await StoredFile.countDocuments({ owner_id: ownerId })) >= MAX_FILES_PER_PERSON) throw new FileError("You have reached the maximum number of files", 409);
  const file = await StoredFile.create({ owner_id: ownerId, purpose, mime_type: mimeType, size: bytes.length });
  const store = getStore();
  store.transaction(() => splitBytes(bytes).forEach((data, part) => store.all("INSERT INTO file_parts (file_id, part, data) VALUES (?, ?, ?)", [file._id, part, data])));
  return { url: fileUrl(file._id), mimeType };
}

interface Viewer { userId: string; role: string }

/** Photos are public. A document is private until an admin approves it. */
export async function openFile(id: string, viewer: () => Promise<Viewer | null>): Promise<{ body: Blob; mimeType: string; isPublic: boolean } | null> {
  const file = await StoredFile.findById(id).lean();
  if (!file) return null;
  const isPublic = file.purpose === "photo";
  if (!isPublic && !(await ListingDocument.exists({ url: fileUrl(id), verified: true }))) {
    const user = await viewer();
    if (!user || (user.role !== "admin" && user.userId !== file.owner_id)) return null;
  }
  const parts = getStore().all("SELECT data FROM file_parts WHERE file_id = ? ORDER BY part", [file._id]).map((row) => row.data as ArrayBuffer);
  return { body: new Blob(parts), mimeType: file.mime_type, isPublic };
}

export async function deleteFilesOf(ownerId: string): Promise<void> {
  const ids = (await StoredFile.find({ owner_id: ownerId }).select("_id").lean()).map((file) => file._id);
  getStore().all("DELETE FROM file_parts WHERE file_id IN (SELECT value FROM json_each(?))", [JSON.stringify(ids)]);
  await StoredFile.deleteMany({ owner_id: ownerId });
}
