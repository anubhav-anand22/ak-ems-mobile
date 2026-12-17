import { AdvanceSearch, AdvanceSearchRef } from "@/components/ui/AdvanceSearch";
import Seperator from "@/components/ui/Seperator";
import { Expense, ExpenseType, ExpenseTypeA } from "@/constants/expense";
import { CustomPaperTheme } from "@/constants/paperTheme";
import {
  addCreditPayment,
  convertTransactionType,
  deleteTransactionWithWallets,
  deleteTransactionsWithWallets,
  getTransactionById,
  getTransactions,
  getTransactionsByIds,
  getWallets,
  TransactionType,
  updateCreditPayment,
  WalletType,
} from "@/db";
import { debounce } from "@/lib/debounce";
import { formatSmartDate } from "@/lib/formatSmartDate";
import { getRandomStr } from "@/lib/getRandomStr";
import { getTotalAmount } from "@/lib/getTotalAmount";
import { ConfirmData, useGlobalState } from "@/lib/gState";
import { log } from "@/lib/log";
import { indianNumberFormatter } from "@/lib/numFormator";
import { extractCoordinates, openLocationInGoogleMaps } from "@/lib/locationUtils";
import { getTransactionLinkedWallets } from "@/lib/walletUtils";
import {
  getDefaultWalletId,
  getHiddenHomeWalletIds,
} from "@/lib/walletStorage";
import {
  buildHomeFeedRows,
  computeHomeFeedSummary,
  HomeFeedRow,
  isInflowSubType,
} from "@/lib/homeFeedUtils";
import ReactiveKVStore from "@/lib/reactiveKV";
import { sendSMSMsg } from "@/lib/sendSMSMsg";
import updateWidget from "@/widget/updateWidget";
import { FlashList, FlashListRef } from "@shopify/flash-list";
import {
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Dimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput as RNTextInput,
  ScaledSize,
  StyleSheet,
  View,
} from "react-native";
import { Image } from "expo-image";
import { getNoteImageUri } from "@/lib/noteImageStorage";
import {
  Appbar,
  Button,
  Card,
  Chip,
  DataTable,
  Dialog,
  Divider,
  FAB,
  Icon,
  IconButton,
  Menu,
  Portal,
  RadioButton,
  SegmentedButtons,
  Surface,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import Animated, {
  createAnimatedComponent,
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";
import { HeaderUserButton } from "@/components/user-transactions/HeaderUserButton";
import { RecentUsersModal } from "@/components/user-transactions/RecentUsersModal";
import { UserSummaryDialog } from "@/components/user-transactions/UserSummaryDialog";
import { TransactionDetailDialog } from "@/components/user-transactions/TransactionDetailDialog";
import { FullScreenImageViewer } from "@/components/ui/FullScreenImageViewer";
import { SelectedTransactionsSummaryModal } from "@/components/user-transactions/SelectedTransactionsSummaryModal";
import { ExportTransactionsModal } from "@/components/ui/ExportTransactionsModal";
import { useRecentUsers } from "@/hooks/useRecentUsers";
import { useUserTransactions } from "@/hooks/useUserTransactions";

const AnimatedCard = createAnimatedComponent(Card);

export type LoadTxParams = {
  isLoadMore?: boolean;
  overrideSearch?: string;
  timeRange?: { start?: Date; end?: Date };
  tags?: string[];
  amountRange?: { min?: number; max?: number };
  toFrom?: string[];
};

type UserExplorerState =
  | { step: "closed" }
  | { step: "recent-users" }
  | { step: "user-summary"; userName: string; phoneNumber: string | null }
  | {
      step: "transaction-detail";
      userName: string;
      phoneNumber: string | null;
      transaction: TransactionType;
    };

export default function HomeScreen() {
  const theme = useTheme<CustomPaperTheme>();

  const router = useRouter();
  const homeScreenRouteData = useLocalSearchParams<{
    newExpenseItemIds?: string;
    mode?: "edit" | "add";
  }>();

  const flashlistRef = useRef<FlashListRef<HomeFeedRow>>(null);
  const fetchIdRef = useRef(0); // Tracks the latest request to prevent search race conditions
  const advanceSearchRef = useRef<AdvanceSearchRef>(null);
  const addConfirm = useGlobalState((s) => s.addConfirm);
  const setSnackbar = useGlobalState((s) => s.setSnackbar);
  const dimention = Dimensions.get("window");

  const [transactions, setTransactions] = useState<TransactionType[]>([]);
  const [wallets, setWallets] = useState<WalletType[]>([]);
  const [hiddenHomeWalletIds, setHiddenHomeWalletIds] = useState<number[]>([]);
  const [defaultWalletId, setDefaultWalletIdState] = useState<number | null>(
    null,
  );
  const [creditWalletPrompt, setCreditWalletPrompt] = useState<{
    txId: number;
    mode: "full" | "partial";
    amount: number;
    selectedWalletId: number | null;
    note: string;
  } | null>(null);
  const [fullScreenImageUri, setFullScreenImageUri] = useState<string | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [lastItem, setLastItem] = useState<{ id: number; updatedAt: Date } | undefined>(undefined);
  const [hasReachedEnd, setHasReachedEnd] = useState(false);
  const [selected, setSelected] = useState(() => new Set<number>());
  const [isSummaryModalVisible, setIsSummaryModalVisible] = useState(false);
  const [isExportModalVisible, setIsExportModalVisible] = useState(false);
  const [isSelectionMenuVisible, setIsSelectionMenuVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchInpShow, setIsSearchInpShow] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    x: number;
    y: number;
    itemId: number;
    itemIndex: number;
    isCredit?: boolean;
  } | null>(null);
  const [isAdvanceSearchVisible, setIsAdvanceSearchVisible] = useState(false);
  // const [txType, setTxType] = useState<ExpenseType | "All">("All");
  const txType = ReactiveKVStore.useReactiveKVStore(s => s.expenseTypeA);
  const setTxType = ReactiveKVStore.useReactiveKVStore(s => s.setExpenseTypeA);
  const [userExplorer, setUserExplorer] = useState<UserExplorerState>({
    step: "closed",
  });
  const recentUsersState = useRecentUsers(userExplorer.step === "recent-users");
  const selectedExplorerUser =
    userExplorer.step === "user-summary" ||
    userExplorer.step === "transaction-detail"
      ? userExplorer.userName
      : null;
  const userTransactionsState = useUserTransactions(selectedExplorerUser);

  useEffect(() => {
    if (!isSearchInpShow) {
      setIsAdvanceSearchVisible(false);
    }
  }, [isSearchInpShow]);

  useEffect(() => {
    loadTransactions({ isLoadMore: false });
    console.log({ txType });
  }, [txType]);

  const loadTransactions = useCallback(
    async ({
      isLoadMore = false,
      overrideSearch,
      timeRange,
      tags,
      amountRange,
      toFrom,
    }: LoadTxParams) => {
      const currentFetchId = ++fetchIdRef.current;
      const searchTxt = (overrideSearch ?? searchQuery).trim();

      try {
        if (isLoadMore && hasReachedEnd) return;

        setIsLoading(true);

        const limit = 14;
        const currentLastItem = isLoadMore ? lastItem : undefined;

        const fetchedTransactions = await getTransactions({
          txType,
          searchTxt,
          timeRange,
          tags,
          amountRange,
          toFrom,
          cursor: currentLastItem
            ? { id: currentLastItem.id, updatedAt: currentLastItem.updatedAt }
            : null,
          limit,
        });

        // Discard stale request
        if (currentFetchId !== fetchIdRef.current) {
          return;
        }

        if (fetchedTransactions.length > 0) {
          const last = fetchedTransactions[fetchedTransactions.length - 1];
          setLastItem({ id: last.id, updatedAt: last.updatedAt });
        } else if (!isLoadMore) {
          setLastItem(undefined);
        }

        setHasReachedEnd(fetchedTransactions.length < limit);

        if (isLoadMore) {
          setTransactions((prev) => [...prev, ...fetchedTransactions]);
        } else {
          setTransactions(fetchedTransactions);
        }
      } catch (e) {
        log.error(e);
      } finally {
        if (currentFetchId === fetchIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [hasReachedEnd, lastItem, searchQuery, txType],
  );


  const deleteItem = useCallback(
    async (id: number, revertWalletBalances: boolean = false) => {
      try {
        await deleteTransactionWithWallets(id, revertWalletBalances);
        setTransactions((prev) => prev.filter((item) => item.id !== id));
      } catch (err: any) {
        log.error(err);
        setSnackbar({
          message: err?.message || "Failed to delete transaction",
          type: "error",
          action: "dismiss",
        });
      }
    },
    [setSnackbar],
  );

  useFocusEffect(
    useCallback(() => {
      loadTransactions({});
      getWallets().then(setWallets).catch(log.error);
      getHiddenHomeWalletIds().then(setHiddenHomeWalletIds).catch(log.error);
      getDefaultWalletId().then(setDefaultWalletIdState).catch(log.error);
    }, []),
  );

  const resolveInitialRepaymentWalletId = useCallback(
    (item: TransactionType): number | null => {
      if (wallets.length === 0) return null;
      if (wallets.length === 1) return wallets[0].id;
      const linkedId = item.walletAllocations?.[0]?.walletId;
      if (linkedId && wallets.some((w) => w.id === linkedId)) {
        return linkedId;
      }
      if (
        defaultWalletId &&
        wallets.some((w) => w.id === defaultWalletId)
      ) {
        return defaultWalletId;
      }
      return wallets[0].id;
    },
    [wallets, defaultWalletId],
  );

  const executeCreditPayment = useCallback(
    async (
      txId: number,
      mode: "full" | "partial",
      amount: number,
      walletId: number | null,
      note?: string,
    ) => {
      const itemIndex = transactions.findIndex((e) => e.id === txId);
      if (itemIndex === -1) return;
      const item = transactions[itemIndex];
      const totalAmount = getTotalAmount(item);

      try {
        let updatedTx: TransactionType | undefined;
        let nextCreditPayment = amount;
        if (mode === "full") {
          updatedTx = await updateCreditPayment(txId, amount, {
            walletId,
            note,
          });
        } else {
          const { newPayment, updatedTransaction } = await addCreditPayment(
            txId,
            amount,
            {
              walletId,
              note,
            },
          );
          nextCreditPayment = newPayment;
          updatedTx = updatedTransaction;
        }

        setTransactions((prev) =>
          prev.map((t) =>
            t.id === txId
              ? updatedTx ?? { ...t, creditPayment: nextCreditPayment }
              : t,
          ),
        );
        if (walletId) {
          getWallets().then(setWallets).catch(log.error);
        }
        if (item.toFromPhoneNumber && nextCreditPayment > 0) {
          sendSMSMsg.sendCreditPaymentsSMS({
            totalAmo: totalAmount,
            amountPayedYet: nextCreditPayment,
            fromName: item.toFrom,
            fromPhoneNumber: item.toFromPhoneNumber,
          });
        }
        updateWidget(true);
      } catch (err: any) {
        setSnackbar({
          message: err?.message || "Failed to record credit payment",
          type: "error",
          action: "dismiss",
        });
      }
    },
    [transactions, setSnackbar],
  );

  const walletNameMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w.name])),
    [wallets],
  );

  const selectedTransactions = useMemo(
    () => transactions.filter((t) => selected.has(t.id)),
    [transactions, selected],
  );

  const feedRows = useMemo(
    () => buildHomeFeedRows(transactions),
    [transactions],
  );

  const feedSummary = useMemo(
    () => computeHomeFeedSummary(transactions, wallets, hiddenHomeWalletIds),
    [transactions, wallets, hiddenHomeWalletIds],
  );

  const navigation = useNavigation();

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (isSelectionMenuVisible) {
            setIsSelectionMenuVisible(false);
            return true;
          }
          if (isSummaryModalVisible) {
            setIsSummaryModalVisible(false);
            return true;
          }
          if (isExportModalVisible) {
            setIsExportModalVisible(false);
            return true;
          }
          if (isAdvanceSearchVisible) {
            setIsAdvanceSearchVisible(false);
            return true;
          }
          if (selected.size > 0) {
            setSelected(new Set());
            return true;
          }
          if (isSearchInpShow) {
            setIsSearchInpShow(false);
            setSearchQuery("");
            loadTransactions({ isLoadMore: false, overrideSearch: "" });
            return true;
          }
          BackHandler.exitApp();
          return true;
        },
      );

      const parentNav = navigation.getParent();
      const unsubscribeBeforeRemove = parentNav?.addListener(
        "beforeRemove" as any,
        (e: any) => {
          if (
            !isSelectionMenuVisible &&
            !isSummaryModalVisible &&
            !isExportModalVisible &&
            !isAdvanceSearchVisible &&
            selected.size === 0 &&
            !isSearchInpShow
          ) {
            e.preventDefault();
            BackHandler.exitApp();
          }
        },
      );

      return () => {
        subscription.remove();
        unsubscribeBeforeRemove?.();
      };
    }, [
      navigation,
      isSelectionMenuVisible,
      isSummaryModalVisible,
      isExportModalVisible,
      isAdvanceSearchVisible,
      selected,
      isSearchInpShow,
      loadTransactions,
    ]),
  );

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        if (
          homeScreenRouteData?.mode &&
          homeScreenRouteData.newExpenseItemIds &&
          transactions.length > 0
        ) {
          const ids = JSON.parse(
            homeScreenRouteData.newExpenseItemIds,
          ) as number[];

          if (homeScreenRouteData.mode === "edit") {
            const id = ids[0];
            if (!id) return;
            const itemPositionInList = transactions.findIndex(
              (e) => e.id === id,
            );

            const itemObj = await getTransactionById(id);

            if (!itemObj || !isMounted) return;

            setTransactions((p) => {
              const newP = [...p];
              newP[itemPositionInList] = itemObj;
              return newP;
            });
          } else if (homeScreenRouteData.mode === "add") {
            const itemObjs = await getTransactionsByIds(ids);

            if (isMounted) {
              setTransactions((p) => [...itemObjs, ...p]);
            }
          }
        }
      } catch (e) {
        log.error(e);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [homeScreenRouteData.mode, homeScreenRouteData.newExpenseItemIds]);

  const styles = useMemo(() => stylesFn(), []);

  return (
    <>
      <AnimatedCard
        layout={LinearTransition.springify()}
        style={{
          overflow: "hidden",
          borderRadius: isAdvanceSearchVisible ? theme.roundness : 0,
          borderTopLeftRadius: 0,
          borderTopRightRadius: 0,
          backgroundColor: theme.colors.surface,
        }}
      >
        <Appbar.Header>
          {selected.size > 0 ? (
            <>
              <Appbar.Action
                icon="close"
                accessibilityLabel="Deselect all"
                onPress={() => setSelected(new Set())}
              />
              <Appbar.Content
                title={`${selected.size} selected`}
                titleStyle={{ fontSize: 18, fontWeight: "600" }}
              />
              {selected.size === 1 ? (
                <Appbar.Action
                  icon="pencil"
                  accessibilityLabel="Edit"
                  onPress={() => {
                    router.push({
                      pathname: "/add-expense",
                      params: {
                        id: selected.values().next().value,
                        mode: "edit",
                      },
                    });
                  }}
                />
              ) : (
                <Appbar.Action
                  testID="home-selected-summary-btn"
                  icon="chart-box-outline"
                  accessibilityLabel="Combined Summary"
                  onPress={() => setIsSummaryModalVisible(true)}
                />
              )}
              <Appbar.Action
                testID="home-selected-export-btn"
                icon="export-variant"
                accessibilityLabel="Export Selected"
                onPress={() => setIsExportModalVisible(true)}
              />
              <Appbar.Action
                icon="delete"
                accessibilityLabel="Delete Selected"
                onPress={() => {
                  const selectedIds = [...selected];
                  const hasWalletLinks = selectedTransactions.some(
                    (t) =>
                      Array.isArray(t.walletAllocations) &&
                      t.walletAllocations.length > 0,
                  );

                  const executeBulkDelete = async (
                    revertWalletBalances: boolean,
                  ) => {
                    try {
                      setIsLoading(true);
                      await deleteTransactionsWithWallets(
                        selectedIds,
                        revertWalletBalances,
                      );
                      setTransactions((prev) =>
                        prev.filter((t) => !selected.has(t.id)),
                      );
                      setSelected(new Set());
                    } catch (e: any) {
                      log.error(e);
                      setSnackbar({
                        message:
                          e?.message || "Failed to delete selected expenses",
                        type: "error",
                        action: "dismiss",
                      });
                    } finally {
                      setIsLoading(false);
                    }
                  };

                  if (hasWalletLinks) {
                    addConfirm({
                      id: getRandomStr(),
                      title: "Delete Selected",
                      body: `Some selected expenses are linked to wallet balance(s). Revert wallet balances as well, or delete transactions only?`,
                      onConfirm: () => executeBulkDelete(true),
                      confirmTxt: "Revert & Delete",
                      confirmBtnType: "DANGER",
                      aditionalBtns: [
                        {
                          id: getRandomStr(),
                          txt: "Delete Only",
                          type: "DANGER",
                          onPress: () => executeBulkDelete(false),
                        },
                      ],
                    });
                  } else {
                    addConfirm({
                      id: getRandomStr(),
                      title: "Delete Selected",
                      body: `Are you sure you want to delete ${selected.size} expense${selected.size !== 1 ? "s" : ""}?`,
                      onConfirm: () => executeBulkDelete(false),
                      confirmTxt: "Delete",
                      confirmBtnType: "DANGER",
                    });
                  }
                }}
              />
              <Menu
                visible={isSelectionMenuVisible}
                onDismiss={() => setIsSelectionMenuVisible(false)}
                anchor={
                  <Appbar.Action
                    icon="dots-vertical"
                    accessibilityLabel="More selection options"
                    onPress={() => setIsSelectionMenuVisible(true)}
                  />
                }
              >
                {selected.size === 1 ? (
                  <Menu.Item
                    testID="home-selected-summary-btn"
                    leadingIcon="chart-box-outline"
                    title="Combined info"
                    onPress={() => {
                      setIsSelectionMenuVisible(false);
                      setIsSummaryModalVisible(true);
                    }}
                  />
                ) : null}
                <Menu.Item
                  leadingIcon="select-all"
                  title="Select all"
                  onPress={() => {
                    setIsSelectionMenuVisible(false);
                    setSelected(new Set(transactions.map((t) => t.id)));
                  }}
                />
                <Menu.Item
                  leadingIcon="select-inverse"
                  title="Invert selection"
                  onPress={() => {
                    setIsSelectionMenuVisible(false);
                    const newSelected = new Set(selected);
                    transactions.forEach((t) => {
                      if (newSelected.has(t.id)) {
                        newSelected.delete(t.id);
                      } else {
                        newSelected.add(t.id);
                      }
                    });
                    setSelected(newSelected);
                  }}
                />
                <Divider />
                <Menu.Item
                  leadingIcon="close"
                  title="Clear selection"
                  onPress={() => {
                    setIsSelectionMenuVisible(false);
                    setSelected(new Set());
                  }}
                />
              </Menu>
            </>
          ) : isSearchInpShow ? (
            <>
              <Appbar.Action
                testID="home-search-back-btn"
                icon="keyboard-backspace"
                onPress={() => {
                  setIsSearchInpShow(false);
                  setSearchQuery("");
                  loadTransactions({
                    isLoadMore: false,
                    overrideSearch: "",
                  });
                }}
              />
              <RNTextInput
                testID="home-search-input"
                style={{ flex: 1, color: theme.colors.onSurface }}
                autoFocus
                placeholder="Search"
                placeholderTextColor={theme.colors.onSurfaceVariant}
                value={searchQuery}
                onChangeText={(txt) => {
                  setSearchQuery(txt);
                  debounce(
                    () => advanceSearchRef.current?.search(txt),
                    600,
                    "home-search-inp",
                  );
                }}
              />
              <Appbar.Action
                icon="tune"
                onPress={() => {
                  setIsAdvanceSearchVisible((p) => !p);
                }}
              />
              <Appbar.Action
                testID="home-search-clear-btn"
                icon="close"
                onPress={() => {
                  setSearchQuery("");
                  if (searchQuery === "") setIsSearchInpShow(false);
                  loadTransactions({
                    isLoadMore: false,
                    overrideSearch: "",
                  });
                }}
              />
            </>
          ) : (
            <>
              <Appbar.Content
                title="Home"
                titleStyle={{ fontWeight: "700" }}
                style={{ marginLeft: 12 }}
              />
              <HeaderUserButton
                onPress={() => setUserExplorer({ step: "recent-users" })}
              />
              <Appbar.Action
                testID="home-search-btn"
                icon="magnify"
                size={20}
                style={{
                  backgroundColor: theme.colors.surfaceVariant,
                  marginHorizontal: 3,
                }}
                onPress={() => setIsSearchInpShow(true)}
              />
              <Appbar.Action
                testID="home-split-btn"
                icon="call-split"
                size={20}
                style={{
                  backgroundColor: theme.colors.surfaceVariant,
                  marginHorizontal: 3,
                }}
                accessibilityLabel="Money Split"
                onPress={() => router.push("/split" as any)}
              />
              <Appbar.Action
                testID="home-wallet-btn"
                icon="wallet-outline"
                size={20}
                iconColor={theme.colors.onPrimaryContainer}
                style={{
                  backgroundColor: theme.colors.primaryContainer,
                  marginLeft: 3,
                  marginRight: 8,
                }}
                accessibilityLabel="Wallets"
                onPress={() => router.push("/wallet" as any)}
              />
            </>
          )}
        </Appbar.Header>
        <AdvanceSearch
          visible={isAdvanceSearchVisible}
          defaultData={{
            timeTo: new Date(),
            timeFrom: new Date(new Date().setMonth(new Date().getMonth() - 1)),
          }}
          normalSearchQuery={searchQuery}
          onSearch={loadTransactions}
          ref={advanceSearchRef}
        />
      </AnimatedCard>

      <Menu
        visible={menuPos !== null}
        anchor={menuPos}
        onDismiss={() => setMenuPos(null)}
      >
        <Menu.Item
          testID="menu-item-delete"
          onPress={() => {
            const id = menuPos?.itemId;
            setMenuPos(null);
            if (!id) return;
            const targetTx = transactions.find((t) => t.id === id);
            const hasWalletLinks =
              Array.isArray(targetTx?.walletAllocations) &&
              targetTx.walletAllocations.length > 0;

            if (hasWalletLinks) {
              addConfirm({
                id: getRandomStr(),
                title: "Delete Linked Expense",
                body: "This transaction is linked to wallet balance(s). Revert wallet balance(s) as well, or delete the transaction only?",
                onConfirm: () => deleteItem(id, true),
                confirmTxt: "Revert & Delete",
                confirmBtnType: "DANGER",
                aditionalBtns: [
                  {
                    id: getRandomStr(),
                    txt: "Delete Only",
                    type: "DANGER",
                    onPress: () => deleteItem(id, false),
                  },
                ],
              });
            } else {
              addConfirm({
                id: getRandomStr(),
                title: "Delete",
                body: "Are you sure you want to delete this expense?",
                onConfirm: () => deleteItem(id, false),
                confirmTxt: "Delete",
                confirmBtnType: "DANGER",
              });
            }
          }}
          title="Delete"
          leadingIcon={"delete"}
        />
        <Menu.Item
          testID="menu-item-edit"
          onPress={() => {
            if (menuPos?.itemId)
              router.push({
                pathname: "/add-expense",
                params: {
                  id: menuPos?.itemId,
                  mode: "edit",
                },
              });
            setMenuPos(null);
          }}
          title="Edit"
          leadingIcon={"pencil"}
        />
        <Menu.Item
          testID="menu-item-convert"
          onPress={() => {
            const itemId = menuPos?.itemId;
            const isCredit = menuPos?.isCredit;
            setMenuPos(null);
            addConfirm({
              id: getRandomStr(),
              title: "Convert",
              body: `Are you sure you want to convert this transaction from ${menuPos?.isCredit ? "Credit" : "Simple Expense"} to ${menuPos?.isCredit ? "Simple Expense" : "Credit"}?`,
              onConfirm: async () => {
                if (itemId) {
                  convertTransactionType(
                    itemId,
                    isCredit ? "Simple Expense" : "Credit",
                  ).then((result) => {
                    if (result) {
                      const index = transactions.findIndex(
                        (e) => e.id === itemId,
                      );
                      if (index !== -1) {
                        setTransactions((prev) =>
                          prev.map((e, i) => (i === index ? result : e)),
                        );
                      }
                    }
                  });
                }
              },
              confirmTxt: "Convert",
              confirmBtnType: "DANGER",
            });
          }}
          title={
            menuPos?.isCredit
              ? "Convert to Simple Expense"
              : "Convert to Credit"
          }
          leadingIcon={menuPos?.isCredit ? "bank" : "credit-card"}
        />
        {menuPos?.isCredit ? (
          <>
            <Menu.Item
              testID="menu-item-full-credit"
              onPress={() => {
                const id = menuPos?.itemId;
                setMenuPos(null);
                addConfirm({
                  id: getRandomStr(),
                  title: "Full payment?",
                  onConfirm: () => {
                    if (!id) return;
                    const item = transactions.find((e) => e.id === id);
                    if (!item) return;
                    const totalAmount = getTotalAmount(item);
                    const initialWalletId =
                      resolveInitialRepaymentWalletId(item);
                    if (wallets.length > 0) {
                      setCreditWalletPrompt({
                        txId: id,
                        mode: "full",
                        amount: totalAmount,
                        selectedWalletId: initialWalletId,
                        note: "",
                      });
                    } else {
                      void executeCreditPayment(id, "full", totalAmount, null);
                    }
                  },
                  confirmTxt: "Pay",
                });
              }}
              title="Full credit payment"
              leadingIcon={"credit-card-check-outline"}
            />
            <Menu.Item
              testID="menu-item-partial-credit"
              onPress={() => {
                const id = menuPos?.itemId;
                const item = transactions.find((t) => t.id === id);
                if (!item) return;
                const totalAmount = getTotalAmount(item);
                const totalPayableAmount =
                  totalAmount - (item.creditPayment ?? 0);
                setMenuPos(null);
                addConfirm({
                  id: getRandomStr(),
                  title: "Partial payment?",
                  inputBox: {
                    label: "Amount",
                    keyboardType: "numeric",
                    acceptOnValidOnly: true,
                    validateFn: (txt) => {
                      const num = Number(txt);
                      if (Number.isNaN(num)) {
                        return { isValid: false, errMsg: "Invalid amount" };
                      } else if (num > totalPayableAmount) {
                        return {
                          isValid: false,
                          errMsg: "Amount exceeds total payable",
                        };
                      }
                      return { isValid: true };
                    },
                    inpControllFn: (txt) => txt.replace(/[^0-9.]/g, ""),
                    async onConfirm(txt) {
                      const amount = Number(txt);
                      if (Number.isNaN(amount) || !id) return;
                      if (amount > totalPayableAmount)
                        return setSnackbar({
                          message: "Amount exceeds total payable",
                          type: "error",
                        });

                      const initialWalletId =
                        resolveInitialRepaymentWalletId(item);
                      if (wallets.length > 0) {
                        setCreditWalletPrompt({
                          txId: id,
                          mode: "partial",
                          amount,
                          selectedWalletId: initialWalletId,
                          note: "",
                        });
                      } else {
                        await executeCreditPayment(
                          id,
                          "partial",
                          amount,
                          null,
                        );
                      }
                    },
                  },
                  confirmTxt: "Pay",
                });
              }}
              title="Partial credit payment"
              leadingIcon={"credit-card-check-outline"}
            />
            {__DEV__ ? (
              <Menu.Item
                onPress={() => {
                  const id = menuPos?.itemId;
                  setMenuPos(null);
                  if (!id) return;
                  const item = transactions.find((e) => e.id === id);
                  if (!item) return;
                  const initialWalletId =
                    resolveInitialRepaymentWalletId(item);
                  if (wallets.length > 0 && (item.creditPayment ?? 0) > 0) {
                    setCreditWalletPrompt({
                      txId: id,
                      mode: "full",
                      amount: 0,
                      selectedWalletId: initialWalletId,
                      note: "",
                    });
                  } else {
                    void executeCreditPayment(id, "full", 0, initialWalletId);
                  }
                }}
                title="Set credit payment to 0"
                leadingIcon={"credit-card-check-outline"}
              />
            ) : null}
          </>
        ) : null}
      </Menu>

      <FlashList
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 8 }}>
            {wallets.length > 0 || transactions.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={Math.max(280, dimention.width - 56)}
                decelerationRate="fast"
                contentContainerStyle={{ gap: 10, paddingRight: 16 }}
              >
                <Pressable
                  onPress={() => router.push("/wallet" as any)}
                  style={{
                    width: Math.min(360, Math.max(270, dimention.width - 66)),
                    borderRadius: 20,
                    backgroundColor: theme.colors.primaryContainer,
                    paddingHorizontal: 16,
                    paddingVertical: 15,
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text
                      variant="labelSmall"
                      style={{
                        color: theme.colors.onPrimaryContainer,
                        fontWeight: "600",
                        opacity: 0.85,
                      }}
                    >
                      {feedSummary.walletCount > 0
                        ? `Total Wallets (${feedSummary.walletCount} visible)`
                        : "Pending Credit"}
                    </Text>
                    <Icon
                      source="chevron-right"
                      size={16}
                      color={theme.colors.onPrimaryContainer}
                    />
                  </View>
                  <Text
                    variant="headlineSmall"
                    style={{
                      fontWeight: "700",
                      color: theme.colors.onPrimaryContainer,
                      fontVariant: ["tabular-nums"],
                    }}
                    numberOfLines={1}
                  >
                    ₹
                    {indianNumberFormatter.format(
                      feedSummary.walletCount > 0
                        ? feedSummary.totalWalletBalance
                        : feedSummary.pendingCreditTotal,
                    )}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <Text
                      variant="labelMedium"
                      style={{
                        fontWeight: "700",
                        color: theme.colors.customSuccess,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      In +₹{indianNumberFormatter.format(feedSummary.inflowTotal)}
                    </Text>
                    <Text
                      variant="labelMedium"
                      style={{
                        fontWeight: "700",
                        color: theme.colors.customError,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      Out −₹{indianNumberFormatter.format(feedSummary.outflowTotal)}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => setTxType("Credit")}
                  style={{
                    width: Math.min(340, Math.max(250, dimention.width - 80)),
                    borderRadius: 20,
                    backgroundColor: theme.colors.surface,
                    borderWidth: 1,
                    borderColor: theme.colors.outlineVariant,
                    paddingHorizontal: 16,
                    paddingVertical: 15,
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text
                      variant="labelSmall"
                      style={{
                        color: theme.colors.onSurfaceVariant,
                        fontWeight: "600",
                      }}
                    >
                      Credit Overview
                    </Text>
                    <Icon
                      source="chevron-right"
                      size={16}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        variant="labelSmall"
                        style={{ color: theme.colors.onSurfaceVariant }}
                      >
                        Lended (To Receive)
                      </Text>
                      <Text
                        variant="titleMedium"
                        style={{
                          fontWeight: "700",
                          color: theme.colors.customSuccess,
                          fontVariant: ["tabular-nums"],
                        }}
                        numberOfLines={1}
                      >
                        +₹
                        {indianNumberFormatter.format(
                          feedSummary.pendingCreditLendTotal,
                        )}
                      </Text>
                    </View>
                    <View style={{ flex: 1, alignItems: "flex-end" }}>
                      <Text
                        variant="labelSmall"
                        style={{ color: theme.colors.onSurfaceVariant }}
                      >
                        Borrowed (To Pay)
                      </Text>
                      <Text
                        variant="titleMedium"
                        style={{
                          fontWeight: "700",
                          color: theme.colors.customError,
                          fontVariant: ["tabular-nums"],
                        }}
                        numberOfLines={1}
                      >
                        −₹
                        {indianNumberFormatter.format(
                          feedSummary.pendingCreditBorrowTotal,
                        )}
                      </Text>
                    </View>
                  </View>
                  <Text
                    variant="bodySmall"
                    style={{
                      color: theme.colors.onSurfaceVariant,
                      fontVariant: ["tabular-nums"],
                    }}
                    numberOfLines={1}
                  >
                    {feedSummary.pendingCreditInterestTotal > 0
                      ? `Includes ₹${indianNumberFormatter.format(feedSummary.pendingCreditInterestTotal)} interest · Tap to filter`
                      : "Tap to filter Credit entries"}
                  </Text>
                </Pressable>
              </ScrollView>
            ) : null}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
            >
              {(["All", ...Expense.ExpenseArr] as const).map((e) => {
                const active = txType === e;
                return (
                  <Pressable
                    key={e}
                    onPress={() => setTxType(e)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 999,
                      backgroundColor: active
                        ? theme.colors.primary
                        : theme.colors.surface,
                      borderWidth: 1,
                      borderColor: active
                        ? theme.colors.primary
                        : theme.colors.outlineVariant,
                    }}
                  >
                    <Text
                      variant="labelMedium"
                      style={{
                        fontWeight: "600",
                        color: active
                          ? theme.colors.onPrimary
                          : theme.colors.onSurfaceVariant,
                      }}
                    >
                      {e}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        ref={flashlistRef}
        ListEmptyComponent={
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              flex: 1,
              paddingVertical: 48,
              paddingHorizontal: 24,
              gap: 10,
            }}
          >
            <Surface
              elevation={0}
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.colors.surfaceVariant,
                marginBottom: 4,
              }}
            >
              <Icon
                source={isSearchInpShow ? "magnify-close" : "receipt-text-outline"}
                size={30}
                color={theme.colors.onSurfaceVariant}
              />
            </Surface>
            <Text
              variant="titleMedium"
              style={{ fontWeight: "600", textAlign: "center" }}
            >
              {isSearchInpShow
                ? "No matching transactions"
                : "No transactions yet"}
            </Text>
            <Text
              variant="bodySmall"
              style={{
                color: theme.colors.onSurfaceVariant,
                textAlign: "center",
                maxWidth: 260,
              }}
            >
              {isSearchInpShow
                ? "Try adjusting your search query or date filters."
                : "Record an expense, credit, or transfer to start tracking."}
            </Text>
            <Button
              mode="contained-tonal"
              style={{ marginTop: 6 }}
              icon={isSearchInpShow ? "close" : "plus"}
              onPress={() => {
                if (isSearchInpShow) {
                  setIsSearchInpShow(false);
                  setSearchQuery("");
                  loadTransactions({ isLoadMore: false, overrideSearch: "" });
                } else {
                  router.push("/add-expense");
                }
              }}
            >
              {isSearchInpShow ? "Clear Search" : "Add Expense"}
            </Button>
          </View>
        }
        onEndReached={() => {
          if (!hasReachedEnd) {
            loadTransactions({ isLoadMore: true });
          }
        }}
        onEndReachedThreshold={0.1}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => loadTransactions({ isLoadMore: false })}
          />
        }
        data={feedRows}
        getItemType={(row) => row.type}
        ListFooterComponent={<View style={{ width: 100, height: 150 }} />}
        renderItem={({ item }) => {
          if (item.type === "header") {
            const netPrefix =
              item.netAmount > 0 ? "+" : item.netAmount < 0 ? "−" : "";
            return (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 4,
                  paddingTop: 12,
                  paddingBottom: 6,
                }}
              >
                <Text
                  variant="labelMedium"
                  style={{
                    color: theme.colors.onSurfaceVariant,
                    fontWeight: "600",
                    letterSpacing: 0.4,
                  }}
                >
                  {item.label}
                </Text>
                <Text
                  variant="labelSmall"
                  style={{
                    color: theme.colors.onSurfaceVariant,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {netPrefix}₹
                  {indianNumberFormatter.format(Math.abs(item.netAmount))}
                </Text>
              </View>
            );
          }

          const tx = item.transaction;
          return (
            <ExpenseItem
              data={tx}
              walletNameMap={walletNameMap}
              theme={theme}
              dimention={dimention}
              addConfirm={addConfirm}
              deleteItem={deleteItem}
              onOpenImage={(uri) => setFullScreenImageUri(uri)}
              addSelected={() =>
                setSelected((p) => {
                  const newSelected = new Set(p);
                  newSelected.add(tx.id);
                  return newSelected;
                })
              }
              removeSelected={() =>
                setSelected((p) => {
                  const newSelected = new Set(p);
                  newSelected.delete(tx.id);
                  return newSelected;
                })
              }
              isSelected={selected.has(tx.id)}
              isSelectionActive={selected.size > 0}
              setMenuPos={(x, y) =>
                setMenuPos({
                  x,
                  y,
                  itemId: tx.id,
                  itemIndex: transactions.findIndex((t) => t.id === tx.id),
                  isCredit: tx.expenseType === "Credit",
                })
              }
            />
          );
        }}
        keyExtractor={(item) => item.key}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 10 }}
      />
      {selected.size === 0 ? (
        <FAB
          testID="index-screen-add-expense-fab-btn"
          icon="plus"
          label="Add"
          color={theme.colors.onPrimary}
          style={[
            styles.fab,
            {
              backgroundColor: theme.colors.primary,
              borderRadius: 16,
            },
          ]}
          onPress={() => router.push("/add-expense")}
        />
      ) : null}

      <RecentUsersModal
        visible={userExplorer.step === "recent-users"}
        users={recentUsersState.users}
        isLoading={recentUsersState.isLoading}
        isLoadingMore={recentUsersState.isLoadingMore}
        hasMore={recentUsersState.hasMore}
        error={recentUsersState.error}
        onDismiss={() => setUserExplorer({ step: "closed" })}
        onSelectUser={(user) =>
          setUserExplorer({
            step: "user-summary",
            userName: user.toFrom,
            phoneNumber: user.phoneNumber,
          })
        }
        onLoadMore={recentUsersState.loadMore}
        onRetry={recentUsersState.refresh}
      />

      <UserSummaryDialog
        visible={userExplorer.step === "user-summary"}
        userName={
          userExplorer.step === "user-summary" ||
          userExplorer.step === "transaction-detail"
            ? userExplorer.userName
            : null
        }
        phoneNumber={
          userExplorer.step === "user-summary" ||
          userExplorer.step === "transaction-detail"
            ? userExplorer.phoneNumber
            : null
        }
        stats={userTransactionsState.stats}
        transactions={userTransactionsState.transactions}
        isLoading={userTransactionsState.isLoading}
        isLoadingMore={userTransactionsState.isLoadingMore}
        hasMore={userTransactionsState.hasMore}
        error={userTransactionsState.error}
        onSelectTransaction={(transaction) =>
          setUserExplorer((prev) =>
            prev.step === "user-summary"
              ? {
                  step: "transaction-detail",
                  userName: prev.userName,
                  phoneNumber: prev.phoneNumber,
                  transaction,
                }
              : prev,
          )
        }
        onLoadMore={userTransactionsState.loadMore}
        onRetry={userTransactionsState.refresh}
        onBackToUsers={() => setUserExplorer({ step: "recent-users" })}
        onDismiss={() => setUserExplorer({ step: "closed" })}
      />

      <TransactionDetailDialog
        visible={userExplorer.step === "transaction-detail"}
        transaction={
          userExplorer.step === "transaction-detail"
            ? userExplorer.transaction
            : null
        }
        onDismiss={() =>
          setUserExplorer((prev) =>
            prev.step === "transaction-detail"
              ? {
                  step: "user-summary",
                  userName: prev.userName,
                  phoneNumber: prev.phoneNumber,
                }
              : prev,
          )
        }
      />

      <FullScreenImageViewer
        visible={!!fullScreenImageUri}
        imageUri={fullScreenImageUri}
        onClose={() => setFullScreenImageUri(null)}
      />

      {selected.size > 0 ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(150)}
          style={styles.summaryFloatingBar}
        >
          <Button
            testID="floating-selected-summary-btn"
            mode="contained"
            icon="chart-box-outline"
            onPress={() => setIsSummaryModalVisible(true)}
            style={styles.summaryFloatingButton}
            contentStyle={{ height: 44, paddingHorizontal: 4 }}
          >
            Combined Info ({selected.size})
          </Button>
        </Animated.View>
      ) : null}

      <SelectedTransactionsSummaryModal
        visible={isSummaryModalVisible}
        transactions={selectedTransactions}
        onClose={() => setIsSummaryModalVisible(false)}
      />

      <ExportTransactionsModal
        visible={isExportModalVisible}
        onClose={() => setIsExportModalVisible(false)}
        transactions={selectedTransactions}
        scope="selected"
        title={`Export Selected (${selected.size})`}
      />

      <Portal>
        <Dialog
          visible={creditWalletPrompt !== null}
          onDismiss={() => setCreditWalletPrompt(null)}
        >
          <Dialog.Title>
            {wallets.length > 2
              ? "Select Wallet & Note"
              : "Payment Details"}
          </Dialog.Title>
          <Dialog.Content style={{ gap: 12 }}>
            {wallets.length > 2 ? (
              <RadioButton.Group
                value={
                  creditWalletPrompt?.selectedWalletId !== null &&
                  creditWalletPrompt?.selectedWalletId !== undefined
                    ? String(creditWalletPrompt.selectedWalletId)
                    : "none"
                }
                onValueChange={(val) =>
                  setCreditWalletPrompt((prev) =>
                    prev
                      ? {
                          ...prev,
                          selectedWalletId:
                            val === "none" ? null : Number(val),
                        }
                      : null,
                  )
                }
              >
                {wallets.map((w) => (
                  <RadioButton.Item
                    key={w.id}
                    label={`${w.name} (₹${indianNumberFormatter.format(w.currentBalance)})`}
                    value={String(w.id)}
                  />
                ))}
                <RadioButton.Item
                  label="None (don't update wallet)"
                  value="none"
                />
              </RadioButton.Group>
            ) : creditWalletPrompt?.selectedWalletId ? (
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                Wallet:{" "}
                {walletNameMap.get(creditWalletPrompt.selectedWalletId) ??
                  "Selected Wallet"}
              </Text>
            ) : null}

            <TextInput
              testID="credit-payment-note-input"
              mode="outlined"
              label="Note (optional)"
              placeholder="e.g. Paid via UPI"
              value={creditWalletPrompt?.note ?? ""}
              onChangeText={(txt) =>
                setCreditWalletPrompt((prev) =>
                  prev ? { ...prev, note: txt } : null,
                )
              }
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setCreditWalletPrompt(null)}>Cancel</Button>
            <Button
              mode="contained"
              onPress={() => {
                if (!creditWalletPrompt) return;
                const { txId, mode, amount, selectedWalletId, note } =
                  creditWalletPrompt;
                setCreditWalletPrompt(null);
                void executeCreditPayment(
                  txId,
                  mode,
                  amount,
                  selectedWalletId,
                  note,
                );
              }}
            >
              Confirm
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const ExpenseItem = ({
  data,
  walletNameMap,
  theme,
  dimention,
  addConfirm,
  deleteItem,
  addSelected,
  isSelected,
  removeSelected,
  isSelectionActive,
  setMenuPos,
  onOpenImage,
}: {
  data: TransactionType;
  walletNameMap: ReadonlyMap<number, string>;
  theme: CustomPaperTheme;
  dimention: ScaledSize;
  addConfirm: (obj: ConfirmData) => void;
  deleteItem: (id: number) => void;
  addSelected: (id: number) => void;
  removeSelected: (id: number) => void;
  isSelected: boolean;
  isSelectionActive: boolean;
  setMenuPos: (x: number, y: number) => void;
  onOpenImage: (uri: string) => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    setIsExpanded(false);
  }, [data.id]);

  const totalAmount = useMemo(() => getTotalAmount(data), [data]);
  const isInflow = isInflowSubType(data.subExpenseType);
  const isCredit = data.expenseType === "Credit";
  const creditPaid = Number(data.creditPayment) || 0;
  const creditRemaining = isCredit ? Math.max(0, totalAmount - creditPaid) : 0;
  const creditProgress =
    isCredit && totalAmount > 0
      ? Math.min(1, Math.max(0, creditPaid / totalAmount))
      : 0;
  const displayAmount = isCredit ? creditRemaining : totalAmount;

  const locationCoords = useMemo(
    () => extractCoordinates(data.location),
    [data.location],
  );
  const linkedWallets = useMemo(
    () => getTransactionLinkedWallets(data.walletAllocations, walletNameMap),
    [data.walletAllocations, walletNameMap],
  );
  const iconData = {
    Borrow: ["credit-card-outline", 18],
    Lend: ["hand-coin", 18],
    Receive: ["bank-transfer-in", 20],
    Send: ["bank-transfer-out", 20],
  } as const;

  const locationLabel = useMemo(() => {
    if (!data.location) return "";
    return [
      data.location.city,
      data.location.district,
      data.location.state,
      data.location.isoCountryCode,
    ]
      .filter(Boolean)
      .join(", ");
  }, [data.location]);

  return (
    <View style={{ width: "100%" }}>
      <AnimatedCard
        testID="expense-item-card"
        layout={LinearTransition.springify()}
        key={data.id.toString()}
        mode="outlined"
        style={{
          overflow: "hidden",
          borderRadius: 18,
          borderWidth: isSelected ? 1.5 : 1,
          borderColor: isSelected
            ? theme.colors.primary
            : theme.colors.outlineVariant,
          backgroundColor: isSelected
            ? theme.colors.elevation.level2
            : theme.colors.surface,
        }}
        onLongPress={() => addSelected(data.id)}
        onPress={() => {
          if (isSelectionActive) {
            if (isSelected) {
              removeSelected(data.id);
            } else {
              addSelected(data.id);
            }
          } else {
            setIsExpanded((p) => !p);
          }
        }}
      >
        <View style={{ paddingHorizontal: 14, paddingVertical: 12 }}>
          {/* Primary Row: Semantic Icon + Party/Meta + Amount/Menu */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isSelected
                  ? theme.colors.primary
                  : isInflow
                    ? theme.colors.customSuccessContainer
                    : data.subExpenseType === "Send"
                      ? theme.colors.customErrorContainer
                      : theme.colors.primaryContainer,
              }}
            >
              {isSelected ? (
                <Icon
                  size={18}
                  source="check"
                  color={theme.colors.onPrimary}
                />
              ) : (
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "700",
                    color: isInflow
                      ? theme.colors.customOnSuccessContainer
                      : data.subExpenseType === "Send"
                        ? theme.colors.customOnErrorContainer
                        : theme.colors.onPrimaryContainer,
                  }}
                >
                  {(data.toFrom?.trim()?.[0] || "?").toUpperCase()}
                </Text>
              )}
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                variant="titleSmall"
                numberOfLines={isExpanded ? undefined : 1}
                style={{ fontWeight: "600" }}
              >
                {data.toFrom}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 4,
                  marginTop: 2,
                }}
              >
                <Text
                  variant="bodySmall"
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  {data.expenseType}
                </Text>
                <Text
                  variant="bodySmall"
                  style={{ color: theme.colors.outline }}
                >
                  •
                </Text>
                <Text
                  variant="bodySmall"
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  {data.subExpenseType}
                </Text>
                <Text
                  variant="bodySmall"
                  style={{ color: theme.colors.outline }}
                >
                  •
                </Text>
                <Text
                  variant="bodySmall"
                  numberOfLines={1}
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  {formatSmartDate(data.updatedAt)}
                </Text>
              </View>
            </View>

            <View style={{ alignItems: "flex-end", gap: 2 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "700",
                    fontVariant: ["tabular-nums"],
                    color: isInflow
                      ? theme.colors.customSuccess
                      : data.subExpenseType === "Send"
                        ? theme.colors.customError
                        : theme.colors.onSurface,
                  }}
                >
                  {isInflow ? "+" : data.subExpenseType === "Send" ? "−" : ""}₹
                  {indianNumberFormatter.format(displayAmount)}
                </Text>
                <IconButton
                  testID="expense-item-menu-btn"
                  icon="dots-horizontal"
                  size={18}
                  style={{ margin: 0, width: 28, height: 28 }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={(e) => {
                    e.stopPropagation();
                    const { pageX, pageY } = e.nativeEvent;
                    setMenuPos(pageX, pageY + 20);
                  }}
                />
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  paddingRight: 4,
                }}
              >
                {data.amount.length > 1 ? (
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {data.amount.length} items
                  </Text>
                ) : null}
                <Icon
                  source={isExpanded ? "chevron-up" : "chevron-down"}
                  size={15}
                  color={theme.colors.onSurfaceVariant}
                />
              </View>
            </View>
          </View>

          {/* Credit Progress Strip */}
          {isCredit ? (
            <View style={{ marginTop: 10, gap: 5 }}>
              <View
                style={{
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: theme.colors.surfaceVariant,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: "100%",
                    width: `${Math.round(creditProgress * 100)}%`,
                    backgroundColor:
                      creditRemaining === 0
                        ? theme.colors.customSuccess
                        : theme.colors.primary,
                    borderRadius: 2,
                  }}
                />
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  variant="labelSmall"
                  style={{
                    color:
                      creditRemaining === 0
                        ? theme.colors.customSuccess
                        : theme.colors.onSurfaceVariant,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {creditRemaining === 0
                    ? `Settled · ₹${indianNumberFormatter.format(totalAmount)}`
                    : `₹${indianNumberFormatter.format(creditPaid)} paid of ₹${indianNumberFormatter.format(totalAmount)}`}
                </Text>
                {data.interestType !== "None" ? (
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {data.interestType === "Compound"
                      ? `${data.interestRate}% · ${data.interestTime}y (${data.compoundingFrequency})`
                      : `${data.interestRate}% · ${data.interestTime}y (${data.interestType})`}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : data.interestType !== "None" ? (
            <Text
              variant="labelSmall"
              style={{
                color: theme.colors.onSurfaceVariant,
                marginTop: 6,
              }}
            >
              {data.interestType === "Compound"
                ? `${data.interestRate}% p.a. · ${data.interestTime}y (${data.compoundingFrequency})`
                : `${data.interestRate}% p.a. · ${data.interestTime}y (${data.interestType})`}
            </Text>
          ) : null}

          {/* Tags & Location Metadata */}
          {(data.tags && data.tags.length > 0) || locationLabel ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 6,
                marginTop: 8,
              }}
            >
              {data.tags?.map((tag) => (
                <View
                  key={tag}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    borderRadius: 6,
                    backgroundColor: theme.colors.surfaceVariant,
                  }}
                >
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    #{tag}
                  </Text>
                </View>
              ))}
              {locationLabel ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 3,
                    flexShrink: 1,
                  }}
                >
                  <Icon
                    source="map-marker-outline"
                    size={13}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text
                    variant="labelSmall"
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={{
                      color: theme.colors.onSurfaceVariant,
                      flexShrink: 1,
                    }}
                  >
                    {locationLabel}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Expanded Section */}
          {isExpanded ? (
            <Animated.View
              entering={FadeIn.duration(180)}
              exiting={FadeOut.duration(130)}
              layout={LinearTransition.springify()}
              style={{ marginTop: 10 }}
            >
              <Divider style={{ marginBottom: 10 }} />

              {linkedWallets.length > 0 ? (
                <View
                  style={{
                    flexDirection: "row",
                    gap: 6,
                    marginBottom: 10,
                    flexWrap: "wrap",
                  }}
                >
                  {linkedWallets.map((w) => {
                    const hasSnapshot =
                      w.previousBalance !== undefined &&
                      w.nextBalance !== undefined;
                    return (
                      <Surface
                        key={`wallet-${w.walletId}`}
                        testID={`expense-item-wallet-chip-${w.walletId}`}
                        elevation={0}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 6,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: theme.colors.outlineVariant,
                          backgroundColor: theme.colors.surfaceVariant,
                          maxWidth: "100%",
                        }}
                      >
                        <Icon
                          source="wallet-outline"
                          size={14}
                          color={theme.colors.primary}
                        />
                        <Text
                          variant="labelMedium"
                          style={{ fontWeight: "700" }}
                        >
                          {linkedWallets.length > 1
                            ? `${w.name} (₹${indianNumberFormatter.format(w.amount)})`
                            : w.name}
                        </Text>
                        {hasSnapshot ? (
                          <Text
                            testID={`expense-item-wallet-balance-${w.walletId}`}
                            variant="labelSmall"
                            style={{
                              color: theme.colors.onSurfaceVariant,
                              fontVariant: ["tabular-nums"],
                            }}
                          >
                            ₹{indianNumberFormatter.format(w.previousBalance!)}{" "}
                            → ₹{indianNumberFormatter.format(w.nextBalance!)}
                          </Text>
                        ) : null}
                      </Surface>
                    );
                  })}
                </View>
              ) : null}

              <View
                style={{
                  borderRadius: 10,
                  backgroundColor: theme.colors.elevation.level1,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  marginBottom: data.note || locationCoords ? 8 : 0,
                }}
              >
                {data.amount.map((am, index) => (
                  <View
                    key={`${index}-${am.title}`}
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingVertical: 5,
                      borderBottomWidth:
                        index < data.amount.length - 1 ? 1 : 0,
                      borderBottomColor: theme.colors.outlineVariant,
                      gap: 12,
                    }}
                  >
                    <Text
                      variant="bodySmall"
                      style={{ flex: 1, color: theme.colors.onSurface }}
                    >
                      {am.title}
                    </Text>
                    <Text
                      variant="bodySmall"
                      style={{
                        fontWeight: "600",
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      ₹{indianNumberFormatter.format(am.amount)}
                    </Text>
                  </View>
                ))}
              </View>

              {isCredit &&
              Array.isArray(data.creditPayments) &&
              data.creditPayments.length > 0 ? (
                <View
                  testID={`expense-item-credit-history-${data.id}`}
                  style={{
                    borderRadius: 10,
                    backgroundColor: theme.colors.elevation.level1,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    marginTop: 8,
                    marginBottom: data.note || locationCoords ? 8 : 0,
                    gap: 6,
                  }}
                >
                  <Text
                    variant="labelSmall"
                    style={{
                      color: theme.colors.onSurfaceVariant,
                      fontWeight: "700",
                    }}
                  >
                    Payment History ({data.creditPayments.length})
                  </Text>
                  {data.creditPayments.map((entry, idx) => {
                    const typeLabel =
                      entry.type === "reset"
                        ? "Reset to 0"
                        : entry.type === "full"
                          ? "Full payment"
                          : "Partial payment";
                    const amountPrefix = entry.amount >= 0 ? "+" : "−";
                    const walletLabel = entry.walletId
                      ? walletNameMap.get(entry.walletId) ||
                        `Wallet #${entry.walletId}`
                      : null;
                    const hasWalletSnap =
                      entry.walletPreviousBalance !== undefined &&
                      entry.walletNextBalance !== undefined;
                    return (
                      <View
                        key={entry.id || `${data.id}-cp-${idx}`}
                        style={{
                          paddingTop: idx > 0 ? 6 : 0,
                          borderTopWidth: idx > 0 ? 1 : 0,
                          borderTopColor: theme.colors.outlineVariant,
                          gap: 2,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <Text
                            variant="bodySmall"
                            style={{ fontWeight: "600" }}
                          >
                            {typeLabel}
                          </Text>
                          <Text
                            variant="bodySmall"
                            style={{
                              fontWeight: "700",
                              fontVariant: ["tabular-nums"],
                              color:
                                entry.type === "reset"
                                  ? theme.colors.customError
                                  : theme.colors.customSuccess,
                            }}
                          >
                            {amountPrefix}₹
                            {indianNumberFormatter.format(
                              Math.abs(entry.amount),
                            )}
                          </Text>
                        </View>
                        <View
                          style={{
                            flexDirection: "row",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <Text
                            variant="labelSmall"
                            style={{ color: theme.colors.onSurfaceVariant }}
                          >
                            {formatSmartDate(new Date(entry.createdAt))}
                          </Text>
                          {walletLabel ? (
                            <Text
                              variant="labelSmall"
                              style={{
                                color: theme.colors.onSurfaceVariant,
                                fontVariant: ["tabular-nums"],
                              }}
                            >
                              · {walletLabel}
                              {hasWalletSnap
                                ? ` (₹${indianNumberFormatter.format(entry.walletPreviousBalance!)} → ₹${indianNumberFormatter.format(entry.walletNextBalance!)})`
                                : ""}
                            </Text>
                          ) : null}
                        </View>
                        {entry.note ? (
                          <Text
                            variant="labelSmall"
                            style={{
                              color: theme.colors.onSurface,
                              fontStyle: "italic",
                            }}
                          >
                            Note: {entry.note}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {data.note ? (
                <Text
                  variant="bodySmall"
                  style={{
                    color: theme.colors.onSurfaceVariant,
                    marginTop: 2,
                  }}
                >
                  {data.note}
                </Text>
              ) : null}

              {data.noteImages && data.noteImages.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, marginTop: 8 }}
                >
                  {data.noteImages.map((filename, idx) => (
                    <Pressable
                      key={`${data.id}-thumb-${idx}`}
                      testID={`expense-item-image-${idx}`}
                      onPress={(e) => {
                        e.stopPropagation();
                        onOpenImage(getNoteImageUri(filename));
                      }}
                      style={({ pressed }) => ({
                        width: 58,
                        height: 58,
                        borderRadius: 8,
                        overflow: "hidden",
                        borderWidth: 1,
                        borderColor: theme.colors.outlineVariant,
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <Image
                        source={{ uri: getNoteImageUri(filename) }}
                        style={{ width: "100%", height: "100%" }}
                        contentFit="cover"
                      />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}

              {locationCoords ? (
                <View style={{ marginTop: 10, alignItems: "flex-start" }}>
                  <Button
                    testID="expense-item-open-maps-btn"
                    mode="contained-tonal"
                    compact
                    icon="google-maps"
                    onPress={(e) => {
                      e?.stopPropagation?.();
                      openLocationInGoogleMaps(
                        locationCoords.latitude,
                        locationCoords.longitude,
                      );
                    }}
                  >
                    Open in Google Maps
                  </Button>
                </View>
              ) : null}
            </Animated.View>
          ) : null}
        </View>
      </AnimatedCard>
    </View>
  );
};

const stylesFn = () => {
  return StyleSheet.create({
    container: {
      flexGrow: 1,
    },
    fab: {
      position: "absolute",
      margin: 16,
      right: 0,
      bottom: 0,
    },
    summaryFloatingBar: {
      position: "absolute",
      left: 16,
      bottom: 16,
      zIndex: 10,
    },
    summaryFloatingButton: {
      borderRadius: 24,
      elevation: 4,
    },
  });
};
