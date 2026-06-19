import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart';
import 'package:geocoding/geocoding.dart' as geo;
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;
import '../services/routing_service.dart';

class PatientBookingScreen extends StatefulWidget {
  const PatientBookingScreen({super.key});

  @override
  State<PatientBookingScreen> createState() => _PatientBookingScreenState();
}

class _PatientBookingScreenState extends State<PatientBookingScreen>
    with TickerProviderStateMixin {
  Map<String, dynamic>? _user;
  final MapController _mapController = MapController();
  LatLng? _location;
  bool _loading = true;
  bool _bookingLoading = false;

  // States: idle, searching, accepted
  String _bookingState = 'idle';
  String? _trackingStatus;
  String? _bookingId;
  List<Map<String, dynamic>> _activeDrivers = [];
  LatLng? _pickupCoords;
  String _pickupAddress = 'Locating...';
  String _destinationAddress = '';
  LatLng? _destinationCoords;
  String _activeMapField = 'pickup';
  List<LatLng>? _previewRoute;
  String? _previewDistance;
  Map<String, dynamic>? _assignedDriver;
  LatLng? _driverLocation;
  List<LatLng>? _routeCoords;

  StreamSubscription? _driversSub;
  StreamSubscription? _bookingStatusSub;
  StreamSubscription? _driverLocSub;
  Timer? _expireTimer;

  final _destController = TextEditingController();

  late AnimationController _bottomSheetController;
  late AnimationController _pulseController;
  late AnimationController _checkController;
  late Animation<Offset> _bottomSlide;
  late Animation<double> _pulseAnim;
  late Animation<double> _checkAnim;

  @override
  void initState() {
    super.initState();
    _bottomSheetController = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _pulseController = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500));
    _checkController = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));

    _bottomSlide = Tween<Offset>(begin: const Offset(0, 1), end: Offset.zero)
        .animate(CurvedAnimation(parent: _bottomSheetController, curve: Curves.easeOut));
    _pulseAnim = Tween<double>(begin: 0.3, end: 0.0)
        .animate(CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut));
    _checkAnim = Tween<double>(begin: 0, end: 1)
        .animate(CurvedAnimation(parent: _checkController, curve: Curves.elasticOut));

    _loadLocation();
    _listenForDrivers();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_user == null) {
      final args = ModalRoute.of(context)?.settings.arguments as Map<String, dynamic>?;
      _user = args?['user'] as Map<String, dynamic>?;
    }
  }

  Future<void> _loadLocation() async {
    final permission = await Geolocator.requestPermission();
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
      if (mounted) setState(() => _loading = false);
      return;
    }

    try {
      final pos = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high));
      if (mounted) {
        setState(() {
          _location = LatLng(pos.latitude, pos.longitude);
          _pickupCoords = _location;
          _loading = false;
        });
        _bottomSheetController.forward();
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _listenForDrivers() {
    _driversSub = fb.listenForActiveDrivers().listen((drivers) {
      if (mounted) setState(() => _activeDrivers = drivers);
    });
  }

  Future<void> _bookAmbulance() async {
    if (_destinationAddress.trim().isEmpty) {
      _showMsg('Please enter your destination.');
      return;
    }

    setState(() { _bookingLoading = true; _bookingState = 'searching'; });
    _pulseController.repeat(reverse: true);

    try {
      final lat = _pickupCoords?.latitude ?? _location!.latitude;
      final lng = _pickupCoords?.longitude ?? _location!.longitude;

      // Geocode destination
      double? destLat, destLng;
      try {
        final locations = await geo.locationFromAddress(_destinationAddress);
        if (locations.isNotEmpty) {
          destLat = locations[0].latitude;
          destLng = locations[0].longitude;
          setState(() => _destinationCoords = LatLng(destLat!, destLng!));
        } else {
          _showMsg('Could not find the destination address.');
          setState(() { _bookingLoading = false; _bookingState = 'idle'; });
          _pulseController.stop();
          return;
        }
      } catch (_) {
        _showMsg('Could not resolve destination address.');
        setState(() { _bookingLoading = false; _bookingState = 'idle'; });
        _pulseController.stop();
        return;
      }

      final bookingId = await fb.createBooking(
        _user!['user_id'], _pickupAddress, lat, lng, _destinationAddress, destLat, destLng);
      setState(() => _bookingId = bookingId);

      // 60-second auto-expiration
      _expireTimer = Timer(const Duration(seconds: 60), () async {
        _bookingStatusSub?.cancel();
        try { await fb.expireBooking(bookingId); } catch (_) {}
        if (mounted) {
          _showMsg('No cabs accepted your request. Please try again.');
          setState(() => _bookingState = 'idle');
          _pulseController.stop();
        }
      });

      // Listen for status changes
      _bookingStatusSub = fb.listenForBookingStatus(bookingId).listen((bookingData) async {
        final status = bookingData['status'] as String?;
        final previousStatus = _trackingStatus;
        
        if (['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'].contains(status)) {
          setState(() => _trackingStatus = status);
          
          // If status transitioned to IN_PROGRESS, update the route to destination
          if (status == 'IN_PROGRESS' && previousStatus != 'IN_PROGRESS') {
            if (_destinationCoords != null) {
              final routeData = await getRouteCoordinates(_pickupCoords ?? _location!, _destinationCoords!);
              if (routeData != null && mounted) {
                 setState(() => _routeCoords = routeData.coordinates);
                 _mapController.move(_pickupCoords ?? _location!, 14.0);
              }
            }
          }

          if (_bookingState != 'accepted') {
            _expireTimer?.cancel();
            _pulseController.stop();
            setState(() => _bookingState = 'accepted');
            _checkController.forward();

            // Fetch driver info
            try {
              final driverData = await fb.getDriverById(bookingData['driver_id']);
              if (driverData != null && mounted) {
                setState(() => _assignedDriver = driverData);
                _showMsg('Driver ${driverData['name']} assigned! 🚖');

                // Listen for driver location
                _driverLocSub = fb.listenForDriverLocation(bookingData['driver_id']).listen((loc) async {
                  if (mounted) {
                    final dLat = loc['latitude'];
                    final dLng = loc['longitude'];
                    if (dLat is num && dLng is num && dLat.isFinite && dLng.isFinite) {
                      setState(() => _driverLocation = LatLng(dLat.toDouble(), dLng.toDouble()));
                    }
                  }

                  if (_routeCoords == null && _trackingStatus != 'IN_PROGRESS') {
                    final endLoc = _pickupCoords ?? _location!;
                    final lat = bookingData['driver_start_latitude'];
                    final lng = bookingData['driver_start_longitude'];
                    LatLng startLatLng = endLoc; // fallback
                    if (lat is num && lng is num && lat.isFinite && lng.isFinite) {
                        startLatLng = LatLng((lat).toDouble(), (lng).toDouble());
                    } else {
                        final dLat = loc['latitude'];
                        final dLng = loc['longitude'];
                        if (dLat is num && dLng is num && dLat.isFinite && dLng.isFinite) {
                            startLatLng = LatLng(dLat.toDouble(), dLng.toDouble());
                        }
                    }
                    final routeData = await getRouteCoordinates(startLatLng, endLoc);
                    if (routeData != null && mounted) setState(() => _routeCoords = routeData.coordinates);
                  }
                });
              }
            } catch (_) {}
          }
        } else if (status == 'COMPLETED' && _bookingState == 'accepted') {
          _driverLocSub?.cancel();
          _bookingStatusSub?.cancel();
          if (mounted) {
            setState(() {
              _trackingStatus = null;
              _assignedDriver = null;
              _driverLocation = null;
              _routeCoords = null;
              _bookingState = 'idle';
            });
            _showMsg('Ride Completed ✅');
          }
        }
      });
    } catch (err) {
      _expireTimer?.cancel();
      _pulseController.stop();
      _showMsg('Could not book. Please try again.');
      setState(() => _bookingState = 'idle');
    } finally {
      if (mounted) setState(() => _bookingLoading = false);
    }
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
    _driversSub?.cancel();
    _bookingStatusSub?.cancel();
    _driverLocSub?.cancel();
    _expireTimer?.cancel();
    _destController.dispose();
    _bottomSheetController.dispose();
    _pulseController.dispose();
    _checkController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.of(context).padding.top;
    final bottomPadding = MediaQuery.of(context).padding.bottom;

    if (_loading || _location == null) {
      return Scaffold(
        body: Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: const [
          CircularProgressIndicator(color: AppColors.primary),
          SizedBox(height: AppSpacing.lg),
          Text('Getting your location...', style: TextStyle(color: AppColors.textSecondary, fontSize: AppFontSizes.md)),
        ])),
      );
    }

    // Build markers
    final markers = <Marker>[];
    // Pickup marker
    if (_pickupCoords != null) {
      markers.add(Marker(point: _pickupCoords!, width: 40, height: 40,
          child: const Text('📍', style: TextStyle(fontSize: 30))));
    }
    // Destination marker
    if (_destinationCoords != null) {
      markers.add(Marker(point: _destinationCoords!, width: 40, height: 40,
          child: const Text('🏁', style: TextStyle(fontSize: 30))));
    }
    // Driver marker
    if (_bookingState == 'accepted' && _driverLocation != null) {
      markers.add(Marker(point: _driverLocation!, width: 40, height: 40,
          child: const Text('🚖', style: TextStyle(fontSize: 30))));
    }

    // Active drivers
    for (final driver in _activeDrivers) {
      if (_bookingState == 'accepted' && _assignedDriver != null && driver['id'] != _assignedDriver!['id']) continue;
      final lat = driver['latitude'];
      final lng = driver['longitude'];
      if (lat is num && lng is num && lat.isFinite && lng.isFinite) {
        markers.add(Marker(
          point: LatLng((lat).toDouble(), (lng).toDouble()),
          width: 30, height: 30,
          child: Container(decoration: BoxDecoration(color: AppColors.primary, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2))),
        ));
      }
    }

    // Build polylines
    final polylines = <Polyline>[];
    if (_bookingState == 'idle' && _previewRoute != null) {
      polylines.add(Polyline(points: _previewRoute!,
          color: AppColors.routeColor, strokeWidth: 4));
    }
    if (_bookingState == 'accepted' && _routeCoords != null) {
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
              initialCenter: _location!,
              initialZoom: 15.0,
              onTap: (tapPosition, latLng) async {
                if (_bookingState != 'idle') return;
                if (_activeMapField == 'pickup') {
                  setState(() => _pickupCoords = latLng);
                  try {
                    final placemarks = await geo.placemarkFromCoordinates(latLng.latitude, latLng.longitude);
                    if (placemarks.isNotEmpty && mounted) {
                      setState(() => _pickupAddress = placemarks[0].name ?? placemarks[0].street ?? 'Selected Location');
                    }
                  } catch (_) {
                    if (mounted) setState(() => _pickupAddress = 'Selected Location');
                  }
                } else {
                  setState(() => _destinationCoords = latLng);
                  try {
                    final placemarks = await geo.placemarkFromCoordinates(latLng.latitude, latLng.longitude);
                    if (placemarks.isNotEmpty && mounted) {
                      final name = placemarks[0].name ?? placemarks[0].street ?? 'Selected Location';
                      setState(() => _destinationAddress = name);
                      _destController.text = name;
                    }
                  } catch (_) {}
                  // Fetch route preview
                  _fetchPreviewRoute();
                }
              },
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

          // Search Pulse Overlay
          if (_bookingState == 'searching')
            AnimatedBuilder(
              animation: _pulseController,
              builder: (context, _) => Center(
                child: Stack(alignment: Alignment.center, children: [
                  Opacity(opacity: _pulseAnim.value,
                    child: Container(width: 200, height: 200, decoration: BoxDecoration(
                        shape: BoxShape.circle, color: AppColors.primary.withValues(alpha: 0.3)))),
                  Container(width: 60, height: 60, decoration: BoxDecoration(
                      shape: BoxShape.circle, color: AppColors.bg, boxShadow: AppShadows.lg),
                    alignment: Alignment.center,
                    child: const Text('🚖', style: TextStyle(fontSize: 28))),
                ]),
              ),
            ),

          // Top Bar
          Positioned(
            top: 0, left: 0, right: 0,
            child: Padding(
              padding: EdgeInsets.only(top: topPadding + AppSpacing.sm,
                  left: AppSpacing.lg, right: AppSpacing.lg),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _circleButton('←', () {
                    if (_bookingState != 'searching') Navigator.of(context).pop();
                  }),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
                    decoration: BoxDecoration(color: AppColors.bg,
                        borderRadius: BorderRadius.circular(AppRadius.full), boxShadow: AppShadows.sm),
                    child: Text(
                      _bookingState == 'idle' ? 'Confirm Pickup'
                          : _bookingState == 'searching' ? 'Searching...' : 'Driver Found!',
                      style: const TextStyle(fontSize: AppFontSizes.lg, fontWeight: FontWeight.w700, color: AppColors.text),
                    ),
                  ),
                  const SizedBox(width: 42),
                ],
              ),
            ),
          ),

          // Tracking Info Bar
          if (_bookingState == 'accepted' && _driverLocation != null)
            Positioned(
              top: topPadding + 70, left: AppSpacing.lg, right: AppSpacing.lg,
              child: Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(color: AppColors.bg,
                    borderRadius: BorderRadius.circular(AppRadius.md), boxShadow: AppShadows.lg),
                child: Row(children: [
                  Text(_getVehicleIcon(_assignedDriver?['vehicle_type']), style: const TextStyle(fontSize: 28)),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(
                      _trackingStatus == 'ACCEPTED' ? 'Driver is Arriving'
                          : _trackingStatus == 'ARRIVED' ? 'Driver has Arrived!'
                          : 'Ride in Progress',
                      style: const TextStyle(fontSize: AppFontSizes.md, fontWeight: FontWeight.w700, color: AppColors.text)),
                    const SizedBox(height: 2),
                    Text(
                      _trackingStatus == 'ACCEPTED' ? 'Follow their live location'
                          : _trackingStatus == 'ARRIVED' ? 'Please meet your driver at the pickup.'
                          : 'Heading to your destination.',
                      style: const TextStyle(fontSize: AppFontSizes.sm, color: AppColors.textSecondary)),
                  ])),
                ]),
              ),
            ),

          // Bottom Sheet
          Positioned(
            bottom: 0, left: 0, right: 0,
            child: SlideTransition(
              position: _bottomSlide,
              child: Container(
                padding: EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, bottomPadding + AppSpacing.lg),
                decoration: BoxDecoration(color: AppColors.bg,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(24)), boxShadow: AppShadows.lg),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Center(child: Container(width: 40, height: 4,
                      decoration: BoxDecoration(color: AppColors.border, borderRadius: BorderRadius.circular(2)))),
                  const SizedBox(height: AppSpacing.xl),

                  if (_bookingState == 'idle') ...[
                    // Pickup
                    _locationField('PICKUP (TAP TO EDIT ON MAP)', _pickupAddress, AppColors.primary,
                        _activeMapField == 'pickup', () => setState(() => _activeMapField = 'pickup')),
                    const SizedBox(height: AppSpacing.sm),
                    // Destination
                    _destinationField(),
                    const SizedBox(height: AppSpacing.lg),
                    // Book button
                    SizedBox(width: double.infinity, height: 52,
                      child: ElevatedButton(
                        onPressed: _bookingLoading ? null : _bookAmbulance,
                        child: Text(_bookingLoading ? 'Requesting...' : 'Request Taxi'),
                      ),
                    ),
                  ],

                  if (_bookingState == 'searching') ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: AppSpacing.xl),
                      child: Column(children: [
                        const CircularProgressIndicator(color: AppColors.primary),
                        const SizedBox(height: AppSpacing.lg),
                        const Text('Looking for nearby cabs', style: TextStyle(
                            fontSize: AppFontSizes.xl, fontWeight: FontWeight.w700, color: AppColors.text)),
                        const SizedBox(height: AppSpacing.sm),
                        const Text('Please wait while we connect you...', style: TextStyle(
                            fontSize: AppFontSizes.sm, color: AppColors.textSecondary)),
                        const SizedBox(height: AppSpacing.xxl),
                        TextButton(
                          onPressed: () async {
                            _bookingStatusSub?.cancel();
                            _expireTimer?.cancel();
                            _pulseController.stop();
                            if (_bookingId != null) try { await fb.cancelBooking(_bookingId!); } catch (_) {}
                            setState(() => _bookingState = 'idle');
                          },
                          child: const Text('Cancel', style: TextStyle(color: AppColors.danger, fontWeight: FontWeight.w600)),
                        ),
                      ]),
                    ),
                  ],

                  if (_bookingState == 'accepted') ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: AppSpacing.xl),
                      child: Column(children: [
                        ScaleTransition(scale: _checkAnim,
                          child: const Text('✅', style: TextStyle(fontSize: 56))),
                        const SizedBox(height: AppSpacing.xl),
                        Text(
                          _trackingStatus == 'IN_PROGRESS' ? 'Ride in Progress!'
                              : _trackingStatus == 'ARRIVED' ? 'Driver has arrived!'
                              : 'Driver is on the way!',
                          style: const TextStyle(fontSize: AppFontSizes.xl, fontWeight: FontWeight.w700, color: AppColors.primary),
                          textAlign: TextAlign.center,
                        ),
                        if (_assignedDriver != null) ...[
                          const SizedBox(height: AppSpacing.md),
                          Text(_getVehicleIcon(_assignedDriver!['vehicle_type']), style: const TextStyle(fontSize: 24)),
                          Text(_assignedDriver!['name'] ?? 'Your Driver',
                              style: const TextStyle(fontSize: AppFontSizes.lg, fontWeight: FontWeight.w700, color: AppColors.text)),
                          Text('${_assignedDriver!['vehicle_type']} • ${_assignedDriver!['ambulance_number']}',
                              style: const TextStyle(fontSize: AppFontSizes.sm, color: AppColors.textSecondary)),
                        ],
                        const SizedBox(height: AppSpacing.lg),
                        TextButton(
                          onPressed: () {
                            _bookingStatusSub?.cancel();
                            _driverLocSub?.cancel();
                            Navigator.of(context).pop();
                          },
                          child: const Text('Finish / Close Map',
                              style: TextStyle(color: AppColors.textSecondary, fontWeight: FontWeight.w600)),
                        ),
                      ]),
                    ),
                  ],
                ]),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _fetchPreviewRoute() async {
    if (_pickupCoords != null && _destinationCoords != null) {
      final routeData = await getRouteCoordinates(_pickupCoords!, _destinationCoords!);
      if (routeData != null && mounted) {
        setState(() {
          _previewRoute = routeData.coordinates;
          _previewDistance = (routeData.distance / 1000).toStringAsFixed(1);
        });
      }
    }
  }

  Widget _locationField(String label, String address, Color dotColor, bool active, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: active ? AppColors.primary : Colors.transparent, width: 1.5),
          color: active ? AppColors.primary.withValues(alpha: 0.06) : Colors.transparent,
        ),
        child: Row(children: [
          Container(width: 12, height: 12, decoration: BoxDecoration(shape: BoxShape.circle, color: dotColor)),
          const SizedBox(width: AppSpacing.md),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: const TextStyle(fontSize: AppFontSizes.xs, fontWeight: FontWeight.w700,
                color: AppColors.textSecondary, letterSpacing: 1)),
            const SizedBox(height: 2),
            Text(address, style: const TextStyle(fontSize: AppFontSizes.lg, fontWeight: FontWeight.w600, color: AppColors.text),
                maxLines: 1, overflow: TextOverflow.ellipsis),
          ])),
        ]),
      ),
    );
  }

  Widget _destinationField() {
    final active = _activeMapField == 'destination';
    return GestureDetector(
      onTap: () => setState(() => _activeMapField = 'destination'),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: active ? AppColors.primary : Colors.transparent, width: 1.5),
          color: active ? AppColors.primary.withValues(alpha: 0.06) : Colors.transparent,
        ),
        child: Row(children: [
          Container(width: 12, height: 12, decoration: BoxDecoration(shape: BoxShape.circle, color: AppColors.routeColor)),
          const SizedBox(width: AppSpacing.md),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              const Text('DESTINATION (ENTER OR TAP MAP)', style: TextStyle(fontSize: AppFontSizes.xs,
                  fontWeight: FontWeight.w700, color: AppColors.textSecondary, letterSpacing: 1)),
              if (_previewDistance != null)
                Text('$_previewDistance km', style: const TextStyle(fontSize: AppFontSizes.xs,
                    fontWeight: FontWeight.w700, color: AppColors.routeColor)),
            ]),
            TextField(
              controller: _destController,
              onChanged: (text) {
                setState(() { _destinationAddress = text; _activeMapField = 'destination'; });
              },
              style: const TextStyle(fontSize: AppFontSizes.md, color: AppColors.text),
              decoration: const InputDecoration(hintText: 'Where to?', border: InputBorder.none,
                  contentPadding: EdgeInsets.zero, isDense: true,
                  hintStyle: TextStyle(color: AppColors.placeholder)),
            ),
          ])),
        ]),
      ),
    );
  }

  Widget _circleButton(String icon, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(width: 42, height: 42,
        decoration: BoxDecoration(color: AppColors.bg, shape: BoxShape.circle, boxShadow: AppShadows.md),
        alignment: Alignment.center,
        child: Text(icon, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.text))),
    );
  }
}
