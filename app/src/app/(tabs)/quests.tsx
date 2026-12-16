import { useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Action, Page, Card, useToday, s } from "../../ui";
import { shift, monday, localKey, weekRange, displayDate } from "../../domain";
import { Button, useRefresh } from "../../forms";
import {
  questMetrics,
  questProgress,
  quests,
  requiredWorkoutProgress,
} from "../../planning";
import { history } from "../../training";
import { fmt } from "../../food";

const label = (date: Date) => displayDate(localKey(date));
export default function Quests() {
  const today = useToday();
  const db = useSQLiteContext();
  useRefresh();
  const [week, setWeek] = useState<Date | null>(null);
  const start = monday(week ?? today);
  const goals = quests(db);
  const logs = goals.length ? history(db, { week: weekRange(start) }) : [];
  return (
    <Page title="Weekly Quests">
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Action
          icon="chevron-left"
          label="Previous week"
          onPress={() => setWeek(shift(start, -7))}
        />
        <Text style={[s.sub, { flex: 1, textAlign: "center" }]}>
          {label(start)} – {label(shift(start, 6))}
        </Text>
        <Action
          icon="chevron-right"
          label="Next week"
          onPress={() => setWeek(shift(start, 7))}
        />
      </View>
      {localKey(start) !== localKey(monday(today)) && (
        <Button title="This week" onPress={() => setWeek(null)} />
      )}
      <Button
        title="+ New Quest"
        primary
        onPress={() => router.push("/quest")}
      />
      {goals.map((quest) => {
        const progress = questProgress(quest, logs);
        const requirements = requiredWorkoutProgress(quest.requirements, logs);
        const filter =
          quest.filter_kind === "workout"
            ? (db.getFirstSync<{ name: string }>(
                "SELECT name FROM workouts WHERE id=?",
                quest.filter_value,
              )?.name ?? "Archived Workout")
            : quest.filter_value;
        return (
          <Card
            key={quest.id}
            title={quest.name}
            icon={progress >= quest.target ? "check-circle" : "award"}
            detail={
              fmt(progress) +
              " / " +
              fmt(quest.target) +
              " " +
              questMetrics[quest.metric][1] +
              (requirements.length
                ? "\n" +
                  requirements
                    .map(
                      (item) =>
                        item.workout_name +
                        " · " +
                        item.completed +
                        " / " +
                        item.required,
                    )
                    .join("\n")
                : filter
                  ? " · " + filter
                  : "")
            }
            onPress={() =>
              router.push({ pathname: "/quest", params: { id: quest.id } })
            }
          />
        );
      })}
      {!goals.length && (
        <Text style={s.sub}>
          Set a weekly target for completed Workouts, activity count, distance
          or time.
        </Text>
      )}
    </Page>
  );
}
