export interface ShareIntentFileLike {
  path?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
}

export interface ShareIntentLike {
  files?: ShareIntentFileLike[] | null;
}

/**
 * Normalizes a local PDF path or content URI into a readable URI for Expo FileSystem.
 */
export function normalizePdfFileUri(rawUri: string): string {
  const trimmed = rawUri.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("file://") ||
    trimmed.startsWith("content://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `file://${trimmed}`;
  }
  return trimmed;
}

/**
 * Extracts the first PDF file path from an expo-share-intent payload,
 * handling both explicit `application/pdf` MIME types and `.pdf` filenames/paths
 * when Android senders omit or generalize the MIME type.
 */
export function extractSharedPdfPath(
  shareIntent?: ShareIntentLike | null,
): string | null {
  const files = shareIntent?.files;
  if (!Array.isArray(files) || files.length === 0) {
    return null;
  }

  for (const file of files) {
    if (!file || !file.path) continue;
    const mime = (file.mimeType || "").toLowerCase().trim();
    const fileName = (file.fileName || "").toLowerCase().trim();
    const pathLower = file.path.toLowerCase().trim();

    const isPdf =
      mime === "application/pdf" ||
      mime.endsWith("/pdf") ||
      fileName.endsWith(".pdf") ||
      pathLower.endsWith(".pdf") ||
      pathLower.includes(".pdf?");

    if (isPdf) {
      return file.path;
    }
  }

  return null;
}
