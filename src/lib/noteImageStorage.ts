export interface StorageAdapter {
  documentDirectory: string;
  getInfo(uri: string): Promise<{ exists: boolean }>;
  makeDirectory(uri: string): Promise<void>;
  readDirectory(uri: string): Promise<string[]>;
  deleteFile(uri: string): Promise<void>;
  moveFile(from: string, to: string): Promise<void>;
}

let customAdapter: StorageAdapter | null = null;
let customBaseDir: string | null = null;

export function setStorageAdapter(adapter: StorageAdapter | null) {
  customAdapter = adapter;
}

export function setCustomNoteImagesDir(dir: string | null) {
  customBaseDir = dir;
}

let expoFileSystem: any = null;

function getExpoFileSystem() {
  if (!expoFileSystem) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      expoFileSystem = require("expo-file-system/legacy");
    } catch {
      expoFileSystem = {
        documentDirectory: "",
        getInfoAsync: async () => ({ exists: false }),
        makeDirectoryAsync: async () => {},
        readDirectoryAsync: async () => [],
        deleteAsync: async () => {},
        moveAsync: async () => {},
      };
    }
  }
  return expoFileSystem;
}

const defaultExpoAdapter: StorageAdapter = {
  get documentDirectory() {
    return getExpoFileSystem().documentDirectory || "";
  },
  async getInfo(uri: string) {
    return await getExpoFileSystem().getInfoAsync(uri);
  },
  async makeDirectory(uri: string) {
    await getExpoFileSystem().makeDirectoryAsync(uri, { intermediates: true });
  },
  async readDirectory(uri: string) {
    return await getExpoFileSystem().readDirectoryAsync(uri);
  },
  async deleteFile(uri: string) {
    await getExpoFileSystem().deleteAsync(uri, { idempotent: true });
  },
  async moveFile(from: string, to: string) {
    await getExpoFileSystem().moveAsync({ from, to });
  },
};

function getAdapter(): StorageAdapter {
  return customAdapter || defaultExpoAdapter;
}

export function getNoteImagesDirectory(): string {
  if (customBaseDir) return customBaseDir;
  const adapter = getAdapter();
  const docDir = adapter.documentDirectory || "";
  const base = docDir.endsWith("/") ? docDir : `${docDir}/`;
  return `${base}note_images/`;
}

export function getNoteImageUri(filename: string): string {
  if (!filename) return "";
  if (
    filename.startsWith("file://") ||
    filename.startsWith("content://") ||
    filename.startsWith("http://") ||
    filename.startsWith("https://")
  ) {
    return filename;
  }
  return `${getNoteImagesDirectory()}${filename}`;
}

export async function ensureNoteImageDirectory(): Promise<string> {
  const dir = getNoteImagesDirectory();
  try {
    const adapter = getAdapter();
    const info = await adapter.getInfo(dir);
    if (!info.exists) {
      await adapter.makeDirectory(dir);
    }
  } catch (e) {
    console.warn("Could not ensure note images directory:", e);
  }
  return dir;
}

export async function saveImageAsWebP(sourceUri: string): Promise<string> {
  const adapter = getAdapter();
  await ensureNoteImageDirectory();
  const dir = getNoteImagesDirectory();

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { manipulateAsync, SaveFormat } = require("expo-image-manipulator");

  // Compress to WebP at 80% quality (0.8)
  const manipulated = await manipulateAsync(sourceUri, [], {
    format: SaveFormat.WEBP,
    compress: 0.8,
  });

  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 9);
  const filename = `note_${timestamp}_${randomStr}.webp`;
  const destUri = `${dir}${filename}`;

  // Move manipulated WebP into app-private note_images/
  await adapter.moveFile(manipulated.uri, destUri);

  // Clean up temporary cache file if still existing and distinct
  if (sourceUri && sourceUri !== manipulated.uri) {
    try {
      const srcInfo = await adapter.getInfo(sourceUri);
      if (srcInfo.exists) {
        await adapter.deleteFile(sourceUri);
      }
    } catch {
      // Ignore cache cleanup failures
    }
  }

  return filename;
}

export async function saveBase64ImageAsWebP(
  dataUrlOrBase64: string,
): Promise<string> {
  const base64Payload = dataUrlOrBase64.replace(
    /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
    "",
  );
  const fs = getExpoFileSystem();
  const cacheBase = fs.cacheDirectory || fs.documentDirectory || "";
  const normalizedBase = cacheBase.endsWith("/") ? cacheBase : `${cacheBase}/`;
  const tempUri = `${normalizedBase}pdf_page_${Date.now()}_${Math.random()
    .toString(36)
    .substring(2, 9)}.jpg`;

  await fs.writeAsStringAsync(tempUri, base64Payload, {
    encoding: fs.EncodingType?.Base64 || "base64",
  });

  return await saveImageAsWebP(tempUri);
}

export async function deleteNoteImage(filename: string): Promise<void> {
  if (!filename) return;
  try {
    const adapter = getAdapter();
    const fileUri = getNoteImageUri(filename);
    const info = await adapter.getInfo(fileUri);
    if (info.exists) {
      await adapter.deleteFile(fileUri);
    }
  } catch (error) {
    // Idempotent and resilient - do not throw
    console.warn(`Failed to delete note image ${filename}:`, error);
  }
}

export async function deleteNoteImages(filenames: string[]): Promise<void> {
  if (!filenames || filenames.length === 0) return;
  await Promise.allSettled(filenames.map((f) => deleteNoteImage(f)));
}

export async function cleanupOrphanNoteImages(
  referencedFiles?: string[],
): Promise<{ deletedCount: number; totalScanned: number }> {
  try {
    const adapter = getAdapter();
    const dir = getNoteImagesDirectory();
    const info = await adapter.getInfo(dir);
    if (!info.exists) {
      return { deletedCount: 0, totalScanned: 0 };
    }

    const files = await adapter.readDirectory(dir);

    let validReferences = referencedFiles;
    if (!validReferences) {
      // Lazy-load DAL to prevent circular import issues
      const { getAllReferencedNoteImages } = await import("@/db");
      validReferences = await getAllReferencedNoteImages();
    }

    const refSet = new Set(validReferences.map((r) => r.trim()));

    let deletedCount = 0;
    for (const file of files) {
      if (!refSet.has(file)) {
        try {
          await adapter.deleteFile(`${dir}${file}`);
          deletedCount++;
        } catch (e) {
          console.warn(`Failed to delete orphaned file ${file}:`, e);
        }
      }
    }

    return { deletedCount, totalScanned: files.length };
  } catch (error) {
    console.error("Error cleaning up orphan note images:", error);
    return { deletedCount: 0, totalScanned: 0 };
  }
}
