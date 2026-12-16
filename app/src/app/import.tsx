import { useState } from "react";
import { Text, View } from "react-native";
import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { useSQLiteContext } from "expo-sqlite";
import { Page, s } from "../ui";
import { Button, Options } from "../forms";
import { type Food, preview, importRows, maxBytes } from "../food";
export default function Import() {
  const db = useSQLiteContext();
  const [report, set] = useState<ReturnType<typeof preview> | null>(null),
    [message, say] = useState(""),
    [strategy, pick] = useState("Skip matches"),
    [busy, wait] = useState(false);
  async function open() {
    if (busy) return;
    wait(true);
    set(null);
    say("");
    pick("Skip matches");
    try {
      const result = await getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0],
        file = new File(asset.uri);
      try {
        if (!asset.name.toLowerCase().endsWith(".json"))
          throw Error("Choose a .json file.");
        if (!file.size || file.size > maxBytes)
          throw Error("Choose a nonempty file up to 1 MiB.");
        const raw = await file.text();
        set(
          preview(
            raw,
            db.getAllSync<Food>("SELECT * FROM food_definitions"),
            randomUUID,
          ),
        );
      } catch (e) {
        say(e instanceof Error ? e.message : "Could not read this catalog.");
      } finally {
        if (file.uri.startsWith(Paths.cache.uri + "/")) {
          try {
            file.delete();
          } catch {
            /* OS cache cleanup */
          }
        }
      }
    } finally {
      wait(false);
    }
  }
  const matches = report?.rows.filter((r) => r.similar) ?? [],
    include = strategy === "Import separately";
  const count = (report?.rows.length ?? 0) - (include ? 0 : matches.length);
  function submit() {
    if (!report || busy) return;
    try {
      const n = importRows(db, report.rows, include);
      const skipped = report.duplicate + report.rows.length - n;
      say(
        `Imported ${n} ${n === 1 ? "food" : "foods"}. Skipped ${skipped} duplicate${skipped === 1 ? "" : "s"} and ${report.invalid} invalid row${report.invalid === 1 ? "" : "s"}.`,
      );
      set(null);
    } catch {
      say("Import failed. No changes saved. Choose the file again.");
      set(null);
    }
  }
  return (
    <Page title="Import JSON" back sub="Food library only">
      <Text style={s.sub}>
        Choose a v1 food catalog up to 1 MiB and 2,000 foods. Existing foods and
        logs are never replaced.
      </Text>
      <Button
        title={busy ? "Reading…" : "Select JSON file"}
        onPress={() =>
          open().catch(() => say("Cannot open the document picker. Try again."))
        }
      />
      {!!message && <Text style={s.text}>{message}</Text>}
      {report && (
        <>
          <View style={s.card}>
            <Text style={s.text}>
              {report.rows.length + report.duplicate} valid · {report.invalid}{" "}
              invalid
            </Text>
            <Text style={s.sub}>
              {report.rows.length - matches.length} new · {report.duplicate}{" "}
              skipped by ID · {matches.length} matching names
            </Text>
            {report.rows.slice(0, 6).map((r) => (
              <Text key={r.food.id} style={s.sub}>
                {r.food.name} · {r.food.kcal} kcal / {r.food.basis}{" "}
                {r.food.unit}
              </Text>
            ))}
          </View>
          {!!matches.length && (
            <>
              <Text style={s.text}>Matching names</Text>
              <Text style={s.sub}>
                {matches
                  .slice(0, 10)
                  .map((r) => r.food.name)
                  .join(", ")}
                {matches.length > 10 ? "…" : ""}
              </Text>
              <Options
                items={["Skip matches", "Import separately"]}
                current={strategy}
                onChange={pick}
              />
            </>
          )}
          {count ? (
            <Button
              primary
              title={"Import valid items (" + count + ")"}
              onPress={submit}
            />
          ) : (
            <Text style={s.sub}>Nothing to import.</Text>
          )}
        </>
      )}
    </Page>
  );
}
