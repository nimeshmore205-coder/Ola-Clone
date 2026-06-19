import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart';
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;
import '../services/routing_service.dart';

class DriverDashboardScreen extends StatefulWidget {
  const DriverDashboardScreen({super.key});

  @override
  State<DriverDashboardScreen> createState() => _DriverDashboardScreenState();
}

class _DriverDashboardScreenState extends State<DriverDashboardScreen>
    with TickerProviderStateMixin {
  Map<String, dynamic>? _user;
  Map<String, dynamic>? _driver;
  bool _online = false;
  Map<String, dynamic>? _booking;
  bool _tracking = false;
  String? _trackingStatus;
  String? _activeBookingId;
  Map<String, dynamic>? _activeBooking;
  LatLng? _patientLocation;
  LatLng? _region;
  bool _loading = true;
  List<LatLng>? _routeCoords;

  final MapController _mapController = MapController();
  StreamSubscription<Position>? _locationSub;
  StreamSubscription? _bookingSub;

  late AnimationController _bottomController;
  late AnimationController _pulseController;
  late AnimationController _modalController;
  late Animation<Offset> _bottomSlide;
  late Animation<double> _pulseAnim;
  late Animation<Offset> _modalSlide;
  late Animation<double> _modalOpacity;

  @override
  void initState() {
    super.initState();
    _bottomController = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _pulseController = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600));
    _modalController = AnimationController(vsync: this, duration: const Duration(milliseconds: 300));

    _bottomSlide = Tween<Offset>(begin: const Offset(0, 1), end: Offset.zero)
        .animate(CurvedAnimation(parent: _bottomController, curve: Curves.easeOut));
    _pulseAnim = Tween<double>(begin: 1, end: 1.15)
        .animate(CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut));
    _modalSlide = Tween<Offset>(begin: const Offset(0, 1), end: Offset.zero)
        .animate(CurvedAnimation(parent: _modalController, curve: Curves.easeOut));
    _modalOpacity = Tween<double>(begin: 0, end: 1)
        .animate(CurvedAnimation(parent: _modalController, curve: Curves.easeOut));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_user == null) {
      final args = ModalRoute.of(context)?.settings.arguments as Map<String, dynamic>?;
      _user = args?['user'] as Map<String, dynamic>?;
      _driver = args?['driver'] as Map<String, dynamic>?;
      _init();
    }
  }

  Future<void> _init() async {
    try {
      if (_driver == null && _user != null) {
        final driverData = await fb.getDriverByUser(_user!['user_id']);
        if (driverData != null) {
          _driver = driverData;
          await fb.goOffline(_driver!['_id'] ?? _driver!['id']);
        }
      } else if (_driver != null) {
        final id = _driver!['_id'] ?? _driver!['driver_id'] ?? _driver!['id'];
        if (id != null) {
          final fullDriver = await fb.getDriverByUser(_user!['user_id']);
          if (fullDriver != null) {
            _driver = fullDriver;
            await fb.goOffline(_driver!['_id']);
          }
        }
      }

      final permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) return;

      final pos = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high));
      if (mounted) {
        setState(() {
          _region = LatLng(pos.latitude, pos.longitude);
          _loading = false;
        });
        _bottomController.forward();
      }
    } catch (err) {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _startListeningForBookings() {
    _bookingSub = fb.listenForBookingRequests().listen((bookingData) {
      if (bookingData != null && mounted) {
        setState(() => _booking = bookingData);
        _modalController.forward();
      }
    });
  }

  void _stopListeningForBookings() {
    _bookingSub?.cancel();
    _bookingSub = null;
  }

  Future<void> _startLiveLocation() async {
    _locationSub = Geolocator.getPositionStream(
      locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, distanceFilter: 10),
    ).listen((pos) async {
      final updated = LatLng(pos.latitude, pos.longitude);
      if (mounted) setState(() => _region = updated);
      _mapController.move(updated, 15.0);
      final driverId = _driver?['_id'] ?? _driver?['id'];
      if (driverId != null) await fb.updateDriverLocation(driverId, pos.latitude, pos.longitude);
    });
  }

  void _stopLiveLocation() {
    _locationSub?.cancel();
    _locationSub = null;
  }

  Future<void> _handleGoOnline() async {
    try {
      final driverId = _driver?['_id'] ?? _driver?['id'];
      if (driverId == null || _region == null) return;
      await fb.goOnline(driverId, _region!.latitude, _region!.longitude);
      setState(() => _online = true);
      _startListeningForBookings();
      _startLiveLocation();
      _pulseController.repeat(reverse: true);
    } catch (_) {
      _showMsg('Could not go online');
    }
  }

  Future<void> _handleGoOffline() async {
    try {
      final driverId = _driver?['_id'] ?? _driver?['id'];
      if (driverId == null) return;
      await fb.goOffline(driverId);
      setState(() {
        _online = false;
        _tracking = false;
        _trackingStatus = null;
        _activeBookingId = null;
        _activeBooking = null;
        _patientLocation = null;
        _booking = null;
        _routeCoords = null;
      });
      _stopListeningForBookings();
      _stopLiveLocation();
      _pulseController.stop();
      _pulseController.reset();
    } catch (_) {}
  }

  Future<void> _handleAcceptBooking() async {
    if (_booking == null || _region == null) return;
    try {
      final driverId = _driver?['_id'] ?? _driver?['id'];
      await fb.acceptBooking(_booking!['_id'], driverId, _region!.latitude, _region!.longitude);

      final lat = _booking!['latitude'];
      final lng = _booking!['longitude'];
      final patientLoc = (lat is num && lng is num && lat.isFinite && lng.isFinite) 
          ? LatLng((lat).toDouble(), (lng).toDouble())
          : _region!;

      setState(() {
        _patientLocation = patientLoc;
        _tracking = true;
        _trackingStatus = 'ACCEPTED';
        _activeBookingId = _booking!['_id'];
        _activeBooking = Map.from(_booking!);
      });

      _showMsg('Ride Accepted! ✅');

      // Route to passenger
      final routeData = await getRouteCoordinates(_region!, patientLoc);
      if (routeData != null && mounted) setState(() => _routeCoords = routeData.coordinates);

      setState(() => _booking = null);
      _modalController.reverse();

      _mapController.move(patientLoc, 14.0);
    } catch (_) {
      _showMsg('Could not accept booking');
    }
  }

  Future<void> _handleReachedLocation() async {
    try {
      await fb.updateBookingStatus(_activeBookingId!, 'ARRIVED');
      setState(() => _trackingStatus = 'ARRIVED');
    } catch (_) { _showMsg('Could not update status.'); }
  }

  Future<void> _handleStartRide() async {
    try {
      await fb.updateBookingStatus(_activeBookingId!, 'IN_PROGRESS',
          lat: _region?.latitude, lng: _region?.longitude);
      setState(() => _trackingStatus = 'IN_PROGRESS');

      // Route to destination
      if (_activeBooking?['destination_latitude'] != null) {
        final destLat = _activeBooking!['destination_latitude'];
        final destLng = _activeBooking!['destination_longitude'];
        if (destLat is num && destLng is num && destLat.isFinite && destLng.isFinite) {
          final destLoc = LatLng((destLat).toDouble(), (destLng).toDouble());
          final routeData = await getRouteCoordinates(_region!, destLoc);
          if (routeData != null && mounted) setState(() => _routeCoords = routeData.coordinates);
        }
      }
    } catch (_) { _showMsg('Could not start ride.'); }
  }

  Future<void> _handleFinishRide() async {
    try {
      await fb.updateBookingStatus(_activeBookingId!, 'COMPLETED');
      setState(() {
        _tracking = false;
        _trackingStatus = null;
        _activeBookingId = null;
        _activeBooking = null;
        _patientLocation = null;
        _routeCoords = null;
      });
      _showMsg('Ride Completed! Great job! 🎉');
    } catch (_) { _showMsg('Could not finish ride.'); }
  }

  void _showMsg(String msg) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  String _getVehicleIcon(String? type) {
    switch (type?.toLowerCase()) {
      case 'bike': return '🏍️';
      case 'scooty': return '🛵';
      case 'rickshaw': return '🛺';
      default: return '🚖';
    }
  }

  @override
  void dispose() {
    _locationSub?.cancel();
    _bookingSub?.cancel();
    _bottomController.dispose();
    _pulseController.dispose();
    _modalController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.of(context).padding.top;
    final bottomPadding = MediaQuery.of(context).padding.bottom;

    if (_loading || _region == null) {
      return Scaffold(body: Center(child: Column(
        mainAxisAlignment: MainAxisAlignment.center, children: const [
          CircularProgressIndicator(color: AppColors.primary),
          SizedBox(height: AppSpacing.lg),
          Text('Setting up dashboard...', style: TextStyle(color: AppColors.textSecondary)),
        ])));
    }

    // Markers
    final markers = <Marker>[];
    markers.add(Marker(point: _region!, width: 40, height: 40,
        child: const Text('📍', style: TextStyle(fontSize: 30))));
    if (_tracking && _patientLocation != null && _trackingStatus != 'IN_PROGRESS') {
      markers.add(Marker(point: _patientLocation!, width: 40, height: 40,
          child: const Text('🧍', style: TextStyle(fontSize: 30))));
    }
    if (_tracking && _trackingStatus == 'IN_PROGRESS' && _activeBooking?['destination_latitude'] != null) {
      final destLat = _activeBooking!['destination_latitude'];
      final destLng = _activeBooking!['destination_longitude'];
      if (destLat is num && destLng is num && destLat.isFinite && destLng.isFinite) {
        markers.add(Marker(point: LatLng((destLat).toDouble(), (destLng).toDouble()),
            width: 40, height: 40,
            child: const Text('🏁', style: TextStyle(fontSize: 30))));
      }
    }

    // Polylines
    final polylines = <Polyline>[];
    if (_tracking && _routeCoords != null) {
      polylines.add(Polyline(points: _routeCoords!,
          color: AppColors.routeColor, strokeWidth: 4));
    }

    return Scaffold(
      body: Stack(
        children: [
          // Map
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: _region!,
              initialZoom: 15.0,
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.ola.ola_flutter',
              ),
              PolylineLayer(polylines: polylines),
              MarkerLayer(markers: markers),
            ],
          ),

          // Top Bar
          Positioned(
            top: 0, left: 0, right: 0,
            child: Padding(
              padding: EdgeInsets.only(top: topPadding + AppSpacing.sm,
                  left: AppSpacing.lg, right: AppSpacing.lg),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                // Logout
                _circleButton('🚪', () async {
                  if (_online) { _showMsg('Please go offline before logging out.'); return; }
                  await fb.logoutUser();
                  if (!context.mounted) return;
                  Navigator.of(context).pushReplacementNamed('/login');
                }),
                // Status Badge
                AnimatedBuilder(
                  animation: _pulseController,
                  builder: (context, child) => Transform.scale(
                    scale: _online ? _pulseAnim.value : 1,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
                      decoration: BoxDecoration(
                        color: _online ? const Color(0x264CAF50) : AppColors.bg,
                        borderRadius: BorderRadius.circular(AppRadius.full),
                        boxShadow: AppShadows.md,
                      ),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        Container(width: 8, height: 8, decoration: BoxDecoration(
                            shape: BoxShape.circle, color: _online ? AppColors.online : AppColors.offline)),
                        const SizedBox(width: AppSpacing.sm),
                        Text(_online ? 'ONLINE' : 'OFFLINE',
                            style: TextStyle(fontSize: AppFontSizes.xs, fontWeight: FontWeight.w800, letterSpacing: 1,
                                color: _online ? AppColors.online : AppColors.textSecondary)),
                      ]),
                    ),
                  ),
                ),
                // Settings
                _circleButton('⚙️', () {
                  if (_online) { _showMsg('Go offline before editing settings.'); return; }
                  Navigator.of(context).pushNamed('/driver-settings',
                      arguments: {'user': _user, 'driver': _driver}).then((result) {
                    if (result is Map<String, dynamic> && mounted) setState(() => _driver = result);
                  });
                }),
              ]),
            ),
          ),

          // Tracking Info Bar
          if (_tracking && _patientLocation != null)
            Positioned(
              top: topPadding + 70, left: AppSpacing.lg, right: AppSpacing.lg,
              child: Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(color: AppColors.bg,
                    borderRadius: BorderRadius.circular(AppRadius.md), boxShadow: AppShadows.lg),
                child: Row(children: [
                  Text(_getVehicleIcon(_driver?['vehicle_type']), style: const TextStyle(fontSize: 28)),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(
                      _trackingStatus == 'ACCEPTED' ? 'Heading to Passenger'
                          : _trackingStatus == 'ARRIVED' ? 'Waiting for Passenger'
                          : 'Heading to Destination',
                      style: const TextStyle(fontSize: AppFontSizes.md, fontWeight: FontWeight.w700, color: AppColors.text)),
                    Text(
                      _trackingStatus == 'ACCEPTED' ? 'Follow the route on map'
                          : _trackingStatus == 'ARRIVED' ? 'Passenger has been notified'
                          : 'Follow route to destination',
                      style: const TextStyle(fontSize: AppFontSizes.xs, color: AppColors.textSecondary)),
                  ])),
                ]),
              ),
            ),

          // Bottom Panel
          Positioned(
            bottom: 0, left: 0, right: 0,
            child: SlideTransition(
              position: _bottomSlide,
              child: Container(
                padding: EdgeInsets.fromLTRB(AppSpacing.xxl, AppSpacing.md, AppSpacing.xxl, bottomPadding + AppSpacing.lg),
                decoration: BoxDecoration(color: AppColors.bg,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.xxl)),
                    boxShadow: AppShadows.xl),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Center(child: Container(width: 40, height: 4,
                      decoration: BoxDecoration(color: AppColors.border, borderRadius: BorderRadius.circular(2)))),
                  const SizedBox(height: AppSpacing.lg),

                  // Driver Info
                  Row(children: [
                    Container(width: 50, height: 50,
                        decoration: BoxDecoration(color: AppColors.bgLight, borderRadius: BorderRadius.circular(25)),
                        alignment: Alignment.center,
                        child: Text(_getVehicleIcon(_driver?['vehicle_type']), style: const TextStyle(fontSize: 26))),
                    const SizedBox(width: AppSpacing.lg),
                    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(_user?['name'] ?? 'Driver',
                          style: const TextStyle(fontSize: AppFontSizes.lg, fontWeight: FontWeight.w700, color: AppColors.text)),
                      const SizedBox(height: 2),
                      Text('${_driver?['ambulance_number'] ?? 'Ola Cab'} (${_driver?['vehicle_type'] ?? 'Car'})',
                          style: const TextStyle(fontSize: AppFontSizes.sm, color: AppColors.textSecondary)),
                    ]),
                  ]),
                  const SizedBox(height: AppSpacing.xl),

                  // Action Button
                  if (_tracking) ...[
                    if (_trackingStatus == 'ACCEPTED')
                      _actionButton('📍  ARRIVED AT PICKUP', AppColors.routeColor, _handleReachedLocation),
                    if (_trackingStatus == 'ARRIVED')
                      _actionButton('🚀  START RIDE', AppColors.primaryDark, _handleStartRide),
                    if (_trackingStatus == 'IN_PROGRESS')
                      _actionButton('✅  FINISH RIDE', AppColors.primary, _handleFinishRide),
                  ] else if (!_online)
                    _actionButton('⚡  GO ONLINE', AppColors.primary, _handleGoOnline)
                  else
                    SizedBox(
                      width: double.infinity, height: 52,
                      child: OutlinedButton(
                        onPressed: _handleGoOffline,
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: AppColors.border, width: 1.5),
                          backgroundColor: AppColors.bgLight,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.md)),
                        ),
                        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: const [
                          Text('🔴', style: TextStyle(fontSize: 18)),
                          SizedBox(width: AppSpacing.sm),
                          Text('GO OFFLINE', style: TextStyle(color: AppColors.textSecondary,
                              fontWeight: FontWeight.w800, fontSize: AppFontSizes.lg, letterSpacing: 2)),
                        ]),
                      ),
                    ),
                ]),
              ),
            ),
          ),

          // Incoming Booking Modal
          if (_booking != null)
            AnimatedBuilder(
              animation: _modalController,
              builder: (context, _) => Opacity(
                opacity: _modalOpacity.value,
                child: Container(
                  color: AppColors.bgOverlay,
                  child: Align(
                    alignment: Alignment.bottomCenter,
                    child: SlideTransition(
                      position: _modalSlide,
                      child: Container(
                        width: double.infinity,
                        padding: EdgeInsets.fromLTRB(AppSpacing.xxl, AppSpacing.xxl, AppSpacing.xxl, bottomPadding + AppSpacing.xxl),
                        decoration: const BoxDecoration(color: AppColors.bg,
                            borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadius.xxl))),
                        child: Column(mainAxisSize: MainAxisSize.min, children: [
                          Center(child: Container(width: 40, height: 4,
                              decoration: BoxDecoration(color: AppColors.border, borderRadius: BorderRadius.circular(2)))),
                          const SizedBox(height: AppSpacing.xl),
                          // Badge
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
                            decoration: BoxDecoration(color: const Color(0xFFFFF3E0),
                                borderRadius: BorderRadius.circular(AppRadius.full)),
                            child: Row(mainAxisSize: MainAxisSize.min, children: const [
                              Text('⚡', style: TextStyle(fontSize: 16)),
                              SizedBox(width: AppSpacing.xs),
                              Text('RIDE REQUEST', style: TextStyle(fontSize: AppFontSizes.xs,
                                  fontWeight: FontWeight.w800, color: AppColors.danger, letterSpacing: 1)),
                            ]),
                          ),
                          const SizedBox(height: AppSpacing.lg),
                          const Text('Incoming Ride Request', style: TextStyle(fontSize: AppFontSizes.xxl,
                              fontWeight: FontWeight.w700, color: AppColors.text)),
                          const SizedBox(height: AppSpacing.xl),
                          // Pickup detail
                          Container(
                            padding: const EdgeInsets.all(AppSpacing.lg),
                            decoration: BoxDecoration(color: AppColors.bgLight,
                                borderRadius: BorderRadius.circular(AppRadius.md)),
                            child: Row(children: [
                              Container(width: 40, height: 40, decoration: BoxDecoration(color: AppColors.bg,
                                  borderRadius: BorderRadius.circular(20)),
                                alignment: Alignment.center, child: const Text('📍')),
                              const SizedBox(width: AppSpacing.md),
                              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                const Text('PICKUP LOCATION', style: TextStyle(fontSize: AppFontSizes.xs,
                                    color: AppColors.textSecondary)),
                                const SizedBox(height: 2),
                                Text(_booking?['pickup_location'] ?? 'Current Location',
                                    style: const TextStyle(fontSize: AppFontSizes.md, fontWeight: FontWeight.w600,
                                        color: AppColors.text), maxLines: 2, overflow: TextOverflow.ellipsis),
                              ])),
                            ]),
                          ),
                          if (_booking?['destination_location'] != null) ...[
                            const SizedBox(height: AppSpacing.sm),
                            Container(
                              padding: const EdgeInsets.all(AppSpacing.lg),
                              decoration: BoxDecoration(color: AppColors.bgLight,
                                  borderRadius: BorderRadius.circular(AppRadius.md)),
                              child: Row(children: [
                                Container(width: 40, height: 40, decoration: BoxDecoration(
                                    color: AppColors.routeColor.withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(20)),
                                  alignment: Alignment.center, child: const Text('🏁')),
                                const SizedBox(width: AppSpacing.md),
                                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                  const Text('DESTINATION', style: TextStyle(fontSize: AppFontSizes.xs,
                                      color: AppColors.textSecondary)),
                                  const SizedBox(height: 2),
                                  Text(_booking!['destination_location'],
                                      style: const TextStyle(fontSize: AppFontSizes.md, fontWeight: FontWeight.w600,
                                          color: AppColors.text), maxLines: 2, overflow: TextOverflow.ellipsis),
                                ])),
                              ]),
                            ),
                          ],
                          const SizedBox(height: AppSpacing.xl),
                          // Accept
                          SizedBox(width: double.infinity, height: 52,
                            child: ElevatedButton(
                              onPressed: _handleAcceptBooking,
                              child: const Text('Accept Ride'),
                            )),
                          const SizedBox(height: AppSpacing.md),
                          // Decline
                          TextButton(
                            onPressed: () {
                              setState(() => _booking = null);
                              _modalController.reverse();
                            },
                            child: const Text('Decline', style: TextStyle(color: AppColors.danger,
                                fontWeight: FontWeight.w600, fontSize: AppFontSizes.md)),
                          ),
                        ]),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _actionButton(String label, Color color, VoidCallback onPressed) {
    return SizedBox(
      width: double.infinity, height: 52,
      child: ElevatedButton(
        onPressed: onPressed,
        style: ElevatedButton.styleFrom(backgroundColor: color,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.md))),
        child: Text(label, style: const TextStyle(fontWeight: FontWeight.w800,
            fontSize: AppFontSizes.lg, letterSpacing: 2, color: AppColors.textOnPrimary)),
      ),
    );
  }

  Widget _circleButton(String icon, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(width: 42, height: 42,
        decoration: BoxDecoration(color: AppColors.bg, shape: BoxShape.circle, boxShadow: AppShadows.md),
        alignment: Alignment.center,
        child: Text(icon, style: const TextStyle(fontSize: 20))),
    );
  }
}
