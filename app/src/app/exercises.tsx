import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Action, Card, Page, s } from "../ui";
import { Input, Button, useRefresh } from "../forms";
import { exercises, labels } from "../training";
export default function Library() {
  const db = useSQLiteContext();
  useRefresh();
  const [q, set] = useState("");
  const results = exercises(db).filter((e) =>
    [e.name, e.category, e.tags]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <Page back title="Exercises" sub="Your exercise library">
      <Button
        primary
        title="+ New exercise"
        onPress={() => router.push("/exercise")}
      />
      <Input
        label="Search exercises"
        hint="Name, category or tag"
        value={q}
        set={set}
      />
      {results.map((e) => (
        <View style={s.row} key={e.id}>
          <View style={{ flex: 1 }}>
            <Card
              icon="edit-2"
              title={e.name}
              detail={[
                e.category,
                e.tags,
                e.metrics.map((k) => labels[k]).join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
              onPress={() =>
                router.push({ pathname: "/exercise", params: { id: e.id } })
              }
            />
          </View>
          <Action
            icon="play"
            label={"Log " + e.name}
            onPress={() =>
              router.push({
                pathname: "/session",
                params: { kind: "Activity", exercise: e.id },
              })
            }
          />
        </View>
      ))}
      {!results.length && (
        <Card
          icon="activity"
          title={q ? "No matches" : "Start with an exercise"}
          detail={
            q
              ? "Try another search."
              : "Create a lift, walk or other activity and choose what to record."
          }
        />
      )}
    </Page>
  );
}
