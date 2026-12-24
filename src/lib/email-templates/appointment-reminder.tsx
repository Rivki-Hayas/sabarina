import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";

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
        <Heading style={h1}>תזכורת לתור שלך בסברינה</Heading>
        <Text style={text}>שלום, מזכירות לך את התור שלך בקליניקה.</Text>
        <Section style={box}>
          <Text style={row}>
            <strong>טיפול:</strong> {serviceName || "הטיפול שקבעת"}
          </Text>
          {dateText ? (
            <Text style={row}>
              <strong>תאריך:</strong> {dateText}
            </Text>
          ) : null}
          {timeText ? (
            <Text style={row}>
              <strong>שעה:</strong> {timeText}
            </Text>
          ) : null}
          {address ? (
            <Text style={row}>
              <strong>כתובת:</strong> {address}
            </Text>
          ) : null}
        </Section>
        <Button href="https://sabarina.app/account" style={button}>
          לתורים שלי
        </Button>
        <Hr style={hr} />
        <Text style={small}>
          {phone
            ? `אם אינך יכולה להגיע, נשמח שתעדכני אותנו בטלפון ${phone}.`
            : "אם אינך יכולה להגיע, נשמח שתעדכני אותנו."}
        </Text>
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

const main = {
  backgroundColor: "#ffffff",
  fontFamily: "Arial, Helvetica, sans-serif",
  direction: "rtl" as const,
};
const container = { padding: "28px 24px", maxWidth: "520px", textAlign: "right" as const };
const h1 = { color: "#3A2E1F", fontSize: "24px", fontWeight: 600, margin: "0 0 16px" };
const text = { color: "#3A2E1F", fontSize: "16px", lineHeight: "26px", margin: "0 0 16px" };
const box = {
  backgroundColor: "#FFF2DA",
  border: "1px solid #B3852C",
  borderRadius: "6px",
  padding: "14px 18px",
  margin: "0 0 22px",
};
const row = { color: "#3A2E1F", fontSize: "16px", lineHeight: "26px", margin: "0" };
const button = {
  backgroundColor: "#876326",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: 600,
  borderRadius: "6px",
  padding: "12px 26px",
  textDecoration: "none",
};
const hr = { borderColor: "#eadfc9", margin: "26px 0 16px" };
const small = { color: "#6b5a41", fontSize: "14px", lineHeight: "22px", margin: "0" };
