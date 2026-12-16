import { useSQLiteContext } from "expo-sqlite";
import { Page, Card } from "../../ui";
export default function Workouts() {
  const program = useSQLiteContext().getFirstSync<{ name: string }>(
    "SELECT name FROM programs",
  )!;
  return (
    <Page title="Workouts" sub={program.name} calendar>
      <Card
        title="No Workouts yet"
        icon="layers"
        detail="Reusable groups of exercises will appear here."
      />
      <Card
        title="Exercise library"
        detail="No exercises added yet."
        icon="activity"
      />
      <Card
        title="Nothing scheduled"
        icon="calendar"
        detail="Your planned workouts will appear here."
      />
    </Page>
  );
}
