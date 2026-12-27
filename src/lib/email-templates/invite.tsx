import * as React from "react";

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from "@react-email/components";
import { Signature } from "./parts";
import { button, container, h1, link, main, small, text } from "./styles";

interface InviteEmailProps {
  siteName: string;
  siteUrl: string;
  confirmationUrl: string;
}

export const InviteEmail = ({ siteUrl, confirmationUrl }: InviteEmailProps) => (
  <Html lang="he" dir="rtl">
    <Head />
    <Preview>הוזמנת להצטרף לסברינה</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>הוזמנת להצטרף</Heading>
        <Text style={text}>
          הוזמנת להצטרף ל
          <Link href={siteUrl} style={link}>
            <strong>סברינה</strong>
          </Link>
          . לחצי על הכפתור כדי לאשר את ההזמנה ולפתוח חשבון.
        </Text>
        <Button style={button} href={confirmationUrl}>
          אישור ההזמנה
        </Button>
        <Text style={small}>אם לא ציפית להזמנה הזו, אפשר להתעלם מההודעה.</Text>
        <Signature />
      </Container>
    </Body>
  </Html>
);

export default InviteEmail;
