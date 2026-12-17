import { SubExpenseType } from "@/constants/expense";
import { CustomPaperTheme } from "@/constants/paperTheme";
import { getTransactions } from "@/db";
import { log } from "@/lib/log";
import { indianNumberFormatter } from "@/lib/numFormator";
import {
  computePeriodStats,
  getPeriodStartDate,
  PeriodStats,
  STATS_TIME_PERIODS,
  StatsTimePeriod,
} from "@/lib/statsUtils";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import {
  BarChart,
  barDataItem,
  PieChart,
  pieDataItem,
} from "react-native-gifted-charts";
import {
  Appbar,
  Chip,
  Divider,
  Icon,
  SegmentedButtons,
  Surface,
  Text,
  useTheme,
} from "react-native-paper";

type BreakdownMode = "amount" | "count";
type PartyMode = "outflow" | "inflow";

export default function StatsScreen() {
  const theme = useTheme<CustomPaperTheme>();
  const { width } = useWindowDimensions();

  const [timePeriod, setTimePeriod] = useState<StatsTimePeriod>("This Month");
  const [breakdownMode, setBreakdownMode] = useState<BreakdownMode>("amount");
  const [partyMode, setPartyMode] = useState<PartyMode>("outflow");
  const [isLoading, setIsLoading] = useState(false);
  const [stats, setStats] = useState<PeriodStats>(() =>
    computePeriodStats([], "This Month"),
  );

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const startDate = getPeriodStartDate(timePeriod);
      const rows = await getTransactions({
        timeRange: startDate ? { start: startDate } : undefined,
        limit: 5000,
      });
      setStats(computePeriodStats(rows, timePeriod));
    } catch (err) {
      log.error("Failed to load stats:", err);
    } finally {
      setIsLoading(false);
    }
  }, [timePeriod]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const subTypeColors: Record<SubExpenseType, string> = useMemo(
    () => ({
      Send: theme.colors.customError,
      Receive: theme.colors.customSuccess,
      Lend: theme.colors.tertiary,
      Borrow: theme.colors.primary,
    }),
    [theme.colors],
  );

  const pieData: pieDataItem[] = useMemo(() => {
    const nonZero = stats.subTypeBreakdown.filter((item) =>
      breakdownMode === "amount" ? item.amount > 0 : item.count > 0,
    );
    return nonZero.map((item) => ({
      value: breakdownMode === "amount" ? item.amount : item.count,
      color: subTypeColors[item.subExpenseType],
    }));
  }, [stats.subTypeBreakdown, breakdownMode, subTypeColors]);

  const barData: barDataItem[] = useMemo(() => {
    const items: barDataItem[] = [];
    const barWidth = stats.cashflowSeries.length > 8 ? 8 : 11;
    const groupSpacing = stats.cashflowSeries.length > 8 ? 14 : 20;

    stats.cashflowSeries.forEach((bucket) => {
      items.push({
        value: bucket.inflow,
        label: bucket.label,
        spacing: 3,
        labelWidth: barWidth * 2 + 12,
        labelTextStyle: {
          color: theme.colors.onSurfaceVariant,
          fontSize: 11,
        },
        frontColor: theme.colors.customSuccess,
      });
      items.push({
        value: bucket.outflow,
        spacing: groupSpacing,
        frontColor: theme.colors.primary,
      });
    });

    return items;
  }, [stats.cashflowSeries, theme.colors]);

  const activeParties =
    partyMode === "outflow" ? stats.topOutflowParties : stats.topInflowParties;
  const chartWidth = Math.max(220, width - 84);
  const netPrefix =
    stats.netTotal > 0 ? "+" : stats.netTotal < 0 ? "−" : "";
  const hasCreditActivity =
    stats.creditHealth.openCount > 0 || stats.creditHealth.settledCount > 0;
  const totalGrossVolume = stats.subTypeBreakdown.reduce(
    (s, it) => s + it.amount,
    0,
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Appbar.Header style={{ backgroundColor: theme.colors.background }}>
        <Appbar.Content
          title="Stats"
          titleStyle={{ fontWeight: "700" }}
          style={{ marginLeft: 8 }}
        />
        <Appbar.Action
          icon="refresh"
          size={20}
          style={{
            backgroundColor: theme.colors.surfaceVariant,
            marginRight: 10,
          }}
          disabled={isLoading}
          onPress={loadData}
          accessibilityLabel="Refresh stats"
        />
      </Appbar.Header>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 14,
          paddingBottom: 32,
          gap: 14,
        }}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={loadData} />
        }
      >
        {/* Time Period Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
        >
          {STATS_TIME_PERIODS.map((period) => {
            const active = period === timePeriod;
            return (
              <Pressable
                key={period}
                testID={`stats-period-${period}`}
                onPress={() => setTimePeriod(period)}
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
                  {period}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {stats.txCount === 0 ? (
          <Surface
            elevation={0}
            style={{
              borderRadius: 18,
              borderWidth: 1,
              borderColor: theme.colors.outlineVariant,
              backgroundColor: theme.colors.surface,
              paddingVertical: 44,
              paddingHorizontal: 24,
              alignItems: "center",
              gap: 10,
            }}
          >
            <Surface
              elevation={0}
              style={{
                width: 60,
                height: 60,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.colors.surfaceVariant,
              }}
            >
              <Icon
                source="chart-box-outline"
                size={28}
                color={theme.colors.onSurfaceVariant}
              />
            </Surface>
            <Text variant="titleMedium" style={{ fontWeight: "600" }}>
              No data for {timePeriod}
            </Text>
            <Text
              variant="bodySmall"
              style={{
                color: theme.colors.onSurfaceVariant,
                textAlign: "center",
                maxWidth: 260,
              }}
            >
              Try selecting another time period or add a transaction to see
              cashflow trends and breakdowns.
            </Text>
          </Surface>
        ) : (
          <>
            {/* KPI Summary Card */}
            <Surface
              elevation={0}
              style={{
                borderRadius: 18,
                borderWidth: 1,
                borderColor: theme.colors.outlineVariant,
                backgroundColor: theme.colors.surface,
                padding: 16,
                gap: 14,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                }}
              >
                <View>
                  <Text
                    variant="labelSmall"
                    style={{
                      color: theme.colors.onSurfaceVariant,
                      letterSpacing: 0.3,
                    }}
                  >
                    Net Cashflow · {timePeriod}
                  </Text>
                  <Text
                    variant="headlineMedium"
                    style={{
                      fontWeight: "700",
                      fontVariant: ["tabular-nums"],
                      color:
                        stats.netTotal >= 0
                          ? theme.colors.customSuccess
                          : theme.colors.customError,
                      marginTop: 2,
                    }}
                  >
                    {netPrefix}₹
                    {indianNumberFormatter.format(Math.abs(stats.netTotal))}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text variant="labelMedium" style={{ fontWeight: "600" }}>
                    {stats.txCount}{" "}
                    {stats.txCount === 1 ? "transaction" : "transactions"}
                  </Text>
                  <Text
                    variant="labelSmall"
                    style={{
                      color: theme.colors.onSurfaceVariant,
                      fontVariant: ["tabular-nums"],
                      marginTop: 2,
                    }}
                  >
                    Avg ₹{indianNumberFormatter.format(stats.avgTxAmount)}
                  </Text>
                </View>
              </View>

              <Divider />

              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    Total In
                  </Text>
                  <Text
                    variant="titleMedium"
                    style={{
                      fontWeight: "700",
                      color: theme.colors.customSuccess,
                      fontVariant: ["tabular-nums"],
                      marginTop: 2,
                    }}
                  >
                    +₹{indianNumberFormatter.format(stats.inflowTotal)}
                  </Text>
                </View>
                <View
                  style={{
                    width: 1,
                    height: 30,
                    backgroundColor: theme.colors.outlineVariant,
                    marginHorizontal: 14,
                  }}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    Total Out
                  </Text>
                  <Text
                    variant="titleMedium"
                    style={{
                      fontWeight: "700",
                      color: theme.colors.onSurface,
                      fontVariant: ["tabular-nums"],
                      marginTop: 2,
                    }}
                  >
                    ₹{indianNumberFormatter.format(stats.outflowTotal)}
                  </Text>
                </View>
              </View>
            </Surface>

            {/* Cashflow Trend BarChart */}
            {barData.length > 0 ? (
              <Surface
                elevation={0}
                style={{
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: theme.colors.outlineVariant,
                  backgroundColor: theme.colors.surface,
                  padding: 16,
                  gap: 12,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text variant="titleSmall" style={{ fontWeight: "700" }}>
                    Cashflow Trend
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: theme.colors.customSuccess,
                        }}
                      />
                      <Text
                        variant="labelSmall"
                        style={{ color: theme.colors.onSurfaceVariant }}
                      >
                        In
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: theme.colors.primary,
                        }}
                      />
                      <Text
                        variant="labelSmall"
                        style={{ color: theme.colors.onSurfaceVariant }}
                      >
                        Out
                      </Text>
                    </View>
                  </View>
                </View>

                <BarChart
                  data={barData}
                  width={chartWidth}
                  height={160}
                  barWidth={stats.cashflowSeries.length > 8 ? 8 : 11}
                  roundedTop
                  noOfSections={4}
                  xAxisThickness={1}
                  yAxisThickness={0}
                  xAxisColor={theme.colors.outlineVariant}
                  rulesColor={theme.colors.outlineVariant}
                  rulesType="dashed"
                  yAxisTextStyle={{
                    color: theme.colors.onSurfaceVariant,
                    fontSize: 10,
                  }}
                  isAnimated
                />
              </Surface>
            ) : null}

            {/* Subtype Breakdown Donut + Toggle */}
            <Surface
              elevation={0}
              style={{
                borderRadius: 18,
                borderWidth: 1,
                borderColor: theme.colors.outlineVariant,
                backgroundColor: theme.colors.surface,
                padding: 16,
                gap: 14,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <Text variant="titleSmall" style={{ fontWeight: "700" }}>
                  By Type
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    backgroundColor: theme.colors.surfaceVariant,
                    borderRadius: 999,
                    padding: 3,
                    gap: 2,
                  }}
                >
                  {(["amount", "count"] as const).map((mode) => {
                    const active = breakdownMode === mode;
                    return (
                      <Pressable
                        key={mode}
                        onPress={() => setBreakdownMode(mode)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                          borderRadius: 999,
                          backgroundColor: active
                            ? theme.colors.surface
                            : "transparent",
                        }}
                      >
                        <Text
                          variant="labelMedium"
                          style={{
                            fontWeight: "600",
                            color: active
                              ? theme.colors.onSurface
                              : theme.colors.onSurfaceVariant,
                          }}
                        >
                          {mode === "amount" ? "Amount" : "Count"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                }}
              >
                <PieChart
                  data={pieData}
                  donut
                  radius={58}
                  innerRadius={38}
                  innerCircleColor={theme.colors.surface}
                  centerLabelComponent={() => (
                    <View style={{ alignItems: "center" }}>
                      <Text
                        variant="labelSmall"
                        style={{ color: theme.colors.onSurfaceVariant }}
                      >
                        {breakdownMode === "amount" ? "Volume" : "Total"}
                      </Text>
                      <Text
                        variant="labelMedium"
                        style={{
                          fontWeight: "700",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {breakdownMode === "amount"
                          ? `₹${indianNumberFormatter.format(totalGrossVolume)}`
                          : stats.txCount}
                      </Text>
                    </View>
                  )}
                />

                <View style={{ flex: 1, gap: 8 }}>
                  {stats.subTypeBreakdown.map((item) => {
                    const val =
                      breakdownMode === "amount"
                        ? `₹${indianNumberFormatter.format(item.amount)}`
                        : `${item.count}`;
                    const pct =
                      breakdownMode === "amount"
                        ? item.amountSharePct
                        : item.countSharePct;
                    return (
                      <View
                        key={item.subExpenseType}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <View
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 3,
                              backgroundColor:
                                subTypeColors[item.subExpenseType],
                            }}
                          />
                          <Text variant="bodySmall">{item.subExpenseType}</Text>
                        </View>
                        <Text
                          variant="bodySmall"
                          style={{
                            fontWeight: "600",
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {val}{" "}
                          <Text
                            variant="labelSmall"
                            style={{ color: theme.colors.onSurfaceVariant }}
                          >
                            ({pct}%)
                          </Text>
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </Surface>

            {/* Credit Health Card */}
            {hasCreditActivity ? (
              <Surface
                elevation={0}
                style={{
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: theme.colors.outlineVariant,
                  backgroundColor: theme.colors.surface,
                  padding: 16,
                  gap: 12,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text variant="titleSmall" style={{ fontWeight: "700" }}>
                    Credit Status
                  </Text>
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {stats.creditHealth.openCount} open ·{" "}
                    {stats.creditHealth.settledCount} settled
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1 }}>
                    <Text
                      variant="labelSmall"
                      style={{ color: theme.colors.onSurfaceVariant }}
                    >
                      To Receive (Lent)
                    </Text>
                    <Text
                      variant="titleMedium"
                      style={{
                        fontWeight: "700",
                        color: theme.colors.customSuccess,
                        fontVariant: ["tabular-nums"],
                        marginTop: 2,
                      }}
                    >
                      ₹
                      {indianNumberFormatter.format(
                        stats.creditHealth.receivablePending,
                      )}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 1,
                      height: 30,
                      backgroundColor: theme.colors.outlineVariant,
                      marginHorizontal: 14,
                    }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      variant="labelSmall"
                      style={{ color: theme.colors.onSurfaceVariant }}
                    >
                      To Pay (Borrowed)
                    </Text>
                    <Text
                      variant="titleMedium"
                      style={{
                        fontWeight: "700",
                        color: theme.colors.customError,
                        fontVariant: ["tabular-nums"],
                        marginTop: 2,
                      }}
                    >
                      ₹
                      {indianNumberFormatter.format(
                        stats.creditHealth.payablePending,
                      )}
                    </Text>
                  </View>
                </View>
              </Surface>
            ) : null}

            {/* Top Counterparties (Ranked Horizontal Bars) */}
            <Surface
              elevation={0}
              style={{
                borderRadius: 18,
                borderWidth: 1,
                borderColor: theme.colors.outlineVariant,
                backgroundColor: theme.colors.surface,
                padding: 16,
                gap: 12,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <Text variant="titleSmall" style={{ fontWeight: "700" }}>
                  Top Counterparties
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    backgroundColor: theme.colors.surfaceVariant,
                    borderRadius: 999,
                    padding: 3,
                    gap: 2,
                  }}
                >
                  {(["outflow", "inflow"] as const).map((mode) => {
                    const active = partyMode === mode;
                    return (
                      <Pressable
                        key={mode}
                        onPress={() => setPartyMode(mode)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                          borderRadius: 999,
                          backgroundColor: active
                            ? theme.colors.surface
                            : "transparent",
                        }}
                      >
                        <Text
                          variant="labelMedium"
                          style={{
                            fontWeight: "600",
                            color: active
                              ? theme.colors.onSurface
                              : theme.colors.onSurfaceVariant,
                          }}
                        >
                          {mode === "outflow" ? "Sent" : "Received"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {activeParties.length === 0 ? (
                <Text
                  variant="bodySmall"
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  No {partyMode === "outflow" ? "outgoing" : "incoming"}{" "}
                  transactions in this period.
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {activeParties.map((party) => (
                    <View key={party.name} style={{ gap: 5 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <Text
                          variant="bodyMedium"
                          numberOfLines={1}
                          style={{ flex: 1, fontWeight: "500" }}
                        >
                          {party.name}
                        </Text>
                        <Text
                          variant="bodySmall"
                          style={{
                            fontWeight: "600",
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          ₹{indianNumberFormatter.format(party.amount)}{" "}
                          <Text
                            variant="labelSmall"
                            style={{ color: theme.colors.onSurfaceVariant }}
                          >
                            · {party.count} tx
                          </Text>
                        </Text>
                      </View>
                      <View
                        style={{
                          height: 5,
                          borderRadius: 3,
                          backgroundColor: theme.colors.surfaceVariant,
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            height: "100%",
                            width: `${party.sharePct}%`,
                            borderRadius: 3,
                            backgroundColor:
                              partyMode === "inflow"
                                ? theme.colors.customSuccess
                                : theme.colors.primary,
                          }}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Surface>

            {/* Top Tags */}
            {stats.topTags.length > 0 ? (
              <Surface
                elevation={0}
                style={{
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: theme.colors.outlineVariant,
                  backgroundColor: theme.colors.surface,
                  padding: 16,
                  gap: 12,
                }}
              >
                <Text variant="titleSmall" style={{ fontWeight: "700" }}>
                  Top Tags
                </Text>
                <View style={{ gap: 10 }}>
                  {stats.topTags.map((tagItem) => (
                    <View key={tagItem.tag} style={{ gap: 5 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <Text
                          variant="bodyMedium"
                          numberOfLines={1}
                          style={{ flex: 1, fontWeight: "500" }}
                        >
                          #{tagItem.tag}
                        </Text>
                        <Text
                          variant="bodySmall"
                          style={{
                            fontWeight: "600",
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          ₹{indianNumberFormatter.format(tagItem.amount)}{" "}
                          <Text
                            variant="labelSmall"
                            style={{ color: theme.colors.onSurfaceVariant }}
                          >
                            · {tagItem.count} tx
                          </Text>
                        </Text>
                      </View>
                      <View
                        style={{
                          height: 5,
                          borderRadius: 3,
                          backgroundColor: theme.colors.surfaceVariant,
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            height: "100%",
                            width: `${tagItem.sharePct}%`,
                            borderRadius: 3,
                            backgroundColor: theme.colors.secondary,
                          }}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </Surface>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
