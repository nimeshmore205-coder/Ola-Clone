import { View, Text, TouchableOpacity, Modal } from "react-native";
import { useEffect, useState } from "react";
import API from "../services/api";

export default function DriverDashboard({ route }) {
  const user = route?.params?.user;
  const [driver, setDriver] = useState(null);
  const [online, setOnline] = useState(false);
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    API.get(`/api/driver/by-user/${user.user_id}`).then(res => {
      setDriver(res.data);
    });
  }, []);

  useEffect(() => {
    if (!online || !driver?._id) return;

    const t = setInterval(async () => {
      const res = await API.get(`/api/driver/requests/${driver._id}`);
      if (res.data?._id) setBooking(res.data);
    }, 5000);

    return () => clearInterval(t);
  }, [online, driver]);

  const goOnline = async () => {
    await API.post("/api/driver/start", {
      driver_id: driver._id,
      latitude: 19,
      longitude: 72
    });
    setOnline(true);
  };

  return (
    <View style={{ padding: 24 }}>
      <Text>Status: {online ? "ONLINE" : "OFFLINE"}</Text>

      <TouchableOpacity onPress={goOnline}>
        <Text>Go Online</Text>
      </TouchableOpacity>

      <Modal visible={!!booking} transparent>
        <View>
          <Text>🚑 Incoming Booking</Text>
          <TouchableOpacity
            onPress={() => {
              API.post("/api/booking/accept", {
                booking_id: booking._id,
                driver_id: driver._id
              });
              setBooking(null);
            }}
          >
            <Text>Accept</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}
