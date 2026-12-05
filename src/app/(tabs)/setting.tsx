import { AutoLaunchSection } from "@/components/settings/AutoLaunchSection";
import { ExportTransactionsModal } from "@/components/ui/ExportTransactionsModal";
import { getAllTransactions } from "@/db";
import { widgetThemes } from "@/constants/widgetTheme";
import checkForUpdate from "@/lib/checkForUpdate";
import { exportData } from "@/lib/exportData";
import { useGlobalState } from "@/lib/gState";
import { getContact } from "@/lib/getContact";
import getLatestAppData from "@/lib/getLatestAppData";
import { getRandomStr } from "@/lib/getRandomStr";
import { importData } from "@/lib/importData";
import { log } from "@/lib/log";
import { cleanupOrphanNoteImages } from "@/lib/noteImageStorage";
import { openFileExplorer } from "@/lib/openFileExplorer";
import { KVStoreKeyVals } from "@/lib/parseInvoicePDF";
import { formatDownloadFallbackMessage } from "@/lib/updateUtils";
import updateWidget from "@/widget/updateWidget";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { openURL } from "expo-linking";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Dimensions,
  Pressable,
  RefreshControl,
  ScaledSize,
  ScrollView,
  View,
} from "react-native";
import {
  Appbar,
  Button,
  Card,
  DataTable,
  Icon,
  IconButton,
  Switch,
  Text,
  useTheme
} from "react-native-paper";
import { Dropdown } from "react-native-paper-dropdown";

