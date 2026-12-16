import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { Page, s } from "../ui";
import { Button, Input, Options } from "../forms";
import { numberValue } from "../domain";
import { reminderSettings, type ReminderSettings } from "../planning";
import { requestReminders, syncReminders } from "../reminders";

export default function Reminders() {
  const db = useSQLiteContext();
  const [settings, set] = useState(() => reminderSettings(db));
  const [percent, setPercent] = useState(String(settings.threshold));
  const [message, report] = useState("");
  const [busy, setBusy] = useState(false);

  async function apply() {
    if (busy) return;
    report("");
    let threshold;
    try {
      threshold = numberValue(percent);
      if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100)
        throw Error();
    } catch {
      report("Enter a whole percent from 1 to 100.");
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(settings.weekly_time)) {
      report("Enter the Sunday reminder time as HH:MM.");
      return;
    }
    setBusy(true);
    try {
      db.runSync(
        "UPDATE reminder_settings SET workouts=?,weekly=?,weekly_time=?,calories=?,threshold=? WHERE id=1",
        settings.workouts,
        settings.weekly,
        settings.weekly_time,
        settings.calories,
        threshold,
      );
      const enabled = settings.workouts || settings.weekly || settings.calories;
      const permitted = !enabled || (await requestReminders());
      await syncReminders(db);
      report(
        permitted
          ? "Reminder preferences saved."
          : "Preferences saved. Android notification permission is off. Enable it in device settings.",
      );
    } catch {
      report("Could not apply reminders. Try saving again.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(key: "workouts" | "weekly" | "calories", label: string) {
    return (
      <View style={s.card}>
        <Text style={s.text}>{label}</Text>
        <Options
          items={["Off", "On"]}
          current={settings[key] ? "On" : "Off"}
          onChange={(option) =>
            set(
              (old): ReminderSettings => ({
                ...old,
                [key]: option === "On" ? 1 : 0,
              }),
            )
          }
        />
      </View>
    );
  }
  return (
    <Page back title="Reminders" sub="Device-local notifications">
      {toggle("workouts", "Planned Workout reminders")}
      {toggle("weekly", "Sunday Quest review")}
      {!!settings.weekly && (
        <Input
          label="Sunday time · HH:MM"
          value={settings.weekly_time}
          set={(weekly_time) => set({ ...settings, weekly_time })}
          limit={5}
        />
      )}
      {toggle("calories", "Calorie check-in")}
      {!!settings.calories && (
        <Input
          label="Percent of daily calorie reference"
          value={percent}
          set={setPercent}
          numeric
          limit={3}
        />
      )}
      <Text style={s.sub}>
        Android may delay reminders to save battery. The calorie check-in uses
        today’s food saves and your daily calorie target.
      </Text>
      <Button
        primary
        title={busy ? "Saving…" : "Save preferences"}
        onPress={() => void apply()}
      />
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {message}
        </Text>
      )}
      {message.includes("permission") && (
        <Button
          title="Open Android app settings"
          onPress={() => void Linking.openSettings()}
        />
      )}
    </Page>
  );
}
