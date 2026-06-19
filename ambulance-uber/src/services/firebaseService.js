import { auth, db } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  limit,
} from "firebase/firestore";

// =========================
// AUTH
// =========================

export const registerUser = async (name, email, password, role) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  // Update display name
  await updateProfile(user, { displayName: name });

  // Create user document in Firestore
  await setDoc(doc(db, "users", user.uid), {
    name,
    email,
    role: role || "passenger", // Default to passenger if not provided
    created_at: serverTimestamp(),
  });

  return {
    user_id: user.uid,
    email: user.email,
    name,
    role: role || "passenger",
  };
};

export const loginUser = async (email, password) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  // Fetch user profile from Firestore
  const userDoc = await getDoc(doc(db, "users", user.uid));
  const userData = userDoc.exists() ? userDoc.data() : {};

  return {
    user_id: user.uid,
    email: user.email,
    name: userData.name || user.displayName || "",
    role: userData.role || null,
  };
};

export const logoutUser = async () => {
  await signOut(auth);
};

export const getCurrentUser = () => {
  return auth.currentUser;
};

// =========================
// DRIVER
// =========================

export const registerDriver = async (userId, ambulanceNumber, licenseNumber, vehicleType) => {
  // Check if already registered
  const q = query(collection(db, "drivers"), where("user_id", "==", userId));
  const snapshot = await getDocs(q);

  if (!snapshot.empty) {
    const existingDoc = snapshot.docs[0];
    return {
      driver_id: existingDoc.id,
      message: "Already registered",
      ...existingDoc.data(),
    };
  }

  const docRef = await addDoc(collection(db, "drivers"), {
    user_id: userId,
    ambulance_number: ambulanceNumber,
    license_number: licenseNumber,
    vehicle_type: vehicleType || "Car",
    is_active: false,
    latitude: null,
    longitude: null,
    created_at: serverTimestamp(),
  });

  return { driver_id: docRef.id, message: "Driver registered successfully" };
};

export const registerDriverFull = async (name, phone, email, password, ambulanceNumber, licenseNumber, vehicleType) => {
  // 1. Create Firebase Auth User
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  // 2. Create User Document (role = 'driver')
  await setDoc(doc(db, "users", user.uid), {
    name,
    phone,
    email,
    role: "driver",
    created_at: serverTimestamp(),
  });

  // 3. Create Driver Document
  const docRef = await addDoc(collection(db, "drivers"), {
    user_id: user.uid,
    ambulance_number: ambulanceNumber,
    license_number: licenseNumber,
    vehicle_type: vehicleType || "Car",
    is_active: false,
    latitude: null,
    longitude: null,
    created_at: serverTimestamp(),
  });

  return {
    user: {
      user_id: user.uid,
      name,
      phone,
      email,
      role: "driver"
    },
    driver: {
      driver_id: docRef.id,
      ambulance_number: ambulanceNumber,
      license_number: licenseNumber,
      vehicle_type: vehicleType
    }
  };
};

export const getDriverByUser = async (userId) => {
  const q = query(collection(db, "drivers"), where("user_id", "==", userId));
  const snapshot = await getDocs(q);

  if (snapshot.empty) return null;

  const driverDoc = snapshot.docs[0];
  return {
    _id: driverDoc.id,
    id: driverDoc.id,
    ...driverDoc.data(),
  };
};

export const getDriverById = async (driverId) => {
  const driverDoc = await getDoc(doc(db, "drivers", driverId));
  if (!driverDoc.exists()) return null;
  
  const data = driverDoc.data();
  // Fetch user name
  let name = "Driver";
  try {
    const userDoc = await getDoc(doc(db, "users", data.user_id));
    if (userDoc.exists()) {
      name = userDoc.data().name || "Driver";
    }
  } catch(e) {}

  return {
    _id: driverDoc.id,
    id: driverDoc.id,
    name,
    ...data,
  };
};

export const goOnline = async (driverId, latitude, longitude) => {
  await updateDoc(doc(db, "drivers", driverId), {
    is_active: true,
    latitude,
    longitude,
  });
  return { message: "ONLINE" };
};

export const goOffline = async (driverId) => {
  await updateDoc(doc(db, "drivers", driverId), {
    is_active: false,
  });
  return { message: "OFFLINE" };
};

export const updateDriverLocation = async (driverId, latitude, longitude) => {
  await updateDoc(doc(db, "drivers", driverId), {
    latitude,
    longitude,
  });
  return { message: "Location updated successfully" };
};

export const updateDriverDetails = async (driverId, ambulanceNumber, licenseNumber, vehicleType) => {
  await updateDoc(doc(db, "drivers", driverId), {
    ambulance_number: ambulanceNumber,
    license_number: licenseNumber,
    vehicle_type: vehicleType,
  });
  return { message: "Details updated successfully" };
};