const SettingsScreen = () => {
  const appVersion = Constants.expoConfig?.version;

  const appTheme = useTheme();
  const router = useRouter();

  const dim = Dimensions.get("window");
  const addConfirm = useGlobalState((s) => s.addConfirm);
  const setSnackbar = useGlobalState((s) => s.setSnackbar);

  const [grokApiKey, setGrokApiKey] = useState("");
  const [isGrokApiKeySaved, setIsGrokApiKeySaved] = useState(true);
  const [isGrokApiKeyShow, setIsGrokApiKeyShow] = useState(false);
  const [isGrokApiKeyValid, setIsGrokApiKeyValid] = useState(true);
  const [isGrokApiKeyChecking, setIsGrokApiKeyChecking] = useState(false);
  const [selectedContactToSendTxSMS, setSelectedContactToSendTxSMS] = useState<
    SmsSendContact[]
  >([]);
  const [isSendTxSMSContactsEnabled, setIsSendTxSMSContactsEnabled] =
    useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [isExportModalVisible, setIsExportModalVisible] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [isCleaningOrphanImages, setIsCleaningOrphanImages] = useState(false);
  const [selectedWidgetDataIndex, setSelectedWidgetDataIndex] =
    useState<number>(0);
  const [widgetDataSummaryTime, setWidgetDataSummaryTime] = useState<
    (typeof KVStoreKeyVals.WIDGET_DATA_SUMMARY_TIME.vals)[number]
  >(KVStoreKeyVals.WIDGET_DATA_SUMMARY_TIME.vals[0]);

  const [invoiceParseMode, setInvoiceParseMode] = useState<
    null | (typeof KVStoreKeyVals.PARSE_MODE.vals)[number]
  >(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      AsyncStorage.getItem(KVStoreKeyVals.GROK_API_KEY.key).then((value) => {
        if (value) setGrokApiKey(value);
        setIsGrokApiKeySaved(!!value);
      });
      AsyncStorage.getItem(KVStoreKeyVals.PARSE_MODE.key).then((value) => {
        if (value)
          setInvoiceParseMode(
            value as (typeof KVStoreKeyVals.PARSE_MODE.vals)[number],
          );
      });
      AsyncStorage.getItem(KVStoreKeyVals.SEND_TX_SMS_CONTACTS.key).then(
        (value) => {
          if (value) setSelectedContactToSendTxSMS(JSON.parse(value));
        },
      );
      AsyncStorage.getItem(
        KVStoreKeyVals.SEND_TX_SMS_CONTACTS_ENABLED.key,
      ).then((value) => {
        if (value) setIsSendTxSMSContactsEnabled(value === "true");
      });
      AsyncStorage.getItem(KVStoreKeyVals.WIDGET_THEME.key).then((value) => {
        if (value) setSelectedWidgetDataIndex(Number(value) ?? 0);
      });
      AsyncStorage.getItem(KVStoreKeyVals.WIDGET_DATA_SUMMARY_TIME.key).then(
        (value) => {
          if (value)
            setWidgetDataSummaryTime(
              value as (typeof KVStoreKeyVals.WIDGET_DATA_SUMMARY_TIME.vals)[number],
            );
        },
      );
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const setContactToSendTxSMS = async (args?: {
    removePhoneNumber?: string;
  }) => {
    let arr: {
      name: string;
      phone: string;
    }[] = [];
    if (args?.removePhoneNumber) {
      setSelectedContactToSendTxSMS((p) => {
        arr = [...p.filter((e) => e.phone !== args.removePhoneNumber)];
        AsyncStorage.setItem(
          KVStoreKeyVals.SEND_TX_SMS_CONTACTS.key,
          JSON.stringify(arr),
        );
        return arr;
      });
    } else {
      const contact = await getContact();
      if (!contact) return;
      const phoneNumber = contact.phoneNumber?.[0]?.number;
      if (!phoneNumber) return;
      setSelectedContactToSendTxSMS((p) => {
        arr = [...p.filter((e) => e.phone !== phoneNumber)];
        arr.push({ name: contact.fullName, phone: phoneNumber });
        AsyncStorage.setItem(
          KVStoreKeyVals.SEND_TX_SMS_CONTACTS.key,
          JSON.stringify(arr),
        );
        return arr;
      });
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title={`Settings (v${appVersion})`} />
      </Appbar.Header>
      <ScrollView
        // contentContainerStyle={{ flexGrow: 1 }}
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={loadData} />
        }
      >
        <View style={{ padding: 10, gap: 10, marginBottom: 100 }}>
          {/* <TextInput
            label={`Grok API Key${isGrokApiKeySaved ? " (saved)" : " (not saved)"}`}
            mode="outlined"
            value={grokApiKey}
            secureTextEntry={!isGrokApiKeyShow}
            onChangeText={(text) => {
              setGrokApiKey(text);
              setIsGrokApiKeySaved(false);
            }}

            onSubmitEditing={() => {
              const key = grokApiKey.trim().replace(/\n/g, "");
              if (!isGrokApiKeySaved) {
                setIsGrokApiKeyChecking(true);
                validateGrokApiKey(key)
                  .then((result) => {
                    console.log({ result });
                    if (result === null) return;
                    setIsGrokApiKeyValid(result);
                    setIsGrokApiKeyChecking(false);
                  })
                  .catch(() => {
                    setIsGrokApiKeyValid(false);
                  })
                  .finally(() => {
                    setIsGrokApiKeyChecking(false);
                  });
              }

              AsyncStorage.setItem(KVStoreKeyVals.GROK_API_KEY.key, key);

              setIsGrokApiKeySaved(true);
            }}
            right={
              <TextInput.Icon
                icon={isGrokApiKeyShow ? "eye" : "eye-off"}
                onPress={() => setIsGrokApiKeyShow(!isGrokApiKeyShow)}
                loading={isGrokApiKeyChecking}
              />
            }
            error={!isGrokApiKeyValid}
          />
          {isGrokApiKeyValid ? null : (
            <HelperText type="error" visible>
              Grok API Key is not valid
            </HelperText>
          )}
          <Dropdown
            hideMenuHeader
            mode="outlined"
            label="Invoice Parse Mode"
            value={invoiceParseMode as string}
            options={KVStoreKeyVals.PARSE_MODE.vals.map((e) => ({
              label: e,
              value: e,
            }))}
            onSelect={(value) => {
              setInvoiceParseMode(
                value as (typeof KVStoreKeyVals.PARSE_MODE.vals)[number],
              );
              AsyncStorage.setItem(
                KVStoreKeyVals.PARSE_MODE.key,
                value as string,
              );
            }}
          /> */}
          <Card disabled={!isSendTxSMSContactsEnabled}>
            <Card.Title
              title="Pick Contact to send transaction SMS"
              right={(p) => (
                <Switch
                  value={isSendTxSMSContactsEnabled}
                  onValueChange={(val) => {
                    setIsSendTxSMSContactsEnabled(val);
                    AsyncStorage.setItem(
                      KVStoreKeyVals.SEND_TX_SMS_CONTACTS_ENABLED.key,
                      val.toString(),
                    );
                  }}
                />
              )}
            />
            <Card.Content>
              <DataTable>
                <DataTable.Header>
                  <DataTable.Title style={{ flex: 2 }}>Name</DataTable.Title>
                  <DataTable.Title style={{ flex: 2 }}>Phone</DataTable.Title>
                  <DataTable.Title style={{ flex: 0 }}>Action</DataTable.Title>
                </DataTable.Header>

                {selectedContactToSendTxSMS.map((contact) => (
                  <DataTable.Row key={contact.phone + "contact_list"}>
                    <DataTable.Cell style={{ flex: 2 }}>
                      {contact.name}
                    </DataTable.Cell>
                    <DataTable.Cell style={{ flex: 2 }}>
                      {contact.phone}
                    </DataTable.Cell>
                    <DataTable.Cell style={{ flex: 0 }}>
                      <IconButton
                        icon="delete"
                        size={20}
                        onPress={() =>
                          setContactToSendTxSMS({
                            removePhoneNumber: contact.phone,
                          })
                        }
                      />
                    </DataTable.Cell>
                  </DataTable.Row>
                ))}
              </DataTable>
            </Card.Content>
            <Card.Actions style={{ paddingTop: 20 }}>
              <Button
                disabled={!isSendTxSMSContactsEnabled}
                mode="contained"
                onPress={() => setContactToSendTxSMS()}
              >
                Pick contact
              </Button>
            </Card.Actions>
          </Card>
          <AutoLaunchSection />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              justifyContent: "space-between",
            }}
          >
            <Text
              onLongPress={() => {
                addConfirm({
                  id: getRandomStr(),
                  title: "Enter DEV Screen",
                  confirmBtnType: "DANGER",
                  onConfirm: () => {
                    router.navigate("/dev?from=setting");
                  },
                });
              }}
            >
              Export:
            </Text>
            <Button
              testID="settings-export-btn"
              loading={exportLoading}
              mode="contained"
              onPress={() => {
                setIsExportModalVisible(true);
              }}
              icon={"database-export"}
            >
              Export
            </Button>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              justifyContent: "space-between",
            }}
          >
            <Text>Import:</Text>
            <Button
              loading={importLoading}
              mode="contained"
              onPress={async () => {
                try {
                  setImportLoading(true);
                  const res = await importData();
                  if (res.canceled) return;
                  if (res.success) {
                    const parts: string[] = [];
                    if (res.importedCount > 0) {
                      parts.push(
                        `Imported ${res.importedCount} transaction${res.importedCount === 1 ? "" : "s"}`,
                      );
                    }
                    if (res.settingsImported) {
                      parts.push("settings restored");
                    }
                    if (res.failedCount > 0) {
                      parts.push(`${res.failedCount} skipped`);
                    }
                    setSnackbar({
                      message: parts.join(" · ") || "Import complete",
                      type: "info",
                    });
                  } else {
                    setSnackbar({
                      message: res.error || "Failed to import JSON file",
                      type: "error",
                      action: "dismiss",
                    });
                  }
                } catch (e: any) {
                  log.error(e);
                  setSnackbar({
                    message: e?.message || "Failed to import JSON file",
                    type: "error",
                    action: "dismiss",
                  });
                } finally {
                  setImportLoading(false);
                }
              }}
              icon={"database-import"}
            >
              Import
            </Button>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              justifyContent: "space-between",
            }}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text variant="titleMedium">Delete Orphan Images</Text>
              <Text variant="bodySmall" style={{ opacity: 0.7 }}>
                Scan and clean up unreferenced note receipt images
              </Text>
            </View>
            <Button
              testID="settings-delete-orphan-images-btn"
              loading={isCleaningOrphanImages}
              mode="contained-tonal"
              textColor={appTheme.colors.error}
              icon="image-remove"
              onPress={() => {
                addConfirm({
                  id: getRandomStr(),
                  title: "Delete Orphan Images",
                  body: "Scan storage and permanently remove note images not referenced by any transaction?",
                  confirmBtnType: "DANGER",
                  confirmTxt: "Delete",
                  onConfirm: async () => {
                    try {
                      setIsCleaningOrphanImages(true);
                      const { deletedCount, totalScanned } =
                        await cleanupOrphanNoteImages();
                      if (deletedCount > 0) {
                        setSnackbar({
                          message: `Deleted ${deletedCount} orphan image${deletedCount === 1 ? "" : "s"} (${totalScanned} scanned).`,
                          type: "success",
                          action: "dismiss",
                        });
                      } else {
                        setSnackbar({
                          message: "No orphan images found.",
                          type: "info",
                          action: "dismiss",
                        });
                      }
                    } catch (e) {
                      log.error(e);
                      setSnackbar({
                        message: "Failed to delete orphan images",
                        type: "error",
                        action: "dismiss",
                      });
                    } finally {
                      setIsCleaningOrphanImages(false);
                    }
                  },
                });
              }}
            >
              Clean Up
            </Button>
          </View>
          <Card>
            <Card.Title title="Widget Theme" />
            <Card.Content>
              <View
                style={{
                  flexDirection: "row",
                  gap: 10,
                  flexWrap: "wrap",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                {widgetThemes.map((theme, index) => (
                  <Pressable
                    key={theme.dark + theme.light}
                    onPress={async () => {
                      setSelectedWidgetDataIndex(index);
                      await AsyncStorage.setItem(
                        KVStoreKeyVals.WIDGET_THEME.key,

                        index.toString(),
                      );
                      updateWidget(true);
                    }}
                  >
                    <View
                      style={{
                        width: 84,
                        height: 84,
                        position: "relative",
                        borderWidth: 2,
                        borderColor:
                          selectedWidgetDataIndex === index
                            ? appTheme.colors.onSurface
                            : "#0000",
                        borderRadius: 42,
                      }}
                    >
                      <View
                        style={{
                          backgroundColor: theme.dark,
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: 40,
                          height: 80,
                          borderTopLeftRadius: 40,
                          borderBottomLeftRadius: 40,
                        }}
                      />
                      <View
                        style={{
                          backgroundColor: theme.light,
                          position: "absolute",
                          top: 0,
                          left: 40,
                          width: 40,
                          height: 80,
                          borderTopRightRadius: 40,
                          borderBottomRightRadius: 40,
                        }}
                      />
                    </View>
                  </Pressable>
                ))}
              </View>
            </Card.Content>
          </Card>
          <Dropdown
            hideMenuHeader
            mode="outlined"
            label="Widget Data Summary Time Period"
            value={widgetDataSummaryTime as string}
            options={KVStoreKeyVals.WIDGET_DATA_SUMMARY_TIME.vals.map((e) => ({
              label: e,
              value: e,
            }))}
            onSelect={(value) => {
              setWidgetDataSummaryTime(
                value as (typeof KVStoreKeyVals.WIDGET_DATA_SUMMARY_TIME.vals)[number],
              );
              AsyncStorage.setItem(
                KVStoreKeyVals.WIDGET_DATA_SUMMARY_TIME.key,
                value as string,
              );
              updateWidget(true);
            }}
          />
          <SettingQuickActions dim={dim} />
        </View>
      </ScrollView>

      <ExportTransactionsModal
        visible={isExportModalVisible}
        onClose={() => setIsExportModalVisible(false)}
        transactions={getAllTransactions}
        scope="all"
        title="Export All Transactions"
      />
    </View>
  );
};

