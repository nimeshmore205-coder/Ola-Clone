import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";
import { useEffect, useState } from "react";
import API from "../services/api";

export default function PatientBookingScreen({ route, navigation }) {
  const user = route?.params?.user;

  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);

  // =========================
  // GET CURRENT LOCATION
  // =========================
  useEffect(() => {
    (async () => {
      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert("Permission denied");
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      setLocation(loc.coords);
      setLoading(false);
    })();
  }, []);

  // =========================
  // BOOK AMBULANCE
  // =========================
  const bookAmbulance = async () => {
    try {
      setBookingLoading(true);

      await API.post("/api/booking/book", {
        user_id: user.user_id,
        pickup_location: "Current Location",
        latitude: location.latitude,
        longitude: location.longitude
      });

      Alert.alert(
        "Success",
        "Searching for nearby ambulances 🚑"
      );

      navigation.goBack();

    } catch (err) {
      Alert.alert("Error", "Could not book ambulance");
    } finally {
      setBookingLoading(false);
    }
  };

  // =========================
  // LOADING
  // =========================
  if (loading || !location) {
    return (
      <View
        style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // =========================
  // UI
  // =========================
  return (
    <View style={{ flex: 1 }}>
      <MapView
        style={{ flex: 1 }}
        initialRegion={{
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01
        }}
        showsUserLocation
      >
        <Marker
          coordinate={{
            latitude: location.latitude,
            longitude: location.longitude
          }}
          title="Pickup Location"
        />
      </MapView>

      <View
        style={{
          position: "absolute",
          bottom: 0,
          width: "100%",
          backgroundColor: "#fff",
          padding: 24,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "bold" }}>
          Confirm Pickup Location
        </Text>

        <TouchableOpacity
          onPress={bookAmbulance}
          disabled={bookingLoading}
          style={{
            marginTop: 16,
            backgroundColor: "#000",
            padding: 16,
            borderRadius: 12
          }}
        >
          <Text style={{ color: "#fff", textAlign: "center" }}>
            {bookingLoading ? "Booking..." : "🚑 Book Ambulance"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
