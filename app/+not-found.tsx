import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <View style={styles.container}>
        <Text style={styles.title}>Page not found</Text>
        <Text style={styles.body}>The requested route does not exist in this starter.</Text>
        <Link href="/dashboard" style={styles.link}>
          Return to dashboard
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#08111f"
  },
  title: {
    color: "#f8fafc",
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 12
  },
  body: {
    color: "#cbd5e1",
    fontSize: 16,
    textAlign: "center",
    marginBottom: 20
  },
  link: {
    color: "#7dd3fc",
    fontSize: 16,
    fontWeight: "600"
  }
});