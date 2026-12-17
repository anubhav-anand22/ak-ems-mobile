import { resolvePdfIntentRedirect } from "@/lib/pdfParser/shareIntentUtils";

export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}): string {
  return resolvePdfIntentRedirect(path);
}
