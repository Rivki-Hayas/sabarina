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
import { Signature } from "./parts";
import { button, container, eyebrow, h1, main, small, text } from "./styles";

const Email = ({ entryUrl }: { entryUrl?: string }) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>הקישור האישי שלך לאתר סברינה</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={eyebrow}>SABARINA</Text>
        <Heading style={h1}>האתר פתוח לך</Heading>
        <Text style={text}>הבקשה אושרה. לחיצה על הכפתור פותחת את האתר במכשיר הזה.</Text>
        <Button href={entryUrl ?? "https://sabarina.app"} style={button}>
          כניסה לאתר
        </Button>
        <Text style={small}>הקישור אישי ותקף ל-30 יום. אין להעביר אותו הלאה.</Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: "האתר של סברינה פתוח לך",
  displayName: "אישור גישה לאתר",
  previewData: { entryUrl: "https://sabarina.app" },
} satisfies TemplateEntry;
