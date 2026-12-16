import { Page, Card, useToday } from "../../ui";
import { shift, monday } from "../../domain";
const label = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export default function Quests() {
  const start = monday(useToday());
  return (
    <Page
      title="Weekly Quests"
      sub={label(start) + " – " + label(shift(start, 6))}
    >
      <Card
        title="No active quests"
        detail="Weekly goals run Monday to Sunday. Only completed activities count toward progress."
        icon="award"
      />
    </Page>
  );
}
