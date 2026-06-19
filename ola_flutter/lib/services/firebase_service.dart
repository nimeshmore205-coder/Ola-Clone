import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

// =========================
// AUTH
// =========================

final FirebaseAuth _auth = FirebaseAuth.instance;
final FirebaseFirestore _db = FirebaseFirestore.instance;

Future<Map<String, dynamic>> registerUser(
    String name, String email, String password, String role) async {
  final userCredential =
      await _auth.createUserWithEmailAndPassword(email: email, password: password);
  final user = userCredential.user!;

  await user.updateDisplayName(name);

  await _db.collection('users').doc(user.uid).set({
    'name': name,
    'email': email,
    'role': role.isEmpty ? 'passenger' : role,
    'created_at': FieldValue.serverTimestamp(),
  });

  return {
    'user_id': user.uid,
    'email': user.email,
    'name': name,
    'role': role.isEmpty ? 'passenger' : role,
  };
}

Future<Map<String, dynamic>> loginUser(String email, String password) async {
  final userCredential =
      await _auth.signInWithEmailAndPassword(email: email, password: password);
  final user = userCredential.user!;

  final userDoc = await _db.collection('users').doc(user.uid).get();
  final userData = userDoc.exists ? userDoc.data()! : <String, dynamic>{};

  return {
    'user_id': user.uid,
    'email': user.email,
    'name': userData['name'] ?? user.displayName ?? '',
    'role': userData['role'],
  };
}

Future<void> logoutUser() async {
  await _auth.signOut();
}

User? getCurrentUser() {
  return _auth.currentUser;
}

// =========================
// DRIVER
// =========================

Future<Map<String, dynamic>> registerDriverFull(
  String name,
  String phone,
  String email,
  String password,
  String ambulanceNumber,
  String licenseNumber,
  String vehicleType,
) async {
  final userCredential =
      await _auth.createUserWithEmailAndPassword(email: email, password: password);
  final user = userCredential.user!;

  await _db.collection('users').doc(user.uid).set({
    'name': name,
    'phone': phone,
    'email': email,
    'role': 'driver',
    'created_at': FieldValue.serverTimestamp(),
  });

  final docRef = await _db.collection('drivers').add({
    'user_id': user.uid,
    'ambulance_number': ambulanceNumber,
    'license_number': licenseNumber,
    'vehicle_type': vehicleType.isEmpty ? 'Car' : vehicleType,
    'is_active': false,
    'latitude': null,
    'longitude': null,
    'created_at': FieldValue.serverTimestamp(),
  });

  return {
    'user': {
      'user_id': user.uid,
      'name': name,
      'phone': phone,
      'email': email,
      'role': 'driver',
    },
    'driver': {
      'driver_id': docRef.id,
      'ambulance_number': ambulanceNumber,
      'license_number': licenseNumber,
      'vehicle_type': vehicleType,
    },
  };
}

Future<Map<String, dynamic>?> getDriverByUser(String userId) async {
  final snapshot = await _db
      .collection('drivers')
      .where('user_id', isEqualTo: userId)
      .get();

  if (snapshot.docs.isEmpty) return null;

  final driverDoc = snapshot.docs[0];
  return {
    '_id': driverDoc.id,
    'id': driverDoc.id,
    ...driverDoc.data(),
  };
}

Future<Map<String, dynamic>?> getDriverById(String driverId) async {
  final driverDoc = await _db.collection('drivers').doc(driverId).get();
  if (!driverDoc.exists) return null;

  final data = driverDoc.data()!;
  String name = 'Driver';
  try {
    final userDoc = await _db.collection('users').doc(data['user_id']).get();
    if (userDoc.exists) {
      name = userDoc.data()?['name'] ?? 'Driver';
    }
  } catch (_) {}

  return {
    '_id': driverDoc.id,
    'id': driverDoc.id,
    'name': name,
    ...data,
  };
}

Future<void> goOnline(String driverId, double latitude, double longitude) async {
  await _db.collection('drivers').doc(driverId).update({
    'is_active': true,
    'latitude': latitude,
    'longitude': longitude,
  });
}

Future<void> goOffline(String driverId) async {
  await _db.collection('drivers').doc(driverId).update({
    'is_active': false,
  });
}

Future<void> updateDriverLocation(
    String driverId, double latitude, double longitude) async {
  await _db.collection('drivers').doc(driverId).update({
    'latitude': latitude,
    'longitude': longitude,
  });
}

