import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../../db/index.js";
import { ChunkInsert, chunks, pages } from "../../../db/schema.js";

const getAllChunks = async (ownerId: string, pageId: string) =>
  db
    .select()
    .from(chunks)
    .where(and(eq(chunks.ownerId, ownerId), eq(chunks.pageId, pageId)));

const getCurrentByIds = async (ownerId: string, ids: string[]) => {
  if (ids.length === 0) return [];

  return db
    .select({ text: chunks.text })
    .from(chunks)
    .innerJoin(pages, eq(chunks.pageId, pages.id))
    .where(
      and(
        inArray(chunks.id, ids),
        eq(chunks.ownerId, ownerId),
        eq(chunks.contentHash, pages.lastIndexedHash),
      ),
    );
};

const deleteChunks = async (ids: string[]) => {
  if (ids.length === 0) return;

  await db.delete(chunks).where(inArray(chunks.id, ids));
};

const createChunks = async (chunkRows: ChunkInsert[]) => {
  const [first, ...rest] = chunkRows.map((row) =>
    db.insert(chunks).values(row).onConflictDoNothing(),
  );
  if (first) await db.batch([first, ...rest]);
};

export const ChunksService = {
  getAll: getAllChunks,
  getCurrentByIds,
  createMany: createChunks,
  deleteAll: deleteChunks,
};
