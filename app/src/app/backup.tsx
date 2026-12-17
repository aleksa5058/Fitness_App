import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Constants from "expo-constants";
import { strToU8 } from "fflate";
import { Button } from "../forms";
import { Page, s } from "../ui";
import { displayDate, localKey } from "../domain";
import {
  backupMaxBytes,
  readBackup,
  replaceFromBackup,
  snapshotBackup,
  type Backup,
} from "../backup";
import {
  deliverFile,
  fileStamp,
  pickJsonText,
  type Destination,
} from "../local-files";
import { syncReminders } from "../reminders";

export default function BackupScreen() {
  const db = useSQLiteContext();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const restore = mode === "restore";
  const [pending, setPending] = useState<{
    name: string;
    backup: Backup;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, report] = useState("");

  async function download(destination: Destination) {
    if (busy) return;
    setBusy(true);
    report("");
    try {
      const now = new Date();
      const backup = snapshotBackup(
        db,
        Constants.expoConfig?.version ?? "1.0.0",
        now,
      );
      const bytes = strToU8(JSON.stringify(backup));
      if (bytes.byteLength > backupMaxBytes)
        throw Error("This backup exceeds the 32 MiB restore limit.");
      report(
        await deliverFile(
          "fitness-backup-" + fileStamp(now) + ".json",
          "application/json",
          bytes,
          destination,
        ),
      );
    } catch (error) {
      report(
        error instanceof Error ? error.message : "Could not export backup.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function open() {
    if (busy) return;
    setBusy(true);
    setPending(null);
    report("");
    try {
      const file = await pickJsonText(backupMaxBytes);
      if (file) setPending({ name: file.name, backup: readBackup(file.text) });
    } catch (error) {
      report(error instanceof Error ? error.message : "Could not read backup.");
    } finally {
      setBusy(false);
    }
  }

  async function apply(backup: Backup) {
    setBusy(true);
    report("");
    try {
      replaceFromBackup(db, backup);
      setPending(null);
      try {
        await syncReminders(db);
        report("Backup restored.");
      } catch {
        report(
          "Backup restored. Open Settings → Reminders to refresh local notifications.",
        );
      }
    } catch {
      report("Restore failed. Your current data is intact.");
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!pending || busy) return;
    Alert.alert(
      "Replace local data?",
      "This restores the selected backup and replaces all records, plans and settings on this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore backup",
          style: "destructive",
          onPress: () => void apply(pending.backup),
        },
      ],
    );
  }

  const data = pending?.backup.tables;
  return (
    <Page back title={restore ? "Restore Backup" : "Export Backup"}>
      {restore ? (
        <>
          <Text style={s.sub}>
            Select a full Fitness Tracker JSON backup to preview its contents.
            Restoring replaces this device’s app data.
          </Text>
          {!busy && (
            <Button
              title="Select backup file"
              primary
              onPress={() => void open()}
            />
          )}
          {pending && data && (
            <View style={s.card}>
              <Text style={s.text}>{pending.name}</Text>
              <Text style={s.sub}>
                {displayDate(localKey(new Date(pending.backup.createdAt)))} ·
                App {pending.backup.appVersion} · Schema{" "}
                {pending.backup.schemaVersion}
              </Text>
              <Text style={s.sub}>
                {data.food_definitions.length} foods · {data.food_logs.length}{" "}
                food logs · {data.supplement_logs.length} supplement logs
              </Text>
              <Text style={s.sub}>
                {data.exercises.length} exercises · {data.workouts.length}{" "}
                Workout templates · {data.training_logs.length} completed
                sessions and activities
              </Text>
              <Text style={s.sub}>
                {data.workout_plans.length} plans · {data.quests.length} Quests
                · {data.body_measurements.length} measurements
              </Text>
              <Text style={s.sub}>
                {data.recipes.length} recipes · {data.hydration_logs.length}{" "}
                hydration entries
              </Text>
              <Text style={s.sub}>
                Includes local app settings and reminder preferences.
              </Text>
            </View>
          )}
          {pending && !busy && (
            <Button
              title="Replace data with this backup"
              danger
              onPress={confirm}
            />
          )}
        </>
      ) : (
        <>
          <Text style={s.sub}>
            The JSON backup includes all records, definitions, plans, Quests and
            app settings. Anyone with the unencrypted file can read it.
          </Text>
          {!busy && (
            <>
              <Button
                title="Save backup to folder"
                primary
                onPress={() => void download("save")}
              />
              <Button
                title="Share backup"
                onPress={() => void download("share")}
              />
            </>
          )}
        </>
      )}
      <Text style={s.sub} accessibilityLiveRegion="polite">
        {busy ? "Working…" : message}
      </Text>
    </Page>
  );
}