Future<void> updateDriverDetails(String driverId, String ambulanceNumber,
    String licenseNumber, String vehicleType) async {
  await _db.collection('drivers').doc(driverId).update({
    'ambulance_number': ambulanceNumber,
    'license_number': licenseNumber,
    'vehicle_type': vehicleType,
  });
}

/// Listen for driver location changes in real-time
Stream<Map<String, double>> listenForDriverLocation(String driverId) {
  return _db.collection('drivers').doc(driverId).snapshots().map((docSnap) {
    final data = docSnap.data();
    return {
      'latitude': (data?['latitude'] as num?)?.toDouble() ?? 0.0,
      'longitude': (data?['longitude'] as num?)?.toDouble() ?? 0.0,
    };
  });
}

// =========================
// BOOKING
// =========================

Future<String> createBooking(
  String userId,
  String pickupLocation,
  double latitude,
  double longitude,
  String? destinationLocation,
  double? destLat,
  double? destLng,
) async {
  final docRef = await _db.collection('bookings').add({
    'user_id': userId,
    'driver_id': null,
    'pickup_location': pickupLocation,
    'latitude': latitude,
    'longitude': longitude,
    'destination_location': destinationLocation,
    'destination_latitude': destLat,
    'destination_longitude': destLng,
    'status': 'SEARCHING',
    'created_at': FieldValue.serverTimestamp(),
  });

  return docRef.id;
}

Future<void> acceptBooking(String bookingId, String driverId,
    double? driverStartLat, double? driverStartLng) async {
  await _db.collection('bookings').doc(bookingId).update({
    'status': 'ACCEPTED',
    'driver_id': driverId,
    'driver_start_latitude': driverStartLat,
    'driver_start_longitude': driverStartLng,
  });
}

Future<void> updateBookingStatus(String bookingId, String status,
    {double? lat, double? lng}) async {
  final updateData = <String, dynamic>{'status': status};
  if (lat != null && lng != null && status == 'IN_PROGRESS') {
    updateData['ride_start_latitude'] = lat;
    updateData['ride_start_longitude'] = lng;
  }
  await _db.collection('bookings').doc(bookingId).update(updateData);
}

Future<void> cancelBooking(String bookingId) async {
  await _db.collection('bookings').doc(bookingId).update({
    'status': 'CANCELLED',
  });
}

Future<bool> expireBooking(String bookingId) async {
  try {
    final bookingRef = _db.collection('bookings').doc(bookingId);
    final bookingSnap = await bookingRef.get();
    if (bookingSnap.exists && bookingSnap.data()?['status'] == 'SEARCHING') {
      await bookingRef.update({'status': 'EXPIRED'});
      return true;
    }
  } catch (err) {
    debugPrint('Expire booking error: $err');
  }
  return false;
}

// =========================
// REAL-TIME LISTENERS
// =========================

/// Listen for bookings with status "SEARCHING" in real-time
Stream<Map<String, dynamic>?> listenForBookingRequests() {
  final oneMinuteAgo =
      DateTime.now().subtract(const Duration(seconds: 60));

  return _db
      .collection('bookings')
      .where('status', isEqualTo: 'SEARCHING')
      .where('created_at', isGreaterThanOrEqualTo: Timestamp.fromDate(oneMinuteAgo))
      .limit(1)
      .snapshots()
      .map((snapshot) {
    if (snapshot.docs.isNotEmpty) {
      final doc = snapshot.docs[0];
      return {
        '_id': doc.id,
        'id': doc.id,
        ...doc.data(),
      };
    }
    return null;
  });
}

/// Listen for status changes on a specific booking in real-time
Stream<Map<String, dynamic>> listenForBookingStatus(String bookingId) {
  return _db.collection('bookings').doc(bookingId).snapshots().map((docSnap) {
    return {
      '_id': docSnap.id,
      'id': docSnap.id,
      ...docSnap.data() ?? {},
    };
  });
}

/// Listen for all active drivers in real-time
Stream<List<Map<String, dynamic>>> listenForActiveDrivers() {
  return _db
      .collection('drivers')
      .where('is_active', isEqualTo: true)
      .snapshots()
      .map((snapshot) {
    final activeDrivers = <Map<String, dynamic>>[];
    for (final docSnap in snapshot.docs) {
      final data = docSnap.data();
      if (data['latitude'] != null && data['longitude'] != null) {
        activeDrivers.add({
          'id': docSnap.id,
          ...data,
        });
      }
    }
    return activeDrivers;
  });
}

/// Helper to print debug messages
void debugPrint(String message) {
  // ignore: avoid_print
  print(message);
}
