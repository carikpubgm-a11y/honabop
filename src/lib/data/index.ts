import type { Repository } from "@/lib/contracts";
import { createDemoRepository } from "./demo";

let repository: Repository | undefined;

/** Call it in the browser, from an effect or an event handler. */
export function getRepository(): Repository {
  repository ??= createDemoRepository(() => window.localStorage);
  return repository;
}
