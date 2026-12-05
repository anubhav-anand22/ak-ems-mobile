import { File } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { insertTransactions } from "@/db";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { KVStoreKeyVals } from "./parseInvoicePDF";
import { getDocumentAsync } from "expo-document-picker";
import { log } from "./log";
import ReactiveKVStore from "./reactiveKV";
import { parseImportPayload } from "./importDataUtils";

export interface ImportDataResult {
  success: boolean;
  canceled?: boolean;
  importedCount: number;
  failedCount: number;
  settingsImported: boolean;
  error?: string;
}

async function readPickedJsonFile(uri: string): Promise<string> {
  try {
    const file = new File(uri);
    return await file.text();
  } catch (primaryErr) {
    log.info("File.text() fallback to legacy readAsStringAsync:", primaryErr);
    return await LegacyFileSystem.readAsStringAsync(uri, {
      encoding: LegacyFileSystem.EncodingType.UTF8,
    });
  }
}

export async function importData(): Promise<ImportDataResult> {
  try {
    const result = await getDocumentAsync({
      type: [
        "application/json",
        "text/plain",
        "application/octet-stream",
        "*/*",
      ],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled) {
      return {
        success: false,
        canceled: true,
        importedCount: 0,
        failedCount: 0,
        settingsImported: false,
      };
    }

    const asset = result?.assets?.[0];
    const uri = asset?.uri;

    if (!uri) {
      return {
        success: false,
        importedCount: 0,
        failedCount: 0,
        settingsImported: false,
        error: "No file selected",
      };
    }

    const content = await readPickedJsonFile(uri);
    const { transactions, settings } = parseImportPayload(content);

    let importedCount = 0;
    let failedCount = 0;

    if (transactions.length > 0) {
      const insertRes = await insertTransactions(transactions);
      importedCount = insertRes.insertedCount;
      failedCount = insertRes.failedCount;
    }

    let settingsImported = false;

    if (settings.grokApiKey) {
      await AsyncStorage.setItem(
        KVStoreKeyVals.GROK_API_KEY.key,
        settings.grokApiKey,
      );
      settingsImported = true;
    }

    if (settings.parseMode) {
      await AsyncStorage.setItem(
        KVStoreKeyVals.PARSE_MODE.key,
        settings.parseMode,
      );
      settingsImported = true;
    }

    if (settings.sendTxSmsContacts) {
      await AsyncStorage.setItem(
        KVStoreKeyVals.SEND_TX_SMS_CONTACTS.key,
        settings.sendTxSmsContacts,
      );
      settingsImported = true;
    }

    if (settings.sendTxSmsContactsEnabled) {
      await AsyncStorage.setItem(
        KVStoreKeyVals.SEND_TX_SMS_CONTACTS_ENABLED.key,
        settings.sendTxSmsContactsEnabled,
      );
      settingsImported = true;
    }

    if (settings.tags !== undefined) {
      await AsyncStorage.setItem(
        "tags",
        typeof settings.tags === "string"
          ? settings.tags
          : JSON.stringify(settings.tags),
      );
      try {
        const parsedTags =
          typeof settings.tags === "string"
            ? JSON.parse(settings.tags)
            : settings.tags;
        if (Array.isArray(parsedTags)) {
          ReactiveKVStore.useReactiveKVStore.getState().addTags(parsedTags);
        }
      } catch (err) {
        log.error("Failed to parse tags during import", err);
      }
      settingsImported = true;
    }

    return {
      success: importedCount > 0 || settingsImported,
      importedCount,
      failedCount,
      settingsImported,
      error:
        importedCount === 0 && !settingsImported
          ? failedCount > 0
            ? `Failed to import ${failedCount} transaction(s)`
            : "No transactions or settings found in the selected JSON file"
          : undefined,
    };
  } catch (e: any) {
    log.error("JSON import failed:", e);
    return {
      success: false,
      importedCount: 0,
      failedCount: 0,
      settingsImported: false,
      error: e?.message || "Failed to import JSON file",
    };
  }
}
