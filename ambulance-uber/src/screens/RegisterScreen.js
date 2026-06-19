import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Animated,
  StyleSheet,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect, useRef } from "react";
import { registerUser } from "../services/firebaseService";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

export default function RegisterScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const headerSlide = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    Animated.stagger(150, [
      Animated.spring(headerSlide, {
        toValue: 0,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 6,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // Hardware back button
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      navigation.goBack();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const register = async () => {
    if (!email || !password || !name) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters");
      return;
    }

    try {
      setLoading(true);
      const userData = await registerUser(name, email.trim(), password, "passenger");

      Alert.alert("Welcome! 🎉", "Account created successfully!", [
        {
          text: "Let's Go",
          onPress: () => {
            navigation.replace("Home", { user: userData });
          },
        },
      ]);
    } catch (err) {
      console.log("Registration error:", err?.message);
      Alert.alert(
        "Registration failed",
        err?.message?.includes("auth/email-already-in-use")
          ? "An account with this email already exists"
          : err?.message?.includes("auth/invalid-email")
          ? "Please enter a valid email address"
          : err?.message?.includes("auth/weak-password")
          ? "Password should be at least 6 characters"
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryDark} />

      {/* Green Header */}
      <Animated.View
        style={[
          styles.header,
          { transform: [{ translateY: headerSlide }] },
        ]}
      >
        {/* Back Button */}
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <Text style={styles.headerIcon}>📋</Text>
          <Text style={styles.headerTitle}>Create Account</Text>
          <Text style={styles.headerSubtitle}>Join Ola Ambulance</Text>
        </View>
        <View style={styles.headerCurve} />
      </Animated.View>

      {/* Form */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.formContainer}
      >
        <Animated.View
          style={[
            styles.formCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Text style={styles.welcomeText}>Sign up to request rides 🚀</Text>

          {/* Name Input */}
          <View
            style={[
              styles.inputContainer,
              focusedField === "name" && styles.inputFocused,
            ]}
          >
            <Text style={styles.inputIcon}>👤</Text>
            <TextInput
              placeholder="Full Name"
              placeholderTextColor={colors.placeholder}
              value={name}
              onChangeText={setName}
              onFocus={() => setFocusedField("name")}
              onBlur={() => setFocusedField(null)}
              style={styles.input}
            />
          </View>

          {/* Email Input */}
          <View
            style={[
              styles.inputContainer,
              focusedField === "email" && styles.inputFocused,
            ]}
          >
            <Text style={styles.inputIcon}>📧</Text>
            <TextInput
              placeholder="Email address"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField(null)}
              style={styles.input}
            />
          </View>

          {/* Password Input */}
          <View
            style={[
              styles.inputContainer,
              focusedField === "password" && styles.inputFocused,
            ]}
          >
            <Text style={styles.inputIcon}>🔒</Text>
            <TextInput
              placeholder="Password (min. 6 characters)"
              placeholderTextColor={colors.placeholder}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocusedField("password")}
              onBlur={() => setFocusedField(null)}
              style={styles.input}
            />
          </View>

          {/* Register Button */}
          <TouchableOpacity
            onPress={register}
            disabled={loading}
            style={[styles.registerButton, loading && styles.buttonDisabled]}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={colors.textOnPrimary} size="small" />
            ) : (
              <Text style={styles.registerButtonText}>Create Account</Text>
            )}
          </TouchableOpacity>

          {/* Login Link */}
          <TouchableOpacity
            onPress={() => navigation.navigate("Login")}
            style={styles.loginLink}
            activeOpacity={0.7}
          >
            <Text style={styles.loginLinkText}>
              Already have an account?{" "}
              <Text style={styles.loginLinkBold}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgLight,
  },
  header: {
    backgroundColor: colors.primary,
    paddingTop: 20,
    paddingBottom: 60,
    paddingHorizontal: spacing.xxl,
    position: "relative",
  },
  backButton: {
    position: "absolute",
    top: 16,
    left: spacing.lg,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    fontSize: 22,
    color: colors.textOnPrimary,
    fontWeight: "700",
  },
  headerContent: {
    alignItems: "center",
    marginTop: 16,
    zIndex: 1,
  },
  headerIcon: {
    fontSize: 44,
    marginBottom: spacing.sm,
  },
  headerTitle: {
    fontSize: fonts.sizes.xxl,
    fontWeight: "800",
    color: colors.textOnPrimary,
    letterSpacing: 1,
  },
  headerSubtitle: {
    fontSize: fonts.sizes.md,
    color: "rgba(255,255,255,0.75)",
    marginTop: spacing.xs,
  },
  headerCurve: {
    position: "absolute",
    bottom: -30,
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: colors.bgLight,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
    marginTop: -10,
  },
  formCard: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    ...shadows.lg,
  },
  welcomeText: {
    fontSize: fonts.sizes.xl,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.md,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inputBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: Platform.OS === "ios" ? spacing.lg : spacing.sm,
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  inputFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.bg,
  },
  inputIcon: {
    fontSize: 18,
    marginRight: spacing.md,
  },
  input: {
    flex: 1,
    fontSize: fonts.sizes.md,
    color: colors.text,
  },
  registerButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.lg,
    ...shadows.md,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  registerButtonText: {
    color: colors.textOnPrimary,
    fontWeight: "700",
    fontSize: fonts.sizes.lg,
    letterSpacing: 0.5,
  },
  loginLink: {
    marginTop: spacing.xl,
    alignItems: "center",
  },
  loginLinkText: {
    color: colors.textSecondary,
    fontSize: fonts.sizes.md,
  },
  loginLinkBold: {
    color: colors.primary,
    fontWeight: "700",
  },
});
