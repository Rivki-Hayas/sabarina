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
import { box, button, container, h1, hr, main, row, small, text } from "./styles";

interface Props {
  serviceName?: string;
  dateText?: string;
  timeText?: string;
  address?: string;
  phone?: string;
  manageUrl?: string;
}

const Email = ({ serviceName, dateText, timeText, address, phone, manageUrl }: Props) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>{`התור שלך בסברינה נקבע${dateText ? `: ${dateText}` : ""}${timeText ? `, ${timeText}` : ""}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>התור שלך נקבע</Heading>
        <Text style={text}>מחכות לך בקליניקה.</Text>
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
        {manageUrl ? (
          <Button href={manageUrl} style={button}>
            צפייה וביטול התור
          </Button>
        ) : null}
        <Hr style={hr} />
        <Text style={small}>
          ביטול באתר אפשרי עד 24 שעות לפני התור.{phone ? ` לכל שינוי אחר: ${phone}.` : ""}
        </Text>
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: (d: Record<string, unknown>) =>
    `התור שלך בסברינה נקבע${d["dateText"] ? `: ${d["dateText"]}` : ""}`,
  displayName: "אישור קביעת תור",
  previewData: {
    serviceName: "טיפול פנים",
    dateText: "יום שלישי, 5 בינואר",
    timeText: "10:30",
    phone: "0548499731",
    manageUrl: "https://sabarina.app/manage",
  },
} satisfies TemplateEntry;
