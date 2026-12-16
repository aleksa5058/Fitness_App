import { useState } from "react";
import { Text } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { Button } from "../forms";
import { Page, s, useToday } from "../ui";
import { RangeControls, useRange } from "../stats-ui";
import { recordedBetween } from "../stats";
import { statsZip } from "../stats-export";
import { localKey } from "../domain";
import { deliverFile, fileStamp, type Destination } from "../local-files";

export default function ExportStats() {
  const db = useSQLiteContext();
  const today = useToday();
  const range = useRange(today);
  const [busy, setBusy] = useState(false);
  const [message, report] = useState("");

  async function send(destination: Destination) {
    if (busy || !range.range) return;
    setBusy(true);
    report("");
    try {
      const now = new Date();
      const bytes = statsZip(
        recordedBetween(db, range.range),
        range.range,
        localKey(today),
        now,
      );
      report(
        await deliverFile(
          "fitness-stats-" + fileStamp(now) + ".zip",
          "application/zip",
          bytes,
          destination,
        ),
      );
    } catch (error) {
      report(
        error instanceof Error
          ? error.message
          : "Could not create the stats export.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page back title="Export Stats">
      <RangeControls value={range} />
      <Text style={s.sub}>
        The ZIP contains records and summaries for the selected range. Anyone
        with the unencrypted file can read it.
      </Text>
      {!!range.range && !busy && (
        <>
          <Button
            title="Save ZIP to folder"
            primary
            onPress={() => void send("save")}
          />
          <Button title="Share ZIP" onPress={() => void send("share")} />
        </>
      )}
      <Text style={s.sub} accessibilityLiveRegion="polite">
        {busy ? "Preparing CSV files…" : message}
      </Text>
    </Page>
  );
}
