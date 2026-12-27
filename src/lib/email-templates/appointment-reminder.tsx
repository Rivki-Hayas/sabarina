import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { Details, Signature } from "./parts";
import { button, container, eyebrow, h1, main, small, text } from "./styles";

interface Props {
  serviceName?: string;
  dateText?: string;
  timeText?: string;
  address?: string;
  phone?: string;
}

const Email = ({ serviceName, dateText, timeText, address, phone }: Props) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>{`תזכורת לתור שלך בסברינה${dateText ? `: ${dateText}` : ""}${timeText ? `, ${timeText}` : ""}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={eyebrow}>SABARINA</Text>
        <Heading style={h1}>תזכורת לתור שלך בסברינה</Heading>
        <Text style={text}>שלום, מזכירה לך את התור שלך בקליניקה.</Text>
        <Details
          rows={[
            ["טיפול", serviceName || "הטיפול שקבעת"],
            ["תאריך", dateText],
            ["שעה", timeText],
            ["כתובת", address],
          ]}
        />
        <Button href="https://sabarina.app/account" style={button}>
          לתורים שלי
        </Button>
        <Text style={small}>
          {phone
            ? `אם אינך יכולה להגיע, נשמח שתעדכני אותנו בטלפון ${phone}.`
            : "אם אינך יכולה להגיע, נשמח שתעדכני אותנו."}
        </Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: (d: Record<string, unknown>) =>
    `תזכורת לתור שלך בסברינה${d["dateText"] ? `: ${d["dateText"]}` : ""}`,
  displayName: "תזכורת לפני תור",
  previewData: {
    serviceName: "טיפול פנים",
    dateText: "יום שלישי, 5 בינואר 2027",
    timeText: "10:30",
    phone: "0548499731",
  },
} satisfies TemplateEntry;
