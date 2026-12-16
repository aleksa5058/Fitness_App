import { useState } from "react";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { Button, Input, Options } from "./forms";
import { bg, field, mint, s } from "./ui";
import { displayDate, localKey, shift } from "./domain";
import { rangeNames, dateRange, type RangeName } from "./stats";
import { fmt } from "./food";

export function useRange(
  today: Date,
  defaultChoice: RangeName = "Last 30 days",
) {
  const db = useSQLiteContext();
  const [choice, setChoice] = useState(defaultChoice);
  const [from, setFrom] = useState(() =>
    displayDate(localKey(shift(today, -29))),
  );
  const [to, setTo] = useState(() => displayDate(localKey(today)));
  let range;
  let error;
  try {
    range = dateRange(db, choice, today, from, to);
  } catch (issue) {
    error =
      issue instanceof Error ? issue.message : "Could not read date range.";
  }
  return { choice, setChoice, from, setFrom, to, setTo, range, error };
}

export function RangeControls({
  value,
}: {
  value: ReturnType<typeof useRange>;
}) {
  return (
    <View style={s.card}>
      <Text style={s.label}>Date range</Text>
      <Options
        items={[...rangeNames]}
        current={value.choice}
        onChange={(choice) => value.setChoice(choice as RangeName)}
      />
      {value.choice === "Custom" && (
        <View style={s.row}>
          <Input
            label="Start · DD-MM-YYYY"
            value={value.from}
            set={value.setFrom}
            limit={10}
          />
          <Input
            label="End · DD-MM-YYYY"
            value={value.to}
            set={value.setTo}
            limit={10}
          />
        </View>
      )}
      <Text style={s.sub} accessibilityLiveRegion="polite">
        {value.range
          ? displayDate(value.range.start) +
            " to " +
            displayDate(value.range.end)
          : value.error}
      </Text>
    </View>
  );
}

export type Point = {
  id?: string;
  date: string;
  value: number | null;
  label?: string;
};
export function Chart({
  title,
  unit,
  points,
}: {
  title: string;
  unit: string;
  points: Point[];
}) {
  const [limit, setLimit] = useState(12);
  const measured = points.filter((point) => point.value !== null) as (Point & {
    value: number;
  })[];
  const hasNegative = measured.some((point) => point.value < 0);
  const scale = measured.reduce(
    (max, point) => Math.max(max, Math.abs(point.value)),
    1,
  );
  const visible = measured.slice(-limit).reverse();
  return (
    <View style={[s.card, { gap: 13 }]}>
      <Text style={s.text}>{title}</Text>
      {!measured.length && (
        <Text style={s.sub}>No values recorded for this range.</Text>
      )}
      {visible.map((point, index) => {
        const width = Math.max(
          1,
          (Math.abs(point.value) / scale) * (hasNegative ? 50 : 100),
        );
        const left = hasNegative ? (point.value < 0 ? 50 - width : 50) : 0;
        return (
          <View
            key={point.id ?? point.date + "-" + index}
            accessible
            accessibilityLabel={
              displayDate(point.date) +
              ", " +
              (point.label ?? fmt(point.value) + " " + unit)
            }
          >
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Text style={s.sub}>{displayDate(point.date)}</Text>
              <Text style={s.text}>
                {point.label ?? fmt(point.value) + (unit ? " " + unit : "")}
              </Text>
            </View>
            <View
              importantForAccessibility="no"
              style={{
                height: 8,
                backgroundColor: field,
                borderRadius: 4,
                marginTop: 6,
                overflow: "hidden",
              }}
            >
              {hasNegative && (
                <View
                  style={{
                    position: "absolute",
                    left: "50%",
                    width: 2,
                    height: 8,
                    backgroundColor: bg,
                  }}
                />
              )}
              <View
                style={{
                  position: "absolute",
                  left: `${left}%`,
                  width: `${width}%`,
                  height: 8,
                  backgroundColor: point.value < 0 ? "#DDA286" : mint,
                  borderRadius: 4,
                }}
              />
            </View>
          </View>
        );
      })}
      {measured.length > limit && (
        <Button
          title="Show older values"
          onPress={() => setLimit(limit + 12)}
        />
      )}
    </View>
  );
}
