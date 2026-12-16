import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { Text } from "react-native";
import { Page, Card, s } from "../ui";
import { Button, Input, When, save, remove, useRefresh } from "../forms";
import {
  displayDate,
  localKey,
  numberValue,
  parseDisplayDate,
} from "../domain";
import { stamp, timeNow } from "../food";
import { plans, savePlan } from "../planning";
import { refreshReminders } from "../reminders";

export default function PlanEditor() {
  const db = useSQLiteContext();
  const route = useLocalSearchParams<{
    id?: string;
    day?: string;
    template?: string;
  }>();
  useRefresh();
  const old = route.id
    ? plans(db).find((plan) => plan.id === route.id)
    : undefined;
  const [id] = useState(() => old?.id ?? randomUUID());
  const workouts = db.getAllSync<{ id: string; name: string }>(
    "SELECT id,name FROM workouts ORDER BY name COLLATE NOCASE",
  );
  const [workout, choose] = useState(old?.workout_id ?? route.template ?? "");
  const [day, setDay] = useState(
    displayDate(old?.local_date ?? route.day ?? localKey(new Date())),
  );
  const [time, setTime] = useState(old?.local_time ?? timeNow());
  const [lead, setLead] = useState(String(old?.lead_minutes ?? 60));
  const selected = workouts.find((item) => item.id === workout);

  function submit(skipped: 0 | 1) {
    if (!selected) throw Error("Choose a Workout.");
    const date = stamp(parseDisplayDate(day) ?? "", time);
    savePlan(db, {
      id,
      workout_id: workout,
      local_date: date.local_date,
      local_time: date.local_time,
      lead_minutes: numberValue(lead),
      skipped,
    });
    refreshReminders(db);
  }

  return (
    <Page back title={old ? "Workout plan" : "Schedule Workout"}>
      {old?.completed_id ? (
        <>
          <Card
            title={old.name}
            detail={
              displayDate(old.local_date) +
              " · " +
              old.local_time +
              " · Completed"
            }
            icon="check-circle"
          />
          <Button
            title="View completed session"
            primary
            onPress={() =>
              router.push({
                pathname: "/session",
                params: { id: old.completed_id! },
              })
            }
          />
        </>
      ) : (
        <>
          {selected ? (
            <Card
              title={selected.name}
              detail="Tap to choose a different Workout"
              icon="layers"
              onPress={() => choose("")}
            />
          ) : (
            workouts.map((item) => (
              <Card
                key={item.id}
                title={item.name}
                detail="Schedule this Workout"
                icon="layers"
                onPress={() => choose(item.id)}
              />
            ))
          )}
          {!workouts.length && (
            <Button
              title="Build Workout"
              onPress={() => router.push("/workout")}
            />
          )}
          <When {...{ day, time, setDay, setTime }} />
          <Input
            label="Reminder lead (minutes)"
            value={lead}
            set={setLead}
            numeric
            limit={5}
          />
          <Text style={s.sub}>
            Enable Workout reminders in Settings. A reminder needs a future
            delivery time.
          </Text>
          <Button
            primary
            title={
              old?.skipped
                ? "Reschedule Workout"
                : old
                  ? "Save plan"
                  : "Schedule Workout"
            }
            onPress={() => save(() => submit(0))}
          />
          {old && !old.skipped && (
            <>
              <Button
                title="Log completed Workout"
                onPress={() =>
                  router.push({
                    pathname: "/session",
                    params: {
                      plan: old.id,
                      template: old.workout_id,
                      day: old.local_date,
                      time: old.local_time,
                    },
                  })
                }
              />
              <Button
                title="Skip plan"
                onPress={() =>
                  save(() => {
                    db.runSync(
                      "UPDATE workout_plans SET skipped=1 WHERE id=? AND completed_id IS NULL",
                      old.id,
                    );
                    refreshReminders(db);
                  })
                }
              />
            </>
          )}
        </>
      )}
      {old && (
        <Button
          title="Delete plan"
          danger
          onPress={() =>
            remove(() => {
              db.runSync("DELETE FROM workout_plans WHERE id=?", old.id);
              refreshReminders(db);
            }, "Delete this plan? Completed sessions stay in the journal.")
          }
        />
      )}
    </Page>
  );
}
