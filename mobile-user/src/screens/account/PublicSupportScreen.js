// Port of Frontend/src/modules/auth/pages/PublicSupport.jsx (public; no dark variant on web);
// everything shown is managed in
// admin > Pages & Social Media > Support; empty fields are hidden.
import { router } from "expo-router";
import { ArrowLeft, Clock, Mail, MessageSquare, Phone, ShieldCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { getPage } from "../../api";
import HtmlContent from "../../components/support/HtmlContent";
import { FontScope, Screen, Text } from "../../components/ui";
import { useAppSettings } from "../../context/AppSettingsContext";
import { goTo } from "../../navigation/back";
import { tw } from "../../theme/tokens";
import { ScreenRefreshControl, withScreenRefresh } from "../../components/shell/ScreenRefresh";

const RED = "#DC2626";

function ContactCard({ Icon, title, value, action, onPress }) {
  return (
    <View style={styles.contactCard}>
      <View style={styles.iconBox}>
        <Icon size={20} color={RED} />
      </View>
      <Text style={styles.contactTitle}>{title}</Text>
      <Pressable onPress={onPress} hitSlop={4}>
        <Text style={styles.contactValue}>{value}</Text>
      </Pressable>
      <Pressable onPress={onPress} hitSlop={6}>
        <Text style={styles.contactAction}>{action}</Text>
      </Pressable>
    </View>
  );
}

function InfoCard({ Icon, title, text }) {
  return (
    <View style={styles.infoCard}>
      <View style={styles.infoIcon}>
        <Icon size={18} color={RED} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoText}>{text}</Text>
      </View>
    </View>
  );
}

function PublicSupportContent() {
  const { settings: data } = useAppSettings();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    getPage("support_user")
      .then((res) => {
        if (!cancelled) setPage(res?.data || {});
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const phoneHref = `tel:${String(page?.phone || "").replace(/[^0-9+]/g, "")}`;
  const mailHref = `mailto:${page?.email || ""}`;
  const open = (url) => Linking.openURL(url).catch(() => {});
  const goBack = () => (router.canGoBack() ? router.back() : goTo("/login"));

  return (
    <Screen background="#F8F9FA" statusBarStyle="dark">
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={20} color={tw.gray800} />
        </Pressable>
        <View>
          <Text style={styles.headerTitle}>{page?.title || "Help & Support"}</Text>
          {page?.subtitle ? <Text style={styles.headerSub}>{page.subtitle.toUpperCase()}</Text> : null}
        </View>
      </View>

      <ScrollView refreshControl={<ScreenRefreshControl />} contentContainerStyle={styles.content}>
        {!page ? (
          <Text style={styles.status}>
            {failed ? "Could not load support details. Please try again later." : "Loading..."}
          </Text>
        ) : null}
        <View style={styles.contacts}>
          {page?.email ? (
            <ContactCard
              Icon={Mail}
              title={String(page.emailLabel || "").toUpperCase()}
              value={page.email}
              action="EMAIL SUPPORT"
              onPress={() => open(mailHref)}
            />
          ) : null}
          {page?.phone ? (
            <ContactCard
              Icon={Phone}
              title={String(page.phoneLabel || "").toUpperCase()}
              value={page.phone}
              action="INSTANT CALL"
              onPress={() => open(phoneHref)}
            />
          ) : null}
        </View>

        {page?.faqs?.length ? (
          <View style={styles.faqSection}>
            <Text style={styles.faqHeading}>{page.faqTitle}</Text>
            <View style={styles.faqList}>
              {page.faqs.map((faq, index) => (
                <View key={index} style={styles.faqRow}>
                  <View style={styles.faqIcon}>
                    <MessageSquare size={18} color={RED} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.faqQ}>{faq.question}</Text>
                    <Text style={styles.faqA}>{faq.answer}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {page?.content ? (
          <View style={styles.faqSection}>
            <HtmlContent html={page.content} width={width - 32} isDark={false} linkColor={RED} />
          </View>
        ) : null}

        <View style={styles.infoList}>
          {page?.hours ? (
            <InfoCard Icon={Clock} title={String(page.hoursLabel || "").toUpperCase()} text={page.hours} />
          ) : null}
          {page?.note ? (
            <InfoCard Icon={ShieldCheck} title={String(page.noteTitle || "").toUpperCase()} text={page.note} />
          ) : null}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{`© ${new Date().getFullYear()} ${String(data?.companyName || "CityFood").toUpperCase()}. ALL RIGHTS RESERVED.`}</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const cardShadow = { boxShadow: "0px 2px 10px -4px rgba(0,0,0,0.05)" };

const styles = StyleSheet.create({
  flex: { flex: 1 },
  status: { textAlign: "center", fontSize: 13, lineHeight: 20, color: tw.gray500, paddingVertical: 24 },
  header: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: tw.gray100,
  },
  backBtn: { padding: 4, borderRadius: 999 },
  headerTitle: { fontSize: 17, fontWeight: "700", color: tw.gray900, lineHeight: 22 },
  headerSub: { fontSize: 10, fontWeight: "700", color: tw.gray400, letterSpacing: 0.5, marginTop: 2 },
  content: { paddingHorizontal: 16, paddingVertical: 24 },
  contacts: { gap: 16, marginBottom: 32 },
  contactCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: tw.gray50,
    ...cardShadow,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderWidth: 2,
    borderColor: RED,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    backgroundColor: "rgba(254,242,242,0.5)",
  },
  contactTitle: { fontSize: 11, fontWeight: "700", color: tw.gray900, letterSpacing: 1.1, marginBottom: 8, textAlign: "center" },
  contactValue: { fontSize: 13, fontWeight: "500", color: tw.gray600, marginBottom: 12, textAlign: "center" },
  contactAction: { fontSize: 10, fontWeight: "700", color: RED, letterSpacing: 1 },
  faqSection: { marginBottom: 32 },
  faqHeading: { fontSize: 17, fontWeight: "700", color: tw.gray900, marginBottom: 24 },
  faqList: { gap: 24 },
  faqRow: { flexDirection: "row", gap: 12 },
  faqIcon: { marginTop: 2 },
  faqQ: { fontSize: 13, fontWeight: "700", color: tw.gray900, marginBottom: 4 },
  faqA: { fontSize: 12, color: tw.gray500, lineHeight: 19.5 },
  infoList: { gap: 12, marginBottom: 48 },
  infoCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    gap: 16,
    borderWidth: 1,
    borderColor: tw.gray50,
    ...cardShadow,
  },
  infoIcon: { marginTop: 2 },
  infoTitle: { fontSize: 10, fontWeight: "700", color: tw.gray900, letterSpacing: 1, marginBottom: 4 },
  infoText: { fontSize: 11, color: tw.gray500, lineHeight: 18 },
  footer: { alignItems: "center", paddingBottom: 32 },
  footerText: { fontSize: 9, fontWeight: "700", color: tw.gray400, letterSpacing: 0.9, textAlign: "center" },
});

// The web public support page renders in Inter.
function PublicSupportScreen() {
  return (
    <FontScope family="inter">
      <PublicSupportContent />
    </FontScope>
  );
}

export default withScreenRefresh(PublicSupportScreen);
