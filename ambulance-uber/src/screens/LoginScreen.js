import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator
} from "react-native";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../services/firebase";
import API from "../services/api";
import { useState } from "react";

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const login = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    try {
      setLoading(true);

      // 🔐 Firebase authentication
      const cred = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      // 🌐 Backend login (auto-create user)
      const res = await API.post("/api/auth/login", {
        email: cred.user.email
      });

      if (!res.data?.user_id) {
        throw new Error("Backend user not found");
      }

      // 🚀 Navigate ONLY if everything is valid
      navigation.replace("Home", {
        user: res.data
      });

    } catch (err) {
      console.log("Login error:", err?.response?.data || err.message);

      Alert.alert(
        "Login failed",
        err?.response?.data?.message || "Invalid email or password"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        padding: 24,
        justifyContent: "center",
        backgroundColor: "#fff"
      }}
    >
      <Text style={{ fontSize: 32, fontWeight: "bold", marginBottom: 24 }}>
        Ambulance
      </Text>

      <TextInput
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={{
          borderBottomWidth: 1,
          marginBottom: 16,
          paddingVertical: 8
        }}
      />

      <TextInput
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={{
          borderBottomWidth: 1,
          marginBottom: 24,
          paddingVertical: 8
        }}
      />

      <TouchableOpacity
        onPress={login}
        disabled={loading}
        style={{
          backgroundColor: "#000",
          padding: 16,
          borderRadius: 12,
          alignItems: "center"
        }}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: "#fff", fontWeight: "600" }}>
            Login
          </Text>
        )}
      </TouchableOpacity>

      {/* 🔁 Register Button */}
      <TouchableOpacity
        onPress={() => navigation.navigate("Register")}
        style={{ marginTop: 16 }}
      >
        <Text style={{ textAlign: "center", color: "#555" }}>
          Create new account
        </Text>
      </TouchableOpacity>
    </View>
  );
}
