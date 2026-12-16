import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Card } from "./ui";
import { Button, useRefresh } from "./forms";
import { plans } from "./planning";

export function DayPlans({ day }: { day: string }) {
  const db = useSQLiteContext();
  useRefresh();
  return (
    <>
      {plans(db, day).map((plan) => (
        <Card
          key={plan.id}
          title={plan.name}
          icon="calendar"
          detail={
            plan.local_time +
            " · " +
            (plan.completed_id
              ? "Completed"
              : plan.skipped
                ? "Skipped"
                : "Scheduled")
          }
          onPress={() =>
            router.push({ pathname: "/plan", params: { id: plan.id } })
          }
        />
      ))}
      <Button
        title="+ Schedule Workout"
        onPress={() => router.push({ pathname: "/plan", params: { day } })}
      />
    </>
  );
}
