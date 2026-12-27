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
  manageUrl?: string;
}

const Email = ({ serviceName, dateText, timeText, address, phone, manageUrl }: Props) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>{`התור שלך בסברינה נקבע${dateText ? `: ${dateText}` : ""}${timeText ? `, ${timeText}` : ""}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={eyebrow}>SABARINA</Text>
        <Heading style={h1}>התור שלך נקבע</Heading>
        <Text style={text}>מחכה לך בקליניקה.</Text>
        <Details
          rows={[
            ["טיפול", serviceName || "הטיפול שקבעת"],
            ["תאריך", dateText],
            ["שעה", timeText],
            ["כתובת", address],
          ]}
        />
        {manageUrl ? (
          <Button href={manageUrl} style={button}>
            צפייה וביטול התור
          </Button>
        ) : null}
        <Text style={small}>
          ביטול באתר אפשרי עד 24 שעות לפני התור.{phone ? ` לכל שינוי אחר: ${phone}.` : ""}
        </Text>
        <Signature />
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
