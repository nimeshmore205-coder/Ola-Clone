import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart';
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with TickerProviderStateMixin {
  Map<String, dynamic>? _user;
  final MapController _mapController = MapController();
  LatLng? _currentPosition;
  bool _showMenu = false;
  List<Map<String, dynamic>> _activeDrivers = [];
  StreamSubscription? _driverSub;

  late AnimationController _sheetController;
  late AnimationController _topBarController;
  late AnimationController _menuController;
  late Animation<Offset> _sheetSlide;
  late Animation<Offset> _topBarSlide;
  late Animation<double> _topBarOpacity;

  @override
  void initState() {
    super.initState();
    _sheetController = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _topBarController = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
    _menuController = AnimationController(vsync: this, duration: const Duration(milliseconds: 300));

    _sheetSlide = Tween<Offset>(begin: const Offset(0, 1), end: Offset.zero)
        .animate(CurvedAnimation(parent: _sheetController, curve: Curves.easeOut));
    _topBarSlide = Tween<Offset>(begin: const Offset(0, -2), end: Offset.zero)
        .animate(CurvedAnimation(parent: _topBarController, curve: Curves.easeOut));
    _topBarOpacity = Tween<double>(begin: 0, end: 1)
        .animate(CurvedAnimation(parent: _topBarController, curve: Curves.easeOut));

    _topBarController.forward();
    Future.delayed(const Duration(milliseconds: 300), () => _sheetController.forward());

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
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) return;

    final pos = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high));
    if (mounted) {
      setState(() => _currentPosition = LatLng(pos.latitude, pos.longitude));
      _mapController.move(_currentPosition!, 15.0);
    }
  }

  void _listenForDrivers() {
    _driverSub = fb.listenForActiveDrivers().listen((drivers) {
      if (mounted) setState(() => _activeDrivers = drivers);
    });
  }

  Future<void> _logout() async {
    try {
      if (_user?['user_id'] != null) {
        final driverData = await fb.getDriverByUser(_user!['user_id']);
        if (driverData != null) await fb.goOffline(driverData['id']);
      }
      await fb.logoutUser();
      if (mounted) Navigator.of(context).pushReplacementNamed('/login');
    } catch (_) {}
  }

  @override
  void dispose() {
    _driverSub?.cancel();
    _sheetController.dispose();
    _topBarController.dispose();
    _menuController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.of(context).padding.top;
    final bottomPadding = MediaQuery.of(context).padding.bottom;
    final userName = _user?['name'] ?? _user?['email']?.toString().split('@')[0] ?? 'User';
    final initials = userName.toString().isNotEmpty ? userName.toString()[0].toUpperCase() : 'U';

    return Scaffold(
      body: Stack(
        children: [
          // Map
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: _currentPosition ?? const LatLng(19.076, 72.8777),
              initialZoom: 15.0,
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.ola.ola_flutter',
              ),
              MarkerLayer(
                markers: _activeDrivers.where((driver) {
                  final lat = driver['latitude'];
                  final lng = driver['longitude'];
                  return lat is num && lng is num && lat.isFinite && lng.isFinite;
                }).map((driver) {
                  return Marker(
                    point: LatLng(
                      (driver['latitude'] as num).toDouble(),
                      (driver['longitude'] as num).toDouble(),
                    ),
                    width: 40, height: 40,
                    child: Container(
                      decoration: BoxDecoration(color: AppColors.primary, shape: BoxShape.circle, boxShadow: AppShadows.md),
                      alignment: Alignment.center,
                      child: const Text('🚖', style: TextStyle(fontSize: 20)),
                    ),
                  );
                }).toList(),
              ),
              if (_currentPosition != null)
                MarkerLayer(
                  markers: [
                    Marker(
                      point: _currentPosition!,
                      width: 20, height: 20,
                      child: Container(decoration: const BoxDecoration(color: AppColors.routeColor, shape: BoxShape.circle)),
                    ),
                  ],
                ),
            ],
          ),

          // Top Bar
          Positioned(
            top: 0, left: 0, right: 0,
            child: SlideTransition(
              position: _topBarSlide,
              child: FadeTransition(
                opacity: _topBarOpacity,
                child: Padding(
                  padding: EdgeInsets.only(top: topPadding + AppSpacing.sm,
                      left: AppSpacing.lg, right: AppSpacing.lg),
                  child: Row(
                    children: [
                      // Avatar
                      GestureDetector(
                        onTap: () => setState(() => _showMenu = !_showMenu),
                        child: Container(
                          width: 44, height: 44,
                          decoration: BoxDecoration(
                            color: AppColors.primary, shape: BoxShape.circle,
                            boxShadow: AppShadows.md,
                          ),
                          alignment: Alignment.center,
                          child: Text(initials, style: const TextStyle(
                              color: AppColors.textOnPrimary, fontSize: AppFontSizes.lg, fontWeight: FontWeight.w700)),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.md),
                      // Search bar
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md + 2),
                          decoration: BoxDecoration(
                            color: AppColors.bg,
                            borderRadius: BorderRadius.circular(AppRadius.full),
                            boxShadow: AppShadows.lg,
                          ),
                          child: Row(children: [
                            Container(width: 10, height: 10,
                                decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.primary)),
                            const SizedBox(width: AppSpacing.md),
                            const Text('Where to?', style: TextStyle(
                                fontSize: AppFontSizes.md, color: AppColors.textMuted, fontWeight: FontWeight.w500)),
                          ]),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          // Dropdown Menu
          if (_showMenu)
            Positioned(
              top: topPadding + 70, left: AppSpacing.lg,
              child: AnimatedOpacity(
                opacity: _showMenu ? 1 : 0,
                duration: const Duration(milliseconds: 200),
                child: Container(
                  width: 260,
                  padding: const EdgeInsets.all(AppSpacing.lg),
                  decoration: BoxDecoration(
                    color: AppColors.bg,
                    borderRadius: BorderRadius.circular(AppRadius.lg),
                    boxShadow: AppShadows.xl,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        Container(width: 48, height: 48,
                            decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.primary),
                            alignment: Alignment.center,
                            child: Text(initials, style: const TextStyle(color: AppColors.textOnPrimary,
                                fontSize: AppFontSizes.xl, fontWeight: FontWeight.w700))),
                        const SizedBox(width: AppSpacing.md),
                        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(userName.toString(), style: const TextStyle(fontSize: AppFontSizes.lg,
                              fontWeight: FontWeight.w700, color: AppColors.text)),
                          Text(_user?['email'] ?? '', style: const TextStyle(fontSize: AppFontSizes.xs, color: AppColors.textMuted)),
                        ]),
                      ]),
                      const Divider(height: AppSpacing.xl, color: AppColors.border),
                      GestureDetector(
                        onTap: () { setState(() => _showMenu = false); _logout(); },
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
                          child: Row(children: const [
                            Text('🚪', style: TextStyle(fontSize: 18)),
                            SizedBox(width: AppSpacing.md),
                            Text('Sign Out', style: TextStyle(fontSize: AppFontSizes.md, color: AppColors.danger, fontWeight: FontWeight.w600)),
                          ]),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),

          // Bottom Sheet
          Positioned(
            bottom: 0, left: 0, right: 0,
            child: SlideTransition(
              position: _sheetSlide,
              child: Container(
                padding: EdgeInsets.fromLTRB(AppSpacing.xxl, AppSpacing.md, AppSpacing.xxl, bottomPadding + AppSpacing.lg),
                decoration: BoxDecoration(
                  color: AppColors.bg,
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.xxl)),
                  boxShadow: AppShadows.xl,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Center(child: Container(width: 40, height: 4,
                        decoration: BoxDecoration(color: AppColors.border, borderRadius: BorderRadius.circular(2)))),
                    const SizedBox(height: AppSpacing.lg),
                    Text('Hello, $userName 👋',
                        style: const TextStyle(fontSize: AppFontSizes.xl, fontWeight: FontWeight.w700, color: AppColors.text)),
                    const SizedBox(height: AppSpacing.xs),
                    const Text('What would you like to do today?',
                        style: TextStyle(fontSize: AppFontSizes.sm, color: AppColors.textSecondary)),
                    const SizedBox(height: AppSpacing.xl),

                    // Book Ride Card
                    GestureDetector(
                      onTap: () => Navigator.of(context).pushNamed('/patient-booking', arguments: {'user': _user}),
                      child: Container(
                        padding: const EdgeInsets.all(AppSpacing.lg),
                        decoration: BoxDecoration(
                          color: AppColors.primary,
                          borderRadius: BorderRadius.circular(AppRadius.lg),
                          boxShadow: AppShadows.md,
                        ),
                        child: Row(children: [
                          Container(width: 48, height: 48,
                              decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white.withValues(alpha: 0.2)),
                              alignment: Alignment.center,
                              child: const Text('🚖', style: TextStyle(fontSize: 24))),
                          const SizedBox(width: AppSpacing.lg),
                          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: const [
                            Text('Book a Ride', style: TextStyle(fontSize: AppFontSizes.lg, fontWeight: FontWeight.w700, color: AppColors.textOnPrimary)),
                            SizedBox(height: 2),
                            Text('Tap to enter destination', style: TextStyle(fontSize: AppFontSizes.xs, color: Color(0xBFFFFFFF))),
                          ])),
                          const Text('→', style: TextStyle(fontSize: 22, color: AppColors.textOnPrimary, fontWeight: FontWeight.w600)),
                        ]),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
