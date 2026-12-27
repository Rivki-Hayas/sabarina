import * as React from "react";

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
import { Signature } from "./parts";
import { button, container, h1, main, small, text } from "./styles";

interface RecoveryEmailProps {
  siteName: string;
  confirmationUrl: string;
}

export const RecoveryEmail = ({ confirmationUrl }: RecoveryEmailProps) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>איפוס הסיסמה שלך בסברינה</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>איפוס סיסמה</Heading>
        <Text style={text}>
          קיבלנו בקשה לאפס את הסיסמה שלך בסברינה. לחצי על הכפתור כדי לבחור סיסמה חדשה.
        </Text>
        <Button style={button} href={confirmationUrl}>
          בחירת סיסמה חדשה
        </Button>
        <Text style={small}>
          הקישור לשימוש אחד ולזמן קצר. אם ביקשת כמה פעמים, השתמשי במייל האחרון.
        </Text>
        <Text style={small}>
          אם לא ביקשת לאפס את הסיסמה, אפשר להתעלם מההודעה הזו. הסיסמה שלך לא תשתנה.
        </Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export default RecoveryEmail;
