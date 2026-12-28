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
  kind?: "cancelled" | "moved";
  serviceName?: string;
  dateText?: string;
  timeText?: string;
  address?: string;
  phone?: string;
  manageUrl?: string;
  bookUrl?: string;
}

const title = (kind?: unknown) => (kind === "moved" ? "התור שלך עבר למועד חדש" : "התור שלך בוטל");

const Email = (p: Props) => {
  const moved = p.kind === "moved";
  const href = moved ? p.manageUrl : p.bookUrl;
  return (
    <Html lang="he" dir="rtl">
      <Head />
      <Preview>{`${title(p.kind)}${p.dateText ? `: ${p.dateText}` : ""}${p.timeText ? `, ${p.timeText}` : ""}`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={eyebrow}>SABARINA</Text>
          <Heading style={h1}>{title(p.kind)}</Heading>
          <Text style={text}>
            {moved
              ? "אלה הפרטים המעודכנים. מחכה לך בקליניקה."
              : "התור שלמטה לא יתקיים. אשמח לראות אותך במועד אחר."}
          </Text>
          <Details
            rows={[
              ["טיפול", p.serviceName || "הטיפול שקבעת"],
              [moved ? "תאריך חדש" : "תאריך", p.dateText],
              [moved ? "שעה חדשה" : "שעה", p.timeText],
              ["כתובת", moved ? p.address : undefined],
            ]}
          />
          {href ? (
            <Button href={href} style={button}>
              {moved ? "צפייה בתור" : "לקביעת תור חדש"}
            </Button>
          ) : null}
          {p.phone ? <Text style={small}>לכל שאלה: {p.phone}.</Text> : null}
          <Signature />
        </Container>
      </Body>
    </Html>
  );
};

export const template = {
  component: Email,
  subject: (d: Record<string, unknown>) =>
    `${title(d["kind"])}${d["dateText"] ? `: ${d["dateText"]}` : ""}`,
  displayName: "שינוי או ביטול תור",
  previewData: {
    kind: "moved",
    serviceName: "טיפול פנים",
    dateText: "יום שלישי, 5 בינואר",
    timeText: "10:30",
    phone: "0548499731",
    manageUrl: "https://sabarina.app/manage",
  },
} satisfies TemplateEntry;
