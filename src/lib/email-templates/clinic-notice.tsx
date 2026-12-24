import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { box, button, container, h1, main, row } from "./styles";

interface Props {
  kind?: "booked" | "cancelled";
  serviceName?: string;
  dateText?: string;
  timeText?: string;
  customerName?: string;
  customerPhone?: string;
}

const title = (kind?: string) => (kind === "cancelled" ? "תור בוטל" : "נקבע תור חדש");

const Email = ({ kind, serviceName, dateText, timeText, customerName, customerPhone }: Props) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>{`${title(kind)}: ${dateText ?? ""} ${timeText ?? ""}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{title(kind)}</Heading>
        <Section style={box}>
          <Text style={row}>
            <strong>שם:</strong> {customerName}
          </Text>
          <Text style={row}>
            <strong>טלפון:</strong> {customerPhone}
          </Text>
          <Text style={row}>
            <strong>טיפול:</strong> {serviceName}
          </Text>
          <Text style={row}>
            <strong>מועד:</strong> {dateText}, {timeText}
          </Text>
        </Section>
        <Button href="https://sabarina.app/admin/schedule" style={button}>
          ללוח התורים
        </Button>
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: (d: Record<string, unknown>) =>
    `${title(typeof d["kind"] === "string" ? d["kind"] : undefined)}${d["dateText"] ? `: ${d["dateText"]}, ${d["timeText"]}` : ""}`,
  displayName: "התראה לקליניקה",
  previewData: {
    kind: "booked",
    serviceName: "טיפול פנים",
    dateText: "יום שלישי, 5 בינואר",
    timeText: "10:30",
    customerName: "לקוחה לדוגמה",
    customerPhone: "0500000000",
  },
} satisfies TemplateEntry;
