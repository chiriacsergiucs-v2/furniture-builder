// ADR-326: the sheet layout of every board, one board at a time with a pause between them, as there is no worker on the
// phone. `nest` keeps its own attempt bound, so the layout is the web app's. No screen code.
import { nest, type NestJob, type NestResult } from '@furniture-builder/core/nesting';

export async function nestAll(jobs: NestJob[]): Promise<NestResult[]> {
  const results: NestResult[] = [];
  for (const job of jobs) {
    await new Promise((done) => setTimeout(done, 0));
    results.push(nest(job));
  }
  return results;
}
