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
import { button, container, h1, main } from "./styles";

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
        <Details
          rows={[
            ["שם", customerName],
            ["טלפון", customerPhone],
            ["טיפול", serviceName],
            ["מועד", [dateText, timeText].filter(Boolean).join(", ")],
          ]}
        />
        <Button href="https://sabarina.app/admin/schedule" style={button}>
          ללוח התורים
        </Button>
        <Signature />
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
