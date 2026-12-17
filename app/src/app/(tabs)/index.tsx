import { hydrationTotal } from "../../hydration";
import { questProgress, quests } from "../../planning";
import { activityTotals, history } from "../../training";
import { totals, fmt } from "../../food";
import { localKey, weekRange } from "../../domain";
import { Button, Journal } from "../../forms";
import { useFocusEffect, router } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { goals } from "../../database";
import { Page, Card, s, dayLabel, useToday, field, mint } from "../../ui";
import Icon from "@expo/vector-icons/Feather";
export default function Today() {
  const db = useSQLiteContext();
  const [targets, set] = useState(() => goals(db));
  useFocusEffect(
    useCallback(() => {
      set(goals(db));
    }, [db]),
  );
  const date = useToday(),
    day = localKey(date),
    summary = totals(db, day);
  const burn = activityTotals(db, day);
  const goalsForWeek = quests(db);
  const records = goalsForWeek.length
    ? history(db, { week: weekRange(date) })
    : [];
  const achieved = goalsForWeek.filter(
    (quest) => questProgress(quest, records) >= quest.target,
  ).length;
  const data = [
    ["Consumed", "sun", "kcal", targets.calories],
    ["Activity burn", "activity", "kcal", null],
    ["Protein", "zap", "g", targets.protein],
    ["Weekly Quests", "award", "", null],
  ] as const;
  return (
    <Page title="Today" sub={dayLabel(date)} calendar settings>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {data.map(([title, icon, unit, target]) => (
          <View
            key={title}
            style={[s.card, { flexGrow: 1, width: "46%", padding: 14 }]}
          >
            <View style={[s.row, { gap: 7 }]}>
              <Icon name={icon} color={mint} size={16} />
              <Text style={[s.sub, { fontWeight: "600", flex: 1 }]}>
                {title}
              </Text>
            </View>
            <Text style={s.title}>
              {icon === "sun"
                ? fmt(summary.kcal)
                : icon === "zap"
                  ? fmt(summary.protein)
                  : icon === "activity" && burn.kcal !== null
                    ? fmt(burn.kcal)
                    : icon === "award" && goalsForWeek.length
                      ? achieved + " / " + goalsForWeek.length
                      : "—"}{" "}
              <Text style={s.sub}>{unit}</Text>
            </Text>
            <Text style={s.sub}>
              {target
                ? "of " + target + " target"
                : !unit
                  ? goalsForWeek.length
                    ? "Quests reached this week"
                    : "No active quests"
                  : icon === "activity"
                    ? burn.known
                      ? burn.known < burn.n
                        ? "Partial estimate"
                        : "Logged estimate"
                      : "No estimate"
                    : summary.n
                      ? "Recorded"
                      : "No entries yet"}
            </Text>
            {target !== null && (
              <View
                style={{ height: 4, backgroundColor: field, borderRadius: 4 }}
              >
                <View
                  style={{
                    height: 4,
                    backgroundColor: mint,
                    borderRadius: 4,
                    width: (Math.min(
                      100,
                      ((icon === "sun" ? summary.kcal : summary.protein) /
                        target) *
                        100,
                    ) + "%") as `${number}%`,
                  }}
                />
              </View>
            )}
          </View>
        ))}
      </View>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Button
            title={fmt(hydrationTotal(db, day)) + " mL · Log drink"}
            onPress={() =>
              router.push({ pathname: "/hydration", params: { day } })
            }
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Log activity"
            onPress={() =>
              router.push({
                pathname: "/session",
                params: { kind: "Activity", day },
              })
            }
          />
        </View>
      </View>
      <Text style={s.label}>Today’s journal</Text>
      <Journal day={day} />
      {!targets.calories && !targets.protein && (
        <Card
          title="Set daily targets"
          detail="Choose a calorie or protein goal."
          icon="target"
          onPress={() => router.push("/settings")}
        />
      )}
    </Page>
  );
}
