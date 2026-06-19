import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;

class DriverSettingsScreen extends StatefulWidget {
  const DriverSettingsScreen({super.key});

  @override
  State<DriverSettingsScreen> createState() => _DriverSettingsScreenState();
}

class _DriverSettingsScreenState extends State<DriverSettingsScreen>
    with SingleTickerProviderStateMixin {
  Map<String, dynamic>? _driver;

  final _plateController = TextEditingController();
  final _licenseController = TextEditingController();
  String _vehicleType = 'Car';
  bool _loading = false;

  late AnimationController _fadeController;
  late Animation<double> _fadeAnim;

  @override
  void initState() {
    super.initState();
    _fadeController = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
    _fadeAnim = Tween<double>(begin: 0, end: 1).animate(CurvedAnimation(parent: _fadeController, curve: Curves.easeOut));
    _fadeController.forward();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_driver == null) {
      final args = ModalRoute.of(context)?.settings.arguments as Map<String, dynamic>?;
      _driver = args?['driver'] as Map<String, dynamic>?;
      _plateController.text = _driver?['ambulance_number'] ?? '';
      _licenseController.text = _driver?['license_number'] ?? '';
      _vehicleType = _driver?['vehicle_type'] ?? 'Car';
    }
  }

  @override
  void dispose() {
    _plateController.dispose();
    _licenseController.dispose();
    _fadeController.dispose();
    super.dispose();
  }

  Future<void> _handleUpdate() async {
    if (_plateController.text.isEmpty || _licenseController.text.isEmpty) {
      _showMsg('Please fill in all fields');
      return;
    }
    setState(() => _loading = true);
    try {
      final driverId = _driver?['_id'] ?? _driver?['id'];
      await fb.updateDriverDetails(driverId, _plateController.text.trim(),
          _licenseController.text.trim(), _vehicleType);
      _showMsg('Details updated! ✅');
      if (mounted) {
        Navigator.of(context).pop({
          ..._driver!,
          'ambulance_number': _plateController.text.trim(),
          'license_number': _licenseController.text.trim(),
          'vehicle_type': _vehicleType,
        });
      }
    } catch (_) {
      _showMsg('Could not update. Please try again.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showMsg(String msg) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.of(context).padding.top;

    return Scaffold(
      backgroundColor: AppColors.bg,
      body: Column(
        children: [
          // Header
          Container(
            padding: EdgeInsets.only(top: topPadding + AppSpacing.md, bottom: AppSpacing.md,
                left: AppSpacing.lg, right: AppSpacing.lg),
            child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              GestureDetector(
                onTap: () => Navigator.of(context).pop(),
                child: Container(width: 40, height: 40,
                    decoration: BoxDecoration(color: AppColors.bgLight, borderRadius: BorderRadius.circular(20)),
                    alignment: Alignment.center,
                    child: const Text('←', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.text))),
              ),
              const Text('Driver Settings',
                  style: TextStyle(fontSize: AppFontSizes.lg, fontWeight: FontWeight.w700, color: AppColors.text)),
              const SizedBox(width: 40),
            ]),
          ),

          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl),
              child: FadeTransition(
                opacity: _fadeAnim,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(height: AppSpacing.xl),
                    const Text('Update Your Details',
                        style: TextStyle(fontSize: AppFontSizes.xl, fontWeight: FontWeight.w700, color: AppColors.text)),
                    const SizedBox(height: AppSpacing.xl),

                    _labeledInput('TAXI PLATE NUMBER', 'e.g., MH-01-AB-1234', _plateController,
                        capitalization: TextCapitalization.characters),
                    _labeledInput('LICENSE NUMBER', 'e.g., DL-1234567890', _licenseController,
                        capitalization: TextCapitalization.characters),

                    // Vehicle Type
                    Padding(
                      padding: const EdgeInsets.only(bottom: AppSpacing.xl),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('VEHICLE TYPE',
                              style: TextStyle(fontSize: AppFontSizes.xs, fontWeight: FontWeight.w600,
                                  color: AppColors.textSecondary, letterSpacing: 1)),
                          const SizedBox(height: AppSpacing.sm),
                          Wrap(
                            spacing: 8, runSpacing: 8,
                            children: ['Car', 'Bike', 'Scooty', 'Rickshaw'].map((type) {
                              final selected = _vehicleType == type;
                              return GestureDetector(
                                onTap: () => setState(() => _vehicleType = type),
                                child: AnimatedContainer(
                                  duration: const Duration(milliseconds: 200),
                                  width: (MediaQuery.of(context).size.width - AppSpacing.xxl * 2 - 8) / 2,
                                  padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
                                  decoration: BoxDecoration(
                                    color: selected ? AppColors.primary.withValues(alpha: 0.1) : AppColors.bgLight,
                                    borderRadius: BorderRadius.circular(AppRadius.md),
                                    border: Border.all(color: selected ? AppColors.primary : AppColors.border, width: 1.5),
                                  ),
                                  alignment: Alignment.center,
                                  child: Text(type,
                                      style: TextStyle(fontSize: AppFontSizes.md, fontWeight: FontWeight.w600,
                                          color: selected ? AppColors.primary : AppColors.textSecondary)),
                                ),
                              );
                            }).toList(),
                          ),
                        ],
                      ),
                    ),

                    SizedBox(
                      width: double.infinity, height: 52,
                      child: ElevatedButton(
                        onPressed: _loading ? null : _handleUpdate,
                        child: _loading
                            ? const SizedBox(width: 22, height: 22,
                                child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.textOnPrimary))
                            : const Text('Save Changes'),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xxl),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _labeledInput(String label, String hint, TextEditingController controller,
      {TextCapitalization capitalization = TextCapitalization.none}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.xl),
      child: Container(
        padding: const EdgeInsets.all(AppSpacing.lg),
        decoration: BoxDecoration(color: AppColors.inputBg, borderRadius: BorderRadius.circular(AppRadius.lg)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: AppFontSizes.xs, fontWeight: FontWeight.w600,
                color: AppColors.textSecondary, letterSpacing: 1)),
            TextField(
              controller: controller, textCapitalization: capitalization,
              style: const TextStyle(fontSize: AppFontSizes.xl, fontWeight: FontWeight.w600,
                  color: AppColors.text, letterSpacing: 1),
              decoration: InputDecoration(hintText: hint, border: InputBorder.none,
                  contentPadding: EdgeInsets.zero, isDense: true,
                  hintStyle: const TextStyle(color: AppColors.placeholder)),
            ),
          ],
        ),
      ),
    );
  }
}
