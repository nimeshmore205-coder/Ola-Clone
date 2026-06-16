import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { useEffect, useState, useRef } from "react";
import * as Location from "expo-location";
import API from "../services/api";

export default function DriverDashboard({ route }) {
  const user = route?.params?.user;

  const [driver, setDriver] = useState(null);
  const [online, setOnline] = useState(false);
  const [booking, setBooking] = useState(null);
  const [tracking, setTracking] = useState(false);
  const [patientLocation, setPatientLocation] = useState(null);
  const [region, setRegion] = useState(null);
  const [loading, setLoading] = useState(true);

  const mapRef = useRef(null);
  const pollingRef = useRef(null);
  const locationSubRef = useRef(null);

  // =============================
  // LOAD DRIVER + INITIAL LOCATION
  // =============================
  useEffect(() => {
    const init = async () => {
      const driverRes = await API.get(
        `/api/driver/by-user/${user.user_id}`
      );
      setDriver(driverRes.data);

      const { status } =
        await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });

      setRegion({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01
      });

      setLoading(false);
    };

    init();

    return () => {
      stopPolling();
      stopLiveLocation();
    };
  }, []);

  // =============================
  // POLLING FOR BOOKINGS
  // =============================
  const startPolling = () => {
    pollingRef.current = setInterval(async () => {
      const res = await API.get(
        `/api/driver/requests/${driver._id}`
      );

      if (res.data && res.data._id) {
        setBooking(res.data);
      }
    }, 5000);
  };

  const stopPolling = () => {
    if (pollingRef.current) clearInterval(pollingRef.current);
  };

  // =============================
  // LIVE LOCATION (ONLINE)
  // =============================
  const startLiveLocation = async () => {
    locationSubRef.current =
      await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 5000,
          distanceInterval: 10
        },
        async (loc) => {
          const updatedRegion = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01
          };

          setRegion(updatedRegion);

          mapRef.current?.animateToRegion(updatedRegion);

          await API.post("/api/driver/location", {
            driver_id: driver._id,
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude
          });
        }
      );
  };

  const stopLiveLocation = () => {
    if (locationSubRef.current) {
      locationSubRef.current.remove();
      locationSubRef.current = null;
    }
  };

  // =============================
  // ONLINE / OFFLINE
  // =============================
  const goOnline = () => {
    setOnline(true);
    startPolling();
    startLiveLocation();
  };

  const goOffline = async () => {
    await API.post("/api/driver/stop", {
      driver_id: driver._id
    });

    setOnline(false);
    setTracking(false);
    setPatientLocation(null);
    setBooking(null);

    stopPolling();
    stopLiveLocation();
  };

  // =============================
  // ACCEPT BOOKING → TRACKING MODE
  // =============================
  const acceptBooking = async () => {
    await API.post("/api/booking/accept", {
      booking_id: booking._id,
      driver_id: driver._id
    });

    setPatientLocation({
      latitude: booking.latitude,
      longitude: booking.longitude
    });

    setTracking(true);
    setBooking(null);

    mapRef.current?.animateToRegion({
      latitude: booking.latitude,
      longitude: booking.longitude,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02
    });
  };

  // =============================
  // LOADING
  // =============================
  if (loading || !region) {
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // =============================
  // UI
  // =============================
  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        initialRegion={region}
        showsUserLocation
      >
        {/* AMBULANCE */}
        <Marker
          coordinate={{
            latitude: region.latitude,
            longitude: region.longitude
          }}
          title="Ambulance"
        />

        {/* PATIENT */}
        {tracking && patientLocation && (
          <Marker
            coordinate={patientLocation}
            pinColor="red"
            title="Patient"
          />
        )}

        {/* ROUTE */}
        {tracking && patientLocation && (
          <Polyline
            coordinates={[
              {
                latitude: region.latitude,
                longitude: region.longitude
              },
              patientLocation
            ]}
            strokeWidth={4}
            strokeColor="black"
          />
        )}
      </MapView>

      {/* STATUS PANEL */}
      <View style={{ padding: 16 }}>
        <Text style={{ fontSize: 18, marginBottom: 10 }}>
          Status: {online ? "🟢 ONLINE" : "🔴 OFFLINE"}
        </Text>

        {!online ? (
          <TouchableOpacity
            onPress={goOnline}
            style={{
              backgroundColor: "#000",
              padding: 14,
              borderRadius: 10
            }}
          >
            <Text style={{ color: "#fff", textAlign: "center" }}>
              Go Online
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={goOffline}
            style={{
              backgroundColor: "#ccc",
              padding: 14,
              borderRadius: 10
            }}
          >
            <Text style={{ textAlign: "center" }}>
              Go Offline
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* INCOMING BOOKING */}
      <Modal visible={!!booking} transparent animationType="slide">
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "rgba(0,0,0,0.5)"
          }}
        >
          <View
            style={{
              backgroundColor: "#fff",
              padding: 24,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "bold" }}>
              🚑 Incoming Booking
            </Text>

            <Text style={{ marginVertical: 12 }}>
              Pickup: {booking?.pickup_location || "Current Location"}
            </Text>

            <TouchableOpacity
              onPress={acceptBooking}
              style={{
                backgroundColor: "#000",
                padding: 14,
                borderRadius: 10
              }}
            >
              <Text style={{ color: "#fff", textAlign: "center" }}>
                Accept
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
