import {
  WorkflowEntrypoint,
  WorkflowStep,
  WorkflowEvent,
} from "cloudflare:workers";
import { AppEnv } from "../../shared/types/hono";

type Params = {
  text: string;
};

export class RAGWorkflow extends WorkflowEntrypoint<AppEnv, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    await step.do("example step", async () => {
      console.log("Hello World!");
    });
  }
}


