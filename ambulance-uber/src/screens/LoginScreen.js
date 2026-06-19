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
import { loginUser } from "../services/firebaseService";
import colors, { fonts, spacing, radius, shadows } from "../theme/colors";

export default function LoginScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const headerSlide = useRef(new Animated.Value(-100)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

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

    // Hardware back button exits app
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      BackHandler.exitApp();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const animateButtonPress = () => {
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const login = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    animateButtonPress();

    try {
      setLoading(true);
      const userData = await loginUser(email.trim(), password);

      if (userData.role === "driver") {
        import("../services/firebaseService").then(async ({ getDriverByUser }) => {
          const driverData = await getDriverByUser(userData.user_id);
          if (driverData) {
            navigation.replace("DriverDashboard", { user: userData, driver: driverData });
          } else {
            Alert.alert("Error", "Driver profile incomplete. Please contact support or register again.");
            // optionally navigation.replace("Login") or something
          }
        });
      } else {
        navigation.replace("Home", { user: userData });
      }
    } catch (err) {
      console.log("Login error:", err?.message);
      Alert.alert(
        "Login failed",
        err?.message?.includes("auth/invalid-credential")
          ? "Invalid email or password"
          : err?.message?.includes("auth/user-not-found")
          ? "No account found with this email"
          : err?.message?.includes("auth/wrong-password")
          ? "Incorrect password"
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
        <View style={styles.headerContent}>
          <Text style={styles.headerIcon}>🚖</Text>
          <Text style={styles.headerTitle}>Ola Taxi</Text>
          <Text style={styles.headerSubtitle}>Sign in to continue</Text>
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
          <Text style={styles.welcomeText}>Welcome back 👋</Text>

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
              placeholder="Password"
              placeholderTextColor={colors.placeholder}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocusedField("password")}
              onBlur={() => setFocusedField(null)}
              style={styles.input}
            />
          </View>

          {/* Login Button */}
          <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
            <TouchableOpacity
              onPress={login}
              disabled={loading}
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color={colors.textOnPrimary} size="small" />
              ) : (
                <Text style={styles.loginButtonText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </Animated.View>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Register Passenger Button */}
          <TouchableOpacity
            onPress={() => navigation.navigate("Register")}
            style={styles.registerButton}
            activeOpacity={0.7}
          >
            <Text style={styles.registerButtonText}>
              New Passenger? Sign up here
            </Text>
          </TouchableOpacity>

          {/* Register Driver Button */}
          <TouchableOpacity
            onPress={() => navigation.navigate("DriverRegister")}
            style={[styles.registerButton, { marginTop: spacing.sm, backgroundColor: colors.bgLight }]}
            activeOpacity={0.7}
          >
            <Text style={[styles.registerButtonText, { color: colors.primary }]}>
              Want to Drive? Register as Driver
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
    paddingTop: 40,
    paddingBottom: 60,
    paddingHorizontal: spacing.xxl,
    position: "relative",
  },
  headerContent: {
    alignItems: "center",
    zIndex: 1,
  },
  headerIcon: {
    fontSize: 48,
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
    marginBottom: spacing.xxl,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inputBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: Platform.OS === "ios" ? spacing.lg : spacing.sm,
    marginBottom: spacing.lg,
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
  loginButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.sm,
    ...shadows.md,
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: colors.textOnPrimary,
    fontWeight: "700",
    fontSize: fonts.sizes.lg,
    letterSpacing: 0.5,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    paddingHorizontal: spacing.lg,
    color: colors.textMuted,
    fontSize: fonts.sizes.sm,
  },
  registerButton: {
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: "center",
  },
  registerButtonText: {
    color: colors.primary,
    fontWeight: "600",
    fontSize: fonts.sizes.md,
  },
});