export const getDriverLocation = async (driverId) => {
  const driverDoc = await getDoc(doc(db, "drivers", driverId));
  if (!driverDoc.exists()) return null;

  const data = driverDoc.data();
  return {
    latitude: data.latitude,
    longitude: data.longitude,
  };
};

export const listenForDriverLocation = (driverId, callback) => {
  const unsubscribe = onSnapshot(doc(db, "drivers", driverId), (docSnap) => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      callback({
        latitude: data.latitude,
        longitude: data.longitude,
      });
    }
  });
  return unsubscribe;
};

// =========================
// BOOKING
// =========================

export const createBooking = async (userId, pickupLocation, latitude, longitude, destinationLocation, destLat, destLng) => {
  const docRef = await addDoc(collection(db, "bookings"), {
    user_id: userId,
    driver_id: null,
    pickup_location: pickupLocation,
    latitude,
    longitude,
    destination_location: destinationLocation || null,
    destination_latitude: destLat || null,
    destination_longitude: destLng || null,
    status: "SEARCHING",
    created_at: serverTimestamp(),
  });

  return { booking_id: docRef.id };
};

export const acceptBooking = async (bookingId, driverId, driverStartLat, driverStartLng) => {
  await updateDoc(doc(db, "bookings", bookingId), {
    status: "ACCEPTED",
    driver_id: driverId,
    driver_start_latitude: driverStartLat || null,
    driver_start_longitude: driverStartLng || null,
  });
  return { message: "Accepted" };
};

export const updateBookingStatus = async (bookingId, status, lat = null, lng = null) => {
  const updateData = { status };
  if (lat && lng && status === "IN_PROGRESS") {
    updateData.ride_start_latitude = lat;
    updateData.ride_start_longitude = lng;
  }
  await updateDoc(doc(db, "bookings", bookingId), updateData);
  return { message: "Updated" };
};

export const cancelBooking = async (bookingId) => {
  await updateDoc(doc(db, "bookings", bookingId), {
    status: "CANCELLED",
  });
  return { message: "Cancelled" };
};

export const expireBooking = async (bookingId) => {
  try {
    const bookingRef = doc(db, "bookings", bookingId);
    const bookingSnap = await getDoc(bookingRef);
    if (bookingSnap.exists() && bookingSnap.data().status === "SEARCHING") {
      await updateDoc(bookingRef, {
        status: "EXPIRED",
      });
      return true;
    }
  } catch (err) {
    console.log("Expire booking error:", err);
  }
  return false;
};


// =========================
// REAL-TIME LISTENERS (replaces polling)
// =========================

/**
 * Listen for bookings with status "SEARCHING" in real-time.
 * This replaces the old setInterval polling to /api/driver/requests/:id
 */
export const listenForBookingRequests = (callback) => {
  // Only listen for requests created in the last 60 seconds to avoid stale bookings
  const oneMinuteAgo = new Date(Date.now() - 60000);
  
  const q = query(
    collection(db, "bookings"),
    where("status", "==", "SEARCHING"),
    where("created_at", ">=", oneMinuteAgo),
    limit(1)
  );

  const unsubscribe = onSnapshot(q, (snapshot) => {
    if (!snapshot.empty) {
      const bookingDoc = snapshot.docs[0];
      callback({
        _id: bookingDoc.id,
        id: bookingDoc.id,
        ...bookingDoc.data(),
      });
    } else {
      callback(null);
    }
  });

  return unsubscribe;
};

/**
 * Listen for status changes on a specific booking in real-time.
 * Used by the patient to know when a driver accepts.
 */
export const listenForBookingStatus = (bookingId, callback) => {
  const unsubscribe = onSnapshot(doc(db, "bookings", bookingId), (docSnap) => {
    if (docSnap.exists()) {
      callback({
        _id: docSnap.id,
        id: docSnap.id,
        ...docSnap.data(),
      });
    }
  });

  return unsubscribe;
};

/**
 * Listen for all active drivers in real-time.
 * Used to display active ambulances on passenger maps (HomeScreen and PatientBookingScreen).
 */
export const listenForActiveDrivers = (callback) => {
  const q = query(
    collection(db, "drivers"),
    where("is_active", "==", true)
  );

  const unsubscribe = onSnapshot(q, (snapshot) => {
    const activeDrivers = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      // Only include if latitude and longitude are valid coordinates
      if (data.latitude !== null && data.longitude !== null) {
        activeDrivers.push({
          id: docSnap.id,
          ...data,
        });
      }
    });
    callback(activeDrivers);
  });

  return unsubscribe;
};

