import { Body, Button, Container, Head, Heading, Html, Preview } from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { Details, Signature } from "./parts";
import { button, container, h1, main } from "./styles";

interface Props {
  name?: string;
  email?: string;
  adminUrl?: string;
}

const Email = ({ name, email, adminUrl }: Props) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>{`בקשה לגישה לאתר: ${email ?? ""}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>בקשה לפתיחת האתר</Heading>
        <Details
          rows={[
            ["שם", name],
            ["אימייל", email],
          ]}
        />
        <Button href={adminUrl ?? "https://sabarina.app/admin/access"} style={button}>
          לאישור הבקשה
        </Button>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: "בקשה לגישה לאתר סברינה",
  displayName: "בקשת גישה לאתר",
  previewData: { name: "שם לדוגמה", email: "someone@example.com" },
} satisfies TemplateEntry;
