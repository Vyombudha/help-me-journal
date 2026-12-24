import {
  WorkflowEntrypoint,
  WorkflowStep,
  WorkflowEvent,
} from "cloudflare:workers";
import { PagesService } from "../Pages/pages.service";
import { blocksToText } from "./helper";
import { createHash } from "node:crypto";
import { ChunksService } from "../Chunks";
import { MarkdownTextSplitter } from "@langchain/textsplitters";
import { AppEnv } from "../../shared/types/hono";
type Params = {
  pageId: string;
  userId: string;
};

export class RAGWorkflow extends WorkflowEntrypoint<
  CloudflareBindings,
  Params
> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    const env = this.env;
    const { userId, pageId } = event.payload;

    // 1. HASH the content;
    const doc = await step.do("hash", async () => {
      const page = await PagesService.get(userId, pageId);

      if (!page) return null;
      const text = blocksToText(page.content);
      const hash = createHash("sha256").update(text).digest("hex");
      return hash === page.lastIndexedHash ? null : { text, hash };
    });

    if (!doc) return;

    // 2. OLD CHUNK IDs

    const oldIds = await step.do("get old Ids", async () =>
      (await ChunksService.getAll(userId, pageId)).map((chunk) => chunk.id),
    );

    // 3. Parse and Split the content Block into string[]
    const parts = await step.do("split", async () => {
      const splitter = new MarkdownTextSplitter({
        chunkSize: 1000,
        chunkOverlap: 100,
      });
      const texts = await splitter.splitText(doc.text);
      return texts.map((text) => ({ id: crypto.randomUUID(), text }));
    });

    // 4. Store all Chunks
    await step.do("store", async () => {
      await ChunksService.createMany(
        parts.map((part) => ({
          ...part,
          pageId,
          ownerId: userId,
          contentHash: doc.hash,
        })),
      );
    });

    // 5. EMBED + INSERT
    for (let i = 0; i < parts.length; i += 10) {
      await step.do(`embed ${i}`, async () => {
        const batch = parts.slice(i, i + 10);

        const res = (await env.AI.run("@cf/baai/bge-base-en-v1.5", {
          text: batch.map((p) => p.text),
        })) as { data: number[][] };

        await env.VECTORIZE.upsert(
          batch.map((part, index) => ({
            id: part.id,
            values: res.data[index],
            namespace: userId,
            metadata: { pageId },
          })),
        );
      });
    }

    // 6. SAVE HASH
    await step.do("save hash", () =>
      PagesService.updateHash(userId, pageId, doc.hash),
    );

    // 7. DELETE OLD CHUNKS AND VECTORS
    await step.do("cleanup old chunks", async () => {
      if (oldIds.length === 0) return;

      // Remove old vectors from Vectorize
      await env.VECTORIZE.deleteByIds(oldIds);

      // Remove old chunk records from the database
      await ChunksService.deleteAll(userId, pageId, oldIds);
    });
  }
}
