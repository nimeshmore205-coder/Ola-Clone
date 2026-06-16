import { View, Text, TouchableOpacity, Animated, Dimensions } from "react-native";
import { useEffect, useRef } from "react";
import colors from "../theme/colors";

const { height } = Dimensions.get("window");

export default function IncomingRequestModal({ visible, booking, onAccept, onDecline }) {
  const slide = useRef(new Animated.Value(height)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start();
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View
      style={{
        position: "absolute",
        bottom: 0,
        height: "40%",
        width: "100%",
        backgroundColor: colors.bg,
        padding: 20,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        transform: [{ translateY: slide }]
      }}
    >
      <Text style={{ fontSize: 22 }}>🚨 Emergency Request</Text>

      <TouchableOpacity
        onPress={onAccept}
        style={{ backgroundColor: colors.success, padding: 16, marginTop: 20 }}
      >
        <Text style={{ color: "#fff", textAlign: "center" }}>ACCEPT</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onDecline}
        style={{ backgroundColor: colors.accent, padding: 16, marginTop: 10 }}
      >
        <Text style={{ color: "#fff", textAlign: "center" }}>DECLINE</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}
