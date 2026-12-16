import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Page, Card, useToday, dayLabel } from "../../ui";
export default function Nutrition() {
  const count = useSQLiteContext().getFirstSync<{ n: number }>(
    "SELECT count(*) n FROM food_definitions",
  )!.n;
  return (
    <Page title="Nutrition" sub={dayLabel(useToday())} calendar>
      <Card
        title="Food library"
        detail={count + " foods · Search and view nutrition"}
        icon="search"
        onPress={() => router.push("/library")}
      />
      <Card
        title="No food logged"
        detail="Calories and macros will appear here."
        icon="coffee"
      />
      <Card
        title="No supplements logged"
        detail="Creatine and whey doses will appear here."
        icon="droplet"
      />
    </Page>
  );
}
