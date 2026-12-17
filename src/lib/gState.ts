import { IconSource } from "react-native-paper/lib/typescript/components/Icon";
import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { APP_THEMES, AppThemeKey } from "@/constants/paperTheme";

export type SnackbarState = {
  visible: boolean;
  message: string;
  icon?: IconSource;
  onIconPress?: () => void;
  duration?: number;
  type?: "success" | "error" | "info" | "warning";
  action?:
    | {
        label: string;
        onPress: () => void;
        textColor?: string;
      }
    | "dismiss";
};

export type SnackbarInput = Omit<SnackbarState, "visible"> & {
  visible?: boolean;
};

export type ConfirmData = {
  id: string;
  title: string;
  body?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  confirmTxt?: string;
  cancelTxt?: string;
  aditionalBtns?: {
    txt: string;
    onPress: () => void;
    type: "DANGER" | "SUCCESS" | "DEFAULT";
    id: string;
  }[];
  inputBox?: {
    label?: string;
    validateFn?: (txt: string) => { isValid: boolean; errMsg?: string };
    acceptOnValidOnly?: boolean;
    keyboardType?: "default" | "numeric" | "email-address" | "phone-pad";
    onConfirm?: (txt: string) => void;
    inpControllFn?: (txt: string) => string;
  };
  confirmBtnType?: "DANGER" | "SUCCESS" | "DEFAULT";
};

export type QrCodeData = {
  url: string | null;
  appName: string | null;
  appVersion: string | null;
  appIconUrl: string | null;
};

export type DownloadedUpdate = {
  filename: string;
  publicUri: string;
  downloadedAt: Date;
} | null;

export type GlobalState = {
  title: string;
  setTitle: (newTitle: string) => void;
  addTagDialogShow: boolean;
  setAddTagDialogShow: (show: boolean) => void;
  snackbar: SnackbarState | null;
  setSnackbar: (snackbar: SnackbarInput | null) => void;
  dismissSnackbar: () => void;
  confirmDataArr: ConfirmData[];
  addConfirm: (obj: ConfirmData) => void;
  removeConfirm: (id: string) => void;
  popConfirm: () => void;
  qrCodeData: QrCodeData | null;
  setQrCodeData: (data: QrCodeData | null) => void;
  downloadedUpdate: DownloadedUpdate;
  setDownloadedUpdate: (update: DownloadedUpdate) => void;
  appThemeKey: AppThemeKey;
  setAppThemeKey: (key: AppThemeKey) => void;
  initAppTheme: () => Promise<void>;
};

export const useGlobalState = create<GlobalState>((set) => ({
  title: "",
  setTitle: (newTitle: string) => set({ title: newTitle }),
  addTagDialogShow: false,
  setAddTagDialogShow: (show: boolean) => set({ addTagDialogShow: show }),
  snackbar: null,
  setSnackbar: (snackbar: SnackbarInput | null) =>
    set({ snackbar: { ...snackbar, visible: true } as SnackbarState | null }),
  dismissSnackbar: () => {
    set((state) => ({
      snackbar: state.snackbar ? { ...state.snackbar, visible: false } : null,
    }));
  },
  confirmDataArr: [],
  addConfirm: (obj) => {
    set((state) => ({
      confirmDataArr: [...state.confirmDataArr, obj],
    }));
  },
  removeConfirm: (id) => {
    set((s) => ({
      confirmDataArr: s.confirmDataArr.filter((e) => e.id !== id),
    }));
  },
  popConfirm: () => {
    set((s) => {
      const newConfirmDataArr = [...s.confirmDataArr];
      newConfirmDataArr.pop();
      return {
        confirmDataArr: newConfirmDataArr,
      };
    });
  },
  qrCodeData: null,
  setQrCodeData: (data: QrCodeData | null) => set({ qrCodeData: data }),
  downloadedUpdate: null,
  setDownloadedUpdate: (update: DownloadedUpdate) =>
    set({ downloadedUpdate: update }),
  appThemeKey: "indigo",
  setAppThemeKey: (key: AppThemeKey) => {
    set({ appThemeKey: key });
    AsyncStorage.setItem("appThemeKey", key).catch(() => {});
    const widgetIdx = APP_THEMES[key]?.widgetThemeIndex;
    if (typeof widgetIdx === "number") {
      AsyncStorage.setItem("widgetThemeIndex", String(widgetIdx)).catch(() => {});
    }
  },
  initAppTheme: async () => {
    try {
      const saved = await AsyncStorage.getItem("appThemeKey");
      if (saved && saved in APP_THEMES) {
        set({ appThemeKey: saved as AppThemeKey });
      }
    } catch {
      // ignore storage read errors
    }
  },
}));