export default SettingsScreen;

const SettingQuickActions = ({ dim }: { dim: ScaledSize }) => {
  const appTheme = useTheme();
  const setQrCodeData = useGlobalState((s) => s.setQrCodeData);
  const downloadedUpdate = useGlobalState((s) => s.downloadedUpdate);
  const setDownloadedUpdate = useGlobalState((s) => s.setDownloadedUpdate);
  const setSnackbar = useGlobalState((s) => s.setSnackbar);

  const [isShareLoading, setIsShareLoading] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);

  return (
    <View style={{ gap: 10 }}>
      {downloadedUpdate ? (
        <Card
          testID="settings-downloaded-update-card"
          style={{
            borderColor: appTheme.colors.primary,
            borderWidth: 1.5,
            backgroundColor: appTheme.colors.elevation.level2,
          }}
        >
          <Card.Title
            title="Update Ready to Install"
            subtitle={`Saved to Downloads: ${downloadedUpdate.filename}`}
            left={(props) => (
              <Icon
                {...props}
                source="check-circle"
                color={appTheme.colors.primary}
                size={28}
              />
            )}
            right={(props) => (
              <IconButton
                {...props}
                icon="close"
                onPress={() => setDownloadedUpdate(null)}
              />
            )}
          />
          <Card.Content>
            <Text variant="bodySmall" style={{ opacity: 0.8, marginBottom: 8 }}>
              The APK has been saved to your public Downloads folder.
            </Text>
          </Card.Content>
          <Card.Actions>
            <Button
              testID="settings-open-file-explorer-btn"
              mode="contained"
              icon="folder-open"
              onPress={async () => {
                const opened = await openFileExplorer(downloadedUpdate);
                if (!opened) {
                  setSnackbar({
                    message: formatDownloadFallbackMessage(
                      downloadedUpdate.filename,
                    ),
                    type: "info",
                    duration: 6000,
                    action: "dismiss",
                  });
                }
              }}
            >
              Open in File Explorer
            </Button>
          </Card.Actions>
        </Card>
      ) : null}

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Card
          style={{ flex: 1 }}
          onPress={() => {
            openURL("https://github.com/anubhav-anand22/ak-ems-mobile");
          }}
        >
          <Card.Content
            style={{ alignItems: "center", justifyContent: "center" }}
          >
            <IconButton size={dim.width / 11} icon={"code-tags"} />
            <Text>Code</Text>
          </Card.Content>
        </Card>
        <Card
          style={{ flex: 1 }}
          onPress={async () => {
            try {
              setIsCheckingUpdate(true);
              await checkForUpdate();
            } finally {
              setIsCheckingUpdate(false);
            }
          }}
        >
          <Card.Content
            style={{ alignItems: "center", justifyContent: "center" }}
          >
            <IconButton
              loading={isCheckingUpdate}
              size={dim.width / 11}
              icon={"refresh"}
            />
            <Text>Check for Updates</Text>
          </Card.Content>
        </Card>
        <Card
          style={{ flex: 1 }}
          onPress={async () => {
            try {
              setIsShareLoading(true);
              const data = await getLatestAppData();
              log.info(
                "share url: ",
                data?.releaseData?.assets?.[0]?.browser_download_url,
              );
              setQrCodeData({
                appIconUrl: null,
                appName: data?.releaseData?.assets?.[0]?.name ?? null,
                appVersion: data?.releaseData?.tag_name ?? null,
                url: data?.apk.universal ?? null,
              });
            } catch (e) {
              log.error(e);
            } finally {
              setIsShareLoading(false);
            }
          }}
        >
          <Card.Content
            style={{ alignItems: "center", justifyContent: "center" }}
          >
            <IconButton
              loading={isShareLoading}
              size={dim.width / 11}
              icon={"qrcode"}
            />
            <Text>Share</Text>
          </Card.Content>
        </Card>
      </View>
    </View>
  );
};
