import { Img, Section, Text } from "@react-email/components";
import { clinicConfig } from "@/lib/clinic-config";
import { detail, details, label, signature, value } from "./styles";

/** The original logo that closes every email. A PNG, because mail programs often do not show SVG. */
export function Signature() {
  return (
    <Section style={signature}>
      <Img
        src={`${clinicConfig.siteUrl}/email/logo.png`}
        width="190"
        alt="SABARINA, קוסמטיקה פרא רפואית"
        style={{ margin: "0 auto", display: "block", border: "0" }}
      />
    </Section>
  );
}

/** Appointment facts as quiet rows between hairlines. Empty values are left out. */
export function Details({ rows }: { rows: [string, string | undefined][] }) {
  return (
    <Section style={details}>
      {rows
        .filter(([, v]) => !!v)
        .map(([name, v]) => (
          <Section key={name} style={detail}>
            <Text style={label}>{name}</Text>
            <Text style={value}>{v}</Text>
          </Section>
        ))}
    </Section>
  );
}
