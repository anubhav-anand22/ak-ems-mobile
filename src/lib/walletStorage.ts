import AsyncStorage from "@react-native-async-storage/async-storage";

const DEFAULT_WALLET_ID_KEY = "wallet_default_id";
const HIDDEN_HOME_WALLETS_KEY = "wallet_hidden_from_home_ids";

export async function getDefaultWalletId(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(DEFAULT_WALLET_ID_KEY);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function setDefaultWalletId(
  walletId: number | null,
): Promise<void> {
  if (walletId === null) {
    await AsyncStorage.removeItem(DEFAULT_WALLET_ID_KEY);
  } else {
    await AsyncStorage.setItem(DEFAULT_WALLET_ID_KEY, String(walletId));
  }
}

export async function getHiddenHomeWalletIds(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(HIDDEN_HOME_WALLETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .map((v) => Number(v))
          .filter((v) => Number.isInteger(v) && v > 0),
      ),
    );
  } catch {
    return [];
  }
}

export async function setHiddenHomeWalletIds(
  walletIds: number[],
): Promise<void> {
  const normalized = Array.from(
    new Set(
      walletIds.filter((v) => Number.isInteger(v) && v > 0),
    ),
  );
  if (normalized.length === 0) {
    await AsyncStorage.removeItem(HIDDEN_HOME_WALLETS_KEY);
  } else {
    await AsyncStorage.setItem(
      HIDDEN_HOME_WALLETS_KEY,
      JSON.stringify(normalized),
    );
  }
}
