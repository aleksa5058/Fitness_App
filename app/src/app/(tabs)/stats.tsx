import { Page, Card } from "../../ui";
export default function Stats() {
  return (
    <Page title="Stats" sub="Your recorded progress" calendar>
      <Card
        icon="bar-chart-2"
        title="No trends yet"
        detail="Food and activity logs will populate your charts."
      />
      <Card
        title="No measurements"
        detail="Weight and circumference tracking is optional."
        icon="sliders"
      />
    </Page>
  );
}
