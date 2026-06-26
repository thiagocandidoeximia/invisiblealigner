/* eslint-disable jsx-a11y/alt-text */
/* @jsxImportSource react */
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import { BRAND } from "./brand";
import type { BrandingProfile } from "./branding";

type Args = {
  partnerName: string;
  branding: BrandingProfile;
  patientLabel: string | null;
  date: string;
  beforeDataUri: string;
  afterDataUri: string;
  logoDataUri: string | null;
};

export async function renderPreviewPdf(args: Args): Promise<Buffer> {
  const styles = StyleSheet.create({
    page: {
      paddingTop: 28,
      paddingBottom: 80,
      paddingHorizontal: 32,
      fontFamily: "Helvetica",
      color: "#1B1D20",
    },
    headerBand: {
      backgroundColor: "#000000",
      color: "#fff",
      paddingVertical: 12,
      paddingHorizontal: 16,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },
    brand: { flexDirection: "row", alignItems: "center" },
    brandText: {
      color: "#fff",
      fontSize: 14,
      fontWeight: 700,
      letterSpacing: 2,
    },
    brandAccent: {
      color: "#C8CCD0",
      fontSize: 14,
      fontWeight: 700,
      letterSpacing: 2,
      marginLeft: 4,
    },
    docTitle: { color: "#C8CCD0", fontSize: 9, letterSpacing: 1.5 },
    h1: {
      fontSize: 18,
      fontWeight: 700,
      color: args.branding.primaryColor || "#0B0C0E",
      marginBottom: 4,
    },
    meta: { fontSize: 9, color: "#5F6368", marginBottom: 14 },
    metaLabel: { fontWeight: 700, color: "#1B1D20" },
    photosRow: { flexDirection: "row", gap: 12 },
    photoCol: { flex: 1 },
    photoLabel: {
      fontSize: 9,
      fontWeight: 700,
      letterSpacing: 1.5,
      marginBottom: 4,
      color: args.branding.primaryColor || "#0B0C0E",
    },
    photo: { width: "100%", border: "1pt solid #DDDDDD" },
    disclaimer: {
      position: "absolute",
      bottom: 28,
      left: 32,
      right: 32,
      borderTop: "1pt solid #CCCCCC",
      paddingTop: 8,
      fontSize: 8,
      lineHeight: 1.4,
      color: "#5F6368",
    },
    logoImg: { height: 28, marginRight: 8 },
  });

  const doc = (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBand}>
          <View style={styles.brand}>
            {args.logoDataUri && (
              <Image src={args.logoDataUri} style={styles.logoImg} />
            )}
            <Text style={styles.brandText}>INVISIBLE</Text>
            <Text style={styles.brandAccent}>ALIGNER</Text>
          </View>
          <Text style={styles.docTitle}>{BRAND.tagline.toUpperCase()}</Text>
        </View>

        <Text style={styles.h1}>Prévia Ortodôntica</Text>
        <Text style={styles.meta}>
          <Text style={styles.metaLabel}>Clínica: </Text>
          {args.partnerName}
          {"\n"}
          <Text style={styles.metaLabel}>Paciente: </Text>
          {args.patientLabel ?? "(não informado)"}
          {"\n"}
          <Text style={styles.metaLabel}>Data: </Text>
          {args.date}
        </Text>

        <View style={styles.photosRow}>
          <View style={styles.photoCol}>
            <Text style={styles.photoLabel}>ANTES</Text>
            <Image src={args.beforeDataUri} style={styles.photo} />
          </View>
          <View style={styles.photoCol}>
            <Text style={styles.photoLabel}>DEPOIS</Text>
            <Image src={args.afterDataUri} style={styles.photo} />
          </View>
        </View>

        <Text style={styles.disclaimer}>{args.branding.footerText}</Text>
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
